import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentStorageService } from '../students/document-storage.service';
import { StudentDashboardOverview, SubmitAssignmentDto } from './dto/student-portal.dto';

@Injectable()
export class StudentPortalService {
  private readonly logger = new Logger(StudentPortalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly documentStorageService?: DocumentStorageService,
  ) {}

  /**
   * Helper to resolve the authenticated student record securely.
   * Checks studentId directly, and if absent, performs a safe email lookup.
   * Throws ForbiddenException if no student profile is linked.
   */
  async resolveStudentProfile(actor: { userId: string; email: string; studentId?: string }) {
    let student = null;

    if (actor.studentId) {
      student = await this.prisma.profileStudent.findUnique({
        where: { id: actor.studentId },
      });
    }

    if (!student) {
      student = await this.prisma.profileStudent.findUnique({
        where: { email: actor.email.toLowerCase().trim() },
      });
    }

    if (!student) {
      this.logger.warn(`User ${actor.userId} (${actor.email}) attempted to access student portal without linked student record.`);
      throw new ForbiddenException('No student profile is associated with this account. Please contact administration.');
    }

    return student;
  }

  /**
   * 1. Student Dashboard Overview: aggregated real figures from database.
   */
  async getDashboardOverview(actor: { userId: string; email: string; studentId?: string }): Promise<StudentDashboardOverview> {
    const student = await this.resolveStudentProfile(actor);

    // Fetch student's real enrolments with batch and course
    const enrolments = await this.prisma.enrolment.findMany({
      where: { studentId: student.id },
      include: {
        batch: {
          include: {
            course: true,
            instructor: {
              include: {
                user: { select: { fullName: true } },
              },
            },
          },
        },
      },
      orderBy: { enrolmentDate: 'desc' },
    });

    const batchIds = enrolments.map((e) => e.batchId);

    // Fetch student's real invoices to calculate finances
    const invoices = await this.prisma.invoice.findMany({
      where: { studentId: student.id },
      select: {
        totalAmount: true,
        paidAmount: true,
        status: true,
      },
    });

    let totalInvoiced = 0;
    let totalPaid = 0;
    let pendingInvoicesCount = 0;

    for (const inv of invoices) {
      const tot = Number(inv.totalAmount);
      const paid = Number(inv.paidAmount);
      totalInvoiced += tot;
      totalPaid += paid;
      if (inv.status !== 'PAID' && inv.status !== 'CANCELLED' && inv.status !== 'REFUNDED') {
        pendingInvoicesCount++;
      }
    }
    const outstandingBalance = Math.max(0, totalInvoiced - totalPaid);

    // Fetch assignments for student's batches
    const assignments = await this.prisma.assignment.findMany({
      where: { batchId: { in: batchIds } },
      select: { id: true },
    });

    const assignmentIds = assignments.map((a) => a.id);

    // Fetch student's submissions
    const submissions = await this.prisma.submission.findMany({
      where: {
        studentId: student.id,
        assignmentId: { in: assignmentIds },
      },
      select: { assignmentId: true },
    });

    const submittedAssignmentIds = new Set(submissions.map((s) => s.assignmentId));
    const submittedCount = submissions.length;
    const pendingCount = Math.max(0, assignmentIds.length - submittedCount);

    return {
      student: {
        id: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        email: student.email,
        phoneNumber: student.phoneNumber,
      },
      enrolments: enrolments.map((e) => ({
        id: e.id,
        enrolmentNumber: e.enrolmentNumber,
        status: e.status,
        batch: {
          id: e.batch.id,
          batchCode: e.batch.batchCode,
          name: e.batch.name,
          startDate: e.batch.startDate.toISOString(),
          endDate: e.batch.endDate?.toISOString() || null,
          instructorName: e.batch.instructor?.user?.fullName || null,
          course: {
            id: e.batch.course.id,
            code: e.batch.course.code,
            title: e.batch.course.title,
          },
        },
      })),
      financialSummary: {
        totalInvoiced,
        totalPaid,
        outstandingBalance,
        pendingInvoicesCount,
      },
      academicSummary: {
        activeBatchesCount: enrolments.filter((e) => e.status === 'ENROLLED').length,
        pendingAssignmentsCount: pendingCount,
        submittedAssignmentsCount: submittedCount,
      },
      modulesStatus: {
        attendance: 'SCHEMA_PENDING',
        timetable: 'SCHEMA_PENDING',
        studyMaterials: 'SCHEMA_PENDING',
        exams: 'SCHEMA_PENDING',
        supportTickets: 'SCHEMA_PENDING',
      },
    };
  }

