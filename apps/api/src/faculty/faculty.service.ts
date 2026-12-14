import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth';
import {
  StudyMaterialsStorageService,
  UploadedMaterialFile,
} from '../academic/study-materials-storage.service';
import * as zlib from 'zlib';
import {
  MarkBatchAttendanceDto,
  CreateLectureRecordDto,
  CreateFacultyAssignmentDto,
  ReviewSubmissionDto,
  CreateFacultyAnnouncementDto,
} from './dto/faculty.dto';

@Injectable()
export class FacultyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService?: StudyMaterialsStorageService,
  ) {}

  private isAdmin(actor: AuthenticatedUser): boolean {
    return (
      actor.roles?.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles?.includes('ADMIN')
    );
  }

  /**
   * Resolves the ProfileEmployee record for the authenticated faculty user.
   */
  async getFacultyEmployeeId(actor: AuthenticatedUser): Promise<string> {
    const employee = await this.prisma.profileEmployee.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });
    if (!employee) {
      throw new ForbiddenException(
        'Faculty employee profile not found for this account.',
      );
    }
    return employee.id;
  }

  /**
   * Strict ownership check: verifies the batch is assigned to this faculty member
   * (either as Batch.instructorId or via an active ClassSchedule.instructorId).
   * Admins/Founder retain management access.
   */
  async assertFacultyOwnsBatch(
    actor: AuthenticatedUser,
    batchId: string,
  ): Promise<string | null> {
    if (this.isAdmin(actor)) {
      const exists = await this.prisma.batch.findUnique({
        where: { id: batchId },
        select: { id: true },
      });
      if (!exists) throw new NotFoundException('Batch not found.');
      return null;
    }

    const employeeId = await this.getFacultyEmployeeId(actor);
    const batch = await this.prisma.batch.findFirst({
      where: {
        id: batchId,
        OR: [
          { instructorId: employeeId },
          {
            schedules: {
              some: { instructorId: employeeId, isActive: true },
            },
          },
        ],
      },
      select: { id: true },
    });

    if (!batch) {
      throw new ForbiddenException(
        'Access denied. You are not assigned to this batch.',
      );
    }
    return employeeId;
  }

  private async getAssignedBatchIds(actor: AuthenticatedUser): Promise<string[]> {
    if (this.isAdmin(actor)) {
      const batches = await this.prisma.batch.findMany({
        select: { id: true },
      });
      return batches.map((b: { id: string }) => b.id);
    }

    const employeeId = await this.getFacultyEmployeeId(actor);
    const batches = await this.prisma.batch.findMany({
      where: {
        OR: [
          { instructorId: employeeId },
          {
            schedules: {
              some: { instructorId: employeeId, isActive: true },
            },
          },
        ],
      },
      select: { id: true },
    });
    return batches.map((b: { id: string }) => b.id);
  }

  async getDashboard(actor: AuthenticatedUser, batchId?: string) {
    const assignedIds = await this.getAssignedBatchIds(actor);
    if (!batchId) {
      return {
        assignedBatchesCount: assignedIds.length,
        selectedBatch: null,
      };
    }

    await this.assertFacultyOwnsBatch(actor, batchId);
    const batchIds = [batchId];
    const selectedBatch = await this.prisma.batch.findUnique({
      where: { id: batchId },
      select: { id: true, name: true, batchCode: true, status: true },
    });
    const today = new Date();
    const startOfDay = new Date(today);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);

    const days = [
      'SUNDAY',
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
    ];
    const todayDayOfWeek = days[today.getDay()];

    const [
      totalStudents,
      todaysClasses,
      todaysAttendance,
      pendingSubmissions,
      upcomingClasses,
      recentLectures,
    ] = await Promise.all([
      this.prisma.enrolment.count({
        where: { batchId: { in: batchIds }, status: 'ENROLLED' },
      }),
      (this.prisma as any).classSchedule.findMany({
        where: {
          batchId: { in: batchIds },
          dayOfWeek: todayDayOfWeek,
          isActive: true,
        },
        include: {
          batch: { select: { id: true, name: true, batchCode: true } },
          course: { select: { id: true, title: true, code: true } },
        },
        orderBy: { startTime: 'asc' },
      }),
      (this.prisma as any).studentAttendance.groupBy({
        by: ['status'],
        where: {
          batchId: { in: batchIds },
          date: { gte: startOfDay, lte: endOfDay },
        },
        _count: { _all: true },
      }),
      this.prisma.submission.count({
        where: {
          assignment: { batchId: { in: batchIds } },
          reviews: { none: {} },
        },
      }),
      (this.prisma as any).classSchedule.findMany({
        where: { batchId: { in: batchIds }, isActive: true },
        include: {
          batch: { select: { id: true, name: true, batchCode: true } },
          course: { select: { id: true, title: true } },
        },
        take: 6,
      }),
      (this.prisma as any).lectureRecord
        ?.findMany({
          where: { batchId: { in: batchIds } },
          include: { batch: { select: { name: true, batchCode: true } } },
          orderBy: { date: 'desc' },
          take: 5,
        })
        .catch(() => []) ?? Promise.resolve([]),
    ]);

    const attendanceSummary = { PRESENT: 0, ABSENT: 0, LATE: 0 };
    for (const row of todaysAttendance || []) {
      if (row.status in attendanceSummary) {
        (attendanceSummary as any)[row.status] = row._count._all;
      }
    }

    return {
      assignedBatchesCount: assignedIds.length,
      selectedBatch,
      totalStudents,
      todaysClasses,
      todaysAttendanceSummary: attendanceSummary,
      pendingReviewsCount: pendingSubmissions,
      upcomingClasses,
      recentActivities: recentLectures,
      coursePlanProgress: await this.getOverallCoursePlanProgress(batchIds),
    };
  }

  private async getOverallCoursePlanProgress(batchIds: string[]) {
    if (batchIds.length === 0) {
      return { totalDays: 0, completedDays: 0, progressPercentage: 0 };
    }
    const [totalDays, completedDays] = await Promise.all([
      (this.prisma as any).batchCoursePlanDay.count({
        where: { batchId: { in: batchIds } },
      }),
      (this.prisma as any).batchCoursePlanDay.count({
        where: { batchId: { in: batchIds }, isCompleted: true },
      }),
    ]);
    return {
      totalDays,
      completedDays,
      progressPercentage: totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0,
    };
  }

  async getCoursePlan(batchId: string, actor: AuthenticatedUser) {
    await this.assertFacultyOwnsBatch(actor, batchId);
    const [days, attachments] = await Promise.all([
      (this.prisma as any).batchCoursePlanDay.findMany({
        where: { batchId },
        orderBy: { dayNumber: 'asc' },
      }),
      (this.prisma as any).coursePlanPptAttachment
        ?.findMany({
          where: { batchId },
          orderBy: { createdAt: 'asc' },
        })
        .catch(() => []) ?? Promise.resolve([]),
    ]);

    const totalDays = days.length;
    const completedDays = days.filter((d: any) => d.isCompleted).length;
    const daysWithAttachments = days.map((d: any) => ({
      ...d,
      pptAttachments: (attachments || []).filter((a: any) => a.dayId === d.id),
    }));

    return {
      batchId,
      totalDays,
      completedDays,
      progressPercentage: totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0,
      days: daysWithAttachments,
    };
  }

  async markCoursePlanDayCompleted(dayId: string, actor: AuthenticatedUser) {
    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: dayId },
    });
    if (!day) {
      throw new NotFoundException('Course plan day not found.');
    }
    await this.assertFacultyOwnsBatch(actor, day.batchId);
    if (day.isCompleted) {
      return day;
    }
    return (this.prisma as any).batchCoursePlanDay.update({
      where: { id: dayId },
      data: {
        isCompleted: true,
        completedAt: new Date(),
      },
    });
  }

  async getMyBatches(actor: AuthenticatedUser) {
    const batchIds = await this.getAssignedBatchIds(actor);
    return this.prisma.batch.findMany({
      where: { id: { in: batchIds } },
      include: {
        course: { select: { id: true, code: true, title: true } },
        schedules: {
          where: { isActive: true },
          orderBy: { startTime: 'asc' },
        },
        enrolments: {
          where: { status: 'ENROLLED' },
          include: {
            student: {
              select: {
                id: true,
                studentCode: true,
                fullName: true,
                email: true,
                phoneNumber: true,
              },
            },
          },
        },
        _count: { select: { enrolments: true } },
      },
      orderBy: { startDate: 'desc' },
    });
  }

  async getBatchStudents(batchId: string, actor: AuthenticatedUser) {
    await this.assertFacultyOwnsBatch(actor, batchId);
    const enrolments = await this.prisma.enrolment.findMany({
      where: { batchId, status: 'ENROLLED' },
      include: {
        student: {
          select: {
            id: true,
            studentCode: true,
            fullName: true,
            email: true,
            phoneNumber: true,
          },
        },
      },
      orderBy: { student: { fullName: 'asc' } },
    });
    return enrolments.map((e: { student: any }) => e.student);
  }

  async getBatchAttendance(
    batchId: string,
    dateStr: string,
    actor: AuthenticatedUser,
  ) {
    await this.assertFacultyOwnsBatch(actor, batchId);
    const dateOnly = dateStr.slice(0, 10);
    const startOfDay = new Date(`${dateOnly}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateOnly}T23:59:59.999Z`);

    return (this.prisma as any).studentAttendance.findMany({
      where: {
        batchId,
        date: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        student: {
          select: { id: true, studentCode: true, fullName: true, email: true },
        },
      },
      orderBy: { student: { fullName: 'asc' } },
    });
  }

  async markBatchAttendance(
    dto: MarkBatchAttendanceDto,
    actor: AuthenticatedUser,
  ) {
    await this.assertFacultyOwnsBatch(actor, dto.batchId);

    const enrolled = await this.prisma.enrolment.findMany({
      where: { batchId: dto.batchId, status: 'ENROLLED' },
      select: { studentId: true },
    });
    const enrolledIds = new Set(
      enrolled.map((e: { studentId: string }) => e.studentId),
    );

    for (const entry of dto.entries) {
      if (!enrolledIds.has(entry.studentId)) {
        throw new BadRequestException(
          `Student ${entry.studentId} is not enrolled in this batch.`,
        );
      }
    }

    const dateOnly = dto.date.slice(0, 10);
    const attendanceDate = new Date(`${dateOnly}T00:00:00.000Z`);

    const recorderEmployee = await this.prisma.profileEmployee.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });
    const recordedById = recorderEmployee?.id ?? null;

    const results = [];
    for (const entry of dto.entries) {
      const existing = await (this.prisma as any).studentAttendance.findFirst({
        where: {
          batchId: dto.batchId,
          studentId: entry.studentId,
          date: attendanceDate,
        },
      });

      if (existing) {
        if (!this.isAdmin(actor)) {
          throw new ForbiddenException(
            'Attendance is locked after first save and cannot be modified by faculty.',
          );
        }
        const updated = await (this.prisma as any).studentAttendance.update({
          where: { id: existing.id },
          data: {
            status: entry.status,
            remarks: entry.remarks ?? existing.remarks,
            recordedById,
          },
        });
        results.push(updated);
      } else {
        const created = await (this.prisma as any).studentAttendance.create({
          data: {
            batchId: dto.batchId,
            studentId: entry.studentId,
            date: attendanceDate,
            status: entry.status,
            remarks: entry.remarks || null,
            recordedById,
          },
        });
        results.push(created);
      }
    }

    return { savedCount: results.length, records: results };
  }

  async getLectureRecords(batchId: string | undefined, actor: AuthenticatedUser) {
    if (batchId) {
      await this.assertFacultyOwnsBatch(actor, batchId);
    }
    const batchIds = batchId ? [batchId] : await this.getAssignedBatchIds(actor);
    if (batchIds.length === 0) {
      return [];
    }

    const [records, batches] = await Promise.all([
      (this.prisma as any).lectureRecord.findMany({
        where: { batchId: { in: batchIds } },
        orderBy: { date: 'desc' },
      }),
      this.prisma.batch.findMany({
        where: { id: { in: batchIds } },
        select: { id: true, name: true, batchCode: true },
      }),
    ]);

    const batchMap = new Map(batches.map((b) => [b.id, b]));
    return records.map((r: any) => ({
      ...r,
      batch: batchMap.get(r.batchId) || null,
    }));
  }

  async createLectureRecord(
    dto: CreateLectureRecordDto,
    actor: AuthenticatedUser,
  ) {
    const employeeId = await this.assertFacultyOwnsBatch(actor, dto.batchId);
    const [created, batch] = await Promise.all([
      (this.prisma as any).lectureRecord.create({
        data: {
          batchId: dto.batchId,
          instructorId: employeeId,
          date: new Date(dto.date),
          topic: dto.topic,
          description: dto.description || null,
          moduleName: dto.moduleName || null,
          durationMinutes: dto.durationMinutes ?? 60,
          remarks: dto.remarks || null,
        },
      }),
      this.prisma.batch.findUnique({
        where: { id: dto.batchId },
        select: { id: true, name: true, batchCode: true },
      }),
    ]);

    return {
      ...created,
      batch: batch || null,
    };
  }

  async getStudyMaterials(batchId: string | undefined, actor: AuthenticatedUser) {
    if (batchId) {
      await this.assertFacultyOwnsBatch(actor, batchId);
    }
    const batchIds = batchId ? [batchId] : await this.getAssignedBatchIds(actor);

    return (this.prisma as any).studyMaterial.findMany({
      where: { batchId: { in: batchIds } },
      include: {
        batch: { select: { id: true, name: true, batchCode: true } },
        course: { select: { id: true, title: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAssignments(batchId: string | undefined, actor: AuthenticatedUser) {
    if (batchId) {
      await this.assertFacultyOwnsBatch(actor, batchId);
    }
    const batchIds = batchId ? [batchId] : await this.getAssignedBatchIds(actor);

    return this.prisma.assignment.findMany({
      where: { batchId: { in: batchIds } },
      include: {
        batch: { select: { id: true, name: true, batchCode: true } },
        _count: { select: { submissions: true } },
      },
      orderBy: { dueDate: 'desc' },
    });
  }

  async createAssignment(
    dto: CreateFacultyAssignmentDto,
    actor: AuthenticatedUser,
  ) {
    const employeeId =
      (await this.assertFacultyOwnsBatch(actor, dto.batchId)) ??
      (await this.getFacultyEmployeeId(actor));

    return this.prisma.assignment.create({
      data: {
        batchId: dto.batchId,
        createdById: employeeId,
        title: dto.title,
        description: dto.instructions,
        dueDate: new Date(dto.dueDate),
        totalMarks: dto.maxScore ?? 100,
      },
      include: {
        batch: { select: { id: true, name: true, batchCode: true } },
      },
    });
  }

  async getAssignmentSubmissions(
    assignmentId: string,
    actor: AuthenticatedUser,
  ) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: { id: true, batchId: true, title: true, totalMarks: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found.');

    await this.assertFacultyOwnsBatch(actor, assignment.batchId);

    const submissions = await this.prisma.submission.findMany({
      where: { assignmentId },
      include: {
        student: {
          select: { id: true, studentCode: true, fullName: true, email: true },
        },
        reviews: {
          orderBy: { reviewedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { submissionDate: 'desc' },
    });

    return {
      assignment: {
        ...assignment,
        maxScore: Number(assignment.totalMarks),
      },
      submissions: submissions.map((s: any) => ({
        ...s,
        submittedAt: s.submissionDate,
        score: s.reviews?.[0]?.score !== undefined ? Number(s.reviews[0].score) : null,
        feedback: s.reviews?.[0]?.feedback ?? null,
      })),
    };
  }

  async reviewSubmission(
    submissionId: string,
    dto: ReviewSubmissionDto,
    actor: AuthenticatedUser,
  ) {
    const submission = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      include: { assignment: { select: { batchId: true, totalMarks: true } } },
    });
    if (!submission) throw new NotFoundException('Submission not found.');

    const employeeId =
      (await this.assertFacultyOwnsBatch(actor, submission.assignment.batchId)) ??
      (await this.getFacultyEmployeeId(actor));

    return this.prisma.submissionReview.create({
      data: {
        submissionId,
        reviewerId: employeeId,
        score: dto.score ?? 0,
        feedback: dto.feedback ?? null,
        reviewedAt: new Date(),
      },
    });
  }

  async getStudentProgress(batchId: string, actor: AuthenticatedUser) {
    await this.assertFacultyOwnsBatch(actor, batchId);

    const enrolments = await this.prisma.enrolment.findMany({
      where: { batchId, status: 'ENROLLED' },
      include: {
        student: {
          select: { id: true, studentCode: true, fullName: true, email: true },
        },
      },
    });

    const totalAssignments = await this.prisma.assignment.count({
      where: { batchId },
    });

    const progressList = [];
    for (const enr of enrolments) {
      const [attendanceRecords, submissions] = await Promise.all([
        (this.prisma as any).studentAttendance.findMany({
          where: { batchId, studentId: enr.studentId },
          select: { status: true },
        }),
        this.prisma.submission.findMany({
          where: {
            studentId: enr.studentId,
            assignment: { batchId },
          },
          include: {
            reviews: {
              orderBy: { reviewedAt: 'desc' },
              take: 1,
            },
          },
        }),
      ]);

      const totalSessions = attendanceRecords.length;
      const presentSessions = attendanceRecords.filter(
        (a: { status: string }) => a.status === 'PRESENT' || a.status === 'LATE',
      ).length;
      const attendancePercentage =
        totalSessions > 0
          ? Math.round((presentSessions / totalSessions) * 100)
          : 0;

      const graded = submissions.filter(
        (s: any) => s.reviews && s.reviews.length > 0,
      );
      const avgScore =
        graded.length > 0
          ? Math.round(
              graded.reduce(
                (acc: number, s: any) => acc + Number(s.reviews[0]?.score || 0),
                0,
              ) / graded.length,
            )
          : null;

      progressList.push({
        student: enr.student,
        attendancePercentage,
        totalSessions,
        presentSessions,
        assignmentsCompleted: submissions.length,
        totalAssignments,
        averageScore: avgScore,
        latestFeedback: submissions[0]?.reviews?.[0]?.feedback || null,
      });
    }

    return progressList;
  }

  async getAnnouncements(batchId: string | undefined, actor: AuthenticatedUser) {
    if (batchId) {
      await this.assertFacultyOwnsBatch(actor, batchId);
    }
    const batchIds = batchId ? [batchId] : await this.getAssignedBatchIds(actor);

    const list = await this.prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return list
      .filter((n: { metadata: any }) => {
        const meta = n.metadata as Record<string, any> | null;
        return (
          meta?.category === 'FACULTY_ANNOUNCEMENT' &&
          typeof meta?.batchId === 'string' &&
          batchIds.includes(meta.batchId)
        );
      })
      .slice(0, 30)
      .map((n: any) => ({
        ...n,
        message: n.body,
      }));
  }

  async createAnnouncement(
    dto: CreateFacultyAnnouncementDto,
    actor: AuthenticatedUser,
  ) {
    await this.assertFacultyOwnsBatch(actor, dto.batchId);

    const enrolments = await this.prisma.enrolment.findMany({
      where: { batchId: dto.batchId, status: 'ENROLLED' },
      include: { student: { select: { userId: true } } },
    });

    const userIds = enrolments
      .map((e: { student: { userId: string | null } }) => e.student?.userId)
      .filter((id: string | null): id is string => Boolean(id));

    if (userIds.length === 0) {
      return { sentCount: 0, message: 'No enrolled students with user accounts.' };
    }

    await this.prisma.notification.createMany({
      data: userIds.map((userId: string) => ({
        userId,
        title: dto.title,
        body: dto.message,
        metadata: {
          category: 'FACULTY_ANNOUNCEMENT',
          batchId: dto.batchId,
          senderId: actor.userId,
        },
      })),
    });

    return { sentCount: userIds.length };
  }

  // ---------------------------------------------------------------------------
  // ADMIN: FACULTY-TO-BATCH ASSIGNMENT MANAGEMENT
  // ---------------------------------------------------------------------------

  async listFacultyMembers() {
    const [members, assignedBatches] = await Promise.all([
      this.prisma.profileEmployee.findMany({
        where: {
          user: {
            status: 'ACTIVE',
            role: { code: 'TRAINER_FACULTY' },
          },
        },
        include: {
          user: { select: { id: true, fullName: true, email: true, status: true } },
        },
        orderBy: { user: { fullName: 'asc' } },
      }),
      this.prisma.batch.findMany({
        where: { instructorId: { not: null } },
        select: { id: true, batchCode: true, name: true, status: true, instructorId: true },
      }),
    ]);

    return members.map((m) => ({
      ...m,
      instructedBatches: assignedBatches.filter((b) => b.instructorId === m.id),
    }));
  }

  async listAllBatchesForAssignment() {
    return this.prisma.batch.findMany({
      include: {
        course: { select: { id: true, code: true, title: true } },
        instructor: {
          select: {
            id: true,
            employeeCode: true,
            user: { select: { fullName: true, email: true } },
          },
        },
        schedules: {
          where: { isActive: true },
          select: { dayOfWeek: true, startTime: true, endTime: true },
        },
        _count: { select: { enrolments: true } },
      },
      orderBy: { startDate: 'desc' },
    });
  }

  async getFacultyBatchesByAdmin(employeeId: string) {
    const emp = await this.prisma.profileEmployee.findUnique({
      where: { id: employeeId },
      select: { id: true },
    });
    if (!emp) throw new NotFoundException('Faculty member not found.');

    return this.prisma.batch.findMany({
      where: {
        OR: [
          { instructorId: employeeId },
          { schedules: { some: { instructorId: employeeId, isActive: true } } },
        ],
      },
      include: {
        course: { select: { id: true, code: true, title: true } },
        schedules: {
          where: { isActive: true },
          select: { dayOfWeek: true, startTime: true, endTime: true },
        },
      },
    });
  }

  async assignBatchesToFaculty(employeeId: string, batchIds: string[]) {
    const emp = await this.prisma.profileEmployee.findUnique({
      where: { id: employeeId },
      select: { id: true },
    });
    if (!emp) throw new NotFoundException('Faculty member not found.');

    const uniqueIds = Array.from(new Set(batchIds));
    if (uniqueIds.length === 0) {
      return { assignedCount: 0 };
    }

    const batches = await this.prisma.batch.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    if (batches.length !== uniqueIds.length) {
      throw new NotFoundException('One or more selected batches were not found.');
    }

    const result = await this.prisma.batch.updateMany({
      where: { id: { in: uniqueIds } },
      data: { instructorId: employeeId },
    });

    return { assignedCount: result.count };
  }

  async unassignBatchFromFaculty(employeeId: string, batchId: string) {
    const emp = await this.prisma.profileEmployee.findUnique({
      where: { id: employeeId },
      select: { id: true },
    });
    if (!emp) throw new NotFoundException('Faculty member not found.');

    await this.prisma.batch.updateMany({
      where: { id: batchId, instructorId: employeeId },
      data: { instructorId: null },
    });

    await (this.prisma as any).classSchedule.updateMany({
      where: { batchId, instructorId: employeeId },
      data: { instructorId: null },
    });

    return { unassigned: true, batchId, employeeId };
  }

  // ---------------------------------------------------------------------------
  // COURSE PLAN PPT MANAGEMENT & SLIDE VIEWER
  // ---------------------------------------------------------------------------

  async uploadCoursePlanPpt(
    dayId: string,
    file: UploadedMaterialFile,
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin or Founder can upload course plan presentations.');
    }
    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: dayId },
    });
    if (!day) throw new NotFoundException('Course plan day not found.');
    if (!this.storageService) {
      throw new BadRequestException('Storage service unavailable.');
    }

    const ext = file.originalname.split('.').pop()?.toLowerCase();
    if (ext !== 'pptx' && ext !== 'ppt') {
      throw new BadRequestException('Only .ppt or .pptx presentation files are allowed.');
    }

    const uploaded = await this.storageService.storeFile({
      buffer: file.buffer,
      originalName: file.originalname,
      declaredMime: file.mimetype,
      reportedSize: file.size,
      courseId: day.batchId,
    });
    if (day.pptStorageKey) {
      await this.storageService.deleteFile(day.pptStorageKey).catch(() => {});
    }

    return (this.prisma as any).batchCoursePlanDay.update({
      where: { id: dayId },
      data: {
        pptStorageKey: uploaded.storageKey,
        pptFileName: file.originalname,
        pptMimeType: uploaded.mimeType,
      },
    });
  }

  async deleteCoursePlanPpt(dayId: string, actor: AuthenticatedUser) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin or Founder can delete course plan presentations.');
    }
    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: dayId },
    });
    if (!day) throw new NotFoundException('Course plan day not found.');

    if (day.pptStorageKey && this.storageService) {
      await this.storageService.deleteFile(day.pptStorageKey).catch(() => {});
    }

    return (this.prisma as any).batchCoursePlanDay.update({
      where: { id: dayId },
      data: {
        pptStorageKey: null,
        pptFileName: null,
        pptMimeType: null,
      },
    });
  }

  async getCoursePlanSlides(dayId: string, actor: AuthenticatedUser) {
    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: dayId },
    });
    if (!day) throw new NotFoundException('Course plan day not found.');

    if (actor.roles?.includes('STUDENT')) {
      const student = await this.prisma.profileStudent.findUnique({
        where: { userId: actor.userId },
        select: { id: true },
      });
      if (!student) throw new ForbiddenException('Student profile not found.');
      const enrolment = await this.prisma.enrolment.findUnique({
        where: { studentId_batchId: { studentId: student.id, batchId: day.batchId } },
        select: { status: true },
      });
      if (!enrolment || enrolment.status !== 'ENROLLED') {
        throw new ForbiddenException('You are not enrolled in this batch.');
      }
    } else {
      await this.assertFacultyOwnsBatch(actor, day.batchId);
    }

    if (!day.pptStorageKey) {
      return {
        dayId: day.id,
        dayNumber: day.dayNumber,
        topic: day.topic,
        hasPresentation: false,
        slides: [],
      };
    }

    if (!this.storageService) {
      throw new BadRequestException('Storage service unavailable.');
    }

    const file = await this.storageService.getFile(day.pptStorageKey);
    const slides = this.extractPptxSlides(file.buffer);

    return {
      dayId: day.id,
      dayNumber: day.dayNumber,
      topic: day.topic,
      fileName: day.pptFileName,
      hasPresentation: true,
      slides,
    };
  }

  async addCoursePlanPptAttachment(
    dayId: string,
    file: UploadedMaterialFile,
    actor: AuthenticatedUser,
  ) {
    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: dayId },
    });
    if (!day) throw new NotFoundException('Course plan day not found.');

    await this.assertFacultyOwnsBatch(actor, day.batchId);

    const ext = file.originalname.split('.').pop()?.toLowerCase();
    if (ext !== 'pptx' && ext !== 'ppt') {
      throw new BadRequestException('Only .ppt or .pptx presentation files are allowed.');
    }
    if (!this.storageService) {
      throw new BadRequestException('Storage service unavailable.');
    }

    const uploaded = await this.storageService.storeFile({
      buffer: file.buffer,
      originalName: file.originalname,
      declaredMime: file.mimetype,
      reportedSize: file.size,
      courseId: day.batchId,
    });

    return (this.prisma as any).coursePlanPptAttachment.create({
      data: {
        dayId: day.id,
        batchId: day.batchId,
        storageKey: uploaded.storageKey,
        fileName: file.originalname,
        mimeType: uploaded.mimeType,
        fileSizeBytes: uploaded.fileSizeBytes,
        uploadedById: actor.userId,
      },
    });
  }

  async deleteCoursePlanPptAttachment(
    attachmentId: string,
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin or Founder can delete course plan presentations.');
    }
    const att = await (this.prisma as any).coursePlanPptAttachment.findUnique({
      where: { id: attachmentId },
    });
    if (!att) throw new NotFoundException('Presentation attachment not found.');

    if (att.storageKey && this.storageService) {
      await this.storageService.deleteFile(att.storageKey).catch(() => {});
    }
    await (this.prisma as any).coursePlanPptAttachment.delete({
      where: { id: attachmentId },
    });
    return { deleted: true, id: attachmentId };
  }

  async getCoursePlanAttachmentSlides(
    attachmentId: string,
    actor: AuthenticatedUser,
  ) {
    const att = await (this.prisma as any).coursePlanPptAttachment.findUnique({
      where: { id: attachmentId },
    });
    if (!att) throw new NotFoundException('Presentation attachment not found.');

    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: att.dayId },
    });

    if (actor.roles?.includes('STUDENT')) {
      const student = await this.prisma.profileStudent.findUnique({
        where: { userId: actor.userId },
        select: { id: true },
      });
      if (!student) throw new ForbiddenException('Student profile not found.');
      const enrolment = await this.prisma.enrolment.findUnique({
        where: { studentId_batchId: { studentId: student.id, batchId: att.batchId } },
        select: { status: true },
      });
      if (!enrolment || enrolment.status !== 'ENROLLED') {
        throw new ForbiddenException('You are not enrolled in this batch.');
      }
    } else {
      await this.assertFacultyOwnsBatch(actor, att.batchId);
    }

    if (!this.storageService) {
      throw new BadRequestException('Storage service unavailable.');
    }

    const file = await this.storageService.getFile(att.storageKey);
    const slides = this.extractPptxSlides(file.buffer);

    return {
      dayId: att.dayId,
      dayNumber: day?.dayNumber ?? 1,
      topic: day?.topic ?? att.fileName,
      fileName: att.fileName,
      hasPresentation: true,
      slides,
    };
  }

  async addCoursePlanDay(
    batchId: string,
    dto: { topic: string; moduleName?: string; description?: string },
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin or Founder can add course plan days.');
    }
    const batch = await this.prisma.batch.findUnique({
      where: { id: batchId },
      select: { id: true },
    });
    if (!batch) throw new NotFoundException('Batch not found.');
    if (!dto.topic?.trim()) {
      throw new BadRequestException('Topic is required.');
    }

    const existing = await (this.prisma as any).batchCoursePlanDay.findMany({
      where: { batchId },
      select: { dayNumber: true },
      orderBy: { dayNumber: 'desc' },
      take: 1,
    });
    const nextDayNumber = existing.length > 0 ? existing[0].dayNumber + 1 : 1;

    return (this.prisma as any).batchCoursePlanDay.create({
      data: {
        batchId,
        dayNumber: nextDayNumber,
        topic: dto.topic.trim(),
        moduleName: dto.moduleName?.trim() || null,
        description: dto.description?.trim() || null,
      },
    });
  }

  async updateCoursePlanDay(
    dayId: string,
    dto: { topic?: string; moduleName?: string; description?: string },
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin or Founder can edit course plan days.');
    }
    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: dayId },
    });
    if (!day) throw new NotFoundException('Course plan day not found.');

    return (this.prisma as any).batchCoursePlanDay.update({
      where: { id: dayId },
      data: {
        topic: dto.topic !== undefined ? dto.topic.trim() : day.topic,
        moduleName: dto.moduleName !== undefined ? (dto.moduleName.trim() || null) : day.moduleName,
        description: dto.description !== undefined ? (dto.description.trim() || null) : day.description,
      },
    });
  }

  async deleteCoursePlanDay(dayId: string, actor: AuthenticatedUser) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin or Founder can delete course plan days.');
    }
    const day = await (this.prisma as any).batchCoursePlanDay.findUnique({
      where: { id: dayId },
    });
    if (!day) throw new NotFoundException('Course plan day not found.');

    if (day.pptStorageKey && this.storageService) {
      await this.storageService.deleteFile(day.pptStorageKey).catch(() => {});
    }

    const attachments = await (this.prisma as any).coursePlanPptAttachment
      ?.findMany({ where: { dayId } })
      .catch(() => []) ?? [];
    for (const att of attachments) {
      if (att.storageKey && this.storageService) {
        await this.storageService.deleteFile(att.storageKey).catch(() => {});
      }
    }

    await (this.prisma as any).batchCoursePlanDay.delete({ where: { id: dayId } });
    return { deleted: true, id: dayId };
  }

  private extractPptxSlides(
    buffer: Buffer,
  ): Array<{ slideNumber: number; title: string; bullets: string[] }> {
    const slideEntries: Array<{ num: number; xml: string }> = [];
    let offset = 0;
    while (offset + 30 < buffer.length) {
      if (buffer.readUInt32LE(offset) !== 0x04034b50) {
        offset += 1;
        continue;
      }
      const compression = buffer.readUInt16LE(offset + 8);
      const compSize = buffer.readUInt32LE(offset + 18);
      const nameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const nameStart = offset + 30;
      const fileName = buffer.subarray(nameStart, nameStart + nameLen).toString('utf8');
      const dataStart = nameStart + nameLen + extraLen;
      const dataEnd = dataStart + compSize;

      const match = fileName.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
      if (match && dataEnd <= buffer.length) {
        const raw = buffer.subarray(dataStart, dataEnd);
        let xml = '';
        try {
          xml =
            compression === 8
              ? zlib.inflateRawSync(raw).toString('utf8')
              : raw.toString('utf8');
        } catch {
          xml = '';
        }
        if (xml) {
          slideEntries.push({ num: Number(match[1]), xml });
        }
      }
      offset = Math.max(offset + 1, dataEnd);
    }

    slideEntries.sort((a, b) => a.num - b.num);
    return slideEntries.map((entry, idx) => {
      const texts = Array.from(entry.xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g))
        .map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim())
        .filter(Boolean);
      return {
        slideNumber: idx + 1,
        title: texts[0] || `Slide ${idx + 1}`,
        bullets: texts.slice(1),
      };
    });
  }
}
