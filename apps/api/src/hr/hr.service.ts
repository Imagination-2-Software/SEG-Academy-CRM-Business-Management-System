import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  HrDashboardMetrics,
  HrOnboardingResponse,
  HrAttendanceResponse,
  HrLeavesResponse,
  HrPayrollResponse,
  HrPerformanceResponse,
  HrReportsResponse,
  HrNotificationItem,
} from './dto/hr.dto';

@Injectable()
export class HrService {
  private readonly logger = new Logger(HrService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 1. HR Dashboard Overview Metrics
   */
  async getDashboardMetrics(): Promise<HrDashboardMetrics> {
    const [
      totalEmployees,
      activeEmployees,
      fullTimeEmployees,
      partTimeEmployees,
      contractEmployees,
      internEmployees,
      departments,
      recentJoinersRaw,
    ] = await Promise.all([
      this.prisma.profileEmployee.count(),
      this.prisma.profileEmployee.count({
        where: { user: { status: 'ACTIVE' } },
      }),
      this.prisma.profileEmployee.count({
        where: { employmentType: 'FULL_TIME' },
      }),
      this.prisma.profileEmployee.count({
        where: { employmentType: 'PART_TIME' },
      }),
      this.prisma.profileEmployee.count({
        where: { employmentType: 'CONTRACT' },
      }),
      this.prisma.profileEmployee.count({
        where: { employmentType: 'INTERN' },
      }),
      this.prisma.department.findMany({
        select: {
          id: true,
          name: true,
          code: true,
          _count: {
            select: { employees: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.profileEmployee.findMany({
        orderBy: { joinDate: 'desc' },
        take: 6,
        include: {
          user: {
            select: {
              fullName: true,
              email: true,
            },
          },
          department: {
            select: {
              name: true,
            },
          },
        },
      }),
    ]);

    const recentJoiners = recentJoinersRaw.map((emp: any) => ({
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.user.fullName,
      email: emp.user.email,
      jobTitle: emp.jobTitle,
      department: emp.department?.name || null,
      joinDate: emp.joinDate.toISOString(),
      employmentType: emp.employmentType,
    }));

    const departmentStats = departments.map((d: any) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      employeeCount: d._count.employees,
    }));

    return {
      headcount: {
        total: totalEmployees,
        active: activeEmployees,
        fullTime: fullTimeEmployees,
        partTime: partTimeEmployees,
        contract: contractEmployees,
        intern: internEmployees,
      },
      departments: departmentStats,
      recentJoiners,
      pendingActions: {
        pendingDocumentVerifications: 0,
        pendingLeaveRequests: 0,
        attendanceDiscrepancies: 0,
      },
      modulesStatus: {
        employeeDirectory: 'ACTIVE',
        onboardingKyc: 'ACTIVE',
        attendanceTracking: 'SCHEMA_PENDING',
        leaveWorkflow: 'SCHEMA_PENDING',
        payrollLedger: 'SCHEMA_PENDING',
      },
    };
  }

  /**
   * 2. Employee Onboarding & Staff Status
   */
  async getOnboardingSummary(): Promise<HrOnboardingResponse> {
    const employees = await this.prisma.profileEmployee.findMany({
      orderBy: { joinDate: 'desc' },
      include: {
        user: {
          select: {
            fullName: true,
            email: true,
            status: true,
          },
        },
        approvedBy: {
          select: {
            fullName: true,
          },
        },
        department: {
          select: { name: true },
        },
        team: {
          select: { name: true },
        },
        manager: {
          select: {
            user: { select: { fullName: true } },
          },
        },
        internProfile: {
          include: {
            mentor: {
              select: {
                user: { select: { fullName: true } },
              },
            },
          },
        },
      },
    });

    const activeCount = employees.filter((e) => e.user.status === 'ACTIVE').length;
    const internCount = employees.filter((e) => e.employmentType === 'INTERN').length;
    const pendingSetup = employees.filter((e) => e.user.status !== 'ACTIVE').length;
    const invitedCount = employees.filter((e) => e.user.status === 'INVITED').length;
    const pendingApprovalCount = employees.filter(
      (e) =>
        (e.approvalStatus === 'PENDING_APPROVAL' || e.user.status === 'PENDING_APPROVAL') &&
        e.user.status !== 'INVITED',
    ).length;
    const rejectedCount = employees.filter(
      (e) => e.approvalStatus === 'REJECTED' || e.user.status === 'REJECTED',
    ).length;

    const formattedEmployees = employees.map((e: any) => {
      const derivedApprovalStatus =
        e.approvalStatus ??
        (e.user.status === 'ACTIVE'
          ? 'APPROVED'
          : e.user.status === 'REJECTED'
          ? 'REJECTED'
          : 'PENDING_APPROVAL');

      return {
        id: e.id,
        userId: e.userId,
        employeeCode: e.employeeCode,
        fullName: e.user.fullName,
        email: e.user.email,
        jobTitle: e.jobTitle,
        department: e.department?.name || null,
        team: e.team?.name || null,
        manager: e.manager?.user?.fullName || null,
        joinDate: e.joinDate.toISOString(),
        employmentType: e.employmentType,
        accountStatus: e.user.status,
        approvalStatus: derivedApprovalStatus,
        approvedBy: e.approvedBy?.fullName || null,
        approvedAt: e.approvedAt ? new Date(e.approvedAt).toISOString() : null,
        rejectionReason: e.rejectionReason || null,
        invitedAt: e.invitedAt ? new Date(e.invitedAt).toISOString() : null,
        activatedAt: e.activatedAt ? new Date(e.activatedAt).toISOString() : null,
        internship: e.internProfile
          ? {
              collegeName: e.internProfile.collegeName,
              academicDegree: e.internProfile.academicDegree,
              mentor: e.internProfile.mentor?.user?.fullName || null,
            }
          : null,
      };
    });

    return {
      summary: {
        totalOnboarded: employees.length,
        activeCount,
        internCount,
        pendingSetup,
        invitedCount,
        pendingApprovalCount,
        rejectedCount,
      },
      employees: formattedEmployees,
    };
  }

  /**
   * 3. Staff Attendance Management
   */
  async getAttendanceOverview(): Promise<HrAttendanceResponse> {
    return {
      status: 'SCHEMA_PENDING',
      message: 'Staff biometric timesheets, daily roster clock-in/out records, and late marks are pending database schema migration.',
      records: [],
    };
  }

  /**
   * 4. Leave Management & Approval Workflows
   */
  async getLeavesOverview(): Promise<HrLeavesResponse> {
    return {
      status: 'SCHEMA_PENDING',
      message: 'Staff leave applications, balance ledgers, and manager approval workflows are pending database schema migration.',
      requests: [],
      standardPolicies: {
        casualQuotaDays: 12,
        sickQuotaDays: 8,
        academicQuotaDays: 5,
      },
    };
  }

  /**
   * 5. Payroll Management
   */
  async getPayrollOverview(): Promise<HrPayrollResponse> {
    return {
      status: 'SCHEMA_PENDING',
      message: 'Staff salary structures, allowances, EPF deductions, and digital payslips are pending database schema migration.',
      payslips: [],
      summary: {
        totalDisbursed: 0,
        pendingRuns: 0,
      },
    };
  }

  /**
   * 6. Employee Performance Management
   */
  async getPerformanceOverview(): Promise<HrPerformanceResponse> {
    const [totalCompletedTasks, staffWithTasks] = await Promise.all([
      this.prisma.task.count({ where: { status: 'DONE' } }),
      this.prisma.profileEmployee.count({
        where: { assignedTasks: { some: {} } },
      }),
    ]);

    return {
      status: 'SCHEMA_PENDING',
      message: 'Formal annual performance appraisal cycles and 360-degree KPI rubrics are pending database schema migration.',
      taskDeliverablesSummary: {
        totalCompletedTasks,
        totalStaffWithTasks: staffWithTasks,
      },
      reviews: [],
    };
  }

  /**
   * 7. HR Reports & Analytics
   */
  async getReportsData(): Promise<HrReportsResponse> {
    const [
      totalEmployees,
      activeEmployees,
      fullTimeEmployees,
      partTimeEmployees,
      contractEmployees,
      internEmployees,
      departments,
    ] = await Promise.all([
      this.prisma.profileEmployee.count(),
      this.prisma.profileEmployee.count({ where: { user: { status: 'ACTIVE' } } }),
      this.prisma.profileEmployee.count({ where: { employmentType: 'FULL_TIME' } }),
      this.prisma.profileEmployee.count({ where: { employmentType: 'PART_TIME' } }),
      this.prisma.profileEmployee.count({ where: { employmentType: 'CONTRACT' } }),
      this.prisma.profileEmployee.count({ where: { employmentType: 'INTERN' } }),
      this.prisma.department.findMany({
        select: {
          id: true,
          name: true,
          code: true,
          _count: { select: { employees: true } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const headcount = {
      total: totalEmployees,
      active: activeEmployees,
      fullTime: fullTimeEmployees,
      partTime: partTimeEmployees,
      contract: contractEmployees,
      intern: internEmployees,
    };

    const departmentBreakdown = departments.map((d) => ({
      departmentId: d.id,
      departmentName: d.name,
      departmentCode: d.code,
      headcount: d._count.employees,
    }));

    const safeTotal = totalEmployees > 0 ? totalEmployees : 1;
    const employmentTypeBreakdown = [
      {
        type: 'Full-Time',
        count: fullTimeEmployees,
        percentage: Math.round((fullTimeEmployees / safeTotal) * 100),
      },
      {
        type: 'Intern',
        count: internEmployees,
        percentage: Math.round((internEmployees / safeTotal) * 100),
      },
      {
        type: 'Contract',
        count: contractEmployees,
        percentage: Math.round((contractEmployees / safeTotal) * 100),
      },
      {
        type: 'Part-Time',
        count: partTimeEmployees,
        percentage: Math.round((partTimeEmployees / safeTotal) * 100),
      },
    ];

    return {
      headcount,
      departmentBreakdown,
      employmentTypeBreakdown,
    };
  }

  /**
   * 8. HR Notifications
   */
  async getNotifications(actor: { userId: string }): Promise<HrNotificationItem[]> {
    const notifications = await this.prisma.notification.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return notifications.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      createdAt: n.createdAt.toISOString(),
      isRead: n.isRead,
    }));
  }
}
