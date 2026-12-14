import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { FacultyService } from '../faculty.service';

function createMockPrisma(opts: {
  employeeId?: string | null;
  ownedBatchIds?: string[];
}) {
  return {
    profileEmployee: {
      findUnique: async () =>
        opts.employeeId ? { id: opts.employeeId } : null,
    },
    batch: {
      findUnique: async ({ where }: any) => ({ id: where.id }),
      findFirst: async ({ where }: any) => {
        const allowed = opts.ownedBatchIds || [];
        return allowed.includes(where.id) ? { id: where.id } : null;
      },
      findMany: async () =>
        (opts.ownedBatchIds || []).map((id) => ({ id })),
    },
  } as any;
}

describe('FacultyService - Batch Ownership Isolation', () => {
  const facultyA = {
    userId: 'user-faculty-a',
    email: 'a@seg.edu',
    roles: ['TRAINER_FACULTY'],
    permissions: [],
  } as any;

  const adminUser = {
    userId: 'user-admin',
    email: 'admin@seg.edu',
    roles: ['ADMIN'],
    permissions: [],
  } as any;

  it('allows Faculty A to access Batch A', async () => {
    const service = new FacultyService(
      createMockPrisma({ employeeId: 'emp-a', ownedBatchIds: ['batch-a'] }),
    );
    const empId = await service.assertFacultyOwnsBatch(facultyA, 'batch-a');
    assert.equal(empId, 'emp-a');
  });

  it('rejects Faculty A when manually supplying Batch B', async () => {
    const service = new FacultyService(
      createMockPrisma({ employeeId: 'emp-a', ownedBatchIds: ['batch-a'] }),
    );
    await assert.rejects(
      () => service.assertFacultyOwnsBatch(facultyA, 'batch-b'),
      ForbiddenException,
    );
  });

  it('allows Admin to access any existing batch', async () => {
    const service = new FacultyService(
      createMockPrisma({ employeeId: null, ownedBatchIds: [] }),
    );
    const res = await service.assertFacultyOwnsBatch(adminUser, 'batch-b');
    assert.equal(res, null);
  });

  it('isolates TRAINER_FACULTY from EMPLOYEE-only endpoints in RolesGuard', async () => {
    const { RolesGuard } = await import('../../auth/guards/roles.guard');
    const mockReflector = {
      getAllAndOverride: (key: string) => {
        if (key === 'isPublic') return false;
        if (key === 'roles') return ['EMPLOYEE'];
        return undefined;
      },
    } as any;
    const guard = new RolesGuard(mockReflector);
    const mockContext = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: facultyA }),
      }),
    } as any;
    assert.throws(() => guard.canActivate(mockContext), ForbiddenException);
  });

  it('Admin assigns Batch A to Faculty and unassigning immediately revokes access', async () => {
    const owned = new Set<string>();
    const mockPrisma: any = {
      profileEmployee: {
        findUnique: async ({ where }: any) =>
          where.id === 'emp-ram' || where.userId === 'user-ram'
            ? { id: 'emp-ram' }
            : null,
      },
      batch: {
        findMany: async ({ where }: any) => {
          if (where?.id?.in) return where.id.in.map((id: string) => ({ id }));
          return Array.from(owned).map((id) => ({ id }));
        },
        findFirst: async ({ where }: any) =>
          owned.has(where.id) ? { id: where.id } : null,
        updateMany: async ({ where, data }: any) => {
          if (data.instructorId === 'emp-ram') {
            for (const id of where.id.in) owned.add(id);
            return { count: where.id.in.length };
          }
          if (data.instructorId === null) {
            owned.delete(where.id);
            return { count: 1 };
          }
          return { count: 0 };
        },
      },
      classSchedule: {
        updateMany: async () => ({ count: 0 }),
      },
    };

    const service = new FacultyService(mockPrisma);
    const ramActor = {
      userId: 'user-ram',
      email: 'ram@seg.edu',
      roles: ['TRAINER_FACULTY'],
      permissions: [],
    } as any;

    const assigned = await service.assignBatchesToFaculty('emp-ram', ['batch-a']);
    assert.equal(assigned.assignedCount, 1);
    assert.equal(await service.assertFacultyOwnsBatch(ramActor, 'batch-a'), 'emp-ram');

    await service.unassignBatchFromFaculty('emp-ram', 'batch-a');
    await assert.rejects(
      () => service.assertFacultyOwnsBatch(ramActor, 'batch-a'),
      ForbiddenException,
    );
  });
});
