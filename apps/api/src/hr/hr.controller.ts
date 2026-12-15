import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '../auth/decorators/auth.decorators';
import { HrService } from './hr.service';

@ApiTags('HR Management')
@ApiBearerAuth('bearer-jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('HR_MANAGER')
@Controller('hr')
export class HrController {
  constructor(private readonly hrService: HrService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Retrieve high-level HR operational metrics and departmental distribution' })
  @ApiResponse({ status: 200, description: 'HR dashboard metrics' })
  async getDashboard() {
    return this.hrService.getDashboardMetrics();
  }

  @Get('onboarding')
  @ApiOperation({ summary: 'Retrieve employee onboarding roster and verification status' })
  @ApiResponse({ status: 200, description: 'HR onboarding summary' })
  async getOnboarding() {
    return this.hrService.getOnboardingSummary();
  }

  @Get('attendance')
  @ApiOperation({ summary: 'Retrieve staff attendance overview and biometric integration notice' })
  @ApiResponse({ status: 200, description: 'Attendance overview' })
  async getAttendance() {
    return this.hrService.getAttendanceOverview();
  }

  @Get('leaves')
  @ApiOperation({ summary: 'Retrieve leave requests and approval workflows notice' })
  @ApiResponse({ status: 200, description: 'Leaves overview' })
  async getLeaves() {
    return this.hrService.getLeavesOverview();
  }

  @Get('payroll')
  @ApiOperation({ summary: 'Retrieve staff payroll ledger and payslips repository notice' })
  @ApiResponse({ status: 200, description: 'Payroll overview' })
  async getPayroll() {
    return this.hrService.getPayrollOverview();
  }

  @Get('performance')
  @ApiOperation({ summary: 'Retrieve performance appraisal reviews and task deliverables summary' })
  @ApiResponse({ status: 200, description: 'Performance overview' })
  async getPerformance() {
    return this.hrService.getPerformanceOverview();
  }

  @Get('reports')
  @ApiOperation({ summary: 'Retrieve HR reports and workforce analytics' })
  @ApiResponse({ status: 200, description: 'HR reports analytics' })
  async getReports() {
    return this.hrService.getReportsData();
  }

  @Get('notifications')
  @ApiOperation({ summary: 'Retrieve HR management alerts and announcements' })
  @ApiResponse({ status: 200, description: 'HR notifications list' })
  async getNotifications(@CurrentUser() actor: AuthenticatedUser) {
    return this.hrService.getNotifications(actor);
  }
}
