-- CreateTable
CREATE TABLE IF NOT EXISTS "batch_course_plan_days" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "day_number" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "module_name" TEXT,
    "description" TEXT,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_course_plan_days_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "batch_course_plan_days_batch_id_day_number_key" ON "batch_course_plan_days"("batch_id", "day_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "batch_course_plan_days_batch_id_idx" ON "batch_course_plan_days"("batch_id");

-- AddForeignKey
ALTER TABLE "batch_course_plan_days" ADD CONSTRAINT "batch_course_plan_days_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
