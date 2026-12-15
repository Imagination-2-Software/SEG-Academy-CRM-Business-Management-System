import { apiClient } from './client';
import { StandardApiResponse } from './types';

export interface EmployeeDashboardData {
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
    attendance: string;
    leaveManagement: string;
    payroll: string;
  };
}

export const employeeApiService = {
  getDashboard: async () => {
    const res: StandardApiResponse<EmployeeDashboardData> = await apiClient.get('/employee-portal/dashboard');
    return res.data;
  },

  getProfile: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/employee-portal/profile');
    return res.data;
  },

  getAttendance: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/employee-portal/attendance');
    return res.data;
  },

  getLeaves: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/employee-portal/leaves');
    return res.data;
  },

  applyLeave: async (payload: { leaveType: string; startDate: string; endDate: string; reason: string }) => {
    const res: StandardApiResponse<any> = await apiClient.post('/employee-portal/leaves', payload);
    return res.data;
  },

  getTasks: async () => {
    const res: StandardApiResponse<any[]> = await apiClient.get('/employee-portal/tasks');
    return res.data;
  },

  updateTaskStatus: async (taskId: string, status: string) => {
    const res: StandardApiResponse<any> = await apiClient.patch(`/employee-portal/tasks/${taskId}/status`, { status });
    return res.data;
  },

  getBatches: async () => {
    const res: StandardApiResponse<any[]> = await apiClient.get('/employee-portal/batches');
    return res.data;
  },

  getAssignedStudents: async () => {
    const res: StandardApiResponse<any[]> = await apiClient.get('/employee-portal/students');
    return res.data;
  },

  getPayroll: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/employee-portal/payroll');
    return res.data;
  },

  getDocuments: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/employee-portal/documents');
    return res.data;
  },

  getNotifications: async () => {
    const res: StandardApiResponse<any[]> = await apiClient.get('/employee-portal/notifications');
    return res.data;
  },
};
