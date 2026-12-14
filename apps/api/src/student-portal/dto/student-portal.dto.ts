import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SubmitAssignmentDto {
  @ApiProperty({
    example: 'https://github.com/student/assignment-repo or private bucket link',
    description: 'Submission deliverable URL or document key',
  })
  @IsString()
  @IsNotEmpty()
  contentUrl!: string;

  @ApiProperty({
    example: 'Completed core features and edge case handling.',
    description: 'Submission student notes or explanations',
    required: false,
  })
  @IsString()
  @IsOptional()
  notes?: string;
}

export interface StudentDashboardOverview {
  student: {
    id: string;
    studentCode: string;
    fullName: string;
    email: string;
    phoneNumber?: string | null;
  };
  enrolments: Array<{
    id: string;
    enrolmentNumber: string;
    status: string;
    batch: {
      id: string;
      batchCode: string;
      name: string;
      startDate: string;
      endDate?: string | null;
      course: {
        id: string;
        code: string;
        title: string;
      };
    };
  }>;
  financialSummary: {
    totalInvoiced: number;
    totalPaid: number;
    outstandingBalance: number;
    pendingInvoicesCount: number;
  };
  academicSummary: {
    activeBatchesCount: number;
    pendingAssignmentsCount: number;
    submittedAssignmentsCount: number;
  };
  modulesStatus: {
    attendance: 'SCHEMA_PENDING' | 'ACTIVE';
    timetable: 'SCHEMA_PENDING' | 'ACTIVE';
    studyMaterials: 'SCHEMA_PENDING' | 'ACTIVE';
    exams: 'SCHEMA_PENDING' | 'ACTIVE';
    supportTickets: 'SCHEMA_PENDING' | 'ACTIVE';
  };
}
