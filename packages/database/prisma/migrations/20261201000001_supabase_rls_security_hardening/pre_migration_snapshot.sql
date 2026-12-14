-- ==============================================================================
-- Read-Only Pre-Migration Snapshot Script
-- Migration: 20261201000001_supabase_rls_security_hardening
-- Usage: Run read-only and save output BEFORE executing `prisma migrate deploy`.
-- ==============================================================================

-- 1. Tables and partitioned tables: RLS, Force RLS, owner, and exact ACL (includes PUBLIC)
SELECT
  c.relname AS object_name,
  c.relkind::text AS relkind,
  pg_catalog.pg_get_userbyid(c.relowner)::text AS owner,
  c.relrowsecurity,
  c.relforcerowsecurity,
  c.relacl::text AS acl
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
ORDER BY c.relname ASC;

-- 2. Views, materialized views, and foreign tables: owner and exact ACL
SELECT
  c.relname AS object_name,
  c.relkind::text AS relkind,
  pg_catalog.pg_get_userbyid(c.relowner)::text AS owner,
  c.relacl::text AS acl
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('v', 'm', 'f')
ORDER BY c.relkind ASC, c.relname ASC;

-- 3. All sequences: owner and exact ACL (includes PUBLIC)
SELECT
  c.relname AS sequence_name,
  pg_catalog.pg_get_userbyid(c.relowner)::text AS owner,
  c.relacl::text AS sequence_acl
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'S'
ORDER BY c.relname ASC;

-- 4. All public functions (including overloaded signatures): owner, SECURITY DEFINER, ACL
SELECT
  p.proname AS function_name,
  pg_catalog.pg_get_function_identity_arguments(p.oid) AS identity_args,
  pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
  p.prosecdef AS security_definer,
  p.proacl::text AS function_acl
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname ASC, identity_args ASC;

-- 5. Global (defaclnamespace = 0) and public-schema default ACLs for postgres
SELECT
  CASE WHEN d.defaclnamespace = 0 THEN 'GLOBAL' ELSE n.nspname END AS scope,
  pg_catalog.pg_get_userbyid(d.defaclrole)::text AS owner,
  d.defaclobjtype::text AS obj_type,
  d.defaclacl::text AS default_acl
FROM pg_catalog.pg_default_acl d
LEFT JOIN pg_catalog.pg_namespace n ON n.oid = d.defaclnamespace
WHERE pg_catalog.pg_get_userbyid(d.defaclrole) = 'postgres'
  AND (d.defaclnamespace = 0 OR n.nspname = 'public')
ORDER BY scope ASC, d.defaclobjtype ASC;

-- 6. Schema-level privileges and ownership (public & storage)
SELECT
  n.nspname AS schema_name,
  pg_catalog.pg_get_userbyid(n.nspowner)::text AS owner,
  n.nspacl::text AS schema_acl
FROM pg_catalog.pg_namespace n
WHERE n.nspname IN ('public', 'storage')
ORDER BY n.nspname ASC;

-- 7. Original Storage bucket settings for both document buckets
SELECT
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
FROM storage.buckets
WHERE id IN ('seg-crm-documents', 'seg-study-materials')
ORDER BY id ASC;
