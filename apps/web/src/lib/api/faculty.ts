import { apiClient } from './client';

export interface FacultyDashboardData {
  assignedBatchesCount: number;
  selectedBatch?: { id: string; name: string; batchCode: string; status: string } | null;
  totalStudents?: number;
  todaysClasses?: any[];
  todaysAttendanceSummary?: {
    PRESENT: number;
    ABSENT: number;
    LATE: number;
  };
  pendingReviewsCount?: number;
  upcomingClasses?: any[];
  recentActivities?: any[];
  coursePlanProgress?: {
    totalDays: number;
    completedDays: number;
    progressPercentage: number;
  };
}

export const facultyApiService = {
  async getDashboard(batchId?: string): Promise<FacultyDashboardData> {
    const q = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
    const res = await apiClient.get<FacultyDashboardData>(`/faculty/dashboard${q}`);
    return res.data;
  },

  async getMyBatches(): Promise<any[]> {
    const res = await apiClient.get<any[]>('/faculty/batches');
    return res.data;
  },

  async getBatchStudents(batchId: string): Promise<any[]> {
    const res = await apiClient.get<any[]>(`/faculty/batches/${batchId}/students`);
    return res.data;
  },

  async getBatchAttendance(batchId: string, date: string): Promise<any[]> {
    const res = await apiClient.get<any[]>(
      `/faculty/attendance?batchId=${encodeURIComponent(batchId)}&date=${encodeURIComponent(date)}`,
    );
    return res.data;
  },

  async markBatchAttendance(payload: {
    batchId: string;
    date: string;
    entries: Array<{ studentId: string; status: 'PRESENT' | 'ABSENT' | 'LATE'; remarks?: string }>;
  }) {
    const res = await apiClient.post('/faculty/attendance', payload);
    return res.data;
  },

  async getLectureRecords(batchId?: string): Promise<any[]> {
    const q = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
    const res = await apiClient.get<any[]>(`/faculty/lectures${q}`);
    return res.data;
  },

  async createLectureRecord(payload: {
    batchId: string;
    date: string;
    topic: string;
    description?: string;
    moduleName?: string;
    durationMinutes?: number;
    remarks?: string;
  }) {
    const res = await apiClient.post('/faculty/lectures', payload);
    return res.data;
  },

  async getStudyMaterials(batchId?: string): Promise<any[]> {
    const q = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
    const res = await apiClient.get<any[]>(`/faculty/materials${q}`);
    return res.data;
  },

  async getAssignments(batchId?: string): Promise<any[]> {
    const q = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
    const res = await apiClient.get<any[]>(`/faculty/assignments${q}`);
    return res.data;
  },

  async createAssignment(payload: {
    batchId: string;
    title: string;
    instructions: string;
    dueDate: string;
    maxScore?: number;
  }) {
    const res = await apiClient.post('/faculty/assignments', payload);
    return res.data;
  },

  async getAssignmentSubmissions(assignmentId: string): Promise<{ assignment: any; submissions: any[] }> {
    const res = await apiClient.get<{ assignment: any; submissions: any[] }>(
      `/faculty/assignments/${assignmentId}/submissions`,
    );
    return res.data;
  },

  async reviewSubmission(submissionId: string, payload: { score?: number; feedback?: string }) {
    const res = await apiClient.patch(`/faculty/submissions/${submissionId}/review`, payload);
    return res.data;
  },

  async getStudentProgress(batchId: string): Promise<any[]> {
    const res = await apiClient.get<any[]>(
      `/faculty/progress?batchId=${encodeURIComponent(batchId)}`,
    );
    return res.data;
  },

  async getAnnouncements(batchId?: string): Promise<any[]> {
    const q = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
    const res = await apiClient.get<any[]>(`/faculty/announcements${q}`);
    return res.data;
  },

  async createAnnouncement(payload: { batchId: string; title: string; message: string }) {
    const res = await apiClient.post('/faculty/announcements', payload);
    return res.data;
  },

  async listAdminFacultyMembers(): Promise<any[]> {
    const res = await apiClient.get<any[]>('/faculty/admin/members');
    return res.data;
  },

  async listAdminBatches(): Promise<any[]> {
    const res = await apiClient.get<any[]>('/faculty/admin/batches');
    return res.data;
  },

  async assignBatchesToFaculty(employeeId: string, batchIds: string[]) {
    const res = await apiClient.post(`/faculty/admin/members/${employeeId}/batches`, { batchIds });
    return res.data;
  },

  async unassignBatchFromFaculty(employeeId: string, batchId: string) {
    const res = await apiClient.delete(`/faculty/admin/members/${employeeId}/batches/${batchId}`);
    return res.data;
  },

  async getCoursePlan(batchId: string): Promise<{
    batchId: string;
    totalDays: number;
    completedDays: number;
    progressPercentage: number;
    days: any[];
  }> {
    const res = await apiClient.get<any>(`/faculty/course-plan?batchId=${encodeURIComponent(batchId)}`);
    return res.data;
  },

  async markCoursePlanDayCompleted(dayId: string) {
    const res = await apiClient.patch(`/faculty/course-plan/${dayId}/complete`, {});
    return res.data;
  },

  async getCoursePlanSlides(dayId: string): Promise<{
    dayId: string;
    dayNumber: number;
    topic: string;
    fileName?: string;
    hasPresentation: boolean;
    slides: Array<{ slideNumber: number; title: string; bullets: string[] }>;
  }> {
    const res = await apiClient.get<any>(`/faculty/course-plan/${dayId}/ppt/slides`);
    return res.data;
  },

  async getCoursePlanAttachmentSlides(attachmentId: string): Promise<{
    dayId: string;
    dayNumber: number;
    topic: string;
    fileName?: string;
    hasPresentation: boolean;
    slides: Array<{ slideNumber: number; title: string; bullets: string[] }>;
  }> {
    const res = await apiClient.get<any>(`/faculty/course-plan/ppts/${attachmentId}/slides`);
    return res.data;
  },

  async deleteCoursePlanPptAttachment(attachmentId: string) {
    const res = await apiClient.delete(`/faculty/course-plan/ppts/${attachmentId}`);
    return res.data;
  },

  async addCoursePlanDay(
    batchId: string,
    payload: { topic: string; moduleName?: string; description?: string },
  ) {
    const res = await apiClient.post(`/faculty/course-plan/batches/${batchId}/days`, payload);
    return res.data;
  },

  async updateCoursePlanDay(
    dayId: string,
    payload: { topic?: string; moduleName?: string; description?: string },
  ) {
    const res = await apiClient.patch(`/faculty/course-plan/days/${dayId}`, payload);
    return res.data;
  },

  async deleteCoursePlanDay(dayId: string) {
    const res = await apiClient.delete(`/faculty/course-plan/days/${dayId}`);
    return res.data;
  },
};
