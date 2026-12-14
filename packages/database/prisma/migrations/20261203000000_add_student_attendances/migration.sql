-- Create AttendanceStatus enum if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'AttendanceStatus' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED');
  END IF;
END;
$$;

-- Create student_attendances table matching ProfileStudent, Batch, and ProfileEmployee relations
CREATE TABLE IF NOT EXISTS "public"."student_attendances" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "status" "public"."AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
  "remarks" TEXT,
  "recordedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "student_attendances_pkey" PRIMARY KEY ("id")
);

-- Indexes & unique constraint
CREATE UNIQUE INDEX IF NOT EXISTS "student_attendances_studentId_batchId_date_key"
  ON "public"."student_attendances"("studentId", "batchId", "date");

CREATE INDEX IF NOT EXISTS "student_attendances_batchId_date_idx"
  ON "public"."student_attendances"("batchId", "date");

CREATE INDEX IF NOT EXISTS "student_attendances_studentId_idx"
  ON "public"."student_attendances"("studentId");

CREATE INDEX IF NOT EXISTS "student_attendances_recordedById_idx"
  ON "public"."student_attendances"("recordedById");

-- Foreign keys
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'student_attendances_studentId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."student_attendances"
      ADD CONSTRAINT "student_attendances_studentId_fkey"
      FOREIGN KEY ("studentId") REFERENCES "public"."students"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'student_attendances_batchId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."student_attendances"
      ADD CONSTRAINT "student_attendances_batchId_fkey"
      FOREIGN KEY ("batchId") REFERENCES "public"."batches"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'student_attendances_recordedById_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."student_attendances"
      ADD CONSTRAINT "student_attendances_recordedById_fkey"
      FOREIGN KEY ("recordedById") REFERENCES "public"."employees"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END;
$$;
