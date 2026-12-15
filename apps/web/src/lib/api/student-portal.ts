import { apiClient, tokenStorage } from './client';
import { StandardApiResponse } from './types';

export interface StudentDashboardData {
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
      instructorName?: string | null;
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
    attendance: string;
    timetable: string;
    studyMaterials: string;
    exams: string;
    supportTickets: string;
  };
}

export const studentApiService = {
  getDashboard: async () => {
    const res: StandardApiResponse<StudentDashboardData> = await apiClient.get('/student-portal/dashboard');
    return res.data;
  },

  getProfile: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/student-portal/profile');
    return res.data;
  },

  getCourses: async () => {
    const res: StandardApiResponse<any[]> = await apiClient.get('/student-portal/courses');
    return res.data;
  },

  getTimetable: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/student-portal/timetable');
    return res.data;
  },

  getAttendance: async (params?: { startDate?: string; endDate?: string }) => {
    const query = new URLSearchParams();
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    const qs = query.toString();
    const res: StandardApiResponse<any> = await apiClient.get(
      `/student-portal/attendance${qs ? `?${qs}` : ''}`,
    );
    return res.data;
  },

  getAssignments: async () => {
    const res: StandardApiResponse<any[]> = await apiClient.get('/student-portal/assignments');
    return res.data;
  },

  submitAssignment: async (assignmentId: string, payload: { contentUrl: string; notes?: string }) => {
    const res: StandardApiResponse<any> = await apiClient.post(`/student-portal/assignments/${assignmentId}/submit`, payload);
    return res.data;
  },

  getDocuments: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/student-portal/documents');
    return res.data;
  },

  downloadDocument: async (docId: string, fallbackName = 'document'): Promise<void> => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
    let token = tokenStorage.getAccessToken();
    let res = await fetch(`${baseUrl}/student-portal/documents/${docId}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (res.status === 401) {
      const refreshed = await apiClient.refreshAccessToken();
      if (refreshed) {
        token = tokenStorage.getAccessToken();
        res = await fetch(`${baseUrl}/student-portal/documents/${docId}/download`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
      }
    }

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      throw new Error(errJson?.message || `Failed to download document (${res.status})`);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getExams: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/student-portal/exams');
    return res.data;
  },

  getFinances: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/student-portal/finances');
    return res.data;
  },

  getNotifications: async () => {
    const res: StandardApiResponse<any> = await apiClient.get('/student-portal/notifications');
    return res.data;
  },
};
