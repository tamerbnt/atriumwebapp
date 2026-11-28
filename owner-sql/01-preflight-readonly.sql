-- ============================================================================
-- ATRIUM PHASE 1 CLOSURE — SCRIPT 01: PRODUCTION READ-ONLY PREFLIGHT
-- Target: PRODUCTION (Read-Only) or Staging
-- Safety: Strictly SELECT queries ONLY. Zero DML/DDL. Zero PII (no names,
--         emails, phones, salaries, NIF/RC/NSS, or RIB/CCP).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Query 1: Residual 'acc_01' demo tenant records across all public tables
-- Target columns: account_id, tenant_id, business_id, branch_id
-- ----------------------------------------------------------------------------
SELECT
  c.table_name,
  c.column_name,
  (xpath('/row/cnt/text()', query_to_xml(
    format(
      'SELECT count(*) AS cnt FROM %I.%I WHERE %I::text = %L',
      c.table_schema, c.table_name, c.column_name, 'acc_01'
    ),
    false, true, ''
  )))[1]::text::bigint AS acc_01_row_count
FROM information_schema.columns c
JOIN information_schema.tables t
  ON t.table_schema = c.table_schema
 AND t.table_name = c.table_name
WHERE c.table_schema = 'public'
  AND t.table_type = 'BASE TABLE'
  AND c.column_name IN ('account_id', 'tenant_id', 'business_id', 'branch_id')
ORDER BY acc_01_row_count DESC, c.table_name, c.column_name;

-- ----------------------------------------------------------------------------
-- Query 2: Duplicate active edu_attendance rows (would collide on
--          uq_edu_attendance_session_student_active in 202611260001)
-- ----------------------------------------------------------------------------
SELECT
  CASE WHEN to_regclass('public.edu_attendance') IS NULL THEN 'TABLE_NOT_PRESENT' ELSE 'PRESENT' END AS table_status,
  dup.*
FROM (SELECT 1) _seed
LEFT JOIN LATERAL (
  SELECT
    ea.business_id,
    ea.session_id,
    ea.student_id,
    COUNT(*) AS active_row_count,
    COUNT(DISTINCT ea.status) AS distinct_status_count,
    array_agg(DISTINCT ea.status ORDER BY ea.status) AS statuses_seen,
    MIN(ea.created_at) AS earliest_created_at,
    MAX(ea.updated_at) AS latest_updated_at
  FROM public.edu_attendance ea
  WHERE ea.deleted_at IS NULL
  GROUP BY ea.business_id, ea.session_id, ea.student_id
  HAVING COUNT(*) > 1
) dup ON to_regclass('public.edu_attendance') IS NOT NULL
ORDER BY dup.active_row_count DESC NULLS LAST;

-- ----------------------------------------------------------------------------
-- Query 3: Non-Free salon_chair_stations rows missing started_at
--          (status CHECK: 'Free', 'Occupied', 'Cleaning', 'Break')
-- ----------------------------------------------------------------------------
SELECT
  CASE WHEN to_regclass('public.salon_chair_stations') IS NULL THEN 'TABLE_NOT_PRESENT' ELSE 'PRESENT' END AS table_status,
  COALESCE(stats.total_active_chairs, 0) AS total_active_chairs,
  COALESCE(stats.non_free_missing_started_at, 0) AS non_free_missing_started_at
FROM (SELECT 1) _seed
LEFT JOIN LATERAL (
  SELECT
    COUNT(*) FILTER (WHERE scs.deleted_at IS NULL) AS total_active_chairs,
    COUNT(*) FILTER (WHERE scs.deleted_at IS NULL AND scs.status <> 'Free' AND scs.started_at IS NULL) AS non_free_missing_started_at
  FROM public.salon_chair_stations scs
) stats ON to_regclass('public.salon_chair_stations') IS NOT NULL;

-- ----------------------------------------------------------------------------
-- Query 4: Duplicate active staff_payroll_runs per period & Step 7b column check
--          Safe before & after 202611260002 (guards run_type via information_schema)
-- ----------------------------------------------------------------------------
SELECT
  CASE WHEN to_regclass('public.staff_payroll_runs') IS NULL THEN 'TABLE_NOT_PRESENT' ELSE 'PRESENT' END AS table_status,
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'staff_payroll_runs' AND column_name = 'run_type'
  ) AS has_step7b_run_type_col,
  dup.*
