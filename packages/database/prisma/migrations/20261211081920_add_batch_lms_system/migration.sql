-- CreateEnum
CREATE TYPE "LeaveType" AS ENUM ('CASUAL', 'SICK', 'ACADEMIC', 'MATERNITY', 'PATERNITY', 'UNPAID');

-- CreateEnum
CREATE TYPE "LeaveStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AttendanceStatus" ADD VALUE 'HALF_DAY';
ALTER TYPE "AttendanceStatus" ADD VALUE 'ON_LEAVE';

-- AlterEnum
ALTER TYPE "GradeStatus" ADD VALUE 'WITHHELD';

-- DropForeignKey
ALTER TABLE "batch_course_plan_days" DROP CONSTRAINT "batch_course_plan_days_batch_id_fkey";

-- DropForeignKey
ALTER TABLE "course_plan_ppt_attachments" DROP CONSTRAINT "course_plan_ppt_attachments_batch_id_fkey";

-- DropForeignKey
ALTER TABLE "course_plan_ppt_attachments" DROP CONSTRAINT "course_plan_ppt_attachments_day_id_fkey";

-- DropForeignKey
ALTER TABLE "exam_sessions" DROP CONSTRAINT "exam_sessions_batch_id_fkey";

-- DropForeignKey
ALTER TABLE "exam_sessions" DROP CONSTRAINT "exam_sessions_course_id_fkey";

-- DropForeignKey
ALTER TABLE "lecture_records" DROP CONSTRAINT "lecture_records_batch_id_fkey";

