import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictException, BadRequestException, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { StudentsService } from '../students.service';
import { AuthService } from '../../auth/auth.service';
import { StudentApprovalStatus, AccountStatus } from '@seg/database';

describe('Student Onboarding, Approval, Activation & Login Restrictions', () => {
  const actor = {
    userId: 'admin-1',
    email: 'admin@seg.edu',
    roles: ['FOUNDER_SUPER_ADMIN'],
    permissions: ['*'],
  };

  it('registerStudent creates profile with PENDING_APPROVAL status', async () => {
    let createdData: any = null;
    const prismaMock: any = {
      profileStudent: {
        findUnique: async ({ where }: any) => (where.email ? null : null),
        count: async () => 0,
        create: async ({ data }: any) => {
          createdData = data;
          return { id: 'stu-1', ...data, enrolments: [], documents: [] };
        },
      },
    };
    const auditMock: any = { log: async () => {} };
    const storageMock: any = {};
    const passwordMock: any = {};

    const service = new StudentsService(prismaMock, auditMock, storageMock, passwordMock);
    const result = await service.registerStudent(
      { fullName: 'Aarav Sharma', email: 'aarav@example.com' } as any,
      actor as any,
    );

    assert.equal(createdData.approvalStatus, StudentApprovalStatus.PENDING_APPROVAL);
    assert.equal(result.approvalStatus, StudentApprovalStatus.PENDING_APPROVAL);
  });

  it('registerStudent with batchId creates APPLIED enrolment and keeps student PENDING_APPROVAL', async () => {
    let createdData: any = null;
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => null,
        count: async () => 0,
        create: async ({ data }: any) => {
          createdData = data;
          return { id: 'stu-batch-1', ...data, enrolments: [{ id: 'enr-1', status: 'APPLIED' }], documents: [] };
        },
      },
      batch: {
        findUnique: async () => ({
          id: 'batch-1',
          courseId: 'course-1',
          status: 'UPCOMING',
          course: { id: 'course-1', isActive: true },
        }),
      },
    };
    const service = new StudentsService(prismaMock, { log: async () => {} } as any, {} as any, {} as any);
    await service.registerStudent(
      { fullName: 'Riya Patel', email: 'riya@example.com', courseId: 'course-1', batchId: 'batch-1' } as any,
      actor as any,
    );

    assert.equal(createdData.approvalStatus, StudentApprovalStatus.PENDING_APPROVAL);
    assert.equal(createdData.enrolments.create.batchId, 'batch-1');
    assert.equal(createdData.enrolments.create.status, 'APPLIED');
  });

  it('approveStudent provisions INVITED STUDENT user, sets APPROVED, and issues invitation token', async () => {
    let updatedStudentData: any = null;
    let createdTokenData: any = null;
    const txMock: any = {
      user: {
        findUnique: async () => null,
        create: async ({ data }: any) => ({ id: 'user-stu-1', ...data }),
      },
      profileStudent: {
        update: async ({ data }: any) => {
          updatedStudentData = data;
          return { id: 'stu-1', ...data };
        },
      },
      studentInvitationToken: {
        updateMany: async () => ({ count: 0 }),
        create: async ({ data }: any) => {
          createdTokenData = data;
          return { id: 'tok-1', ...data };
        },
      },
    };

    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({
          id: 'stu-1',
          studentCode: 'SEG-26-0001',
          fullName: 'Aarav Sharma',
          email: 'aarav@example.com',
          phoneNumber: null,
          userId: null,
          approvalStatus: StudentApprovalStatus.PENDING_APPROVAL,
        }),
      },
      role: {
        findUnique: async () => ({ id: 'role-stu', code: 'STUDENT' }),
      },
      $transaction: async (fn: any) => fn(txMock),
    };
    const auditMock: any = { log: async () => {} };
    const passwordMock: any = {
      generateRandomToken: () => 'raw-token-123',
      hashToken: (t: string) => `hash:${t}`,
      hashPassword: async () => 'argon2-placeholder',
    };

    const service = new StudentsService(prismaMock, auditMock, {} as any, passwordMock);
    const res = await service.approveStudent('stu-1', {}, actor as any);

    assert.equal(updatedStudentData.approvalStatus, StudentApprovalStatus.APPROVED);
    assert.equal(createdTokenData.tokenHash, 'hash:raw-token-123');
    assert.ok(res.invitation?.activationPath?.includes('/activate-student?token=raw-token-123'));
  });

  it('approveStudent auto-provisions STUDENT role when missing', async () => {
    let upsertedRoleCode: string | null = null;
    const txMock: any = {
      user: {
        findUnique: async () => null,
        create: async ({ data }: any) => ({ id: 'user-stu-2', ...data }),
      },
      profileStudent: {
        update: async ({ data }: any) => ({ id: 'stu-2', ...data }),
      },
      studentInvitationToken: {
        updateMany: async () => ({ count: 0 }),
        create: async ({ data }: any) => ({ id: 'tok-2', ...data }),
      },
    };

    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({
          id: 'stu-2',
          studentCode: 'SEG-26-0002',
          fullName: 'Priya Nair',
          email: 'priya@example.com',
          phoneNumber: null,
          userId: null,
          approvalStatus: StudentApprovalStatus.PENDING_APPROVAL,
        }),
      },
      role: {
        findUnique: async () => null,
        upsert: async ({ create }: any) => {
          upsertedRoleCode = create.code;
          return { id: 'role-stu-new', ...create };
        },
      },
      $transaction: async (fn: any) => fn(txMock),
    };
    const passwordMock: any = {
      generateRandomToken: () => 'raw-token-456',
      hashToken: (t: string) => `hash:${t}`,
      hashPassword: async () => 'argon2-placeholder',
    };

    const service = new StudentsService(prismaMock, { log: async () => {} } as any, {} as any, passwordMock);
    const res = await service.approveStudent('stu-2', {}, actor as any);

    assert.equal(upsertedRoleCode, 'STUDENT');
    assert.ok(res.invitation?.activationPath?.includes('/activate-student?token=raw-token-456'));
  });

  it('rejectStudent sets REJECTED, stores reason, and revokes tokens', async () => {
    let updatedStudent: any = null;
    let revokedTokens = false;
    const txMock: any = {
      profileStudent: {
        update: async ({ data }: any) => {
          updatedStudent = data;
          return { id: 'stu-1', ...data };
        },
      },
      studentInvitationToken: {
        updateMany: async () => {
          revokedTokens = true;
          return { count: 1 };
        },
      },
      user: { update: async () => ({}) },
      refreshToken: { updateMany: async () => ({ count: 0 }) },
    };

    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({
          id: 'stu-1',
          studentCode: 'SEG-26-0001',
          email: 'aarav@example.com',
          userId: 'user-stu-1',
          approvalStatus: StudentApprovalStatus.PENDING_APPROVAL,
        }),
      },
      $transaction: async (fn: any) => fn(txMock),
    };
    const service = new StudentsService(prismaMock, { log: async () => {} } as any, {} as any, {} as any);
    await service.rejectStudent('stu-1', { reason: 'Incomplete KYC' }, actor as any);

    assert.equal(updatedStudent.approvalStatus, StudentApprovalStatus.REJECTED);
    assert.equal(updatedStudent.rejectionReason, 'Incomplete KYC');
    assert.equal(revokedTokens, true);
  });

  it('activateStudentAccount rejects unapproved students and activates approved students', async () => {
    const txUnapproved: any = {
      studentInvitationToken: {
        findUnique: async () => ({
          id: 'tok-1',
          studentId: 'stu-1',
          userId: 'user-stu-1',
          usedAt: null,
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60000),
          student: { id: 'stu-1', studentCode: 'SEG-26-0001', approvalStatus: 'PENDING_APPROVAL' },
          user: { id: 'user-stu-1', status: AccountStatus.INVITED },
        }),
      },
    };
    const authServiceUnapproved = new AuthService(
      { $transaction: async (fn: any) => fn(txUnapproved) } as any,
      { hashToken: (t: string) => t, hashPassword: async () => 'h' } as any,
      {} as any,
      { log: async () => {} } as any,
      {} as any,
    );

    await assert.rejects(
      () => authServiceUnapproved.activateStudentAccount({ token: 'tok', password: 'Password1' }),
      ForbiddenException,
    );

    let userUpdatedStatus: string | null = null;
    const txApproved: any = {
      studentInvitationToken: {
        findUnique: async () => ({
          id: 'tok-1',
          studentId: 'stu-1',
          userId: 'user-stu-1',
          usedAt: null,
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60000),
          student: { id: 'stu-1', studentCode: 'SEG-26-0001', approvalStatus: 'APPROVED' },
          user: { id: 'user-stu-1', status: AccountStatus.INVITED },
        }),
        updateMany: async () => ({ count: 1 }),
      },
      user: {
        update: async ({ data }: any) => {
          userUpdatedStatus = data.status;
          return {};
        },
      },
      profileStudent: { update: async () => ({}) },
      refreshToken: { updateMany: async () => ({ count: 0 }) },
    };
    const authServiceApproved = new AuthService(
      { $transaction: async (fn: any) => fn(txApproved) } as any,
      { hashToken: (t: string) => t, hashPassword: async () => 'h' } as any,
      {} as any,
      { log: async () => {} } as any,
      {} as any,
    );

    const res = await authServiceApproved.activateStudentAccount({ token: 'tok', password: 'Password1' });
    assert.equal(res.status, 'ACTIVE');
    assert.equal(userUpdatedStatus, 'ACTIVE');
  });

  it('login blocks student accounts whose approvalStatus is not APPROVED', async () => {
    const prismaMock: any = {
      user: {
        findUnique: async () => ({
          id: 'user-stu-1',
          email: 'aarav@example.com',
          status: 'ACTIVE',
          passwordHash: 'hash',
          role: { code: 'STUDENT', name: 'Student', permissions: [] },
          employee: null,
          student: { id: 'stu-1', approvalStatus: 'PENDING_APPROVAL' },
        }),
      },
    };
    const authService = new AuthService(
      prismaMock,
      { verifyPassword: async () => true } as any,
      {} as any,
      { log: async () => {} } as any,
      {} as any,
    );

    await assert.rejects(
      () => authService.login({ email: 'aarav@example.com', password: 'Password1' } as any),
      UnauthorizedException,
    );
  });
});
