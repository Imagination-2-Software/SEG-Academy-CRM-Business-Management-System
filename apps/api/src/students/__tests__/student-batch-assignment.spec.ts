import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import { StudentsService } from '../students.service';

describe('StudentsService - Batch Assignment & Switching', () => {
  it('assigns a batch, transitions previous active enrolment to ON_HOLD, and rejects CANCELLED batches', async () => {
    const enrolments: any[] = [
      { id: 'enr-old', studentId: 'stu-1', batchId: 'batch-old', status: 'ENROLLED' },
    ];

    const mockPrisma: any = {
      profileStudent: {
        findUnique: async ({ where }: any) =>
          where.id === 'stu-1' ? { id: 'stu-1', studentCode: 'STU-1', fullName: 'Aarav' } : null,
      },
      batch: {
        findUnique: async ({ where }: any) => {
          if (where.id === 'batch-new') {
            return { id: 'batch-new', batchCode: 'B-NEW', status: 'ONGOING', course: { id: 'c1', title: 'FSWD', code: 'C1' } };
          }
          if (where.id === 'batch-cancelled') {
            return { id: 'batch-cancelled', batchCode: 'B-CAN', status: 'CANCELLED', course: { id: 'c1', title: 'FSWD', code: 'C1' } };
          }
          return null;
        },
      },
      enrolment: {
        updateMany: async ({ where, data }: any) => {
          for (const e of enrolments) {
            if (e.studentId === where.studentId && e.batchId !== where.batchId.not && e.status === 'ENROLLED') {
              e.status = data.status;
            }
          }
          return { count: 1 };
        },
        findUnique: async () => null,
        create: async ({ data }: any) => {
          const created = { id: 'enr-new', ...data };
          enrolments.push(created);
          return created;
        },
      },
    };

    const mockAudit: any = { log: async () => {} };
    const service = new StudentsService(mockPrisma, mockAudit, {} as any, {} as any);
    const admin = { userId: 'u-admin', roles: ['ADMIN'] } as any;

    await assert.rejects(
      () => service.assignBatch('stu-1', 'batch-cancelled', admin),
      BadRequestException,
    );

    const res = await service.assignBatch('stu-1', 'batch-new', admin);
    assert.equal(res.batchId, 'batch-new');
    assert.equal(enrolments[0].status, 'ON_HOLD');
    assert.equal(enrolments[1].status, 'ENROLLED');
  });
});
