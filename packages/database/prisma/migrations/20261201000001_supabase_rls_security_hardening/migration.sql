-- ==============================================================================
-- Migration: 20261201000001_supabase_rls_security_hardening
-- Description: Phase 2 Supabase RLS, Privilege Revocation & Storage Hardening
-- Target Database: Supabase PostgreSQL (Review carefully before running migrate deploy)
-- Status: PREPARED FOR REVIEW — DO NOT APPLY WITHOUT EXPLICIT APPROVAL
-- ==============================================================================
-- Notes:
-- 1. NestJS backend connects via Prisma as `postgres` (rolbypassrls = true), so
--    enabling RLS without permissive anon/authenticated policies enforces
--    default-deny on Supabase PostgREST Data API with zero impact on backend Prisma.
-- 2. Does NOT use FORCE ROW LEVEL SECURITY so `postgres` table owner and triggers
--    continue operating normally.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Enable Row Level Security (RLS) on ALL existing tables in public schema
--    (Preserves existing RLS on employee_invitation_tokens)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND c.relrowsecurity = false
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.relname);
  END LOOP;
END
$$;

-- ------------------------------------------------------------------------------
-- 2. Revoke direct table, sequence, and function privileges from PUBLIC
-- ------------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

-- ------------------------------------------------------------------------------
-- 3. Revoke direct table, sequence, and function privileges from anon & authenticated
--    (Guarded by role existence for portability across Supabase and local Postgres)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated;
  END IF;
END
$$;

-- ------------------------------------------------------------------------------
-- 4. Lock down default privileges (global AND public schema) for `postgres`
--    (Prevents future migrations from auto-exposing new tables/functions/sequences)
-- ------------------------------------------------------------------------------
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE ALL ON SEQUENCES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE ALL ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres
      REVOKE ALL ON TABLES FROM anon;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres
      REVOKE ALL ON SEQUENCES FROM anon;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres
      REVOKE ALL ON FUNCTIONS FROM anon;

    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON TABLES FROM anon;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON SEQUENCES FROM anon;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON FUNCTIONS FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres
      REVOKE ALL ON TABLES FROM authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres
      REVOKE ALL ON SEQUENCES FROM authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres
      REVOKE ALL ON FUNCTIONS FROM authenticated;

    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON TABLES FROM authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON SEQUENCES FROM authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON FUNCTIONS FROM authenticated;
  END IF;
END
$$;

-- ------------------------------------------------------------------------------
-- 5. Supabase Storage bucket hardening
--    - seg-crm-documents (KYC): 10 MiB max, PDF/PNG/JPEG
--    - seg-study-materials (if present): 50 MiB max, PDF/PNG/JPEG/DOCX/PPTX/ZIP
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'storage'
      AND table_name = 'buckets'
  ) THEN
    UPDATE storage.buckets
    SET
      public = false,
      file_size_limit = 10485760,
      allowed_mime_types = ARRAY[
        'application/pdf',
        'image/png',
        'image/jpeg'
      ]
    WHERE id = 'seg-crm-documents';

    UPDATE storage.buckets
    SET
      public = false,
      file_size_limit = 52428800,
      allowed_mime_types = ARRAY[
        'application/pdf',
        'image/png',
        'image/jpeg',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip',
        'application/x-zip-compressed'
      ]
    WHERE id = 'seg-study-materials';
  END IF;
END
$$;
