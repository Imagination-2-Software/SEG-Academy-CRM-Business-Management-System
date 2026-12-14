-- ==============================================================================
-- Read-Only Post-Migration Verification Script (PostgreSQL 17, PASS / FAIL / INFO)
-- Migration: 20261201000001_supabase_rls_security_hardening
-- Usage: Run manually in read-only mode after `prisma migrate deploy`
-- ==============================================================================

WITH RECURSIVE
  -- 1. RLS enabled on all public tables & partitioned tables
  rls_failures AS (
    SELECT c.relname AS detail
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND c.relrowsecurity IS DISTINCT FROM true
  ),
  -- 2. Relation ACLs (tables, partitioned tables, views, matviews, foreign tables)
  relation_acl_failures AS (
    SELECT
      format('%s (%s:%s)', c.relname, COALESCE(r.rolname, 'PUBLIC'), a.privilege_type) AS detail
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(c.relacl, pg_catalog.acldefault('r'::"char", c.relowner))
    ) AS a
    LEFT JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))
      AND a.privilege_type IN (
        'SELECT', 'INSERT', 'UPDATE', 'DELETE',
        'TRUNCATE', 'REFERENCES', 'TRIGGER'
      )
  ),
  -- 3. Sequence ACLs (SELECT, UPDATE, USAGE)
  sequence_acl_failures AS (
    SELECT
      format('%s (%s:%s)', c.relname, COALESCE(r.rolname, 'PUBLIC'), a.privilege_type) AS detail
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(c.relacl, pg_catalog.acldefault('s'::"char", c.relowner))
    ) AS a
    LEFT JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
      AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))
      AND a.privilege_type IN ('SELECT', 'UPDATE', 'USAGE')
  ),
  -- 4. Function EXECUTE ACLs
  function_acl_failures AS (
    SELECT
      format('%s (%s:%s)', p.proname, COALESCE(r.rolname, 'PUBLIC'), a.privilege_type) AS detail
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(p.proacl, pg_catalog.acldefault('f'::"char", p.proowner))
    ) AS a
    LEFT JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public'
      AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))
      AND a.privilege_type = 'EXECUTE'
  ),
  -- 5. Default ACLs (global defaclnamespace = 0 & public) for postgres:
  --    Checks explicit PUBLIC/anon/authenticated grants AND verifies global
  --    function default PUBLIC EXECUTE lockdown (does not fail if public-schema
  --    function default entry is absent).
  default_acl_explicit_failures AS (
    SELECT
      format(
        '%s/%s (%s:%s)',
        CASE WHEN d.defaclnamespace = 0 THEN 'GLOBAL' ELSE n.nspname END,
        d.defaclobjtype::text,
        COALESCE(r.rolname, 'PUBLIC'),
        a.privilege_type
      ) AS detail
    FROM pg_catalog.pg_default_acl d
    LEFT JOIN pg_catalog.pg_namespace n ON n.oid = d.defaclnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(d.defaclacl) AS a
    LEFT JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
    WHERE pg_catalog.pg_get_userbyid(d.defaclrole) = 'postgres'
      AND (d.defaclnamespace = 0 OR n.nspname = 'public')
      AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))
  ),
  default_acl_missing_global_fn AS (
    SELECT 'GLOBAL/f (MISSING pg_default_acl: built-in PUBLIC EXECUTE active)' AS detail
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_default_acl d
      WHERE pg_catalog.pg_get_userbyid(d.defaclrole) = 'postgres'
        AND d.defaclnamespace = 0
        AND d.defaclobjtype = 'f'::"char"
    )
  ),
  default_acl_failures AS (
    SELECT detail FROM default_acl_explicit_failures
    UNION ALL
    SELECT detail FROM default_acl_missing_global_fn
  ),
  -- 6a. Schema CREATE privileges (unauthorized CREATE on public & storage)
  schema_create_failures AS (
    SELECT
      format('%s (%s:CREATE)', n.nspname, COALESCE(r.rolname, 'PUBLIC')) AS detail
    FROM pg_catalog.pg_namespace n
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(n.nspacl, pg_catalog.acldefault('n'::"char", n.nspowner))
    ) AS a
    LEFT JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
    WHERE n.nspname IN ('public', 'storage')
      AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))
      AND a.privilege_type = 'CREATE'
  ),
  -- 6b. Schema USAGE privileges (informational only)
  schema_usage_info AS (
    SELECT
      format('%s (%s:USAGE)', n.nspname, COALESCE(r.rolname, 'PUBLIC')) AS detail
    FROM pg_catalog.pg_namespace n
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(n.nspacl, pg_catalog.acldefault('n'::"char", n.nspowner))
    ) AS a
    LEFT JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
    WHERE n.nspname IN ('public', 'storage')
      AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))
      AND a.privilege_type = 'USAGE'
  ),
  -- 7. Role membership (PG 17 inherit_option & set_option, direct & transitive)
  role_tree AS (
    SELECT
      m.rolname AS base_role,
      p.oid AS granted_oid,
      p.rolname AS granted_role,
      am.inherit_option AS effective_inherit,
      am.set_option AS effective_set,
      ARRAY[m.oid, p.oid] AS visited
    FROM pg_catalog.pg_auth_members am
    JOIN pg_catalog.pg_roles m ON m.oid = am.member
    JOIN pg_catalog.pg_roles p ON p.oid = am.roleid
    WHERE m.rolname IN ('anon', 'authenticated')
    UNION ALL
    SELECT
      rt.base_role,
      p.oid,
      p.rolname,
      (rt.effective_inherit AND am.inherit_option),
      (rt.effective_set AND am.set_option),
      rt.visited || p.oid
    FROM role_tree rt
    JOIN pg_catalog.pg_auth_members am ON am.member = rt.granted_oid
    JOIN pg_catalog.pg_roles p ON p.oid = am.roleid
    WHERE NOT (p.oid = ANY(rt.visited))
  ),
  role_inherit_failures AS (
    SELECT DISTINCT format('%s inherits %s (effective_inherit=true)', base_role, granted_role) AS detail
    FROM role_tree
    WHERE effective_inherit = true
  ),
  role_set_failures AS (
    SELECT DISTINCT format('%s can SET ROLE %s (set_option=true)', base_role, granted_role) AS detail
    FROM role_tree
    WHERE effective_set = true
  ),
  -- 8. Storage buckets (both required buckets must exist and match exact config)
  expected_buckets AS (
    SELECT
      'seg-crm-documents'::text AS id,
      10485760::bigint AS expected_limit,
      ARRAY['application/pdf', 'image/png', 'image/jpeg']::text[] AS expected_mimes
    UNION ALL
    SELECT
      'seg-study-materials'::text,
      52428800::bigint,
      ARRAY[
        'application/pdf',
        'image/png',
        'image/jpeg',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip',
        'application/x-zip-compressed'
      ]::text[]
  ),
  bucket_failures AS (
    SELECT
      CASE
        WHEN b.id IS NULL THEN format('%s: MISSING', e.id)
        ELSE format(
          '%s: public=%s limit=%s mimes=%s',
          e.id,
          COALESCE(b.public::text, 'NULL'),
          COALESCE(b.file_size_limit::text, 'NULL'),
          COALESCE(b.allowed_mime_types::text, 'NULL')
        )
      END AS detail
    FROM expected_buckets e
    LEFT JOIN storage.buckets b ON b.id = e.id
    WHERE b.id IS NULL
      OR b.public IS DISTINCT FROM false
      OR b.file_size_limit IS DISTINCT FROM e.expected_limit
      OR b.allowed_mime_types IS NULL
      OR NOT (
        b.allowed_mime_types @> e.expected_mimes
        AND e.expected_mimes @> b.allowed_mime_types
        AND pg_catalog.cardinality(b.allowed_mime_types) = pg_catalog.cardinality(e.expected_mimes)
      )
  )
