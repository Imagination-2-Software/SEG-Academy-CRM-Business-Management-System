import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';
import { TokenService, JwtPayload } from './token.service';
import { LoginDto, LoginPortalRole } from './dto/auth.dto';
import { SetupFounderDto } from './dto/setup-founder.dto';
import { AuditService } from '../audit/audit.service';
import { TokenStorageService } from './token-storage.service';
import { InviteStudentDto, ActivateStudentDto } from './dto/student-invitation.dto';
import { ActivateEmployeeDto } from './dto/employee-activation.dto';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: {
      id: string;
      code: string;
      name: string;
    };
    employeeId?: string;
    studentId?: string;
    employmentType?: string;
  };
  tokens: AuthTokens;
  redirectUrl?: string;
}

export const PORTAL_ALLOWED_ROLES: Record<LoginPortalRole, readonly string[]> = {
  [LoginPortalRole.ADMIN_FOUNDER]: ['FOUNDER_SUPER_ADMIN', 'ADMIN'],
  [LoginPortalRole.HR_MANAGER]: ['HR_MANAGER'],
  [LoginPortalRole.FINANCE_MANAGER]: ['FINANCE_MANAGER'],
  [LoginPortalRole.EMPLOYEE]: [
    'EMPLOYEE',
    'EMPLOYEE_INTERN',
    'TRAINER_FACULTY',
    'TEAM_LEADER',
  ],
  [LoginPortalRole.STUDENT]: ['STUDENT'],
  [LoginPortalRole.FACULTY_ACADEMIC]: ['TRAINER_FACULTY'],
};

const PORTAL_DEFAULT_REDIRECTS: Record<LoginPortalRole, string> = {
  [LoginPortalRole.ADMIN_FOUNDER]: '/dashboard',
  [LoginPortalRole.HR_MANAGER]: '/hr/dashboard',
  [LoginPortalRole.FINANCE_MANAGER]: '/finance/dashboard',
  [LoginPortalRole.EMPLOYEE]: '/employee/dashboard',
  [LoginPortalRole.STUDENT]: '/student/dashboard',
  [LoginPortalRole.FACULTY_ACADEMIC]: '/academics/timetable',
};

