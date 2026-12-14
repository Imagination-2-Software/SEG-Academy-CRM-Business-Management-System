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
  StudyMaterialsStorageService,
  UploadedMaterialFile,
} from './study-materials-storage.service';
import {
  CreateStudyMaterialDto,
  UpdateStudyMaterialDto,
  QueryStudyMaterialsDto,
} from './dto/study-material.dto';
import { AuthenticatedUser } from '../auth';
import { Prisma, EnrolmentStatus } from '@seg/database';

export const STUDY_MATERIAL_INCLUDE_RELATIONS = {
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
      instructorId: true,
      status: true,
    },
  },
  uploader: {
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
} as const;

@Injectable()
export class StudyMaterialsService {
  private readonly logger = new Logger(StudyMaterialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly storageService: StudyMaterialsStorageService,
  ) {}

  // ---------------------------------------------------------------------------
  // AUTHORIZATION SCOPING HELPERS
  // ---------------------------------------------------------------------------

  /**
   * Retrieves all active cohort batch IDs and course IDs for an enrolled student.
   */
  private async getStudentEnrolmentContext(actor: AuthenticatedUser) {
    let studentId = actor.studentId;
    if (!studentId) {
      const student = await this.prisma.profileStudent.findUnique({
        where: { userId: actor.userId },
        select: { id: true },
      });
      studentId = student?.id;
    }

    if (!studentId) {
      throw new ForbiddenException(
        'Student profile record not found for authenticated user.',
      );
    }

    const enrolments = await this.prisma.enrolment.findMany({
      where: {
        studentId,
        status: { in: [EnrolmentStatus.ENROLLED, EnrolmentStatus.GRADUATED] },
      },
      include: {
        batch: { select: { id: true, courseId: true } },
      },
    });

    const enrolledBatchIds = enrolments.map((e) => e.batchId);
    const enrolledCourseIds = Array.from(
      new Set(enrolments.map((e) => e.batch.courseId)),
    );

    return { studentId, enrolledBatchIds, enrolledCourseIds };
  }

  /**
   * Retrieves all batch IDs and course IDs instructed by a faculty staff member.
   */
  private async getTrainerInstructionContext(actor: AuthenticatedUser) {
    let employeeId = actor.employeeId;
    if (!employeeId) {
      const employee = await this.prisma.profileEmployee.findUnique({
        where: { userId: actor.userId },
        select: { id: true },
      });
      employeeId = employee?.id;
    }

    if (!employeeId) {
      throw new ForbiddenException(
        'Faculty employee profile not found for authenticated user.',
      );
    }

    const instructedBatches = await this.prisma.batch.findMany({
      where: { instructorId: employeeId },
      select: { id: true, courseId: true },
    });

    const instructedBatchIds = instructedBatches.map((b) => b.id);
    const instructedCourseIds = Array.from(
      new Set(instructedBatches.map((b) => b.courseId)),
    );

    return { employeeId, instructedBatchIds, instructedCourseIds };
  }

  /**
   * Validates whether an actor has permission to read/download a specific study material.
   */
  private async verifyUserCanAccessMaterial(
    material: {
      courseId: string;
      batchId?: string | null;
      uploadedById?: string | null;
      isPublished: boolean;
      batch?: { instructorId?: string | null } | null;
    },
    actor: AuthenticatedUser,
  ): Promise<void> {
    const isSuperOrAdmin =
      actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles.includes('ADMIN');
    if (isSuperOrAdmin) return;

    if (actor.roles.includes('TRAINER_FACULTY')) {
      const { employeeId, instructedBatchIds, instructedCourseIds } =
        await this.getTrainerInstructionContext(actor);

      const isUploader = material.uploadedById === employeeId;
      const instructsCourse = instructedCourseIds.includes(material.courseId);
      const instructsBatch =
        material.batchId && instructedBatchIds.includes(material.batchId);

      if (!isUploader && !instructsCourse && !instructsBatch) {
        throw new ForbiddenException(
          'Faculty trainers can only access study materials for courses or batches they instruct.',
        );
      }
      return;
    }

    if (actor.roles.includes('STUDENT')) {
      if (!material.isPublished) {
        throw new ForbiddenException(
          'This study material has been archived or unpublished.',
        );
      }

      const { enrolledBatchIds, enrolledCourseIds } =
        await this.getStudentEnrolmentContext(actor);

      const isCourseEnrolled =
        !material.batchId && enrolledCourseIds.includes(material.courseId);
      const isBatchEnrolled =
        material.batchId && enrolledBatchIds.includes(material.batchId);

      if (!isCourseEnrolled && !isBatchEnrolled) {
        throw new ForbiddenException(
          'You do not have active enrolment access to this study material.',
        );
      }
      return;
    }

    throw new ForbiddenException(
      'You do not have permission to access academic study materials.',
    );
  }

