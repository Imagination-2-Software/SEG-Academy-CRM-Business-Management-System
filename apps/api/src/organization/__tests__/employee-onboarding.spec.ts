import { describe, it, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountStatus, EmployeeApprovalStatus, EmploymentType } from '@seg/database';
import { OrganizationService } from '../organization.service';
import { OrganizationController } from '../organization.controller';
import { AuthService } from '../../auth/auth.service';
import { AuthController } from '../../auth/auth.controller';
import { PasswordService } from '../../auth/password.service';
import { TokenService } from '../../auth/token.service';
import { TokenStorageService } from '../../auth/token-storage.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import {
  AuthenticatedUser,
  IS_PUBLIC_KEY,
  ROLES_KEY,
} from '../../auth/decorators/auth.decorators';
import { LoginPortalRole } from '../../auth/dto/auth.dto';

function createStatefulOnboardingHarness() {
  const passwordService = new PasswordService();
  const mockConfigService = {
    get: (key: string) => {
      if (key === 'JWT_SECRET') return 'test-onboarding-jwt-secret-at-least-32-chars!';
      if (key === 'JWT_EXPIRES_IN') return '15m';
      if (key === 'JWT_REFRESH_EXPIRES_IN') return '30d';
      return null;
    },
  };
  const tokenService = new TokenService(mockConfigService as any);
  const tokenStorageService = new TokenStorageService();

  const roles = [
    { id: 'role-founder', code: 'FOUNDER_SUPER_ADMIN', name: 'Founder', permissions: [] },
    { id: 'role-admin', code: 'ADMIN', name: 'Admin', permissions: [] },
    { id: 'role-hr', code: 'HR_MANAGER', name: 'HR Manager', permissions: [] },
    { id: 'role-emp', code: 'EMPLOYEE', name: 'Employee', permissions: [] },
    { id: 'role-intern', code: 'EMPLOYEE_INTERN', name: 'Intern', permissions: [] },
    { id: 'role-faculty', code: 'TRAINER_FACULTY', name: 'Faculty', permissions: [] },
  ];

  const users: any[] = [
    {
      id: 'usr-founder',
      email: 'founder@segacademy.com',
      fullName: 'Founder One',
      passwordHash: '$argon2id$placeholder',
      status: AccountStatus.ACTIVE,
      roleId: 'role-founder',
      role: roles[0],
      createdAt: new Date(),
    },
    {
      id: 'usr-admin',
      email: 'admin@segacademy.com',
      fullName: 'Admin One',
      passwordHash: '$argon2id$placeholder',
      status: AccountStatus.ACTIVE,
      roleId: 'role-admin',
      role: roles[1],
      createdAt: new Date(),
    },
    {
      id: 'usr-hr',
      email: 'hr@segacademy.com',
      fullName: 'HR One',
      passwordHash: '$argon2id$placeholder',
      status: AccountStatus.ACTIVE,
      roleId: 'role-hr',
      role: roles[2],
      createdAt: new Date(),
    },
  ];

  const employees: any[] = [];
  const internDetailsList: any[] = [];
  const invitationTokens: any[] = [];
  const refreshTokens: any[] = [];
  const auditLogs: any[] = [];

  const hydrateEmployee = (emp: any) => {
    if (!emp) return null;
    const user = users.find((u) => u.id === emp.userId) || null;
    const approvedBy = emp.approvedById
      ? users.find((u) => u.id === emp.approvedById) || null
      : null;
    const invs = invitationTokens
      .filter((t) => t.employeeId === emp.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return {
      ...emp,
      user: user
        ? {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            status: user.status,
            lastLoginAt: user.lastLoginAt || null,
            role: user.role,
          }
        : null,
      approvedBy: approvedBy
        ? {
            id: approvedBy.id,
            fullName: approvedBy.fullName,
            email: approvedBy.email,
            role: approvedBy.role ? { code: approvedBy.role.code, name: approvedBy.role.name } : null,
          }
        : null,
      department: null,
      team: null,
      internDetails: internDetailsList.find((i) => i.employeeId === emp.id) || null,
      invitationTokens: invs,
    };
  };

  const mockPrisma: any = {
    role: {
      findUnique: async ({ where }: any) =>
        roles.find((r) => (where.id && r.id === where.id) || (where.code && r.code === where.code)) ||
        null,
      findFirst: async ({ where }: any) => {
        if (where?.code) return roles.find((r) => r.code === where.code) || null;
        return null;
      },
    },
    user: {
      findUnique: async ({ where }: any) => {
        const user =
          users.find(
            (u) =>
              (where.id && u.id === where.id) ||
              (where.email && u.email === where.email),
          ) || null;
        if (!user) return null;
        const emp = employees.find((e) => e.userId === user.id) || null;
        return {
          ...user,
          role: roles.find((r) => r.id === user.roleId) || user.role,
          employee: emp
            ? {
                id: emp.id,
                employeeCode: emp.employeeCode,
                employmentType: emp.employmentType,
                approvalStatus: emp.approvalStatus,
              }
            : null,
          student: null,
        };
      },
      create: async ({ data }: any) => {
        const role = roles.find((r) => r.id === data.roleId) || null;
        const created = {
          id: `usr-${users.length + 1}`,
          lastLoginAt: null,
          createdAt: new Date(),
          ...data,
          role,
        };
        users.push(created);
        return created;
      },
      update: async ({ where, data }: any) => {
        const user = users.find((u) => u.id === where.id);
        if (user) Object.assign(user, data);
        return user;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const u of users) {
          if (where.id && u.id !== where.id) continue;
          if (where.status && typeof where.status === 'string' && u.status !== where.status) continue;
          if (where.status && typeof where.status === 'object' && Array.isArray(where.status.notIn) && where.status.notIn.includes(u.status)) continue;
          Object.assign(u, data);
          count++;
        }
        return { count };
      },
    },
    profileEmployee: {
      findUnique: async ({ where }: any) => {
        const emp =
          employees.find(
            (e) =>
              (where.id && e.id === where.id) ||
              (where.employeeCode && e.employeeCode === where.employeeCode) ||
              (where.userId && e.userId === where.userId),
          ) || null;
        return hydrateEmployee(emp);
      },
      create: async ({ data }: any) => {
        const created = {
          id: `emp-${employees.length + 1}`,
          approvalStatus: EmployeeApprovalStatus.PENDING_APPROVAL,
          approvedById: null,
          approvedAt: null,
          rejectionReason: null,
          invitedAt: null,
          activatedAt: null,
          createdAt: new Date(),
          ...data,
        };
        employees.push(created);
        return hydrateEmployee(created);
      },
      update: async ({ where, data }: any) => {
        const emp = employees.find((e) => e.id === where.id);
        if (emp) Object.assign(emp, data);
        return hydrateEmployee(emp);
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const emp of employees) {
          if (where.id && emp.id !== where.id) continue;
          if (where.approvalStatus && typeof where.approvalStatus === 'string' && emp.approvalStatus !== where.approvalStatus) continue;
          if (where.approvalStatus && typeof where.approvalStatus === 'object' && where.approvalStatus.not && emp.approvalStatus === where.approvalStatus.not) continue;
          if (where.activatedAt === null && emp.activatedAt !== null) continue;
          if (where.activatedAt && typeof where.activatedAt === 'object' && where.activatedAt.not === null && emp.activatedAt === null) continue;
          Object.assign(emp, data);
          count++;
        }
        return { count };
      },
      count: async () => employees.length,
    },
    internDetails: {
      create: async ({ data }: any) => {
        const created = { id: `int-${internDetailsList.length + 1}`, ...data };
        internDetailsList.push(created);
        return created;
      },
    },
    employeeInvitationToken: {
      findUnique: async ({ where }: any) => {
        const tok = invitationTokens.find((t) => t.tokenHash === where.tokenHash) || null;
        if (!tok) return null;
        const user = users.find((u) => u.id === tok.userId) || null;
        const emp = employees.find((e) => e.id === tok.employeeId) || null;
        return {
          ...tok,
          employee: emp || null,
          user: user
            ? {
                ...user,
                role: roles.find((r) => r.id === user.roleId) || user.role,
                employee: emp || null,
              }
            : null,
        };
      },
      create: async ({ data }: any) => {
        const duplicateActive = invitationTokens.some(
          (t) =>
            t.employeeId === data.employeeId &&
            t.usedAt === null &&
            t.revokedAt === null,
        );
        if (duplicateActive) {
          const err: any = new Error(
            'Unique constraint failed on employee_invitation_tokens_one_active_per_employee_key',
          );
          err.code = 'P2002';
          err.meta = { constraint: ['employee_invitation_tokens_one_active_per_employee_key'] };
          throw err;
        }
        const created = {
          id: `inv-${invitationTokens.length + 1}`,
          usedAt: null,
          revokedAt: null,
          createdAt: new Date(),
          ...data,
        };
        invitationTokens.push(created);
        return created;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const t of invitationTokens) {
          if (typeof where.id === 'string' && t.id !== where.id) continue;
          if (where.id && typeof where.id === 'object' && where.id.not && t.id === where.id.not) continue;
          if (where.employeeId && t.employeeId !== where.employeeId) continue;
          if (where.userId && t.userId !== where.userId) continue;
          if (where.usedAt === null && t.usedAt !== null) continue;
          if (where.revokedAt === null && t.revokedAt !== null) continue;
          if (where.expiresAt?.gt && t.expiresAt.getTime() <= where.expiresAt.gt.getTime()) continue;
          Object.assign(t, data);
          count++;
        }
        return { count };
      },
    },
    refreshToken: {
      create: async ({ data }: any) => {
        const rec = { id: `rt-${refreshTokens.length + 1}`, isRevoked: false, ...data };
        refreshTokens.push(rec);
        return rec;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const t of refreshTokens) {
          if (where.userId && t.userId !== where.userId) continue;
          if (where.isRevoked !== undefined && t.isRevoked !== where.isRevoked) continue;
          Object.assign(t, data);
          count++;
        }
        return { count };
      },
    },
    $transaction: async (cb: any) => cb(mockPrisma),
  };

  const mockAuditService = {
    log: async (entry: any) => {
      auditLogs.push(entry);
    },
  };

  const organizationService = new OrganizationService(
    mockPrisma,
    mockAuditService as any,
    passwordService,
  );
  const authService = new AuthService(
    mockPrisma,
    passwordService,
    tokenService,
    mockAuditService as any,
    tokenStorageService,
  );

  const actors: Record<'FOUNDER' | 'ADMIN' | 'HR' | 'EMPLOYEE', AuthenticatedUser> = {
    FOUNDER: {
      userId: 'usr-founder',
      email: 'founder@segacademy.com',
      fullName: 'Founder One',
      role: { id: 'role-founder', code: 'FOUNDER_SUPER_ADMIN', name: 'Founder' },
      roles: ['FOUNDER_SUPER_ADMIN'],
      permissions: [],
    },
    ADMIN: {
      userId: 'usr-admin',
      email: 'admin@segacademy.com',
      fullName: 'Admin One',
      role: { id: 'role-admin', code: 'ADMIN', name: 'Admin' },
      roles: ['ADMIN'],
      permissions: [],
    },
    HR: {
      userId: 'usr-hr',
      email: 'hr@segacademy.com',
      fullName: 'HR One',
      role: { id: 'role-hr', code: 'HR_MANAGER', name: 'HR Manager' },
      roles: ['HR_MANAGER'],
      permissions: [],
    },
    EMPLOYEE: {
      userId: 'usr-emp',
      email: 'emp@segacademy.com',
      fullName: 'Employee',
      role: { id: 'role-emp', code: 'EMPLOYEE', name: 'Employee' },
      roles: ['EMPLOYEE'],
      permissions: [],
    },
  };

  return {
    organizationService,
    authService,
    passwordService,
    tokenService,
    mockPrisma,
    users,
    employees,
    invitationTokens,
    refreshTokens,
    auditLogs,
    actors,
  };
}

