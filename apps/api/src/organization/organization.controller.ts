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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { Request } from 'express';
import { OrganizationService } from './organization.service';
import {
  CreateDepartmentDto,
  CreateTeamDto,
  CreateEmployeeDto,
  UpdateEmployeeDto,
  UpdateEmployeeStatusDto,
  ApproveEmployeeDto,
  RejectEmployeeDto,
  QueryEmployeesDto,
} from './dto';
import { Roles, Permissions, CurrentUser, AuthenticatedUser } from '../auth';

@ApiTags('Organization Management')
@ApiBearerAuth('bearer-jwt')
@Controller()
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  // ==========================================
  // DEPARTMENTS
  // ==========================================

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Get('departments')
  @ApiOperation({ summary: 'List all departments with team and employee counts' })
  @ApiResponse({ status: 200, description: 'Departments list' })
  async getDepartments() {
    return this.organizationService.getDepartments();
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Get('departments/:id')
  @ApiOperation({ summary: 'Get department details by ID' })
  @ApiResponse({ status: 200, description: 'Department details' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async getDepartmentById(@Param('id') id: string) {
    return this.organizationService.getDepartmentById(id);
  }

  @Permissions('users:create')
  @Post('departments')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new department' })
  @ApiResponse({ status: 201, description: 'Department created successfully' })
  @ApiResponse({ status: 409, description: 'Department name or code conflict' })
  async createDepartment(
    @Body() dto: CreateDepartmentDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.createDepartment(dto, actor, clientMeta);
  }

  // ==========================================
  // TEAMS
  // ==========================================

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Get('teams')
  @ApiOperation({ summary: 'List teams, optionally filtered by department' })
  @ApiResponse({ status: 200, description: 'Teams list' })
  async getTeams(@Query('departmentId') departmentId?: string) {
    return this.organizationService.getTeams(departmentId);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Get('teams/:id')
  @ApiOperation({ summary: 'Get team details by ID' })
  @ApiResponse({ status: 200, description: 'Team details' })
  @ApiResponse({ status: 404, description: 'Team not found' })
  async getTeamById(@Param('id') id: string) {
    return this.organizationService.getTeamById(id);
  }

  @Permissions('users:create')
  @Post('teams')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new team under a department' })
  @ApiResponse({ status: 201, description: 'Team created successfully' })
  @ApiResponse({ status: 409, description: 'Team code or name conflict within department' })
  async createTeam(
    @Body() dto: CreateTeamDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.createTeam(dto, actor, clientMeta);
  }

  // ==========================================
  // EMPLOYEES & INTERNS
  // ==========================================

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Get('employees')
  @ApiOperation({ summary: 'List employees with pagination, search and onboarding filters' })
  @ApiResponse({ status: 200, description: 'Paginated employee list' })
  async getEmployees(@Query() query: QueryEmployeesDto) {
    return this.organizationService.getEmployees(query);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Get('employees/:id')
  @ApiOperation({ summary: 'Get employee details and approval state by ID' })
  @ApiResponse({ status: 200, description: 'Employee details' })
  @ApiResponse({ status: 404, description: 'Employee not found' })
  async getEmployeeById(@Param('id') id: string) {
    return this.organizationService.getEmployeeById(id);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Post('employees')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create employee, linked INVITED user account, and single-use invitation token' })
  @ApiResponse({ status: 201, description: 'Employee created in INVITED state and invitation generated' })
  @ApiResponse({ status: 403, description: 'Forbidden (privilege escalation or unauthorized role)' })
  @ApiResponse({ status: 409, description: 'Email or employee code conflict' })
  async createEmployee(
    @Body() dto: CreateEmployeeDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.createEmployee(dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Post('employees/:id/resend-invitation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke previous unused tokens and issue a fresh single-use invitation token' })
  @ApiResponse({ status: 200, description: 'Invitation re-issued successfully' })
  @ApiResponse({ status: 400, description: 'Employee is no longer eligible for invitation' })
  @ApiResponse({ status: 404, description: 'Employee not found' })
  async resendInvitation(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.resendInvitation(id, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Post('employees/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve an activated employee onboarding request (Founder / Admin only)' })
  @ApiResponse({ status: 200, description: 'Employee approved and activated for sign-in' })
  @ApiResponse({ status: 400, description: 'Employee must activate before approval' })
  @ApiResponse({ status: 403, description: 'Forbidden (HR Manager / Staff cannot approve employees)' })
  @ApiResponse({ status: 404, description: 'Employee not found' })
  async approveEmployee(
    @Param('id') id: string,
    @Body() dto: ApproveEmployeeDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.approveEmployee(id, dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Post('employees/:id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject an employee onboarding request with mandatory reason (Founder / Admin only)' })
  @ApiResponse({ status: 200, description: 'Employee rejected and tokens revoked' })
  @ApiResponse({ status: 403, description: 'Forbidden (HR Manager / Staff cannot reject employees)' })
  @ApiResponse({ status: 404, description: 'Employee not found' })
  async rejectEmployee(
    @Param('id') id: string,
    @Body() dto: RejectEmployeeDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.rejectEmployee(id, dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER')
  @Patch('employees/:id')
  @ApiOperation({ summary: 'Update an employee profile' })
  @ApiResponse({ status: 200, description: 'Employee updated successfully' })
  @ApiResponse({ status: 404, description: 'Employee not found' })
  async updateEmployee(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.updateEmployee(id, dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Patch('employees/:id/status')
  @ApiOperation({ summary: 'Update employee account status (Founder / Admin only)' })
  @ApiResponse({ status: 200, description: 'Employee account status updated' })
  @ApiResponse({ status: 403, description: 'Forbidden or unapproved activation attempt' })
  @ApiResponse({ status: 404, description: 'Employee not found' })
  async updateEmployeeStatus(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.organizationService.updateEmployeeStatus(id, dto, actor, clientMeta);
  }
}
