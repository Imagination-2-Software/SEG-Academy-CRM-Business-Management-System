import 'reflect-metadata';
import { describe, it, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AuthService } from '../auth.service';
import { PasswordService } from '../password.service';
import { TokenService } from '../token.service';
import { TokenStorageService } from '../token-storage.service';
import { LoginDto, LoginPortalRole } from '../dto/auth.dto';

describe('AuthService Login-As Portal Verification & Security Suite', () => {
  const passwordService = new PasswordService();
  const mockConfigService = {
    get: (key: string) => {
      if (key === 'JWT_SECRET') return 'test-super-secret-key-at-least-32-chars-long!';
      if (key === 'JWT_EXPIRES_IN') return '15m';
      if (key === 'JWT_REFRESH_EXPIRES_IN') return '30d';
      return null;
    },
  };
  const tokenService = new TokenService(mockConfigService as any);

  let users: any[] = [];
  let refreshTokens: any[] = [];
  let auditLogs: any[] = [];
  let authService: AuthService;

  const rolesMap: Record<string, { id: string; code: string; name: string }> = {
    FOUNDER_SUPER_ADMIN: { id: 'r-founder', code: 'FOUNDER_SUPER_ADMIN', name: 'Founder & Super Admin' },
    ADMIN: { id: 'r-admin', code: 'ADMIN', name: 'Administrator' },
    HR_MANAGER: { id: 'r-hr', code: 'HR_MANAGER', name: 'HR Manager' },
    FINANCE_MANAGER: { id: 'r-fin', code: 'FINANCE_MANAGER', name: 'Finance Manager' },
    EMPLOYEE: { id: 'r-emp', code: 'EMPLOYEE', name: 'Employee' },
    EMPLOYEE_INTERN: { id: 'r-intern', code: 'EMPLOYEE_INTERN', name: 'Employee / Intern' },
    TEAM_LEADER: { id: 'r-lead', code: 'TEAM_LEADER', name: 'Team Leader' },
    TRAINER_FACULTY: { id: 'r-faculty', code: 'TRAINER_FACULTY', name: 'Trainer / Faculty' },
    STUDENT: { id: 'r-student', code: 'STUDENT', name: 'Student' },
  };

  let sharedPasswordHash: string;

  beforeEach(async () => {
    sharedPasswordHash = await passwordService.hashPassword('ValidPassword123!');
    refreshTokens = [];
    auditLogs = [];

    users = Object.entries(rolesMap).map(([code, role], idx) => ({
      id: `usr-${idx + 1}`,
      email: `${code.toLowerCase()}@segacademy.com`,
      fullName: `Test ${role.name}`,
      passwordHash: sharedPasswordHash,
      status: 'ACTIVE',
      roleId: role.id,
      role,
      employee: code !== 'STUDENT' ? { id: `emp-${idx + 1}`, employmentType: code === 'TRAINER_FACULTY' ? 'FACULTY_TRAINER' : 'FULL_TIME' } : null,
    }));

    // Add disabled/suspended user
    users.push({
      id: 'usr-disabled',
      email: 'disabled@segacademy.com',
      fullName: 'Disabled User',
      passwordHash: sharedPasswordHash,
      status: 'SUSPENDED',
      roleId: rolesMap.EMPLOYEE.id,
      role: rolesMap.EMPLOYEE,
      employee: { id: 'emp-disabled', employmentType: 'FULL_TIME' },
    });

    const mockPrisma: any = {
      user: {
        findUnique: async ({ where }: any) => {
          if (where.email) return users.find((u) => u.email === where.email) || null;
          if (where.id) return users.find((u) => u.id === where.id) || null;
          return null;
        },
        update: async ({ where, data }: any) => {
          const user = users.find((u) => u.id === where.id);
          if (user) Object.assign(user, data);
          return user;
        },
      },
      profileStudent: {
        findUnique: async ({ where }: any) => {
          if (where.email === 'student@segacademy.com') return { id: 'stu-profile-1' };
          return null;
        },
      },
      refreshToken: {
        create: async ({ data }: any) => {
          const rec = { id: `rt-${refreshTokens.length + 1}`, isRevoked: false, ...data };
          refreshTokens.push(rec);
          return rec;
        },
        findUnique: async ({ where }: any) => {
          const rec = refreshTokens.find((t) => t.tokenHash === where.tokenHash);
          if (!rec) return null;
          const user = users.find((u) => u.id === rec.userId);
          return { ...rec, user };
        },
        update: async ({ where, data }: any) => {
          const rec = refreshTokens.find((t) => t.id === where.id);
          if (rec) Object.assign(rec, data);
          return rec;
        },
        updateMany: async ({ where, data }: any) => {
          let count = 0;
          refreshTokens.forEach((t) => {
            if ((!where.userId || t.userId === where.userId) && (!where.tokenHash || t.tokenHash === where.tokenHash)) {
              Object.assign(t, data);
              count++;
            }
          });
          return { count };
        },
      },
    };

    const mockAudit: any = {
      log: async (entry: any) => {
        auditLogs.push(entry);
      },
    };

    authService = new AuthService(
      mockPrisma,
      passwordService,
      tokenService,
      mockAudit,
      new TokenStorageService(),
    );
  });

  // ---------------------------------------------------------------------------
  // 1. DTO VALIDATION FOR LOGIN AS DROPDOWN
  // ---------------------------------------------------------------------------
  it('1. LoginDto validates all 6 LoginPortalRole enum options and rejects invalid values', async () => {
    for (const portalRole of Object.values(LoginPortalRole)) {
      const dto = plainToInstance(LoginDto, {
        loginAs: portalRole,
        email: 'admin@segacademy.com',
        password: 'ValidPassword123!',
      });
      const errors = await validate(dto);
      assert.equal(errors.length, 0, `Expected ${portalRole} to pass validation`);
    }

    const badDto = plainToInstance(LoginDto, {
      loginAs: 'SUPER_HACKER',
      email: 'admin@segacademy.com',
      password: 'ValidPassword123!',
    });
    const badErrors = await validate(badDto);
    assert.ok(badErrors.some((e) => e.property === 'loginAs'));

    const nullDto = plainToInstance(LoginDto, {
      loginAs: null,
      email: 'admin@segacademy.com',
      password: 'ValidPassword123!',
    });
    const nullErrors = await validate(nullDto);
    assert.ok(nullErrors.some((e) => e.property === 'loginAs'));

    const emptyDto = plainToInstance(LoginDto, {
      loginAs: '',
      email: 'admin@segacademy.com',
      password: 'ValidPassword123!',
    });
    const emptyErrors = await validate(emptyDto);
    assert.ok(emptyErrors.some((e) => e.property === 'loginAs'));
  });

  // ---------------------------------------------------------------------------
  // 2. ROLE MATCHING & REDIRECT VERIFICATION FOR ALL 6 PORTALS
  // ---------------------------------------------------------------------------
  it('2. Allows all 6 authorized role combinations and resolves role-specific redirects', async () => {
    const cases: Array<{ email: string; loginAs: LoginPortalRole; expectedRedirect: string }> = [
      { email: 'founder_super_admin@segacademy.com', loginAs: LoginPortalRole.ADMIN_FOUNDER, expectedRedirect: '/dashboard' },
      { email: 'admin@segacademy.com', loginAs: LoginPortalRole.ADMIN_FOUNDER, expectedRedirect: '/dashboard' },
      { email: 'hr_manager@segacademy.com', loginAs: LoginPortalRole.HR_MANAGER, expectedRedirect: '/hr/dashboard' },
      { email: 'finance_manager@segacademy.com', loginAs: LoginPortalRole.FINANCE_MANAGER, expectedRedirect: '/finance/dashboard' },
      { email: 'employee@segacademy.com', loginAs: LoginPortalRole.EMPLOYEE, expectedRedirect: '/employee/dashboard' },
      { email: 'employee_intern@segacademy.com', loginAs: LoginPortalRole.EMPLOYEE, expectedRedirect: '/employee/dashboard' },
      { email: 'team_leader@segacademy.com', loginAs: LoginPortalRole.EMPLOYEE, expectedRedirect: '/employee/dashboard' },
      { email: 'trainer_faculty@segacademy.com', loginAs: LoginPortalRole.EMPLOYEE, expectedRedirect: '/employee/dashboard' },
      { email: 'trainer_faculty@segacademy.com', loginAs: LoginPortalRole.FACULTY_ACADEMIC, expectedRedirect: '/academics/timetable' },
      { email: 'student@segacademy.com', loginAs: LoginPortalRole.STUDENT, expectedRedirect: '/student/dashboard' },
    ];

    for (const tc of cases) {
      const res = await authService.login({
        email: tc.email,
        password: 'ValidPassword123!',
        loginAs: tc.loginAs,
      });
      assert.equal(res.redirectUrl, tc.expectedRedirect, `Redirect mismatch for ${tc.email} as ${tc.loginAs}`);
      assert.ok(res.tokens.accessToken);
      assert.ok(res.tokens.refreshToken);
    }
  });

  // ---------------------------------------------------------------------------
  // 3. ROLE MISMATCH REJECTION & AUDIT LOGGING (CRITICAL PORTAL ISOLATION)
  // ---------------------------------------------------------------------------
  it('3. Rejects Founder+Student, Student+Founder, and all HR/Finance/Employee/Faculty mismatches without issuing tokens', async () => {
    const mismatchCases: Array<{ email: string; loginAs: LoginPortalRole; expectedDbRole: string }> = [
      // Critical regression: Founder MUST be denied when selecting Student or other non-founder portals
      { email: 'founder_super_admin@segacademy.com', loginAs: LoginPortalRole.STUDENT, expectedDbRole: 'FOUNDER_SUPER_ADMIN' },
      { email: 'founder_super_admin@segacademy.com', loginAs: LoginPortalRole.HR_MANAGER, expectedDbRole: 'FOUNDER_SUPER_ADMIN' },
      { email: 'founder_super_admin@segacademy.com', loginAs: LoginPortalRole.FINANCE_MANAGER, expectedDbRole: 'FOUNDER_SUPER_ADMIN' },
      { email: 'founder_super_admin@segacademy.com', loginAs: LoginPortalRole.EMPLOYEE, expectedDbRole: 'FOUNDER_SUPER_ADMIN' },
      { email: 'founder_super_admin@segacademy.com', loginAs: LoginPortalRole.FACULTY_ACADEMIC, expectedDbRole: 'FOUNDER_SUPER_ADMIN' },
      // Admin cannot log in through department/student/faculty portals
      { email: 'admin@segacademy.com', loginAs: LoginPortalRole.STUDENT, expectedDbRole: 'ADMIN' },
      { email: 'admin@segacademy.com', loginAs: LoginPortalRole.EMPLOYEE, expectedDbRole: 'ADMIN' },
      { email: 'admin@segacademy.com', loginAs: LoginPortalRole.HR_MANAGER, expectedDbRole: 'ADMIN' },
      { email: 'admin@segacademy.com', loginAs: LoginPortalRole.FINANCE_MANAGER, expectedDbRole: 'ADMIN' },
      { email: 'admin@segacademy.com', loginAs: LoginPortalRole.FACULTY_ACADEMIC, expectedDbRole: 'ADMIN' },
      // Student cannot log in through Founder, HR, Finance, Employee, or Faculty portals
      { email: 'student@segacademy.com', loginAs: LoginPortalRole.ADMIN_FOUNDER, expectedDbRole: 'STUDENT' },
      { email: 'student@segacademy.com', loginAs: LoginPortalRole.HR_MANAGER, expectedDbRole: 'STUDENT' },
      { email: 'student@segacademy.com', loginAs: LoginPortalRole.FINANCE_MANAGER, expectedDbRole: 'STUDENT' },
      { email: 'student@segacademy.com', loginAs: LoginPortalRole.EMPLOYEE, expectedDbRole: 'STUDENT' },
      { email: 'student@segacademy.com', loginAs: LoginPortalRole.FACULTY_ACADEMIC, expectedDbRole: 'STUDENT' },
      // HR / Finance / Employee / Faculty cross-portal mismatches
      { email: 'hr_manager@segacademy.com', loginAs: LoginPortalRole.ADMIN_FOUNDER, expectedDbRole: 'HR_MANAGER' },
      { email: 'hr_manager@segacademy.com', loginAs: LoginPortalRole.FINANCE_MANAGER, expectedDbRole: 'HR_MANAGER' },
      { email: 'hr_manager@segacademy.com', loginAs: LoginPortalRole.STUDENT, expectedDbRole: 'HR_MANAGER' },
      { email: 'finance_manager@segacademy.com', loginAs: LoginPortalRole.ADMIN_FOUNDER, expectedDbRole: 'FINANCE_MANAGER' },
      { email: 'finance_manager@segacademy.com', loginAs: LoginPortalRole.HR_MANAGER, expectedDbRole: 'FINANCE_MANAGER' },
      { email: 'employee_intern@segacademy.com', loginAs: LoginPortalRole.FINANCE_MANAGER, expectedDbRole: 'EMPLOYEE_INTERN' },
      { email: 'employee_intern@segacademy.com', loginAs: LoginPortalRole.FACULTY_ACADEMIC, expectedDbRole: 'EMPLOYEE_INTERN' },
      { email: 'trainer_faculty@segacademy.com', loginAs: LoginPortalRole.ADMIN_FOUNDER, expectedDbRole: 'TRAINER_FACULTY' },
      { email: 'trainer_faculty@segacademy.com', loginAs: LoginPortalRole.STUDENT, expectedDbRole: 'TRAINER_FACULTY' },
    ];

    for (const mc of mismatchCases) {
      await assert.rejects(
        async () =>
          authService.login({
            email: mc.email,
            password: 'ValidPassword123!',
            loginAs: mc.loginAs,
            redirect: '/dashboard',
          }),
        (err: any) =>
          err instanceof ForbiddenException &&
          err.message.includes('not authorized for the selected portal'),
      );
    }

    // Rejected logins MUST NOT create any refresh token session
    assert.equal(refreshTokens.length, 0);

    // Manipulated loginAs value passed directly to service must also fail without issuing tokens
    await assert.rejects(
      async () =>
        authService.login({
          email: 'founder_super_admin@segacademy.com',
          password: 'ValidPassword123!',
          loginAs: 'MANIPULATED_PORTAL' as any,
        }),
      (err: any) => err instanceof ForbiddenException,
    );
    assert.equal(refreshTokens.length, 0);

    // Audit log must capture every role mismatch attempt with authoritative DB role
    assert.equal(auditLogs.length, mismatchCases.length + 1);
    assert.equal(auditLogs[0].action, 'LOGIN_PORTAL_ROLE_MISMATCH');
    assert.equal(auditLogs[0].payload.databaseRole, 'FOUNDER_SUPER_ADMIN');
    assert.equal(auditLogs[0].payload.requestedPortal, LoginPortalRole.STUDENT);
  });

  // ---------------------------------------------------------------------------
  // 4. CREDENTIAL, DISABLED USER & ENUMERATION RESISTANCE
  // ---------------------------------------------------------------------------
  it('4. Rejects invalid password, disabled user, and non-existent user without disclosing portal mismatch', async () => {
    // Wrong password even with mismatched portal must return generic 401 (no role enumeration)
    await assert.rejects(
      async () =>
        authService.login({
          email: 'student@segacademy.com',
          password: 'WrongPassword123!',
          loginAs: LoginPortalRole.ADMIN_FOUNDER,
        }),
      (err: any) =>
        err instanceof UnauthorizedException &&
        err.message === 'Invalid email or password.',
    );

    // Suspended/disabled account must return generic 401
    await assert.rejects(
      async () =>
        authService.login({
          email: 'disabled@segacademy.com',
          password: 'ValidPassword123!',
          loginAs: LoginPortalRole.EMPLOYEE,
        }),
      (err: any) =>
        err instanceof UnauthorizedException &&
        err.message === 'Invalid email or password.',
    );

    // Non-existent user must return generic 401
    await assert.rejects(
      async () =>
        authService.login({
          email: 'nobody@segacademy.com',
          password: 'ValidPassword123!',
          loginAs: LoginPortalRole.ADMIN_FOUNDER,
        }),
      (err: any) =>
        err instanceof UnauthorizedException &&
        err.message === 'Invalid email or password.',
    );
  });

  // ---------------------------------------------------------------------------
  // 5. OPEN REDIRECT & CROSS-PORTAL REDIRECT PROTECTION
  // ---------------------------------------------------------------------------
  it('5. Rejects open redirects and unauthorized cross-portal redirects in resolveAuthorizedRedirect', () => {
    const attacks = [
      'https://evil.com',
      'http://phishing.site/login',
      '//evil.com/steal',
      '/\\evil.com',
      'javascript:alert(1)',
      '/dashboard\nSet-Cookie: hacked=1',
    ];

    for (const attack of attacks) {
      assert.equal(
        authService.resolveAuthorizedRedirect('ADMIN', LoginPortalRole.ADMIN_FOUNDER, attack),
        '/dashboard',
      );
      assert.equal(
        authService.resolveAuthorizedRedirect('STUDENT', LoginPortalRole.STUDENT, attack),
        '/student/dashboard',
      );
    }

    // Student cannot force redirect to /dashboard or /hr/dashboard
    assert.equal(
      authService.resolveAuthorizedRedirect('STUDENT', LoginPortalRole.STUDENT, '/dashboard'),
      '/student/dashboard',
    );
    assert.equal(
      authService.resolveAuthorizedRedirect('HR_MANAGER', LoginPortalRole.HR_MANAGER, '/finance/invoices'),
      '/hr/dashboard',
    );

    // Legitimate role-permitted AND portal-scoped deep-link is preserved
    assert.equal(
      authService.resolveAuthorizedRedirect('FINANCE_MANAGER', LoginPortalRole.FINANCE_MANAGER, '/finance/invoices'),
      '/finance/invoices',
    );
    assert.equal(
      authService.resolveAuthorizedRedirect('TRAINER_FACULTY', LoginPortalRole.FACULTY_ACADEMIC, '/academics/exams'),
      '/academics/exams',
    );

    // Cross-portal redirect containment: TRAINER_FACULTY logging into EMPLOYEE portal cannot pivot to /academics via redirect query
    assert.equal(
      authService.resolveAuthorizedRedirect('TRAINER_FACULTY', LoginPortalRole.EMPLOYEE, '/academics/exams'),
      '/employee/dashboard',
    );

    // resolveAuthorizedRedirect rejects mismatched role+portal combinations directly
    assert.throws(
      () => authService.resolveAuthorizedRedirect('FOUNDER_SUPER_ADMIN', LoginPortalRole.STUDENT, '/dashboard'),
      (err: any) => err instanceof ForbiddenException,
    );
  });
});
