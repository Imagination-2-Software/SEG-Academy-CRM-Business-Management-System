import { IsNotEmpty, IsString, MaxLength, MinLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ActivateEmployeeDto {
  @ApiProperty({
    example: 'b1e2c3d4...',
    description: 'Cryptographically random single-use employee invitation token',
  })
  @IsString({ message: 'Invitation token must be a string.' })
  @IsNotEmpty({ message: 'Invitation token is required.' })
  @MaxLength(256)
  token!: string;

  @ApiProperty({
    example: 'StrongEmployeePass123!',
    description: 'Initial password chosen by the employee during account activation',
    minLength: 8,
  })
  @IsString({ message: 'Password must be a string.' })
  @IsNotEmpty({ message: 'Password is required.' })
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  @MaxLength(128, { message: 'Password cannot exceed 128 characters.' })
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number.',
  })
  password!: string;
}
