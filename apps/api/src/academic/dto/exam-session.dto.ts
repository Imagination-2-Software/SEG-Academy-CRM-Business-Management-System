import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsDateString,
  IsIn,
  IsUUID,
  MinLength,
} from 'class-validator';

export class CreateExamSessionDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  @IsIn(['MID_TERM', 'FINAL', 'VIVA', 'PRACTICAL', 'QUIZ'])
  examType?: string;

  @IsUUID()
  batchId!: string;

  @IsDateString()
  examDate!: string;

  @IsString()
  startTime!: string;

  @IsInt()
  @Min(15)
  @Max(480)
  durationMinutes!: number;

  @IsString()
  @MinLength(2)
  venue!: string;

  @IsInt()
  @Min(1)
  maxMarks!: number;

  @IsInt()
  @Min(0)
  passingMarks!: number;

  @IsOptional()
  @IsString()
  @IsIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  status?: string;
}

export class UpdateExamSessionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  @IsIn(['MID_TERM', 'FINAL', 'VIVA', 'PRACTICAL', 'QUIZ'])
  examType?: string;

  @IsOptional()
  @IsDateString()
  examDate?: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(480)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  @MinLength(2)
  venue?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxMarks?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  passingMarks?: number;

  @IsOptional()
  @IsString()
  @IsIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  status?: string;
}