SELECT
  '1. RLS enabled on all public tables & partitioned tables' AS check_name,
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS status,
  COUNT(*)::int AS violation_count,
  COALESCE(string_agg(detail, ', '), 'OK') AS details
FROM rls_failures
UNION ALL
SELECT
  '2. Zero PUBLIC/anon/authenticated privileges on public tables/views',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'OK')
FROM relation_acl_failures
UNION ALL
SELECT
  '3. Zero PUBLIC/anon/authenticated SELECT/UPDATE/USAGE on public sequences',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'OK')
FROM sequence_acl_failures
UNION ALL
SELECT
  '4. Zero PUBLIC/anon/authenticated EXECUTE on public functions',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'OK')
FROM function_acl_failures
UNION ALL
SELECT
  '5. Default ACLs locked down (global & public, global PUBLIC EXECUTE)',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'OK')
FROM default_acl_failures
UNION ALL
SELECT
  '6a. Zero PUBLIC/anon/authenticated CREATE on public & storage schemas',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'OK')
FROM schema_create_failures
UNION ALL
SELECT
  '6b. Schema USAGE privileges for PUBLIC/anon/authenticated (informational)',
  'INFO',
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'NONE')
FROM schema_usage_info
UNION ALL
SELECT
  '7a. Zero automatic privilege inheritance (rolinherit + inherit_option)',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'OK')
FROM role_inherit_failures
UNION ALL
SELECT
  '7b. Zero SET ROLE capability (set_option=true) for anon/authenticated',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, ', '), 'OK')
FROM role_set_failures
UNION ALL
SELECT
  '8. Storage buckets (seg-crm-documents & seg-study-materials) exact config',
  CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
  COUNT(*)::int,
  COALESCE(string_agg(detail, '; '), 'OK')
FROM bucket_failures;