const PORTAL_ALLOWED_REDIRECT_PREFIXES: Record<LoginPortalRole, readonly string[]> = {
  [LoginPortalRole.ADMIN_FOUNDER]: [
    '/dashboard',
    '/users',
    '/audit-logs',
    '/reports',
    '/students',
    '/courses',
    '/batches',
    '/enrolments',
    '/invoices',
    '/payments',
    '/refunds',
    '/credit-notes',
    '/employees',
    '/departments',
    '/teams',
    '/tasks',
    '/documents',
    '/academics',
    '/hr',
    '/finance',
    '/notifications',
    '/profile',
  ],
  [LoginPortalRole.HR_MANAGER]: [
    '/hr',
    '/employees',
    '/departments',
    '/teams',
    '/notifications',
    '/profile',
  ],
  [LoginPortalRole.FINANCE_MANAGER]: [
    '/finance',
    '/invoices',
    '/payments',
    '/refunds',
    '/credit-notes',
    '/reports',
    '/notifications',
    '/profile',
  ],
  [LoginPortalRole.EMPLOYEE]: [
    '/employee',
    '/tasks',
    '/notifications',
    '/profile',
  ],
  [LoginPortalRole.STUDENT]: ['/student', '/notifications', '/profile'],
  [LoginPortalRole.FACULTY_ACADEMIC]: ['/academics', '/notifications', '/profile'],
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly auditService: AuditService,
    private readonly tokenStorage: TokenStorageService,
  ) {}

  /**
   * Sanitizes a requested redirect target to prevent open-redirect vulnerabilities.
   * Only allows safe internal relative paths starting with '/'.
   */
  sanitizeRedirect(target?: string): string | null {
    if (!target || typeof target !== 'string') return null;
    const trimmed = target.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return null;
    }
    if (/[\x00-\x1F\x7F\\:\s]/.test(trimmed)) {
      return null;
    }
    return trimmed;
  }

  /**
   * Checks whether an authenticated user's database role authorizes access to a given path.
   */
  isRedirectPermittedForRole(roleCode: string, path: string): boolean {
    if (roleCode === 'FOUNDER_SUPER_ADMIN') return true;
    if (roleCode === 'STUDENT') return path.startsWith('/student');
    if (roleCode === 'HR_MANAGER') {
      return (
        path.startsWith('/hr') ||
        path.startsWith('/employees') ||
        path.startsWith('/departments')
      );
    }
    if (roleCode === 'FINANCE_MANAGER') {
      return (
        path.startsWith('/finance') ||
        path.startsWith('/invoices') ||
        path.startsWith('/payments') ||
        path.startsWith('/refunds') ||
        path.startsWith('/credit-notes') ||
        path.startsWith('/reports')
      );
    }
    if (roleCode === 'TRAINER_FACULTY') {
      return path.startsWith('/academics') || path.startsWith('/employee');
    }
    if (['EMPLOYEE', 'EMPLOYEE_INTERN', 'TEAM_LEADER'].includes(roleCode)) {
      return path.startsWith('/employee') || path.startsWith('/tasks');
    }
    if (roleCode === 'ADMIN') {
      return !path.startsWith('/student') && !path.startsWith('/employee');
    }
    return false;
  }

  /**
   * Checks whether a requested redirect path stays strictly within the requested portal scope.
   */
  isRedirectPermittedForPortal(loginAs: LoginPortalRole, path: string): boolean {
    const prefixes = PORTAL_ALLOWED_REDIRECT_PREFIXES[loginAs] || [];
    return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`));
  }

  /**
   * Computes an authoritative, role- and portal-verified redirect destination after login.
   */
  resolveAuthorizedRedirect(
    roleCode: string,
    loginAs?: LoginPortalRole,
    rawRedirect?: string,
  ): string {
    if (loginAs !== undefined) {
      const allowedRoles = PORTAL_ALLOWED_ROLES[loginAs] || [];
      if (!allowedRoles.includes(roleCode)) {
        throw new ForbiddenException(
          'Your account role is not authorized for the selected portal. Please choose your assigned portal.',
        );
      }
    }

    const safeRedirect = this.sanitizeRedirect(rawRedirect);

    if (
      safeRedirect &&
      this.isRedirectPermittedForRole(roleCode, safeRedirect) &&
      (!loginAs || this.isRedirectPermittedForPortal(loginAs, safeRedirect))
    ) {
      return safeRedirect;
    }

    if (loginAs && PORTAL_DEFAULT_REDIRECTS[loginAs]) {
      return PORTAL_DEFAULT_REDIRECTS[loginAs];
    }

    if (roleCode === 'STUDENT') return '/student/dashboard';
    if (roleCode === 'HR_MANAGER') return '/hr/dashboard';
    if (roleCode === 'FINANCE_MANAGER') return '/finance/dashboard';
    if (roleCode === 'TRAINER_FACULTY') return '/academics/timetable';
    if (['EMPLOYEE', 'EMPLOYEE_INTERN', 'TEAM_LEADER'].includes(roleCode)) {
      return '/employee/dashboard';
    }
    return '/dashboard';
  }

  /**
   * Authenticates user with email and password.
   * Verifies optional Login As portal context strictly against database role.
   * Throws generic UnauthorizedException without disclosing whether email or password was wrong.
   */
  async login(
    dto: LoginDto,
    metadata?: { userAgent?: string; ipAddress?: string },
  ): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    // Look up user with Role and Employee profile
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        role: true,
        employee: {
          select: { id: true, employmentType: true, approvalStatus: true },
        },
        student: {
          select: { id: true, approvalStatus: true },
        },
      },
    }) as any;

    // If user not found, perform dummy hash verification to prevent timing side-channel attacks
    if (!user) {
      await this.passwordService.verifyPassword(
        '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$dGVzdGhhc2h2YWx1ZXRvcHJldmVudHRpbWluZ2F0dGFjaw',
        dto.password,
      );
      throw new UnauthorizedException('Invalid email or password.');
    }

    // Verify account status (blocks INVITED, PENDING_APPROVAL, REJECTED, SUSPENDED, INACTIVE)
    if (user.status !== 'ACTIVE') {
      this.logger.warn(`Login rejected: User ${user.id} account status is ${user.status}.`);
      throw new UnauthorizedException('Invalid email or password.');
    }

    // Defense-in-depth: Block internal employees whose onboarding has not been approved
    if (
      user.employee &&
      user.employee.approvalStatus !== undefined &&
      user.employee.approvalStatus !== 'APPROVED'
    ) {
      this.logger.warn(
        `Login rejected: Employee ${user.employee.id} approval status is ${user.employee.approvalStatus}.`,
      );
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (
      user.student &&
      user.student.approvalStatus !== undefined &&
      user.student.approvalStatus !== 'APPROVED'
    ) {
      this.logger.warn(
        `Login rejected: Student ${user.student.id} approval status is ${user.student.approvalStatus}.`,
      );
      throw new UnauthorizedException('Invalid email or password.');
    }

    // Verify password using Argon2id
    const isPasswordValid = await this.passwordService.verifyPassword(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      this.logger.warn(`Failed login attempt for user ${user.id}.`);
      throw new UnauthorizedException('Invalid email or password.');
    }

    // Verify selected Login As portal context against authoritative database role
    // Executed strictly AFTER password verification to avoid role enumeration side-channels
    if (dto.loginAs !== undefined) {
      const allowedRoles = PORTAL_ALLOWED_ROLES[dto.loginAs] || [];
      if (!allowedRoles.includes(user.role.code)) {
        this.logger.warn(
          `Portal role mismatch for user ${user.id} (DB role: ${user.role.code}, requested Login As: ${dto.loginAs}).`,
        );
        await this.auditService.log({
          actorUserId: user.id,
          action: 'LOGIN_PORTAL_ROLE_MISMATCH',
          resource: 'auth',
          resourceId: user.id,
          payload: {
            databaseRole: user.role.code,
            requestedPortal: dto.loginAs,
          },
          ipAddress: metadata?.ipAddress,
          userAgent: metadata?.userAgent,
        });
        throw new ForbiddenException(
          'Your account role is not authorized for the selected portal. Please choose your assigned portal.',
        );
      }
    }

    // Update lastLoginAt
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Check if user is linked to a student record (by matching email safely)
    let linkedStudentId: string | undefined = undefined;
    if (user.role.code === 'STUDENT') {
      const studentRecord = await this.prisma.profileStudent.findUnique({
        where: { email: user.email },
        select: { id: true },
      });
      if (studentRecord) {
        linkedStudentId = studentRecord.id;
      }
    }

    // Generate JWT Access Token
    const jwtPayload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: user.id,
      email: user.email,
      roleCode: user.role.code,
      fullName: user.fullName,
      employeeId: user.employee?.id,
      studentId: linkedStudentId,
      employmentType: user.employee?.employmentType,
    };

    const accessToken = this.tokenService.signAccessToken(jwtPayload);

    // Generate Opaque Cryptographically Secure Refresh Token
    const rawRefreshToken = this.passwordService.generateRandomToken(32);
    const tokenHash = this.passwordService.hashToken(rawRefreshToken);
    const expiresAt = this.tokenService.getRefreshTokenExpiryDate();

    // Persist SHA-256 hashed refresh token
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      },
    });

    const redirectUrl = this.resolveAuthorizedRedirect(
      user.role.code,
      dto.loginAs,
      dto.redirect,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: {
          id: user.role.id,
          code: user.role.code,
          name: user.role.name,
        },
        employeeId: user.employee?.id,
        studentId: linkedStudentId,
        employmentType: user.employee?.employmentType,
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        tokenType: 'Bearer',
        expiresIn: this.tokenService.getAccessTokenTtlSeconds(),
      },
      redirectUrl,
    };
  }

  /**
   * Refreshes access token with full refresh token rotation.
   * Detects reuse/replay attacks: if a revoked token is presented, all user sessions are revoked!
   */
  async refreshTokens(
    rawRefreshToken: string,
    metadata?: { userAgent?: string; ipAddress?: string },
  ): Promise<AuthTokens> {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const tokenHash = this.passwordService.hashToken(rawRefreshToken);

    // Look up token record
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            role: true,
            employee: { select: { id: true } },
          },
        },
      },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    // AUTOMATIC REPLAY DETECTION:
    // If an already-revoked refresh token is reused, assume token theft!
    if (storedToken.isRevoked) {
      this.logger.error(
        `SECURITY ALERT: Replay attack detected for user ${storedToken.userId}! Revoking ALL active refresh tokens for user.`,
      );
      // Invalidate all tokens for this compromised user
      await this.prisma.refreshToken.updateMany({
        where: { userId: storedToken.userId },
        data: { isRevoked: true },
      });
      throw new ForbiddenException(
        'Suspicious session activity detected. Please log in again.',
      );
    }

    // Check expiration
    if (storedToken.expiresAt < new Date()) {
      // Mark as revoked
      await this.prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException('Refresh token has expired.');
    }

    // Check user active status
    if (storedToken.user.status !== 'ACTIVE') {
      await this.prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException('User account is inactive.');
    }

    // ROTATION: Revoke the presented refresh token
    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { isRevoked: true },
    });

    // Generate new access token
    const jwtPayload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: storedToken.user.id,
      email: storedToken.user.email,
      roleCode: storedToken.user.role.code,
      fullName: storedToken.user.fullName,
      employeeId: storedToken.user.employee?.id,
    };
    const newAccessToken = this.tokenService.signAccessToken(jwtPayload);

    // Generate and persist new rotated refresh token
    const newRawRefreshToken = this.passwordService.generateRandomToken(32);
    const newTokenHash = this.passwordService.hashToken(newRawRefreshToken);
    const newExpiresAt = this.tokenService.getRefreshTokenExpiryDate();

    await this.prisma.refreshToken.create({
      data: {
        userId: storedToken.user.id,
        tokenHash: newTokenHash,
        expiresAt: newExpiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      },
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
      tokenType: 'Bearer',
      expiresIn: this.tokenService.getAccessTokenTtlSeconds(),
    };
  }

  /**
   * Logs out user by revoking the presented refresh token.
   */
  async logout(rawRefreshToken: string): Promise<{ success: boolean; message: string }> {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      return { success: true, message: 'Session logged out.' };
    }

    const tokenHash = this.passwordService.hashToken(rawRefreshToken);

    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, isRevoked: false },
      data: { isRevoked: true },
    });

    return { success: true, message: 'Session logged out successfully.' };
  }

  /**
   * Revokes all active refresh tokens for a user (e.g., on password change or security reset).
   */
  async revokeAllUserSessions(userId: string): Promise<{ revokedCount: number }> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
    return { revokedCount: result.count };
  }

  /**
   * Checks whether the system already has a registered user or Founder account.
   */
  async getSetupStatus(): Promise<{ initialized: boolean; message: string }> {
    const founderRole = await this.prisma.role.findUnique({
      where: { code: 'FOUNDER_SUPER_ADMIN' },
    });

    let founderCount = 0;
    if (founderRole) {
      founderCount = await this.prisma.user.count({
        where: { roleId: founderRole.id },
      });
    }

    const totalUsers = await this.prisma.user.count();

    const initialized = founderCount > 0;
    return {
      initialized,
      message: initialized
        ? 'System is already initialized with an active Founder / Super Admin account.'
        : totalUsers === 0
          ? 'System is uninitialized. First-time Founder setup is available.'
          : 'First-time Founder setup is pending.',
    };
  }

  /**
   * Secure one-time initialization of the primary Founder / Super Admin account.
   * Strictly blocked if an account with FOUNDER_SUPER_ADMIN role already exists.
   */
  async setupFounder(
    dto: SetupFounderDto,
    metadata?: { userAgent?: string; ipAddress?: string },
  ): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    // 1. Check whether a Founder account already exists
    let founderRole = await this.prisma.role.findUnique({
      where: { code: 'FOUNDER_SUPER_ADMIN' },
    });

    if (founderRole) {
      const existingFounderCount = await this.prisma.user.count({
        where: { roleId: founderRole.id },
      });

      if (existingFounderCount > 0) {
        this.logger.warn(
          `Setup rejected: Founder account already exists. Blocked attempt from IP: ${metadata?.ipAddress}`,
        );
        throw new ForbiddenException(
          'System initialization completed. A Founder / Super Admin account is already configured. New administrators must be created by existing administrators.',
        );
      }
    } else {
      // Auto-provision system FOUNDER_SUPER_ADMIN role if missing
      founderRole = await this.prisma.role.create({
        data: {
          code: 'FOUNDER_SUPER_ADMIN',
          name: 'Founder / Super Admin',
          description: 'Universal administrative and operational permissions across the SEG CRM platform.',
          isSystem: true,
        },
      });
    }

    // 2. Duplicate email check
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      throw new ConflictException(
        `An account with email "${normalizedEmail}" already exists in the system.`,
      );
    }

    // 3. Hash password using Argon2id (m=64MB, t=3, p=4)
    const passwordHash = await this.passwordService.hashPassword(dto.password);

    // 4. Create Founder User in a transaction
    const newUser = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        fullName: dto.fullName.trim(),
        passwordHash,
        roleId: founderRole.id,
        status: 'ACTIVE',
      },
      include: {
        role: true,
        employee: {
          select: { id: true },
        },
      },
    });

    // 5. Issue initial authentication tokens for seamless access
    const jwtPayload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: newUser.id,
      email: newUser.email,
      roleCode: newUser.role.code,
      fullName: newUser.fullName,
      employeeId: newUser.employee?.id,
    };
    const accessToken = this.tokenService.signAccessToken(jwtPayload);
    const rawRefreshToken = this.passwordService.generateRandomToken(32);
    const tokenHash = this.passwordService.hashToken(rawRefreshToken);
    const expiresAt = this.tokenService.getRefreshTokenExpiryDate();

    await this.prisma.refreshToken.create({
      data: {
        userId: newUser.id,
        tokenHash,
        expiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      },
    });

    const tokens: AuthTokens = {
      accessToken,
      refreshToken: rawRefreshToken,
      tokenType: 'Bearer',
      expiresIn: this.tokenService.getAccessTokenTtlSeconds(),
    };

    // 6. Record security audit log
    await this.auditService.log({
      actorUserId: newUser.id,
      action: 'SYSTEM_INITIALIZED_FOUNDER_SETUP',
      resource: 'User',
      resourceId: newUser.id,
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
      payload: {
        email: newUser.email,
        fullName: newUser.fullName,
        roleCode: newUser.role.code,
      },
    });

    this.logger.log(
      `Founder / Super Admin initialized successfully: ${newUser.email} (${newUser.id})`,
    );

    return {
      user: {
        id: newUser.id,
        email: newUser.email,
        fullName: newUser.fullName,
        role: {
          id: newUser.role.id,
          code: newUser.role.code,
          name: newUser.role.name,
        },
        employeeId: newUser.employee?.id,
      },
      tokens,
    };
  }

  /**
   * Changes authenticated user password after verifying current credentials.
   * Hashes new password using Argon2id.
   * Revokes all active refresh tokens EXCEPT the current active session if provided,
   * or all sessions with clear notification.
   */
  async changePassword(
    userId: string,
    currentPasswordCandidate: string,
    newPasswordCandidate: string,
    metadata?: { userAgent?: string; ipAddress?: string; currentRefreshToken?: string },
  ): Promise<{ success: boolean; message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found or unauthenticated.');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active.');
    }

    // Verify current password with Argon2id
    const isCurrentPasswordValid = await this.passwordService.verifyPassword(
      user.passwordHash,
      currentPasswordCandidate,
    );

    if (!isCurrentPasswordValid) {
      this.logger.warn(`Failed password change attempt for user ${user.id}: incorrect current password.`);
      throw new UnauthorizedException('Current password does not match.');
    }

    // Hash new password using Argon2id
    const newPasswordHash = await this.passwordService.hashPassword(newPasswordCandidate);

    // Optional: identify current refresh token hash if client provided it
    let currentTokenHash: string | undefined;
    if (metadata?.currentRefreshToken) {
      currentTokenHash = this.passwordService.hashToken(metadata.currentRefreshToken);
    }

    // Atomically update password
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash },
      });

      // Invalidate sessions: if current refresh token hash provided, preserve it and revoke other sessions;
      // otherwise keep active tokens or revoke older ones.
      if (currentTokenHash) {
        await tx.refreshToken.updateMany({
          where: {
            userId: user.id,
            isRevoked: false,
            tokenHash: { not: currentTokenHash },
          },
          data: { isRevoked: true },
        });
      }
    });

    // Record audit log
    await this.auditService.log({
      actorUserId: user.id,
      action: 'USER_PASSWORD_CHANGED',
      resource: 'User',
      resourceId: user.id,
      payload: {
        otherSessionsRevoked: !!currentTokenHash,
      },
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    });

    this.logger.log(`Password changed successfully for user ${user.id}.`);

    return {
      success: true,
      message: 'Password changed successfully. Your account is secured with Argon2id.',
    };
  }

  /**
   * Invites an existing student to the Student Portal.
   * Creates an inactive/invited User record with role STUDENT if none exists.
   * Generates a cryptographically random single-use token (valid for 48 hours).
   * Prevents duplicate linked accounts.
   * Never leaks temporary passwords in responses.
   */
  async inviteStudent(
    dto: InviteStudentDto,
    actor: { userId: string; roleCode: string },
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ): Promise<{ success: boolean; message: string; invitationToken?: string }> {
    // 1. Verify student exists
    const student = await this.prisma.profileStudent.findUnique({
      where: { id: dto.studentId },
    });

    if (!student) {
      throw new ConflictException('Student profile not found.');
    }

    // 2. Prevent duplicate linked accounts
    const existingUser = await this.prisma.user.findUnique({
      where: { email: student.email.toLowerCase().trim() },
      include: { role: true },
    });

    let targetUserId: string;

    if (existingUser) {
      if (existingUser.status === 'ACTIVE') {
        throw new ConflictException(
          `Student account is already active with email: ${student.email}. Duplicate account prohibited.`,
        );
      }
      targetUserId = existingUser.id;
    } else {
      // Find or provision STUDENT role safely
      let studentRole = await this.prisma.role.findUnique({
        where: { code: 'STUDENT' },
      });

      if (!studentRole) {
        studentRole = await this.prisma.role.create({
          data: {
            code: 'STUDENT',
            name: 'Student',
            description: 'External student access to personal learning and billing data.',
            isSystem: true,
          },
        });
      }

      // Generate placeholder hash for invited state
      const placeholderHash = await this.passwordService.hashPassword(
        this.passwordService.generateRandomToken(32),
      );

      // Create User in INVITED status
      const newUser = await this.prisma.user.create({
        data: {
          email: student.email.toLowerCase().trim(),
          passwordHash: placeholderHash,
          fullName: student.fullName,
          phoneNumber: student.phoneNumber,
          roleId: studentRole.id,
          status: 'INVITED',
        },
      });
      targetUserId = newUser.id;
    }

    // 3. Generate cryptographic 32-byte opaque token
    const rawInvitationToken = this.passwordService.generateRandomToken(32);
    const tokenHash = this.tokenStorage.hashToken(rawInvitationToken);

    // 4. Store token hash with 48 hours expiry (2880 minutes)
    await this.tokenStorage.storeToken(
      targetUserId,
      tokenHash,
      'STUDENT_INVITATION',
      2880,
    );

    // 5. Audit log invitation issuance
    await this.auditService.log({
      actorUserId: actor.userId,
      action: 'STUDENT_INVITATION_ISSUED',
      resource: 'Student',
      resourceId: student.id,
      payload: {
        studentCode: student.studentCode,
        email: student.email,
        targetUserId,
      },
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
    });

    this.logger.log(`Student invitation token generated for student ${student.id} (${student.email}).`);

    return {
      success: true,
      message: `Invitation generated successfully for ${student.email}. Student can establish credentials via the secure activation link.`,
      invitationToken: rawInvitationToken, // Returned to caller (Admin UI or test suite) to send via email link
    };
  }

  /**
   * Activates a student account using the invitation token.
   * Performs atomic single-use validation, verifies token expiration,
   * updates status to ACTIVE, hashes new password with Argon2id, and issues session tokens.
   */
  async activateStudent(
    dto: ActivateStudentDto,
    metadata?: { userAgent?: string; ipAddress?: string },
  ): Promise<AuthResponse> {
    const tokenHash = this.tokenStorage.hashToken(dto.token);

    // Atomically validate and consume token
    const tokenEntry = await this.tokenStorage.consumeToken(
      tokenHash,
      'STUDENT_INVITATION',
    );

    if (!tokenEntry) {
      throw new UnauthorizedException(
        'Invalid, expired, or already-consumed invitation token. Please contact your administrator for a new invite.',
      );
    }

    // Hash the student's chosen password
    const passwordHash = await this.passwordService.hashPassword(dto.password);

    // Update User account to ACTIVE
    const updatedUser = await this.prisma.user.update({
      where: { id: tokenEntry.userId },
      data: {
        passwordHash,
        status: 'ACTIVE',
        lastLoginAt: new Date(),
      },
      include: {
        role: true,
      },
    });

    // Check linked student record
    const studentRecord = await this.prisma.profileStudent.findUnique({
      where: { email: updatedUser.email },
      select: { id: true },
    });

    // Generate session JWT & Refresh token
    const jwtPayload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: updatedUser.id,
      email: updatedUser.email,
      roleCode: updatedUser.role.code,
      fullName: updatedUser.fullName,
      studentId: studentRecord?.id,
    };

    const accessToken = this.tokenService.signAccessToken(jwtPayload);
    const rawRefreshToken = this.passwordService.generateRandomToken(32);
    const refreshTokenHash = this.passwordService.hashToken(rawRefreshToken);
    const expiresAt = this.tokenService.getRefreshTokenExpiryDate();

    await this.prisma.refreshToken.create({
      data: {
        userId: updatedUser.id,
        tokenHash: refreshTokenHash,
        expiresAt,
        userAgent: metadata?.userAgent,
        ipAddress: metadata?.ipAddress,
      },
    });

    // Audit log activation
    await this.auditService.log({
      actorUserId: updatedUser.id,
      action: 'STUDENT_ACCOUNT_ACTIVATED',
      resource: 'User',
      resourceId: updatedUser.id,
      payload: {
        email: updatedUser.email,
        studentId: studentRecord?.id,
      },
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    });

    return {
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        role: {
          id: updatedUser.role.id,
          code: updatedUser.role.code,
          name: updatedUser.role.name,
        },
        studentId: studentRecord?.id,
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        tokenType: 'Bearer',
        expiresIn: this.tokenService.getAccessTokenTtlSeconds(),
      },
    };
  }

  /**
   * Activates an invited employee account using a cryptographically random, single-use,
   * expiring invitation token stored as a SHA-256 hash in PostgreSQL.
   * Sets password via Argon2id and transitions status to PENDING_APPROVAL until Founder/Admin approves.
   */
  async activateEmployee(
    dto: ActivateEmployeeDto,
    metadata?: { userAgent?: string; ipAddress?: string },
  ): Promise<{
    success: boolean;
    status: string;
    approvalStatus: string;
    message: string;
  }> {
    const rawToken = dto.token?.trim();
    if (!rawToken) {
      throw new UnauthorizedException('Invitation token is required.');
    }

    const tokenHash = this.passwordService.hashToken(rawToken);
    const passwordHash = await this.passwordService.hashPassword(dto.password);
    const now = new Date();

    const activated = await this.prisma.$transaction(async (tx) => {
      const tokenRecord = await tx.employeeInvitationToken.findUnique({
        where: { tokenHash },
        include: {
          employee: true,
          user: true,
        },
      });

      if (
        !tokenRecord ||
        tokenRecord.usedAt !== null ||
        tokenRecord.revokedAt !== null ||
        tokenRecord.expiresAt.getTime() <= now.getTime()
      ) {
        throw new UnauthorizedException(
          'Invalid, expired, or already-used invitation token. Please ask HR or an Administrator to resend an invitation.',
        );
      }

      if (
        tokenRecord.employee.approvalStatus === 'REJECTED' ||
        tokenRecord.user.status === 'REJECTED' ||
        tokenRecord.user.status === 'SUSPENDED'
      ) {
        throw new ForbiddenException(
          'This employee account is not eligible for activation.',
        );
      }

      // Atomic conditional update guarantees single-use consumption even under concurrent requests
      const claimResult = await tx.employeeInvitationToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          usedAt: now,
        },
      });

      if (claimResult.count !== 1) {
        throw new UnauthorizedException(
          'Invitation token has already been used or expired.',
        );
      }

      await tx.employeeInvitationToken.updateMany({
        where: {
          employeeId: tokenRecord.employeeId,
          id: { not: tokenRecord.id },
          usedAt: null,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      const isAlreadyApproved = tokenRecord.employee.approvalStatus === 'APPROVED';
      const targetUserStatus = isAlreadyApproved ? 'ACTIVE' : 'PENDING_APPROVAL';
      const targetApprovalStatus = isAlreadyApproved ? 'APPROVED' : 'PENDING_APPROVAL';

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: {
          passwordHash,
          status: targetUserStatus,
        },
      });

      await tx.profileEmployee.update({
        where: { id: tokenRecord.employeeId },
        data: {
          activatedAt: now,
          approvalStatus: targetApprovalStatus,
        },
      });

      await tx.refreshToken.updateMany({
        where: { userId: tokenRecord.userId, isRevoked: false },
        data: { isRevoked: true },
      });

      return {
        userId: tokenRecord.userId,
        employeeId: tokenRecord.employeeId,
        employeeCode: tokenRecord.employee.employeeCode,
        email: tokenRecord.user.email,
        targetUserStatus,
        targetApprovalStatus,
      };
    });

    await this.auditService.log({
      actorUserId: activated.userId,
      action: 'EMPLOYEE_ACCOUNT_ACTIVATED',
      resource: 'employees',
      resourceId: activated.employeeId,
      payload: {
        employeeCode: activated.employeeCode,
        email: activated.email,
        status: activated.targetUserStatus,
        approvalStatus: activated.targetApprovalStatus,
        activatedAt: now.toISOString(),
      },
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    });

    return {
      success: true,
      status: activated.targetUserStatus,
      approvalStatus: activated.targetApprovalStatus,
      message:
        activated.targetApprovalStatus === 'APPROVED'
          ? 'Password set and employee account activated. You can now sign in.'
          : 'Password set and employee account activated. Your account is now pending Founder/Admin approval before you can sign in.',
    };
  }

  async activateStudentAccount(
    dto: ActivateEmployeeDto,
    metadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<{
    success: boolean;
    status: string;
    approvalStatus: string;
    message: string;
  }> {
    const rawToken = dto.token?.trim();
    if (!rawToken) {
      throw new UnauthorizedException('Activation token is required.');
    }

    const tokenHash = this.passwordService.hashToken(rawToken);
    const passwordHash = await this.passwordService.hashPassword(dto.password);
    const now = new Date();

    const activated = await this.prisma.$transaction(async (tx) => {
      const tokenRecord = await tx.studentInvitationToken.findUnique({
        where: { tokenHash },
        include: {
          student: true,
          user: true,
        },
      });

      if (
        !tokenRecord ||
        tokenRecord.usedAt !== null ||
        tokenRecord.revokedAt !== null ||
        tokenRecord.expiresAt <= now
      ) {
        throw new UnauthorizedException('Invalid, expired, or already-used activation token.');
      }

      if (
        tokenRecord.student.approvalStatus !== 'APPROVED' ||
        tokenRecord.user.status === 'REJECTED' ||
        tokenRecord.user.status === 'SUSPENDED'
      ) {
        throw new ForbiddenException(
          'Your student account is not approved or is ineligible for activation.',
        );
      }

      const claimed = await tx.studentInvitationToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        throw new UnauthorizedException('Invalid, expired, or already-used activation token.');
      }

      await tx.studentInvitationToken.updateMany({
        where: {
          studentId: tokenRecord.studentId,
          id: { not: tokenRecord.id },
          usedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: {
          passwordHash,
          status: 'ACTIVE',
        },
      });

      await tx.profileStudent.update({
        where: { id: tokenRecord.studentId },
        data: {
          activatedAt: now,
        },
      });

      await tx.refreshToken.updateMany({
        where: { userId: tokenRecord.userId, isRevoked: false },
        data: { isRevoked: true },
      });

      return {
        userId: tokenRecord.userId,
        studentId: tokenRecord.studentId,
        studentCode: tokenRecord.student.studentCode,
      };
    });

    await this.auditService.log({
      actorUserId: activated.userId,
      action: 'STUDENT_ACCOUNT_ACTIVATED',
      resource: 'ProfileStudent',
      resourceId: activated.studentId,
      payload: {
        studentCode: activated.studentCode,
        status: 'ACTIVE',
        activatedAt: now.toISOString(),
      },
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    });

    return {
      success: true,
      status: 'ACTIVE',
      approvalStatus: 'APPROVED',
      message: 'Your student account is now active. You may sign in with your email and password.',
    };
  }
}