  /**
   * 2. Student Profile: sanitized profile data for self.
   */
  async getProfile(actor: { userId: string; email: string; studentId?: string }) {
    const student = await this.resolveStudentProfile(actor);

    return {
      id: student.id,
      studentCode: student.studentCode,
      fullName: student.fullName,
      email: student.email,
      phoneNumber: student.phoneNumber,
      dateOfBirth: student.dateOfBirth?.toISOString() || null,
      gender: student.gender,
      nationality: student.nationality,
      addressLine1: student.addressLine1,
      addressLine2: student.addressLine2,
      city: student.city,
      state: student.state,
      country: student.country,
      postalCode: student.postalCode,
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      guardianEmail: student.guardianEmail,
      createdAt: student.createdAt.toISOString(),
    };
  }

  /**
   * 3. Enrolled Courses and Batches.
   */
  async getCoursesAndBatches(actor: { userId: string; email: string; studentId?: string }) {
    const student = await this.resolveStudentProfile(actor);

    const enrolments = await this.prisma.enrolment.findMany({
      where: { studentId: student.id },
      include: {
        batch: {
          include: {
            course: true,
            instructor: {
              include: {
                user: {
                  select: { fullName: true, email: true },
                },
              },
            },
          },
        },
      },
      orderBy: { enrolmentDate: 'desc' },
    });

    return enrolments.map((enr) => ({
      enrolmentId: enr.id,
      enrolmentNumber: enr.enrolmentNumber,
      enrolmentDate: enr.enrolmentDate.toISOString(),
      status: enr.status,
      finalGrade: enr.finalGrade,
      batch: {
        id: enr.batch.id,
        name: enr.batch.name,
        batchCode: enr.batch.batchCode,
        startDate: enr.batch.startDate.toISOString(),
        endDate: enr.batch.endDate?.toISOString() || null,
        status: enr.batch.status,
        capacity: enr.batch.capacity,
        instructor: enr.batch.instructor
          ? {
              name: enr.batch.instructor.user.fullName,
              email: enr.batch.instructor.user.email,
              designation: enr.batch.instructor.jobTitle,
            }
          : null,
      },
      course: {
        id: enr.batch.course.id,
        code: enr.batch.course.code,
        title: enr.batch.course.title,
        description: enr.batch.course.description,
        durationWeeks: enr.batch.course.durationWeeks,
        totalCredits: enr.batch.course.totalCredits,
      },
    }));
  }

  /**
   * 4. Timetable and Class Schedule.
   * Safely returns batch dates with informational status indicating timetable module requires dedicated schema table.
   */
  async getTimetable(actor: { userId: string; email: string; studentId?: string }) {
    const student = await this.resolveStudentProfile(actor);
    const enrolments = await this.prisma.enrolment.findMany({
      where: {
        studentId: student.id,
        status: 'ENROLLED',
      },
      include: {
        batch: {
          include: {
            course: { select: { id: true, code: true, title: true } },
            instructor: { select: { id: true, user: { select: { fullName: true } } } },
          },
        },
      },
    });

    if (typeof (this.prisma as any).classSchedule?.findMany !== 'function') {
      return {
        status: 'SCHEMA_PENDING',
        cohortSchedules: enrolments.map((e) => ({
          batchName: e.batch.name,
          batchCode: e.batch.batchCode,
          courseTitle: e.batch.course.title,
          startDate: e.batch.startDate,
          endDate: e.batch.endDate,
          instructor: e.batch.instructor?.user?.fullName || 'TBA',
        })),
        schedules: [],
        weeklySchedule: {},
      };
    }

    const batchIds = enrolments.map((e) => e.batchId);
    const schedules =
      batchIds.length > 0
        ? await (this.prisma as any).classSchedule.findMany({
            where: {
              batchId: { in: batchIds },
              isActive: true,
            },
            include: {
              course: { select: { id: true, code: true, title: true } },
              batch: { select: { id: true, code: true, name: true } },
              instructor: { select: { id: true, user: { select: { fullName: true } } } },
            },
            orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
          })
        : [];

    const days = [
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
      'SUNDAY',
    ] as const;

    const weeklySchedule: Record<string, any[]> = {};
    for (const day of days) {
      weeklySchedule[day] = schedules.filter((s: any) => s.dayOfWeek === day);
    }

    return {
      status: 'ACTIVE',
      cohortSchedules: enrolments.map((e) => ({
        batchName: e.batch.name,
        batchCode: e.batch.batchCode,
        courseTitle: e.batch.course.title,
        startDate: e.batch.startDate,
        endDate: e.batch.endDate,
        instructor: e.batch.instructor?.user?.fullName || 'TBA',
      })),
      schedules,
      weeklySchedule,
    };
  }

