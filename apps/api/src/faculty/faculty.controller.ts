import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  MATERIAL_MULTER_OPTIONS,
  UploadedMaterialFile,
} from '../academic/study-materials-storage.service';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  Roles,
  CurrentUser,
  AuthenticatedUser,
} from '../auth/decorators/auth.decorators';
import { FacultyService } from './faculty.service';
import {
  MarkBatchAttendanceDto,
  CreateLectureRecordDto,
  CreateFacultyAssignmentDto,
  ReviewSubmissionDto,
  CreateFacultyAnnouncementDto,
  AssignFacultyBatchesDto,
} from './dto/faculty.dto';

@ApiTags('Faculty Portal')
@ApiBearerAuth('bearer-jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('TRAINER_FACULTY', 'ADMIN', 'FOUNDER_SUPER_ADMIN')
@Controller('faculty')
export class FacultyController {
  constructor(private readonly facultyService: FacultyService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get faculty dashboard overview metrics for a selected batch' })
  getDashboard(
    @Query('batchId') batchId: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getDashboard(actor, batchId);
  }

  @Get('batches')
  @ApiOperation({ summary: 'List batches assigned to the authenticated faculty' })
  getMyBatches(@CurrentUser() actor: AuthenticatedUser) {
    return this.facultyService.getMyBatches(actor);
  }

  @Get('batches/:batchId/students')
  @ApiOperation({ summary: 'List students enrolled in an assigned batch' })
  getBatchStudents(
    @Param('batchId') batchId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getBatchStudents(batchId, actor);
  }

  @Get('attendance')
  @ApiOperation({ summary: 'Get attendance records for an assigned batch and date' })
  getBatchAttendance(
    @Query('batchId') batchId: string,
    @Query('date') date: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getBatchAttendance(batchId, date, actor);
  }

  @Post('attendance')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark or update attendance for an assigned batch' })
  markBatchAttendance(
    @Body() dto: MarkBatchAttendanceDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.markBatchAttendance(dto, actor);
  }

  @Get('lectures')
  @ApiOperation({ summary: 'List lecture records for assigned batches' })
  getLectureRecords(
    @Query('batchId') batchId: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getLectureRecords(batchId, actor);
  }

  @Get('course-plan')
  @ApiOperation({ summary: 'Get day-wise course plan and progress for an assigned batch' })
  getCoursePlan(
    @Query('batchId') batchId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getCoursePlan(batchId, actor);
  }

  @Patch('course-plan/:dayId/complete')
  @ApiOperation({ summary: 'Mark a course plan day as completed for an assigned batch' })
  markCoursePlanDayCompleted(
    @Param('dayId') dayId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.markCoursePlanDayCompleted(dayId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Post('course-plan/:dayId/ppt')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', MATERIAL_MULTER_OPTIONS))
  @ApiOperation({ summary: 'Upload or replace PPT/PPTX presentation for a course plan day' })
  uploadCoursePlanPpt(
    @Param('dayId') dayId: string,
    @UploadedFile() file: UploadedMaterialFile | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    if (!file) {
      throw new BadRequestException('A .ppt or .pptx file is required.');
    }
    return this.facultyService.uploadCoursePlanPpt(dayId, file, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Delete('course-plan/:dayId/ppt')
  @ApiOperation({ summary: 'Delete PPT/PPTX presentation for a course plan day' })
  deleteCoursePlanPpt(
    @Param('dayId') dayId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.deleteCoursePlanPpt(dayId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY', 'STUDENT')
  @Get('course-plan/:dayId/ppt/slides')
  @ApiOperation({ summary: 'Get parsed slides for an in-app presentation viewer' })
  getCoursePlanSlides(
    @Param('dayId') dayId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getCoursePlanSlides(dayId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Post('course-plan/:dayId/ppts')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', MATERIAL_MULTER_OPTIONS))
  @ApiOperation({ summary: 'Add a PPT/PPTX attachment to a course plan day (Admin & assigned Faculty)' })
  addCoursePlanPptAttachment(
    @Param('dayId') dayId: string,
    @UploadedFile() file: UploadedMaterialFile | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    if (!file) {
      throw new BadRequestException('A .ppt or .pptx file is required.');
    }
    return this.facultyService.addCoursePlanPptAttachment(dayId, file, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Delete('course-plan/ppts/:attachmentId')
  @ApiOperation({ summary: 'Delete a PPT/PPTX attachment (Admin/Founder only)' })
  deleteCoursePlanPptAttachment(
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.deleteCoursePlanPptAttachment(attachmentId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY', 'STUDENT')
  @Get('course-plan/ppts/:attachmentId/slides')
  @ApiOperation({ summary: 'Get parsed slides for a specific PPT attachment' })
  getCoursePlanAttachmentSlides(
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getCoursePlanAttachmentSlides(attachmentId, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Post('course-plan/batches/:batchId/days')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a new day to an existing batch course plan (Admin/Founder only)' })
  addCoursePlanDay(
    @Param('batchId') batchId: string,
    @Body() dto: { topic: string; moduleName?: string; description?: string },
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.addCoursePlanDay(batchId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Patch('course-plan/days/:dayId')
  @ApiOperation({ summary: 'Edit an existing course plan day (Admin/Founder only)' })
  updateCoursePlanDay(
    @Param('dayId') dayId: string,
    @Body() dto: { topic?: string; moduleName?: string; description?: string },
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.updateCoursePlanDay(dayId, dto, actor);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Delete('course-plan/days/:dayId')
  @ApiOperation({ summary: 'Delete a course plan day and its PPT attachments (Admin/Founder only)' })
  deleteCoursePlanDay(
    @Param('dayId') dayId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.deleteCoursePlanDay(dayId, actor);
  }

  @Post('lectures')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a lecture record for an assigned batch' })
  createLectureRecord(
    @Body() dto: CreateLectureRecordDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.createLectureRecord(dto, actor);
  }

  @Get('materials')
  @ApiOperation({ summary: 'List study materials for assigned batches' })
  getStudyMaterials(
    @Query('batchId') batchId: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getStudyMaterials(batchId, actor);
  }

  @Get('assignments')
  @ApiOperation({ summary: 'List assignments for assigned batches' })
  getAssignments(
    @Query('batchId') batchId: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getAssignments(batchId, actor);
  }

  @Post('assignments')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an assignment for an assigned batch' })
  createAssignment(
    @Body() dto: CreateFacultyAssignmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.createAssignment(dto, actor);
  }

  @Get('assignments/:assignmentId/submissions')
  @ApiOperation({ summary: 'List student submissions for an assignment' })
  getAssignmentSubmissions(
    @Param('assignmentId') assignmentId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getAssignmentSubmissions(assignmentId, actor);
  }

  @Patch('submissions/:submissionId/review')
  @ApiOperation({ summary: 'Review and grade a student submission' })
  reviewSubmission(
    @Param('submissionId') submissionId: string,
    @Body() dto: ReviewSubmissionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.reviewSubmission(submissionId, dto, actor);
  }

  @Get('progress')
  @ApiOperation({ summary: 'Get batch-wise student progress' })
  getStudentProgress(
    @Query('batchId') batchId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getStudentProgress(batchId, actor);
  }

  @Get('announcements')
  @ApiOperation({ summary: 'List faculty announcements for assigned batches' })
  getAnnouncements(
    @Query('batchId') batchId: string | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.getAnnouncements(batchId, actor);
  }

  @Post('announcements')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish an announcement to students in an assigned batch' })
  createAnnouncement(
    @Body() dto: CreateFacultyAnnouncementDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.facultyService.createAnnouncement(dto, actor);
  }

  // ---------------------------------------------------------------------------
  // ADMIN: FACULTY-TO-BATCH ASSIGNMENT MANAGEMENT
  // ---------------------------------------------------------------------------

  @Roles('ADMIN', 'FOUNDER_SUPER_ADMIN')
  @Get('admin/members')
  @ApiOperation({ summary: 'List all active faculty members for batch assignment' })
  listFacultyMembers() {
    return this.facultyService.listFacultyMembers();
  }

  @Roles('ADMIN', 'FOUNDER_SUPER_ADMIN')
  @Get('admin/batches')
  @ApiOperation({ summary: 'List all batches with current faculty assignment' })
  listAllBatchesForAssignment() {
    return this.facultyService.listAllBatchesForAssignment();
  }

  @Roles('ADMIN', 'FOUNDER_SUPER_ADMIN')
  @Get('admin/members/:employeeId/batches')
  @ApiOperation({ summary: 'Get batches assigned to a specific faculty member' })
  getFacultyBatchesByAdmin(@Param('employeeId') employeeId: string) {
    return this.facultyService.getFacultyBatchesByAdmin(employeeId);
  }

  @Roles('ADMIN', 'FOUNDER_SUPER_ADMIN')
  @Post('admin/members/:employeeId/batches')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Assign one or more batches to a faculty member' })
  assignBatchesToFaculty(
    @Param('employeeId') employeeId: string,
    @Body() dto: AssignFacultyBatchesDto,
  ) {
    return this.facultyService.assignBatchesToFaculty(employeeId, dto.batchIds);
  }

  @Roles('ADMIN', 'FOUNDER_SUPER_ADMIN')
  @Delete('admin/members/:employeeId/batches/:batchId')
  @ApiOperation({ summary: 'Remove a batch assignment from a faculty member' })
  unassignBatchFromFaculty(
    @Param('employeeId') employeeId: string,
    @Param('batchId') batchId: string,
  ) {
    return this.facultyService.unassignBatchFromFaculty(employeeId, batchId);
  }
}