describe('Employee Onboarding, Invitation, Activation & Approval Security Workflow', () => {
  let harness: ReturnType<typeof createStatefulOnboardingHarness>;

  beforeEach(() => {
    harness = createStatefulOnboardingHarness();
  });

  it('creates an INVITED employee with hashed password, single-use SHA-256 invitation token, and PENDING_APPROVAL state', async () => {
    const created = await harness.organizationService.createEmployee(
      {
        fullName: 'Alice Candidate',
        email: 'Alice.Candidate@segacademy.com',
        jobTitle: 'Academic Coordinator',
        employmentType: EmploymentType.FULL_TIME,
        joinDate: '2026-12-01',
        roleCode: 'EMPLOYEE',
      },
      harness.actors.HR,
    );

    assert.equal(created.email, 'alice.candidate@segacademy.com');
    assert.ok(created.employeeCode.startsWith('EMP-'));
    assert.equal(created.status, AccountStatus.INVITED);
    assert.equal(created.approvalStatus, EmployeeApprovalStatus.PENDING_APPROVAL);
    assert.ok(created.invitation.invitationToken, 'dev/non-prod invitation token returned');
    assert.ok(created.invitation.activationPath?.includes('/activate-employee?token='));

    const storedUser = harness.users.find((u) => u.email === 'alice.candidate@segacademy.com');
    assert.ok(storedUser);
    assert.ok(storedUser.passwordHash.startsWith('$argon2id$'));
    assert.equal(harness.invitationTokens.length, 1);

    const storedToken = harness.invitationTokens[0];
    assert.notEqual(storedToken.tokenHash, created.invitation.invitationToken);
    assert.equal(
      storedToken.tokenHash,
      harness.passwordService.hashToken(created.invitation.invitationToken!),
    );
    assert.equal(storedToken.usedAt, null);
    assert.equal(storedToken.revokedAt, null);
  });

  it('prevents HR_MANAGER from assigning ADMIN or FOUNDER_SUPER_ADMIN roles and prevents duplicate email/code', async () => {
    await assert.rejects(
      () =>
        harness.organizationService.createEmployee(
          {
            fullName: 'Escalation Target',
            email: 'esc1@segacademy.com',
            jobTitle: 'Director',
            employmentType: EmploymentType.FULL_TIME,
            joinDate: '2026-12-01',
            roleCode: 'ADMIN',
          },
          harness.actors.HR,
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    await assert.rejects(
      () =>
        harness.organizationService.createEmployee(
          {
            fullName: 'Escalation Founder',
            email: 'esc2@segacademy.com',
            jobTitle: 'Co-Founder',
            employmentType: EmploymentType.FULL_TIME,
            joinDate: '2026-12-01',
            roleCode: 'FOUNDER_SUPER_ADMIN',
          },
          harness.actors.HR,
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    await assert.rejects(
      () =>
        harness.organizationService.createEmployee(
          {
            fullName: 'Admin Escalates Founder',
            email: 'esc3@segacademy.com',
            jobTitle: 'Founder',
            employmentType: EmploymentType.FULL_TIME,
            joinDate: '2026-12-01',
            roleCode: 'FOUNDER_SUPER_ADMIN',
          },
          harness.actors.ADMIN,
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    await harness.organizationService.createEmployee(
      {
        employeeCode: 'EMP-UNIQ-1',
        fullName: 'First Emp',
        email: 'unique1@segacademy.com',
        jobTitle: 'Staff',
        employmentType: EmploymentType.FULL_TIME,
        joinDate: '2026-12-01',
      },
      harness.actors.HR,
    );

    await assert.rejects(
      () =>
        harness.organizationService.createEmployee(
          {
            employeeCode: 'EMP-UNIQ-2',
            fullName: 'Dup Email',
            email: 'unique1@segacademy.com',
            jobTitle: 'Staff',
            employmentType: EmploymentType.FULL_TIME,
            joinDate: '2026-12-01',
          },
          harness.actors.HR,
        ),
      (err: any) => err instanceof ConflictException,
    );

    await assert.rejects(
      () =>
        harness.organizationService.createEmployee(
          {
            employeeCode: 'EMP-UNIQ-1',
            fullName: 'Dup Code',
            email: 'unique2@segacademy.com',
            jobTitle: 'Staff',
            employmentType: EmploymentType.FULL_TIME,
            joinDate: '2026-12-01',
          },
          harness.actors.HR,
        ),
      (err: any) => err instanceof ConflictException,
    );
  });

  it('completes full invite -> resend -> single-use activate -> pending approval -> Founder approval -> login -> JwtAuthGuard flow', async () => {
    const created = await harness.organizationService.createEmployee(
      {
        employeeCode: 'EMP-FLOW-1',
        fullName: 'Flow Employee',
        email: 'flow.emp@segacademy.com',
        jobTitle: 'Counselor',
        employmentType: EmploymentType.FULL_TIME,
        joinDate: '2026-12-01',
        roleCode: 'EMPLOYEE',
      },
      harness.actors.HR,
    );
    const oldToken = created.invitation.invitationToken!;

    // Resend invitation revokes old token and issues new token
    const resent = await harness.organizationService.resendInvitation(
      created.id,
      harness.actors.HR,
    );
    const activeToken = resent.invitationToken!;
    assert.notEqual(activeToken, oldToken);
    assert.ok(harness.invitationTokens[0].revokedAt instanceof Date);

    // Old revoked token fails activation
    await assert.rejects(
      () =>
        harness.authService.activateEmployee({
          token: oldToken,
          password: 'StrongPassword123',
        }),
      (err: any) => err instanceof UnauthorizedException,
    );

    // Employee activates account with new token -> PENDING_APPROVAL, no JWT issued
    const activationResult = await harness.authService.activateEmployee({
      token: activeToken,
      password: 'StrongPassword123',
    });
    assert.equal(activationResult.success, true);
    assert.equal(activationResult.status, AccountStatus.PENDING_APPROVAL);
    assert.equal(activationResult.approvalStatus, EmployeeApprovalStatus.PENDING_APPROVAL);
    assert.equal((activationResult as any).tokens, undefined);

    const empRecord = harness.employees.find((e) => e.id === created.id);
    const userRecord = harness.users.find((u) => u.id === empRecord.userId);
    assert.equal(userRecord.status, AccountStatus.PENDING_APPROVAL);
    assert.equal(empRecord.approvalStatus, EmployeeApprovalStatus.PENDING_APPROVAL);
    assert.ok(empRecord.activatedAt instanceof Date);
    assert.ok(
      await harness.passwordService.verifyPassword(
        userRecord.passwordHash,
        'StrongPassword123',
      ),
    );

    // Single-use token replay fails
    await assert.rejects(
      () =>
        harness.authService.activateEmployee({
          token: activeToken,
          password: 'AnotherPassword123',
        }),
      (err: any) => err instanceof UnauthorizedException,
    );

    // Unapproved (PENDING_APPROVAL) account CANNOT log in even with correct password
    await assert.rejects(
      () =>
        harness.authService.login({
          email: 'flow.emp@segacademy.com',
          password: 'StrongPassword123',
          loginAs: LoginPortalRole.EMPLOYEE,
        }),
      (err: any) => err instanceof UnauthorizedException,
    );

    // HR_MANAGER CANNOT approve employee
    await assert.rejects(
      () =>
        harness.organizationService.approveEmployee(
          created.id,
          { notes: 'HR attempting approval' },
          harness.actors.HR,
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    // Founder approves employee -> ACTIVE + APPROVED
    const approved = await harness.organizationService.approveEmployee(
      created.id,
      { notes: 'Verified documents' },
      harness.actors.FOUNDER,
    );
    assert.equal(approved.status, AccountStatus.ACTIVE);
    assert.equal(approved.approvalStatus, EmployeeApprovalStatus.APPROVED);
    assert.ok(approved.approvedAt);
    assert.equal(approved.approvedBy?.id, harness.actors.FOUNDER.userId);

    // Approved & active employee CAN now log in cleanly
    const loginResult = await harness.authService.login({
      email: 'flow.emp@segacademy.com',
      password: 'StrongPassword123',
      loginAs: LoginPortalRole.EMPLOYEE,
    });
    assert.equal(loginResult.user.email, 'flow.emp@segacademy.com');
    assert.ok(loginResult.tokens.accessToken);
    assert.ok(loginResult.tokens.refreshToken);

    // JwtAuthGuard accepts token for ACTIVE + APPROVED employee
    const jwtGuard = new JwtAuthGuard(
      new Reflector(),
      harness.tokenService,
      harness.mockPrisma,
    );
    const makeCtx = (token: string) =>
      ({
        getHandler: () => (() => {}),
        getClass: () => class DummyController {},
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { authorization: `Bearer ${token}` },
          }),
        }),
      }) as any;

    const allowed = await jwtGuard.canActivate(makeCtx(loginResult.tokens.accessToken));
    assert.equal(allowed, true);
  });

  it('rejects expired tokens, unactivated approvals, self-approval, and blocks rejected/suspended users from login and JwtAuthGuard', async () => {
    const created = await harness.organizationService.createEmployee(
      {
        employeeCode: 'EMP-REJ-1',
        fullName: 'Reject Target',
        email: 'reject.target@segacademy.com',
        jobTitle: 'Trainer',
        employmentType: EmploymentType.CONTRACT,
        joinDate: '2026-12-01',
        roleCode: 'EMPLOYEE',
      },
      harness.actors.ADMIN,
    );

    // Cannot approve an INVITED employee before activation
    await assert.rejects(
      () =>
        harness.organizationService.approveEmployee(
          created.id,
          {},
          harness.actors.FOUNDER,
        ),
      (err: any) => err instanceof BadRequestException,
    );

    // Expired invitation token cannot activate
    const savedInv = harness.invitationTokens[0];
    savedInv.expiresAt = new Date(Date.now() - 60_000);
    await assert.rejects(
      () =>
        harness.authService.activateEmployee({
          token: created.invitation.invitationToken!,
          password: 'ValidPassword123',
        }),
      (err: any) => err instanceof UnauthorizedException,
    );

    // Resend fresh token, activate, then test rejection & self-approval guards
    const resent = await harness.organizationService.resendInvitation(
      created.id,
      harness.actors.HR,
    );
    await harness.authService.activateEmployee({
      token: resent.invitationToken!,
      password: 'ValidPassword123',
    });

    // Resend fails after activation
    await assert.rejects(
      () =>
        harness.organizationService.resendInvitation(created.id, harness.actors.HR),
      (err: any) => err instanceof BadRequestException,
    );

    // Self-approval blocked even if actor has FOUNDER role
    const emp = harness.employees.find((e) => e.id === created.id);
    await assert.rejects(
      () =>
        harness.organizationService.approveEmployee(
          created.id,
          {},
          { ...harness.actors.FOUNDER, userId: emp.userId },
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    // Reject requires a real reason
    await assert.rejects(
      () =>
        harness.organizationService.rejectEmployee(
          created.id,
          { reason: '   ' },
          harness.actors.ADMIN,
        ),
      (err: any) => err instanceof BadRequestException,
    );

    // Admin rejects employee -> REJECTED + blocks login + cannot force ACTIVE via status
    const rejected = await harness.organizationService.rejectEmployee(
      created.id,
      { reason: 'Incomplete background verification' },
      harness.actors.ADMIN,
    );
    assert.equal(rejected.status, AccountStatus.REJECTED);
    assert.equal(rejected.approvalStatus, EmployeeApprovalStatus.REJECTED);
    assert.equal(rejected.rejectionReason, 'Incomplete background verification');

    await assert.rejects(
      () =>
        harness.organizationService.updateEmployeeStatus(
          created.id,
          { status: AccountStatus.ACTIVE },
          harness.actors.FOUNDER,
        ),
      (err: any) => err instanceof ForbiddenException,
    );

    await assert.rejects(
      () =>
        harness.authService.login({
          email: 'reject.target@segacademy.com',
          password: 'ValidPassword123',
          loginAs: LoginPortalRole.EMPLOYEE,
        }),
      (err: any) => err instanceof UnauthorizedException,
    );

    // Even if a pre-existing JWT existed for this user, JwtAuthGuard now rejects REJECTED user
    const forgedOrOldAccess = harness.tokenService.signAccessToken({
      sub: emp.userId,
      email: 'reject.target@segacademy.com',
      roleCode: 'EMPLOYEE',
      fullName: 'Reject Target',
      employeeId: emp.id,
    });
    const jwtGuard = new JwtAuthGuard(
      new Reflector(),
      harness.tokenService,
      harness.mockPrisma,
    );
    await assert.rejects(
      () =>
        jwtGuard.canActivate({
          getHandler: () => (() => {}),
          getClass: () => class DummyController {},
          switchToHttp: () => ({
            getRequest: () => ({
              headers: { authorization: `Bearer ${forgedOrOldAccess}` },
            }),
          }),
        } as any),
      (err: any) => err instanceof UnauthorizedException,
    );
  });

  it('enforces controller RBAC metadata on OrganizationController and @Public on AuthController.activateEmployee', () => {
    const reflector = new Reflector();

    const createRoles = reflector.get<string[]>(
      ROLES_KEY,
      OrganizationController.prototype.createEmployee,
    );
    const listRoles = reflector.get<string[]>(
      ROLES_KEY,
      OrganizationController.prototype.getEmployees,
    );
    const resendRoles = reflector.get<string[]>(
      ROLES_KEY,
      OrganizationController.prototype.resendInvitation,
    );
    const approveRoles = reflector.get<string[]>(
      ROLES_KEY,
      OrganizationController.prototype.approveEmployee,
    );
    const rejectRoles = reflector.get<string[]>(
      ROLES_KEY,
      OrganizationController.prototype.rejectEmployee,
    );
    const statusRoles = reflector.get<string[]>(
      ROLES_KEY,
      OrganizationController.prototype.updateEmployeeStatus,
    );
    const activateIsPublic = reflector.get<boolean>(
      IS_PUBLIC_KEY,
      AuthController.prototype.activateEmployee,
    );

    assert.deepEqual(createRoles, ['FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER']);
    assert.deepEqual(listRoles, ['FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER']);
    assert.deepEqual(resendRoles, ['FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER']);
    assert.deepEqual(approveRoles, ['FOUNDER_SUPER_ADMIN', 'ADMIN']);
    assert.deepEqual(rejectRoles, ['FOUNDER_SUPER_ADMIN', 'ADMIN']);
    assert.deepEqual(statusRoles, ['FOUNDER_SUPER_ADMIN', 'ADMIN']);
    assert.equal(activateIsPublic, true);

    // RolesGuard rejects HR_MANAGER when handler requires ['FOUNDER_SUPER_ADMIN', 'ADMIN']
    const rolesGuard = new RolesGuard(reflector);
    assert.throws(
      () =>
        rolesGuard.canActivate({
          getHandler: () => OrganizationController.prototype.approveEmployee,
          getClass: () => OrganizationController,
          switchToHttp: () => ({
            getRequest: () => ({ user: harness.actors.HR }),
          }),
        } as any),
      (err: any) => err instanceof ForbiddenException,
    );

    assert.equal(
      rolesGuard.canActivate({
        getHandler: () => OrganizationController.prototype.approveEmployee,
        getClass: () => OrganizationController,
        switchToHttp: () => ({
          getRequest: () => ({ user: harness.actors.FOUNDER }),
        }),
      } as any),
      true,
    );
  });

  it('revokes expired unused tokens before replacement, handles concurrent resend unique conflicts, and guards concurrent approve/reject races', async () => {
    const created = await harness.organizationService.createEmployee(
      {
        employeeCode: 'EMP-CONC-1',
        fullName: 'Concurrency Check',
        email: 'concurrency@segacademy.com',
        jobTitle: 'Analyst',
        employmentType: EmploymentType.FULL_TIME,
        joinDate: '2026-12-01',
        roleCode: 'EMPLOYEE',
      },
      harness.actors.HR,
    );

    // Mark initial token as expired (but unused & unrevoked) and confirm resend revokes it
    harness.invitationTokens[0].expiresAt = new Date(Date.now() - 120_000);
    const resent = await harness.organizationService.resendInvitation(
      created.id,
      harness.actors.HR,
    );
    assert.ok(harness.invitationTokens[0].revokedAt instanceof Date);
    const activeTokens = harness.invitationTokens.filter(
      (t) => t.employeeId === created.id && t.usedAt === null && t.revokedAt === null,
    );
    assert.equal(activeTokens.length, 1);
    assert.ok(resent.invitationToken);

    // Simulate a P2002 race on the partial unique index and verify ConflictException without extra row
    const origUpdateMany = harness.mockPrisma.employeeInvitationToken.updateMany;
    harness.mockPrisma.employeeInvitationToken.updateMany = async () => ({ count: 0 });
    await assert.rejects(
      () => harness.organizationService.resendInvitation(created.id, harness.actors.HR),
      (err: any) => err instanceof ConflictException,
    );
    harness.mockPrisma.employeeInvitationToken.updateMany = origUpdateMany;
    const postConflictActive = harness.invitationTokens.filter(
      (t) => t.employeeId === created.id && t.usedAt === null && t.revokedAt === null,
    );
    assert.equal(postConflictActive.length, 1);

    // Activate account so it enters PENDING_APPROVAL
    await harness.authService.activateEmployee({
      token: resent.invitationToken!,
      password: 'StrongPassword123',
    });

    // Simulate concurrent approval conflict (another request flips approvalStatus mid-flight)
    const origEmpFindUnique = harness.mockPrisma.profileEmployee.findUnique;
    const empRow = harness.employees.find((e) => e.id === created.id)!;
    let simulatedRaceDone = false;
    const origTx = harness.mockPrisma.$transaction;
    harness.mockPrisma.$transaction = async (cb: any) => {
      if (!simulatedRaceDone) {
        simulatedRaceDone = true;
        empRow.approvalStatus = EmployeeApprovalStatus.REJECTED;
      }
      return origTx(cb);
    };

    await assert.rejects(
      () =>
        harness.organizationService.approveEmployee(
          created.id,
          { notes: 'Should detect race' },
          harness.actors.FOUNDER,
        ),
      (err: any) => err instanceof ConflictException,
    );

    // Restore state & transaction and confirm legitimate approval + audit entry succeed
    harness.mockPrisma.$transaction = origTx;
    harness.mockPrisma.profileEmployee.findUnique = origEmpFindUnique;
    empRow.approvalStatus = EmployeeApprovalStatus.PENDING_APPROVAL;
    await harness.organizationService.approveEmployee(
      created.id,
      { notes: 'Clean approval' },
      harness.actors.FOUNDER,
    );
    assert.ok(
      harness.auditLogs.some(
        (a) => a.action === 'EMPLOYEE_APPROVED' && a.resourceId === created.id,
      ),
    );
  });
});
