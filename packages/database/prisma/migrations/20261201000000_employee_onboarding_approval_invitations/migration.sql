-- ==============================================================================
-- Migration: 20261201000000_employee_onboarding_approval_invitations
-- Description: Employee Onboarding, Invitation Tokens, Activation & Approval Flow
-- Target Database: Supabase PostgreSQL (Review carefully before running migrate deploy)
-- Status: PREPARED FOR REVIEW — DO NOT APPLY WITHOUT EXPLICIT APPROVAL
-- ==============================================================================

-- 1. Extend AccountStatus enum cleanly (idempotent)
ALTER TYPE public."AccountStatus" ADD VALUE IF NOT EXISTS 'PENDING_APPROVAL';
ALTER TYPE public."AccountStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

-- 2. Create EmployeeApprovalStatus enum (scoped explicitly to public schema)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_type t
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'EmployeeApprovalStatus'
      AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public."EmployeeApprovalStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED');
  END IF;
END
$$;

-- 3. Add approval, rejection & invitation lifecycle columns to public."employees"
ALTER TABLE public."employees"
  ADD COLUMN IF NOT EXISTS "approvalStatus" public."EmployeeApprovalStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
  ADD COLUMN IF NOT EXISTS "approvedById" TEXT,
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT,
  ADD COLUMN IF NOT EXISTS "invitedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "activatedAt" TIMESTAMP(3);

-- 4. Safe backward-compatible backfill for existing legacy employee records
-- Marks existing ACTIVE, INACTIVE, and SUSPENDED employees as APPROVED so pre-existing
-- non-invited staff are not deadlocked, while preserving INVITED accounts as PENDING_APPROVAL.
UPDATE public."employees" AS e
SET
  "approvalStatus" = 'APPROVED',
  "approvedAt" = COALESCE(e."approvedAt", e."createdAt", CURRENT_TIMESTAMP)
FROM public."users" AS u
WHERE e."userId" = u."id"
  AND u."status" IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')
  AND e."approvalStatus" = 'PENDING_APPROVAL';

-- 5. Indexes and foreign key for approvedById on public."employees"
CREATE INDEX IF NOT EXISTS "employees_approvalStatus_idx" ON public."employees"("approvalStatus");
CREATE INDEX IF NOT EXISTS "employees_approvedById_idx" ON public."employees"("approvedById");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'employees_approvedById_fkey'
      AND n.nspname = 'public'
  ) THEN
    ALTER TABLE public."employees"
      ADD CONSTRAINT "employees_approvedById_fkey"
      FOREIGN KEY ("approvedById") REFERENCES public."users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

-- 6. Persistent single-use expiring Employee Invitation Tokens table
CREATE TABLE IF NOT EXISTS public."employee_invitation_tokens" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "createdById" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "employee_invitation_tokens_pkey" PRIMARY KEY ("id")
);

-- Revoke any expired unused tokens and older duplicate active tokens on retry
-- before enforcing the single-active-invitation-per-employee partial unique index.
UPDATE public."employee_invitation_tokens"
SET "revokedAt" = CURRENT_TIMESTAMP
WHERE "usedAt" IS NULL
  AND "revokedAt" IS NULL
  AND "expiresAt" <= CURRENT_TIMESTAMP;

WITH ranked_active AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "employeeId"
      ORDER BY "createdAt" DESC, "id" DESC
    ) AS rn
  FROM public."employee_invitation_tokens"
  WHERE "usedAt" IS NULL
    AND "revokedAt" IS NULL
)
UPDATE public."employee_invitation_tokens" AS t
SET "revokedAt" = CURRENT_TIMESTAMP
FROM ranked_active AS r
WHERE t."id" = r."id"
  AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "employee_invitation_tokens_tokenHash_key"
  ON public."employee_invitation_tokens"("tokenHash");
CREATE UNIQUE INDEX IF NOT EXISTS "employee_invitation_tokens_one_active_per_employee_key"
  ON public."employee_invitation_tokens"("employeeId")
  WHERE "usedAt" IS NULL AND "revokedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "employee_invitation_tokens_employeeId_expiresAt_idx"
  ON public."employee_invitation_tokens"("employeeId", "expiresAt");
CREATE INDEX IF NOT EXISTS "employee_invitation_tokens_userId_idx"
  ON public."employee_invitation_tokens"("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'employee_invitation_tokens_employeeId_fkey'
      AND n.nspname = 'public'
  ) THEN
    ALTER TABLE public."employee_invitation_tokens"
      ADD CONSTRAINT "employee_invitation_tokens_employeeId_fkey"
      FOREIGN KEY ("employeeId") REFERENCES public."employees"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'employee_invitation_tokens_userId_fkey'
      AND n.nspname = 'public'
  ) THEN
    ALTER TABLE public."employee_invitation_tokens"
      ADD CONSTRAINT "employee_invitation_tokens_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES public."users"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'employee_invitation_tokens_createdById_fkey'
      AND n.nspname = 'public'
  ) THEN
    ALTER TABLE public."employee_invitation_tokens"
      ADD CONSTRAINT "employee_invitation_tokens_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES public."users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

-- 7. Supabase RLS & Data API privilege hardening for sensitive invitation tokens
ALTER TABLE public."employee_invitation_tokens" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."employee_invitation_tokens" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public."employee_invitation_tokens" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE public."employee_invitation_tokens" FROM authenticated;
  END IF;
END
$$;
