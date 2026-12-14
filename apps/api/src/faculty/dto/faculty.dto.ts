import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsArray,
  ValidateNested,
  IsEnum,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum AttendanceMarkStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  LATE = 'LATE',
}

export class AttendanceEntryDto {
  @IsUUID()
  studentId!: string;

  @IsEnum(AttendanceMarkStatus)
  status!: AttendanceMarkStatus;

  @IsOptional()
  @IsString()
  remarks?: string;
}

export class MarkBatchAttendanceDto {
  @IsUUID()
  batchId!: string;

  @IsDateString()
  date!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttendanceEntryDto)
  entries!: AttendanceEntryDto[];
}

export class CreateLectureRecordDto {
  @IsUUID()
  batchId!: string;

  @IsDateString()
  date!: string;

  @IsString()
  topic!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  moduleName?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  remarks?: string;
}

export class CreateFacultyAssignmentDto {
  @IsUUID()
  batchId!: string;

  @IsString()
  title!: string;

  @IsString()
  instructions!: string;

  @IsDateString()
  dueDate!: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  maxScore?: number;
}

export class ReviewSubmissionDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  score?: number;

  @IsOptional()
  @IsString()
  feedback?: string;
}

export class CreateFacultyAnnouncementDto {
  @IsUUID()
  batchId!: string;

  @IsString()
  title!: string;

  @IsString()
  message!: string;
}

export class AssignFacultyBatchesDto {
  @IsArray()
  @IsUUID('4', { each: true })
  batchIds!: string[];
}
