import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { FacultyService } from '../faculty.service';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { ROLES_KEY } from '../../auth/decorators/auth.decorators';
import { StudyMaterialsController } from '../../academic/study-materials.controller';
import { StudentsController } from '../../students/students.controller';
import { FacultyController } from '../faculty.controller';

describe('IDOR & Cross-Role Security Regression Suite', () => {
  const facultyB = {
    userId: 'user-faculty-b',
    email: 'b@seg.edu',
    roles: ['TRAINER_FACULTY'],
    permissions: [],
  } as any;

  const studentActor = {
    userId: 'user-student-1',
    email: 'stu@seg.edu',
    roles: ['STUDENT'],
    permissions: [],
  } as any;

  const hrActor = {
    userId: 'user-hr-1',
    email: 'hr@seg.edu',
    roles: ['HR_MANAGER'],
    permissions: [],
  } as any;

  const mockPrisma: any = {
    profileEmployee: {
      findUnique: async ({ where }: any) =>
        where.userId === 'user-faculty-b' ? { id: 'emp-b' } : null,
    },
    profileStudent: {
      findUnique: async ({ where }: any) =>
        where.userId === 'user-student-1' ? { id: 'stu-1' } : null,
    },
    batch: {
      findFirst: async () => null, // Faculty B owns no batches
    },
    enrolment: {
      findUnique: async () => null, // Student is not enrolled in batch-a
    },
    batchCoursePlanDay: {
      findUnique: async ({ where }: any) =>
        where.id === 'day-a1'
          ? { id: 'day-a1', batchId: 'batch-a', dayNumber: 1, topic: 'Intro', isCompleted: false }
          : null,
    },
  };

  const facultyService = new FacultyService(mockPrisma);

  it('1. Faculty B cannot access Faculty A batch course plan (403)', async () => {
    await assert.rejects(
      () => facultyService.getCoursePlan('batch-a', facultyB),
      ForbiddenException,
    );
  });

  it('2. Faculty B cannot mark Faculty A course-plan day completed (403)', async () => {
    await assert.rejects(
      () => facultyService.markCoursePlanDayCompleted('day-a1', facultyB),
      ForbiddenException,
    );
  });

  it('3. Faculty B cannot access Faculty A PPT slides (403)', async () => {
    await assert.rejects(
      () => facultyService.getCoursePlanSlides('day-a1', facultyB),
      ForbiddenException,
    );
  });

  it('4. STUDENT cannot upload PPT or access unenrolled batch PPT slides (403)', async () => {
    await assert.rejects(
      () =>
        facultyService.uploadCoursePlanPpt(
          'day-a1',
          { originalname: 'deck.pptx', buffer: Buffer.from('x'), mimetype: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', size: 1 } as any,
          studentActor,
        ),
      ForbiddenException,
    );
    await assert.rejects(
      () => facultyService.getCoursePlanSlides('day-a1', studentActor),
      ForbiddenException,
    );
  });

  it('5. STUDENT is allowed on StudyMaterialsController.download (batch/course ownership enforced in service)', () => {
    const roles: string[] =
      Reflect.getMetadata(ROLES_KEY, StudyMaterialsController.prototype.download) || [];
    const guard = new RolesGuard({
      getAllAndOverride: (key: string) => (key === ROLES_KEY ? roles : false),
    } as any);
    const allowed = guard.canActivate({
      getHandler: () => StudyMaterialsController.prototype.download,
      getClass: () => StudyMaterialsController,
      switchToHttp: () => ({ getRequest: () => ({ user: studentActor }) }),
    } as any);
    assert.strictEqual(allowed, true);
  });

  it('6. TRAINER_FACULTY, STUDENT, and HR_MANAGER are blocked from assignBatch & faculty admin endpoints (403)', () => {
    const checkBlocked = (handler: any, cls: any, actor: any) => {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) || [];
      const guard = new RolesGuard({
        getAllAndOverride: (key: string) => (key === ROLES_KEY ? roles : false),
      } as any);
      assert.throws(
        () =>
          guard.canActivate({
            getHandler: () => handler,
            getClass: () => cls,
            switchToHttp: () => ({ getRequest: () => ({ user: actor }) }),
          } as any),
        ForbiddenException,
      );
    };

    for (const actor of [facultyB, studentActor, hrActor]) {
      checkBlocked(StudentsController.prototype.assignBatch, StudentsController, actor);
      checkBlocked(FacultyController.prototype.listFacultyMembers, FacultyController, actor);
      checkBlocked(FacultyController.prototype.assignBatchesToFaculty, FacultyController, actor);
    }
  });
});
