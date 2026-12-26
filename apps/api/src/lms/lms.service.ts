import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  StudyMaterialsStorageService,
  UploadedMaterialFile,
} from '../academic/study-materials-storage.service';
import { AuthenticatedUser } from '../auth/decorators/auth.decorators';
import {
  CreateLmsModuleDto,
  UpdateLmsModuleDto,
  CreateLmsChapterDto,
  UpdateLmsChapterDto,
  UploadLmsMaterialDto,
  UpsertLmsModuleTestDto,
  SubmitLmsTestDto,
} from './dto/lms.dto';

@Injectable()
export class LmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StudyMaterialsStorageService,
  ) {}

  private isAdmin(actor: AuthenticatedUser): boolean {
    return (
      actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles.includes('ADMIN')
    );
  }

  private async assertBatchAccess(
    batchId: string,
    actor: AuthenticatedUser,
    mode: 'READ' | 'WRITE',
  ) {
    const batch = await this.prisma.batch.findUnique({
      where: { id: batchId },
      select: { id: true, name: true, courseId: true, instructorId: true },
    });
    if (!batch) {
      throw new NotFoundException('Batch not found.');
    }

    if (this.isAdmin(actor)) {
      return batch;
    }

    if (actor.roles.includes('TRAINER_FACULTY')) {
      const employeeId = actor.employeeId;
      if (!employeeId) {
        throw new ForbiddenException('Faculty profile not found.');
      }
      const assigned =
        batch.instructorId === employeeId ||
        !!(await (this.prisma as any).facultyBatchAssignment.findFirst({
          where: { batchId, facultyId: employeeId },
          select: { id: true },
        }));
      if (!assigned) {
        throw new ForbiddenException(
          'You are not assigned to this batch.',
        );
      }
      return batch;
    }

    if (actor.roles.includes('STUDENT')) {
      if (mode === 'WRITE') {
        throw new ForbiddenException('Students cannot modify LMS content.');
      }
      let studentId = actor.studentId;
      if (!studentId) {
        const st = await this.prisma.profileStudent.findUnique({
          where: { userId: actor.userId },
          select: { id: true },
        });
        studentId = st?.id;
      }
      if (!studentId) {
        throw new ForbiddenException('Student profile not found.');
      }
      const enrolment = await this.prisma.enrolment.findFirst({
        where: { studentId, batchId, status: { not: 'DROPPED' as any } },
        select: { id: true },
      });
      if (!enrolment) {
        throw new ForbiddenException(
          'You are not enrolled in this batch.',
        );
      }
      return batch;
    }

    throw new ForbiddenException('Insufficient permissions.');
  }

  private async getStudentId(actor: AuthenticatedUser): Promise<string> {
    if (actor.studentId) return actor.studentId;
    const st = await this.prisma.profileStudent.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });
    if (!st) {
      throw new ForbiddenException('Student profile not found.');
    }
    return st.id;
  }

  async createModule(
    batchId: string,
    dto: CreateLmsModuleDto,
    actor: AuthenticatedUser,
  ) {
    const batch = await this.assertBatchAccess(batchId, actor, 'WRITE');
    const existingCount = await (this.prisma as any).lmsModule.count({
      where: { batchId },
    });
    const orderIndex = dto.orderIndex ?? existingCount + 1;

    return (this.prisma as any).lmsModule.create({
      data: {
        courseId: batch.courseId,
        batchId: batch.id,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        orderIndex,
        createdById: actor.userId,
      },
    });
  }

  async updateModule(
    moduleId: string,
    dto: UpdateLmsModuleDto,
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can edit modules.');
    }
    const mod = await (this.prisma as any).lmsModule.findUnique({
      where: { id: moduleId },
    });
    if (!mod) throw new NotFoundException('Module not found.');

    return (this.prisma as any).lmsModule.update({
      where: { id: moduleId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
      },
    });
  }

  async deleteModule(moduleId: string, actor: AuthenticatedUser) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can delete modules.');
    }
    const mod = await (this.prisma as any).lmsModule.findUnique({
      where: { id: moduleId },
      include: {
        chapters: { include: { materials: true } },
      },
    });
    if (!mod) throw new NotFoundException('Module not found.');

    for (const ch of mod.chapters || []) {
      for (const mat of ch.materials || []) {
        await this.storageService.deleteFile(mat.storageKey).catch(() => {});
      }
    }

    await (this.prisma as any).lmsModule.delete({ where: { id: moduleId } });
    return { deleted: true, id: moduleId };
  }

  async createChapter(
    moduleId: string,
    dto: CreateLmsChapterDto,
    actor: AuthenticatedUser,
  ) {
    const mod = await (this.prisma as any).lmsModule.findUnique({
      where: { id: moduleId },
    });
    if (!mod) throw new NotFoundException('Module not found.');
    await this.assertBatchAccess(mod.batchId, actor, 'WRITE');

    const existingCount = await (this.prisma as any).lmsChapter.count({
      where: { moduleId },
    });
    const orderIndex = dto.orderIndex ?? existingCount + 1;

    return (this.prisma as any).lmsChapter.create({
      data: {
        moduleId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        orderIndex,
        createdById: actor.userId,
      },
    });
  }

  async updateChapter(
    chapterId: string,
    dto: UpdateLmsChapterDto,
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can edit chapters.');
    }
    const ch = await (this.prisma as any).lmsChapter.findUnique({
      where: { id: chapterId },
    });
    if (!ch) throw new NotFoundException('Chapter not found.');

    return (this.prisma as any).lmsChapter.update({
      where: { id: chapterId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
      },
    });
  }

  async deleteChapter(chapterId: string, actor: AuthenticatedUser) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can delete chapters.');
    }
    const ch = await (this.prisma as any).lmsChapter.findUnique({
      where: { id: chapterId },
      include: { materials: true },
    });
    if (!ch) throw new NotFoundException('Chapter not found.');

    for (const mat of ch.materials || []) {
      await this.storageService.deleteFile(mat.storageKey).catch(() => {});
    }

    await (this.prisma as any).lmsChapter.delete({ where: { id: chapterId } });
    return { deleted: true, id: chapterId };
  }

  async uploadMaterial(
    chapterId: string,
    file: UploadedMaterialFile,
    dto: UploadLmsMaterialDto,
    actor: AuthenticatedUser,
  ) {
    const ch = await (this.prisma as any).lmsChapter.findUnique({
      where: { id: chapterId },
      include: { module: true },
    });
    if (!ch) throw new NotFoundException('Chapter not found.');
    await this.assertBatchAccess(ch.module.batchId, actor, 'WRITE');

    const ext = (file.originalname.split('.').pop() || '').toLowerCase();
    if (dto.type === 'PDF' && ext !== 'pdf') {
      throw new BadRequestException('Only .pdf files are allowed for PDF materials.');
    }
    if (dto.type === 'VIDEO' && !['mp4', 'webm', 'mov'].includes(ext)) {
      throw new BadRequestException('Only .mp4, .webm, or .mov files are allowed for Video materials.');
    }

    const uploaded = await this.storageService.storeFile({
      buffer: file.buffer,
      courseId: ch.module.courseId,
      originalName: file.originalname,
      declaredMime: file.mimetype,
      reportedSize: file.size,
    });

    const existingCount = await (this.prisma as any).lmsMaterial.count({
      where: { chapterId },
    });

    try {
      return await (this.prisma as any).lmsMaterial.create({
        data: {
          chapterId,
          type: dto.type,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          storageKey: uploaded.storageKey,
          fileName: file.originalname,
          mimeType: uploaded.mimeType,
          fileSizeBytes: uploaded.fileSizeBytes,
          durationSeconds: dto.durationSeconds ?? null,
          orderIndex: existingCount + 1,
          uploadedById: actor.userId,
        },
      });
    } catch (err) {
      await this.storageService.deleteFile(uploaded.storageKey).catch(() => {});
      throw err;
    }
  }

  async deleteMaterial(materialId: string, actor: AuthenticatedUser) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can delete learning materials.');
    }
    const mat = await (this.prisma as any).lmsMaterial.findUnique({
      where: { id: materialId },
    });
    if (!mat) throw new NotFoundException('Learning material not found.');

    await this.storageService.deleteFile(mat.storageKey).catch(() => {});
    await (this.prisma as any).lmsMaterial.delete({ where: { id: materialId } });
    return { deleted: true, id: materialId };
  }

  async streamMaterial(materialId: string, actor: AuthenticatedUser) {
    const mat = await (this.prisma as any).lmsMaterial.findUnique({
      where: { id: materialId },
      include: { chapter: { include: { module: true } } },
    });
    if (!mat) throw new NotFoundException('Learning material not found.');

    await this.assertBatchAccess(mat.chapter.module.batchId, actor, 'READ');

    if (actor.roles.includes('STUDENT')) {
      const studentId = await this.getStudentId(actor);
      const isUnlocked = await this.isModuleUnlockedForStudent(
        studentId,
        mat.chapter.module.batchId,
        mat.chapter.module.id,
        mat.chapter.module.orderIndex,
      );
      if (!isUnlocked) {
        throw new ForbiddenException(
          'This module is locked. Complete the previous module test to unlock it.',
        );
      }
    }

    const file = await this.storageService.getFile(mat.storageKey);
    return {
      buffer: file.buffer,
      mimeType: mat.mimeType,
      fileName: mat.fileName,
      fileSizeBytes: mat.fileSizeBytes,
    };
  }

  async getMaterialAccessUrl(materialId: string, actor: AuthenticatedUser) {
    const mat = await (this.prisma as any).lmsMaterial.findUnique({
      where: { id: materialId },
      include: { chapter: { include: { module: true } } },
    });
    if (!mat) throw new NotFoundException('Learning material not found.');

    await this.assertBatchAccess(mat.chapter.module.batchId, actor, 'READ');

    if (actor.roles.includes('STUDENT')) {
      const studentId = await this.getStudentId(actor);
      const isUnlocked = await this.isModuleUnlockedForStudent(
        studentId,
        mat.chapter.module.batchId,
        mat.chapter.module.id,
        mat.chapter.module.orderIndex,
      );
      if (!isUnlocked) {
        throw new ForbiddenException(
          'This module is locked. Complete the previous module test to unlock it.',
        );
      }
    }

    const endpoint = (process.env.STORAGE_ENDPOINT || '').replace(/\/+$/, '');
    const secretKey = process.env.STORAGE_SECRET_KEY || '';
    const bucket = process.env.STUDY_MATERIALS_STORAGE_BUCKET || 'seg-study-materials';

    if (!endpoint || !secretKey) {
      return {
        url: `/api/v1/lms/materials/${materialId}/stream`,
        mimeType: mat.mimeType,
        fileName: mat.fileName,
        fileSizeBytes: mat.fileSizeBytes,
      };
    }

    const res = await fetch(`${endpoint}/object/sign/${bucket}/${mat.storageKey}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        apikey: secretKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: 3600 }),
    });

    if (!res.ok) {
      throw new BadRequestException(`Failed to generate signed media URL (${res.status}).`);
    }

    const data: any = await res.json();
    const signedPath = data?.signedURL || data?.signedUrl || '';
    const fullUrl = signedPath.startsWith('http')
      ? signedPath
      : `${endpoint}${signedPath.startsWith('/') ? '' : '/'}${signedPath}`;

    return {
      url: fullUrl,
      mimeType: mat.mimeType,
      fileName: mat.fileName,
      fileSizeBytes: mat.fileSizeBytes,
    };
  }

  private async isModuleUnlockedForStudent(
    studentId: string,
    batchId: string,
    moduleId: string,
    orderIndex: number,
  ): Promise<boolean> {
    if (orderIndex === 1) return true;
    const prog = await (this.prisma as any).lmsStudentModuleProgress.findUnique({
      where: {
        studentId_batchId_moduleId: { studentId, batchId, moduleId },
      },
      select: { isUnlocked: true },
    });
    return !!prog?.isUnlocked;
  }

  async getBatchLms(batchId: string, actor: AuthenticatedUser) {
    const batch = await this.assertBatchAccess(batchId, actor, 'READ');
    const course = await this.prisma.course.findUnique({
      where: { id: batch.courseId },
      select: { id: true, title: true, code: true },
    });

    const modules = await (this.prisma as any).lmsModule.findMany({
      where: { batchId },
      orderBy: { orderIndex: 'asc' },
      include: {
        chapters: {
          orderBy: { orderIndex: 'asc' },
          include: {
            materials: { orderBy: { orderIndex: 'asc' } },
          },
        },
        test: {
          select: {
            id: true,
            title: true,
            isPublished: true,
            _count: { select: { questions: true } },
          },
        },
      },
    });

    if (!actor.roles.includes('STUDENT')) {
      return {
        batch: { id: batch.id, name: batch.name },
        course,
        modules,
      };
    }

    const studentId = await this.getStudentId(actor);

    // Ensure Module 1 is unlocked in DB
    const firstMod = modules[0];
    if (firstMod) {
      await (this.prisma as any).lmsStudentModuleProgress.upsert({
        where: {
          studentId_batchId_moduleId: {
            studentId,
            batchId,
            moduleId: firstMod.id,
          },
        },
        update: { isUnlocked: true },
        create: {
          studentId,
          batchId,
          moduleId: firstMod.id,
          isUnlocked: true,
          unlockedAt: new Date(),
        },
      });
    }

    const [matProgs, chapProgs, modProgs, attempts] = await Promise.all([
      (this.prisma as any).lmsStudentMaterialProgress.findMany({
        where: { studentId, batchId },
        select: { materialId: true },
      }),
      (this.prisma as any).lmsStudentChapterProgress.findMany({
        where: { studentId, batchId },
        select: { chapterId: true },
      }),
      (this.prisma as any).lmsStudentModuleProgress.findMany({
        where: { studentId, batchId },
      }),
      (this.prisma as any).lmsStudentTestAttempt.findMany({
        where: { studentId, batchId },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);

    const completedMatSet = new Set(matProgs.map((p: any) => p.materialId));
    const completedChapSet = new Set(chapProgs.map((p: any) => p.chapterId));
    const modProgMap = new Map<string, any>(
      modProgs.map((p: any) => [p.moduleId, p]),
    );

    let totalChapters = 0;
    let completedChapters = 0;

    const enrichedModules = modules.map((mod: any, idx: number) => {
      const mp = modProgMap.get(mod.id);
      const isUnlocked = idx === 0 || !!mp?.isUnlocked;
      const isCompleted = !!mp?.isCompleted;

      const chapters = (mod.chapters || []).map((ch: any) => {
        totalChapters++;
        const chDone = completedChapSet.has(ch.id);
        if (chDone) completedChapters++;
        return {
          ...ch,
          isCompleted: chDone,
          materials: (ch.materials || []).map((m: any) => ({
            ...m,
            isCompleted: completedMatSet.has(m.id),
          })),
        };
      });

      const allChaptersDone =
        chapters.length > 0 && chapters.every((c: any) => c.isCompleted);
      const modAttempts = mod.test
        ? attempts.filter((a: any) => a.testId === mod.test.id)
        : [];
      const bestAttempt = modAttempts[0] || null;

      return {
        ...mod,
        isUnlocked,
        isCompleted,
        allChaptersDone,
        testAvailable:
          isUnlocked &&
          allChaptersDone &&
          !!mod.test?.isPublished &&
          (mod.test?._count?.questions ?? 0) === 10,
        lastAttempt: bestAttempt
          ? {
              score: bestAttempt.score,
              totalQuestions: bestAttempt.totalQuestions,
              passed: bestAttempt.passed,
              submittedAt: bestAttempt.submittedAt,
            }
          : null,
        chapters,
      };
    });

    const overallProgressPercent =
      totalChapters > 0
        ? Math.round((completedChapters / totalChapters) * 100)
        : 0;

    return {
      batch: { id: batch.id, name: batch.name },
      course,
      overallProgressPercent,
      completedChapters,
      totalChapters,
      modules: enrichedModules,
    };
  }

  async completeMaterial(materialId: string, actor: AuthenticatedUser) {
    const studentId = await this.getStudentId(actor);
    const mat = await (this.prisma as any).lmsMaterial.findUnique({
      where: { id: materialId },
      include: {
        chapter: {
          include: {
            materials: { select: { id: true } },
            module: true,
          },
        },
      },
    });
    if (!mat) throw new NotFoundException('Learning material not found.');

    const batchId = mat.chapter.module.batchId;
    await this.assertBatchAccess(batchId, actor, 'READ');

    const isUnlocked = await this.isModuleUnlockedForStudent(
      studentId,
      batchId,
      mat.chapter.module.id,
      mat.chapter.module.orderIndex,
    );
    if (!isUnlocked) {
      throw new ForbiddenException('Module is locked.');
    }

    return this.prisma.$transaction(async (tx: any) => {
      await tx.lmsStudentMaterialProgress.upsert({
        where: {
          studentId_batchId_materialId: { studentId, batchId, materialId },
        },
        update: {},
        create: { studentId, batchId, materialId },
      });

      const allMatIds = mat.chapter.materials.map((m: any) => m.id);
      const completedCount = await tx.lmsStudentMaterialProgress.count({
        where: {
          studentId,
          batchId,
          materialId: { in: allMatIds },
        },
      });

      let chapterCompleted = false;
      if (completedCount >= allMatIds.length) {
        await tx.lmsStudentChapterProgress.upsert({
          where: {
            studentId_batchId_chapterId: {
              studentId,
              batchId,
              chapterId: mat.chapterId,
            },
          },
          update: {},
          create: { studentId, batchId, chapterId: mat.chapterId },
        });
        chapterCompleted = true;
      }

      return { materialId, completed: true, chapterCompleted };
    });
  }

  async upsertModuleTest(
    moduleId: string,
    dto: UpsertLmsModuleTestDto,
    actor: AuthenticatedUser,
  ) {
    const mod = await (this.prisma as any).lmsModule.findUnique({
      where: { id: moduleId },
    });
    if (!mod) throw new NotFoundException('Module not found.');
    await this.assertBatchAccess(mod.batchId, actor, 'WRITE');

    if (!dto.title?.trim()) {
      throw new BadRequestException('Assessment title is required.');
    }

    if (dto.isPublished && dto.questions.length !== 10) {
      throw new BadRequestException(
        'Cannot publish assessment: exactly 10 MCQ questions are required.',
      );
    }

    if (dto.questions.length < 1 || dto.questions.length > 10) {
      throw new BadRequestException(
        'Assessment must contain between 1 and 10 questions.',
      );
    }

    for (let i = 0; i < dto.questions.length; i++) {
      const q = dto.questions[i];
      if (!q.questionText?.trim()) {
        throw new BadRequestException(`Question ${i + 1} text cannot be empty.`);
      }
      if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => !o?.trim())) {
        throw new BadRequestException(
          `Question ${i + 1} must have 4 non-empty options (A, B, C, D).`,
        );
      }
      if (
        typeof q.correctOptionIndex !== 'number' ||
        q.correctOptionIndex < 0 ||
        q.correctOptionIndex > 3
      ) {
        throw new BadRequestException(
          `Question ${i + 1} must have exactly one valid correct option selected (0-3).`,
        );
      }
    }

    return this.prisma.$transaction(async (tx: any) => {
      const test = await tx.lmsModuleTest.upsert({
        where: { moduleId },
        update: {
          title: dto.title.trim(),
          ...(dto.isPublished !== undefined
            ? { isPublished: dto.isPublished }
            : {}),
        },
        create: {
          moduleId,
          title: dto.title.trim(),
          isPublished: dto.isPublished ?? false,
          createdById: actor.userId,
        },
      });

      await tx.lmsTestQuestion.deleteMany({ where: { testId: test.id } });
      await tx.lmsTestQuestion.createMany({
        data: dto.questions.map((q, idx) => ({
          testId: test.id,
          orderIndex: idx + 1,
          questionText: q.questionText.trim(),
          options: q.options.map((o) => o.trim()),
          correctOptionIndex: q.correctOptionIndex,
        })),
      });

      return tx.lmsModuleTest.findUnique({
        where: { id: test.id },
        include: { questions: { orderBy: { orderIndex: 'asc' } } },
      });
    });
  }

  async getModuleTest(moduleId: string, actor: AuthenticatedUser) {
    const mod = await (this.prisma as any).lmsModule.findUnique({
      where: { id: moduleId },
      include: {
        chapters: { select: { id: true } },
        test: {
          include: { questions: { orderBy: { orderIndex: 'asc' } } },
        },
      },
    });
    if (!mod) throw new NotFoundException('Module not found.');
    await this.assertBatchAccess(mod.batchId, actor, 'READ');

    if (this.isAdmin(actor) || actor.roles.includes('TRAINER_FACULTY')) {
      return mod.test;
    }

    // STUDENT
    const studentId = await this.getStudentId(actor);
    const isUnlocked = await this.isModuleUnlockedForStudent(
      studentId,
      mod.batchId,
      mod.id,
      mod.orderIndex,
    );
    if (!isUnlocked) {
      throw new ForbiddenException('Module is locked.');
    }

    const chapterIds = mod.chapters.map((c: any) => c.id);
    const completedChapters = await (
      this.prisma as any
    ).lmsStudentChapterProgress.count({
      where: { studentId, batchId: mod.batchId, chapterId: { in: chapterIds } },
    });
    if (chapterIds.length === 0 || completedChapters < chapterIds.length) {
      throw new ForbiddenException(
        'Complete all chapters in this module before taking the test.',
      );
    }

    if (!mod.test || !mod.test.isPublished || mod.test.questions.length !== 10) {
      throw new NotFoundException('Published 10-question test not available.');
    }

    // Never return correctOptionIndex to students
    return {
      id: mod.test.id,
      moduleId: mod.test.moduleId,
      title: mod.test.title,
      questions: mod.test.questions.map((q: any) => ({
        id: q.id,
        orderIndex: q.orderIndex,
        questionText: q.questionText,
        options: q.options,
      })),
    };
  }

  async submitModuleTest(
    moduleId: string,
    dto: SubmitLmsTestDto,
    actor: AuthenticatedUser,
  ) {
    const studentId = await this.getStudentId(actor);
    const mod = await (this.prisma as any).lmsModule.findUnique({
      where: { id: moduleId },
      include: {
        chapters: { select: { id: true } },
        test: {
          include: { questions: { orderBy: { orderIndex: 'asc' } } },
        },
      },
    });
    if (!mod) throw new NotFoundException('Module not found.');
    await this.assertBatchAccess(mod.batchId, actor, 'READ');

    const isUnlocked = await this.isModuleUnlockedForStudent(
      studentId,
      mod.batchId,
      mod.id,
      mod.orderIndex,
    );
    if (!isUnlocked) {
      throw new ForbiddenException('Module is locked.');
    }

    const chapterIds = mod.chapters.map((c: any) => c.id);
    const completedChapters = await (
      this.prisma as any
    ).lmsStudentChapterProgress.count({
      where: { studentId, batchId: mod.batchId, chapterId: { in: chapterIds } },
    });
    if (chapterIds.length === 0 || completedChapters < chapterIds.length) {
      throw new ForbiddenException(
        'Complete all chapters in this module before submitting the test.',
      );
    }

    if (!mod.test || !mod.test.isPublished || mod.test.questions.length !== 10) {
      throw new BadRequestException('Test is not available for submission.');
    }
    if (dto.answers.length !== 10) {
      throw new BadRequestException('Exactly 10 answers must be submitted.');
    }

    let score = 0;
    const results = mod.test.questions.map((q: any, idx: number) => {
      const selectedIndex = dto.answers[idx];
      const isCorrect = selectedIndex === q.correctOptionIndex;
      if (isCorrect) score++;
      return {
        questionId: q.id,
        orderIndex: q.orderIndex,
        selectedIndex,
        isCorrect,
      };
    });

    const percentage = Math.round((score / 10) * 100);
    const passed = percentage >= 80;

    return this.prisma.$transaction(async (tx: any) => {
      const attempt = await tx.lmsStudentTestAttempt.create({
        data: {
          studentId,
          batchId: mod.batchId,
          testId: mod.test.id,
          score,
          totalQuestions: 10,
          passed,
          answers: dto.answers,
          results,
        },
      });

      let nextModuleUnlocked = false;
      if (passed) {
        await tx.lmsStudentModuleProgress.upsert({
          where: {
            studentId_batchId_moduleId: {
              studentId,
              batchId: mod.batchId,
              moduleId: mod.id,
            },
          },
          update: {
            isUnlocked: true,
            isCompleted: true,
            completedAt: new Date(),
          },
          create: {
            studentId,
            batchId: mod.batchId,
            moduleId: mod.id,
            isUnlocked: true,
            isCompleted: true,
            unlockedAt: new Date(),
            completedAt: new Date(),
          },
        });

        const nextMod = await tx.lmsModule.findFirst({
          where: {
            batchId: mod.batchId,
            orderIndex: mod.orderIndex + 1,
          },
          select: { id: true },
        });
        if (nextMod) {
          await tx.lmsStudentModuleProgress.upsert({
            where: {
              studentId_batchId_moduleId: {
                studentId,
                batchId: mod.batchId,
                moduleId: nextMod.id,
              },
            },
            update: { isUnlocked: true, unlockedAt: new Date() },
            create: {
              studentId,
              batchId: mod.batchId,
              moduleId: nextMod.id,
              isUnlocked: true,
              unlockedAt: new Date(),
            },
          });
          nextModuleUnlocked = true;
        }
      }

      return {
        attemptId: attempt.id,
        score,
        totalQuestions: 10,
        percentage,
        passed,
        nextModuleUnlocked,
      };
    });
  }

  async getModuleTestAttempts(moduleId: string, actor: AuthenticatedUser) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can view all student attempts.');
    }
    const test = await (this.prisma as any).lmsModuleTest.findUnique({
      where: { moduleId },
    });
    if (!test) return [];

    return (this.prisma as any).lmsStudentTestAttempt.findMany({
      where: { testId: test.id },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async getBatchEnrolledStudents(batchId: string, actor: AuthenticatedUser) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can view batch student progress.');
    }
    const enrolments = await this.prisma.enrolment.findMany({
      where: { batchId, status: { not: 'DROPPED' as any } },
      include: {
        student: {
          select: { id: true, studentCode: true, fullName: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return enrolments.map((e: any) => e.student).filter(Boolean);
  }

  async getStudentBatchProgress(
    batchId: string,
    studentId: string,
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can view student progress.');
    }
    const enrolment = await this.prisma.enrolment.findFirst({
      where: { batchId, studentId, status: { not: 'DROPPED' as any } },
      select: { id: true },
    });
    if (!enrolment) {
      throw new NotFoundException('Student is not enrolled in this batch.');
    }

    const [modules, chapProgs, modProgs, attempts] = await Promise.all([
      (this.prisma as any).lmsModule.findMany({
        where: { batchId },
        orderBy: { orderIndex: 'asc' },
        include: {
          chapters: { select: { id: true } },
          test: { select: { id: true, title: true } },
        },
      }),
      (this.prisma as any).lmsStudentChapterProgress.findMany({
        where: { studentId, batchId },
        select: { chapterId: true },
      }),
      (this.prisma as any).lmsStudentModuleProgress.findMany({
        where: { studentId, batchId },
      }),
      (this.prisma as any).lmsStudentTestAttempt.findMany({
        where: { studentId, batchId },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);

    const chapSet = new Set(chapProgs.map((c: any) => c.chapterId));
    const modMap = new Map<string, any>(modProgs.map((m: any) => [m.moduleId, m]));

    return modules.map((mod: any, idx: number) => {
      const mp = modMap.get(mod.id);
      const totalChapters = mod.chapters.length;
      const completedChapters = mod.chapters.filter((c: any) => chapSet.has(c.id)).length;
      const modAttempts = mod.test
        ? attempts.filter((a: any) => a.testId === mod.test.id)
        : [];
      return {
        moduleId: mod.id,
        title: mod.title,
        orderIndex: mod.orderIndex,
        totalChapters,
        completedChapters,
        isUnlocked: idx === 0 || !!mp?.isUnlocked,
        isCompleted: !!mp?.isCompleted,
        attemptsCount: modAttempts.length,
        lastAttempt: modAttempts[0]
          ? { score: modAttempts[0].score, passed: modAttempts[0].passed }
          : null,
      };
    });
  }

  async resetStudentModuleProgress(
    batchId: string,
    studentId: string,
    moduleId: string,
    actor: AuthenticatedUser,
  ) {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenException('Only Admin can reset student module progress.');
    }
    const enrolment = await this.prisma.enrolment.findFirst({
      where: { batchId, studentId, status: { not: 'DROPPED' as any } },
      select: { id: true },
    });
    if (!enrolment) {
      throw new NotFoundException('Student is not enrolled in this batch.');
    }

    const mod = await (this.prisma as any).lmsModule.findUnique({
      where: { id: moduleId },
      include: {
        chapters: {
          include: { materials: { select: { id: true } } },
        },
      },
    });
    if (!mod || mod.batchId !== batchId) {
      throw new NotFoundException('Module not found in the selected batch.');
    }

    const chapterIds = mod.chapters.map((c: any) => c.id);
    const materialIds = mod.chapters.flatMap((c: any) =>
      c.materials.map((m: any) => m.id),
    );

    const result = await this.prisma.$transaction(async (tx: any) => {
      const delMat = materialIds.length
        ? await tx.lmsStudentMaterialProgress.deleteMany({
            where: { studentId, batchId, materialId: { in: materialIds } },
          })
        : { count: 0 };
      const delChap = chapterIds.length
        ? await tx.lmsStudentChapterProgress.deleteMany({
            where: { studentId, batchId, chapterId: { in: chapterIds } },
          })
        : { count: 0 };

      await tx.lmsStudentModuleProgress.upsert({
        where: {
          studentId_batchId_moduleId: { studentId, batchId, moduleId },
        },
        update: {
          isUnlocked: mod.orderIndex === 1,
          isCompleted: false,
          completedAt: null,
        },
        create: {
          studentId,
          batchId,
          moduleId,
          isUnlocked: mod.orderIndex === 1,
          isCompleted: false,
          unlockedAt: mod.orderIndex === 1 ? new Date() : null,
        },
      });

      const laterModules = await tx.lmsModule.findMany({
        where: { batchId, orderIndex: { gt: mod.orderIndex } },
        select: { id: true },
      });
      const laterIds = laterModules.map((m: any) => m.id);
      if (laterIds.length > 0) {
        await tx.lmsStudentModuleProgress.updateMany({
          where: { studentId, batchId, moduleId: { in: laterIds } },
          data: {
            isUnlocked: false,
            isCompleted: false,
            unlockedAt: null,
            completedAt: null,
          },
        });
      }

      return {
        reset: true,
        studentId,
        batchId,
        moduleId,
        deletedMaterials: delMat.count,
        deletedChapters: delChap.count,
        lockedSubsequentModules: laterIds.length,
        resetBy: actor.userId,
        resetAt: new Date().toISOString(),
      };
    });

    try {
      await (this.prisma as any).auditLog?.create({
        data: {
          actorId: actor.userId,
          action: 'LMS_MODULE_PROGRESS_RESET',
          entityType: 'LmsModule',
          entityId: moduleId,
          metadata: { batchId, studentId, moduleId },
        },
      });
    } catch {
      // Non-blocking if auditLog table/mock is unavailable
    }

    return result;
  }

  async getManagerDashboard() {
    const [
      totalCourses,
      activeBatches,
      assignedFaculty,
      enrolledStudents,
      totalLmsModules,
      publishedMaterials,
      recordedLectures,
      pendingAssessments,
      completedModuleProgress,
      incompleteModuleProgress,
      recentMaterials,
    ] = await Promise.all([
      this.prisma.course.count({ where: { isActive: true } }),
      this.prisma.batch.count({ where: { status: { in: ['UPCOMING', 'ONGOING'] } } }),
      this.prisma.batch.findMany({
        where: { instructorId: { not: null } },
        select: { instructorId: true },
        distinct: ['instructorId'],
      }),
      this.prisma.enrolment.count({ where: { status: 'ENROLLED' } }),
      this.prisma.lmsModule.count(),
      this.prisma.lmsMaterial.count(),
      this.prisma.lmsMaterial.count({ where: { type: 'VIDEO' } }),
      this.prisma.lmsModuleTest.count({ where: { isPublished: false } }),
      this.prisma.lmsStudentModuleProgress.count({ where: { isCompleted: true } }),
      this.prisma.lmsStudentModuleProgress.count({ where: { isCompleted: false } }),
      this.prisma.lmsMaterial.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          type: true,
          createdAt: true,
          chapter: {
            select: {
              title: true,
              module: { select: { title: true, batchId: true } },
            },
          },
        },
      }),
    ]);

    return {
      totalCourses,
      activeBatches,
      assignedFaculty: assignedFaculty.length,
      enrolledStudents,
      totalLmsModules,
      publishedMaterials,
      recordedLectures,
      pendingAssessments,
      completedStudentsCount: completedModuleProgress,
      incompleteProgressStudentsCount: incompleteModuleProgress,
      recentActivities: recentMaterials.map((m) => ({
        id: m.id,
        title: m.title,
        type: m.type,
        moduleTitle: m.chapter?.module?.title ?? 'Module',
        chapterTitle: m.chapter?.title ?? 'Chapter',
        createdAt: m.createdAt,
      })),
    };
  }

  async getManagerProgress() {
    const batches = await this.prisma.batch.findMany({
      where: { status: { in: ['UPCOMING', 'ONGOING', 'COMPLETED'] } },
      select: {
        id: true,
        batchCode: true,
        name: true,
        course: { select: { id: true, title: true, code: true } },
        enrolments: {
          where: { status: 'ENROLLED' },
          select: {
            studentId: true,
            student: { select: { id: true, fullName: true, studentCode: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const batchIds = batches.map((b) => b.id);
    const [modules, materialProgress, testAttempts] = await Promise.all([
      this.prisma.lmsModule.findMany({
        where: { batchId: { in: batchIds } },
        select: {
          id: true,
          batchId: true,
          chapters: {
            select: {
              materials: { select: { id: true } },
            },
          },
          test: { select: { id: true, isPublished: true } },
        },
      }),
      this.prisma.lmsStudentMaterialProgress.findMany({
        where: { batchId: { in: batchIds } },
        select: { studentId: true, batchId: true, materialId: true, completedAt: true },
      }),
      this.prisma.lmsStudentTestAttempt.findMany({
        where: { batchId: { in: batchIds } },
        select: { studentId: true, batchId: true, testId: true, passed: true, submittedAt: true },
      }),
    ]);

    return batches.map((batch) => {
      const batchModules = modules.filter((m) => m.batchId === batch.id);
      const totalMaterials = batchModules.reduce(
        (acc, m) => acc + m.chapters.reduce((cAcc, c) => cAcc + c.materials.length, 0),
        0,
      );
      const requiredTests = batchModules.filter((m) => m.test?.isPublished).length;

      const students = batch.enrolments.map((enr) => {
        const completedMaterials = materialProgress.filter(
          (p) => p.batchId === batch.id && p.studentId === enr.studentId,
        ).length;
        const passedTests = new Set(
          testAttempts
            .filter((t) => t.batchId === batch.id && t.studentId === enr.studentId && t.passed)
            .map((t) => t.testId),
        ).size;
        const totalUnits = totalMaterials + requiredTests;
        const completedUnits = completedMaterials + passedTests;
        const percentage = totalUnits > 0 ? Math.min(100, Math.round((completedUnits / totalUnits) * 100)) : 0;

        return {
          studentId: enr.student.id,
          studentName: enr.student.fullName,
          studentCode: enr.student.studentCode,
          completedMaterials,
          totalMaterials,
          passedTests,
          requiredTests,
          progressPercentage: percentage,
          isCompleted: totalUnits > 0 && completedUnits >= totalUnits,
        };
      });

      const avgProgress =
        students.length > 0
          ? Math.round(students.reduce((s, st) => s + st.progressPercentage, 0) / students.length)
          : 0;

      return {
        batchId: batch.id,
        batchCode: batch.batchCode,
        batchName: batch.name,
        courseTitle: batch.course.title,
        courseCode: batch.course.code,
        totalStudents: students.length,
        averageProgressPercentage: avgProgress,
        completedStudents: students.filter((s) => s.isCompleted).length,
        students,
      };
    });
  }

  async getVideoProgress(materialId: string, actor: AuthenticatedUser) {
    const student = await this.prisma.profileStudent.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });
    if (!student) {
      throw new ForbiddenException('Student profile not found.');
    }

    const material = await this.prisma.lmsMaterial.findUnique({
      where: { id: materialId },
      include: { chapter: { include: { module: true } } },
    });
    if (!material) {
      throw new NotFoundException('Material not found.');
    }

    const batchId = material.chapter.module.batchId;
    const enrolment = await this.prisma.enrolment.findFirst({
      where: { studentId: student.id, batchId, status: 'ENROLLED' },
      select: { id: true },
    });
    if (!enrolment) {
      throw new ForbiddenException('You are not enrolled in this batch.');
    }

    const progress = await this.prisma.lmsStudentMaterialProgress.findUnique({
      where: {
        studentId_batchId_materialId: {
          studentId: student.id,
          batchId,
          materialId,
        },
      },
    });

    const duration = progress?.durationSeconds ?? material.durationSeconds ?? null;
    const watched = progress?.watchedSeconds ?? 0;
    const coveragePercentage =
      duration && duration > 0 ? Math.min(100, Math.round((watched / duration) * 100)) : 0;

    return {
      materialId,
      lastPositionSeconds: progress?.lastPositionSeconds ?? 0,
      watchedSeconds: watched,
      durationSeconds: duration,
      lastWatchedAt: progress?.lastWatchedAt ?? null,
      completedAt: progress?.completedAt ?? null,
      coveragePercentage,
    };
  }

  async updateVideoProgress(
    materialId: string,
    dto: {
      lastPositionSeconds: number;
      durationSeconds?: number;
      watchedInterval?: { start: number; end: number };
    },
    actor: AuthenticatedUser,
  ) {
    const student = await this.prisma.profileStudent.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });
    if (!student) {
      throw new ForbiddenException('Student profile not found.');
    }

    const material = await this.prisma.lmsMaterial.findUnique({
      where: { id: materialId },
      include: { chapter: { include: { module: true } } },
    });
    if (!material) {
      throw new NotFoundException('Material not found.');
    }

    const batchId = material.chapter.module.batchId;
    const enrolment = await this.prisma.enrolment.findFirst({
      where: { studentId: student.id, batchId, status: 'ENROLLED' },
      select: { id: true },
    });
    if (!enrolment) {
      throw new ForbiddenException('You are not enrolled in this batch.');
    }

    const effectiveDuration = dto.durationSeconds ?? material.durationSeconds ?? undefined;
    if (effectiveDuration !== undefined && dto.lastPositionSeconds > effectiveDuration) {
      throw new BadRequestException('Playback position cannot exceed video duration.');
    }

    const existing = await this.prisma.lmsStudentMaterialProgress.findUnique({
      where: {
        studentId_batchId_materialId: {
          studentId: student.id,
          batchId,
          materialId,
        },
      },
    });

    const rawIntervals: Array<[number, number]> = Array.isArray(existing?.watchedIntervals)
      ? (existing.watchedIntervals as Array<[number, number]>)
      : [];

    if (dto.watchedInterval) {
      const { start, end } = dto.watchedInterval;
      if (end < start) {
        throw new BadRequestException('Invalid watched interval: end must be >= start.');
      }
      if (end - start > 60) {
        throw new BadRequestException('Watched interval jump exceeds maximum allowed heartbeat window.');
      }
      if (effectiveDuration === undefined || end <= effectiveDuration) {
        rawIntervals.push([start, end]);
      }
    }

    const merged = this.mergeIntervals(rawIntervals);
    const watchedSeconds = merged.reduce((sum, [s, e]) => sum + Math.max(0, e - s), 0);
    const coverageRatio =
      effectiveDuration && effectiveDuration > 0 ? watchedSeconds / effectiveDuration : 0;
    const rawThreshold = Number(process.env.LMS_VIDEO_COMPLETION_THRESHOLD ?? 0.9);
    const completionThreshold =
      Number.isFinite(rawThreshold) && rawThreshold > 0 && rawThreshold <= 1 ? rawThreshold : 0.9;
    const shouldComplete =
      existing?.completedAt != null ||
      (effectiveDuration !== undefined && coverageRatio >= completionThreshold);

    const updated = await this.prisma.lmsStudentMaterialProgress.upsert({
      where: {
        studentId_batchId_materialId: {
          studentId: student.id,
          batchId,
          materialId,
        },
      },
      create: {
        studentId: student.id,
        batchId,
        materialId,
        lastPositionSeconds: dto.lastPositionSeconds,
        watchedSeconds,
        durationSeconds: effectiveDuration ?? null,
        watchedIntervals: merged,
        lastWatchedAt: new Date(),
        completedAt: shouldComplete ? new Date() : null,
      },
      update: {
        lastPositionSeconds: dto.lastPositionSeconds,
        watchedSeconds,
        durationSeconds: effectiveDuration ?? existing?.durationSeconds ?? null,
        watchedIntervals: merged,
        lastWatchedAt: new Date(),
        completedAt: existing?.completedAt ?? (shouldComplete ? new Date() : null),
      },
    });

    return {
      materialId,
      lastPositionSeconds: updated.lastPositionSeconds,
      watchedSeconds: updated.watchedSeconds,
      durationSeconds: updated.durationSeconds,
      lastWatchedAt: updated.lastWatchedAt,
      completedAt: updated.completedAt,
      coveragePercentage:
        updated.durationSeconds && updated.durationSeconds > 0
          ? Math.min(100, Math.round((updated.watchedSeconds / updated.durationSeconds) * 100))
          : 0,
    };
  }

  private mergeIntervals(intervals: Array<[number, number]>): Array<[number, number]> {
    if (intervals.length === 0) return [];
    const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const [start, end] = sorted[i];
      const last = merged[merged.length - 1];
      if (start <= last[1]) {
        last[1] = Math.max(last[1], end);
      } else {
        merged.push([start, end]);
      }
    }
    return merged;
  }

  async getStudentCoursesProgress(actor: AuthenticatedUser) {
    const student = await this.prisma.profileStudent.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });
    if (!student) {
      throw new ForbiddenException('Student profile not found.');
    }

    const enrolments = await this.prisma.enrolment.findMany({
      where: { studentId: student.id, status: 'ENROLLED' },
      select: {
        batchId: true,
        batch: {
          select: {
            id: true,
            batchCode: true,
            name: true,
            course: { select: { id: true, title: true, code: true } },
          },
        },
      },
    });

    const batchIds = enrolments.map((e) => e.batchId);
    if (batchIds.length === 0) return [];

    const [modules, matProg, chapProg, modProg, testAttempts] = await Promise.all([
      this.prisma.lmsModule.findMany({
        where: { batchId: { in: batchIds } },
        orderBy: { orderIndex: 'asc' },
        include: {
          chapters: {
            orderBy: { orderIndex: 'asc' },
            include: {
              materials: { orderBy: { orderIndex: 'asc' } },
            },
          },
          test: { select: { id: true, isPublished: true } },
        },
      }),
      this.prisma.lmsStudentMaterialProgress.findMany({
        where: { studentId: student.id, batchId: { in: batchIds }, completedAt: { not: null } },
        select: { batchId: true, materialId: true },
      }),
      this.prisma.lmsStudentChapterProgress.findMany({
        where: { studentId: student.id, batchId: { in: batchIds } },
        select: { batchId: true, chapterId: true },
      }),
      this.prisma.lmsStudentModuleProgress.findMany({
        where: { studentId: student.id, batchId: { in: batchIds }, isCompleted: true },
        select: { batchId: true, moduleId: true },
      }),
      this.prisma.lmsStudentTestAttempt.findMany({
        where: { studentId: student.id, batchId: { in: batchIds }, passed: true },
        select: { batchId: true, testId: true },
      }),
    ]);

    return enrolments.map((enr) => {
      const bModules = modules.filter((m) => m.batchId === enr.batchId);
      const completedMatIds = new Set(matProg.filter((p) => p.batchId === enr.batchId).map((p) => p.materialId));
      const completedChapCount = chapProg.filter((p) => p.batchId === enr.batchId).length;
      const completedModCount = modProg.filter((p) => p.batchId === enr.batchId).length;
      const passedTestIds = new Set(testAttempts.filter((t) => t.batchId === enr.batchId).map((t) => t.testId));

      let totalMaterials = 0;
      let totalChapters = 0;
      let requiredTests = 0;
      let continueLearning: { moduleId: string; chapterId: string; materialId: string; materialTitle: string } | null = null;

      for (const mod of bModules) {
        if (mod.test?.isPublished) requiredTests += 1;
        for (const chap of mod.chapters) {
          totalChapters += 1;
          for (const mat of chap.materials) {
            totalMaterials += 1;
            if (!continueLearning && !completedMatIds.has(mat.id)) {
              continueLearning = {
                moduleId: mod.id,
                chapterId: chap.id,
                materialId: mat.id,
                materialTitle: mat.title,
              };
            }
          }
        }
      }

      const totalUnits = totalMaterials + requiredTests;
      const completedUnits = completedMatIds.size + passedTestIds.size;
      const progressPercentage = totalUnits > 0 ? Math.min(100, Math.round((completedUnits / totalUnits) * 100)) : 0;

      return {
        batchId: enr.batch.id,
        batchCode: enr.batch.batchCode,
        batchName: enr.batch.name,
        courseTitle: enr.batch.course.title,
        courseCode: enr.batch.course.code,
        completedMaterials: completedMatIds.size,
        totalMaterials,
        completedChapters: completedChapCount,
        totalChapters,
        completedModules: completedModCount,
        totalModules: bModules.length,
        passedTests: passedTestIds.size,
        requiredTests,
        progressPercentage,
        isCompleted: totalUnits > 0 && completedUnits >= totalUnits,
        continueLearning,
      };
    });
  }
}