  /**
   * 5. Attendance Records.
   * Queries real StudentAttendance records scoped to the authenticated student.
   */
  async getAttendance(
    actor: { userId: string; email: string; studentId?: string },
    filters?: { startDate?: string; endDate?: string },
  ) {
    const student = await this.resolveStudentProfile(actor);

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (filters?.startDate) {
      const parsed = new Date(filters.startDate);
      if (!isNaN(parsed.getTime())) dateFilter.gte = parsed;
    }
    if (filters?.endDate) {
      const parsed = new Date(filters.endDate);
      if (!isNaN(parsed.getTime())) dateFilter.lte = parsed;
    }

    if (typeof (this.prisma as any).studentAttendance?.findMany !== 'function') {
      return {
        status: 'SCHEMA_PENDING',
        records: [],
        attendancePercentage: null,
        summary: {
          totalClasses: 0,
          presentClasses: 0,
          absentClasses: 0,
          lateClasses: 0,
          excusedClasses: 0,
          attendancePercentage: null,
        },
      };
    }

    const records = await this.prisma.studentAttendance.findMany({
      where: {
        studentId: student.id,
        ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
      },
      include: {
        batch: {
          select: {
            id: true,
            batchCode: true,
            name: true,
            course: {
              select: { id: true, code: true, title: true },
            },
          },
        },
      },
      orderBy: { date: 'desc' },
    });

    const totalClasses = records.length;
    const presentClasses = records.filter((r) => r.status === 'PRESENT').length;
    const absentClasses = records.filter((r) => r.status === 'ABSENT').length;
    const lateClasses = records.filter((r) => r.status === 'LATE').length;
    const excusedClasses = records.filter((r) => r.status === 'EXCUSED').length;
    const attendedCount = presentClasses + lateClasses;
    const attendancePercentage =
      totalClasses > 0 ? Math.round((attendedCount / totalClasses) * 100) : null;

    return {
      status: 'ACTIVE',
      summary: {
        totalClasses,
        presentClasses,
        absentClasses,
        lateClasses,
        excusedClasses,
        attendancePercentage,
      },
      attendancePercentage,
      records: records.map((r) => ({
        id: r.id,
        date: r.date.toISOString(),
        status: r.status,
        remarks: r.remarks || null,
        batch: r.batch
          ? {
              id: r.batch.id,
              batchCode: r.batch.batchCode,
              name: r.batch.name,
              course: r.batch.course,
            }
          : null,
      })),
    };
  }

