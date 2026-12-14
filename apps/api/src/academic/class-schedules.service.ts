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
  CreateClassScheduleDto,
  UpdateClassScheduleDto,
  QueryClassSchedulesDto,
} from './dto/class-schedule.dto';
import { AuthenticatedUser } from '../auth';
import { Prisma, DayOfWeek } from '@seg/database';

export const SCHEDULE_INCLUDE_RELATIONS = {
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
    },
  },
  instructor: {
    select: {
      id: true,
      employeeCode: true,
      jobTitle: true,
      employmentType: true,
      exitDate: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
        },
      },
    },
  },
} as const;

@Injectable()
export class ClassSchedulesService {
  private readonly logger = new Logger(ClassSchedulesService.name);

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
   * Validates that endTime is strictly after startTime.
   */
  private validateTimeSequence(startTime: string, endTime: string): void {
    const startMin = this.parseTimeToMinutes(startTime);
    const endMin = this.parseTimeToMinutes(endTime);

    if (endMin <= startMin) {
      throw new BadRequestException(
        `Invalid session interval: endTime (${endTime}) must be strictly after startTime (${startTime}).`,
      );
    }
  }

  /**
   * Verifies batch existence and confirms it belongs to the given courseId.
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
        select: { id: true, batchCode: true, name: true, courseId: true, status: true },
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
   * Verifies trainer eligibility: active employment, not exited, and active user account.
   */
  private async validateTrainerEligibility(
    tx: Prisma.TransactionClient,
    instructorId: string,
  ) {
    const instructor = await tx.profileEmployee.findUnique({
      where: { id: instructorId },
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

    if (!instructor) {
      throw new NotFoundException(`Trainer/Employee with ID "${instructorId}" not found.`);
    }

    if (instructor.exitDate && new Date(instructor.exitDate) <= new Date()) {
      throw new BadRequestException(
        `Assigned trainer "${instructor.user.fullName}" is no longer actively employed (exit date: ${new Date(instructor.exitDate).toISOString().split('T')[0]}).`,
      );
    }

    if (instructor.user.status !== 'ACTIVE') {
      throw new BadRequestException(
        `Assigned trainer "${instructor.user.fullName}" has an inactive user account status (${instructor.user.status}).`,
      );
    }

    return instructor;
  }

  /**
   * Checks for overlapping sessions on the same weekday:
   * 1. Batch schedule collision
   * 2. Trainer schedule collision
   * 3. Classroom booking collision
   */
  private async checkCollisions(
    tx: Prisma.TransactionClient,
    params: {
      excludeId?: string;
      batchId: string;
      instructorId?: string | null;
      roomNumber: string;
      building?: string | null;
      dayOfWeek: DayOfWeek;
      startTime: string;
      endTime: string;
    },
  ): Promise<void> {
    const newStart = this.parseTimeToMinutes(params.startTime);
    const newEnd = this.parseTimeToMinutes(params.endTime);

    // Fetch active candidates for the same day of week
    const orConditions: Prisma.ClassScheduleWhereInput[] = [
      { batchId: params.batchId },
      { roomNumber: { equals: params.roomNumber, mode: 'insensitive' } },
    ];

    if (params.instructorId) {
      orConditions.push({ instructorId: params.instructorId });
    }

    const where: Prisma.ClassScheduleWhereInput = {
      dayOfWeek: params.dayOfWeek,
      isActive: true,
      OR: orConditions,
    };

    if (params.excludeId) {
      where.id = { not: params.excludeId };
    }

    const existingCandidates = await tx.classSchedule.findMany({
      where,
      include: {
        batch: { select: { name: true, batchCode: true } },
        instructor: { select: { user: { select: { fullName: true } } } },
      },
    });

    for (const item of existingCandidates) {
      const itemStart = this.parseTimeToMinutes(item.startTime);
      const itemEnd = this.parseTimeToMinutes(item.endTime);

      // Overlap condition: itemStart < newEnd && newStart < itemEnd
      const overlaps = itemStart < newEnd && newStart < itemEnd;
      if (!overlaps) continue;

      // 1. Batch collision check
      if (item.batchId === params.batchId) {
        throw new ConflictException(
          `Batch scheduling collision: Batch "${item.batch.name || item.batch.batchCode}" already has a session scheduled on ${params.dayOfWeek} from ${item.startTime} to ${item.endTime}.`,
        );
      }

      // 2. Instructor collision check
      if (params.instructorId && item.instructorId === params.instructorId) {
        const trainerName = item.instructor?.user?.fullName || 'Assigned instructor';
        throw new ConflictException(
          `Trainer scheduling collision: ${trainerName} is already assigned to a session on ${params.dayOfWeek} from ${item.startTime} to ${item.endTime}.`,
        );
      }

      // 3. Room collision check
      const roomMatch = item.roomNumber.trim().toLowerCase() === params.roomNumber.trim().toLowerCase();
      const buildingMatch =
        !params.building ||
        !item.building ||
        params.building.trim().toLowerCase() === item.building.trim().toLowerCase();

      if (roomMatch && buildingMatch) {
        const buildingStr = item.building ? ` in ${item.building}` : '';
        throw new ConflictException(
          `Classroom booking collision: Room "${params.roomNumber}"${buildingStr} is already reserved on ${params.dayOfWeek} from ${item.startTime} to ${item.endTime}.`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC CRUD OPERATIONS
  // ---------------------------------------------------------------------------

  /**
   * Create a new class schedule offering with conflict checks and audit logging.
   */
  async create(
    dto: CreateClassScheduleDto,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    this.validateTimeSequence(dto.startTime, dto.endTime);

    const schedule = await this.prisma.$transaction(async (tx) => {
      // 1. Verify batch and course consistency
      await this.validateBatchAndCourse(tx, dto.batchId, dto.courseId);

      // 2. Verify trainer if assigned
      if (dto.instructorId) {
        await this.validateTrainerEligibility(tx, dto.instructorId);
      }

      // 3. Validate collisions
      await this.checkCollisions(tx, {
        batchId: dto.batchId,
        instructorId: dto.instructorId,
        roomNumber: dto.roomNumber,
        building: dto.building,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
      });

      // 4. Create record
      return tx.classSchedule.create({
        data: {
          batchId: dto.batchId,
          courseId: dto.courseId,
          instructorId: dto.instructorId || null,
          dayOfWeek: dto.dayOfWeek,
          startTime: dto.startTime.trim(),
          endTime: dto.endTime.trim(),
          roomNumber: dto.roomNumber.trim(),
          building: dto.building?.trim() || null,
          sessionType: dto.sessionType,
          isActive: dto.isActive !== undefined ? dto.isActive : true,
        },
        include: SCHEDULE_INCLUDE_RELATIONS,
      });
    });

    await this.auditService.log({
      action: 'CLASS_SCHEDULE_CREATED',
      resource: 'ClassSchedule',
      resourceId: schedule.id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        scheduleId: schedule.id,
        batchId: schedule.batchId,
        courseId: schedule.courseId,
        instructorId: schedule.instructorId,
        dayOfWeek: schedule.dayOfWeek,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        roomNumber: schedule.roomNumber,
        sessionType: schedule.sessionType,
      },
    });

    return schedule;
  }

  /**
   * List and filter class schedules with pagination and rich search.
   */
  async findAll(query: QueryClassSchedulesDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ClassScheduleWhereInput = {};

    if (query.batchId) {
      where.batchId = query.batchId;
    }
    if (query.courseId) {
      where.courseId = query.courseId;
    }
    if (query.instructorId) {
      where.instructorId = query.instructorId;
    }
    if (query.dayOfWeek) {
      where.dayOfWeek = query.dayOfWeek;
    }
    if (query.sessionType) {
      where.sessionType = query.sessionType;
    }
    if (query.roomNumber) {
      where.roomNumber = { contains: query.roomNumber.trim(), mode: 'insensitive' };
    }
    if (query.building) {
      where.building = { contains: query.building.trim(), mode: 'insensitive' };
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.OR = [
        { roomNumber: { contains: term, mode: 'insensitive' } },
        { building: { contains: term, mode: 'insensitive' } },
        { batch: { batchCode: { contains: term, mode: 'insensitive' } } },
        { batch: { name: { contains: term, mode: 'insensitive' } } },
        { course: { code: { contains: term, mode: 'insensitive' } } },
        { course: { title: { contains: term, mode: 'insensitive' } } },
        {
          instructor: {
            user: {
              fullName: { contains: term, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    const [total, schedules] = await Promise.all([
      this.prisma.classSchedule.count({ where }),
      this.prisma.classSchedule.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        include: SCHEDULE_INCLUDE_RELATIONS,
      }),
    ]);

    return {
      data: schedules,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Find single class schedule by ID.
   */
  async findOne(id: string) {
    const schedule = await this.prisma.classSchedule.findUnique({
      where: { id },
      include: SCHEDULE_INCLUDE_RELATIONS,
    });

    if (!schedule) {
      throw new NotFoundException(`Class schedule with ID "${id}" not found.`);
    }

    return schedule;
  }

  /**
   * Update an existing class schedule with authorization validation and conflict detection.
   */
  async update(
    id: string,
    dto: UpdateClassScheduleDto,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.classSchedule.findUnique({
      where: { id },
      include: SCHEDULE_INCLUDE_RELATIONS,
    });

    if (!existing) {
      throw new NotFoundException(`Class schedule with ID "${id}" not found.`);
    }

    // Role-based authorization for updates:
    const isSuperOrAdmin =
      actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles.includes('ADMIN');

    if (!isSuperOrAdmin) {
      if (actor.roles.includes('TRAINER_FACULTY')) {
        let actorEmployeeId = actor.employeeId;
        if (!actorEmployeeId) {
          const emp = await this.prisma.profileEmployee.findUnique({
            where: { userId: actor.userId },
            select: { id: true },
          });
          actorEmployeeId = emp?.id;
        }

        if (!existing.instructorId || existing.instructorId !== actorEmployeeId) {
          throw new ForbiddenException(
            'Faculty trainers are only authorized to modify their own assigned class schedules.',
          );
        }

        // Trainer cannot reassign instructor
        if (dto.instructorId !== undefined && dto.instructorId !== existing.instructorId) {
          throw new ForbiddenException(
            'Faculty trainers are not authorized to reassign the instructor of a schedule.',
          );
        }
      } else {
        throw new ForbiddenException(
          'Insufficient permissions to modify class schedule configurations.',
        );
      }
    }

    // Determine target values
    const targetBatchId = dto.batchId ?? existing.batchId;
    const targetCourseId = dto.courseId ?? existing.courseId;
    const targetDayOfWeek = dto.dayOfWeek ?? existing.dayOfWeek;
    const targetStartTime = dto.startTime ?? existing.startTime;
    const targetEndTime = dto.endTime ?? existing.endTime;
    const targetRoomNumber = dto.roomNumber ?? existing.roomNumber;
    const targetBuilding = dto.building !== undefined ? dto.building : existing.building;
    const targetInstructorId =
      dto.instructorId !== undefined ? dto.instructorId : existing.instructorId;
    const targetIsActive = dto.isActive !== undefined ? dto.isActive : existing.isActive;

    // Validate time sequence
    this.validateTimeSequence(targetStartTime, targetEndTime);

    const updated = await this.prisma.$transaction(async (tx) => {
      // 1. Validate batch and course if either modified
      if (dto.batchId || dto.courseId) {
        await this.validateBatchAndCourse(tx, targetBatchId, targetCourseId);
      }

      // 2. Validate trainer if modified or provided
      if (targetInstructorId && targetInstructorId !== existing.instructorId) {
        await this.validateTrainerEligibility(tx, targetInstructorId);
      }

      // 3. Check collisions if schedule is active and relevant fields changed
      if (targetIsActive) {
        await this.checkCollisions(tx, {
          excludeId: id,
          batchId: targetBatchId,
          instructorId: targetInstructorId,
          roomNumber: targetRoomNumber,
          building: targetBuilding,
          dayOfWeek: targetDayOfWeek,
          startTime: targetStartTime,
          endTime: targetEndTime,
        });
      }

      // 4. Perform update
      return tx.classSchedule.update({
        where: { id },
        data: {
          batchId: dto.batchId,
          courseId: dto.courseId,
          instructorId: dto.instructorId !== undefined ? dto.instructorId : undefined,
          dayOfWeek: dto.dayOfWeek,
          startTime: dto.startTime ? dto.startTime.trim() : undefined,
          endTime: dto.endTime ? dto.endTime.trim() : undefined,
          roomNumber: dto.roomNumber ? dto.roomNumber.trim() : undefined,
          building: dto.building !== undefined ? dto.building?.trim() || null : undefined,
          sessionType: dto.sessionType,
          isActive: dto.isActive,
        },
        include: SCHEDULE_INCLUDE_RELATIONS,
      });
    });

    await this.auditService.log({
      action: 'CLASS_SCHEDULE_UPDATED',
      resource: 'ClassSchedule',
      resourceId: updated.id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        scheduleId: updated.id,
        modifiedFields: Object.keys(dto),
        batchId: updated.batchId,
        courseId: updated.courseId,
        instructorId: updated.instructorId,
        dayOfWeek: updated.dayOfWeek,
        startTime: updated.startTime,
        endTime: updated.endTime,
      },
    });

    return updated;
  }

  /**
   * Delete class schedule by ID.
   */
  async remove(
    id: string,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.classSchedule.findUnique({
      where: { id },
      include: {
        batch: { select: { batchCode: true, name: true } },
        course: { select: { code: true, title: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Class schedule with ID "${id}" not found.`);
    }

    await this.prisma.classSchedule.delete({
      where: { id },
    });

    await this.auditService.log({
      action: 'CLASS_SCHEDULE_DELETED',
      resource: 'ClassSchedule',
      resourceId: id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        scheduleId: id,
        batchId: existing.batchId,
        courseId: existing.courseId,
        instructorId: existing.instructorId,
        dayOfWeek: existing.dayOfWeek,
        startTime: existing.startTime,
        endTime: existing.endTime,
        roomNumber: existing.roomNumber,
      },
    });

    return {
      success: true,
      message: `Class schedule for ${existing.dayOfWeek} (${existing.startTime} - ${existing.endTime}) successfully deleted.`,
      id,
    };
  }
}
