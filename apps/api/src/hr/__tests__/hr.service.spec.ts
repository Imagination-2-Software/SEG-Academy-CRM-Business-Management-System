import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { HrService } from '../hr.service';

describe('Phase 4 - HrService Unit & Operational Isolation Suite', () => {
  const mockDepartments = [
    { id: 'dept-1', name: 'Engineering & Technology', code: 'ENG', _count: { employees: 12 } },
    { id: 'dept-2', name: 'Operations & Academics', code: 'OPS', _count: { employees: 6 } },
    { id: 'dept-3', name: 'Admissions & Counseling', code: 'ADM', _count: { employees: 4 } },
  ];

  const mockEmployees = [
    {
      id: 'emp-1',
      employeeCode: 'EMP-001',
      jobTitle: 'Senior Full Stack Instructor',
      employmentType: 'FULL_TIME',
      joinDate: new Date('2025-01-15'),
      user: { fullName: 'Aarav Sharma', email: 'aarav@segacademy.com', status: 'ACTIVE' },
      department: { name: 'Engineering & Technology' },
      team: { name: 'Web Engineering' },
      manager: null,
      internProfile: null,
    },
    {
      id: 'emp-2',
      employeeCode: 'INT-001',
      jobTitle: 'Junior Developer Intern',
      employmentType: 'INTERN',
      joinDate: new Date('2026-02-01'),
      user: { fullName: 'Sneha Reddy', email: 'sneha@segacademy.com', status: 'ACTIVE' },
      department: { name: 'Engineering & Technology' },
      team: { name: 'Web Engineering' },
      manager: { user: { fullName: 'Aarav Sharma' } },
      internProfile: {
        collegeName: 'NIT Trichy',
        academicDegree: 'B.Tech CS',
        mentor: { user: { fullName: 'Aarav Sharma' } },
      },
    },
  ];

  const mockNotifications = [
    {
      id: 'notif-1',
      userId: 'usr-hr-1',
      title: 'Monthly Staff Compliance Complete',
      body: 'All staff files verified for audit.',
      createdAt: new Date('2026-11-28'),
      isRead: false,
    },
  ];

  const mockPrisma: any = {
    profileEmployee: {
      count: async ({ where }: any = {}) => {
        if (!where) return mockEmployees.length;
        if (where.user?.status === 'ACTIVE') return mockEmployees.filter((e) => e.user.status === 'ACTIVE').length;
        if (where.employmentType) return mockEmployees.filter((e) => e.employmentType === where.employmentType).length;
        if (where.assignedTasks?.some) return 2;
        return 0;
      },
      findMany: async () => mockEmployees,
    },
    department: {
      findMany: async () => mockDepartments,
    },
    task: {
      count: async ({ where }: any = {}) => {
        if (where?.status === 'DONE') return 15;
        return 20;
      },
    },
    notification: {
      findMany: async ({ where }: any) => {
        return mockNotifications.filter((n) => n.userId === where.userId);
      },
    },
  };

  const service = new HrService(mockPrisma);

  it('should compute real headcount metrics across employment classifications', async () => {
    const metrics = await service.getDashboardMetrics();

    assert.equal(metrics.headcount.total, 2);
    assert.equal(metrics.headcount.active, 2);
    assert.equal(metrics.headcount.fullTime, 1);
    assert.equal(metrics.headcount.intern, 1);
    assert.equal(metrics.headcount.partTime, 0);
  });

  it('should return department staffing breakdown', async () => {
    const metrics = await service.getDashboardMetrics();

    assert.equal(metrics.departments.length, 3);
    assert.equal(metrics.departments[0].name, 'Engineering & Technology');
    assert.equal(metrics.departments[0].employeeCount, 12);
  });

  it('should return recent staff onboarding records', async () => {
    const metrics = await service.getDashboardMetrics();

    assert.equal(metrics.recentJoiners.length, 2);
    assert.equal(metrics.recentJoiners[0].employeeCode, 'EMP-001');
    assert.equal(metrics.recentJoiners[0].fullName, 'Aarav Sharma');
    assert.equal(metrics.recentJoiners[0].department, 'Engineering & Technology');
  });

  it('should report correct unmigrated infrastructure status without fabricating data', async () => {
    const metrics = await service.getDashboardMetrics();

    assert.equal(metrics.modulesStatus.employeeDirectory, 'ACTIVE');
    assert.equal(metrics.modulesStatus.onboardingKyc, 'ACTIVE');
    assert.equal(metrics.modulesStatus.attendanceTracking, 'SCHEMA_PENDING');
    assert.equal(metrics.modulesStatus.leaveWorkflow, 'SCHEMA_PENDING');
    assert.equal(metrics.modulesStatus.payrollLedger, 'SCHEMA_PENDING');
  });

  it('should retrieve onboarding roster with real database details', async () => {
    const onboarding = await service.getOnboardingSummary();

    assert.equal(onboarding.summary.totalOnboarded, 2);
    assert.equal(onboarding.summary.activeCount, 2);
    assert.equal(onboarding.summary.internCount, 1);
    assert.equal(onboarding.employees.length, 2);
    assert.equal(onboarding.employees[1].internship?.collegeName, 'NIT Trichy');
  });

  it('should return SCHEMA_PENDING status for attendance without fabricating records', async () => {
    const attendance = await service.getAttendanceOverview();

    assert.equal(attendance.status, 'SCHEMA_PENDING');
    assert.deepEqual(attendance.records, []);
  });

  it('should return SCHEMA_PENDING status for leaves with standard policies', async () => {
    const leaves = await service.getLeavesOverview();

    assert.equal(leaves.status, 'SCHEMA_PENDING');
    assert.deepEqual(leaves.requests, []);
    assert.equal(leaves.standardPolicies.casualQuotaDays, 12);
  });

  it('should return SCHEMA_PENDING status for payroll without fake monetary metrics', async () => {
    const payroll = await service.getPayrollOverview();

    assert.equal(payroll.status, 'SCHEMA_PENDING');
    assert.deepEqual(payroll.payslips, []);
    assert.equal(payroll.summary.totalDisbursed, 0);
  });

  it('should aggregate real completed tasks for performance while reporting SCHEMA_PENDING for formal appraisals', async () => {
    const performance = await service.getPerformanceOverview();

    assert.equal(performance.status, 'SCHEMA_PENDING');
    assert.equal(performance.taskDeliverablesSummary.totalCompletedTasks, 15);
    assert.equal(performance.taskDeliverablesSummary.totalStaffWithTasks, 2);
    assert.deepEqual(performance.reviews, []);
  });

  it('should compute real reports and workforce percentage distribution from database', async () => {
    const reports = await service.getReportsData();

    assert.equal(reports.headcount.total, 2);
    assert.equal(reports.employmentTypeBreakdown[0].type, 'Full-Time');
    assert.equal(reports.employmentTypeBreakdown[0].count, 1);
    assert.equal(reports.employmentTypeBreakdown[0].percentage, 50);
    assert.equal(reports.employmentTypeBreakdown[1].type, 'Intern');
    assert.equal(reports.employmentTypeBreakdown[1].percentage, 50);
  });

  it('should return notifications filtered by authenticated HR user', async () => {
    const notifications = await service.getNotifications({ userId: 'usr-hr-1' });

    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].title, 'Monthly Staff Compliance Complete');
  });
});
