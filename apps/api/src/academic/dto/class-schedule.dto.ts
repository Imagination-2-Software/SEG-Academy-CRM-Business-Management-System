import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  IsEnum,
  IsBoolean,
  Matches,
  MinLength,
  MaxLength,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DayOfWeek, SessionType } from '@seg/database';

export class CreateClassScheduleDto {
  @ApiProperty({ description: 'ID of the batch cohort', example: '11111111-1111-1111-1111-111111111111' })
  @IsUUID('4', { message: 'batchId must be a valid UUID' })
  @IsNotEmpty({ message: 'batchId is required' })
  batchId!: string;

  @ApiProperty({ description: 'ID of the course', example: '22222222-2222-2222-2222-222222222222' })
  @IsUUID('4', { message: 'courseId must be a valid UUID' })
  @IsNotEmpty({ message: 'courseId is required' })
  courseId!: string;

  @ApiPropertyOptional({ description: 'ID of assigned faculty instructor (ProfileEmployee)', example: '33333333-3333-3333-3333-333333333333' })
  @IsOptional()
  @IsUUID('4', { message: 'instructorId must be a valid UUID' })
  instructorId?: string;

  @ApiProperty({ enum: DayOfWeek, example: DayOfWeek.MONDAY, description: 'Day of the week' })
  @IsEnum(DayOfWeek, { message: 'dayOfWeek must be a valid DayOfWeek enum value' })
  @IsNotEmpty({ message: 'dayOfWeek is required' })
  dayOfWeek!: DayOfWeek;

  @ApiProperty({ example: '09:30', description: 'Session start time in 24-hr format (HH:mm)' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'startTime must be in HH:mm 24-hour format (e.g. 09:30)',
  })
  @IsNotEmpty({ message: 'startTime is required' })
  startTime!: string;

  @ApiProperty({ example: '12:30', description: 'Session end time in 24-hr format (HH:mm)' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'endTime must be in HH:mm 24-hour format (e.g. 12:30)',
  })
  @IsNotEmpty({ message: 'endTime is required' })
  endTime!: string;

  @ApiProperty({ example: 'Lecture Hall A-2', description: 'Room or classroom name' })
  @IsString()
  @IsNotEmpty({ message: 'roomNumber is required' })
  @MinLength(1)
  @MaxLength(50)
  roomNumber!: string;

  @ApiPropertyOptional({ example: 'Main Academic Wing', description: 'Campus building name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  building?: string;

  @ApiPropertyOptional({ enum: SessionType, example: SessionType.THEORY, description: 'Type of session' })
  @IsOptional()
  @IsEnum(SessionType, { message: 'sessionType must be a valid SessionType enum value' })
  sessionType?: SessionType = SessionType.THEORY;

  @ApiPropertyOptional({ default: true, description: 'Whether the schedule is active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}

export class UpdateClassScheduleDto {
  @ApiPropertyOptional({ description: 'ID of the batch cohort', example: '11111111-1111-1111-1111-111111111111' })
  @IsOptional()
  @IsUUID('4', { message: 'batchId must be a valid UUID' })
  batchId?: string;

  @ApiPropertyOptional({ description: 'ID of the course', example: '22222222-2222-2222-2222-222222222222' })
  @IsOptional()
  @IsUUID('4', { message: 'courseId must be a valid UUID' })
  courseId?: string;

  @ApiPropertyOptional({ description: 'ID of assigned faculty instructor (ProfileEmployee)', example: '33333333-3333-3333-3333-333333333333' })
  @IsOptional()
  @IsUUID('4', { message: 'instructorId must be a valid UUID' })
  instructorId?: string | null;

  @ApiPropertyOptional({ enum: DayOfWeek, example: DayOfWeek.MONDAY, description: 'Day of the week' })
  @IsOptional()
  @IsEnum(DayOfWeek, { message: 'dayOfWeek must be a valid DayOfWeek enum value' })
  dayOfWeek?: DayOfWeek;

  @ApiPropertyOptional({ example: '09:30', description: 'Session start time in 24-hr format (HH:mm)' })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'startTime must be in HH:mm 24-hour format (e.g. 09:30)',
  })
  startTime?: string;

  @ApiPropertyOptional({ example: '12:30', description: 'Session end time in 24-hr format (HH:mm)' })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'endTime must be in HH:mm 24-hour format (e.g. 12:30)',
  })
  endTime?: string;

  @ApiPropertyOptional({ example: 'Lecture Hall A-2', description: 'Room or classroom name' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  roomNumber?: string;

  @ApiPropertyOptional({ example: 'Main Academic Wing', description: 'Campus building name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  building?: string;

  @ApiPropertyOptional({ enum: SessionType, example: SessionType.THEORY, description: 'Type of session' })
  @IsOptional()
  @IsEnum(SessionType, { message: 'sessionType must be a valid SessionType enum value' })
  sessionType?: SessionType;

  @ApiPropertyOptional({ description: 'Whether the schedule is active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class QueryClassSchedulesDto {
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

  @ApiPropertyOptional({ description: 'Filter by batch ID' })
  @IsOptional()
  @IsUUID('4')
  batchId?: string;

  @ApiPropertyOptional({ description: 'Filter by course ID' })
  @IsOptional()
  @IsUUID('4')
  courseId?: string;

  @ApiPropertyOptional({ description: 'Filter by assigned instructor ID' })
  @IsOptional()
  @IsUUID('4')
  instructorId?: string;

  @ApiPropertyOptional({ enum: DayOfWeek, description: 'Filter by day of week' })
  @IsOptional()
  @IsEnum(DayOfWeek)
  dayOfWeek?: DayOfWeek;

  @ApiPropertyOptional({ enum: SessionType, description: 'Filter by session type' })
  @IsOptional()
  @IsEnum(SessionType)
  sessionType?: SessionType;

  @ApiPropertyOptional({ description: 'Filter by room number' })
  @IsOptional()
  @IsString()
  roomNumber?: string;

  @ApiPropertyOptional({ description: 'Filter by building name' })
  @IsOptional()
  @IsString()
  building?: string;

  @ApiPropertyOptional({ description: 'Filter by active status' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Search across batch code, course title, room, or instructor name' })
  @IsOptional()
  @IsString()
  search?: string;
}
