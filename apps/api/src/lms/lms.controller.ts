import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Body,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  Roles,
  CurrentUser,
  AuthenticatedUser,
} from '../auth/decorators/auth.decorators';
import {
  MATERIAL_MULTER_OPTIONS,
  UploadedMaterialFile,
} from '../academic/study-materials-storage.service';
import { LmsService } from './lms.service';
import {
  CreateLmsModuleDto,
  UpdateLmsModuleDto,
  CreateLmsChapterDto,
  UpdateLmsChapterDto,
  UploadLmsMaterialDto,
  UpsertLmsModuleTestDto,
  SubmitLmsTestDto,
  UpdateVideoProgressDto,
} from './dto/lms.dto';

@ApiTags('Batch-wise LMS')
@ApiBearerAuth('bearer-jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('lms')
export class LmsController {
  constructor(private readonly lmsService: LmsService) {}

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY', 'STUDENT')
  @Get('batches/:batchId')
  @ApiOperation({ summary: 'Get batch-wise LMS modules, chapters, materials, and student progress' })
  getBatchLms(
    @Param('batchId') batchId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.getBatchLms(batchId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY')
  @Post('batches/:batchId/modules')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a module in a batch (Admin & assigned Faculty)' })
  createModule(
    @Param('batchId') batchId: string,
    @Body() dto: CreateLmsModuleDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.createModule(batchId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Patch('modules/:moduleId')
  @ApiOperation({ summary: 'Update a module (Admin only)' })
  updateModule(
    @Param('moduleId') moduleId: string,
    @Body() dto: UpdateLmsModuleDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.updateModule(moduleId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Delete('modules/:moduleId')
  @ApiOperation({ summary: 'Delete a module (Admin only)' })
  deleteModule(
    @Param('moduleId') moduleId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.deleteModule(moduleId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY')
  @Post('modules/:moduleId/chapters')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a chapter in a module (Admin & assigned Faculty)' })
  createChapter(
    @Param('moduleId') moduleId: string,
    @Body() dto: CreateLmsChapterDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.createChapter(moduleId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Patch('chapters/:chapterId')
  @ApiOperation({ summary: 'Update a chapter (Admin only)' })
  updateChapter(
    @Param('chapterId') chapterId: string,
    @Body() dto: UpdateLmsChapterDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.updateChapter(chapterId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Delete('chapters/:chapterId')
  @ApiOperation({ summary: 'Delete a chapter (Admin only)' })
  deleteChapter(
    @Param('chapterId') chapterId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.deleteChapter(chapterId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY')
  @Post('chapters/:chapterId/materials')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', MATERIAL_MULTER_OPTIONS))
  @ApiOperation({ summary: 'Upload a Video or PDF material to a chapter (Admin & assigned Faculty)' })
  uploadMaterial(
    @Param('chapterId') chapterId: string,
    @UploadedFile() file: UploadedMaterialFile | undefined,
    @Body() dto: UploadLmsMaterialDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    if (!file) {
      throw new BadRequestException('A video or PDF file is required.');
    }
    return this.lmsService.uploadMaterial(chapterId, file, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Delete('materials/:materialId')
  @ApiOperation({ summary: 'Delete a learning material (Admin only)' })
  deleteMaterial(
    @Param('materialId') materialId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.deleteMaterial(materialId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY', 'STUDENT')
  @Get('materials/:materialId/access-url')
  @ApiOperation({ summary: 'Generate short-lived signed URL for authorized video/PDF playback' })
  getMaterialAccessUrl(
    @Param('materialId') materialId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.getMaterialAccessUrl(materialId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY', 'STUDENT')
  @Get('materials/:materialId/stream')
  @ApiOperation({ summary: 'Stream or download a learning material securely' })
  async streamMaterial(
    @Param('materialId') materialId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const file = await this.lmsService.streamMaterial(materialId, actor);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${file.fileName}"`);
    res.setHeader('Content-Length', file.fileSizeBytes);
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.send(file.buffer);
  }

  @Roles('STUDENT')
  @Post('materials/:materialId/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a video or PDF material as completed (Student only)' })
  completeMaterial(
    @Param('materialId') materialId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.completeMaterial(materialId, actor);
  }

  @Roles('STUDENT')
  @Get('materials/:materialId/progress')
  @ApiOperation({ summary: 'Get saved video playback progress for the authenticated student' })
  getVideoProgress(
    @Param('materialId') materialId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.getVideoProgress(materialId, actor);
  }

  @Roles('STUDENT')
  @Post('materials/:materialId/progress')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update video playback progress with watch-time integrity' })
  updateVideoProgress(
    @Param('materialId') materialId: string,
    @Body() dto: UpdateVideoProgressDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.updateVideoProgress(materialId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY')
  @Put('modules/:moduleId/test')
  @ApiOperation({ summary: 'Create or update MCQ test for a module (Admin & assigned Faculty)' })
  upsertModuleTest(
    @Param('moduleId') moduleId: string,
    @Body() dto: UpsertLmsModuleTestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.upsertModuleTest(moduleId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY', 'STUDENT')
  @Get('modules/:moduleId/test')
  @ApiOperation({ summary: 'Get module test (correct answers hidden for students)' })
  getModuleTest(
    @Param('moduleId') moduleId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.getModuleTest(moduleId, actor);
  }

  @Roles('STUDENT')
  @Post('modules/:moduleId/test/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit 10 MCQ answers; 10/10 unlocks next module' })
  submitModuleTest(
    @Param('moduleId') moduleId: string,
    @Body() dto: SubmitLmsTestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.submitModuleTest(moduleId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Get('modules/:moduleId/test/attempts')
  @ApiOperation({ summary: 'View all student attempts for a module test (Admin only)' })
  getModuleTestAttempts(
    @Param('moduleId') moduleId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.getModuleTestAttempts(moduleId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Get('batches/:batchId/students')
  @ApiOperation({ summary: 'List enrolled students in a batch (Admin only)' })
  getBatchEnrolledStudents(
    @Param('batchId') batchId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.getBatchEnrolledStudents(batchId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Get('batches/:batchId/students/:studentId/progress')
  @ApiOperation({ summary: 'View a student module progress in a batch (Admin only)' })
  getStudentBatchProgress(
    @Param('batchId') batchId: string,
    @Param('studentId') studentId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.getStudentBatchProgress(batchId, studentId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Post('batches/:batchId/students/:studentId/modules/:moduleId/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset a student module progress in a batch (Admin/LMS Manager)' })
  resetStudentModuleProgress(
    @Param('batchId') batchId: string,
    @Param('studentId') studentId: string,
    @Param('moduleId') moduleId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lmsService.resetStudentModuleProgress(batchId, studentId, moduleId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Get('manager/dashboard')
  @ApiOperation({ summary: 'Get LMS Manager dashboard statistics from real database records' })
  getManagerDashboard() {
    return this.lmsService.getManagerDashboard();
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'LMS_MANAGER')
  @Get('manager/progress')
  @ApiOperation({ summary: 'Get centralized course, batch, and student progress monitoring' })
  getManagerProgress() {
    return this.lmsService.getManagerProgress();
  }

  @Roles('STUDENT')
  @Get('student/courses-progress')
  @ApiOperation({ summary: 'Get enrolled courses progress and Continue Learning target for student' })
  getStudentCoursesProgress(@CurrentUser() actor: AuthenticatedUser) {
    return this.lmsService.getStudentCoursesProgress(actor);
  }
}
