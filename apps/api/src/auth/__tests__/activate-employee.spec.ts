import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth.service';

function createHarness(tokenRecord: any) {
  let updatedUserStatus: string | undefined;
  let updatedApprovalStatus: string | undefined;

  const mockPrisma: any = {
    $transaction: async (fn: any) => fn(mockPrisma),
    employeeInvitationToken: {
      findUnique: async () => tokenRecord,
      updateMany: async () => ({ count: 1 }),
    },
    user: {
      update: async (args: any) => {
        updatedUserStatus = args.data.status;
        return { id: args.where.id, status: updatedUserStatus };
      },
    },
    profileEmployee: {
      update: async (args: any) => {
        updatedApprovalStatus = args.data.approvalStatus;
        return { id: args.where.id, approvalStatus: updatedApprovalStatus };
      },
    },
    refreshToken: {
      updateMany: async () => ({ count: 0 }),
    },
  };

  const mockPasswordService: any = {
    hashToken: (t: string) => `hashed:${t}`,
    hashPassword: async (p: string) => `argon2:${p}`,
  };

  const mockAuditService: any = {
    log: async () => {},
  };

  const service = new AuthService(
    mockPrisma,
    mockPasswordService,
    {} as any,
    mockAuditService,
    {} as any,
  );

  return {
    service,
    getUpdatedUserStatus: () => updatedUserStatus,
    getUpdatedApprovalStatus: () => updatedApprovalStatus,
  };
}

describe('AuthService.activateEmployee', () => {
  it('keeps APPROVED and sets User.status=ACTIVE for already-approved HR employee', async () => {
    const harness = createHarness({
      id: 'tok-1',
      employeeId: 'emp-1',
      userId: 'usr-1',
      usedAt: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'usr-1', email: 'hr@segacademy.com', status: 'ACTIVE' },
      employee: { id: 'emp-1', employeeCode: 'HR-1', approvalStatus: 'APPROVED' },
    });

    const res = await harness.service.activateEmployee({
      token: 'raw-token',
      password: 'StrongPassword123!',
    });

    assert.equal(res.status, 'ACTIVE');
    assert.equal(res.approvalStatus, 'APPROVED');
    assert.equal(harness.getUpdatedUserStatus(), 'ACTIVE');
    assert.equal(harness.getUpdatedApprovalStatus(), 'APPROVED');
  });

  it('sets PENDING_APPROVAL for not-yet-approved invite-first employee', async () => {
    const harness = createHarness({
      id: 'tok-2',
      employeeId: 'emp-2',
      userId: 'usr-2',
      usedAt: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'usr-2', email: 'staff@segacademy.com', status: 'INVITED' },
      employee: { id: 'emp-2', employeeCode: 'EMP-2', approvalStatus: 'PENDING_APPROVAL' },
    });

    const res = await harness.service.activateEmployee({
      token: 'raw-token-2',
      password: 'StrongPassword123!',
    });

    assert.equal(res.status, 'PENDING_APPROVAL');
    assert.equal(res.approvalStatus, 'PENDING_APPROVAL');
    assert.equal(harness.getUpdatedUserStatus(), 'PENDING_APPROVAL');
    assert.equal(harness.getUpdatedApprovalStatus(), 'PENDING_APPROVAL');
  });

  it('rejects expired or invalid token', async () => {
    const invalidHarness = createHarness(null);
    await assert.rejects(
      () =>
        invalidHarness.service.activateEmployee({
          token: 'missing-token',
          password: 'StrongPassword123!',
        }),
      UnauthorizedException,
    );

    const expiredHarness = createHarness({
      id: 'tok-3',
      employeeId: 'emp-3',
      userId: 'usr-3',
      usedAt: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() - 60_000),
      user: { id: 'usr-3', email: 'expired@segacademy.com', status: 'INVITED' },
      employee: { id: 'emp-3', employeeCode: 'EMP-3', approvalStatus: 'APPROVED' },
    });

    await assert.rejects(
      () =>
        expiredHarness.service.activateEmployee({
          token: 'expired-token',
          password: 'StrongPassword123!',
        }),
      UnauthorizedException,
    );
  });
});
