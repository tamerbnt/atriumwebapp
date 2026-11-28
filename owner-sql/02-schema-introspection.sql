-- ============================================================================
-- ATRIUM PHASE 1 CLOSURE — SCRIPT 02: STAGING SCHEMA & SECURITY INTROSPECTION
-- Target: STAGING ONLY (Read-Only catalog inspection)
-- Purpose: Inspect constraints, partial unique indexes, triggers, RLS policies,
--          SECURITY DEFINER functions, and storage buckets/object policies.
-- ============================================================================

-- 1. Partial Unique & Core Indexes on Phase 1 Trust Tables
SELECT
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN (
    'platform_admins',
    'statutory_rates',
    'wilayas_ref',
    'sequence_counters',
    'device_sequence_blocks',
    'immutable_audit_logs',
    'edu_attendance',
    'salon_chair_stations',
    'pos_cash_sessions',
    'pos_cash_movements',
    'pos_z_reports',
    'staff_attendance_logs',
    'staff_salary_advances',
    'staff_payroll_runs',
    'staff_payroll_slips',
    're_inspections'
  )
ORDER BY tablename, indexname;

-- 2. Check Constraints on Phase 1 Trust Tables
SELECT
  conrelid::regclass AS table_name,
  conname AS constraint_name,
  pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
  AND contype = 'c'
  AND conrelid::regclass::text IN (
    'statutory_rates',
    'wilayas_ref',
    'sequence_counters',
    'device_sequence_blocks',
    'pos_cash_sessions',
    'pos_cash_movements',
    'pos_z_reports',
    'staff_attendance_logs',
    'staff_salary_advances',
    'staff_payroll_runs',
    'staff_payroll_slips'
  )
ORDER BY table_name::text, conname;

-- 3. Active Immutability / Append-Only / Audit Triggers (pg_trigger)
SELECT
  c.relname AS table_name,
  t.tgname AS trigger_name,
  t.tgenabled AS trigger_state,
  pg_get_triggerdef(t.oid) AS trigger_definition
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND NOT t.tgisinternal
  AND c.relname IN (
    'statutory_rates',
    're_inspections',
    'pos_cash_sessions',
    'pos_cash_movements',
    'pos_z_reports',
    'staff_attendance_logs',
    'staff_salary_advances',
    'staff_payroll_runs',
    'staff_payroll_slips'
  )
ORDER BY c.relname, t.tgname;

-- 4. RLS Status & Policies on Phase 1 Trust Tables (+ storage.objects)
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS force_rls
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'platform_admins',
    'statutory_rates',
    'wilayas_ref',
    'sequence_counters',
    'device_sequence_blocks',
    'immutable_audit_logs',
    'gym_check_ins',
    'edu_attendance',
    'salon_chair_stations',
    'pos_cash_sessions',
    'pos_cash_movements',
    'pos_z_reports',
    'pos_sales',
    'pos_stock_movements',
    'staff_attendance_logs',
    'staff_salary_advances',
    'staff_payroll_runs',
    'staff_payroll_slips'
  )
ORDER BY c.relname;

SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual AS using_expr,
  with_check AS with_check_expr
FROM pg_policies
WHERE (schemaname = 'public' AND tablename IN (
    'platform_admins',
    'statutory_rates',
    'wilayas_ref',
    'sequence_counters',
    'device_sequence_blocks',
    'immutable_audit_logs',
    'pos_cash_sessions',
    'pos_cash_movements',
    'pos_z_reports',
    'staff_attendance_logs',
    'staff_salary_advances',
    'staff_payroll_runs',
    'staff_payroll_slips'
  ))
  OR (schemaname = 'storage' AND tablename = 'objects')
ORDER BY schemaname, tablename, policyname;

-- 5. SECURITY DEFINER Phase 1 RPC Signatures, search_path & Execution Grants
SELECT
  n.nspname AS schema_name,
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_config,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'is_platform_admin',
    'is_platform_super_admin',
    'get_effective_statutory_rates',
    'allocate_sequence_number',
    'reserve_sequence_block',
    'log_access_denied_event',
    'gym_record_check_in',
    'pos_refund_with_stock',
    'pos_undo_refund_with_stock',
    'approve_payroll_run',
    'mfg_scrap_with_ncr',
    'redeem_license_voucher'
  )
ORDER BY p.proname, arguments;

-- 6. Private Storage Buckets Verification (expense-receipts & bat-deliverables)
SELECT
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
FROM storage.buckets
WHERE id IN ('expense-receipts', 'bat-deliverables')
ORDER BY id;
