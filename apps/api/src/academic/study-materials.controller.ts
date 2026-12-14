import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request, Response } from 'express';
import { StudyMaterialsService } from './study-materials.service';
import {
  MATERIAL_MULTER_OPTIONS,
  UploadedMaterialFile,
} from './study-materials-storage.service';
import {
  CreateStudyMaterialDto,
  UpdateStudyMaterialDto,
  QueryStudyMaterialsDto,
} from './dto/study-material.dto';
import { Roles, CurrentUser, AuthenticatedUser } from '../auth';

@ApiTags('Academic Operations (Study Materials & Course Repository)')
@ApiBearerAuth('bearer-jwt')
@Controller('materials')
export class StudyMaterialsController {
  constructor(
    private readonly studyMaterialsService: StudyMaterialsService,
  ) {}

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', MATERIAL_MULTER_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'title', 'courseId', 'category'],
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string', example: 'Advanced React Architecture Slides' },
        description: { type: 'string' },
        courseId: { type: 'string', format: 'uuid' },
        batchId: { type: 'string', format: 'uuid' },
        category: {
          type: 'string',
          enum: ['SYLLABUS', 'LECTURE_SLIDES', 'LAB_GUIDE', 'REFERENCE_BOOK', 'HANDOUT', 'OTHER'],
        },
        fileFormat: {
          type: 'string',
          enum: ['PDF', 'DOCX', 'PPTX', 'ZIP', 'PNG', 'JPEG', 'JPG', 'MP4', 'WEBM', 'MOV'],
        },
        isPublished: { type: 'boolean', default: true },
      },
    },
  })
  @ApiOperation({ summary: 'Upload and register a new academic study material via multipart/form-data' })
  @ApiResponse({ status: 201, description: 'Study material uploaded and created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error, missing file, invalid signature, or batch-course mismatch' })
  @ApiResponse({ status: 403, description: 'Forbidden (Trainer unassigned to course/cohort)' })
  @ApiResponse({ status: 404, description: 'Course or batch not found' })
  @ApiResponse({ status: 409, description: 'Storage key collision' })
  @ApiResponse({ status: 413, description: 'Uploaded file exceeds maximum 50MB limit' })
  @ApiResponse({ status: 503, description: 'Persistent object storage unavailable' })
  async create(
    @UploadedFile() file: UploadedMaterialFile | undefined,
    @Body() dto: CreateStudyMaterialDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException(
        'A binary file must be uploaded under multipart form-data field "file". Metadata-only study material uploads are not permitted.',
      );
    }
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.studyMaterialsService.create(dto, file, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY', 'STUDENT')
  @Get()
  @ApiOperation({ summary: 'List and filter academic study materials' })
  @ApiResponse({ status: 200, description: 'Paginated study materials list' })
  async findAll(
    @Query() query: QueryStudyMaterialsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.studyMaterialsService.findAll(query, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY', 'STUDENT')
  @Get(':id')
  @ApiOperation({ summary: 'Get study material metadata by ID' })
  @ApiParam({ name: 'id', description: 'Study Material UUID' })
  @ApiResponse({ status: 200, description: 'Study material details' })
  @ApiResponse({ status: 403, description: 'Forbidden (Unauthorized access to course/cohort material)' })
  @ApiResponse({ status: 404, description: 'Study material not found' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.studyMaterialsService.findOne(id, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY', 'STUDENT')
  @Get(':id/download')
  @ApiOperation({ summary: 'Securely download authentic study material binary stream' })
  @ApiParam({ name: 'id', description: 'Study Material UUID' })
  @ApiResponse({ status: 200, description: 'File binary stream' })
  @ApiResponse({ status: 403, description: 'Forbidden (Unenrolled student or unassigned staff)' })
  @ApiResponse({ status: 404, description: 'Study material or storage object not found' })
  @ApiResponse({ status: 503, description: 'Persistent object storage unavailable' })
  async download(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    const file = await this.studyMaterialsService.download(id, actor, clientMeta);

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName}"`,
    );
    res.setHeader('Content-Length', file.fileSizeBytes);
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.send(file.buffer);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Patch(':id')
  @UseInterceptors(FileInterceptor('file', MATERIAL_MULTER_OPTIONS))
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Update study material metadata or replace file content via multipart/form-data' })
  @ApiParam({ name: 'id', description: 'Study Material UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string' },
        description: { type: 'string' },
        courseId: { type: 'string', format: 'uuid' },
        batchId: { type: 'string', nullable: true },
        category: {
          type: 'string',
          enum: ['SYLLABUS', 'LECTURE_SLIDES', 'LAB_GUIDE', 'REFERENCE_BOOK', 'HANDOUT', 'OTHER'],
        },
        fileFormat: {
          type: 'string',
          enum: ['PDF', 'DOCX', 'PPTX', 'ZIP', 'PNG', 'JPEG', 'JPG', 'MP4', 'WEBM', 'MOV'],
        },
        isPublished: { type: 'boolean' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Study material updated successfully' })
  @ApiResponse({ status: 400, description: 'Validation error, invalid signature, or batch-course mismatch' })
  @ApiResponse({ status: 403, description: 'Forbidden (Faculty cannot edit unassigned assets or reassign across courses/batches)' })
  @ApiResponse({ status: 404, description: 'Study material, course, or batch not found' })
  @ApiResponse({ status: 413, description: 'Uploaded replacement file exceeds maximum 50MB limit' })
  @ApiResponse({ status: 503, description: 'Persistent object storage unavailable' })
  async update(
    @Param('id') id: string,
    @UploadedFile() file: UploadedMaterialFile | undefined,
    @Body() dto: UpdateStudyMaterialDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.studyMaterialsService.update(id, dto, file, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Delete(':id')
  @ApiOperation({ summary: 'Archive (soft delete) or permanently purge study material' })
  @ApiParam({ name: 'id', description: 'Study Material UUID' })
  @ApiQuery({
    name: 'permanent',
    required: false,
    type: Boolean,
    description: 'If true, permanently purges the file from storage and database (Super Admins only). Default false archives.',
  })
  @ApiResponse({ status: 200, description: 'Study material archived or permanently deleted' })
  @ApiResponse({ status: 403, description: 'Forbidden (Trainer cannot permanently purge)' })
  @ApiResponse({ status: 404, description: 'Study material not found' })
  async remove(
    @Param('id') id: string,
    @Query('permanent') permanent: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const isPermanent = permanent === 'true';
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.studyMaterialsService.remove(id, isPermanent, actor, clientMeta);
  }
}
