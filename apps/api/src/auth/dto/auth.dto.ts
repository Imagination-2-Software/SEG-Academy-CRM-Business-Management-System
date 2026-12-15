import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum LoginPortalRole {
  ADMIN_FOUNDER = 'ADMIN_FOUNDER',
  HR_MANAGER = 'HR_MANAGER',
  FINANCE_MANAGER = 'FINANCE_MANAGER',
  EMPLOYEE = 'EMPLOYEE',
  STUDENT = 'STUDENT',
  FACULTY_ACADEMIC = 'FACULTY_ACADEMIC',
}

export class LoginDto {
  @ApiPropertyOptional({
    enum: LoginPortalRole,
    example: LoginPortalRole.ADMIN_FOUNDER,
    description: 'Requested portal context from Login As (never grants role privilege; verified strictly against database role)',
  })
  @ValidateIf((o) => o.loginAs !== undefined)
  @IsEnum(LoginPortalRole, {
    message: 'Invalid portal role selection in Login As.',
  })
  loginAs?: LoginPortalRole;

  @ApiProperty({
    example: 'admin@segacademy.com',
    description: 'User email address',
  })
  @IsEmail({}, { message: 'Must be a valid email address.' })
  @IsNotEmpty({ message: 'Email is required.' })
  email!: string;

  @ApiProperty({
    example: 'ComplexPassword123!',
    description: 'User password (minimum 8 characters)',
  })
  @IsString({ message: 'Password must be a string.' })
  @IsNotEmpty({ message: 'Password is required.' })
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  @MaxLength(128, { message: 'Password cannot exceed 128 characters.' })
  password!: string;

  @ApiPropertyOptional({
    example: '/dashboard',
    description: 'Optional requested internal redirect path (validated against user role)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  redirect?: string;
}

export class RefreshTokenDto {
  @ApiPropertyOptional({
    example: 'd9b7f5c6e8a4...',
    description: 'Optional opaque refresh token fallback (primary source is HttpOnly cookie)',
  })
  @IsOptional()
  @IsString({ message: 'Refresh token must be a string.' })
  refreshToken?: string;
}

export class LogoutDto {
  @ApiPropertyOptional({
    example: 'd9b7f5c6e8a4...',
    description: 'Optional opaque refresh token fallback (primary source is HttpOnly cookie)',
  })
  @IsOptional()
  @IsString({ message: 'Refresh token must be a string.' })
  refreshToken?: string;
}