FROM (SELECT 1) _seed
LEFT JOIN LATERAL (
  SELECT
    spr.business_id,
    spr.branch_id,
    spr.period_year,
    spr.period_month,
    COUNT(*) AS active_run_count,
    array_agg(DISTINCT spr.status ORDER BY spr.status) AS statuses_seen,
    MIN(spr.created_at) AS earliest_created_at,
    MAX(spr.created_at) AS latest_created_at
  FROM public.staff_payroll_runs spr
  WHERE spr.deleted_at IS NULL
  GROUP BY spr.business_id, spr.branch_id, spr.period_year, spr.period_month
  HAVING COUNT(*) > 1
) dup ON to_regclass('public.staff_payroll_runs') IS NOT NULL
ORDER BY dup.active_run_count DESC NULLS LAST;

-- ----------------------------------------------------------------------------
-- Query 5: Refunded pos_sales lacking matching 'refund' pos_stock_movements
-- ----------------------------------------------------------------------------
SELECT
  CASE
    WHEN to_regclass('public.pos_sales') IS NULL OR to_regclass('public.pos_stock_movements') IS NULL
    THEN 'TABLE_NOT_PRESENT'
    ELSE 'PRESENT'
  END AS table_status,
  missing.*
FROM (SELECT 1) _seed
LEFT JOIN LATERAL (
  SELECT
    COUNT(*) AS refunded_sales_without_refund_movement,
    MIN(ps.created_at) AS earliest_affected_sale,
    MAX(ps.created_at) AS latest_affected_sale
  FROM public.pos_sales ps
  WHERE ps.deleted_at IS NULL
    AND ps.status = 'Refunded'
    AND NOT EXISTS (
      SELECT 1
      FROM public.pos_stock_movements sm
      WHERE sm.reference_id = ps.id
        AND sm.movement_type = 'refund'
        AND sm.deleted_at IS NULL
    )
) missing ON (to_regclass('public.pos_sales') IS NOT NULL AND to_regclass('public.pos_stock_movements') IS NOT NULL);

-- ----------------------------------------------------------------------------
-- Query 6: Distinct public.staff.role values per business category vs
--          canonical + alias role allowlist in routePermissions.ts / staffRules.ts
-- ----------------------------------------------------------------------------
WITH accepted_roles(role_token) AS (
  VALUES
    ('owner'), ('staff'), ('admin'), ('directeur_general'),
    ('direction'), ('chef_projet'), ('crea'), ('superviseur'), ('rh'), ('compta'),
    ('assistant'), ('reception'), ('cashier'),
    ('doctor'), ('infirmier'),
    ('gerant'), ('mecanicien'), ('magasinier'), ('caisse'),
    ('negociateur'), ('gestionnaire_locatif'), ('notaire_compta'),
    ('chef_atelier'), ('operateur'), ('qualite'), ('controleur'),
    ('avocat_associe'), ('notaire_titulaire'), ('expert_comptable'),
    ('avocat_collaborateur'), ('clerc_notaire'), ('secretaire_caisse'),
    ('dispatcher'), ('hub_sorter'), ('stop_desk_agent'),
    ('conducteur_travaux'), ('conducteur'), ('chef_chantier'), ('daf_metreur'), ('metreur'), ('comptable'),
    ('chef_culture'), ('zootechnicien')
)
SELECT
  b.category AS business_category,
  s.role::text AS stored_staff_role,
  COUNT(*) AS staff_count,
  (lower(trim(s.role::text)) IN (SELECT role_token FROM accepted_roles)) AS is_known_canonical_or_alias
FROM public.staff s
LEFT JOIN public.businesses b ON b.id = s.business_id
WHERE s.deleted_at IS NULL
GROUP BY b.category, s.role::text
ORDER BY is_known_canonical_or_alias ASC, b.category NULLS LAST, staff_count DESC;

-- ----------------------------------------------------------------------------
-- Query 7: Verify zero FLOAT / REAL / DOUBLE PRECISION columns in public schema
-- ----------------------------------------------------------------------------
SELECT
  c.table_name,
  c.column_name,
  c.data_type,
  c.udt_name
FROM information_schema.columns c
JOIN information_schema.tables t
  ON t.table_schema = c.table_schema
 AND t.table_name = c.table_name
WHERE c.table_schema = 'public'
  AND t.table_type = 'BASE TABLE'
  AND (
    c.data_type IN ('real', 'double precision')
    OR c.udt_name IN ('float4', 'float8')
  )
ORDER BY c.table_name, c.column_name;

