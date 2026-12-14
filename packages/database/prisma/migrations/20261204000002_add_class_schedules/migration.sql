-- ==============================================================================
-- Migration: 20261204000002_add_class_schedules
-- Description: Additive-only creation of DayOfWeek, SessionType, DeliveryMode
--              enums and public.class_schedules table with RLS enabled.
-- ==============================================================================

-- 1. CreateEnums
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'DayOfWeek' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE "public"."DayOfWeek" AS ENUM (
            'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'SessionType' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE "public"."SessionType" AS ENUM (
            'THEORY', 'PRACTICUM_LAB', 'SEMINAR', 'MENTORING'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'DeliveryMode' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE "public"."DeliveryMode" AS ENUM ('ONLINE', 'OFFLINE');
    END IF;
END $$;

-- 2. CreateTable: public.class_schedules
CREATE TABLE IF NOT EXISTS "public"."class_schedules" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "instructorId" TEXT,
    "dayOfWeek" "public"."DayOfWeek" NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "building" TEXT,
    "sessionType" "public"."SessionType" NOT NULL DEFAULT 'THEORY',
    "deliveryMode" "public"."DeliveryMode" NOT NULL DEFAULT 'OFFLINE',
    "meetingUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "class_schedules_pkey" PRIMARY KEY ("id")
);

-- 3. CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "class_schedules_batchId_dayOfWeek_startTime_key"
    ON "public"."class_schedules"("batchId", "dayOfWeek", "startTime");

CREATE INDEX IF NOT EXISTS "class_schedules_instructorId_dayOfWeek_idx"
    ON "public"."class_schedules"("instructorId", "dayOfWeek");

CREATE INDEX IF NOT EXISTS "class_schedules_courseId_idx"
    ON "public"."class_schedules"("courseId");

-- 4. AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'class_schedules_batchId_fkey') THEN
        ALTER TABLE "public"."class_schedules"
            ADD CONSTRAINT "class_schedules_batchId_fkey"
            FOREIGN KEY ("batchId") REFERENCES "public"."batches"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'class_schedules_courseId_fkey') THEN
        ALTER TABLE "public"."class_schedules"
            ADD CONSTRAINT "class_schedules_courseId_fkey"
            FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'class_schedules_instructorId_fkey') THEN
        ALTER TABLE "public"."class_schedules"
            ADD CONSTRAINT "class_schedules_instructorId_fkey"
            FOREIGN KEY ("instructorId") REFERENCES "public"."employees"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- 5. Enable Row Level Security (consistent with 20261201000001_supabase_rls_security_hardening)
ALTER TABLE "public"."class_schedules" ENABLE ROW LEVEL SECURITY;
