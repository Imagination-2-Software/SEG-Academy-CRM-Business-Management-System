import 'reflect-metadata';
import { test, describe, beforeEach, afterEach } from 'node:test';
import * as assert from 'node:assert/strict';
import * as http from 'node:http';
import express = require('express');
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ValidationPipe,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { StudyMaterialsService } from '../study-materials.service';
import {
  StudyMaterialsStorageService,
  MATERIAL_MULTER_OPTIONS,
  MAX_MATERIAL_FILE_SIZE,
  UploadedMaterialFile,
} from '../study-materials-storage.service';
import { StudyMaterialsController } from '../study-materials.controller';
import {
  CreateStudyMaterialDto,
  UpdateStudyMaterialDto,
  AllowedMaterialFormat,
} from '../dto/study-material.dto';
import { MaterialCategory, EnrolmentStatus } from '@seg/database';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const multer = require('multer');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { transformException } = require('@nestjs/platform-express/multer/multer/multer.utils');

describe('StudyMaterialsService, Controller & Storage Security Suite (Phase 1 + Phase 2)', () => {
  let controller: StudyMaterialsController;
  let service: StudyMaterialsService;
  let storageService: StudyMaterialsStorageService;
  let mockPrisma: any;
  let mockAudit: any;
  let auditLogsRecorded: any[];

  // Mock remote persistent object store backing fetch()
  let remoteObjectStore: Map<string, { buffer: Buffer; contentType: string }>;
  let fetchRequests: Array<{ url: string; method: string; headers: Record<string, string> }>;
  let originalFetch: typeof globalThis.fetch;
  let originalEnv: Record<string, string | undefined>;

  const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
  const VALID_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

  function makeUploadedFile(
    buffer: Buffer,
    originalname = 'lecture.pdf',
    mimetype = 'application/pdf',
    size?: number,
  ): UploadedMaterialFile {
    return {
      fieldname: 'file',
      originalname,
      encoding: '7bit',
      mimetype,
      size: size !== undefined ? size : buffer.length,
      buffer,
    };
  }

  const adminActor: any = {
    userId: 'usr-admin-1',
    roles: ['ADMIN'],
    permissions: ['courses:create', 'batches:create'],
  };

  const superAdminActor: any = {
    userId: 'usr-super-1',
    roles: ['FOUNDER_SUPER_ADMIN'],
    permissions: ['*'],
  };

  const trainerActor: any = {
    userId: 'usr-trainer-1',
    employeeId: 'emp-trainer-1',
    roles: ['TRAINER_FACULTY'],
    permissions: [],
  };

  const unauthorizedTrainerActor: any = {
    userId: 'usr-trainer-2',
    employeeId: 'emp-trainer-2',
    roles: ['TRAINER_FACULTY'],
    permissions: [],
  };

  const studentActor: any = {
    userId: 'usr-student-1',
    studentId: 'stu-profile-1',
    roles: ['STUDENT'],
    permissions: [],
  };

  const unenrolledStudentActor: any = {
    userId: 'usr-student-2',
    studentId: 'stu-profile-2',
    roles: ['STUDENT'],
    permissions: [],
  };

  const internActor: any = {
    userId: 'usr-intern-1',
    roles: ['EMPLOYEE_INTERN'],
    permissions: [],
  };

  const sampleCourse: any = {
    id: 'course-uuid-1',
    code: 'FS-WEB-01',
    title: 'Full Stack Web Development',
    durationWeeks: 24,
    isActive: true,
  };

  const otherCourse: any = {
    id: 'course-uuid-2',
    code: 'DS-ML-01',
    title: 'Data Science & Machine Learning',
    durationWeeks: 16,
    isActive: true,
  };

  const sampleBatch: any = {
    id: 'batch-uuid-1',
    courseId: 'course-uuid-1',
    batchCode: 'FSW-2026-A',
    name: 'Cohort Alpha 2026',
    instructorId: 'emp-trainer-1',
    status: 'ACTIVE',
  };

  const otherTrainerSameCourseBatch: any = {
    id: 'batch-uuid-other-trainer',
    courseId: 'course-uuid-1',
    batchCode: 'FSW-2026-B',
    name: 'Cohort Beta 2026',
    instructorId: 'emp-trainer-2',
    status: 'ACTIVE',
  };

  const otherCourseBatch: any = {
    id: 'batch-uuid-course2',
    courseId: 'course-uuid-2',
    batchCode: 'DS-2026-A',
    name: 'Data Science Alpha',
    instructorId: 'emp-trainer-2',
    status: 'ACTIVE',
  };

  const sampleStorageKey = 'materials/course-uuid-1/11111111-1111-4111-8111-111111111111.pdf';
  const batchStorageKey = 'materials/course-uuid-1/22222222-2222-4222-8222-222222222222.pdf';
  const missingStorageKey = 'materials/course-uuid-1/99999999-9999-4999-8999-999999999999.pdf';

  const sampleMaterial: any = {
    id: 'mat-uuid-1',
    title: 'Modern Full-Stack Architecture Slides',
    description: 'Lecture slides on Next.js, Prisma, and Cloud Architecture',
    courseId: 'course-uuid-1',
    batchId: null,
    category: MaterialCategory.LECTURE_SLIDES,
    fileFormat: 'PDF',
    fileSize: '0.01 MB',
    storageKey: sampleStorageKey,
    storageBucket: 'seg-study-materials',
    uploadedById: 'emp-trainer-1',
    isPublished: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    course: sampleCourse,
    batch: null,
    uploader: {
      id: 'emp-trainer-1',
      employeeCode: 'EMP-001',
      user: { fullName: 'Vikram Mehta', email: 'vikram@segacademy.com' },
    },
  };

  const batchSpecificMaterial: any = {
    ...sampleMaterial,
    id: 'mat-uuid-2',
    title: 'Cohort Alpha Exclusive Lab Exercises',
    batchId: 'batch-uuid-1',
    batch: sampleBatch,
    storageKey: batchStorageKey,
  };

  const unpublishedMaterial: any = {
    ...sampleMaterial,
    id: 'mat-uuid-unpublished',
    title: 'Draft Unreleased Exam Guide',
    isPublished: false,
  };

  const missingObjectMaterial: any = {
    ...sampleMaterial,
    id: 'mat-uuid-missing-blob',
    storageKey: missingStorageKey,
  };

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    originalEnv = {
      STORAGE_ENDPOINT: process.env.STORAGE_ENDPOINT,
      STORAGE_SECRET_KEY: process.env.STORAGE_SECRET_KEY,
      STUDY_MATERIALS_STORAGE_BUCKET: process.env.STUDY_MATERIALS_STORAGE_BUCKET,
    };

    // Configure synthetic local test endpoints (never touches live Supabase)
    process.env.STORAGE_ENDPOINT = 'https://mock-storage.local/storage/v1';
    process.env.STORAGE_SECRET_KEY = 'mock-service-role-key-for-unit-tests';
    process.env.STUDY_MATERIALS_STORAGE_BUCKET = 'seg-study-materials';

    auditLogsRecorded = [];
    fetchRequests = [];
    remoteObjectStore = new Map();
    remoteObjectStore.set(`seg-study-materials/${sampleStorageKey}`, {
      buffer: VALID_PDF_BUFFER,
      contentType: 'application/pdf',
    });
    remoteObjectStore.set(`seg-study-materials/${batchStorageKey}`, {
      buffer: VALID_PDF_BUFFER,
      contentType: 'application/pdf',
    });

    globalThis.fetch = (async (input: any, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      const headers = (init?.headers as Record<string, string>) || {};
      fetchRequests.push({ url, method, headers });

      const uploadPrefix = 'https://mock-storage.local/storage/v1/object/seg-study-materials/';
      const authDownloadPrefix = 'https://mock-storage.local/storage/v1/object/authenticated/seg-study-materials/';

      if (url.startsWith(authDownloadPrefix) && method === 'GET') {
        const key = decodeURIComponent(url.slice(authDownloadPrefix.length));
        const obj = remoteObjectStore.get(`seg-study-materials/${key}`);
        if (!obj) {
          return new Response('Not found', { status: 404 });
        }
        return new Response(new Uint8Array(obj.buffer), {
          status: 200,
          headers: { 'content-type': obj.contentType },
        });
      }

      if (url.startsWith(uploadPrefix) && method === 'POST') {
        const key = decodeURIComponent(url.slice(uploadPrefix.length));
        const storeKey = `seg-study-materials/${key}`;
        if (headers['x-upsert'] !== 'true' && remoteObjectStore.has(storeKey)) {
          return new Response('Conflict', { status: 409 });
        }
        const buf = Buffer.from(init?.body as any);
        remoteObjectStore.set(storeKey, {
          buffer: buf,
          contentType: headers['Content-Type'] || 'application/octet-stream',
        });
        return new Response(JSON.stringify({ Key: storeKey }), { status: 200 });
      }

      if (url.startsWith(uploadPrefix) && method === 'DELETE') {
        const key = decodeURIComponent(url.slice(uploadPrefix.length));
        remoteObjectStore.delete(`seg-study-materials/${key}`);
        return new Response(JSON.stringify({ deleted: true }), { status: 200 });
      }

      return new Response('Unsupported mock URL', { status: 500 });
    }) as typeof fetch;

    mockAudit = {
      log: async (entry: any) => {
        auditLogsRecorded.push(entry);
      },
    };

    storageService = new StudyMaterialsStorageService();

    mockPrisma = {
      course: {
        findUnique: async (args: any) => {
          if (args.where.id === 'course-uuid-1') return sampleCourse;
          if (args.where.id === 'course-uuid-2') return otherCourse;
          return null;
        },
      },
      batch: {
        findUnique: async (args: any) => {
          if (args.where.id === 'batch-uuid-1') return sampleBatch;
          if (args.where.id === 'batch-uuid-other-trainer') {
            return otherTrainerSameCourseBatch;
          }
          if (args.where.id === 'batch-uuid-course2') {
            return otherCourseBatch;
          }
          if (args.where.id === 'batch-uuid-mismatched') {
            return {
              id: 'batch-uuid-mismatched',
              courseId: 'course-uuid-other',
              batchCode: 'MM-01',
              name: 'Mismatched Batch',
            };
          }
          return null;
        },
        findMany: async (args: any) => {
          if (args.where?.instructorId === 'emp-trainer-1') return [sampleBatch];
          if (args.where?.instructorId === 'emp-trainer-2') {
            return [otherTrainerSameCourseBatch, otherCourseBatch];
          }
          return [];
        },
      },
      profileStudent: {
        findUnique: async (args: any) => {
          if (args.where.userId === 'usr-student-1') return { id: 'stu-profile-1' };
          if (args.where.userId === 'usr-student-2') return { id: 'stu-profile-2' };
          return null;
        },
      },
      profileEmployee: {
        findUnique: async (args: any) => {
          if (args.where.userId === 'usr-trainer-1') return { id: 'emp-trainer-1' };
          if (args.where.userId === 'usr-trainer-2') return { id: 'emp-trainer-2' };
          return null;
        },
      },
      enrolment: {
        findMany: async (args: any) => {
          if (args.where.studentId === 'stu-profile-1') {
            return [
              {
                id: 'enr-1',
                studentId: 'stu-profile-1',
                batchId: 'batch-uuid-1',
                status: EnrolmentStatus.ENROLLED,
                batch: { id: 'batch-uuid-1', courseId: 'course-uuid-1' },
              },
            ];
          }
          return [];
        },
      },
      studyMaterial: {
        findUnique: async (args: any) => {
          if (args.where.id === 'mat-uuid-1') return sampleMaterial;
          if (args.where.id === 'mat-uuid-2') return batchSpecificMaterial;
          if (args.where.id === 'mat-uuid-unpublished') return unpublishedMaterial;
          if (args.where.id === 'mat-uuid-missing-blob') return missingObjectMaterial;
          return null;
        },
        create: async (args: any) => ({
          id: 'mat-uuid-created',
          ...args.data,
          course: sampleCourse,
          batch: args.data.batchId ? sampleBatch : null,
          uploader: {
            id: args.data.uploadedById,
            user: { fullName: 'Admin User', email: 'admin@segacademy.com' },
          },
        }),
        findMany: async () => [sampleMaterial],
        count: async () => 1,
        update: async (args: any) => ({
          ...sampleMaterial,
          ...args.data,
        }),
        delete: async () => sampleMaterial,
      },
      $transaction: async (cb: any) => cb(mockPrisma),
    };

    service = new StudyMaterialsService(mockPrisma, mockAudit, storageService);
    controller = new StudyMaterialsController(service);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(originalEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  // ---------------------------------------------------------------------------
  // 1. PERSISTENT STORAGE, FAIL-CLOSED UNAVAILABILITY & NO SYNTHETIC FILES
  // ---------------------------------------------------------------------------

  test('1.1 fails closed with ServiceUnavailableException (503) on upload/download/delete when storage is not configured', async () => {
    delete process.env.STORAGE_ENDPOINT;
    delete process.env.STORAGE_SECRET_KEY;

    assert.equal(storageService.isStorageConfigured(), false);

    await assert.rejects(
      async () =>
        service.create(
          {
            title: 'Should Fail Upload',
            courseId: 'course-uuid-1',
            category: MaterialCategory.SYLLABUS,
            fileFormat: AllowedMaterialFormat.PDF,
          },
          makeUploadedFile(VALID_PDF_BUFFER, 'syllabus.pdf', 'application/pdf'),
          adminActor,
        ),
      (err: any) => err instanceof ServiceUnavailableException,
    );

    await assert.rejects(
      async () => service.download('mat-uuid-1', adminActor),
      (err: any) => err instanceof ServiceUnavailableException,
    );
    assert.equal(auditLogsRecorded.length, 0);

    await assert.rejects(
      async () => storageService.deleteFile(sampleStorageKey),
      (err: any) => err instanceof ServiceUnavailableException,
    );
  });

  test('1.2 fails closed when storage credentials contain placeholders', async () => {
    process.env.STORAGE_ENDPOINT = 'https://[YOUR-PROJECT-REF].supabase.co/storage/v1';
    process.env.STORAGE_SECRET_KEY = 'your-secret-placeholder';

    assert.equal(storageService.isStorageConfigured(), false);

    await assert.rejects(
      async () => service.download('mat-uuid-1', adminActor),
      (err: any) => err instanceof ServiceUnavailableException,
    );
  });

  test('1.3 cache miss / missing object in persistent storage throws NotFoundException (never returns HTTP 200 synthetic content)', async () => {
    await assert.rejects(
      async () => service.download('mat-uuid-missing-blob', adminActor),
      (err: any) =>
        err instanceof NotFoundException &&
        err.message.includes('does not exist in persistent storage'),
    );
    assert.equal(auditLogsRecorded.length, 0);
  });

  // ---------------------------------------------------------------------------
  // 2. SERVER-CONTROLLED STORAGE KEYS, BUCKET ISOLATION & X-UPSERT: FALSE
  // ---------------------------------------------------------------------------

  test('2.1 DTO rejects client-supplied storageKey and legacy Base64 fields under ValidationPipe', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await assert.rejects(
      async () =>
        pipe.transform(
          {
            title: 'Attempted Key Hijack',
            courseId: '22222222-2222-4222-8222-222222222222',
            category: MaterialCategory.LECTURE_SLIDES,
            storageKey: 'students/stu-1/kyc/passport.pdf',
          },
          { type: 'body', metatype: CreateStudyMaterialDto },
        ),
      (err: any) => err instanceof BadRequestException,
    );

    await assert.rejects(
      async () =>
        pipe.transform(
          {
            title: 'Attempted Base64 Bypass',
            courseId: '22222222-2222-4222-8222-222222222222',
            category: MaterialCategory.LECTURE_SLIDES,
            fileContentBase64: VALID_PDF_BUFFER.toString('base64'),
            originalFileName: 'notes.pdf',
          },
          { type: 'body', metatype: CreateStudyMaterialDto },
        ),
      (err: any) => err instanceof BadRequestException,
    );

    await assert.rejects(
      async () =>
        pipe.transform(
          {
            title: 'Attempted Update Hijack',
            storageKey: 'students/stu-1/kyc/passport.pdf',
          },
          { type: 'body', metatype: UpdateStudyMaterialDto },
        ),
      (err: any) => err instanceof BadRequestException,
    );
  });

  test('2.2 storeFile generates server UUID key in isolated bucket (not KYC), sets x-upsert: false, and ignores spoofable client MIME', async () => {
    const result = await service.create(
      {
        title: 'Full Stack Syllabus & Guide',
        courseId: 'course-uuid-1',
        category: MaterialCategory.SYLLABUS,
        fileFormat: AllowedMaterialFormat.PDF,
      },
      makeUploadedFile(VALID_PDF_BUFFER, 'syllabus.pdf', 'application/octet-stream'),
      adminActor,
    );

    assert.ok(result);
    assert.equal(result.storageBucket, 'seg-study-materials');
    assert.notEqual(result.storageBucket, 'seg-crm-documents');
    assert.match(
      result.storageKey,
      /^materials\/course-uuid-1\/[0-9a-f-]{36}\.pdf$/i,
    );
    assert.ok(remoteObjectStore.has(`seg-study-materials/${result.storageKey}`));

    const uploadReq = fetchRequests.find((r) => r.method === 'POST');
    assert.ok(uploadReq);
    assert.equal(uploadReq.headers['x-upsert'], 'false');
    // Server always derives authoritative Content-Type from verified magic bytes + extension
    assert.equal(uploadReq.headers['Content-Type'], 'application/pdf');
    assert.equal(auditLogsRecorded[0].action, 'STUDY_MATERIAL_CREATED');
  });

  test('2.3 blocks cross-module KYC keys, path traversal, and encoded traversal in validateStorageKey', () => {
    const maliciousKeys = [
      'students/stu-uuid-1/kyc/12345_abcd.pdf',
      '../../etc/passwd.pdf',
      '/root/secret.pdf',
      'materials/..\\traversal.pdf',
      'materials/course-uuid-1/%2e%2e/secret.pdf',
      'materials/course-uuid-1/script.js',
    ];

    for (const key of maliciousKeys) {
      assert.throws(
        () => storageService.validateStorageKey(key),
        (err: any) => err instanceof BadRequestException,
        `Expected key "${key}" to be rejected`,
      );
    }
  });

  // ---------------------------------------------------------------------------
  // 3. STRICT FILE VALIDATION & MULTIPART UPLOAD TRANSPORT (HIGH-01)
  // ---------------------------------------------------------------------------

  test('3.1 rejects HTML/JavaScript content masquerading as PDF or plain text (no permissive text fallback)', () => {
    const xssPayload = Buffer.from('<script>alert("xss")</script>');

    assert.throws(
      () => storageService.validatePayload(xssPayload, 'syllabus.pdf', 'application/pdf'),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Unsupported or invalid file binary signature'),
    );

    assert.throws(
      () => storageService.validatePayload(xssPayload, 'page.html', 'text/html'),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Unsupported or disallowed file extension'),
    );
  });

  test('3.2 rejects executable, script, SVG, and plain text extensions', () => {
    const disallowed = ['malicious.exe', 'shell.sh', 'payload.js', 'script.py', 'vector.svg', 'notes.txt'];
    for (const filename of disallowed) {
      assert.throws(
        () => storageService.validatePayload(VALID_PDF_BUFFER, filename),
        (err: any) =>
          err instanceof BadRequestException &&
          err.message.includes('Unsupported or disallowed file extension'),
        `Expected ${filename} to be rejected`,
      );
    }
  });

  test('3.3 rejects extension-vs-signature mismatch (e.g. PNG binary named .pdf, or PDF binary named .png)', () => {
    assert.throws(
      () => storageService.validatePayload(VALID_PNG_BUFFER, 'fake.pdf'),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('File content mismatch'),
    );

    assert.throws(
      () => storageService.validatePayload(VALID_PDF_BUFFER, 'fake.png'),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('File content mismatch'),
    );
  });

  test('3.4 rejects declared MIME mismatch against file extension', () => {
    assert.throws(
      () => storageService.validatePayload(VALID_PDF_BUFFER, 'doc.pdf', 'image/png'),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Declared MIME type "image/png" is not valid for extension ".pdf"'),
    );
  });

  test('3.5 rejects declared dto.fileFormat mismatch against uploaded multipart binary signature', async () => {
    await assert.rejects(
      async () =>
        service.create(
          {
            title: 'Mismatched Format Declaration',
            courseId: 'course-uuid-1',
            category: MaterialCategory.HANDOUT,
            fileFormat: AllowedMaterialFormat.PNG,
          },
          makeUploadedFile(VALID_PDF_BUFFER, 'lecture.pdf', 'application/pdf'),
          adminActor,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('does not match verified binary format'),
    );
  });

  test('3.6 rejects oversized > 50MB file and incomplete size mismatch with PayloadTooLargeException / BadRequestException', async () => {
    assert.equal(MAX_MATERIAL_FILE_SIZE, 50 * 1024 * 1024);
    assert.equal(MATERIAL_MULTER_OPTIONS.limits.fileSize, MAX_MATERIAL_FILE_SIZE);

    const oversizedBuffer = { length: MAX_MATERIAL_FILE_SIZE + 1 } as Buffer;
    assert.throws(
      () => storageService.validatePayload(oversizedBuffer, 'huge.pdf'),
      (err: any) =>
        err instanceof PayloadTooLargeException &&
        err.message.includes('exceeds maximum permitted limit of 50MB'),
    );

    assert.throws(
      () =>
        storageService.validatePayload(
          VALID_PDF_BUFFER,
          'partial.pdf',
          'application/pdf',
          VALID_PDF_BUFFER.length + 512,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('incomplete'),
    );
  });

  test('3.7 multipart/form-data HTTP transport enforces 50MB Multer limit, extension fileFilter, boolean transform, and >100KB binary upload without raising global JSON limit', async () => {
    const app = express();
    const uploadMiddleware = multer(MATERIAL_MULTER_OPTIONS).single('file');
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    app.post('/materials', (req, res) => {
      uploadMiddleware(req, res, async (multerErr: any) => {
        if (multerErr) {
          const transformed = transformException(multerErr);
          const status = typeof transformed?.getStatus === 'function' ? transformed.getStatus() : 400;
          return res.status(status).json({ message: transformed?.message || multerErr.message });
        }
        try {
          if (!(req as any).file) {
            throw new BadRequestException('Missing multipart file');
          }
          const dto = await pipe.transform(req.body, {
            type: 'body',
            metatype: CreateStudyMaterialDto,
          });
          const created = await controller.create(
            (req as any).file,
            dto,
            adminActor,
            req as any,
          );
          return res.status(201).json(created);
        } catch (err: any) {
          const status = typeof err?.getStatus === 'function' ? err.getStatus() : 400;
          return res.status(status).json({ message: err?.message });
        }
      });
    });

    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const addr = server.address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}/materials`;

      // A) > 100 KB binary upload succeeds over multipart/form-data (not blocked by Express 100KB JSON cap)
      const binary250Kb = Buffer.concat([VALID_PDF_BUFFER, Buffer.alloc(250 * 1024, 0x20)]);
      const okForm = new FormData();
      okForm.append('title', '250KB Lecture Slides');
      okForm.append('courseId', '22222222-2222-4222-8222-222222222222');
      okForm.append('category', MaterialCategory.LECTURE_SLIDES);
      okForm.append('isPublished', 'false');
      okForm.append('file', new Blob([binary250Kb], { type: 'application/pdf' }), 'slides.pdf');

      // Allow course UUID validation in mockPrisma for this UUID
      const prevCourseFind = mockPrisma.course.findUnique;
      mockPrisma.course.findUnique = async (args: any) =>
        args.where.id === '22222222-2222-4222-8222-222222222222'
          ? { ...sampleCourse, id: '22222222-2222-4222-8222-222222222222' }
          : prevCourseFind(args);

      const okRes = await originalFetch(baseUrl, { method: 'POST', body: okForm });
      assert.equal(okRes.status, 201);
      const createdJson: any = await okRes.json();
      assert.equal(createdJson.isPublished, false);
      assert.equal(createdJson.storageBucket, 'seg-study-materials');

      // B) Disallowed extension (.html) rejected cleanly by Multer fileFilter before storage upload
      const xssForm = new FormData();
      xssForm.append('title', 'Disallowed Upload');
      xssForm.append('courseId', '22222222-2222-4222-8222-222222222222');
      xssForm.append('category', MaterialCategory.HANDOUT);
      xssForm.append('file', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'evil.html');

      const fetchCountBeforeXss = fetchRequests.length;
      const xssRes = await originalFetch(baseUrl, { method: 'POST', body: xssForm });
      assert.equal(xssRes.status, 400);
      assert.equal(fetchRequests.length, fetchCountBeforeXss);

      // C) > 50 MB upload rejected at Multer layer with HTTP 413 Payload Too Large (or simulated Busboy error)
      const hugeBuf = Buffer.concat([VALID_PDF_BUFFER, Buffer.alloc(MAX_MATERIAL_FILE_SIZE + 1024)]);
      const hugeForm = new FormData();
      hugeForm.append('title', '51MB Binary');
      hugeForm.append('courseId', '22222222-2222-4222-8222-222222222222');
      hugeForm.append('category', MaterialCategory.HANDOUT);
      hugeForm.append('file', new Blob([hugeBuf], { type: 'application/pdf' }), 'oversized.pdf');

      const hugeRes = await originalFetch(baseUrl, { method: 'POST', body: hugeForm });
      assert.equal(hugeRes.status, 413);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ---------------------------------------------------------------------------
  // 4. PREVENT METADATA-ONLY UPLOADS & ATOMIC CLEANUP
  // ---------------------------------------------------------------------------

  test('4.1 rejects metadata-only creation when multipart file is omitted or empty', async () => {
    await assert.rejects(
      async () =>
        controller.create(
          undefined,
          {
            title: 'Metadata Only Attempt',
            courseId: '22222222-2222-4222-8222-222222222222',
            category: MaterialCategory.SYLLABUS,
          },
          adminActor,
          { ip: '127.0.0.1', headers: {} } as any,
        ),
      (err: any) => err instanceof BadRequestException,
    );

    await assert.rejects(
      async () =>
        service.create(
          {
            title: 'Empty Buffer Attempt',
            courseId: 'course-uuid-1',
            category: MaterialCategory.SYLLABUS,
          },
          makeUploadedFile(Buffer.alloc(0), 'empty.pdf'),
          adminActor,
        ),
      (err: any) => err instanceof BadRequestException,
    );
  });

  test('4.2 rolls back uploaded storage blob if DB transaction fails during create', async () => {
    mockPrisma.$transaction = async () => {
      throw new Error('Simulated DB failure');
    };

    const keysBefore = Array.from(remoteObjectStore.keys());

    await assert.rejects(
      async () =>
        service.create(
          {
            title: 'Rollback Test',
            courseId: 'course-uuid-1',
            category: MaterialCategory.SYLLABUS,
          },
          makeUploadedFile(VALID_PDF_BUFFER, 'rollback.pdf'),
          adminActor,
        ),
      (err: any) => err.message === 'Simulated DB failure',
    );

    const keysAfter = Array.from(remoteObjectStore.keys());
    assert.deepEqual(keysAfter, keysBefore);
  });

  test('4.3 update replacement uploads new multipart file and deletes superseded storage object', async () => {
    const result = await service.update(
      'mat-uuid-1',
      {
        title: 'Updated Architecture Slides 2026',
      },
      makeUploadedFile(VALID_PDF_BUFFER, 'updated.pdf'),
      adminActor,
    );

    assert.ok(result);
    assert.notEqual(result.storageKey, sampleStorageKey);
    assert.equal(remoteObjectStore.has(`seg-study-materials/${sampleStorageKey}`), false);
    assert.equal(remoteObjectStore.has(`seg-study-materials/${result.storageKey}`), true);
  });

  test('4.4 permanent remove deletes DB record and persistent storage object atomically', async () => {
    assert.equal(remoteObjectStore.has(`seg-study-materials/${sampleStorageKey}`), true);

    const result = await service.remove('mat-uuid-1', true, superAdminActor);
    assert.ok(result.success);
    assert.equal(remoteObjectStore.has(`seg-study-materials/${sampleStorageKey}`), false);
    assert.equal(auditLogsRecorded[0].action, 'STUDY_MATERIAL_DELETED');
  });

  // ---------------------------------------------------------------------------
  // 5. PRESERVED RBAC, ENROLMENT & HIGH-02 TRAINER REASSIGNMENT IDOR GUARDS
  // ---------------------------------------------------------------------------

  test('5.1 enrolled student downloads course-wide & batch-specific materials with audit log', async () => {
    const res1 = await service.download('mat-uuid-1', studentActor);
    assert.equal(res1.mimeType, 'application/pdf');
    assert.deepEqual(res1.buffer, VALID_PDF_BUFFER);

    const res2 = await service.download('mat-uuid-2', studentActor);
    assert.deepEqual(res2.buffer, VALID_PDF_BUFFER);
    assert.equal(auditLogsRecorded.length, 2);
  });

  test('5.2 unenrolled student and intern denied download/read access', async () => {
    await assert.rejects(
      async () => service.download('mat-uuid-1', unenrolledStudentActor),
      (err: any) => err instanceof ForbiddenException,
    );

    await assert.rejects(
      async () => service.findOne('mat-uuid-unpublished', studentActor),
      (err: any) => err instanceof ForbiddenException,
    );

    await assert.rejects(
      async () => service.findOne('mat-uuid-1', internActor),
      (err: any) => err instanceof ForbiddenException,
    );
  });

  test('5.3 assigned trainer allowed for instructed course; unassigned course & permanent delete blocked', async () => {
    const okRes = await service.create(
      {
        title: 'Trainer Notes',
        courseId: 'course-uuid-1',
        category: MaterialCategory.HANDOUT,
      },
      makeUploadedFile(VALID_PDF_BUFFER, 'notes.pdf'),
      trainerActor,
    );
    assert.ok(okRes);

    await assert.rejects(
      async () =>
        service.create(
          {
            title: 'Unauthorized Course',
            courseId: 'course-uuid-2',
            category: MaterialCategory.HANDOUT,
          },
          makeUploadedFile(VALID_PDF_BUFFER, 'notes.pdf'),
          trainerActor,
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    await assert.rejects(
      async () => service.remove('mat-uuid-1', true, trainerActor),
      (err: any) => err instanceof ForbiddenException,
    );
  });

  test('5.4 HIGH-02 blocks trainer cross-course reassignment IDOR before storage or DB mutation', async () => {
    const storeSnapshot = new Map(remoteObjectStore);
    const fetchesBefore = fetchRequests.length;

    await assert.rejects(
      async () =>
        service.update(
          'mat-uuid-1',
          {
            title: 'Cross-Course Injection Attempt',
            courseId: 'course-uuid-2',
            batchId: null,
          },
          makeUploadedFile(VALID_PDF_BUFFER, 'injected.pdf'),
          trainerActor,
        ),
      (err: any) =>
        err instanceof ForbiddenException &&
        err.message.includes('outside their authorized instruction scope'),
    );

    assert.equal(fetchRequests.length, fetchesBefore);
    assert.deepEqual(Array.from(remoteObjectStore.keys()), Array.from(storeSnapshot.keys()));
    assert.equal(auditLogsRecorded.length, 0);
  });

  test('5.5 HIGH-02 blocks trainer cross-batch reassignment into another trainer cohort within the same course', async () => {
    await assert.rejects(
      async () =>
        service.update(
          'mat-uuid-2',
          {
            batchId: 'batch-uuid-other-trainer',
          },
          undefined,
          trainerActor,
        ),
      (err: any) =>
        err instanceof ForbiddenException &&
        err.message.includes('outside their authorized instruction scope'),
    );
    assert.equal(auditLogsRecorded.length, 0);
  });

  test('5.6 HIGH-02 blocks unauthorized trainer from modifying source material and validates destination batch.courseId BEFORE storage upload', async () => {
    // Unauthorized trainer (trainer-2 has no instruction relationship to course-uuid-1/sampleMaterial)
    await assert.rejects(
      async () =>
        service.update(
          'mat-uuid-2',
          { title: 'Tampered Title' },
          undefined,
          unauthorizedTrainerActor,
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    // Mismatched batch.courseId vs destination courseId must reject BEFORE uploading replacement blob
    const fetchesBefore = fetchRequests.length;
    await assert.rejects(
      async () =>
        service.update(
          'mat-uuid-1',
          {
            courseId: 'course-uuid-1',
            batchId: 'batch-uuid-mismatched',
          },
          makeUploadedFile(VALID_PDF_BUFFER, 'new.pdf'),
          adminActor,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Batch integrity violation'),
    );
    assert.equal(fetchRequests.length, fetchesBefore);
  });

  test('5.7 preserves authorized trainer intra-scope update and Admin/SuperAdmin cross-course reassignment', async () => {
    // Assigned trainer updating within their own instructed course & batch
    const trainerUpdated = await service.update(
      'mat-uuid-1',
      {
        title: 'Refined React Syllabus',
        batchId: 'batch-uuid-1',
      },
      undefined,
      trainerActor,
    );
    assert.equal(trainerUpdated.title, 'Refined React Syllabus');
    assert.equal(trainerUpdated.batchId, 'batch-uuid-1');

    // Admin reassigning across courses (Course 1 -> Course 2 + Batch Course 2)
    const adminReassigned = await service.update(
      'mat-uuid-1',
      {
        courseId: 'course-uuid-2',
        batchId: 'batch-uuid-course2',
      },
      undefined,
      superAdminActor,
    );
    assert.equal(adminReassigned.courseId, 'course-uuid-2');
    assert.equal(adminReassigned.batchId, 'batch-uuid-course2');
    assert.equal(auditLogsRecorded.length, 2);
  });
});