-- ----------------------------------------------------------------------------
-- Query 8: NULL / missing plan quotas in public.gym_plans & subscription_plans
-- ----------------------------------------------------------------------------
SELECT
  'gym_plans' AS plan_table,
  COUNT(*) FILTER (WHERE gp.deleted_at IS NULL) AS active_rows,
  COUNT(*) FILTER (WHERE gp.deleted_at IS NULL AND gp.duration_days IS NULL) AS null_duration_days,
  COUNT(*) FILTER (WHERE gp.deleted_at IS NULL AND gp.session_quota IS NULL) AS null_session_quota,
  CASE
    WHEN EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'gym_plans' AND column_name = 'total_sessions'
    )
    THEN (xpath('/row/c/text()', query_to_xml('SELECT count(*) AS c FROM public.gym_plans WHERE deleted_at IS NULL AND total_sessions IS NULL', false, true, '')))[1]::text::bigint
    ELSE NULL
  END AS null_total_sessions
FROM public.gym_plans gp
UNION ALL
SELECT
  'subscription_plans' AS plan_table,
  COUNT(*) AS active_rows,
  COUNT(*) FILTER (WHERE sp.max_businesses IS NULL OR sp.max_branches IS NULL OR sp.max_devices IS NULL OR sp.max_staff IS NULL) AS null_quota_columns,
  NULL::bigint,
  NULL::bigint
FROM public.subscription_plans sp;

-- ----------------------------------------------------------------------------
-- Query 9: Phase 1 Global Reference & Admin Tables State (PII-free counts)
-- ----------------------------------------------------------------------------
SELECT
  'platform_admins' AS table_name,
  CASE WHEN to_regclass('public.platform_admins') IS NULL THEN 'NOT_PRESENT' ELSE 'PRESENT' END AS table_status,
  CASE WHEN to_regclass('public.platform_admins') IS NOT NULL
    THEN (xpath('/row/c/text()', query_to_xml('SELECT count(*) AS c FROM public.platform_admins WHERE is_active = true', false, true, '')))[1]::text::bigint
    ELSE 0 END AS active_or_total_count,
  NULL::text AS breakdown
UNION ALL
SELECT
  'statutory_rates' AS table_name,
  CASE WHEN to_regclass('public.statutory_rates') IS NULL THEN 'NOT_PRESENT' ELSE 'PRESENT' END AS table_status,
  CASE WHEN to_regclass('public.statutory_rates') IS NOT NULL
    THEN (xpath('/row/c/text()', query_to_xml('SELECT count(*) AS c FROM public.statutory_rates', false, true, '')))[1]::text::bigint
    ELSE 0 END AS active_or_total_count,
  CASE WHEN to_regclass('public.statutory_rates') IS NOT NULL
    THEN (xpath('/row/b/text()', query_to_xml('SELECT string_agg(version_code || '':'' || verification_status || '':snmg='' || COALESCE(snmg_dzd::text, ''NULL''), ''; '' ORDER BY created_at) AS b FROM public.statutory_rates', false, true, '')))[1]::text
    ELSE NULL END AS breakdown
UNION ALL
SELECT
  'wilayas_ref' AS table_name,
  CASE WHEN to_regclass('public.wilayas_ref') IS NULL THEN 'NOT_PRESENT' ELSE 'PRESENT' END AS table_status,
  CASE WHEN to_regclass('public.wilayas_ref') IS NOT NULL
    THEN (xpath('/row/c/text()', query_to_xml('SELECT count(*) AS c FROM public.wilayas_ref', false, true, '')))[1]::text::bigint
    ELSE 0 END AS active_or_total_count,
  CASE WHEN to_regclass('public.wilayas_ref') IS NOT NULL
    THEN (xpath('/row/b/text()', query_to_xml('SELECT string_agg(verification_status || '':'' || cnt::text, '', '') AS b FROM (SELECT verification_status, count(*) AS cnt FROM public.wilayas_ref GROUP BY verification_status ORDER BY verification_status) s', false, true, '')))[1]::text
    ELSE NULL END AS breakdown;