-- CreateTable
CREATE TABLE "employee_attendances" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "checkInTime" TIMESTAMP(3),
    "checkOutTime" TIMESTAMP(3),
    "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "workLocation" TEXT NOT NULL DEFAULT 'OFFICE',
    "ipAddress" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_attendances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_balances" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "leaveType" "LeaveType" NOT NULL,
    "totalAllocated" DECIMAL(4,1) NOT NULL,
    "usedDays" DECIMAL(4,1) NOT NULL DEFAULT 0.0,
    "pendingDays" DECIMAL(4,1) NOT NULL DEFAULT 0.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveType" "LeaveType" NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "durationDays" DECIMAL(4,1) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
    "actionedById" TEXT,
    "rejectionReason" TEXT,
    "actionedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_documents" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "documentType" "DocumentType" NOT NULL DEFAULT 'OTHER',
    "title" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "verificationStatus" "DocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_reviews" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "cycleYear" INTEGER NOT NULL,
    "cycleQuarter" TEXT NOT NULL,
    "kpiScore" DECIMAL(5,2) NOT NULL,
    "deliverablesScore" DECIMAL(5,2) NOT NULL,
    "collaborationScore" DECIMAL(5,2) NOT NULL,
    "overallRating" TEXT NOT NULL,
    "strengths" TEXT,
    "growthAreas" TEXT,
    "goals" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "performance_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_modules" (
    "id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order_index" INTEGER NOT NULL,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_chapters" (
    "id" TEXT NOT NULL,
    "module_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order_index" INTEGER NOT NULL,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_chapters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_materials" (
    "id" TEXT NOT NULL,
    "chapter_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "storage_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "duration_seconds" INTEGER,
    "order_index" INTEGER NOT NULL DEFAULT 1,
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_module_tests" (
    "id" TEXT NOT NULL,
    "module_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_module_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_test_questions" (
    "id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,
    "order_index" INTEGER NOT NULL,
    "question_text" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "correct_option_index" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_test_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_student_material_progress" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_student_material_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_student_chapter_progress" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "chapter_id" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_student_chapter_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_student_module_progress" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "module_id" TEXT NOT NULL,
    "is_unlocked" BOOLEAN NOT NULL DEFAULT false,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "unlocked_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "lms_student_module_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lms_student_test_attempts" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "total_questions" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "answers" JSONB NOT NULL,
    "results" JSONB NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_student_test_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "employee_attendances_date_status_idx" ON "employee_attendances"("date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "employee_attendances_employeeId_date_key" ON "employee_attendances"("employeeId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "leave_balances_employeeId_year_leaveType_key" ON "leave_balances"("employeeId", "year", "leaveType");

-- CreateIndex
CREATE INDEX "leave_requests_employeeId_status_idx" ON "leave_requests"("employeeId", "status");

-- CreateIndex
CREATE INDEX "leave_requests_actionedById_idx" ON "leave_requests"("actionedById");

-- CreateIndex
CREATE UNIQUE INDEX "employee_documents_storageKey_key" ON "employee_documents"("storageKey");

-- CreateIndex
CREATE INDEX "employee_documents_employeeId_verificationStatus_idx" ON "employee_documents"("employeeId", "verificationStatus");

-- CreateIndex
CREATE INDEX "employee_documents_verifiedById_idx" ON "employee_documents"("verifiedById");

-- CreateIndex
CREATE INDEX "performance_reviews_reviewerId_idx" ON "performance_reviews"("reviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "performance_reviews_employeeId_cycleYear_cycleQuarter_key" ON "performance_reviews"("employeeId", "cycleYear", "cycleQuarter");

-- CreateIndex
CREATE INDEX "lms_modules_batch_id_idx" ON "lms_modules"("batch_id");

-- CreateIndex
CREATE INDEX "lms_modules_course_id_idx" ON "lms_modules"("course_id");

-- CreateIndex
CREATE UNIQUE INDEX "lms_modules_batch_id_order_index_key" ON "lms_modules"("batch_id", "order_index");

-- CreateIndex
CREATE INDEX "lms_chapters_module_id_idx" ON "lms_chapters"("module_id");

-- CreateIndex
CREATE UNIQUE INDEX "lms_chapters_module_id_order_index_key" ON "lms_chapters"("module_id", "order_index");

-- CreateIndex
CREATE INDEX "lms_materials_chapter_id_idx" ON "lms_materials"("chapter_id");

-- CreateIndex
CREATE UNIQUE INDEX "lms_module_tests_module_id_key" ON "lms_module_tests"("module_id");

-- CreateIndex
CREATE INDEX "lms_test_questions_test_id_idx" ON "lms_test_questions"("test_id");

-- CreateIndex
CREATE UNIQUE INDEX "lms_test_questions_test_id_order_index_key" ON "lms_test_questions"("test_id", "order_index");

-- CreateIndex
CREATE INDEX "lms_student_material_progress_student_batch_idx" ON "lms_student_material_progress"("student_id", "batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "lms_student_material_progress_unique" ON "lms_student_material_progress"("student_id", "batch_id", "material_id");

-- CreateIndex
CREATE INDEX "lms_student_chapter_progress_student_batch_idx" ON "lms_student_chapter_progress"("student_id", "batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "lms_student_chapter_progress_unique" ON "lms_student_chapter_progress"("student_id", "batch_id", "chapter_id");

-- CreateIndex
CREATE INDEX "lms_student_module_progress_student_batch_idx" ON "lms_student_module_progress"("student_id", "batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "lms_student_module_progress_unique" ON "lms_student_module_progress"("student_id", "batch_id", "module_id");

-- CreateIndex
CREATE INDEX "lms_student_test_attempts_student_batch_test_idx" ON "lms_student_test_attempts"("student_id", "batch_id", "test_id");

-- AddForeignKey
ALTER TABLE "employee_attendances" ADD CONSTRAINT "employee_attendances_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balances" ADD CONSTRAINT "leave_balances_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_actionedById_fkey" FOREIGN KEY ("actionedById") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_chapters" ADD CONSTRAINT "lms_chapters_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "lms_modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_materials" ADD CONSTRAINT "lms_materials_chapter_id_fkey" FOREIGN KEY ("chapter_id") REFERENCES "lms_chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_module_tests" ADD CONSTRAINT "lms_module_tests_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "lms_modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_test_questions" ADD CONSTRAINT "lms_test_questions_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "lms_module_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_student_material_progress" ADD CONSTRAINT "lms_student_material_progress_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "lms_materials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_student_chapter_progress" ADD CONSTRAINT "lms_student_chapter_progress_chapter_id_fkey" FOREIGN KEY ("chapter_id") REFERENCES "lms_chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_student_module_progress" ADD CONSTRAINT "lms_student_module_progress_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "lms_modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lms_student_test_attempts" ADD CONSTRAINT "lms_student_test_attempts_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "lms_module_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
