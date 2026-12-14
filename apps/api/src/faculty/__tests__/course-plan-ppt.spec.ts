import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { FacultyService } from '../faculty.service';

describe('Course Plan Multi-PPT Management & RBAC', () => {
  const admin = { userId: 'u-admin', roles: ['ADMIN'], permissions: [] } as any;
  const facultyA = { userId: 'u-fac-a', roles: ['TRAINER_FACULTY'], permissions: [] } as any;
  const facultyB = { userId: 'u-fac-b', roles: ['TRAINER_FACULTY'], permissions: [] } as any;

  const attachments: any[] = [];
  const mockPrisma: any = {
    profileEmployee: {
      findUnique: async ({ where }: any) => {
        if (where.userId === 'u-fac-a') return { id: 'emp-a' };
        if (where.userId === 'u-fac-b') return { id: 'emp-b' };
        return null;
      },
    },
    batch: {
      findUnique: async ({ where }: any) => ({ id: where.id }),
      findFirst: async ({ where }: any) => {
        // Faculty A owns batch-a; Faculty B owns nothing
        if (where.id === 'batch-a' && where.OR?.[0]?.instructorId === 'emp-a') {
          return { id: 'batch-a' };
        }
        return null;
      },
    },
    batchCoursePlanDay: {
      findUnique: async ({ where }: any) =>
        where.id === 'day-1' ? { id: 'day-1', batchId: 'batch-a', dayNumber: 1, topic: 'HTML' } : null,
      findMany: async () => [{ id: 'day-1', batchId: 'batch-a', dayNumber: 1, topic: 'HTML', isCompleted: false }],
    },
    coursePlanPptAttachment: {
      create: async ({ data }: any) => {
        const rec = { id: `att-${attachments.length + 1}`, ...data };
        attachments.push(rec);
        return rec;
      },
      findMany: async () => attachments,
      findUnique: async ({ where }: any) => attachments.find((a) => a.id === where.id) || null,
      delete: async ({ where }: any) => {
        const idx = attachments.findIndex((a) => a.id === where.id);
        if (idx >= 0) attachments.splice(idx, 1);
      },
    },
  };

  const mockStorage: any = {
    storeFile: async (p: any) => ({
      storageKey: `materials/${p.courseId}/file.pptx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      fileSizeBytes: p.buffer.length,
    }),
    deleteFile: async () => {},
  };

  const service = new FacultyService(mockPrisma, mockStorage);
  const pptFile = {
    originalname: 'slides.pptx',
    buffer: Buffer.from('PK\x03\x04'),
    mimetype: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    size: 4,
  } as any;

  it('allows Admin and assigned Faculty A to upload PPTs and share the same list', async () => {
    const a1 = await service.addCoursePlanPptAttachment('day-1', pptFile, admin);
    const a2 = await service.addCoursePlanPptAttachment('day-1', pptFile, facultyA);
    assert.equal(a1.uploadedById, 'u-admin');
    assert.equal(a2.uploadedById, 'u-fac-a');

    const plan = await service.getCoursePlan('batch-a', facultyA);
    assert.equal(plan.days[0].pptAttachments.length, 2);
  });

  it('rejects Faculty B from uploading to unassigned batch (403)', async () => {
    await assert.rejects(
      () => service.addCoursePlanPptAttachment('day-1', pptFile, facultyB),
      ForbiddenException,
    );
  });

  it('rejects Faculty A from deleting PPT (403) while Admin can delete', async () => {
    await assert.rejects(
      () => service.deleteCoursePlanPptAttachment('att-1', facultyA),
      ForbiddenException,
    );
    const del = await service.deleteCoursePlanPptAttachment('att-1', admin);
    assert.equal(del.deleted, true);
  });

  it('rejects unsupported file extensions (400)', async () => {
    await assert.rejects(
      () =>
        service.addCoursePlanPptAttachment(
          'day-1',
          { ...pptFile, originalname: 'malware.exe' },
          admin,
        ),
      BadRequestException,
    );
  });
});
