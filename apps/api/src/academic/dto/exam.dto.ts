import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  IsEnum,
  IsInt,
  Min,
  Max,
  Matches,
  MinLength,
  MaxLength,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExamStatus } from '@seg/database';

export class CreateExamDto {
  @ApiProperty({
    example: 'Mid-Term Comprehensive Assessment',
    description: 'Title of the examination',
  })
  @IsString()
  @IsNotEmpty({ message: 'title is required' })
  @MinLength(3, { message: 'title must be at least 3 characters long' })
  @MaxLength(200, { message: 'title cannot exceed 200 characters' })
  title!: string;

  @ApiPropertyOptional({
    example: 'EXM-FSW-2026-A1',
    description: 'Unique examination identifier (auto-generated if omitted)',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  examCode?: string;

  @ApiProperty({
    description: 'ID of the course',
    example: '22222222-2222-2222-2222-222222222222',
  })
  @IsUUID('4', { message: 'courseId must be a valid UUID' })
  @IsNotEmpty({ message: 'courseId is required' })
  courseId!: string;

  @ApiProperty({
    description: 'ID of the batch cohort',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @IsUUID('4', { message: 'batchId must be a valid UUID' })
  @IsNotEmpty({ message: 'batchId is required' })
  batchId!: string;

  @ApiProperty({
    example: '2026-12-15',
    description: 'Scheduled date of examination (ISO 8601 string: YYYY-MM-DD or full timestamp)',
  })
  @IsDateString({}, { message: 'examDate must be a valid ISO date string' })
  @IsNotEmpty({ message: 'examDate is required' })
  examDate!: string;

  @ApiProperty({
    example: '10:00',
    description: 'Examination start time in 24-hr format (HH:mm)',
  })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'startTime must be in HH:mm 24-hour format (e.g. 10:00)',
  })
  @IsNotEmpty({ message: 'startTime is required' })
  startTime!: string;

  @ApiPropertyOptional({
    example: 120,
    description: 'Duration in minutes (minimum 15, maximum 480)',
    default: 120,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(15, { message: 'durationMinutes must be at least 15 minutes' })
  @Max(480, { message: 'durationMinutes cannot exceed 480 minutes (8 hours)' })
  durationMinutes?: number = 120;

  @ApiPropertyOptional({
    example: 100,
    description: 'Maximum obtainable marks (1 to 1000)',
    default: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1, { message: 'maxMarks must be at least 1' })
  @Max(1000, { message: 'maxMarks cannot exceed 1000' })
  maxMarks?: number = 100;

  @ApiPropertyOptional({
    example: 40,
    description: 'Minimum marks required to pass (1 to maxMarks)',
    default: 40,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1, { message: 'passingMarks must be at least 1' })
  @Max(1000, { message: 'passingMarks cannot exceed 1000' })
  passingMarks?: number = 40;

  @ApiProperty({
    example: 'Examination Hall A',
    description: 'Assigned classroom, hall, or venue',
  })
  @IsString()
  @IsNotEmpty({ message: 'roomNumber is required' })
  @MinLength(1)
  @MaxLength(50)
  roomNumber!: string;

  @ApiPropertyOptional({
    description: 'Assigned invigilator faculty member ID (ProfileEmployee)',
    example: '33333333-3333-3333-3333-333333333333',
  })
  @IsOptional()
  @IsUUID('4', { message: 'invigilatorId must be a valid UUID' })
  invigilatorId?: string;

  @ApiPropertyOptional({
    enum: ExamStatus,
    default: ExamStatus.SCHEDULED,
    description: 'Initial examination status',
  })
  @IsOptional()
  @IsEnum(ExamStatus, { message: 'status must be a valid ExamStatus enum value' })
  status?: ExamStatus = ExamStatus.SCHEDULED;
}

export class UpdateExamDto {
  @ApiPropertyOptional({
    example: 'Updated Examination Title',
    description: 'Updated title of the examination',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    example: 'EXM-FSW-2026-A1',
    description: 'Updated unique examination code',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  examCode?: string;

  @ApiPropertyOptional({
    description: 'Updated course ID',
    example: '22222222-2222-2222-2222-222222222222',
  })
  @IsOptional()
  @IsUUID('4')
  courseId?: string;

  @ApiPropertyOptional({
    description: 'Updated batch ID',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @IsOptional()
  @IsUUID('4')
  batchId?: string;

  @ApiPropertyOptional({
    example: '2026-12-16',
    description: 'Updated date of examination',
  })
  @IsOptional()
  @IsDateString()
  examDate?: string;

  @ApiPropertyOptional({
    example: '11:00',
    description: 'Updated start time in HH:mm 24-hr format',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'startTime must be in HH:mm 24-hour format (e.g. 11:00)',
  })
  startTime?: string;

  @ApiPropertyOptional({
    example: 180,
    description: 'Updated duration in minutes',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(15)
  @Max(480)
  durationMinutes?: number;

  @ApiPropertyOptional({
    example: 100,
    description: 'Updated maximum obtainable marks',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  maxMarks?: number;

  @ApiPropertyOptional({
    example: 50,
    description: 'Updated passing marks',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  passingMarks?: number;

  @ApiPropertyOptional({
    example: 'Main Hall B',
    description: 'Updated classroom or venue',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  roomNumber?: string;

  @ApiPropertyOptional({
    description: 'Updated invigilator faculty member ID (null to unassign)',
    example: '33333333-3333-3333-3333-333333333333',
  })
  @IsOptional()
  @IsUUID('4')
  invigilatorId?: string | null;

  @ApiPropertyOptional({
    enum: ExamStatus,
    description: 'Updated status (must adhere to valid state transitions)',
  })
  @IsOptional()
  @IsEnum(ExamStatus)
  status?: ExamStatus;
}

export class CancelExamDto {
  @ApiPropertyOptional({
    example: 'Rescheduled due to university closure',
    description: 'Optional justification for cancellation',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class QueryExamsDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @ApiPropertyOptional({ description: 'Filter by course ID' })
  @IsOptional()
  @IsUUID('4')
  courseId?: string;

  @ApiPropertyOptional({ description: 'Filter by batch ID' })
  @IsOptional()
  @IsUUID('4')
  batchId?: string;

  @ApiPropertyOptional({ description: 'Filter by assigned invigilator ID' })
  @IsOptional()
  @IsUUID('4')
  invigilatorId?: string;

  @ApiPropertyOptional({ enum: ExamStatus, description: 'Filter by exam status' })
  @IsOptional()
  @IsEnum(ExamStatus)
  status?: ExamStatus;

  @ApiPropertyOptional({
    example: '2026-12-15',
    description: 'Filter by specific examination date (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsDateString()
  examDate?: string;

  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Filter by start of date range (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'Filter by end of date range (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: 'Filter by room number' })
  @IsOptional()
  @IsString()
  roomNumber?: string;

  @ApiPropertyOptional({
    description: 'Search across title, exam code, room, batch name, or course title',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
