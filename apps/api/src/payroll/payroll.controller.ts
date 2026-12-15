import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '../auth/decorators/auth.decorators';
import { PayrollService } from './payroll.service';
import {
  CreateSalaryStructureDto,
  UpdateSalaryStructureDto,
  GeneratePayrollDto,
  DisbursePayrollDto,
  ListPayrollQueryDto,
} from './dto';

@ApiTags('Payroll Management')
@ApiBearerAuth('bearer-jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('payroll')
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  // ---------------------------------------------------------------------------
  // HR - Salary Structure Management
  // ---------------------------------------------------------------------------

  @Post('salary-structures')
  @Roles('HR_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'Create employee salary structure' })
  async createSalaryStructure(@Body() dto: CreateSalaryStructureDto) {
    return this.payrollService.createSalaryStructure(dto);
  }

  @Get('salary-structures')
  @Roles('HR_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'List employee salary structures' })
  async listSalaryStructures(
    @Query('employeeId') employeeId?: string,
    @Query('isActive') isActive?: string,
  ) {
    return this.payrollService.listSalaryStructures({
      employeeId,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
    });
  }

  @Patch('salary-structures/:id')
  @Roles('HR_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'Update employee salary structure' })
  async updateSalaryStructure(
    @Param('id') id: string,
    @Body() dto: UpdateSalaryStructureDto,
  ) {
    return this.payrollService.updateSalaryStructure(id, dto);
  }

  @Patch('salary-structures/:id/deactivate')
  @Roles('HR_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'Deactivate employee salary structure' })
  async deactivateSalaryStructure(@Param('id') id: string) {
    return this.payrollService.deactivateSalaryStructure(id);
  }

  // ---------------------------------------------------------------------------
  // HR - Monthly Payroll Generation
  // ---------------------------------------------------------------------------

  @Post('generate')
  @Roles('HR_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'Generate monthly payroll drafts' })
  async generateMonthlyPayroll(@Body() dto: GeneratePayrollDto) {
    return this.payrollService.generateMonthlyPayroll(dto);
  }

  // ---------------------------------------------------------------------------
  // Finance - Payroll Approval & Disbursement
  // ---------------------------------------------------------------------------

  @Get('disbursements')
  @Roles('FINANCE_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'List payroll disbursements with filters' })
  async listDisbursements(@Query() query: ListPayrollQueryDto) {
    return this.payrollService.listDisbursements(query);
  }

  @Get('disbursements/:id')
  @Roles('FINANCE_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'Get payroll disbursement details' })
  async getDisbursementById(@Param('id') id: string) {
    return this.payrollService.getDisbursementById(id);
  }

  @Patch('disbursements/:id/approve')
  @Roles('FINANCE_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'Approve DRAFT payroll disbursement' })
  async approveDisbursement(@Param('id') id: string) {
    return this.payrollService.approveDisbursement(id);
  }

  @Patch('disbursements/:id/disburse')
  @Roles('FINANCE_MANAGER', 'ADMIN')
  @ApiOperation({ summary: 'Mark APPROVED payroll as DISBURSED' })
  async disbursePayroll(
    @Param('id') id: string,
    @Body() dto: DisbursePayrollDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.payrollService.disbursePayroll(id, dto, {
      userId: user.userId,
      employeeId: user.employeeId,
    });
  }

  // ---------------------------------------------------------------------------
  // Employee - Own Payroll Records
  // ---------------------------------------------------------------------------

  @Get('my')
  @Roles('EMPLOYEE')
  @ApiOperation({ summary: 'Get authenticated employee own payroll records' })
  async getMyPayroll(@CurrentUser() user: AuthenticatedUser) {
    return this.payrollService.getMyPayroll({
      userId: user.userId,
      employeeId: user.employeeId,
    });
  }
}
