import { apiClient } from '@/lib/api';
import { StandardApiResponse } from '@/lib/api/types';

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
  approvalStatus: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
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

export const hrApiService = {
  getDashboard: async (): Promise<HrDashboardMetrics> => {
    const res: StandardApiResponse<HrDashboardMetrics> = await apiClient.get('/hr/dashboard');
    return res.data;
  },

  getOnboarding: async (): Promise<HrOnboardingResponse> => {
    const res: StandardApiResponse<HrOnboardingResponse> = await apiClient.get('/hr/onboarding');
    return res.data;
  },

  getAttendance: async (): Promise<HrAttendanceResponse> => {
    const res: StandardApiResponse<HrAttendanceResponse> = await apiClient.get('/hr/attendance');
    return res.data;
  },

  getLeaves: async (): Promise<HrLeavesResponse> => {
    const res: StandardApiResponse<HrLeavesResponse> = await apiClient.get('/hr/leaves');
    return res.data;
  },

  getPayroll: async (): Promise<HrPayrollResponse> => {
    const res: StandardApiResponse<HrPayrollResponse> = await apiClient.get('/hr/payroll');
    return res.data;
  },

  getPerformance: async (): Promise<HrPerformanceResponse> => {
    const res: StandardApiResponse<HrPerformanceResponse> = await apiClient.get('/hr/performance');
    return res.data;
  },

  getReports: async (): Promise<HrReportsResponse> => {
    const res: StandardApiResponse<HrReportsResponse> = await apiClient.get('/hr/reports');
    return res.data;
  },

  getNotifications: async (): Promise<HrNotificationItem[]> => {
    const res: StandardApiResponse<HrNotificationItem[]> = await apiClient.get('/hr/notifications');
    return res.data;
  },
};

export interface HrAccountRequestItem {
  id: string;
  employeeCode: string;
  jobTitle: string;
  approvalStatus: string;
  createdAt: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    phoneNumber?: string | null;
    status: string;
  };
}

export const hrAccountRequestsApi = {
  async submitRequest(payload: { fullName: string; email: string; phoneNumber?: string }) {
    const res = await apiClient.post<{ message: string; requestId: string; status: string }>(
      '/hr/account-requests',
      payload,
      { requiresAuth: false },
    );
    return res.data;
  },

  async listPending() {
    const res = await apiClient.get<HrAccountRequestItem[]>('/hr/account-requests');
    return res.data;
  },

  async approve(employeeId: string) {
    const res = await apiClient.patch<{
      message: string;
      employeeId: string;
      activationToken: string;
      expiresAt: string;
    }>(`/hr/account-requests/${employeeId}/approve`, {});
    return res.data;
  },

  async reject(employeeId: string, rejectionReason: string) {
    const res = await apiClient.patch<{
      message: string;
      employeeId: string;
      approvalStatus: string;
    }>(`/hr/account-requests/${employeeId}/reject`, { rejectionReason });
    return res.data;
  },
};