  /**
   * 6. Assignments & Submissions.
   * Fetches real assignments published for student's enrolled cohorts and student's submitted answers.
   */
  async getAssignments(actor: { userId: string; email: string; studentId?: string }) {
    const student = await this.resolveStudentProfile(actor);

    const enrolments = await this.prisma.enrolment.findMany({
      where: { studentId: student.id },
      select: { batchId: true },
    });

    const batchIds = enrolments.map((e) => e.batchId);

    const assignments = await this.prisma.assignment.findMany({
      where: { batchId: { in: batchIds } },
      include: {
        batch: {
          select: { name: true, batchCode: true },
        },
        submissions: {
          where: { studentId: student.id },
          include: {
            reviews: {
              select: { score: true, feedback: true, reviewedAt: true },
            },
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    return assignments.map((assign) => {
      const studentSubmission = assign.submissions[0] || null;
      return {
        id: assign.id,
        title: assign.title,
        description: assign.description,
        totalMarks: Number(assign.totalMarks),
        dueDate: assign.dueDate.toISOString(),
        batch: assign.batch,
        submission: studentSubmission
          ? {
              id: studentSubmission.id,
              submissionDate: studentSubmission.submissionDate.toISOString(),
              contentUrl: studentSubmission.contentUrl,
              notes: studentSubmission.notes,
              status: studentSubmission.status,
              review: studentSubmission.reviews[0]
                ? {
                    score: Number(studentSubmission.reviews[0].score),
                    feedback: studentSubmission.reviews[0].feedback,
                    reviewedAt: studentSubmission.reviews[0].reviewedAt.toISOString(),
                  }
                : null,
            }
          : null,
      };
    });
  }

  /**
   * Submit deliverable for an assignment.
   */
  async submitAssignment(
    assignmentId: string,
    dto: SubmitAssignmentDto,
    actor: { userId: string; email: string; studentId?: string },
  ) {
    const student = await this.resolveStudentProfile(actor);

    // Verify assignment exists and student is enrolled in that batch
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { batch: true },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    const enrolment = await this.prisma.enrolment.findUnique({
      where: {
        studentId_batchId: {
          studentId: student.id,
          batchId: assignment.batchId,
        },
      },
    });

    if (!enrolment) {
      throw new ForbiddenException('You are not enrolled in the batch for this assignment.');
    }

    // Check if submission already exists (update or create)
    const existingSubmission = await this.prisma.submission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: student.id,
        },
      },
    });

    const isLate = new Date() > assignment.dueDate;
    const status = isLate ? 'LATE' : 'SUBMITTED';

    if (existingSubmission) {
      return this.prisma.submission.update({
        where: { id: existingSubmission.id },
        data: {
          contentUrl: dto.contentUrl,
          notes: dto.notes,
          status,
          submissionDate: new Date(),
        },
      });
    }

    return this.prisma.submission.create({
      data: {
        assignmentId: assignment.id,
        studentId: student.id,
        contentUrl: dto.contentUrl,
        notes: dto.notes,
        status,
        submissionDate: new Date(),
      },
    });
  }

  /**
   * 7. Study Materials & KYC Documents.
   * Real student documents uploaded by or for the student.
   */
  async getDocuments(actor: { userId: string; email: string; studentId?: string }) {
    const student = await this.resolveStudentProfile(actor);

    const documents = await this.prisma.studentDocument.findMany({
      where: { studentId: student.id },
      orderBy: { createdAt: 'desc' },
    });

    return {
      documents: documents.map((doc) => ({
        id: doc.id,
        documentType: doc.documentType,
        documentName: doc.documentName,
        mimeType: doc.mimeType,
        fileSizeBytes: doc.fileSizeBytes,
        verificationStatus: doc.verificationStatus,
        rejectionReason: doc.rejectionReason,
        createdAt: doc.createdAt.toISOString(),
      })),
    };
  }

  async downloadOwnDocument(
    actor: { userId: string; email: string; studentId?: string },
    docId: string,
  ): Promise<{ buffer: Buffer; documentName: string; mimeType: string }> {
    const student = await this.resolveStudentProfile(actor);

    const doc = await this.prisma.studentDocument.findUnique({
      where: { id: docId },
    });

    if (!doc) {
      throw new NotFoundException('Document not found.');
    }

    if (doc.studentId !== student.id) {
      throw new ForbiddenException('You do not have permission to access this document.');
    }

    const file = await this.documentStorageService!.getFile(doc.fileStorageKey);
    return {
      buffer: file.buffer,
      documentName: doc.documentName,
      mimeType: doc.mimeType || file.mimeType || 'application/octet-stream',
    };
  }

  /**
   * 8. Exams and Results.
   */
  async getExams(actor: { userId: string; email: string; studentId?: string }) {
    const student = await this.resolveStudentProfile(actor);

    const enrolments = await this.prisma.enrolment.findMany({
      where: {
        studentId: student.id,
        status: { in: ['ENROLLED', 'GRADUATED'] },
      },
      select: { batchId: true },
    });

    const batchIds = enrolments.map((e) => e.batchId);
    if (batchIds.length === 0) {
      return {
        status: 'ACTIVE',
        summary: {
          totalExams: 0,
          upcomingExams: 0,
          completedExams: 0,
          resultsPublished: 0,
        },
        exams: [],
        results: [],
      };
    }

    const [exams, results] = await Promise.all([
      this.prisma.exam.findMany({
        where: {
          batchId: { in: batchIds },
          status: { not: 'CANCELLED' },
        },
        include: {
          course: { select: { id: true, code: true, title: true } },
          batch: { select: { id: true, batchCode: true, name: true } },
        },
        orderBy: { examDate: 'asc' },
      }),
      this.prisma.examResult.findMany({
        where: { studentId: student.id },
        include: {
          exam: {
            select: {
              id: true,
              title: true,
              examCode: true,
              examDate: true,
              maxMarks: true,
              passingMarks: true,
              course: { select: { code: true, title: true } },
              batch: { select: { batchCode: true, name: true } },
            },
          },
        },
        orderBy: { evaluatedAt: 'desc' },
      }),
    ]);

    const upcomingExams = exams.filter((e) => e.status === 'SCHEDULED' || e.status === 'IN_PROGRESS').length;
    const completedExams = exams.filter((e) => e.status === 'COMPLETED').length;

    return {
      status: 'ACTIVE',
      summary: {
        totalExams: exams.length,
        upcomingExams,
        completedExams,
        resultsPublished: results.length,
      },
      exams: exams.map((e) => ({
        id: e.id,
        title: e.title,
        examCode: e.examCode,
        examDate: e.examDate.toISOString(),
        startTime: e.startTime,
        durationMinutes: e.durationMinutes,
        maxMarks: e.maxMarks,
        passingMarks: e.passingMarks,
        roomNumber: e.roomNumber,
        status: e.status,
        course: e.course,
        batch: e.batch,
      })),
      results: results.map((r) => ({
        id: r.id,
        examId: r.examId,
        marksObtained: Number(r.marksObtained),
        percentage: Number(r.percentage),
        letterGrade: r.letterGrade,
        status: r.status,
        remarks: r.remarks || null,
        evaluatedAt: r.evaluatedAt.toISOString(),
        exam: r.exam
          ? {
              id: r.exam.id,
              title: r.exam.title,
              examCode: r.exam.examCode,
              examDate: r.exam.examDate.toISOString(),
              maxMarks: r.exam.maxMarks,
              passingMarks: r.exam.passingMarks,
              course: r.exam.course,
              batch: r.exam.batch,
            }
          : null,
      })),
    };
  }

  /**
   * 9. Fees, Invoices & Payment History.
   */
  async getFinances(actor: { userId: string; email: string; studentId?: string }) {
    const student = await this.resolveStudentProfile(actor);

    const invoices = await this.prisma.invoice.findMany({
      where: { studentId: student.id },
      include: {
        items: true,
        payments: {
          where: { status: 'CONFIRMED' },
        },
      },
      orderBy: { issueDate: 'desc' },
    });

    let totalInvoiced = 0;
    let totalPaid = 0;

    const formattedInvoices = invoices.map((inv) => {
      const tot = Number(inv.totalAmount);
      const paid = Number(inv.paidAmount);
      totalInvoiced += tot;
      totalPaid += paid;

      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        issueDate: inv.issueDate.toISOString(),
        dueDate: inv.dueDate.toISOString(),
        subtotal: Number(inv.subtotal),
        taxAmount: Number(inv.taxAmount),
        discountAmount: Number(inv.discountAmount),
        totalAmount: tot,
        paidAmount: paid,
        balanceAmount: Math.max(0, tot - paid),
        status: inv.status,
        currency: inv.currency,
        items: inv.items.map((it) => ({
          id: it.id,
          description: it.description,
          quantity: it.quantity,
          unitPrice: Number(it.unitPrice),
          amount: Number(it.amount),
        })),
        payments: inv.payments.map((p) => ({
          id: p.id,
          paymentNumber: p.paymentNumber,
          amount: Number(p.amount),
          method: p.method,
          paidAt: p.paidAt?.toISOString() || null,
        })),
      };
    });

    return {
      summary: {
        totalInvoiced,
        totalPaid,
        outstandingBalance: Math.max(0, totalInvoiced - totalPaid),
      },
      invoices: formattedInvoices,
    };
  }

