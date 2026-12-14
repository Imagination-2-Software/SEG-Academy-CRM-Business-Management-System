import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '../auth/decorators/auth.decorators';
import { StudentPortalService } from './student-portal.service';
import { SubmitAssignmentDto } from './dto/student-portal.dto';

@ApiTags('Student Portal')
@ApiBearerAuth('bearer-jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('STUDENT')
@Controller('student-portal')
export class StudentPortalController {
  constructor(private readonly studentPortalService: StudentPortalService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Retrieve student personal dashboard overview' })
  @ApiResponse({ status: 200, description: 'Aggregated dashboard metrics for authenticated student' })
  async getDashboard(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getDashboardOverview(actor);
  }

  @Get('videos')
  @ApiOperation({ summary: 'Retrieve latest SEG Academy YouTube videos' })
  @ApiResponse({ status: 200, description: 'Latest YouTube videos list' })
  async getLatestVideos() {
    return this.studentPortalService.getLatestYouTubeVideos();
  }

  @Get('profile')
  @ApiOperation({ summary: 'Retrieve authenticated student profile' })
  @ApiResponse({ status: 200, description: 'Sanitized profile data' })
  async getProfile(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getProfile(actor);
  }

  @Get('courses')
  @ApiOperation({ summary: 'Retrieve enrolled courses and cohorts' })
  @ApiResponse({ status: 200, description: 'Enrolled courses list' })
  async getCourses(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getCoursesAndBatches(actor);
  }

  @Get('timetable')
  @ApiOperation({ summary: 'Retrieve student batch schedules and timetable' })
  @ApiResponse({ status: 200, description: 'Timetable and schedule state' })
  async getTimetable(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getTimetable(actor);
  }

  @Get('attendance')
  @ApiOperation({ summary: 'Retrieve student attendance records and status' })
  @ApiResponse({ status: 200, description: 'Attendance records and status' })
  async getAttendance(
    @CurrentUser() actor: AuthenticatedUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.studentPortalService.getAttendance(actor, { startDate, endDate });
  }

  @Get('assignments')
  @ApiOperation({ summary: 'Retrieve assignments for enrolled cohorts and student submissions' })
  @ApiResponse({ status: 200, description: 'Assignments list' })
  async getAssignments(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getAssignments(actor);
  }

  @Post('assignments/:id/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit solution for an assignment' })
  @ApiResponse({ status: 200, description: 'Assignment solution submitted' })
  async submitAssignment(
    @Param('id') assignmentId: string,
    @Body() dto: SubmitAssignmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.studentPortalService.submitAssignment(assignmentId, dto, actor);
  }

  @Get('documents')
  @ApiOperation({ summary: 'Retrieve student KYC and verification documents' })
  @ApiResponse({ status: 200, description: 'Student documents list' })
  async getDocuments(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getDocuments(actor);
  }

  @Get('documents/:docId/download')
  @ApiOperation({ summary: 'Download authenticated student own KYC/verification document' })
  @ApiResponse({ status: 200, description: 'Binary document stream' })
  async downloadOwnDocument(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('docId') docId: string,
    @Res() res: Response,
  ) {
    const file = await this.studentPortalService.downloadOwnDocument(actor, docId);
    const cleanFilename = encodeURIComponent(file.documentName).replace(/['()]/g, escape);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Length', file.buffer.length);
    res.setHeader('Content-Disposition', `attachment; filename="${cleanFilename}"`);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.end(file.buffer);
  }

  @Get('exams')
  @ApiOperation({ summary: 'Retrieve examination schedules and results' })
  @ApiResponse({ status: 200, description: 'Exams list' })
  async getExams(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getExams(actor);
  }

  @Get('finances')
  @ApiOperation({ summary: 'Retrieve student fee ledger, invoices, and payments' })
  @ApiResponse({ status: 200, description: 'Financial ledger' })
  async getFinances(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getFinances(actor);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'Retrieve student notifications and support information' })
  @ApiResponse({ status: 200, description: 'Notifications and support details' })
  async getNotifications(@CurrentUser() actor: AuthenticatedUser) {
    return this.studentPortalService.getNotifications(actor);
  }

  @Get('youtube-videos')
  @ApiOperation({ summary: 'Retrieve latest SEG Academy YouTube channel videos (cached)' })
  @ApiResponse({ status: 200, description: 'Paginated YouTube videos' })
  async getYoutubeVideos(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(50, Math.max(1, Number(limit) || 15));
    return this.studentPortalService.getLatestYoutubeVideos(p, l);
  }
}
