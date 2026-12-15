import { IsNotEmpty, IsOptional, IsString, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTaskStatusDto {
  @ApiProperty({
    example: 'IN_PROGRESS',
    enum: ['TODO', 'IN_PROGRESS', 'UNDER_REVIEW', 'DONE'],
    description: 'Updated task workflow status',
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(['TODO', 'IN_PROGRESS', 'UNDER_REVIEW', 'DONE'])
  status!: 'TODO' | 'IN_PROGRESS' | 'UNDER_REVIEW' | 'DONE';
}

export class ApplyLeaveDto {
  @ApiProperty({
    example: 'CASUAL',
    description: 'Leave category: CASUAL, SICK, ACADEMIC, UNPAID',
  })
  @IsString()
  @IsNotEmpty()
  leaveType!: string;

  @ApiProperty({
    example: '2026-12-05',
    description: 'Leave start date',
  })
  @IsString()
  @IsNotEmpty()
  startDate!: string;

  @ApiProperty({
    example: '2026-12-06',
    description: 'Leave end date',
  })
  @IsString()
  @IsNotEmpty()
  endDate!: string;

  @ApiProperty({
    example: 'Attending regional technical symposium.',
    description: 'Reason for leave application',
  })
  @IsString()
  @IsNotEmpty()
  reason!: string;
}

export interface EmployeeDashboardMetrics {
  employee: {
    id: string;
    employeeCode: string;
    jobTitle: string;
    employmentType: string;
    department?: string | null;
    team?: string | null;
    joinDate: string;
    managerName?: string | null;
  };
  tasksSummary: {
    totalAssigned: number;
    pendingCount: number;
    inProgressCount: number;
    completedCount: number;
  };
  academicSummary: {
    instructedBatchesCount: number;
    assignedStudentsCount: number;
  };
  internDetails?: {
    collegeName?: string | null;
    academicDegree?: string | null;
    startDate: string;
    endDate: string;
    status: string;
    mentorName?: string | null;
  } | null;
  modulesStatus: {
    attendance: 'SCHEMA_PENDING' | 'ACTIVE';
    leaveManagement: 'SCHEMA_PENDING' | 'ACTIVE';
    payroll: 'SCHEMA_PENDING' | 'ACTIVE';
  };
}
