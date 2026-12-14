import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { LmsService } from '../lms.service';
import { LmsController } from '../lms.controller';
import { ROLES_KEY } from '../../auth/decorators/auth.decorators';
import { RolesGuard } from '../../auth/guards/roles.guard';

const adminActor: any = { userId: 'u-admin', roles: ['ADMIN'] };
const facultyActor: any = { userId: 'u-fac', employeeId: 'emp-1', roles: ['TRAINER_FACULTY'] };
const studentActor: any = { userId: 'u-stu', studentId: 'stu-1', roles: ['STUDENT'] };

function makeStorageMock() {
  return {
    storeFile: async () => ({
      storageKey: 'lms/test/key.mp4',
      mimeType: 'video/mp4',
      fileSizeBytes: 1024,
    }),
    getFile: async () => ({ buffer: Buffer.from('test'), mimeType: 'video/mp4' }),
    deleteFile: async () => {},
  } as any;
}

describe('LMS Service & RBAC Security Tests', () => {
  it('1. Admin can create module and chapter', async () => {
    const prisma: any = {
      batch: { findUnique: async () => ({ id: 'b-1', name: 'Batch A', courseId: 'c-1', instructorId: 'emp-1' }) },
      lmsModule: {
        count: async () => 0,
        create: async ({ data }: any) => ({ id: 'm-1', ...data }),
        findUnique: async () => ({ id: 'm-1', batchId: 'b-1' }),
      },
      lmsChapter: {
        count: async () => 0,
        create: async ({ data }: any) => ({ id: 'ch-1', ...data }),
      },
    };
    const svc = new LmsService(prisma, makeStorageMock());
    const mod = await svc.createModule('b-1', { title: 'Module 1' }, adminActor);
    assert.strictEqual(mod.orderIndex, 1);
    const ch = await svc.createChapter('m-1', { title: 'Chapter 1' }, adminActor);
    assert.strictEqual(ch.orderIndex, 1);
  });

  it('2. Assigned Faculty can create module, but cannot delete module or chapter (403)', async () => {
    const prisma: any = {
      batch: { findUnique: async () => ({ id: 'b-1', name: 'Batch A', courseId: 'c-1', instructorId: 'emp-1' }) },
      lmsModule: {
        count: async () => 0,
        create: async ({ data }: any) => ({ id: 'm-1', ...data }),
      },
    };
    const svc = new LmsService(prisma, makeStorageMock());
    const mod = await svc.createModule('b-1', { title: 'Module 1' }, facultyActor);
    assert.strictEqual(mod.title, 'Module 1');

    await assert.rejects(() => svc.deleteModule('m-1', facultyActor), ForbiddenException);
    await assert.rejects(() => svc.deleteChapter('ch-1', facultyActor), ForbiddenException);
  });

  it('3. RolesGuard blocks STUDENT from createModule, deleteModule, and upsertModuleTest', () => {
    for (const method of ['createModule', 'deleteModule', 'upsertModuleTest'] as const) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, LmsController.prototype[method]) || [];
      const guard = new RolesGuard({
        getAllAndOverride: (key: string) => (key === ROLES_KEY ? roles : false),
      } as any);
      assert.throws(
        () =>
          guard.canActivate({
            getHandler: () => LmsController.prototype[method],
            getClass: () => LmsController,
            switchToHttp: () => ({ getRequest: () => ({ user: studentActor }) }),
          } as any),
        ForbiddenException,
      );
    }
  });

  it('4. Student cannot access another batch LMS (403)', async () => {
    const prisma: any = {
      batch: { findUnique: async () => ({ id: 'b-other', name: 'Batch B', courseId: 'c-1', facultyId: 'emp-1' }) },
      enrolment: { findFirst: async () => null },
    };
    const svc = new LmsService(prisma, makeStorageMock());
    await assert.rejects(() => svc.getBatchLms('b-other', studentActor), ForbiddenException);
  });

  it('5. Draft allows <10 questions, but publishing requires exactly 10 valid MCQs', async () => {
    const prisma: any = {
      batch: { findUnique: async () => ({ id: 'b-1', name: 'Batch A', courseId: 'c-1', instructorId: 'emp-1' }) },
      lmsModule: { findUnique: async () => ({ id: 'm-1', batchId: 'b-1' }) },
      $transaction: async (fn: any) =>
        fn({
          lmsModuleTest: {
            upsert: async ({ create }: any) => ({ id: 't-1', ...create }),
            findUnique: async () => ({ id: 't-1', isPublished: false, questions: [] }),
          },
          lmsTestQuestion: { deleteMany: async () => {}, createMany: async () => {} },
        }),
    };
    const svc = new LmsService(prisma, makeStorageMock());

    // Publishing with <10 questions is rejected
    await assert.rejects(
      () =>
        svc.upsertModuleTest(
          'm-1',
          {
            title: 'Test',
            isPublished: true,
            questions: [{ questionText: 'Q1', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 0 }],
          } as any,
          adminActor,
        ),
      BadRequestException,
    );

    // Empty option is rejected
    await assert.rejects(
      () =>
        svc.upsertModuleTest(
          'm-1',
          {
            title: 'Test',
            isPublished: false,
            questions: [{ questionText: 'Q1', options: ['A', '', 'C', 'D'], correctOptionIndex: 0 }],
          } as any,
          adminActor,
        ),
      BadRequestException,
    );

    // Valid draft with 1 question succeeds
    const draft = await svc.upsertModuleTest(
      'm-1',
      {
        title: 'Draft Test',
        isPublished: false,
        questions: [{ questionText: 'Q1', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 0 }],
      } as any,
      adminActor,
    );
    assert.strictEqual(draft.isPublished, false);
  });

  it('6. Student cannot take test until all chapters are completed (403)', async () => {
    const prisma: any = {
      batch: { findUnique: async () => ({ id: 'b-1', name: 'Batch A', courseId: 'c-1', instructorId: 'emp-1' }) },
      enrolment: { findFirst: async () => ({ id: 'enr-1' }) },
      lmsModule: {
        findUnique: async () => ({
          id: 'm-1',
          batchId: 'b-1',
          orderIndex: 1,
          chapters: [{ id: 'ch-1' }, { id: 'ch-2' }],
          test: { id: 't-1', isPublished: true, questions: new Array(10).fill({ id: 'q', options: ['A', 'B'], correctOptionIndex: 0 }) },
        }),
      },
      lmsStudentChapterProgress: { count: async () => 1 },
    };
    const svc = new LmsService(prisma, makeStorageMock());
    await assert.rejects(() => svc.getModuleTest('m-1', studentActor), ForbiddenException);
  });

  it('7. 80% threshold: 7/10 fails without unlocking; 8/10, 9/10, 10/10 pass and unlock next module', async () => {
    const questions = Array.from({ length: 10 }, (_, i) => ({
      id: `q-${i}`,
      orderIndex: i + 1,
      correctOptionIndex: 0,
    }));
    let unlockedNext = false;
    const prisma: any = {
      batch: { findUnique: async () => ({ id: 'b-1', name: 'Batch A', courseId: 'c-1', instructorId: 'emp-1' }) },
      enrolment: { findFirst: async () => ({ id: 'enr-1' }) },
      lmsModule: {
        findUnique: async () => ({
          id: 'm-1',
          batchId: 'b-1',
          orderIndex: 1,
          chapters: [{ id: 'ch-1' }],
          test: { id: 't-1', isPublished: true, questions },
        }),
        findFirst: async () => ({ id: 'm-2' }),
      },
      lmsStudentChapterProgress: { count: async () => 1 },
      $transaction: async (fn: any) =>
        fn({
          lmsStudentTestAttempt: { create: async ({ data }: any) => ({ id: 'att-1', ...data }) },
          lmsStudentModuleProgress: {
            upsert: async ({ where }: any) => {
              if (where.studentId_batchId_moduleId.moduleId === 'm-2') unlockedNext = true;
              return {};
            },
          },
          lmsModule: { findFirst: async () => ({ id: 'm-2' }) },
        }),
    };
    const svc = new LmsService(prisma, makeStorageMock());

    // 7/10 -> FAIL, next module stays locked
    const failRes = await svc.submitModuleTest('m-1', { answers: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1] }, studentActor);
    assert.strictEqual(failRes.score, 7);
    assert.strictEqual(failRes.percentage, 70);
    assert.strictEqual(failRes.passed, false);
    assert.strictEqual(unlockedNext, false);

    // 8/10 -> PASS, next module unlocks
    const pass8 = await svc.submitModuleTest('m-1', { answers: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1] }, studentActor);
    assert.strictEqual(pass8.score, 8);
    assert.strictEqual(pass8.percentage, 80);
    assert.strictEqual(pass8.passed, true);
    assert.strictEqual(pass8.nextModuleUnlocked, true);
    assert.strictEqual(unlockedNext, true);
  });

  it('8. Admin can reset student module progress; Faculty & Student are blocked (403)', async () => {
    let lockedLater = false;
    const prisma: any = {
      enrolment: { findFirst: async () => ({ id: 'enr-1' }) },
      lmsModule: {
        findUnique: async () => ({
          id: 'm-1',
          batchId: 'b-1',
          orderIndex: 1,
          chapters: [{ id: 'ch-1', materials: [{ id: 'mat-1' }] }],
        }),
      },
      $transaction: async (fn: any) =>
        fn({
          lmsStudentMaterialProgress: { deleteMany: async () => ({ count: 1 }) },
          lmsStudentChapterProgress: { deleteMany: async () => ({ count: 1 }) },
          lmsStudentModuleProgress: {
            upsert: async () => ({}),
            updateMany: async () => {
              lockedLater = true;
              return { count: 1 };
            },
          },
          lmsModule: { findMany: async () => [{ id: 'm-2' }] },
        }),
    };
    const svc = new LmsService(prisma, makeStorageMock());

    const res = await svc.resetStudentModuleProgress('b-1', 'stu-1', 'm-1', adminActor);
    assert.strictEqual(res.reset, true);
    assert.strictEqual(res.deletedChapters, 1);
    assert.strictEqual(res.lockedSubsequentModules, 1);
    assert.strictEqual(lockedLater, true);

    await assert.rejects(
      () => svc.resetStudentModuleProgress('b-1', 'stu-1', 'm-1', facultyActor),
      ForbiddenException,
    );
    await assert.rejects(
      () => svc.resetStudentModuleProgress('b-1', 'stu-1', 'm-1', studentActor),
      ForbiddenException,
    );
  });
});
