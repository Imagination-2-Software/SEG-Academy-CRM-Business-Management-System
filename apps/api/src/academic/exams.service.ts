import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateExamDto,
  UpdateExamDto,
  CancelExamDto,
  QueryExamsDto,
} from './dto/exam.dto';
import { AuthenticatedUser } from '../auth';
import { Prisma, ExamStatus } from '@seg/database';

export const EXAM_INCLUDE_RELATIONS = {
  course: {
    select: {
      id: true,
      code: true,
      title: true,
      durationWeeks: true,
      isActive: true,
    },
  },
  batch: {
    select: {
      id: true,
      batchCode: true,
      name: true,
      startDate: true,
      endDate: true,
      capacity: true,
      status: true,
      instructorId: true,
    },
  },
  invigilator: {
    select: {
      id: true,
      employeeCode: true,
      jobTitle: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  },
  _count: {
    select: {
      results: true,
    },
  },
} as const;

@Injectable()
export class ExamsService {
  private readonly logger = new Logger(ExamsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Converts 24-hr time string "HH:mm" to total minutes elapsed from midnight.
   */
  private parseTimeToMinutes(timeStr: string): number {
    const parts = timeStr.trim().split(':');
    if (parts.length !== 2) {
      throw new BadRequestException(
        `Invalid time format "${timeStr}". Expected HH:mm 24-hour format.`,
      );
    }
    const hours = parseInt(parts[0], 10);
    const minutes = parseInt(parts[1], 10);
    if (
      isNaN(hours) ||
      isNaN(minutes) ||
      hours < 0 ||
      hours > 23 ||
      minutes < 0 ||
      minutes > 59
    ) {
      throw new BadRequestException(
        `Invalid time components in "${timeStr}". Hours must be 00-23 and minutes 00-59.`,
      );
    }
    return hours * 60 + minutes;
  }

  /**
   * Generates UTC calendar day boundaries for date-matching queries.
   */
  private getCalendarDayRange(dateInput: string | Date): {
    startOfDay: Date;
    endOfDay: Date;
  } {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) {
      throw new BadRequestException(
        `Invalid examination date string "${dateInput}".`,
      );
    }
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const date = d.getUTCDate();
    const startOfDay = new Date(Date.UTC(year, month, date, 0, 0, 0, 0));
    const endOfDay = new Date(Date.UTC(year, month, date, 23, 59, 59, 999));
    return { startOfDay, endOfDay };
  }

  /**
   * Validates score limits and passing threshold.
   */
  private validateMarks(maxMarks: number, passingMarks: number): void {
    if (maxMarks < 1) {
      throw new BadRequestException('Maximum marks must be at least 1.');
    }
    if (passingMarks < 1) {
      throw new BadRequestException('Passing marks must be at least 1.');
    }
    if (passingMarks > maxMarks) {
      throw new BadRequestException(
        `Invalid grading criteria: Passing marks (${passingMarks}) cannot exceed maximum marks (${maxMarks}).`,
      );
    }
  }

  /**
   * Validates allowable examination state machine transitions.
   */
  private validateStatusTransition(
    currentStatus: ExamStatus,
    nextStatus: ExamStatus,
  ): void {
    if (currentStatus === nextStatus) return;

    if (currentStatus === ExamStatus.COMPLETED) {
      throw new BadRequestException(
        'Cannot alter examination: The examination has already been COMPLETED and archived.',
      );
    }

    if (currentStatus === ExamStatus.CANCELLED) {
      throw new BadRequestException(
        'Cannot alter examination: The examination has already been CANCELLED.',
      );
    }

    const allowedTransitions: Record<ExamStatus, ExamStatus[]> = {
      [ExamStatus.SCHEDULED]: [ExamStatus.IN_PROGRESS, ExamStatus.CANCELLED],
      [ExamStatus.IN_PROGRESS]: [ExamStatus.COMPLETED, ExamStatus.CANCELLED],
      [ExamStatus.COMPLETED]: [],
      [ExamStatus.CANCELLED]: [],
    };

    const permitted = allowedTransitions[currentStatus] || [];
    if (!permitted.includes(nextStatus)) {
      throw new BadRequestException(
        `Invalid status transition from "${currentStatus}" to "${nextStatus}". Permitted transitions: [${permitted.join(', ')}].`,
      );
    }
  }

  /**
   * Verifies batch and course relational integrity.
   */
  private async validateBatchAndCourse(
    tx: Prisma.TransactionClient,
    batchId: string,
    courseId: string,
  ) {
    const [course, batch] = await Promise.all([
      tx.course.findUnique({
        where: { id: courseId },
        select: { id: true, code: true, title: true, isActive: true },
      }),
      tx.batch.findUnique({
        where: { id: batchId },
        select: {
          id: true,
          batchCode: true,
          name: true,
          courseId: true,
          status: true,
        },
      }),
    ]);

    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found.`);
    }

    if (!batch) {
      throw new NotFoundException(`Batch with ID "${batchId}" not found.`);
    }

    if (batch.courseId !== courseId) {
      throw new BadRequestException(
        `Batch integrity violation: Batch "${batch.name || batch.batchCode}" (ID: ${batchId}) does not belong to Course "${course.title}" (ID: ${courseId}).`,
      );
    }

    return { course, batch };
  }

  /**
   * Verifies invigilator eligibility: must be active staff member without exit date.
   */
  private async validateInvigilatorEligibility(
    tx: Prisma.TransactionClient,
    invigilatorId: string,
  ) {
    const invigilator = await tx.profileEmployee.findUnique({
      where: { id: invigilatorId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            status: true,
          },
        },
      },
    });

    if (!invigilator) {
      throw new NotFoundException(
        `Invigilator/Employee with ID "${invigilatorId}" not found.`,
      );
    }

    if (invigilator.exitDate && new Date(invigilator.exitDate) <= new Date()) {
      throw new BadRequestException(
        `Assigned invigilator "${invigilator.user.fullName}" is no longer actively employed (exit date recorded).`,
      );
    }

    if (invigilator.user.status !== 'ACTIVE') {
      throw new BadRequestException(
        `Assigned invigilator "${invigilator.user.fullName}" has an inactive user account status (${invigilator.user.status}).`,
      );
    }

    return invigilator;
  }

  /**
   * Concurrency-safe collision detection for examinations on the same calendar day:
   * 1. Batch examination overlap
   * 2. Room booking overlap
   * 3. Invigilator assignment overlap
   */
  private async checkExamCollisions(
    tx: Prisma.TransactionClient,
    params: {
      excludeId?: string;
      batchId: string;
      invigilatorId?: string | null;
      roomNumber: string;
      examDate: Date;
      startTime: string;
      durationMinutes: number;
    },
  ): Promise<void> {
    const { startOfDay, endOfDay } = this.getCalendarDayRange(params.examDate);
    const newStart = this.parseTimeToMinutes(params.startTime);
    const newEnd = newStart + params.durationMinutes;

    const orConditions: Prisma.ExamWhereInput[] = [
      { batchId: params.batchId },
      { roomNumber: { equals: params.roomNumber, mode: 'insensitive' } },
    ];

    if (params.invigilatorId) {
      orConditions.push({ invigilatorId: params.invigilatorId });
    }

    const where: Prisma.ExamWhereInput = {
      examDate: { gte: startOfDay, lte: endOfDay },
      status: { not: ExamStatus.CANCELLED },
      OR: orConditions,
    };

    if (params.excludeId) {
      where.id = { not: params.excludeId };
    }

    const candidates = await tx.exam.findMany({
      where,
      include: {
        batch: { select: { batchCode: true, name: true } },
        invigilator: { select: { user: { select: { fullName: true } } } },
      },
    });

    for (const cand of candidates) {
      const candStart = this.parseTimeToMinutes(cand.startTime);
      const candEnd = candStart + cand.durationMinutes;

      // Overlap condition: candStart < newEnd && newStart < candEnd
      const overlaps = candStart < newEnd && newStart < candEnd;
      if (!overlaps) continue;

      // 1. Batch collision
      if (cand.batchId === params.batchId) {
        throw new ConflictException(
          `Batch examination collision: Batch "${cand.batch.name || cand.batch.batchCode}" already has an examination ("${cand.title}") scheduled on this date from ${cand.startTime} (${cand.durationMinutes} mins).`,
        );
      }

      // 2. Room collision
      if (
        cand.roomNumber.trim().toLowerCase() ===
        params.roomNumber.trim().toLowerCase()
      ) {
        throw new ConflictException(
          `Room booking collision: Room "${params.roomNumber}" is already booked on this date from ${cand.startTime} (${cand.durationMinutes} mins) for exam "${cand.title}".`,
        );
      }

      // 3. Invigilator collision
      if (
        params.invigilatorId &&
        cand.invigilatorId === params.invigilatorId
      ) {
        const invigilatorName =
          cand.invigilator?.user?.fullName || 'Assigned staff';
        throw new ConflictException(
          `Invigilator collision: ${invigilatorName} is already assigned to invigilate exam "${cand.title}" on this date from ${cand.startTime} (${cand.durationMinutes} mins).`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC CRUD OPERATIONS
  // ---------------------------------------------------------------------------

  /**
   * Schedule a new examination with validation, conflict checks, and audit logging.
   */
  async create(
    dto: CreateExamDto,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const duration = dto.durationMinutes ?? 120;
    const maxMarks = dto.maxMarks ?? 100;
    const passingMarks = dto.passingMarks ?? 40;

    this.parseTimeToMinutes(dto.startTime);
    this.validateMarks(maxMarks, passingMarks);

    const parsedExamDate = new Date(dto.examDate);
    if (isNaN(parsedExamDate.getTime())) {
      throw new BadRequestException('examDate must be a valid ISO date string.');
    }

    const exam = await this.prisma.$transaction(async (tx) => {
      // 1. Validate course & batch
      const { batch } = await this.validateBatchAndCourse(
        tx,
        dto.batchId,
        dto.courseId,
      );

      // 2. Validate invigilator if provided
      if (dto.invigilatorId) {
        await this.validateInvigilatorEligibility(tx, dto.invigilatorId);
      }

      // 3. Check exam code uniqueness or auto-generate
      let normalizedCode: string;
      if (dto.examCode && dto.examCode.trim()) {
        normalizedCode = dto.examCode.trim().toUpperCase();
        const existing = await tx.exam.findUnique({
          where: { examCode: normalizedCode },
        });
        if (existing) {
          throw new ConflictException(
            `Examination code "${normalizedCode}" is already in use.`,
          );
        }
      } else {
        const datePrefix = parsedExamDate.toISOString().slice(0, 10).replace(/-/g, '');
        const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
        normalizedCode = `EXM-${batch.batchCode}-${datePrefix}-${randomSuffix}`;
      }

      // 4. Validate collisions
      await this.checkExamCollisions(tx, {
        batchId: dto.batchId,
        invigilatorId: dto.invigilatorId,
        roomNumber: dto.roomNumber,
        examDate: parsedExamDate,
        startTime: dto.startTime,
        durationMinutes: duration,
      });

      // 5. Create record
      return tx.exam.create({
        data: {
          title: dto.title.trim(),
          examCode: normalizedCode,
          courseId: dto.courseId,
          batchId: dto.batchId,
          examDate: parsedExamDate,
          startTime: dto.startTime.trim(),
          durationMinutes: duration,
          maxMarks,
          passingMarks,
          roomNumber: dto.roomNumber.trim(),
          invigilatorId: dto.invigilatorId || null,
          status: dto.status ?? ExamStatus.SCHEDULED,
        },
        include: EXAM_INCLUDE_RELATIONS,
      });
    });

    await this.auditService.log({
      action: 'EXAM_CREATED',
      resource: 'Exam',
      resourceId: exam.id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        examId: exam.id,
        examCode: exam.examCode,
        title: exam.title,
        batchId: exam.batchId,
        courseId: exam.courseId,
        examDate: exam.examDate,
        startTime: exam.startTime,
        durationMinutes: exam.durationMinutes,
        roomNumber: exam.roomNumber,
        maxMarks: exam.maxMarks,
        passingMarks: exam.passingMarks,
        status: exam.status,
      },
    });

    return exam;
  }

  /**
   * List and filter examinations with pagination and search.
   */
  async findAll(query: QueryExamsDto, actor?: AuthenticatedUser) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ExamWhereInput = {};

    if (query.courseId) {
      where.courseId = query.courseId;
    }
    if (query.batchId) {
      where.batchId = query.batchId;
    }
    if (query.invigilatorId) {
      where.invigilatorId = query.invigilatorId;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.roomNumber) {
      where.roomNumber = {
        contains: query.roomNumber.trim(),
        mode: 'insensitive',
      };
    }

    // Date filtering
    if (query.examDate) {
      const { startOfDay, endOfDay } = this.getCalendarDayRange(query.examDate);
      where.examDate = { gte: startOfDay, lte: endOfDay };
    } else if (query.startDate || query.endDate) {
      where.examDate = {};
      if (query.startDate) {
        const { startOfDay } = this.getCalendarDayRange(query.startDate);
        where.examDate.gte = startOfDay;
      }
      if (query.endDate) {
        const { endOfDay } = this.getCalendarDayRange(query.endDate);
        where.examDate.lte = endOfDay;
      }
    }

    // Role-based visibility scoping for Trainer Faculty
    if (actor && actor.roles.includes('TRAINER_FACULTY')) {
      const isAdminOrSuper =
        actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
        actor.roles.includes('ADMIN');
      if (!isAdminOrSuper) {
        let actorEmployeeId = actor.employeeId;
        if (!actorEmployeeId) {
          const emp = await this.prisma.profileEmployee.findUnique({
            where: { userId: actor.userId },
            select: { id: true },
          });
          actorEmployeeId = emp?.id;
        }

        // Trainer can view exams where they are invigilator OR instructor of the batch
        if (actorEmployeeId) {
          where.OR = [
            { invigilatorId: actorEmployeeId },
            { batch: { instructorId: actorEmployeeId } },
          ];
        }
      }
    }

    // Free text search
    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      const searchConditions: Prisma.ExamWhereInput[] = [
        { title: { contains: term, mode: 'insensitive' } },
        { examCode: { contains: term, mode: 'insensitive' } },
        { roomNumber: { contains: term, mode: 'insensitive' } },
        { course: { code: { contains: term, mode: 'insensitive' } } },
        { course: { title: { contains: term, mode: 'insensitive' } } },
        { batch: { batchCode: { contains: term, mode: 'insensitive' } } },
        { batch: { name: { contains: term, mode: 'insensitive' } } },
      ];

      if (where.OR) {
        where.AND = [{ OR: searchConditions }];
      } else {
        where.OR = searchConditions;
      }
    }

    const [total, exams] = await Promise.all([
      this.prisma.exam.count({ where }),
      this.prisma.exam.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
        include: EXAM_INCLUDE_RELATIONS,
      }),
    ]);

    return {
      data: exams,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Find single examination by ID with authorization verification.
   */
  async findOne(id: string, actor?: AuthenticatedUser) {
    const exam = await this.prisma.exam.findUnique({
      where: { id },
      include: EXAM_INCLUDE_RELATIONS,
    });

    if (!exam) {
      throw new NotFoundException(`Examination with ID "${id}" not found.`);
    }

    // Trainer Faculty authorization check
    if (actor && actor.roles.includes('TRAINER_FACULTY')) {
      const isAdminOrSuper =
        actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
        actor.roles.includes('ADMIN');
      if (!isAdminOrSuper) {
        let actorEmployeeId = actor.employeeId;
        if (!actorEmployeeId) {
          const emp = await this.prisma.profileEmployee.findUnique({
            where: { userId: actor.userId },
            select: { id: true },
          });
          actorEmployeeId = emp?.id;
        }

        const isInvigilator =
          exam.invigilatorId && exam.invigilatorId === actorEmployeeId;
        const isBatchInstructor =
          exam.batch.instructorId && exam.batch.instructorId === actorEmployeeId;

        if (!isInvigilator && !isBatchInstructor) {
          throw new ForbiddenException(
            'Faculty trainers are only authorized to view examinations for their assigned cohorts or invigilator duties.',
          );
        }
      }
    }

    return exam;
  }

  /**
   * Update examination details with safety guards, conflict detection, and audit logging.
   */
  async update(
    id: string,
    dto: UpdateExamDto,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.exam.findUnique({
      where: { id },
      include: EXAM_INCLUDE_RELATIONS,
    });

    if (!existing) {
      throw new NotFoundException(`Examination with ID "${id}" not found.`);
    }

    // Block modifications of COMPLETED or CANCELLED exams
    if (existing.status === ExamStatus.COMPLETED) {
      throw new BadRequestException(
        'Cannot modify an examination that has already been marked as COMPLETED.',
      );
    }
    if (existing.status === ExamStatus.CANCELLED) {
      throw new BadRequestException(
        'Cannot modify an examination that has already been CANCELLED.',
      );
    }

    // Validate status transition if status is being updated
    if (dto.status) {
      this.validateStatusTransition(existing.status, dto.status);
    }

    // Resolve target values
    const targetBatchId = dto.batchId ?? existing.batchId;
    const targetCourseId = dto.courseId ?? existing.courseId;
    const targetExamDate = dto.examDate ? new Date(dto.examDate) : existing.examDate;
    const targetStartTime = dto.startTime ?? existing.startTime;
    const targetDuration = dto.durationMinutes ?? existing.durationMinutes;
    const targetMaxMarks = dto.maxMarks ?? existing.maxMarks;
    const targetPassingMarks = dto.passingMarks ?? existing.passingMarks;
    const targetRoomNumber = dto.roomNumber ?? existing.roomNumber;
    const targetInvigilatorId =
      dto.invigilatorId !== undefined ? dto.invigilatorId : existing.invigilatorId;

    this.parseTimeToMinutes(targetStartTime);
    this.validateMarks(targetMaxMarks, targetPassingMarks);

    const updated = await this.prisma.$transaction(async (tx) => {
      // 1. Validate course & batch if either modified
      if (dto.batchId || dto.courseId) {
        await this.validateBatchAndCourse(tx, targetBatchId, targetCourseId);
      }

      // 2. Validate invigilator if modified or assigned
      if (targetInvigilatorId && targetInvigilatorId !== existing.invigilatorId) {
        await this.validateInvigilatorEligibility(tx, targetInvigilatorId);
      }

      // 3. Validate examCode uniqueness if modified
      if (dto.examCode && dto.examCode.trim()) {
        const normalizedCode = dto.examCode.trim().toUpperCase();
        if (normalizedCode !== existing.examCode) {
          const duplicate = await tx.exam.findUnique({
            where: { examCode: normalizedCode },
          });
          if (duplicate) {
            throw new ConflictException(
              `Examination code "${normalizedCode}" is already in use.`,
            );
          }
        }
      }

      // 4. Check collisions if schedule attributes changed and exam is not cancelled
      const nextStatus = dto.status ?? existing.status;
      if (nextStatus !== ExamStatus.CANCELLED) {
        await this.checkExamCollisions(tx, {
          excludeId: id,
          batchId: targetBatchId,
          invigilatorId: targetInvigilatorId,
          roomNumber: targetRoomNumber,
          examDate: targetExamDate,
          startTime: targetStartTime,
          durationMinutes: targetDuration,
        });
      }

      // 5. Update record
      return tx.exam.update({
        where: { id },
        data: {
          title: dto.title ? dto.title.trim() : undefined,
          examCode: dto.examCode ? dto.examCode.trim().toUpperCase() : undefined,
          courseId: dto.courseId,
          batchId: dto.batchId,
          examDate: dto.examDate ? new Date(dto.examDate) : undefined,
          startTime: dto.startTime ? dto.startTime.trim() : undefined,
          durationMinutes: dto.durationMinutes,
          maxMarks: dto.maxMarks,
          passingMarks: dto.passingMarks,
          roomNumber: dto.roomNumber ? dto.roomNumber.trim() : undefined,
          invigilatorId:
            dto.invigilatorId !== undefined ? dto.invigilatorId : undefined,
          status: dto.status,
        },
        include: EXAM_INCLUDE_RELATIONS,
      });
    });

    await this.auditService.log({
      action: 'EXAM_UPDATED',
      resource: 'Exam',
      resourceId: updated.id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        examId: updated.id,
        modifiedFields: Object.keys(dto),
        title: updated.title,
        status: updated.status,
        examDate: updated.examDate,
        startTime: updated.startTime,
      },
    });

    return updated;
  }

  /**
   * Cancel an examination safely with audit logging and rationale capture.
   */
  async cancel(
    id: string,
    dto: CancelExamDto,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.exam.findUnique({
      where: { id },
      include: {
        batch: { select: { batchCode: true, name: true } },
        course: { select: { code: true, title: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Examination with ID "${id}" not found.`);
    }

    if (existing.status === ExamStatus.COMPLETED) {
      throw new BadRequestException(
        'Cannot cancel an examination that has already been marked as COMPLETED.',
      );
    }

    if (existing.status === ExamStatus.CANCELLED) {
      throw new BadRequestException(
        'Examination has already been cancelled.',
      );
    }

    const cancelledExam = await this.prisma.exam.update({
      where: { id },
      data: {
        status: ExamStatus.CANCELLED,
      },
      include: EXAM_INCLUDE_RELATIONS,
    });

    await this.auditService.log({
      action: 'EXAM_CANCELLED',
      resource: 'Exam',
      resourceId: id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        examId: id,
        examCode: existing.examCode,
        title: existing.title,
        batchCode: existing.batch.batchCode,
        courseCode: existing.course.code,
        reason: dto.reason || 'No cancellation reason provided',
      },
    });

    return {
      success: true,
      message: `Examination "${existing.title}" (${existing.examCode}) has been successfully cancelled.`,
      exam: cancelledExam,
    };
  }
}
