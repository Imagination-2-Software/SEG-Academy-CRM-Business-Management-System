-- Create ExamStatus enum in public schema if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'ExamStatus' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."ExamStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
  END IF;
END;
$$;

-- Create GradeStatus enum in public schema if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'GradeStatus' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."GradeStatus" AS ENUM ('PASSED', 'FAILED', 'ABSENT');
  END IF;
END;
$$;

-- Create exams table matching Exam model
CREATE TABLE IF NOT EXISTS "public"."exams" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "examCode" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "examDate" TIMESTAMP(3) NOT NULL,
  "startTime" TEXT NOT NULL,
  "durationMinutes" INTEGER NOT NULL DEFAULT 120,
  "maxMarks" INTEGER NOT NULL DEFAULT 100,
  "passingMarks" INTEGER NOT NULL DEFAULT 40,
  "roomNumber" TEXT NOT NULL,
  "invigilatorId" TEXT,
  "status" "public"."ExamStatus" NOT NULL DEFAULT 'SCHEDULED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "exams_examCode_key"
  ON "public"."exams"("examCode");

CREATE INDEX IF NOT EXISTS "exams_batchId_examDate_idx"
  ON "public"."exams"("batchId", "examDate");

CREATE INDEX IF NOT EXISTS "exams_courseId_idx"
  ON "public"."exams"("courseId");

CREATE INDEX IF NOT EXISTS "exams_invigilatorId_idx"
  ON "public"."exams"("invigilatorId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exams_courseId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exams"
      ADD CONSTRAINT "exams_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exams_batchId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exams"
      ADD CONSTRAINT "exams_batchId_fkey"
      FOREIGN KEY ("batchId") REFERENCES "public"."batches"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exams_invigilatorId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exams"
      ADD CONSTRAINT "exams_invigilatorId_fkey"
      FOREIGN KEY ("invigilatorId") REFERENCES "public"."employees"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END;
$$;

-- Create exam_results table matching ExamResult model
CREATE TABLE IF NOT EXISTS "public"."exam_results" (
  "id" TEXT NOT NULL,
  "examId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "enrolmentId" TEXT NOT NULL,
  "marksObtained" DECIMAL(5,2) NOT NULL,
  "percentage" DECIMAL(5,2) NOT NULL,
  "letterGrade" TEXT NOT NULL,
  "status" "public"."GradeStatus" NOT NULL DEFAULT 'PASSED',
  "remarks" TEXT,
  "evaluatedById" TEXT,
  "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "exam_results_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "exam_results_examId_studentId_key"
  ON "public"."exam_results"("examId", "studentId");

CREATE INDEX IF NOT EXISTS "exam_results_studentId_idx"
  ON "public"."exam_results"("studentId");

CREATE INDEX IF NOT EXISTS "exam_results_enrolmentId_idx"
  ON "public"."exam_results"("enrolmentId");

CREATE INDEX IF NOT EXISTS "exam_results_evaluatedById_idx"
  ON "public"."exam_results"("evaluatedById");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exam_results_examId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exam_results"
      ADD CONSTRAINT "exam_results_examId_fkey"
      FOREIGN KEY ("examId") REFERENCES "public"."exams"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exam_results_studentId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exam_results"
      ADD CONSTRAINT "exam_results_studentId_fkey"
      FOREIGN KEY ("studentId") REFERENCES "public"."students"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exam_results_enrolmentId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exam_results"
      ADD CONSTRAINT "exam_results_enrolmentId_fkey"
      FOREIGN KEY ("enrolmentId") REFERENCES "public"."enrolments"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exam_results_evaluatedById_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exam_results"
      ADD CONSTRAINT "exam_results_evaluatedById_fkey"
      FOREIGN KEY ("evaluatedById") REFERENCES "public"."employees"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END;
$$;
