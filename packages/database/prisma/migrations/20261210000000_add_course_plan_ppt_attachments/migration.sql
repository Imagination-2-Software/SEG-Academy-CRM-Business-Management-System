-- CreateTable
CREATE TABLE IF NOT EXISTS "course_plan_ppt_attachments" (
    "id" TEXT NOT NULL,
    "day_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "uploaded_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_plan_ppt_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "course_plan_ppt_attachments_day_id_idx" ON "course_plan_ppt_attachments"("day_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "course_plan_ppt_attachments_batch_id_idx" ON "course_plan_ppt_attachments"("batch_id");

-- AddForeignKey
ALTER TABLE "course_plan_ppt_attachments" ADD CONSTRAINT "course_plan_ppt_attachments_day_id_fkey" FOREIGN KEY ("day_id") REFERENCES "batch_course_plan_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_plan_ppt_attachments" ADD CONSTRAINT "course_plan_ppt_attachments_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enable Row Level Security and restrict direct PostgREST access (backend-only via Prisma)
ALTER TABLE "public"."course_plan_ppt_attachments" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."course_plan_ppt_attachments" FROM anon, authenticated;
