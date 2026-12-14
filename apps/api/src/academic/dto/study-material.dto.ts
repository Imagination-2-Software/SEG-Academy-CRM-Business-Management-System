import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  IsEnum,
  IsBoolean,
  IsInt,
  Min,
  Max,
  MinLength,
  MaxLength,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MaterialCategory } from '@seg/database';

export enum AllowedMaterialFormat {
  PDF = 'PDF',
  DOCX = 'DOCX',
  PPTX = 'PPTX',
  ZIP = 'ZIP',
  PNG = 'PNG',
  JPEG = 'JPEG',
  JPG = 'JPG',
  MP4 = 'MP4',
  WEBM = 'WEBM',
  MOV = 'MOV',
}

function parseOptionalBoolean(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return value;
}

export class CreateStudyMaterialDto {
  @ApiProperty({
    example: 'Advanced React Architecture and Patterns',
    description: 'Title of the study material',
  })
  @IsString()
  @IsNotEmpty({ message: 'title is required' })
  @MinLength(3, { message: 'title must be at least 3 characters long' })
  @MaxLength(200, { message: 'title cannot exceed 200 characters' })
  title!: string;

  @ApiPropertyOptional({
    example: 'Comprehensive lecture slides covering Server Components, suspense, and rendering optimization.',
    description: 'Detailed description or syllabus alignment notes',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'description cannot exceed 2000 characters' })
  description?: string;

  @ApiProperty({
    description: 'ID of the course this material belongs to',
    example: '22222222-2222-2222-2222-222222222222',
  })
  @IsUUID('4', { message: 'courseId must be a valid UUID' })
  @IsNotEmpty({ message: 'courseId is required' })
  courseId!: string;

  @ApiPropertyOptional({
    description: 'Optional ID of a specific batch cohort. Omit or null for course-wide access.',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === 'null' || value === null ? undefined : value,
  )
  @IsUUID('4', { message: 'batchId must be a valid UUID' })
  batchId?: string;

  @ApiProperty({
    enum: MaterialCategory,
    example: MaterialCategory.LECTURE_SLIDES,
    description: 'Academic category of the study material',
  })
  @IsEnum(MaterialCategory, {
    message: 'category must be a valid MaterialCategory enum value',
  })
  @IsNotEmpty({ message: 'category is required' })
  category!: MaterialCategory;

  @ApiPropertyOptional({
    enum: AllowedMaterialFormat,
    example: AllowedMaterialFormat.PDF,
    description: 'Optional declared file format identifier (must match verified binary signature and uploaded filename extension)',
  })
  @IsOptional()
  @IsEnum(AllowedMaterialFormat, {
    message: 'fileFormat must be one of: PDF, DOCX, PPTX, ZIP, PNG, JPEG, JPG',
  })
  fileFormat?: AllowedMaterialFormat;

  @ApiPropertyOptional({
    description: 'Whether the material is published and accessible to students',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => parseOptionalBoolean(value))
  @IsBoolean()
  isPublished?: boolean = true;
}

export class UpdateStudyMaterialDto {
  @ApiPropertyOptional({
    example: 'Updated Lecture Slides',
    description: 'Updated title of the study material',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    example: 'Updated syllabus notes',
    description: 'Updated description',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Updated course ID',
    example: '22222222-2222-2222-2222-222222222222',
  })
  @IsOptional()
  @IsUUID('4')
  courseId?: string;

  @ApiPropertyOptional({
    description: 'Updated batch ID (pass null or empty string to make course-wide)',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === 'null' || value === null ? null : value,
  )
  @IsUUID('4')
  batchId?: string | null;

  @ApiPropertyOptional({
    enum: MaterialCategory,
    description: 'Updated category',
  })
  @IsOptional()
  @IsEnum(MaterialCategory)
  category?: MaterialCategory;

  @ApiPropertyOptional({
    enum: AllowedMaterialFormat,
    example: AllowedMaterialFormat.PDF,
    description: 'Updated file format (only permitted alongside replacement multipart file upload)',
  })
  @IsOptional()
  @IsEnum(AllowedMaterialFormat)
  fileFormat?: AllowedMaterialFormat;

  @ApiPropertyOptional({
    description: 'Updated publication status (set false to archive)',
  })
  @IsOptional()
  @Transform(({ value }) => parseOptionalBoolean(value))
  @IsBoolean()
  isPublished?: boolean;
}

export class QueryStudyMaterialsDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: 'Filter by course ID' })
  @IsOptional()
  @IsUUID('4')
  courseId?: string;

  @ApiPropertyOptional({ description: 'Filter by batch ID' })
  @IsOptional()
  @IsUUID('4')
  batchId?: string;

  @ApiPropertyOptional({
    enum: MaterialCategory,
    description: 'Filter by academic material category',
  })
  @IsOptional()
  @IsEnum(MaterialCategory)
  category?: MaterialCategory;

  @ApiPropertyOptional({
    description: 'Filter by published status',
  })
  @IsOptional()
  @Transform(({ value }) => parseOptionalBoolean(value))
  @IsBoolean()
  isPublished?: boolean;

  @ApiPropertyOptional({
    description: 'Search across title, description, course title/code, or batch name',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
