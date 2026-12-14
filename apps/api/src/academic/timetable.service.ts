import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClassScheduleDto, UpdateClassScheduleDto } from './dto/timetable.dto';

@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}

  private timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
    return aStart < bEnd && bStart < aEnd;
  }

  private validateTimeRange(startTime: string, endTime: string) {
    if (startTime >= endTime) {
      throw new BadRequestException('endTime must be later than startTime.');
    }
  }

  private async checkConflicts(params: {
    excludeId?: string;
    batchId: string;
    instructorId?: string | null;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
  }) {
    const batchSchedules = await (this.prisma as any).classSchedule.findMany({
      where: {
        batchId: params.batchId,
        dayOfWeek: params.dayOfWeek,
        isActive: true,
        ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
      },
      select: { id: true, startTime: true, endTime: true },
    });

    for (const s of batchSchedules) {
      if (this.timesOverlap(params.startTime, params.endTime, s.startTime, s.endTime)) {
        throw new ConflictException(
          `Batch schedule conflict on ${params.dayOfWeek} (${s.startTime}–${s.endTime}).`,
        );
      }
    }

    if (params.instructorId) {
      const instructorSchedules = await (this.prisma as any).classSchedule.findMany({
        where: {
          instructorId: params.instructorId,
          dayOfWeek: params.dayOfWeek,
          isActive: true,
          ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
        },
        select: { id: true, startTime: true, endTime: true, batch: { select: { name: true } } },
      });

      for (const s of instructorSchedules) {
        if (this.timesOverlap(params.startTime, params.endTime, s.startTime, s.endTime)) {
          throw new ConflictException(
            `Instructor schedule conflict on ${params.dayOfWeek} (${s.startTime}–${s.endTime} with ${s.batch?.name || 'another batch'}).`,
          );
        }
      }
    }
  }

  async listSchedules(batchId?: string) {
    return (this.prisma as any).classSchedule.findMany({
      where: {
        ...(batchId ? { batchId } : {}),
      },
      include: {
        course: { select: { id: true, code: true, title: true } },
        batch: { select: { id: true, batchCode: true, name: true } },
        instructor: {
          select: {
            id: true,
            employeeCode: true,
            user: { select: { fullName: true } },
          },
        },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async createSchedule(dto: CreateClassScheduleDto) {
    this.validateTimeRange(dto.startTime, dto.endTime);

    const batch = await this.prisma.batch.findUnique({
      where: { id: dto.batchId },
      select: { id: true, courseId: true },
    });
    if (!batch) {
      throw new NotFoundException(`Batch ${dto.batchId} not found.`);
    }

    if (dto.instructorId) {
      const instructor = await this.prisma.profileEmployee.findUnique({
        where: { id: dto.instructorId },
        select: { id: true },
      });
      if (!instructor) {
        throw new NotFoundException(`Instructor ${dto.instructorId} not found.`);
      }
    }

    await this.checkConflicts({
      batchId: dto.batchId,
      instructorId: dto.instructorId,
      dayOfWeek: dto.dayOfWeek,
      startTime: dto.startTime,
      endTime: dto.endTime,
    });

    return (this.prisma as any).classSchedule.create({
      data: {
        batchId: dto.batchId,
        courseId: dto.courseId,
        instructorId: dto.instructorId || null,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
        roomNumber: dto.roomNumber.trim(),
        building: dto.building?.trim() || null,
        sessionType: dto.sessionType || 'THEORY',
        deliveryMode: dto.deliveryMode || 'OFFLINE',
        meetingUrl: dto.meetingUrl?.trim() || null,
      },
      include: {
        course: { select: { id: true, code: true, title: true } },
        batch: { select: { id: true, batchCode: true, name: true } },
        instructor: {
          select: {
            id: true,
            employeeCode: true,
            user: { select: { fullName: true } },
          },
        },
      },
    });
  }

  async updateSchedule(id: string, dto: UpdateClassScheduleDto) {
    const existing = await (this.prisma as any).classSchedule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Class schedule ${id} not found.`);
    }

    const startTime = dto.startTime ?? existing.startTime;
    const endTime = dto.endTime ?? existing.endTime;
    const dayOfWeek = dto.dayOfWeek ?? existing.dayOfWeek;
    const instructorId = dto.instructorId !== undefined ? dto.instructorId || null : existing.instructorId;

    this.validateTimeRange(startTime, endTime);

    await this.checkConflicts({
      excludeId: id,
      batchId: existing.batchId,
      instructorId,
      dayOfWeek,
      startTime,
      endTime,
    });

    return (this.prisma as any).classSchedule.update({
      where: { id },
      data: {
        instructorId,
        dayOfWeek,
        startTime,
        endTime,
        ...(dto.roomNumber !== undefined ? { roomNumber: dto.roomNumber.trim() } : {}),
        ...(dto.building !== undefined ? { building: dto.building?.trim() || null } : {}),
        ...(dto.sessionType !== undefined ? { sessionType: dto.sessionType } : {}),
        ...(dto.deliveryMode !== undefined ? { deliveryMode: dto.deliveryMode } : {}),
        ...(dto.meetingUrl !== undefined ? { meetingUrl: dto.meetingUrl?.trim() || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async deleteSchedule(id: string) {
    const existing = await (this.prisma as any).classSchedule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Class schedule ${id} not found.`);
    }
    await (this.prisma as any).classSchedule.delete({ where: { id } });
    return { deleted: true, id };
  }
}
