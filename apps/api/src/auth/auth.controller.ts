import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  Res,
  Optional,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { REFRESH_COOKIE_NAME, buildRefreshCookieOptions } from './cookie.config';
import { AuthService, AuthResponse, AuthTokens } from './auth.service';
import { PasswordResetService, GenericActionResponse } from './password-reset.service';
import { LoginDto, RefreshTokenDto, LogoutDto } from './dto/auth.dto';
import { SetupFounderDto } from './dto/setup-founder.dto';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyEmailDto,
  ResendVerificationDto,
} from './dto/password-reset.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { InviteStudentDto, ActivateStudentDto } from './dto/student-invitation.dto';
import { ActivateEmployeeDto } from './dto/employee-activation.dto';
import { Public, CurrentUser, AuthenticatedUser, Roles } from './decorators/auth.decorators';
import { RateLimit } from '../common/rate-limiting/rate-limit.decorator';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordResetService: PasswordResetService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private isProduction(): boolean {
    return (
      (this.configService?.get<string>('NODE_ENV') || process.env.NODE_ENV) ===
      'production'
    );
  }

  private assertTrustedOrigin(req: Request): void {
    const rawCors =
      this.configService?.get<string>('CORS_ORIGIN') ||
      process.env.CORS_ORIGIN ||
      'http://localhost:3000';
    const allowedOrigins = rawCors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const originHeader = req.headers.origin as string | undefined;
    if (!originHeader || !allowedOrigins.includes(originHeader)) {
      throw new ForbiddenException('Untrusted or missing request Origin.');
    }
  }

  @Public()
  @RateLimit({ limit: 5, ttlSeconds: 60, name: 'auth:setup-status', keyPrefix: 'auth_setup_status' })
  @Get('setup-status')
  @ApiOperation({ summary: 'Check if the initial Founder account has been setup' })
  @ApiResponse({ status: 200, description: 'Initialization status returned' })
  async getSetupStatus(): Promise<{ initialized: boolean; message: string }> {
    return this.authService.getSetupStatus();
  }

  @Public()
  @RateLimit({ limit: 3, ttlSeconds: 60, name: 'auth:setup-founder', keyPrefix: 'auth_setup_founder' })
  @Post('setup-founder')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'One-time bootstrap setup for initial Founder / Super Admin account' })
  @ApiResponse({ status: 201, description: 'Founder account initialized and tokens issued' })
  @ApiResponse({ status: 403, description: 'System already initialized. Forbidden.' })
  @ApiResponse({ status: 409, description: 'User with email already exists' })
  async setupFounder(
    @Body() dto: SetupFounderDto,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    return this.authService.setupFounder(dto, metadata);
  }

  @Public()
  @RateLimit({ limit: 5, ttlSeconds: 60, name: 'auth:login', keyPrefix: 'auth_login' })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user and issue access and refresh tokens' })
  @ApiResponse({ status: 200, description: 'Authentication successful' })
  @ApiResponse({ status: 401, description: 'Invalid email or password' })
  @ApiResponse({ status: 403, description: 'Forbidden: database role is not authorized for selected Login As portal' })
  @ApiResponse({ status: 429, description: 'Too many login attempts. Rate limit exceeded.' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthResponse, 'tokens'> & { tokens: Omit<AuthTokens, 'refreshToken'> }> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    const result = await this.authService.login(dto, metadata);
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.tokens.refreshToken,
      buildRefreshCookieOptions(this.isProduction()),
    );
    const { refreshToken: _omitted, ...safeTokens } = result.tokens;
    return { ...result, tokens: safeTokens };
  }

  @Public()
  @RateLimit({ limit: 10, ttlSeconds: 60, name: 'auth:refresh', keyPrefix: 'auth_refresh' })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue a new access token' })
  @ApiResponse({ status: 200, description: 'Token refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
  @ApiResponse({ status: 403, description: 'Refresh token reuse/replay detected' })
  @ApiResponse({ status: 429, description: 'Too many refresh requests. Rate limit exceeded.' })
  async refresh(
    @Body() _dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthTokens, 'refreshToken'>> {
    this.assertTrustedOrigin(req);
    const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!cookieToken) {
      throw new UnauthorizedException('Missing refresh token cookie.');
    }
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    const tokens = await this.authService.refreshTokens(cookieToken, metadata);
    res.cookie(
      REFRESH_COOKIE_NAME,
      tokens.refreshToken,
      buildRefreshCookieOptions(this.isProduction()),
    );
    const { refreshToken: _omitted, ...safeTokens } = tokens;
    return safeTokens;
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke active refresh token session' })
  @ApiResponse({ status: 200, description: 'Logged out successfully' })
  async logout(
    @Body() _dto: LogoutDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean; message: string }> {
    this.assertTrustedOrigin(req);
    const cookieToken = (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) || '';
    const result = await this.authService.logout(cookieToken);
    const clearOpts = buildRefreshCookieOptions(this.isProduction());
    delete clearOpts.maxAge;
    res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);
    return result;
  }

  @Get('me')
  @ApiOperation({ summary: 'Retrieve authenticated user profile, role, and permissions' })
  @ApiResponse({ status: 200, description: 'Authenticated user profile' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getMe(@CurrentUser() actor: AuthenticatedUser) {
    const roleCode = actor.roles?.[0] || 'EMPLOYEE';
    return {
      id: actor.userId,
      email: actor.email,
      fullName: actor.fullName || actor.email,
      role: {
        code: roleCode,
        name: roleCode.replace(/_/g, ' '),
      },
      permissions: actor.permissions || [],
      employmentType: actor.employmentType,
    };
  }

  @Public()
  @RateLimit({ limit: 3, ttlSeconds: 60, name: 'auth:forgot-password', keyPrefix: 'auth_forgot' })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset link' })
  @ApiResponse({ status: 200, description: 'Generic response regardless of email existence' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @Req() req: Request,
  ): Promise<GenericActionResponse> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    return this.passwordResetService.forgotPassword(dto, metadata);
  }

  @Public()
  @RateLimit({ limit: 5, ttlSeconds: 60, name: 'auth:reset-password', keyPrefix: 'auth_reset' })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using high-entropy single-use token' })
  @ApiResponse({ status: 200, description: 'Password reset successfully and sessions revoked' })
  @ApiResponse({ status: 400, description: 'Invalid, expired, or reused token' })
  @ApiResponse({ status: 429, description: 'Too many reset attempts. Rate limit exceeded.' })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() req: Request,
  ): Promise<GenericActionResponse> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    return this.passwordResetService.resetPassword(dto, metadata);
  }

  @Public()
  @RateLimit({ limit: 5, ttlSeconds: 60, name: 'auth:verify-email', keyPrefix: 'auth_verify' })
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email address using single-use verification token' })
  @ApiResponse({ status: 200, description: 'Email verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid, expired, or reused token' })
  @ApiResponse({ status: 429, description: 'Too many verification attempts. Rate limit exceeded.' })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Req() req: Request,
  ): Promise<GenericActionResponse> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    return this.passwordResetService.verifyEmail(dto, metadata);
  }

  @Public()
  @RateLimit({ limit: 3, ttlSeconds: 60, name: 'auth:resend-verification', keyPrefix: 'auth_resend' })
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend email verification link' })
  @ApiResponse({ status: 200, description: 'Generic response regardless of email existence' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
  ): Promise<GenericActionResponse> {
    return this.passwordResetService.resendVerification(dto);
  }

  @RateLimit({ limit: 5, ttlSeconds: 60, name: 'auth:change-password', keyPrefix: 'auth_change_pwd' })
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change password for currently authenticated user' })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  @ApiResponse({ status: 401, description: 'Incorrect current password or unauthenticated' })
  @ApiResponse({ status: 429, description: 'Too many change password attempts. Rate limit exceeded.' })
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<{ success: boolean; message: string }> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      currentRefreshToken: req.headers['x-refresh-token'] as string | undefined,
    };
    return this.authService.changePassword(
      actor.userId,
      dto.currentPassword,
      dto.newPassword,
      metadata,
    );
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Post('invite-student')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Invite student and generate cryptographically secure activation token' })
  @ApiResponse({ status: 201, description: 'Invitation token generated' })
  @ApiResponse({ status: 409, description: 'Student already activated or not found' })
  async inviteStudent(
    @Body() dto: InviteStudentDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<{ success: boolean; message: string; invitationToken?: string }> {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.authService.inviteStudent(
      dto,
      { userId: actor.userId, roleCode: actor.role.code },
      clientMeta,
    );
  }

  @Public()
  @RateLimit({ limit: 5, ttlSeconds: 60, name: 'auth:activate-student', keyPrefix: 'auth_activate_stu' })
  @Post('activate-student')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Establish credentials and activate student account using invitation token' })
  @ApiResponse({ status: 200, description: 'Student account activated and session tokens issued' })
  @ApiResponse({ status: 401, description: 'Invalid or expired invitation token' })
  async activateStudent(
    @Body() dto: ActivateStudentDto,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    return this.authService.activateStudent(dto, metadata);
  }

  @Public()
  @RateLimit({ limit: 5, ttlSeconds: 60, name: 'auth:employee-activate', keyPrefix: 'auth_activate_emp' })
  @Post('employee/activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Activate invited employee account via single-use invitation token and set password',
  })
  @ApiResponse({
    status: 200,
    description: 'Employee password set; account transitioned to PENDING_APPROVAL',
  })
  @ApiResponse({ status: 401, description: 'Invalid, expired, or already-used invitation token' })
  @ApiResponse({ status: 403, description: 'Account rejected or ineligible for activation' })
  async activateEmployee(
    @Body() dto: ActivateEmployeeDto,
    @Req() req: Request,
  ): Promise<{
    success: boolean;
    status: string;
    approvalStatus: string;
    message: string;
  }> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    return this.authService.activateEmployee(dto, metadata);
  }

  @Public()
  @RateLimit({ limit: 5, ttlSeconds: 60 })
  @Post('student/activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Activate approved student account via single-use invitation token and set password',
  })
  @ApiResponse({
    status: 200,
    description: 'Student password set; account transitioned to ACTIVE',
  })
  @ApiResponse({ status: 401, description: 'Invalid, expired, or already-used invitation token' })
  @ApiResponse({ status: 403, description: 'Account not approved or ineligible for activation' })
  async activateStudentAccount(
    @Body() dto: ActivateEmployeeDto,
    @Req() req: Request,
  ): Promise<{
    success: boolean;
    status: string;
    approvalStatus: string;
    message: string;
  }> {
    const metadata = {
      userAgent: req.headers['user-agent'] as string | undefined,
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
    };
    return this.authService.activateStudentAccount(dto, metadata);
  }
}
