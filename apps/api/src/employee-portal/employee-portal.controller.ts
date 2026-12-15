import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '../auth/decorators/auth.decorators';
import { EmployeePortalService } from './employee-portal.service';
import { UpdateTaskStatusDto, ApplyLeaveDto } from './dto/employee-portal.dto';

@ApiTags('Employee Portal')
@ApiBearerAuth('bearer-jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('EMPLOYEE')
@Controller('employee-portal')
export class EmployeePortalController {
  constructor(private readonly employeePortalService: EmployeePortalService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Retrieve staff employee personal dashboard metrics' })
  @ApiResponse({ status: 200, description: 'Employee dashboard metrics' })
  async getDashboard(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getDashboard(actor);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Retrieve staff profile, department and mentor details' })
  @ApiResponse({ status: 200, description: 'Employee profile' })
  async getProfile(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getProfile(actor);
  }

  @Get('attendance')
  @ApiOperation({ summary: 'Retrieve staff check-in and attendance records' })
  @ApiResponse({ status: 200, description: 'Attendance logs' })
  async getAttendance(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getAttendance(actor);
  }

  @Get('leaves')
  @ApiOperation({ summary: 'Retrieve staff leave history and balances' })
  @ApiResponse({ status: 200, description: 'Leave status' })
  async getLeaves(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getLeaves(actor);
  }

  @Post('leaves')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit leave request for administrative review' })
  @ApiResponse({ status: 200, description: 'Leave submitted' })
  async applyLeave(@Body() dto: ApplyLeaveDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.applyLeave(dto, actor);
  }

  @Get('tasks')
  @ApiOperation({ summary: 'Retrieve personal assigned tasks' })
  @ApiResponse({ status: 200, description: 'Tasks list' })
  async getTasks(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getTasks(actor);
  }

  @Patch('tasks/:id/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update status of assigned task' })
  @ApiResponse({ status: 200, description: 'Task status updated' })
  async updateTaskStatus(
    @Param('id') taskId: string,
    @Body() dto: UpdateTaskStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.employeePortalService.updateTaskStatus(taskId, dto, actor);
  }

  @Get('batches')
  @ApiOperation({ summary: 'Retrieve cohorts instructed by this faculty member' })
  @ApiResponse({ status: 200, description: 'Instructed batches' })
  async getBatches(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getBatches(actor);
  }

  @Get('students')
  @ApiOperation({ summary: 'Retrieve students enrolled in cohorts taught by this staff member' })
  @ApiResponse({ status: 200, description: 'Assigned students' })
  async getAssignedStudents(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getAssignedStudents(actor);
  }

  @Get('payroll')
  @ApiOperation({ summary: 'Retrieve staff salary slips and compensation statements' })
  @ApiResponse({ status: 200, description: 'Payroll records' })
  async getPayroll(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getPayroll(actor);
  }

  @Get('documents')
  @ApiOperation({ summary: 'Retrieve staff employment documents' })
  @ApiResponse({ status: 200, description: 'Documents list' })
  async getDocuments(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getDocuments(actor);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'Retrieve staff notifications' })
  @ApiResponse({ status: 200, description: 'Staff notifications' })
  async getNotifications(@CurrentUser() actor: AuthenticatedUser) {
    return this.employeePortalService.getNotifications(actor);
  }
}
