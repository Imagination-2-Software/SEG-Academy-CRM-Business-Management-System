-- CreateTable
CREATE TABLE IF NOT EXISTS "lecture_records" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "instructor_id" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "topic" TEXT NOT NULL,
    "description" TEXT,
    "module_name" TEXT,
    "duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lecture_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "lecture_records_batch_id_date_idx" ON "lecture_records"("batch_id", "date");

-- AddForeignKey
ALTER TABLE "lecture_records" ADD CONSTRAINT "lecture_records_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
