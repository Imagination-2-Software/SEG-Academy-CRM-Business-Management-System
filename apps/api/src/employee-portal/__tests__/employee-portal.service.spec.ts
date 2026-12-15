import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { EmployeePortalService } from '../employee-portal.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('Phase 3 - EmployeePortalService Unit & Security Isolation Suite', () => {
  const mockEmployees: Record<string, any> = {
    'emp-faculty': {
      id: 'emp-faculty',
      userId: 'usr-faculty-1',
      employeeCode: 'FAC-001',
      jobTitle: 'Lead Full Stack Instructor',
      departmentId: 'dept-eng',
      teamId: 'team-web',
      managerId: 'emp-lead',
      employmentType: 'FACULTY_TRAINER',
      joinDate: new Date('2025-01-01'),
      status: 'ACTIVE',
      user: {
        id: 'usr-faculty-1',
        fullName: 'Prof. Vikram Rao',
        email: 'vikram.rao@segacademy.com',
        phoneNumber: '+91 98765 00001',
        avatarUrl: null,
        role: { code: 'TRAINER_FACULTY', name: 'Trainer / Faculty' },
      },
      department: { id: 'dept-eng', code: 'ENG', name: 'Engineering & Technology' },
      team: { id: 'team-web', code: 'WEB', name: 'Web Development' },
      manager: { id: 'emp-lead', jobTitle: 'Department Head', user: { fullName: 'Dr. Ramesh Kumar' } },
      internProfile: null,
    },
    'emp-intern': {
      id: 'emp-intern',
      userId: 'usr-intern-1',
      employeeCode: 'INT-001',
      jobTitle: 'Junior Developer Intern',
      departmentId: 'dept-eng',
      teamId: 'team-web',
      managerId: 'emp-faculty',
      employmentType: 'INTERN',
      joinDate: new Date('2026-01-01'),
      status: 'ACTIVE',
      user: {
        id: 'usr-intern-1',
        fullName: 'Sneha Reddy',
        email: 'sneha.reddy@segacademy.com',
        phoneNumber: '+91 98765 00002',
        avatarUrl: null,
        role: { code: 'EMPLOYEE_INTERN', name: 'Employee / Intern' },
      },
      department: { id: 'dept-eng', code: 'ENG', name: 'Engineering & Technology' },
      team: { id: 'team-web', code: 'WEB', name: 'Web Development' },
      manager: { id: 'emp-faculty', jobTitle: 'Lead Full Stack Instructor', user: { fullName: 'Prof. Vikram Rao' } },
      internProfile: {
        collegeName: 'NIT Trichy',
        academicDegree: 'B.Tech Computer Science',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-06-30'),
        status: 'ACTIVE',
        mentor: { user: { fullName: 'Prof. Vikram Rao' } },
      },
    },
    'emp-staff': {
      id: 'emp-staff',
      userId: 'usr-staff-1',
      employeeCode: 'EMP-001',
      jobTitle: 'Operations Coordinator',
      departmentId: 'dept-ops',
      teamId: null,
      managerId: null,
      employmentType: 'FULL_TIME',
      joinDate: new Date('2024-06-01'),
      status: 'ACTIVE',
      user: {
        id: 'usr-staff-1',
        fullName: 'Ananya Deshmukh',
        email: 'ananya@segacademy.com',
        phoneNumber: '+91 98765 00003',
        avatarUrl: null,
        role: { code: 'EMPLOYEE', name: 'Employee' },
      },
      department: { id: 'dept-ops', code: 'OPS', name: 'Operations' },
      team: null,
      manager: null,
      internProfile: null,
    },
  };

  const mockTasks: any[] = [
    {
      id: 'tsk-1',
      title: 'Prepare TypeScript Lecture 4',
      description: 'Prepare lecture deck and code samples',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignedToId: 'emp-faculty',
      departmentId: 'dept-eng',
      teamId: 'team-web',
      createdById: 'emp-faculty',
      dueDate: new Date('2026-12-01'),
      completedAt: null,
      createdAt: new Date('2026-11-20'),
      department: { name: 'Engineering & Technology' },
      team: { name: 'Web Development' },
      createdBy: { user: { fullName: 'Prof. Vikram Rao' } },
    },
    {
      id: 'tsk-2',
      title: 'Fix React Student Dashboard Bug',
      description: 'Resolve CSS layout issue',
      priority: 'MEDIUM',
      status: 'TODO',
      assignedToId: 'emp-intern',
      departmentId: 'dept-eng',
      teamId: 'team-web',
      createdById: 'emp-faculty',
      dueDate: new Date('2026-12-05'),
      completedAt: null,
      createdAt: new Date('2026-11-25'),
      department: { name: 'Engineering & Technology' },
      team: { name: 'Web Development' },
      createdBy: { user: { fullName: 'Prof. Vikram Rao' } },
    },
  ];

  const mockBatches: any[] = [
    {
      id: 'btc-1',
      name: 'Batch FS-2026-A',
      batchCode: 'FS-2026-A',
      status: 'ONGOING',
      instructorId: 'emp-faculty',
      startDate: new Date('2026-01-10'),
      endDate: new Date('2026-06-10'),
      course: { id: 'crs-1', code: 'CS-FSWD-101', title: 'Full Stack Web Development' },
      enrolments: [
        {
          id: 'enr-1',
          enrolmentNumber: 'ENR-2026-001',
          status: 'ENROLLED',
          batch: { name: 'Batch FS-2026-A', batchCode: 'FS-2026-A' },
          student: {
            id: 'stu-1',
            studentCode: 'STU-001',
            fullName: 'Aarav Sharma',
            email: 'aarav@segacademy.com',
            phoneNumber: '+91 98765 43210',
          },
        },
      ],
    },
  ];

  const mockNotifications: any[] = [
    {
      id: 'notif-1',
      userId: 'usr-faculty-1',
      title: 'Curriculum Review Scheduled',
      body: 'Academic committee meeting at 4 PM Friday.',
      isRead: false,
      createdAt: new Date('2026-11-29T10:00:00Z'),
    },
  ];

  const mockPrisma: any = {
    profileEmployee: {
      findUnique: async ({ where }: any) => {
        if (where.id) return mockEmployees[where.id] || null;
        if (where.userId) {
          return Object.values(mockEmployees).find((e) => e.userId === where.userId) || null;
        }
        return null;
      },
      findFirst: async ({ where }: any) => {
        if (where.userId) {
          return Object.values(mockEmployees).find((e) => e.userId === where.userId) || null;
        }
        return null;
      },
    },
    task: {
      count: async ({ where }: any) => {
        return mockTasks.filter((t) => {
          if (t.assignedToId !== where.assignedToId) return false;
          if (where.status && t.status !== where.status) return false;
          return true;
        }).length;
      },
      findMany: async ({ where }: any) => {
        return mockTasks.filter((t) => t.assignedToId === where.assignedToId);
      },
      findUnique: async ({ where }: any) => {
        return mockTasks.find((t) => t.id === where.id) || null;
      },
      update: async ({ where, data }: any) => {
        const item = mockTasks.find((t) => t.id === where.id);
        if (!item) return null;
        Object.assign(item, data);
        return item;
      },
    },
    batch: {
      count: async ({ where }: any) => {
        return mockBatches.filter((b) => b.instructorId === where.instructorId).length;
      },
      findMany: async ({ where }: any) => {
        return mockBatches.filter((b) => b.instructorId === where.instructorId);
      },
    },
    enrolment: {
      count: async ({ where }: any) => {
        const batchIds = where.batchId?.in || [];
        return mockBatches
          .filter((b) => batchIds.includes(b.id))
          .flatMap((b) => b.enrolments)
          .filter((e) => e.status === where.status).length;
      },
      findMany: async ({ where }: any) => {
        const batchIds = where.batchId?.in || [];
        return mockBatches
          .filter((b) => batchIds.includes(b.id))
          .flatMap((b) => b.enrolments);
      },
    },
    notification: {
      findMany: async ({ where }: any) => {
        return mockNotifications.filter((n) => n.userId === where.userId);
      },
    },
  };

  const service = new EmployeePortalService(mockPrisma);

  // 1. Identity Resolution & Access Guards
  it('should successfully resolve employee profile from actor.employeeId', async () => {
    const profile = await service.getProfile({ userId: 'usr-faculty-1', employeeId: 'emp-faculty' });
    assert.equal(profile.employeeCode, 'FAC-001');
    assert.equal(profile.user.fullName, 'Prof. Vikram Rao');
    assert.equal(profile.employmentType, 'FACULTY_TRAINER');
  });

  it('should resolve employee profile by fallback userId when employeeId is omitted in JWT actor', async () => {
    const profile = await service.getProfile({ userId: 'usr-intern-1' });
    assert.equal(profile.employeeCode, 'INT-001');
    assert.equal(profile.employmentType, 'INTERN');
    assert.equal(profile.internDetails?.collegeName, 'NIT Trichy');
  });

  it('should reject requests with ForbiddenException if actor is not associated with an employee profile', async () => {
    await assert.rejects(
      async () => {
        await service.getProfile({ userId: 'usr-unknown-outsider' });
      },
      (err: any) => {
        assert.ok(err instanceof ForbiddenException);
        assert.match(err.message, /No staff employee record is linked to this account/);
        return true;
      },
    );
  });

  // 2. Dashboard Metrics
  it('should compute employee dashboard metrics accurately for faculty', async () => {
    const dashboard = await service.getDashboard({ userId: 'usr-faculty-1', employeeId: 'emp-faculty' });
    assert.equal(dashboard.employee.employeeCode, 'FAC-001');
    assert.equal(dashboard.employee.employmentType, 'FACULTY_TRAINER');
    assert.equal(dashboard.tasksSummary.totalAssigned, 1);
    assert.equal(dashboard.academicSummary.instructedBatchesCount, 1);
    assert.equal(dashboard.modulesStatus.attendance, 'SCHEMA_PENDING');
  });

  it('should compute employee dashboard metrics accurately for interns', async () => {
    const dashboard = await service.getDashboard({ userId: 'usr-intern-1', employeeId: 'emp-intern' });
    assert.equal(dashboard.employee.employmentType, 'INTERN');
    assert.equal(dashboard.internDetails?.collegeName, 'NIT Trichy');
  });

  // 3. Task Management & Isolation
  it('should only return tasks assigned to the authenticated employee (strict task isolation)', async () => {
    // Faculty has task tsk-1
    const facultyTasks = await service.getTasks({ userId: 'usr-faculty-1', employeeId: 'emp-faculty' });
    assert.equal(facultyTasks.length, 1);
    assert.equal(facultyTasks[0].id, 'tsk-1');
    assert.equal(facultyTasks[0].title, 'Prepare TypeScript Lecture 4');

    // Intern has task tsk-2
    const internTasks = await service.getTasks({ userId: 'usr-intern-1', employeeId: 'emp-intern' });
    assert.equal(internTasks.length, 1);
    assert.equal(internTasks[0].id, 'tsk-2');
    assert.equal(internTasks[0].title, 'Fix React Student Dashboard Bug');
  });

  it('should allow an employee to update status of their own assigned task', async () => {
    const updated = await service.updateTaskStatus(
      'tsk-2',
      { status: 'DONE' },
      { userId: 'usr-intern-1', employeeId: 'emp-intern' },
    );
    assert.equal(updated.status, 'DONE');
    assert.ok(updated.completedAt instanceof Date);
  });

  it('should forbid an employee from updating another employee’s assigned task', async () => {
    // Faculty tries to update intern's task (tsk-2)
    await assert.rejects(
      async () => {
        await service.updateTaskStatus(
          'tsk-2',
          { status: 'IN_PROGRESS' },
          { userId: 'usr-faculty-1', employeeId: 'emp-faculty' },
        );
      },
      (err: any) => {
        assert.ok(err instanceof ForbiddenException);
        assert.match(err.message, /You can only update tasks explicitly assigned to you/);
        return true;
      },
    );
  });

  it('should throw NotFoundException if updating non-existent task', async () => {
    await assert.rejects(
      async () => {
        await service.updateTaskStatus(
          'tsk-non-existent',
          { status: 'DONE' },
          { userId: 'usr-intern-1', employeeId: 'emp-intern' },
        );
      },
      (err: any) => {
        assert.ok(err instanceof NotFoundException);
        return true;
      },
    );
  });

  // 4. Academic Isolation & Role Restrictions
  it('should allow faculty trainers to access their assigned batches', async () => {
    const batches = await service.getBatches({ userId: 'usr-faculty-1', employeeId: 'emp-faculty' });
    assert.equal(batches.length, 1);
    assert.equal(batches[0].batchCode, 'FS-2026-A');
    assert.equal(batches[0].enrolledCount, 1);
  });

  it('should allow faculty trainers to view student roster for their instructed cohorts', async () => {
    const students = await service.getAssignedStudents({ userId: 'usr-faculty-1', employeeId: 'emp-faculty' });
    assert.equal(students.length, 1);
    assert.equal(students[0].student.fullName, 'Aarav Sharma');
    assert.equal(students[0].batchName, 'Batch FS-2026-A');
  });

  // 5. Schema Pending Notice Safety
  it('should return clean SCHEMA_PENDING status for unmigrated attendance records', async () => {
    const attendance = await service.getAttendance({ userId: 'usr-staff-1', employeeId: 'emp-staff' });
    assert.equal(attendance.status, 'SCHEMA_PENDING');
    assert.deepEqual(attendance.records, []);
  });

  it('should return clean SCHEMA_PENDING status for unmigrated payroll records', async () => {
    const payroll = await service.getPayroll({ userId: 'usr-staff-1', employeeId: 'emp-staff' });
    assert.equal(payroll.status, 'SCHEMA_PENDING');
    assert.deepEqual(payroll.payslips, []);
  });

  // 6. Leave Applications
  it('should accept valid leave applications gracefully without crashing', async () => {
    const result = await service.applyLeave(
      {
        leaveType: 'CASUAL',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        reason: 'Family function in home town',
      },
      { userId: 'usr-faculty-1', employeeId: 'emp-faculty' },
    );
    assert.equal(result.status, 'SUBMITTED_SIMULATED');
    assert.equal(result.request.leaveType, 'CASUAL');
  });

  // 7. Documents and Notifications
  it('should return employee documents and agreements', async () => {
    const docs = await service.getDocuments({ userId: 'usr-faculty-1', employeeId: 'emp-faculty' });
    assert.equal(docs.status, 'ACTIVE');
    assert.equal(docs.documents.length, 1);
    assert.equal(docs.documents[0].category, 'EMPLOYMENT');
  });

  it('should retrieve notifications for the authenticated user', async () => {
    const notifications = await service.getNotifications({ userId: 'usr-faculty-1' });
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].title, 'Curriculum Review Scheduled');
  });
});
