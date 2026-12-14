import 'reflect-metadata';
import { test, describe, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import { ClassSchedulesService } from '../class-schedules.service';
import { DayOfWeek, SessionType } from '@seg/database';
import {
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

describe('ClassSchedulesService Unit & Security Tests', () => {
  let service: ClassSchedulesService;
  let mockPrisma: any;
  let mockAudit: any;
  let auditLogsRecorded: any[];

  const adminActor: any = {
    userId: 'usr-admin-1',
    roles: ['ADMIN'],
    permissions: ['courses:create', 'batches:create'],
  };

  const superAdminActor: any = {
    userId: 'usr-super-1',
    roles: ['FOUNDER_SUPER_ADMIN'],
    permissions: ['*'],
  };

  const trainerActor: any = {
    userId: 'usr-trainer-1',
    employeeId: 'emp-trainer-1',
    roles: ['TRAINER_FACULTY'],
    permissions: [],
  };

  const otherTrainerActor: any = {
    userId: 'usr-trainer-2',
    employeeId: 'emp-trainer-2',
    roles: ['TRAINER_FACULTY'],
    permissions: [],
  };

  const sampleCourse: any = {
    id: 'course-uuid-1',
    code: 'FS-WEB-01',
    title: 'Full Stack Web Development',
    durationWeeks: 24,
    isActive: true,
  };

  const sampleBatch: any = {
    id: 'batch-uuid-1',
    courseId: 'course-uuid-1',
    batchCode: 'FSW-2026-A',
    name: 'Cohort Alpha 2026',
    capacity: 30,
    status: 'ACTIVE',
  };

  const activeTrainerEmployee: any = {
    id: 'emp-trainer-1',
    userId: 'usr-trainer-1',
    employeeCode: 'EMP-001',
    jobTitle: 'Senior Web Faculty',
    exitDate: null,
    user: {
      id: 'usr-trainer-1',
      fullName: 'Vikram Mehta',
      email: 'vikram@segacademy.com',
      status: 'ACTIVE',
    },
  };

  const exitedTrainerEmployee: any = {
    id: 'emp-trainer-exited',
    userId: 'usr-trainer-exited',
    employeeCode: 'EMP-009',
    jobTitle: 'Former Faculty',
    exitDate: new Date('2025-01-01'),
    user: {
      id: 'usr-trainer-exited',
      fullName: 'Rahul Exited',
      email: 'rahul.ex@segacademy.com',
      status: 'ACTIVE',
    },
  };

  const inactiveUserTrainerEmployee: any = {
    id: 'emp-trainer-inactive',
    userId: 'usr-trainer-inactive',
    employeeCode: 'EMP-010',
    jobTitle: 'Suspended Faculty',
    exitDate: null,
    user: {
      id: 'usr-trainer-inactive',
      fullName: 'Suspended Faculty',
      email: 'suspended@segacademy.com',
      status: 'SUSPENDED',
    },
  };

  const sampleSchedule: any = {
    id: 'sched-uuid-1',
    batchId: 'batch-uuid-1',
    courseId: 'course-uuid-1',
    instructorId: 'emp-trainer-1',
    dayOfWeek: DayOfWeek.MONDAY,
    startTime: '09:30',
    endTime: '11:30',
    roomNumber: 'Hall A-1',
    building: 'Block 1',
    sessionType: SessionType.THEORY,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    batch: sampleBatch,
    course: sampleCourse,
    instructor: activeTrainerEmployee,
  };

  beforeEach(() => {
    auditLogsRecorded = [];

    mockAudit = {
      log: async (entry: any) => {
        auditLogsRecorded.push(entry);
      },
    };

    mockPrisma = {
      course: {
        findUnique: async (args: any) => {
          if (args.where.id === 'course-uuid-1') return sampleCourse;
          return null;
        },
      },
      batch: {
        findUnique: async (args: any) => {
          if (args.where.id === 'batch-uuid-1') return sampleBatch;
          if (args.where.id === 'batch-uuid-mismatched') {
            return {
              id: 'batch-uuid-mismatched',
              courseId: 'course-uuid-different',
              batchCode: 'DS-2026-B',
              name: 'Data Science Batch',
            };
          }
          return null;
        },
      },
      profileEmployee: {
        findUnique: async (args: any) => {
          if (args.where.id === 'emp-trainer-1' || args.where.userId === 'usr-trainer-1') {
            return activeTrainerEmployee;
          }
          if (args.where.id === 'emp-trainer-exited') return exitedTrainerEmployee;
          if (args.where.id === 'emp-trainer-inactive') return inactiveUserTrainerEmployee;
          if (args.where.id === 'emp-trainer-2' || args.where.userId === 'usr-trainer-2') {
            return {
              id: 'emp-trainer-2',
              userId: 'usr-trainer-2',
              employeeCode: 'EMP-002',
              jobTitle: 'Junior Faculty',
              exitDate: null,
              user: {
                id: 'usr-trainer-2',
                fullName: 'Neha Gupta',
                email: 'neha@segacademy.com',
                status: 'ACTIVE',
              },
            };
          }
          return null;
        },
      },
      classSchedule: {
        create: async (args: any) => ({
          id: 'sched-uuid-created',
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
          batch: sampleBatch,
          course: sampleCourse,
          instructor: activeTrainerEmployee,
        }),
        findMany: async () => [],
        count: async () => 1,
        findUnique: async (args: any) => {
          if (args.where.id === 'sched-uuid-1') return sampleSchedule;
          return null;
        },
        update: async (args: any) => ({
          ...sampleSchedule,
          ...args.data,
          updatedAt: new Date(),
        }),
        delete: async () => sampleSchedule,
      },
      $transaction: async (cb: any) => cb(mockPrisma),
    };

    service = new ClassSchedulesService(mockPrisma, mockAudit);
  });

  // ---------------------------------------------------------------------------
  // 1. CREATION & VALIDATION TESTS
  // ---------------------------------------------------------------------------

  test('should successfully create a valid class schedule slot with audit logging', async () => {
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      instructorId: 'emp-trainer-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '09:30',
      endTime: '11:30',
      roomNumber: 'Hall A-1',
      building: 'Block 1',
      sessionType: SessionType.THEORY,
    };

    const result = await service.create(dto, adminActor, {
      ipAddress: '127.0.0.1',
      userAgent: 'Jest/TestRunner',
    });

    assert.ok(result);
    assert.equal(result.id, 'sched-uuid-created');
    assert.equal(result.startTime, '09:30');
    assert.equal(result.endTime, '11:30');

    // Verify audit log
    assert.equal(auditLogsRecorded.length, 1);
    assert.equal(auditLogsRecorded[0].action, 'CLASS_SCHEDULE_CREATED');
    assert.equal(auditLogsRecorded[0].resource, 'ClassSchedule');
    assert.equal(auditLogsRecorded[0].actorUserId, adminActor.userId);
  });

  test('should reject schedule creation when endTime is not strictly after startTime', async () => {
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '11:30',
      endTime: '09:30', // Earlier than startTime
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('endTime (09:30) must be strictly after startTime (11:30)'),
    );
  });

  test('should reject schedule creation when endTime equals startTime', async () => {
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '10:00',
      endTime: '10:00',
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('must be strictly after startTime'),
    );
  });

  test('should reject schedule creation with malformed time format', async () => {
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '25:99',
      endTime: '11:30',
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) => err instanceof BadRequestException,
    );
  });

  test('should reject schedule creation when batch does not belong to the selected course', async () => {
    const dto = {
      batchId: 'batch-uuid-mismatched',
      courseId: 'course-uuid-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '09:30',
      endTime: '11:30',
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('Batch integrity violation'),
    );
  });

  test('should reject schedule creation if course is not found', async () => {
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-nonexistent',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '09:30',
      endTime: '11:30',
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof NotFoundException &&
        err.message.includes('Course with ID "course-uuid-nonexistent" not found'),
    );
  });

  test('should reject schedule creation if assigned trainer has exited the organisation', async () => {
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      instructorId: 'emp-trainer-exited',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '09:30',
      endTime: '11:30',
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('is no longer actively employed'),
    );
  });

  test('should reject schedule creation if assigned trainer has an inactive user account', async () => {
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      instructorId: 'emp-trainer-inactive',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '09:30',
      endTime: '11:30',
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof BadRequestException &&
        err.message.includes('has an inactive user account status'),
    );
  });

  // ---------------------------------------------------------------------------
  // 2. CONFLICT & OVERLAP PREVENTION TESTS
  // ---------------------------------------------------------------------------

  test('should reject schedule creation when the batch already has an overlapping session on the same weekday', async () => {
    // Existing session: Monday 09:30 - 11:30 for batch-uuid-1
    mockPrisma.classSchedule.findMany = async () => [
      {
        id: 'sched-existing',
        batchId: 'batch-uuid-1',
        instructorId: 'other-emp',
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: '09:30',
        endTime: '11:30',
        roomNumber: 'Hall Z',
        building: 'Block 2',
        isActive: true,
        batch: sampleBatch,
        instructor: { user: { fullName: 'Other Trainer' } },
      },
    ];

    // New request: Monday 10:00 - 12:00 (overlaps 09:30-11:30)
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '10:00',
      endTime: '12:00',
      roomNumber: 'Hall Different',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('Batch scheduling collision'),
    );
  });

  test('should reject schedule creation when the trainer is already booked for another session during the time window', async () => {
    // Existing session: Monday 09:30 - 11:30 for trainer emp-trainer-1 in a different batch
    mockPrisma.classSchedule.findMany = async () => [
      {
        id: 'sched-existing',
        batchId: 'other-batch-uuid',
        instructorId: 'emp-trainer-1',
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: '09:30',
        endTime: '11:30',
        roomNumber: 'Hall Z',
        building: 'Block 2',
        isActive: true,
        batch: { name: 'Batch Beta', batchCode: 'BB-01' },
        instructor: activeTrainerEmployee,
      },
    ];

    // New request: Monday 11:00 - 13:00 for the same trainer
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      instructorId: 'emp-trainer-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '11:00',
      endTime: '13:00',
      roomNumber: 'Hall A-1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('Trainer scheduling collision'),
    );
  });

  test('should reject schedule creation when the classroom is already booked for another session during the time window', async () => {
    // Existing session: Monday 09:30 - 11:30 in Hall A-1, Block 1
    mockPrisma.classSchedule.findMany = async () => [
      {
        id: 'sched-existing',
        batchId: 'other-batch-uuid',
        instructorId: 'emp-trainer-2',
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: '09:30',
        endTime: '11:30',
        roomNumber: 'Hall A-1',
        building: 'Block 1',
        isActive: true,
        batch: { name: 'Batch Gamma', batchCode: 'BG-01' },
        instructor: { user: { fullName: 'Neha Gupta' } },
      },
    ];

    // New request: Monday 09:00 - 10:30 in Hall A-1, Block 1
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      instructorId: 'emp-trainer-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '09:00',
      endTime: '10:30',
      roomNumber: 'Hall A-1',
      building: 'Block 1',
    };

    await assert.rejects(
      async () => service.create(dto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('Classroom booking collision'),
    );
  });

  test('should allow contiguous back-to-back sessions (e.g. 09:30-11:30 and 11:30-13:30) without collision', async () => {
    // Existing session ends exactly at 11:30
    mockPrisma.classSchedule.findMany = async () => [
      {
        id: 'sched-existing',
        batchId: 'batch-uuid-1',
        instructorId: 'emp-trainer-1',
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: '09:30',
        endTime: '11:30',
        roomNumber: 'Hall A-1',
        building: 'Block 1',
        isActive: true,
        batch: sampleBatch,
        instructor: activeTrainerEmployee,
      },
    ];

    // New request: Monday starts exactly at 11:30 and ends at 13:30 (contiguous boundaries)
    const dto = {
      batchId: 'batch-uuid-1',
      courseId: 'course-uuid-1',
      instructorId: 'emp-trainer-1',
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: '11:30',
      endTime: '13:30',
      roomNumber: 'Hall A-1',
      building: 'Block 1',
    };

    const result = await service.create(dto, adminActor);
    assert.ok(result);
    assert.equal(result.startTime, '11:30');
    assert.equal(result.endTime, '13:30');
  });

  // ---------------------------------------------------------------------------
  // 3. RETRIEVAL & QUERY TESTS
  // ---------------------------------------------------------------------------

  test('should list class schedules with pagination and filters', async () => {
    mockPrisma.classSchedule.findMany = async () => [sampleSchedule];
    mockPrisma.classSchedule.count = async () => 1;

    const result = await service.findAll({
      page: 1,
      limit: 10,
      batchId: 'batch-uuid-1',
      dayOfWeek: DayOfWeek.MONDAY,
    });

    assert.equal(result.data.length, 1);
    assert.equal(result.meta.page, 1);
    assert.equal(result.meta.limit, 10);
    assert.equal(result.meta.total, 1);
    assert.equal(result.meta.totalPages, 1);
  });

  test('should find a single class schedule by ID', async () => {
    const result = await service.findOne('sched-uuid-1');
    assert.ok(result);
    assert.equal(result.id, 'sched-uuid-1');
    assert.equal(result.roomNumber, 'Hall A-1');
  });

  test('should throw NotFoundException if schedule does not exist', async () => {
    await assert.rejects(
      async () => service.findOne('non-existent-uuid'),
      (err: any) =>
        err instanceof NotFoundException &&
        err.message.includes('Class schedule with ID "non-existent-uuid" not found'),
    );
  });

  // ---------------------------------------------------------------------------
  // 4. UPDATE & RBAC SECURITY TESTS
  // ---------------------------------------------------------------------------

  test('should allow Admin to update schedule details and record audit log', async () => {
    const updateDto = {
      roomNumber: 'Lab B-2',
      sessionType: SessionType.PRACTICUM_LAB,
    };

    const result = await service.update('sched-uuid-1', updateDto, adminActor);

    assert.ok(result);
    assert.equal(result.roomNumber, 'Lab B-2');
    assert.equal(result.sessionType, SessionType.PRACTICUM_LAB);

    assert.equal(auditLogsRecorded.length, 1);
    assert.equal(auditLogsRecorded[0].action, 'CLASS_SCHEDULE_UPDATED');
    assert.equal(auditLogsRecorded[0].actorUserId, adminActor.userId);
  });

  test('should allow Trainer Faculty to update their own assigned schedule', async () => {
    // trainerActor has employeeId 'emp-trainer-1', which matches sampleSchedule.instructorId
    const updateDto = {
      roomNumber: 'Lab B-4',
    };

    const result = await service.update('sched-uuid-1', updateDto, trainerActor);
    assert.ok(result);
    assert.equal(result.roomNumber, 'Lab B-4');
  });

  test('should reject Trainer Faculty trying to update another trainer’s schedule (ForbiddenException)', async () => {
    // otherTrainerActor has employeeId 'emp-trainer-2', schedule belongs to 'emp-trainer-1'
    const updateDto = {
      roomNumber: 'Lab B-5',
    };

    await assert.rejects(
      async () => service.update('sched-uuid-1', updateDto, otherTrainerActor),
      (err: any) =>
        err instanceof ForbiddenException &&
        err.message.includes('Faculty trainers are only authorized to modify their own assigned class schedules'),
    );
  });

  test('should reject Trainer Faculty trying to reassign the instructor ID (ForbiddenException)', async () => {
    const updateDto = {
      instructorId: 'emp-trainer-2',
    };

    await assert.rejects(
      async () => service.update('sched-uuid-1', updateDto, trainerActor),
      (err: any) =>
        err instanceof ForbiddenException &&
        err.message.includes('Faculty trainers are not authorized to reassign the instructor'),
    );
  });

  test('should reject update if modified timing creates a conflict', async () => {
    // Existing other schedule on Monday 14:00 - 16:00
    mockPrisma.classSchedule.findMany = async () => [
      {
        id: 'sched-uuid-conflict',
        batchId: 'batch-uuid-1',
        instructorId: 'emp-trainer-1',
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: '14:00',
        endTime: '16:00',
        roomNumber: 'Hall A-1',
        building: 'Block 1',
        isActive: true,
        batch: sampleBatch,
        instructor: activeTrainerEmployee,
      },
    ];

    const updateDto = {
      startTime: '15:00',
      endTime: '17:00',
    };

    await assert.rejects(
      async () => service.update('sched-uuid-1', updateDto, adminActor),
      (err: any) =>
        err instanceof ConflictException &&
        err.message.includes('Batch scheduling collision'),
    );
  });

  // ---------------------------------------------------------------------------
  // 5. DELETION TESTS
  // ---------------------------------------------------------------------------

  test('should successfully delete a schedule and record audit log', async () => {
    const result = await service.remove('sched-uuid-1', superAdminActor);

    assert.ok(result.success);
    assert.equal(result.id, 'sched-uuid-1');

    assert.equal(auditLogsRecorded.length, 1);
    assert.equal(auditLogsRecorded[0].action, 'CLASS_SCHEDULE_DELETED');
    assert.equal(auditLogsRecorded[0].actorUserId, superAdminActor.userId);
  });

  test('should throw NotFoundException when attempting to delete non-existent schedule', async () => {
    await assert.rejects(
      async () => service.remove('non-existent-uuid', adminActor),
      (err: any) =>
        err instanceof NotFoundException &&
        err.message.includes('Class schedule with ID "non-existent-uuid" not found'),
    );
  });
});
