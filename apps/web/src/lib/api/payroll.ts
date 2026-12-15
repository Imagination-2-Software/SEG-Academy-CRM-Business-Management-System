import { apiClient } from './client';

export type PayrollStatus = 'DRAFT' | 'APPROVED' | 'DISBURSED' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'CHEQUE';

export interface SalaryStructure {
  id: string;
  employeeId: string;
  baseSalary: number | string;
  hra: number | string;
  travelAllowance: number | string;
  specialAllowance: number | string;
  grossSalary: number | string;
  epfDeduction: number | string;
  professionalTax: number | string;
  tdsDeduction: number | string;
  netSalary: number | string;
  currency: string;
  effectiveFrom: string;
  isActive: boolean;
  employee?: {
    id: string;
    employeeCode: string;
    jobTitle: string;
    user?: {
      fullName: string;
      email: string;
    };
  };
}

export interface PayrollDisbursement {
  id: string;
  disbursementNumber: string;
  employeeId: string;
  month: number;
  year: number;
  grossAmount: number | string;
  totalDeductions: number | string;
  netAmount: number | string;
  paymentDate?: string | null;
  paymentMethod: PaymentMethod;
  transactionRef?: string | null;
  status: PayrollStatus;
  disbursedById?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    employeeCode: string;
    jobTitle: string;
    user?: {
      fullName: string;
      email: string;
    };
  };
  disbursedBy?: {
    id: string;
    employeeCode: string;
    user?: {
      fullName: string;
    };
  } | null;
}

export interface CreateSalaryStructurePayload {
  employeeId: string;
  baseSalary: number;
  hra?: number;
  travelAllowance?: number;
  specialAllowance?: number;
  epfDeduction?: number;
  professionalTax?: number;
  tdsDeduction?: number;
  effectiveFrom: string;
  deactivatePrevious?: boolean;
}

export interface UpdateSalaryStructurePayload {
  baseSalary?: number;
  hra?: number;
  travelAllowance?: number;
  specialAllowance?: number;
  epfDeduction?: number;
  professionalTax?: number;
  tdsDeduction?: number;
  effectiveFrom?: string;
  isActive?: boolean;
}

export const payrollApi = {
  // HR: Salary Structures
  async listSalaryStructures(params?: { employeeId?: string; isActive?: boolean }) {
    const q = new URLSearchParams();
    if (params?.employeeId) q.set('employeeId', params.employeeId);
    if (params?.isActive !== undefined) q.set('isActive', String(params.isActive));
    const qs = q.toString() ? `?${q.toString()}` : '';
    const res = await apiClient.get<SalaryStructure[]>(`/payroll/salary-structures${qs}`);
    return res.data;
  },

  async createSalaryStructure(payload: CreateSalaryStructurePayload) {
    const res = await apiClient.post<SalaryStructure>('/payroll/salary-structures', payload);
    return res.data;
  },

  async updateSalaryStructure(id: string, payload: UpdateSalaryStructurePayload) {
    const res = await apiClient.patch<SalaryStructure>(`/payroll/salary-structures/${id}`, payload);
    return res.data;
  },

  async deactivateSalaryStructure(id: string) {
    const res = await apiClient.patch<SalaryStructure>(`/payroll/salary-structures/${id}/deactivate`, {});
    return res.data;
  },

  // HR: Monthly Payroll Generation
  async generateMonthlyPayroll(payload: { month: number; year: number; employeeId?: string }) {
    const res = await apiClient.post<{ month: number; year: number; generatedCount: number; records: PayrollDisbursement[] }>(
      '/payroll/generate',
      payload,
    );
    return res.data;
  },

  // Finance: Disbursements
  async listDisbursements(params?: { month?: number; year?: number; status?: PayrollStatus; employeeId?: string }) {
    const q = new URLSearchParams();
    if (params?.month) q.set('month', String(params.month));
    if (params?.year) q.set('year', String(params.year));
    if (params?.status) q.set('status', params.status);
    if (params?.employeeId) q.set('employeeId', params.employeeId);
    const qs = q.toString() ? `?${q.toString()}` : '';
    const res = await apiClient.get<PayrollDisbursement[]>(`/payroll/disbursements${qs}`);
    return res.data;
  },

  async getDisbursementById(id: string) {
    const res = await apiClient.get<PayrollDisbursement>(`/payroll/disbursements/${id}`);
    return res.data;
  },

  async approveDisbursement(id: string) {
    const res = await apiClient.patch<PayrollDisbursement>(`/payroll/disbursements/${id}/approve`, {});
    return res.data;
  },

  async disbursePayroll(
    id: string,
    payload: { paymentDate: string; paymentMethod: PaymentMethod; transactionRef: string },
  ) {
    const res = await apiClient.patch<PayrollDisbursement>(`/payroll/disbursements/${id}/disburse`, payload);
    return res.data;
  },

  // Employee: Own Payroll
  async getMyPayroll() {
    const res = await apiClient.get<PayrollDisbursement[]>('/payroll/my');
    return res.data;
  },
};
