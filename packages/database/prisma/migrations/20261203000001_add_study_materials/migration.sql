-- Create MaterialCategory enum in public schema if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'MaterialCategory' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."MaterialCategory" AS ENUM (
      'SYLLABUS',
      'LECTURE_SLIDES',
      'LAB_GUIDE',
      'REFERENCE_BOOK',
      'HANDOUT'
    );
  END IF;
END;
$$;

-- Create study_materials table matching StudyMaterial model
CREATE TABLE IF NOT EXISTS "public"."study_materials" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "courseId" TEXT NOT NULL,
  "batchId" TEXT,
  "category" "public"."MaterialCategory" NOT NULL DEFAULT 'LECTURE_SLIDES',
  "fileFormat" TEXT NOT NULL,
  "fileSize" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "storageBucket" TEXT NOT NULL DEFAULT 'seg-crm-documents',
  "uploadedById" TEXT,
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "study_materials_pkey" PRIMARY KEY ("id")
);

-- Unique constraint & indexes
CREATE UNIQUE INDEX IF NOT EXISTS "study_materials_storageKey_key"
  ON "public"."study_materials"("storageKey");

CREATE INDEX IF NOT EXISTS "study_materials_courseId_category_idx"
  ON "public"."study_materials"("courseId", "category");

CREATE INDEX IF NOT EXISTS "study_materials_batchId_idx"
  ON "public"."study_materials"("batchId");

CREATE INDEX IF NOT EXISTS "study_materials_uploadedById_idx"
  ON "public"."study_materials"("uploadedById");

-- Foreign keys
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'study_materials_courseId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."study_materials"
      ADD CONSTRAINT "study_materials_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'study_materials_batchId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."study_materials"
      ADD CONSTRAINT "study_materials_batchId_fkey"
      FOREIGN KEY ("batchId") REFERENCES "public"."batches"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'study_materials_uploadedById_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."study_materials"
      ADD CONSTRAINT "study_materials_uploadedById_fkey"
      FOREIGN KEY ("uploadedById") REFERENCES "public"."employees"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END;
$$;
