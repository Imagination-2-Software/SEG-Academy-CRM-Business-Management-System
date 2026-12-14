-- AlterTable
ALTER TABLE "batch_course_plan_days"
ADD COLUMN IF NOT EXISTS "ppt_storage_key" TEXT,
ADD COLUMN IF NOT EXISTS "ppt_file_name" TEXT,
ADD COLUMN IF NOT EXISTS "ppt_mime_type" TEXT;
