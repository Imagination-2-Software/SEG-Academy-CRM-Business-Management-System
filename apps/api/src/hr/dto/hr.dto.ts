import { ApiProperty } from '@nestjs/swagger';

export interface HrHeadcountBreakdown {
  total: number;
  active: number;
  fullTime: number;
  partTime: number;
  contract: number;
  intern: number;
}

export interface HrDepartmentStat {
  id: string;
  name: string;
  code: string;
  employeeCount: number;
}

export interface HrRecentJoiner {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  jobTitle: string;
  department: string | null;
  joinDate: string;
  employmentType: string;
}

export interface HrDashboardMetrics {
  headcount: HrHeadcountBreakdown;
  departments: HrDepartmentStat[];
  recentJoiners: HrRecentJoiner[];
  pendingActions: {
    pendingDocumentVerifications: number;
    pendingLeaveRequests: number;
    attendanceDiscrepancies: number;
  };
  modulesStatus: {
    employeeDirectory: 'ACTIVE';
    onboardingKyc: 'ACTIVE';
    attendanceTracking: 'SCHEMA_PENDING';
    leaveWorkflow: 'SCHEMA_PENDING';
    payrollLedger: 'SCHEMA_PENDING';
  };
}

export interface HrOnboardingItem {
  id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  jobTitle: string;
  department: string | null;
  team: string | null;
  manager: string | null;
  joinDate: string;
  employmentType: string;
  accountStatus: string;
  approvalStatus: string;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  invitedAt: string | null;
  activatedAt: string | null;
  internship: {
    collegeName: string | null;
    academicDegree: string | null;
    mentor: string | null;
  } | null;
}

export interface HrOnboardingResponse {
  summary: {
    totalOnboarded: number;
    activeCount: number;
    internCount: number;
    pendingSetup: number;
    invitedCount: number;
    pendingApprovalCount: number;
    rejectedCount: number;
  };
  employees: HrOnboardingItem[];
}

export interface HrAttendanceResponse {
  status: 'SCHEMA_PENDING';
  message: string;
  records: any[];
}

export interface HrLeavesResponse {
  status: 'SCHEMA_PENDING';
  message: string;
  requests: any[];
  standardPolicies: {
    casualQuotaDays: number;
    sickQuotaDays: number;
    academicQuotaDays: number;
  };
}

export interface HrPayrollResponse {
  status: 'SCHEMA_PENDING';
  message: string;
  payslips: any[];
  summary: {
    totalDisbursed: number;
    pendingRuns: number;
  };
}

export interface HrPerformanceResponse {
  status: 'SCHEMA_PENDING';
  message: string;
  taskDeliverablesSummary: {
    totalCompletedTasks: number;
    totalStaffWithTasks: number;
  };
  reviews: any[];
}

export interface HrReportsResponse {
  headcount: HrHeadcountBreakdown;
  departmentBreakdown: {
    departmentId: string;
    departmentName: string;
    departmentCode: string;
    headcount: number;
  }[];
  employmentTypeBreakdown: {
    type: string;
    count: number;
    percentage: number;
  }[];
}

export interface HrNotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
}
