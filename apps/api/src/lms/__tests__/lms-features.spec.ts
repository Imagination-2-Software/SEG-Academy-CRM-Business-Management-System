import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { LmsService } from '../lms.service';

function createMockLmsService(overrides: Record<string, any> = {}) {
  const mockPrisma: any = {
    profileStudent: {
      findUnique: async () => ({ id: 'stu-1' }),
    },
    lmsMaterial: {
      findUnique: async () => ({
        id: 'mat-1',
        durationSeconds: 100,
        chapter: { module: { batchId: 'batch-1' } },
      }),
      count: async () => 5,
      findMany: async () => [],
    },
    enrolment: {
      findFirst: async () => ({ id: 'enr-1' }),
      findMany: async () => [],
      count: async () => 10,
    },
    lmsStudentMaterialProgress: {
      findUnique: async () => null,
      upsert: async ({ create }: any) => create,
      findMany: async () => [],
    },
    course: { count: async () => 3 },
    batch: { count: async () => 2, findMany: async () => [{ instructorId: 'emp-1' }] },
    lmsModule: { count: async () => 4, findMany: async () => [] },
    lmsModuleTest: { count: async () => 1 },
    lmsStudentModuleProgress: { count: async () => 2, findMany: async () => [] },
    lmsStudentChapterProgress: { findMany: async () => [] },
    lmsStudentTestAttempt: { findMany: async () => [] },
    ...overrides,
  };

  const mockStorage: any = {};
  return new LmsService(mockPrisma, mockStorage);
}

describe('LMS Selected Features Unit Tests', () => {
  const studentActor: any = { userId: 'usr-stu-1', roleCode: 'STUDENT' };

  it('rejects video position greater than duration', async () => {
    const svc = createMockLmsService();
    await assert.rejects(
      () => svc.updateVideoProgress('mat-1', { lastPositionSeconds: 150, durationSeconds: 100 }, studentActor),
      BadRequestException,
    );
  });

  it('rejects unrealistic watched interval jump (> 60s)', async () => {
    const svc = createMockLmsService();
    await assert.rejects(
      () =>
        svc.updateVideoProgress(
          'mat-1',
          { lastPositionSeconds: 95, durationSeconds: 100, watchedInterval: { start: 0, end: 95 } },
          studentActor,
        ),
      BadRequestException,
    );
  });

  it('merges overlapping watched intervals and auto-completes at >= 90% coverage', async () => {
    const svc = createMockLmsService({
      lmsStudentMaterialProgress: {
        findUnique: async () => ({
          watchedIntervals: [
            [0, 50],
            [40, 80],
          ],
          completedAt: null,
        }),
        upsert: async ({ update }: any) => update,
      },
    });

    const res = await svc.updateVideoProgress(
      'mat-1',
      { lastPositionSeconds: 92, durationSeconds: 100, watchedInterval: { start: 75, end: 92 } },
      studentActor,
    );
    assert.equal(res.watchedSeconds, 92);
    assert.equal(res.coveragePercentage, 92);
    assert.ok(res.completedAt !== null);
  });

  it('rejects un-enrolled student from updating video progress', async () => {
    const svc = createMockLmsService({
      enrolment: { findFirst: async () => null },
    });
    await assert.rejects(
      () => svc.updateVideoProgress('mat-1', { lastPositionSeconds: 10 }, studentActor),
      ForbiddenException,
    );
  });

  it('returns real database counts for LMS Manager dashboard', async () => {
    const svc = createMockLmsService();
    const dash = await svc.getManagerDashboard();
    assert.equal(dash.totalCourses, 3);
    assert.equal(dash.activeBatches, 2);
    assert.equal(dash.assignedFaculty, 1);
    assert.equal(dash.enrolledStudents, 10);
    assert.equal(dash.totalLmsModules, 4);
  });
});
