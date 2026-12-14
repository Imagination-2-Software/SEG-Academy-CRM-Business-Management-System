import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ExamsService } from './exams.service';
import {
  CreateExamDto,
  UpdateExamDto,
  CancelExamDto,
  QueryExamsDto,
} from './dto/exam.dto';
import { Roles, CurrentUser, AuthenticatedUser } from '../auth';

@ApiTags('Academic Operations (Exams & Assessments)')
@ApiBearerAuth('bearer-jwt')
@Controller('exams')
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Schedule a new cohort examination' })
  @ApiResponse({ status: 201, description: 'Examination scheduled successfully' })
  @ApiResponse({ status: 400, description: 'Validation error, invalid marks, or batch-course mismatch' })
  @ApiResponse({ status: 404, description: 'Batch, course, or invigilator not found' })
  @ApiResponse({ status: 409, description: 'Exam code duplicate or scheduling collision' })
  async create(
    @Body() dto: CreateExamDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.examsService.create(dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Get()
  @ApiOperation({ summary: 'List and filter examinations' })
  @ApiResponse({ status: 200, description: 'Paginated examinations list' })
  async findAll(
    @Query() query: QueryExamsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.examsService.findAll(query, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Get(':id')
  @ApiOperation({ summary: 'Get examination details by ID' })
  @ApiParam({ name: 'id', description: 'Examination UUID' })
  @ApiResponse({ status: 200, description: 'Examination details' })
  @ApiResponse({ status: 403, description: 'Forbidden (Faculty unassigned to cohort or exam)' })
  @ApiResponse({ status: 404, description: 'Examination not found' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.examsService.findOne(id, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Patch(':id')
  @ApiOperation({ summary: 'Update examination details, timings, or marks' })
  @ApiParam({ name: 'id', description: 'Examination UUID' })
  @ApiResponse({ status: 200, description: 'Examination updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid marks, completed exam lock, or invalid transition' })
  @ApiResponse({ status: 404, description: 'Examination not found' })
  @ApiResponse({ status: 409, description: 'Scheduling collision with another exam' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateExamDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.examsService.update(id, dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel an examination with reason logging' })
  @ApiParam({ name: 'id', description: 'Examination UUID' })
  @ApiResponse({ status: 200, description: 'Examination cancelled successfully' })
  @ApiResponse({ status: 400, description: 'Completed or already cancelled exam cannot be cancelled' })
  @ApiResponse({ status: 404, description: 'Examination not found' })
  async cancel(
    @Param('id') id: string,
    @Body() dto: CancelExamDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.examsService.cancel(id, dto, actor, clientMeta);
  }
}
