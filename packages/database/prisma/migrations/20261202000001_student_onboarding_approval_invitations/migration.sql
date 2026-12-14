-- Create StudentApprovalStatus enum if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StudentApprovalStatus') THEN
    CREATE TYPE "public"."StudentApprovalStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED');
  END IF;
END
$$;

-- Add onboarding & approval columns to public.students
ALTER TABLE "public"."students"
  ADD COLUMN IF NOT EXISTS "approvalStatus" "public"."StudentApprovalStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
  ADD COLUMN IF NOT EXISTS "approvedById" TEXT,
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT,
  ADD COLUMN IF NOT EXISTS "invitedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "activatedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "students_approvalStatus_idx"
  ON "public"."students"("approvalStatus");

CREATE INDEX IF NOT EXISTS "students_approvedById_idx"
  ON "public"."students"("approvedById");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'students_approvedById_fkey'
      AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."students"
      ADD CONSTRAINT "students_approvedById_fkey"
      FOREIGN KEY ("approvedById") REFERENCES "public"."users"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;
END
$$;

-- Create student_invitation_tokens table
CREATE TABLE IF NOT EXISTS "public"."student_invitation_tokens" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "createdById" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_invitation_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "student_invitation_tokens_tokenHash_key"
  ON "public"."student_invitation_tokens"("tokenHash");

CREATE INDEX IF NOT EXISTS "student_invitation_tokens_studentId_expiresAt_idx"
  ON "public"."student_invitation_tokens"("studentId", "expiresAt");

CREATE INDEX IF NOT EXISTS "student_invitation_tokens_userId_idx"
  ON "public"."student_invitation_tokens"("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'student_invitation_tokens_studentId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."student_invitation_tokens"
      ADD CONSTRAINT "student_invitation_tokens_studentId_fkey"
      FOREIGN KEY ("studentId") REFERENCES "public"."students"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'student_invitation_tokens_userId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."student_invitation_tokens"
      ADD CONSTRAINT "student_invitation_tokens_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "public"."users"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'student_invitation_tokens_createdById_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."student_invitation_tokens"
      ADD CONSTRAINT "student_invitation_tokens_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES "public"."users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
