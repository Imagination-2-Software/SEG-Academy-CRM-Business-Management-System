-- ==============================================================================
-- Migration: 20261204000001_add_payroll_tables
-- Description: Additive-only creation of PayrollStatus enum, salary_structures,
--              and payroll_disbursements tables with RLS enabled.
-- ==============================================================================

-- 1. CreateEnum: PayrollStatus
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'PayrollStatus' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE "public"."PayrollStatus" AS ENUM ('DRAFT', 'APPROVED', 'DISBURSED', 'CANCELLED');
    END IF;
END $$;

-- 2. CreateTable: public.salary_structures
CREATE TABLE IF NOT EXISTS "public"."salary_structures" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "baseSalary" DECIMAL(12,2) NOT NULL,
    "hra" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "travelAllowance" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "specialAllowance" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "grossSalary" DECIMAL(12,2) NOT NULL,
    "epfDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "professionalTax" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "tdsDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "netSalary" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "effectiveFrom" DATE NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "salary_structures_pkey" PRIMARY KEY ("id")
);

-- 3. CreateTable: public.payroll_disbursements
CREATE TABLE IF NOT EXISTS "public"."payroll_disbursements" (
    "id" TEXT NOT NULL,
    "disbursementNumber" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "grossAmount" DECIMAL(12,2) NOT NULL,
    "totalDeductions" DECIMAL(12,2) NOT NULL,
    "netAmount" DECIMAL(12,2) NOT NULL,
    "paymentDate" TIMESTAMP(3),
    "paymentMethod" "public"."PaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "transactionRef" TEXT,
    "status" "public"."PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "disbursedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_disbursements_pkey" PRIMARY KEY ("id")
);

-- 4. CreateIndex
CREATE INDEX IF NOT EXISTS "salary_structures_employeeId_isActive_idx"
    ON "public"."salary_structures"("employeeId", "isActive");

CREATE UNIQUE INDEX IF NOT EXISTS "payroll_disbursements_disbursementNumber_key"
    ON "public"."payroll_disbursements"("disbursementNumber");

CREATE UNIQUE INDEX IF NOT EXISTS "payroll_disbursements_employeeId_month_year_key"
    ON "public"."payroll_disbursements"("employeeId", "month", "year");

CREATE INDEX IF NOT EXISTS "payroll_disbursements_disbursedById_idx"
    ON "public"."payroll_disbursements"("disbursedById");

-- 5. AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'salary_structures_employeeId_fkey') THEN
        ALTER TABLE "public"."salary_structures"
            ADD CONSTRAINT "salary_structures_employeeId_fkey"
            FOREIGN KEY ("employeeId") REFERENCES "public"."employees"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_disbursements_employeeId_fkey') THEN
        ALTER TABLE "public"."payroll_disbursements"
            ADD CONSTRAINT "payroll_disbursements_employeeId_fkey"
            FOREIGN KEY ("employeeId") REFERENCES "public"."employees"("id")
            ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_disbursements_disbursedById_fkey') THEN
        ALTER TABLE "public"."payroll_disbursements"
            ADD CONSTRAINT "payroll_disbursements_disbursedById_fkey"
            FOREIGN KEY ("disbursedById") REFERENCES "public"."employees"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- 6. Enable Row Level Security (consistent with 20261201000001_supabase_rls_security_hardening)
ALTER TABLE "public"."salary_structures" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."payroll_disbursements" ENABLE ROW LEVEL SECURITY;