  /**
   * Verifies that the specified batch belongs to the selected course.
   */
  private async validateBatchAndCourse(
    tx: Prisma.TransactionClient,
    courseId: string,
    batchId?: string | null,
  ) {
    const course = await tx.course.findUnique({
      where: { id: courseId },
      select: { id: true, code: true, title: true, isActive: true },
    });
    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found.`);
    }

    if (batchId) {
      const batch = await tx.batch.findUnique({
        where: { id: batchId },
        select: {
          id: true,
          batchCode: true,
          name: true,
          courseId: true,
          instructorId: true,
          status: true,
        },
      });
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

    return { course, batch: null };
  }

  // ---------------------------------------------------------------------------
  // PAYLOAD VALIDATION HELPERS
  // ---------------------------------------------------------------------------

  /**
   * Checks whether a faculty trainer is authorized for a specific (courseId, batchId) cohort scope.
   * When a batchId is specified, the trainer must be assigned to that exact batch (prevents
   * cross-batch writes into another trainer's cohort within the same course).
   */
  private isTrainerAuthorizedForCohort(
    context: { instructedBatchIds: string[]; instructedCourseIds: string[] },
    courseId: string,
    batchId?: string | null,
  ): boolean {
    if (batchId) {
      return (
        context.instructedCourseIds.includes(courseId) &&
        context.instructedBatchIds.includes(batchId)
      );
    }
    return context.instructedCourseIds.includes(courseId);
  }

  /**
   * Ensures any client-declared fileFormat strictly aligns with server-verified signature format.
   */
  private assertDeclaredFormatMatches(
    declaredFormat: string | undefined,
    canonicalFormat: string,
  ): void {
    if (!declaredFormat) return;
    const normalizedDeclared =
      declaredFormat.trim().toUpperCase() === 'JPG'
        ? 'JPEG'
        : declaredFormat.trim().toUpperCase();
    if (normalizedDeclared !== canonicalFormat) {
      throw new BadRequestException(
        `Declared fileFormat "${declaredFormat}" does not match verified binary format "${canonicalFormat}".`,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC CRUD OPERATIONS
  // ---------------------------------------------------------------------------

  /**
   * Create a new study material record from a validated multipart upload with persistent storage and audit logging.
   * Rejects metadata-only creations without a verified persisted file.
   */
  async create(
    dto: CreateStudyMaterialDto,
    file: UploadedMaterialFile | undefined,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const isSuperOrAdmin =
      actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles.includes('ADMIN');

    let uploaderEmployeeId = actor.employeeId;

    if (!isSuperOrAdmin) {
      if (actor.roles.includes('TRAINER_FACULTY')) {
        const trainerContext = await this.getTrainerInstructionContext(actor);
        uploaderEmployeeId = trainerContext.employeeId;

        if (
          !this.isTrainerAuthorizedForCohort(
            trainerContext,
            dto.courseId,
            dto.batchId,
          )
        ) {
          throw new ForbiddenException(
            'Faculty trainers can only upload materials for courses or cohorts they instruct.',
          );
        }
      } else {
        throw new ForbiddenException(
          'Insufficient permissions to upload or publish academic study materials.',
        );
      }
    }

    // Reject metadata-only or empty multipart uploads
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException(
        'A non-empty binary file must be uploaded under multipart form-data field "file". Metadata-only uploads are not permitted.',
      );
    }

    // Pre-validate binary content, extension, MIME, and declared format consistency before storage write
    const preValidation = this.storageService.validatePayload(
      file.buffer,
      file.originalname,
      file.mimetype,
      file.size,
    );
    this.assertDeclaredFormatMatches(dto.fileFormat, preValidation.canonicalFormat);

    // Pre-verify course and batch integrity before uploading file blob
    await this.validateBatchAndCourse(this.prisma, dto.courseId, dto.batchId);

    // Persist file into private isolated object storage (fails closed if unconfigured)
    const uploadRes = await this.storageService.storeFile({
      buffer: file.buffer,
      courseId: dto.courseId,
      originalName: file.originalname,
      declaredMime: file.mimetype,
      reportedSize: file.size,
    });

    const computedFileSize = `${(uploadRes.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`;

    let material;
    try {
      material = await this.prisma.$transaction(async (tx) => {
        // 1. Re-verify batch-course integrity inside transaction
        await this.validateBatchAndCourse(tx, dto.courseId, dto.batchId);

        // 2. Ensure storageKey uniqueness
        const existingKey = await tx.studyMaterial.findUnique({
          where: { storageKey: uploadRes.storageKey },
        });
        if (existingKey) {
          throw new ConflictException(
            `A study material with storage key "${uploadRes.storageKey}" already exists.`,
          );
        }

        // 3. Create record only after verified persistent file storage
        return tx.studyMaterial.create({
          data: {
            title: dto.title.trim(),
            description: dto.description?.trim() || null,
            courseId: dto.courseId,
            batchId: dto.batchId || null,
            category: dto.category,
            fileFormat: uploadRes.canonicalFormat,
            fileSize: computedFileSize,
            storageKey: uploadRes.storageKey,
            storageBucket: uploadRes.storageBucket,
            uploadedById: uploaderEmployeeId || null,
            isPublished: dto.isPublished !== undefined ? dto.isPublished : true,
          },
          include: STUDY_MATERIAL_INCLUDE_RELATIONS,
        });
      });
    } catch (err) {
      // Compensating cleanup if DB persistence fails after file upload
      await this.storageService.deleteFile(uploadRes.storageKey).catch((cleanupErr) => {
        this.logger.warn(
          `Failed compensating storage cleanup for "${uploadRes.storageKey}": ${cleanupErr?.message}`,
        );
      });
      throw err;
    }

    await this.auditService.log({
      action: 'STUDY_MATERIAL_CREATED',
      resource: 'StudyMaterial',
      resourceId: material.id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        materialId: material.id,
        title: material.title,
        courseId: material.courseId,
        batchId: material.batchId,
        category: material.category,
        fileFormat: material.fileFormat,
        storageKey: material.storageKey,
        storageBucket: material.storageBucket,
        isPublished: material.isPublished,
      },
    });

    return material;
  }

  /**
   * List and filter study materials with role-based visibility scoping and pagination.
   */
  async findAll(query: QueryStudyMaterialsDto, actor: AuthenticatedUser) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.StudyMaterialWhereInput = {};

    if (query.courseId) {
      where.courseId = query.courseId;
    }
    if (query.batchId) {
      where.batchId = query.batchId;
    }
    if (query.category) {
      where.category = query.category;
    }
    if (query.isPublished !== undefined) {
      where.isPublished = query.isPublished;
    }

    // Role-based visibility scoping
    const isSuperOrAdmin =
      actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles.includes('ADMIN');

    if (!isSuperOrAdmin) {
      if (actor.roles.includes('TRAINER_FACULTY')) {
        const { employeeId, instructedBatchIds, instructedCourseIds } =
          await this.getTrainerInstructionContext(actor);

        where.OR = [
          { uploadedById: employeeId },
          { courseId: { in: instructedCourseIds } },
          { batchId: { in: instructedBatchIds } },
        ];
      } else if (actor.roles.includes('STUDENT')) {
        const { enrolledBatchIds, enrolledCourseIds } =
          await this.getStudentEnrolmentContext(actor);

        // Students can only see published materials for enrolled courses/batches
        where.isPublished = true;
        where.OR = [
          { courseId: { in: enrolledCourseIds }, batchId: null },
          { batchId: { in: enrolledBatchIds } },
        ];
      } else {
        throw new ForbiddenException(
          'You do not have permission to view study materials.',
        );
      }
    }

    // Free text search
    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      const searchConditions: Prisma.StudyMaterialWhereInput[] = [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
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

    const [total, materials] = await Promise.all([
      this.prisma.studyMaterial.count({ where }),
      this.prisma.studyMaterial.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: STUDY_MATERIAL_INCLUDE_RELATIONS,
      }),
    ]);

    return {
      data: materials,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Find single study material by ID with authorization verification.
   */
  async findOne(id: string, actor: AuthenticatedUser) {
    const material = await this.prisma.studyMaterial.findUnique({
      where: { id },
      include: STUDY_MATERIAL_INCLUDE_RELATIONS,
    });

    if (!material) {
      throw new NotFoundException(`Study material with ID "${id}" not found.`);
    }

    await this.verifyUserCanAccessMaterial(material, actor);

    return material;
  }

  /**
   * Update study material metadata or replace file payload via multipart upload.
   * Enforces independent source & destination course/batch scoping for faculty trainers.
   */
  async update(
    id: string,
    dto: UpdateStudyMaterialDto,
    file: UploadedMaterialFile | undefined,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.studyMaterial.findUnique({
      where: { id },
      include: STUDY_MATERIAL_INCLUDE_RELATIONS,
    });

    if (!existing) {
      throw new NotFoundException(`Study material with ID "${id}" not found.`);
    }

    const targetCourseId = dto.courseId ?? existing.courseId;
    const targetBatchId =
      dto.batchId !== undefined ? dto.batchId : existing.batchId;

    // Role-based authorization for source AND destination courses/batches
    const isSuperOrAdmin =
      actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles.includes('ADMIN');

    if (!isSuperOrAdmin) {
      if (actor.roles.includes('TRAINER_FACULTY')) {
        const trainerContext = await this.getTrainerInstructionContext(actor);

        const isUploader = existing.uploadedById === trainerContext.employeeId;
        const canAccessSource =
          isUploader ||
          this.isTrainerAuthorizedForCohort(
            trainerContext,
            existing.courseId,
            existing.batchId,
          );

        if (!canAccessSource) {
          throw new ForbiddenException(
            'Faculty trainers are only authorized to modify materials they uploaded or for cohorts they instruct.',
          );
        }

        // Verify destination course and batch independently of existing material's course/uploader status
        if (
          !this.isTrainerAuthorizedForCohort(
            trainerContext,
            targetCourseId,
            targetBatchId,
          )
        ) {
          throw new ForbiddenException(
            'Faculty trainers cannot update or reassign study materials to courses or cohorts outside their authorized instruction scope.',
          );
        }
      } else {
        throw new ForbiddenException(
          'Insufficient permissions to modify study materials.',
        );
      }
    }

    // Verify destination course and batch relationship BEFORE any storage upload or DB write
    if (dto.courseId !== undefined || dto.batchId !== undefined) {
      await this.validateBatchAndCourse(this.prisma, targetCourseId, targetBatchId);
    }

    let finalStorageKey = existing.storageKey;
    let finalStorageBucket = existing.storageBucket;
    let finalFileSize = existing.fileSize;
    let finalFileFormat = existing.fileFormat;
    let uploadedNewKey: string | null = null;

    if (file) {
      if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
        throw new BadRequestException(
          'Replacement binary file payload cannot be empty.',
        );
      }

      const preValidation = this.storageService.validatePayload(
        file.buffer,
        file.originalname,
        file.mimetype,
        file.size,
      );
      this.assertDeclaredFormatMatches(dto.fileFormat, preValidation.canonicalFormat);

      const uploadRes = await this.storageService.storeFile({
        buffer: file.buffer,
        courseId: targetCourseId,
        originalName: file.originalname,
        declaredMime: file.mimetype,
        reportedSize: file.size,
      });
      uploadedNewKey = uploadRes.storageKey;
      finalStorageKey = uploadRes.storageKey;
      finalStorageBucket = uploadRes.storageBucket;
      finalFileFormat = uploadRes.canonicalFormat;
      finalFileSize = `${(uploadRes.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`;
    } else if (dto.fileFormat) {
      this.assertDeclaredFormatMatches(dto.fileFormat, existing.fileFormat);
    }

    let updated;
    try {
      updated = await this.prisma.$transaction(async (tx) => {
        // 1. Verify batch-course integrity if either modified
        if (dto.courseId || dto.batchId !== undefined) {
          await this.validateBatchAndCourse(tx, targetCourseId, targetBatchId);
        }

        // 2. Perform update
        return tx.studyMaterial.update({
          where: { id },
          data: {
            title: dto.title ? dto.title.trim() : undefined,
            description:
              dto.description !== undefined ? dto.description?.trim() || null : undefined,
            courseId: dto.courseId,
            batchId: dto.batchId !== undefined ? dto.batchId : undefined,
            category: dto.category,
            fileFormat: uploadedNewKey ? finalFileFormat : undefined,
            fileSize: uploadedNewKey ? finalFileSize : undefined,
            storageKey: uploadedNewKey ? finalStorageKey : undefined,
            storageBucket: uploadedNewKey ? finalStorageBucket : undefined,
            isPublished: dto.isPublished,
          },
          include: STUDY_MATERIAL_INCLUDE_RELATIONS,
        });
      });
    } catch (err) {
      if (uploadedNewKey) {
        await this.storageService.deleteFile(uploadedNewKey).catch((cleanupErr) => {
          this.logger.warn(
            `Failed compensating cleanup for replacement object "${uploadedNewKey}": ${cleanupErr?.message}`,
          );
        });
      }
      throw err;
    }

    if (uploadedNewKey && existing.storageKey && existing.storageKey !== uploadedNewKey) {
      await this.storageService.deleteFile(existing.storageKey).catch((cleanupErr) => {
        this.logger.warn(
          `Failed cleanup of superseded storage object "${existing.storageKey}": ${cleanupErr?.message}`,
        );
      });
    }

    await this.auditService.log({
      action: 'STUDY_MATERIAL_UPDATED',
      resource: 'StudyMaterial',
      resourceId: updated.id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        materialId: updated.id,
        modifiedFields: Object.keys(dto),
        title: updated.title,
        isPublished: updated.isPublished,
      },
    });

    return updated;
  }

  /**
   * Delete or archive study material with security verification and storage cleanup.
   */
  async remove(
    id: string,
    permanent: boolean,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.studyMaterial.findUnique({
      where: { id },
      include: STUDY_MATERIAL_INCLUDE_RELATIONS,
    });

    if (!existing) {
      throw new NotFoundException(`Study material with ID "${id}" not found.`);
    }

    const isSuperOrAdmin =
      actor.roles.includes('FOUNDER_SUPER_ADMIN') ||
      actor.roles.includes('ADMIN');

    if (!isSuperOrAdmin) {
      if (actor.roles.includes('TRAINER_FACULTY')) {
        const { employeeId, instructedBatchIds, instructedCourseIds } =
          await this.getTrainerInstructionContext(actor);

        const isUploader = existing.uploadedById === employeeId;
        const instructsCourse = instructedCourseIds.includes(existing.courseId);
        const instructsBatch =
          existing.batchId && instructedBatchIds.includes(existing.batchId);

        if (!isUploader && !instructsCourse && !instructsBatch) {
          throw new ForbiddenException(
            'Faculty trainers can only delete or archive materials they uploaded or for cohorts they instruct.',
          );
        }

        // Faculty trainers can only soft-delete / archive
        if (permanent) {
          throw new ForbiddenException(
            'Permanent deletion of curriculum assets is restricted to Super Administrators.',
          );
        }
      } else {
        throw new ForbiddenException(
          'Insufficient permissions to delete or archive study materials.',
        );
      }
    }

    if (permanent) {
      await this.prisma.$transaction(async (tx) => {
        await tx.studyMaterial.delete({
          where: { id },
        });
        await this.storageService.deleteFile(existing.storageKey);
      });

      await this.auditService.log({
        action: 'STUDY_MATERIAL_DELETED',
        resource: 'StudyMaterial',
        resourceId: id,
        actorUserId: actor.userId,
        ipAddress: clientMeta?.ipAddress,
        userAgent: clientMeta?.userAgent,
        payload: {
          materialId: id,
          title: existing.title,
          storageKey: existing.storageKey,
          permanent: true,
        },
      });

      return {
        success: true,
        message: `Study material "${existing.title}" permanently removed.`,
        id,
      };
    } else {
      // Soft deletion / archival
      const archived = await this.prisma.studyMaterial.update({
        where: { id },
        data: { isPublished: false },
        include: STUDY_MATERIAL_INCLUDE_RELATIONS,
      });

      await this.auditService.log({
        action: 'STUDY_MATERIAL_ARCHIVED',
        resource: 'StudyMaterial',
        resourceId: id,
        actorUserId: actor.userId,
        ipAddress: clientMeta?.ipAddress,
        userAgent: clientMeta?.userAgent,
        payload: {
          materialId: id,
          title: existing.title,
          isPublished: false,
        },
      });

      return {
        success: true,
        message: `Study material "${existing.title}" archived (unpublished).`,
        material: archived,
      };
    }
  }

  /**
   * Securely retrieve authentic file stream for authorized students, faculty, and admins.
   */
  async download(
    id: string,
    actor: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const material = await this.prisma.studyMaterial.findUnique({
      where: { id },
      include: STUDY_MATERIAL_INCLUDE_RELATIONS,
    });

    if (!material) {
      throw new NotFoundException(`Study material with ID "${id}" not found.`);
    }

    // Enforce authorization for download
    await this.verifyUserCanAccessMaterial(material, actor);

    const filePayload = await this.storageService.getFile(material.storageKey);

    await this.auditService.log({
      action: 'STUDY_MATERIAL_DOWNLOADED',
      resource: 'StudyMaterial',
      resourceId: id,
      actorUserId: actor.userId,
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
      payload: {
        materialId: id,
        title: material.title,
        fileFormat: material.fileFormat,
        storageKey: material.storageKey,
      },
    });

    const safeFilename = `${material.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.${material.fileFormat.toLowerCase()}`;

    return {
      buffer: filePayload.buffer,
      mimeType: filePayload.mimeType,
      fileName: safeFilename,
      fileSizeBytes: filePayload.fileSizeBytes,
    };
  }
}