  /**
   * 10. Notifications & Support.
   */
  async getNotifications(actor: { userId: string; email: string; studentId?: string }) {
    const notifications = await this.prisma.notification.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return {
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      supportNotice: {
        status: 'SCHEMA_PENDING',
        message: 'Direct helpdesk ticketing engine is pending schema activation. Please reach out to student.support@segacademy.com for assistance.',
      },
    };
  }

  /**
   * 11. Latest SEG Academy YouTube Videos (server-side fetch; no secrets exposed).
   */
  async getLatestYouTubeVideos() {
    const channelId = process.env.YOUTUBE_CHANNEL_ID || 'UC_x5XG1OV2P6uZZ5FSM9Ttw';
    try {
      const res = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
      );
      if (!res.ok) {
        return { videos: [] };
      }
      const xml = await res.text();
      const entries = xml.split('<entry>').slice(1, 13);
      const videos = entries
        .map((entry) => {
          const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
          const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
          const pubMatch = entry.match(/<published>([^<]+)<\/published>/);
          const id = idMatch?.[1]?.trim();
          if (!id) return null;
          return {
            id,
            title: titleMatch?.[1]?.trim() || 'SEG Academy Video',
            publishedAt: pubMatch?.[1]?.trim() || new Date().toISOString(),
            thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            url: `https://www.youtube.com/watch?v=${id}`,
          };
        })
        .filter(Boolean);
      return { videos };
    } catch {
      return { videos: [] };
    }
  }

  private youtubeCache: { videos: any[]; fetchedAt: number } | null = null;
  private readonly YOUTUBE_CHANNEL_ID = 'UCAszwUvP5flbubXBbyZJDCA';
  private readonly YOUTUBE_CACHE_TTL_MS = 20 * 60 * 1000;

  private parseIsoDurationSeconds(dur: string): number {
    const m = dur.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!m) return 0;
    return (
      Number(m[1] || 0) * 3600 +
      Number(m[2] || 0) * 60 +
      Number(m[3] || 0)
    );
  }

  /**
   * Conservative long-form filter:
   * When YOUTUBE_API_KEY is configured, scans the channel's uploads playlist
   * via YouTube Data API v3 and keeps only videos with contentDetails.duration > 180s.
   */
  private async fetchAllLongFormFromDataApi(apiKey: string): Promise<any[] | null> {
    try {
      const uploadsPlaylistId = `UU${this.YOUTUBE_CHANNEL_ID.slice(2)}`;
      const collectedIds: string[] = [];
      let pageToken = '';
      let pages = 0;

      while (pages < 5) {
        pages++;
        const plUrl =
          `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${uploadsPlaylistId}&maxResults=50` +
          (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '') +
          `&key=${encodeURIComponent(apiKey)}`;
        const plRes = await fetch(plUrl, { signal: AbortSignal.timeout(6000) });
        if (!plRes.ok) break;
        const plData: any = await plRes.json();
        for (const item of plData?.items || []) {
          const vid = item?.contentDetails?.videoId;
          if (vid) collectedIds.push(vid);
        }
        pageToken = plData?.nextPageToken || '';
        if (!pageToken) break;
      }

      if (collectedIds.length === 0) return null;

      const uniqueIds = [...new Set(collectedIds)];
      const longForm: any[] = [];

      for (let i = 0; i < uniqueIds.length; i += 50) {
        const batch = uniqueIds.slice(i, i + 50);
        const vUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=${encodeURIComponent(batch.join(','))}&key=${encodeURIComponent(apiKey)}`;
        const vRes = await fetch(vUrl, { signal: AbortSignal.timeout(6000) });
        if (!vRes.ok) continue;
        const vData: any = await vRes.json();
        for (const item of vData?.items || []) {
          const secs = this.parseIsoDurationSeconds(
            item?.contentDetails?.duration || '',
          );
          // Conservative long-form filter: strictly > 180 seconds
          if (secs > 180) {
            longForm.push({
              id: item.id,
              title: item?.snippet?.title || 'SEG Academy Video',
              publishedAt:
                item?.snippet?.publishedAt || new Date().toISOString(),
              durationSeconds: secs,
              thumbnailUrl:
                item?.snippet?.thumbnails?.high?.url ||
                `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
              url: `https://www.youtube.com/watch?v=${item.id}`,
            });
          }
        }
      }

      return longForm.sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
      );
    } catch {
      return null;
    }
  }

  private async filterLongFormVideos(videos: any[]): Promise<any[]> {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (apiKey && videos.length > 0) {
      try {
        const ids = videos.map((v) => v.id).join(',');
        const url = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(ids)}&key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (res.ok) {
          const data: any = await res.json();
          const longFormIds = new Set<string>();
          for (const item of data?.items || []) {
            const dur = item?.contentDetails?.duration || '';
            const m = dur.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
            if (m) {
              const secs =
                (Number(m[1] || 0) * 3600) +
                (Number(m[2] || 0) * 60) +
                Number(m[3] || 0);
              if (secs > 180) longFormIds.add(item.id);
            }
          }
          return videos.filter((v) => longFormIds.has(v.id));
        }
      } catch {
        // Fall through to official /shorts/ redirect check
      }
    }

    const checks = await Promise.all(
      videos.map(async (v) => {
        try {
          const res = await fetch(`https://www.youtube.com/shorts/${v.id}`, {
            method: 'HEAD',
            redirect: 'manual',
            signal: AbortSignal.timeout(4000),
          });
          // YouTube returns 303 redirect to /watch for regular long-form videos, 200 for Shorts
          const isLongForm = res.status >= 300 && res.status < 400;
          return isLongForm ? v : null;
        } catch {
          return null;
        }
      }),
    );
    return checks.filter(Boolean);
  }

  async getLatestYoutubeVideos(page = 1, limit = 15) {
    const now = Date.now();
    if (
      !this.youtubeCache ||
      now - this.youtubeCache.fetchedAt > this.YOUTUBE_CACHE_TTL_MS
    ) {
      try {
        const apiKey = process.env.YOUTUBE_API_KEY;
        if (apiKey) {
          const apiVideos = await this.fetchAllLongFormFromDataApi(apiKey);
          if (apiVideos && apiVideos.length > 0) {
            this.youtubeCache = { videos: apiVideos, fetchedAt: now };
          }
        }

        if (!this.youtubeCache || now - this.youtubeCache.fetchedAt > this.YOUTUBE_CACHE_TTL_MS) {
          const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${this.YOUTUBE_CHANNEL_ID}`;
        const res = await fetch(rssUrl, { signal: AbortSignal.timeout(6000) });
        if (res.ok) {
          const xml = await res.text();
          const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
          const seen = new Set<string>();
          const parsed = entries
            .map((m) => {
              const block = m[1];
              const id = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
              if (!id || seen.has(id)) return null;
              seen.add(id);
              const rawTitle =
                block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ||
                'SEG Academy Video';
              const title = rawTitle
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'");
              const publishedAt =
                block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ||
                new Date().toISOString();
              return {
                id,
                title,
                publishedAt,
                thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
                url: `https://www.youtube.com/watch?v=${id}`,
              };
            })
            .filter(Boolean)
            .sort(
              (a: any, b: any) =>
                new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
            );
          const longFormOnly = await this.filterLongFormVideos(parsed);
          this.youtubeCache = { videos: longFormOnly, fetchedAt: now };
        }
        }
      } catch {
        // Keep last successfully cached videos if YouTube is temporarily unavailable
      }
    }

    const all = this.youtubeCache?.videos || [];
    const total = all.length;
    const start = (page - 1) * limit;
    const items = all.slice(start, start + limit);
    return {
      channelId: this.YOUTUBE_CHANNEL_ID,
      total,
      page,
      limit,
      hasMore: start + limit < total,
      videos: items,
    };
  }
}
