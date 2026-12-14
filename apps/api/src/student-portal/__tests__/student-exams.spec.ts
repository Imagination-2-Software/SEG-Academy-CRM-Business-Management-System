import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { StudentPortalService } from '../student-portal.service';

describe('StudentPortalService.getExams', () => {
  const actor = { userId: 'u-stu-1', email: 'student@seg.edu', studentId: 'stu-1' };

  it('scopes exams to ENROLLED/GRADUATED batches, excludes CANCELLED, and scopes results to student.id', async () => {
    let examWhere: any = null;
    let resultWhere: any = null;
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({ id: 'stu-1', studentCode: 'SEG-26-0001' }),
      },
      enrolment: {
        findMany: async () => [{ batchId: 'b-1' }],
      },
      exam: {
        findMany: async ({ where }: any) => {
          examWhere = where;
          return [
            {
              id: 'ex-1',
              title: 'Mid-Term',
              examCode: 'EX-01',
              examDate: new Date('2026-12-10'),
              startTime: '10:00',
              durationMinutes: 120,
              maxMarks: 100,
              passingMarks: 40,
              roomNumber: '101',
              status: 'SCHEDULED',
              course: { id: 'c1', code: 'FSD', title: 'Full Stack' },
              batch: { id: 'b-1', batchCode: 'B1', name: 'Batch 1' },
            },
          ];
        },
      },
      examResult: {
        findMany: async ({ where }: any) => {
          resultWhere = where;
          return [
            {
              id: 'res-1',
              examId: 'ex-0',
              marksObtained: 85,
              percentage: 85,
              letterGrade: 'A',
              status: 'PASSED',
              remarks: 'Good',
              evaluatedAt: new Date('2026-12-01'),
              exam: null,
            },
          ];
        },
      },
    };

    const service = new StudentPortalService(prismaMock);
    const res = await service.getExams(actor);

    assert.deepEqual(examWhere.batchId, { in: ['b-1'] });
    assert.deepEqual(examWhere.status, { not: 'CANCELLED' });
    assert.equal(resultWhere.studentId, 'stu-1');
    assert.equal(res.summary.totalExams, 1);
    assert.equal(res.summary.upcomingExams, 1);
    assert.equal(res.summary.resultsPublished, 1);
  });

  it('returns empty response when student has no enrolments', async () => {
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({ id: 'stu-1', studentCode: 'SEG-26-0001' }),
      },
      enrolment: {
        findMany: async () => [],
      },
    };

    const service = new StudentPortalService(prismaMock);
    const res = await service.getExams(actor);

    assert.equal(res.summary.totalExams, 0);
    assert.deepEqual(res.exams, []);
    assert.deepEqual(res.results, []);
  });

  it('rejects unlinked users with ForbiddenException', async () => {
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => null,
      },
    };

    const service = new StudentPortalService(prismaMock);
    await assert.rejects(() => service.getExams(actor), ForbiddenException);
  });
});