-- ----------------------------------------------------------------------------
-- Query 10: Applied Supabase Migrations vs Repo 38 Forward Migrations
-- ----------------------------------------------------------------------------
WITH repo_migrations(version, phase_label) AS (
  VALUES
    ('202611180001', 'Baseline'),
    ('202611180002', 'Baseline'),
    ('202611180003', 'Baseline'),
    ('202611180004', 'Baseline'),
    ('202611190005', 'Baseline'),
    ('202611200001', 'Baseline'),
    ('202611240001', 'Phase 1 Step 2 Infra'),
    ('202611240002', 'Phase 1 Step 3 Plans/BAT'),
    ('202611240003', 'Phase 1 Step 4 Audit RPC'),
    ('202611250001', 'Phase 1 Step 5 Stubs'),
    ('202611260001', 'Phase 1 Step 6 Kiosk/POS'),
    ('202611260002', 'Phase 1 Step 7b Payroll'),
    ('202611270001', 'Phase 2 Invoicing'),
    ('202611270002', 'Phase 2 SCF Accounting'),
    ('202611270003', 'Phase 2 CRM Party'),
    ('202611270004', 'Phase 2 Reminders'),
    ('202611270005', 'Phase 2 WMS'),
    ('202611270006', 'Phase 2 Data Import'),
    ('202611270007', 'Phase 2 RBAC RLS'),
    ('202611270008', 'Phase 2 Governance/API'),
    ('202611270009', 'Phase 2 BI Registry'),
    ('202611280001', 'Phase 3 Membership'),
    ('202611280002', 'Phase 3 Appointment'),
    ('202611280003', 'Phase 3 POS'),
    ('202611280004', 'Phase 3 Project'),
    ('202611280005', 'Phase 3 Rental'),
    ('202611280006', 'Phase 3 Education'),
    ('202611280007', 'Phase 3 Freelance'),
    ('202611280008', 'Phase 3 Trading'),
    ('202611280009', 'Phase 3 Medical'),
    ('202611280010', 'Phase 3 Auto Garage'),
    ('202611280011', 'Phase 3 Real Estate'),
    ('202611280012', 'Phase 3 Manufacturing'),
    ('202611280013', 'Phase 3 Legal'),
    ('202611280014', 'Phase 3 Logistics'),
    ('202611280015', 'Phase 3 Contractor'),
    ('202611280016', 'Phase 3 Agriculture'),
    ('202611280017', 'Phase 5 Voucher Rate Limit')
),
applied AS (
  SELECT version::text AS version
  FROM supabase_migrations.schema_migrations
)
SELECT
  COALESCE(r.version, a.version) AS version,
  COALESCE(r.phase_label, 'UNKNOWN_IN_REPO') AS phase_label,
  (a.version IS NOT NULL) AS applied_in_db,
  (r.version IS NOT NULL) AS present_in_repo
FROM repo_migrations r
FULL OUTER JOIN applied a ON a.version = r.version
ORDER BY COALESCE(r.version, a.version);

-- ----------------------------------------------------------------------------
-- Query 11: Storage Objects Count by Bucket & Path Pattern (No PII/Filenames)
--           Used to ensure corrective storage.objects RLS matches the real
--           client upload layout (accountId/businessId/branchId/filename)
--           and does not orphan existing files.
-- ----------------------------------------------------------------------------
SELECT
  CASE
    WHEN to_regclass('storage.objects') IS NULL THEN 'STORAGE_SCHEMA_NOT_PRESENT'
    ELSE 'PRESENT'
  END AS storage_status,
  pat.*
FROM (SELECT 1) _seed
LEFT JOIN LATERAL (
  SELECT
    o.bucket_id,
    array_length(string_to_array(o.name, '/'), 1) AS path_segment_count,
    (split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') AS seg1_is_uuid,
    (split_part(o.name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') AS seg2_is_uuid,
    (split_part(o.name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') AS seg3_is_uuid,
    (
      split_part(o.name, '/', 1) = 'acc_01'
      OR split_part(o.name, '/', 2) = 'acc_01'
    ) AS contains_acc_01_segment,
    CASE
      WHEN array_length(string_to_array(o.name, '/'), 1) = 4
       AND split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-'
       AND split_part(o.name, '/', 2) ~* '^[0-9a-f]{8}-'
       AND split_part(o.name, '/', 3) ~* '^[0-9a-f]{8}-'
      THEN 'account_uuid/business_uuid/branch_uuid/file'
      WHEN array_length(string_to_array(o.name, '/'), 1) = 3
      THEN '3_segments'
      WHEN array_length(string_to_array(o.name, '/'), 1) = 2
      THEN '2_segments'
      WHEN array_length(string_to_array(o.name, '/'), 1) = 1
      THEN 'flat_root_object'
      ELSE format('%s_segments_other', COALESCE(array_length(string_to_array(o.name, '/'), 1)::text, '0'))
    END AS path_pattern,
    COUNT(*) AS object_count
  FROM storage.objects o
  GROUP BY
    o.bucket_id,
    path_segment_count,
    seg1_is_uuid,
    seg2_is_uuid,
    seg3_is_uuid,
    contains_acc_01_segment,
    path_pattern
) pat ON to_regclass('storage.objects') IS NOT NULL
ORDER BY pat.bucket_id NULLS LAST, pat.object_count DESC NULLS LAST;

