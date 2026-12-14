-- Create exam_sessions table for Exams & Scheduling
CREATE TABLE IF NOT EXISTS "public"."exam_sessions" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "exam_type" TEXT NOT NULL DEFAULT 'MID_TERM',
  "course_id" TEXT NOT NULL,
  "batch_id" TEXT NOT NULL,
  "exam_date" DATE NOT NULL,
  "start_time" TEXT NOT NULL,
  "duration_minutes" INTEGER NOT NULL DEFAULT 120,
  "venue" TEXT NOT NULL,
  "max_marks" INTEGER NOT NULL DEFAULT 100,
  "passing_marks" INTEGER NOT NULL DEFAULT 40,
  "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
  "created_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "exam_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "exam_sessions_batch_id_exam_date_idx"
  ON "public"."exam_sessions"("batch_id", "exam_date");

CREATE INDEX IF NOT EXISTS "exam_sessions_course_id_idx"
  ON "public"."exam_sessions"("course_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exam_sessions_course_id_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exam_sessions"
      ADD CONSTRAINT "exam_sessions_course_id_fkey"
      FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'exam_sessions_batch_id_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."exam_sessions"
      ADD CONSTRAINT "exam_sessions_batch_id_fkey"
      FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END;
$$;

-- Enable Row Level Security and restrict direct PostgREST access (backend-only via Prisma)
ALTER TABLE "public"."exam_sessions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."exam_sessions" FROM anon, authenticated;
