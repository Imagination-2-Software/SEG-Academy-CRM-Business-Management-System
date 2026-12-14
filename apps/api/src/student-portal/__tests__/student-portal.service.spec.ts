import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { StudentPortalService } from '../student-portal.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('Phase 2 - StudentPortalService Unit & Security Isolation Suite', () => {
  const mockDbStudents: Record<string, any> = {
    'stu-1': {
      id: 'stu-1',
      studentCode: 'STU-001',
      fullName: 'Aarav Sharma',
      email: 'aarav@segacademy.com',
      phoneNumber: '+91 98765 43210',
      createdAt: new Date('2026-01-01'),
    },
    'stu-2': {
      id: 'stu-2',
      studentCode: 'STU-002',
      fullName: 'Priya Patel',
      email: 'priya@segacademy.com',
      phoneNumber: '+91 98765 43211',
      createdAt: new Date('2026-01-05'),
    },
  };

  const mockDbEnrolments = [
    {
      id: 'enr-1',
      studentId: 'stu-1',
      batchId: 'batch-1',
      enrolmentNumber: 'ENR-2026-001',
      enrolmentDate: new Date('2026-01-15'),
      status: 'ENROLLED',
      batch: {
        id: 'batch-1',
        name: 'Cohort Alpha',
        batchCode: 'CS-ALPHA',
        startDate: new Date('2026-02-01'),
        endDate: new Date('2026-06-01'),
        status: 'ONGOING',
        capacity: 30,
        course: {
          id: 'crs-1',
          code: 'CS-FSWD-101',
          title: 'Full Stack Web Development',
          durationWeeks: 16,
        },
      },
    },
  ];

  const mockDbInvoices = [
    {
      id: 'inv-1',
      invoiceNumber: 'INV-2026-001',
      studentId: 'stu-1',
      issueDate: new Date('2026-02-01'),
      dueDate: new Date('2026-02-15'),
      subtotal: 45000,
      taxAmount: 0,
      discountAmount: 0,
      totalAmount: 45000,
      paidAmount: 25000,
      status: 'PARTIALLY_PAID',
      currency: 'INR',
      items: [{ id: 'it-1', description: 'Tuition', quantity: 1, unitPrice: 45000, amount: 45000 }],
      payments: [{ id: 'p-1', paymentNumber: 'PAY-001', amount: 25000, method: 'UPI', paidAt: new Date('2026-02-05') }],
    },
    {
      id: 'inv-2',
      invoiceNumber: 'INV-2026-002',
      studentId: 'stu-2', // Belonging to stu-2!
      issueDate: new Date('2026-02-01'),
      dueDate: new Date('2026-02-15'),
      subtotal: 65000,
      totalAmount: 65000,
      paidAmount: 65000,
      status: 'PAID',
      currency: 'INR',
      items: [],
      payments: [],
    },
  ];

  const mockDbAssignments = [
    {
      id: 'assign-1',
      batchId: 'batch-1',
      title: 'Build RESTful API in NestJS',
      description: 'Implement secure JWT auth',
      totalMarks: 100,
      dueDate: new Date('2026-12-31'),
      batch: { name: 'Cohort Alpha', batchCode: 'CS-ALPHA' },
      submissions: [
        {
          id: 'sub-1',
          studentId: 'stu-1',
          assignmentId: 'assign-1',
          contentUrl: 'https://github.com/aarav/crm-api',
          notes: 'Completed all requirements',
          status: 'SUBMITTED',
          submissionDate: new Date('2026-03-01'),
          reviews: [{ score: 95, feedback: 'Great job!', reviewedAt: new Date('2026-03-05') }],
        },
      ],
    },
  ];

  const mockPrisma: any = {
    profileStudent: {
      findUnique: async ({ where }: any) => {
        if (where.id) return mockDbStudents[where.id] || null;
        if (where.email) {
          return Object.values(mockDbStudents).find((s) => s.email === where.email) || null;
        }
        return null;
      },
    },
    enrolment: {
      findMany: async ({ where }: any) => {
        return mockDbEnrolments.filter((e) => e.studentId === where.studentId);
      },
      findUnique: async ({ where }: any) => {
        const { studentId, batchId } = where.studentId_batchId;
        return mockDbEnrolments.find((e) => e.studentId === studentId && e.batchId === batchId) || null;
      },
    },
    invoice: {
      findMany: async ({ where }: any) => {
        return mockDbInvoices.filter((i) => i.studentId === where.studentId);
      },
    },
    assignment: {
      findMany: async ({ where }: any) => {
        const batchIds = where.batchId?.in || [];
        return mockDbAssignments.filter((a) => batchIds.includes(a.batchId));
      },
      findUnique: async ({ where }: any) => {
        return mockDbAssignments.find((a) => a.id === where.id) || null;
      },
    },
    submission: {
      findMany: async ({ where }: any) => {
        return mockDbAssignments
          .flatMap((a) => a.submissions)
          .filter((s) => s.studentId === where.studentId);
      },
      findUnique: async () => null,
      create: async ({ data }: any) => ({ id: 'sub-new', ...data }),
      update: async ({ data }: any) => ({ id: 'sub-upd', ...data }),
    },
    studentDocument: {
      findMany: async ({ where }: any) => [],
    },
    notification: {
      findMany: async () => [],
    },
  };

  const service = new StudentPortalService(mockPrisma);

  it('1. Rejects access if authenticated user has no linked student profile', async () => {
    await assert.rejects(
      async () => {
        await service.getProfile({
          userId: 'u-intruder',
          email: 'unknown@example.com',
          studentId: undefined,
        });
      },
      (err: any) => err instanceof ForbiddenException,
    );
  });

  it('2. getDashboardOverview aggregates real data strictly for the authenticated student', async () => {
    const overview = await service.getDashboardOverview({
      userId: 'u-1',
      email: 'aarav@segacademy.com',
      studentId: 'stu-1',
    });

    assert.equal(overview.student.studentCode, 'STU-001');
    assert.equal(overview.enrolments.length, 1);
    assert.equal(overview.academicSummary.activeBatchesCount, 1);
    assert.equal(overview.financialSummary.totalInvoiced, 45000);
    assert.equal(overview.financialSummary.totalPaid, 25000);
    assert.equal(overview.financialSummary.outstandingBalance, 20000);
    assert.equal(overview.financialSummary.pendingInvoicesCount, 1);
  });

  it('3. DATA ISOLATION: Student stu-1 never sees stu-2 invoices or payments', async () => {
    const finances = await service.getFinances({
      userId: 'u-1',
      email: 'aarav@segacademy.com',
      studentId: 'stu-1',
    });

    assert.equal(finances.invoices.length, 1);
    assert.equal(finances.invoices[0].invoiceNumber, 'INV-2026-001');
    assert.equal(finances.summary.outstandingBalance, 20000);

    // Assert stu-2 invoice (INV-2026-002) is not returned
    const leaked = finances.invoices.some((i: any) => i.invoiceNumber === 'INV-2026-002');
    assert.equal(leaked, false);
  });

  it('4. Rejects assignment submission if student is not enrolled in that batch', async () => {
    await assert.rejects(
      async () => {
        await service.submitAssignment(
          'assign-1',
          { contentUrl: 'https://github.com/my-solution' },
          { userId: 'u-2', email: 'priya@segacademy.com', studentId: 'stu-2' }, // Not enrolled in batch-1
        );
      },
      (err: any) => err instanceof ForbiddenException,
    );
  });

  it('5. Allows assignment submission for enrolled student', async () => {
    const res = await service.submitAssignment(
      'assign-1',
      { contentUrl: 'https://github.com/aarav/solution', notes: 'Done' },
      { userId: 'u-1', email: 'aarav@segacademy.com', studentId: 'stu-1' },
    );

    assert.ok(res);
    assert.equal(res.studentId, 'stu-1');
  });

  it('6. Modules requiring migration report SCHEMA_PENDING and never show fake records', async () => {
    const attendance = await service.getAttendance({
      userId: 'u-1',
      email: 'aarav@segacademy.com',
      studentId: 'stu-1',
    });
    assert.equal(attendance.status, 'SCHEMA_PENDING');
    assert.equal(attendance.records.length, 0);
    assert.equal(attendance.attendancePercentage, null);

    const timetable = await service.getTimetable({
      userId: 'u-1',
      email: 'aarav@segacademy.com',
      studentId: 'stu-1',
    });
    assert.equal(timetable.status, 'SCHEMA_PENDING');
    assert.ok(timetable.cohortSchedules.length > 0); // Shows cohort dates
  });
});
