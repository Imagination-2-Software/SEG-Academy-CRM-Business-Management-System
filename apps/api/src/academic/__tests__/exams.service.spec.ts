import 'reflect-metadata';
import { test, describe, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import { ExamsService } from '../exams.service';
import { ExamStatus } from '@seg/database';
import {
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

describe('ExamsService Unit & Security Tests', () => {
  let service: ExamsService;
  let mockPrisma: any;
  let mockAudit: any;
  let auditLogsRecorded: any[];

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

  const otherTrainerActor: any = {
    userId: 'usr-trainer-2',
    employeeId: 'emp-trainer-2',
    roles: ['TRAINER_FACULTY'],
    permissions: [],
  };

  const sampleCourse: any = {
    id: 'course-uuid-1',
    code: 'FS-WEB-01',
    title: 'Full Stack Web Development',
    durationWeeks: 24,
    isActive: true,
  };

  const sampleBatch: any = {
    id: 'batch-uuid-1',
    courseId: 'course-uuid-1',
    batchCode: 'FSW-2026-A',
    name: 'Cohort Alpha 2026',
    capacity: 30,
    status: 'ACTIVE',
    instructorId: 'emp-trainer-1',
  };

  const activeInvigilatorEmployee: any = {
    id: 'emp-trainer-1',
    userId: 'usr-trainer-1',
    employeeCode: 'EMP-001',
    jobTitle: 'Senior Faculty',
    exitDate: null,
    user: {
      id: 'usr-trainer-1',
      fullName: 'Vikram Mehta',
      email: 'vikram@segacademy.com',
      status: 'ACTIVE',
    },
  };

  const secondActiveEmployee: any = {
    id: 'emp-trainer-2',
    userId: 'usr-trainer-2',
    employeeCode: 'EMP-002',
    jobTitle: 'Assistant Faculty',
    exitDate: null,
    user: {
      id: 'usr-trainer-2',
      fullName: 'Neha Gupta',
      email: 'neha@segacademy.com',
      status: 'ACTIVE',
    },
  };

  const exitedEmployee: any = {
    id: 'emp-exited-1',
    userId: 'usr-exited-1',
    employeeCode: 'EMP-099',
    jobTitle: 'Former Faculty',
    exitDate: new Date('2025-01-01'),
    user: {
      id: 'usr-exited-1',
      fullName: 'Former Staff',
      email: 'former@segacademy.com',
      status: 'ACTIVE',
    },
  };

  const inactiveUserEmployee: any = {
    id: 'emp-inactive-1',
    userId: 'usr-inactive-1',
    employeeCode: 'EMP-098',
    jobTitle: 'Suspended Faculty',
    exitDate: null,
    user: {
      id: 'usr-inactive-1',
      fullName: 'Suspended Staff',
      email: 'suspended@segacademy.com',
      status: 'SUSPENDED',
    },
  };

  const sampleExamDate = new Date('2026-12-15T00:00:00.000Z');

  const sampleExam: any = {
    id: 'exam-uuid-1',
    title: 'Mid-Term Comprehensive Assessment',
    examCode: 'EXM-FSW-2026-A1',
    courseId: 'course-uuid-1',
    batchId: 'batch-uuid-1',
    examDate: sampleExamDate,
    startTime: '10:00',
    durationMinutes: 120,
    maxMarks: 100,
    passingMarks: 40,
    roomNumber: 'Exam Hall 1',
    invigilatorId: 'emp-trainer-1',
    status: ExamStatus.SCHEDULED,
    createdAt: new Date(),
    updatedAt: new Date(),
    course: sampleCourse,
    batch: sampleBatch,
    invigilator: activeInvigilatorEmployee,
    _count: { results: 0 },
  };

  beforeEach(() => {
    auditLogsRecorded = [];

    mockAudit = {
      log: async (entry: any) => {
        auditLogsRecorded.push(entry);
      },
    };

    mockPrisma = {
      course: {
        findUnique: async (args: any) => {
          if (args.where.id === 'course-uuid-1') return sampleCourse;
          return null;
        },
      },
      batch: {
        findUnique: async (args: any) => {
          if (args.where.id === 'batch-uuid-1') return sampleBatch;
          if (args.where.id === 'batch-uuid-mismatched') {
            return {
              id: 'batch-uuid-mismatched',
              courseId: 'course-uuid-other',
              batchCode: 'DS-2026-B',
              name: 'Data Science Cohort',
              instructorId: 'emp-trainer-2',
            };
          }
          return null;
        },
      },
      profileEmployee: {
        findUnique: async (args: any) => {
          if (args.where.id === 'emp-trainer-1' || args.where.userId === 'usr-trainer-1') {
            return activeInvigilatorEmployee;
          }
          if (args.where.id === 'emp-trainer-2' || args.where.userId === 'usr-trainer-2') {
            return secondActiveEmployee;
          }
          if (args.where.id === 'emp-exited-1') return exitedEmployee;
          if (args.where.id === 'emp-inactive-1') return inactiveUserEmployee;
          return null;
        },
      },
      exam: {
        create: async (args: any) => ({
          id: 'exam-uuid-created',
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
          course: sampleCourse,
          batch: sampleBatch,
          invigilator: activeInvigilatorEmployee,
          _count: { results: 0 },
        }),
        findMany: async () => [],
        count: async () => 1,
        findUnique: async (args: any) => {
          if (args.where.id === 'exam-uuid-1') return sampleExam;
          if (args.where.examCode === 'EXM-DUPLICATE') return sampleExam;
          return null;
        },
        update: async (args: any) => ({
          ...sampleExam,
          ...args.data,
          updatedAt: new Date(),
        }),
      },
      $transaction: async (cb: any) => cb(mockPrisma),
    };

    service = new ExamsService(mockPrisma, mockAudit);
  });

  // ---------------------------------------------------------------------------
  // 1. CREATION & VALIDATION TESTS
  // ---------------------------------------------------------------------------

  test('should successfully schedule a valid examination with audit logging', async () => {
    const dto = {
      title: 'Full Stack Mid-Term',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '10:00',
      durationMinutes: 120,
      maxMarks: 100,
      passingMarks: 40,
      roomNumber: 'Exam Hall 1',
      invigilatorId: 'emp-trainer-1',
    };

    const result = await service.create(dto, adminActor, {
      ipAddress: '127.0.0.1',
      userAgent: 'Node/TestRunner',
    });

    assert.ok(result);
    assert.equal(result.id, 'exam-uuid-created');
    assert.equal(result.title, 'Full Stack Mid-Term');
    assert.equal(result.startTime, '10:00');
    assert.equal(result.durationMinutes, 120);

    // Verify audit log
    assert.equal(auditLogsRecorded.length, 1);
    assert.equal(auditLogsRecorded[0].action, 'EXAM_CREATED');
    assert.equal(auditLogsRecorded[0].resource, 'Exam');
    assert.equal(auditLogsRecorded[0].actorUserId, adminActor.userId);
  });

  test('should reject exam creation when passing marks exceed maximum marks', async () => {
    const dto = {
      title: 'Invalid Marks Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '10:00',
      maxMarks: 50,
      passingMarks: 60, // Greater than maxMarks
      roomNumber: 'Exam Hall 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Passing marks (60) cannot exceed maximum marks (50)'),
    );
  });

  test('should reject exam creation with malformed start time', async () => {
    const dto = {
      title: 'Bad Time Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '26:99',
      roomNumber: 'Exam Hall 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) => err instanceof BadRequestException,
    );
  });

  test('should reject exam creation when batch does not belong to course', async () => {
    const dto = {
      title: 'Mismatched Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-mismatched',
      examDate: '2026-12-15',
      startTime: '10:00',
      roomNumber: 'Exam Hall 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Batch integrity violation'),
    );
  });

  test('should reject exam creation if assigned invigilator has exited', async () => {
    const dto = {
      title: 'Exited Invigilator Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      invigilatorId: 'emp-exited-1',
      examDate: '2026-12-15',
      startTime: '10:00',
      roomNumber: 'Exam Hall 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('is no longer actively employed'),
    );
  });

  test('should reject exam creation if assigned invigilator has inactive account status', async () => {
    const dto = {
      title: 'Inactive Invigilator Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      invigilatorId: 'emp-inactive-1',
      examDate: '2026-12-15',
      startTime: '10:00',
      roomNumber: 'Exam Hall 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('has an inactive user account status'),
    );
  });

  test('should reject exam creation if custom examCode is already taken', async () => {
    const dto = {
      title: 'Duplicate Code Exam',
      examCode: 'EXM-DUPLICATE',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '10:00',
      roomNumber: 'Exam Hall 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('already in use'),
    );
  });

  test('should auto-generate an examCode when omitted', async () => {
    const dto = {
      title: 'Auto Code Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '10:00',
      roomNumber: 'Exam Hall 1',
    };

    const result = await service.create(dto, adminActor);
    assert.ok(result);
    assert.ok(result.examCode.startsWith('EXM-FSW-2026-A-'));
  });

  // ---------------------------------------------------------------------------
  // 2. CONFLICT & OVERLAP PREVENTION TESTS
  // ---------------------------------------------------------------------------

  test('should reject exam creation when the batch already has an overlapping exam on that date', async () => {
    // Existing exam: 10:00 to 12:00 (120 mins)
    mockPrisma.exam.findMany = async () => [
      {
        id: 'exam-existing-1',
        title: 'Existing Midterm',
        batchId: 'batch-uuid-1',
        invigilatorId: 'emp-trainer-2',
        roomNumber: 'Different Room',
        examDate: sampleExamDate,
        startTime: '10:00',
        durationMinutes: 120,
        status: ExamStatus.SCHEDULED,
        batch: sampleBatch,
        invigilator: secondActiveEmployee,
      },
    ];

    // New request: 11:00 for 90 mins (overlaps 10:00-12:00)
    const dto = {
      title: 'Conflicting Batch Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '11:00',
      durationMinutes: 90,
      roomNumber: 'Exam Hall 2',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('Batch examination collision'),
    );
  });

  test('should reject exam creation when the room is already booked on that date and time', async () => {
    // Existing exam in Exam Hall 1: 10:00 to 12:00
    mockPrisma.exam.findMany = async () => [
      {
        id: 'exam-existing-2',
        title: 'Other Cohort Exam',
        batchId: 'other-batch',
        invigilatorId: 'emp-trainer-2',
        roomNumber: 'Exam Hall 1',
        examDate: sampleExamDate,
        startTime: '10:00',
        durationMinutes: 120,
        status: ExamStatus.SCHEDULED,
        batch: { batchCode: 'OC-1', name: 'Other Cohort' },
        invigilator: secondActiveEmployee,
      },
    ];

    // New request: Room 'Exam Hall 1' from 09:30 for 60 mins (ends at 10:30, overlaps)
    const dto = {
      title: 'Room Collision Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '09:30',
      durationMinutes: 60,
      roomNumber: 'Exam Hall 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('Room booking collision'),
    );
  });

  test('should reject exam creation when the invigilator is already assigned on that date and time', async () => {
    // Existing exam: Invigilator emp-trainer-1 booked 14:00 - 16:00
    mockPrisma.exam.findMany = async () => [
      {
        id: 'exam-existing-3',
        title: 'Afternoon Assessment',
        batchId: 'other-batch',
        invigilatorId: 'emp-trainer-1',
        roomNumber: 'Hall B',
        examDate: sampleExamDate,
        startTime: '14:00',
        durationMinutes: 120,
        status: ExamStatus.SCHEDULED,
        batch: { batchCode: 'OC-2', name: 'Other Cohort 2' },
        invigilator: activeInvigilatorEmployee,
      },
    ];

    // New request: Same invigilator emp-trainer-1 from 15:00 to 17:00
    const dto = {
      title: 'Invigilator Overlap Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      invigilatorId: 'emp-trainer-1',
      examDate: '2026-12-15',
      startTime: '15:00',
      durationMinutes: 120,
      roomNumber: 'Hall C',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('Invigilator collision'),
    );
  });

  test('should allow back-to-back contiguous exams (e.g. 10:00-12:00 and 12:00-14:00) without collision', async () => {
    // Existing exam: 10:00 to 12:00 (120 mins)
    mockPrisma.exam.findMany = async () => [
      {
        id: 'exam-existing-4',
        title: 'Morning Exam',
        batchId: 'batch-uuid-1',
        invigilatorId: 'emp-trainer-1',
        roomNumber: 'Exam Hall 1',
        examDate: sampleExamDate,
        startTime: '10:00',
        durationMinutes: 120,
        status: ExamStatus.SCHEDULED,
        batch: sampleBatch,
        invigilator: activeInvigilatorEmployee,
      },
    ];

    // Contiguous slot: 12:00 to 14:00
    const dto = {
      title: 'Afternoon Contiguous Exam',
      courseId: 'course-uuid-1',
      batchId: 'batch-uuid-1',
      examDate: '2026-12-15',
      startTime: '12:00',
      durationMinutes: 120,
      roomNumber: 'Exam Hall 1',
    };

    const result = await service.create(dto, adminActor);
    assert.ok(result);
    assert.equal(result.startTime, '12:00');
  });

  // ---------------------------------------------------------------------------
  // 3. RETRIEVAL & FILTERING TESTS
  // ---------------------------------------------------------------------------

  test('should list exams with pagination meta', async () => {
    mockPrisma.exam.findMany = async () => [sampleExam];
    mockPrisma.exam.count = async () => 1;

    const result = await service.findAll(
      { page: 1, limit: 10, batchId: 'batch-uuid-1' },
      adminActor,
    );

    assert.equal(result.data.length, 1);
    assert.equal(result.meta.page, 1);
    assert.equal(result.meta.limit, 10);
    assert.equal(result.meta.total, 1);
  });

  test('should allow Admin to view any exam by ID', async () => {
    const result = await service.findOne('exam-uuid-1', adminActor);
    assert.ok(result);
    assert.equal(result.id, 'exam-uuid-1');
  });

  test('should allow Trainer Faculty to view exams for batches they instruct', async () => {
    // sampleBatch.instructorId is 'emp-trainer-1', trainerActor employeeId is 'emp-trainer-1'
    const result = await service.findOne('exam-uuid-1', trainerActor);
    assert.ok(result);
    assert.equal(result.id, 'exam-uuid-1');
  });

  test('should reject Trainer Faculty trying to view exams of unassigned cohorts (ForbiddenException)', async () => {
    // exam with unassigned batch and unassigned invigilator
    const unassignedExam: any = {
      ...sampleExam,
      invigilatorId: 'emp-other-3',
      batch: { ...sampleBatch, instructorId: 'emp-other-3' },
    };
    mockPrisma.exam.findUnique = async () => unassignedExam;

    await assert.rejects(
      async () => service.findOne('exam-uuid-1', trainerActor),
      (err: any) =>
        err instanceof ForbiddenException &&
        err.message.includes('only authorized to view examinations for their assigned cohorts'),
    );
  });

  test('should throw NotFoundException when exam ID does not exist', async () => {
    await assert.rejects(
      async () => service.findOne('non-existent-id', adminActor),
      (err: any) =>
        err instanceof NotFoundException &&
        err.message.includes('Examination with ID "non-existent-id" not found'),
    );
  });

  // ---------------------------------------------------------------------------
  // 4. UPDATE & STATUS TRANSITION TESTS
  // ---------------------------------------------------------------------------

  test('should allow Admin to update exam details and record audit log', async () => {
    const updateDto = {
      title: 'Updated Final Assessment',
      roomNumber: 'Main Auditorium',
    };

    const result = await service.update('exam-uuid-1', updateDto, adminActor);
    assert.ok(result);

    assert.equal(auditLogsRecorded.length, 1);
    assert.equal(auditLogsRecorded[0].action, 'EXAM_UPDATED');
    assert.equal(auditLogsRecorded[0].actorUserId, adminActor.userId);
  });

  test('should reject updating an examination that has already been COMPLETED', async () => {
    mockPrisma.exam.findUnique = async () => ({
      ...sampleExam,
      status: ExamStatus.COMPLETED,
    });

    await assert.rejects(
      async () =>
        service.update(
          'exam-uuid-1',
          { title: 'Attempted Modify' },
          adminActor,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('already been marked as COMPLETED'),
    );
  });

  test('should reject updating an examination that has already been CANCELLED', async () => {
    mockPrisma.exam.findUnique = async () => ({
      ...sampleExam,
      status: ExamStatus.CANCELLED,
    });

    await assert.rejects(
      async () =>
        service.update(
          'exam-uuid-1',
          { title: 'Attempted Modify' },
          adminActor,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('already been CANCELLED'),
    );
  });

  test('should allow valid transition from SCHEDULED to IN_PROGRESS', async () => {
    const result = await service.update(
      'exam-uuid-1',
      { status: ExamStatus.IN_PROGRESS },
      adminActor,
    );
    assert.ok(result);
  });

  test('should reject invalid status transition directly from SCHEDULED to COMPLETED', async () => {
    await assert.rejects(
      async () =>
        service.update(
          'exam-uuid-1',
          { status: ExamStatus.COMPLETED },
          adminActor,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Invalid status transition'),
    );
  });

  // ---------------------------------------------------------------------------
  // 5. CANCELLATION TESTS
  // ---------------------------------------------------------------------------

  test('should successfully cancel a SCHEDULED exam with audit logging and reason', async () => {
    const cancelDto = { reason: 'Severe weather advisory and campus closure' };

    const result = await service.cancel('exam-uuid-1', cancelDto, superAdminActor);
    assert.ok(result.success);
    assert.ok(result.message.includes('successfully cancelled'));

    assert.equal(auditLogsRecorded.length, 1);
    assert.equal(auditLogsRecorded[0].action, 'EXAM_CANCELLED');
    assert.equal(auditLogsRecorded[0].resource, 'Exam');
    assert.equal(auditLogsRecorded[0].actorUserId, superAdminActor.userId);
    assert.equal(
      auditLogsRecorded[0].payload.reason,
      'Severe weather advisory and campus closure',
    );
  });

  test('should reject cancelling an examination that has already been COMPLETED', async () => {
    mockPrisma.exam.findUnique = async () => ({
      ...sampleExam,
      status: ExamStatus.COMPLETED,
    });

    await assert.rejects(
      async () =>
        service.cancel(
          'exam-uuid-1',
          { reason: 'Too late' },
          adminActor,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('already been marked as COMPLETED'),
    );
  });

  test('should reject cancelling an examination that is already CANCELLED', async () => {
    mockPrisma.exam.findUnique = async () => ({
      ...sampleExam,
      status: ExamStatus.CANCELLED,
    });

    await assert.rejects(
      async () =>
        service.cancel(
          'exam-uuid-1',
          { reason: 'Again' },
          adminActor,
        ),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('already been cancelled'),
    );
  });
});
