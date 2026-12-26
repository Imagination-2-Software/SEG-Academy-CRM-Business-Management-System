-- Non-destructive migration: Add video resume playback & watch-coverage tracking
ALTER TABLE "lms_student_material_progress"
  ADD COLUMN IF NOT EXISTS "last_position_seconds" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "watched_seconds" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "duration_seconds" INTEGER,
  ADD COLUMN IF NOT EXISTS "watched_intervals" JSONB,
  ADD COLUMN IF NOT EXISTS "last_watched_at" TIMESTAMP(3);

ALTER TABLE "lms_student_material_progress"
  ALTER COLUMN "completed_at" DROP NOT NULL,
  ALTER COLUMN "completed_at" DROP DEFAULT;
