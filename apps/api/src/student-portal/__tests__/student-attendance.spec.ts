import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { StudentPortalService } from '../student-portal.service';

describe('StudentPortalService.getAttendance', () => {
  const actor = { userId: 'u-stu-1', email: 'student@seg.edu', studentId: 'stu-1' };

  it('scopes attendance query to authenticated student and calculates summary', async () => {
    let queriedStudentId: string | null = null;
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({ id: 'stu-1', studentCode: 'SEG-26-0001' }),
      },
      studentAttendance: {
        findMany: async ({ where }: any) => {
          queriedStudentId = where.studentId;
          return [
            { id: 'a1', date: new Date('2026-12-01'), status: 'PRESENT', remarks: null, batch: null },
            { id: 'a2', date: new Date('2026-12-02'), status: 'LATE', remarks: '5m late', batch: null },
            { id: 'a3', date: new Date('2026-12-03'), status: 'ABSENT', remarks: 'Sick', batch: null },
          ];
        },
      },
    };

    const service = new StudentPortalService(prismaMock);
    const res = await service.getAttendance(actor);

    assert.equal(queriedStudentId, 'stu-1');
    assert.equal(res.status, 'ACTIVE');
    assert.equal(res.summary.totalClasses, 3);
    assert.equal(res.summary.presentClasses, 1);
    assert.equal(res.summary.lateClasses, 1);
    assert.equal(res.summary.absentClasses, 1);
    assert.equal(res.attendancePercentage, 67);
  });

  it('returns null attendancePercentage when no records exist', async () => {
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({ id: 'stu-1', studentCode: 'SEG-26-0001' }),
      },
      studentAttendance: {
        findMany: async () => [],
      },
    };

    const service = new StudentPortalService(prismaMock);
    const res = await service.getAttendance(actor);

    assert.equal(res.summary.totalClasses, 0);
    assert.equal(res.attendancePercentage, null);
  });

  it('rejects unlinked user with ForbiddenException', async () => {
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => null,
      },
    };

    const service = new StudentPortalService(prismaMock);
    await assert.rejects(() => service.getAttendance(actor), ForbiddenException);
  });
});
