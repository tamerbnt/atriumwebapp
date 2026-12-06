-- ============================================================================
-- Atrium Workspace & Tenant Lifecycle Migration
-- 1. Business & Branch operational status, capacity, and archival metadata
-- 2. Regional Manager branch-subset RBAC & aligned executive branch access
-- 3. Atomic Business/Branch CRUD, Pre-Flight Impact & Safe Archive/Delete RPCs
-- 4. Inter-branch WMS transfer extensions & Workspace tables (Goals, Alerts,
--    Visit Logs, SOPs, Daily Branch KPI Snapshots) with strict RLS
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Extend businesses & branches with operational status, capacity & archive
-- ----------------------------------------------------------------------------
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid;

ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS operational_status text NOT NULL DEFAULT 'active'
    CHECK (operational_status IN ('active', 'ramping', 'paused', 'archived')),
  ADD COLUMN IF NOT EXISTS ramp_up_until date,
  ADD COLUMN IF NOT EXISTS capacity_unit text,
  ADD COLUMN IF NOT EXISTS capacity_count int CHECK (capacity_count IS NULL OR capacity_count >= 0),
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid;

CREATE INDEX IF NOT EXISTS idx_businesses_account_active
  ON public.businesses (account_id, is_active)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_branches_business_active
  ON public.branches (business_id, is_active, operational_status)
  WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 2. Regional Manager Branch-Subset Assignments & Aligned can_access_branch
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.regional_branch_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  scope_label text,
  granted_by_staff_id uuid,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_regional_branch_assignments_active
  ON public.regional_branch_assignments (staff_id, branch_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_regional_branch_assignments_acc_staff
  ON public.regional_branch_assignments (account_id, staff_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.regional_branch_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "regional_branch_assignments_read" ON public.regional_branch_assignments;
CREATE POLICY "regional_branch_assignments_read"
  ON public.regional_branch_assignments
  FOR SELECT
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "regional_branch_assignments_owner_write" ON public.regional_branch_assignments;
CREATE POLICY "regional_branch_assignments_owner_write"
  ON public.regional_branch_assignments
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.is_tenant_owner())
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.is_tenant_owner())
  );

CREATE OR REPLACE FUNCTION public.can_access_branch(p_branch_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_branch_account_id uuid;
  v_branch_business_id uuid;
BEGIN
  IF v_auth_uid IS NULL OR p_branch_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT b.account_id, b.business_id
  INTO v_branch_account_id, v_branch_business_id
  FROM public.branches b
  WHERE b.id = p_branch_id
    AND b.deleted_at IS NULL;

  IF v_branch_account_id IS NULL THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.accounts a
    WHERE a.id = v_branch_account_id
      AND a.id = v_auth_uid
      AND a.is_active = true
  ) THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.staff s
    WHERE s.account_id = v_branch_account_id
      AND s.auth_user_id = v_auth_uid
      AND s.is_active = true
      AND s.deleted_at IS NULL
      AND (
        lower(s.role::text) IN (
          'owner', 'gerant', 'directeur_general', 'admin', 'direction',
          'agency_director', 'agencydirector', 'avocat_associe',
          'notaire_titulaire', 'expert_comptable', 'managing_partner',
          'medecin_chef', 'regisseur_domaine', 'wilaya_hub_manager',
          'directeur_travaux'
        )
        OR s.branch_id = p_branch_id
        OR EXISTS (
          SELECT 1
          FROM public.staff_branch_assignments sba
          WHERE sba.staff_id = s.id
            AND sba.branch_id = p_branch_id
            AND sba.deleted_at IS NULL
        )
        OR EXISTS (
          SELECT 1
          FROM public.regional_branch_assignments rba
          WHERE rba.staff_id = s.id
            AND rba.branch_id = p_branch_id
            AND rba.deleted_at IS NULL
        )
      )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.can_access_branch(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_branch(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Atomic Business & Branch Lifecycle RPCs (Live Plan Enforced, No Hardcoding)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_business_atomic(
  p_account_id uuid,
  p_name text,
  p_category text DEFAULT 'pos_inventory',
  p_address text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_main_branch_name text DEFAULT NULL,
  p_main_branch_code text DEFAULT NULL,
  p_business_id uuid DEFAULT NULL,
  p_branch_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := public.get_auth_account_id();
  v_biz_id uuid := COALESCE(p_business_id, gen_random_uuid());
  v_branch_id uuid := COALESCE(p_branch_id, gen_random_uuid());
  v_active_biz_count int;
  v_entitlement jsonb;
  v_clean_name text := NULLIF(trim(COALESCE(p_name, '')), '');
  v_branch_name text;
  v_branch_code text;
  v_biz_row public.businesses%ROWTYPE;
  v_branch_row public.branches%ROWTYPE;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_owner() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  IF v_clean_name IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_BUSINESS_NAME');
  END IF;

  SELECT count(*)::int INTO v_active_biz_count
  FROM public.businesses
  WHERE account_id = p_account_id
    AND is_active = true
    AND archived_at IS NULL
    AND deleted_at IS NULL;

  v_entitlement := public.check_account_license_entitlement(p_account_id, 'businesses', v_active_biz_count);
  IF COALESCE((v_entitlement->>'allowed')::boolean, false) = false THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'PLAN_LIMIT_REACHED',
      'entitlement', v_entitlement
    );
  END IF;

  v_branch_name := COALESCE(NULLIF(trim(COALESCE(p_main_branch_name, '')), ''), v_clean_name || ' Main');
  v_branch_code := upper(
    COALESCE(
      NULLIF(regexp_replace(trim(COALESCE(p_main_branch_code, '')), '[^A-Za-z0-9_-]', '', 'g'), ''),
      COALESCE(NULLIF(regexp_replace(upper(left(v_clean_name, 3)), '[^A-Z0-9]', '', 'g'), ''), 'BR') || '-01'
    )
  );

  INSERT INTO public.businesses (
    id, account_id, category, name, display_name, address, phone, is_active, version
  )
  VALUES (
    v_biz_id, p_account_id, COALESCE(NULLIF(trim(p_category), ''), 'pos_inventory'),
    v_clean_name, v_clean_name, NULLIF(trim(COALESCE(p_address, '')), ''), NULLIF(trim(COALESCE(p_phone, '')), ''), true, 1
  )
  RETURNING * INTO v_biz_row;

  INSERT INTO public.branches (
    id, account_id, business_id, name, code, address, phone, is_main_branch, is_active, operational_status, version
  )
  VALUES (
    v_branch_id, p_account_id, v_biz_id, v_branch_name, v_branch_code,
    NULLIF(trim(COALESCE(p_address, '')), ''), NULLIF(trim(COALESCE(p_phone, '')), ''), true, true, 'active', 1
  )
  RETURNING * INTO v_branch_row;

  RETURN jsonb_build_object(
    'success', true,
    'business_id', v_biz_id,
    'branch_id', v_branch_id,
    'business', to_jsonb(v_biz_row),
    'branch', to_jsonb(v_branch_row)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_branch_atomic(
  p_account_id uuid,
  p_business_id uuid,
  p_name text,
  p_code text DEFAULT NULL,
  p_address text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_operational_status text DEFAULT 'active',
  p_capacity_unit text DEFAULT NULL,
  p_capacity_count int DEFAULT NULL,
  p_branch_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := public.get_auth_account_id();
  v_branch_id uuid := COALESCE(p_branch_id, gen_random_uuid());
  v_active_branch_count int;
  v_entitlement jsonb;
  v_clean_name text := NULLIF(trim(COALESCE(p_name, '')), '');
  v_candidate_code text;
  v_seq int;
  v_biz_exists boolean;
  v_status text := COALESCE(NULLIF(trim(p_operational_status), ''), 'active');
  v_branch_row public.branches%ROWTYPE;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  IF v_clean_name IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_BRANCH_NAME');
  END IF;

  IF v_status NOT IN ('active', 'ramping', 'paused') THEN
    v_status := 'active';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id
      AND b.account_id = p_account_id
      AND b.is_active = true
      AND b.archived_at IS NULL
      AND b.deleted_at IS NULL
  ) INTO v_biz_exists;

  IF NOT v_biz_exists THEN
    RETURN jsonb_build_object('success', false, 'error', 'BUSINESS_NOT_ACTIVE');
  END IF;

  SELECT count(*)::int INTO v_active_branch_count
  FROM public.branches br
  WHERE br.account_id = p_account_id
    AND br.is_active = true
    AND br.archived_at IS NULL
    AND br.deleted_at IS NULL;

  v_entitlement := public.check_account_license_entitlement(p_account_id, 'branches', v_active_branch_count);
  IF COALESCE((v_entitlement->>'allowed')::boolean, false) = false THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'PLAN_LIMIT_REACHED',
      'entitlement', v_entitlement
    );
  END IF;

  v_candidate_code := upper(NULLIF(regexp_replace(trim(COALESCE(p_code, '')), '[^A-Za-z0-9_-]', '', 'g'), ''));
  IF v_candidate_code IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.branches br
      WHERE br.business_id = p_business_id
        AND upper(br.code) = v_candidate_code
        AND br.deleted_at IS NULL
    ) THEN
      RETURN jsonb_build_object('success', false, 'error', 'DUPLICATE_BRANCH_CODE');
    END IF;
  ELSE
    SELECT count(*)::int + 1 INTO v_seq FROM public.branches WHERE business_id = p_business_id;
    LOOP
      v_candidate_code := 'BR-' || lpad(v_seq::text, 2, '0');
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.branches br
        WHERE br.business_id = p_business_id
          AND upper(br.code) = v_candidate_code
          AND br.deleted_at IS NULL
      );
      v_seq := v_seq + 1;
    END LOOP;
  END IF;

  INSERT INTO public.branches (
    id, account_id, business_id, name, code, address, phone,
    is_main_branch, is_active, operational_status, capacity_unit, capacity_count, version
  )
  VALUES (
    v_branch_id, p_account_id, p_business_id, v_clean_name, v_candidate_code,
    NULLIF(trim(COALESCE(p_address, '')), ''), NULLIF(trim(COALESCE(p_phone, '')), ''),
    false, true, v_status, NULLIF(trim(COALESCE(p_capacity_unit, '')), ''), p_capacity_count, 1
  )
  RETURNING * INTO v_branch_row;

  RETURN jsonb_build_object(
    'success', true,
    'branch_id', v_branch_id,
    'branch', to_jsonb(v_branch_row)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.update_business_details(
  p_account_id uuid,
  p_business_id uuid,
  p_name text,
  p_display_name text DEFAULT NULL,
  p_address text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := public.get_auth_account_id();
  v_clean_name text := NULLIF(trim(COALESCE(p_name, '')), '');
  v_row public.businesses%ROWTYPE;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_owner() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_clean_name IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_BUSINESS_NAME');
  END IF;

  UPDATE public.businesses
  SET
    name = v_clean_name,
    display_name = COALESCE(NULLIF(trim(COALESCE(p_display_name, '')), ''), v_clean_name),
    address = NULLIF(trim(COALESCE(p_address, '')), ''),
    phone = NULLIF(trim(COALESCE(p_phone, '')), ''),
    version = COALESCE(version, 1) + 1,
    updated_at = now()
  WHERE id = p_business_id
    AND account_id = p_account_id
    AND deleted_at IS NULL
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'NOT_FOUND');
  END IF;

  RETURN jsonb_build_object('success', true, 'business', to_jsonb(v_row));
END;
$$;

CREATE OR REPLACE FUNCTION public.update_branch_details(
  p_account_id uuid,
  p_branch_id uuid,
  p_name text,
  p_code text,
  p_address text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_operational_status text DEFAULT 'active',
  p_capacity_unit text DEFAULT NULL,
  p_capacity_count int DEFAULT NULL,
  p_set_main boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := public.get_auth_account_id();
  v_clean_name text := NULLIF(trim(COALESCE(p_name, '')), '');
  v_clean_code text := upper(NULLIF(regexp_replace(trim(COALESCE(p_code, '')), '[^A-Za-z0-9_-]', '', 'g'), ''));
  v_biz_id uuid;
  v_status text := COALESCE(NULLIF(trim(p_operational_status), ''), 'active');
  v_row public.branches%ROWTYPE;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_clean_name IS NULL OR v_clean_code IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_BRANCH_FIELDS');
  END IF;

  SELECT business_id INTO v_biz_id
  FROM public.branches
  WHERE id = p_branch_id AND account_id = p_account_id AND deleted_at IS NULL;

  IF v_biz_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'NOT_FOUND');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.branches
    WHERE business_id = v_biz_id
      AND id <> p_branch_id
      AND upper(code) = v_clean_code
      AND deleted_at IS NULL
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'DUPLICATE_BRANCH_CODE');
  END IF;

  IF v_status NOT IN ('active', 'ramping', 'paused') THEN
    v_status := 'active';
  END IF;

  IF p_set_main THEN
    UPDATE public.branches
    SET is_main_branch = false, updated_at = now()
    WHERE business_id = v_biz_id AND id <> p_branch_id AND is_main_branch = true;
  END IF;

  UPDATE public.branches
  SET
    name = v_clean_name,
    code = v_clean_code,
    address = NULLIF(trim(COALESCE(p_address, '')), ''),
    phone = NULLIF(trim(COALESCE(p_phone, '')), ''),
    operational_status = v_status,
    capacity_unit = NULLIF(trim(COALESCE(p_capacity_unit, '')), ''),
    capacity_count = p_capacity_count,
    is_main_branch = CASE WHEN p_set_main THEN true ELSE is_main_branch END,
    version = COALESCE(version, 1) + 1,
    updated_at = now()
  WHERE id = p_branch_id
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('success', true, 'branch', to_jsonb(v_row));
END;
$$;

CREATE OR REPLACE FUNCTION public.inspect_tenant_deletion_impact(
  p_account_id uuid,
  p_entity_type text,
  p_entity_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := public.get_auth_account_id();
  v_docs int := 0;
  v_payments int := 0;
  v_stock_lots int := 0;
  v_staff int := 0;
  v_tasks int := 0;
  v_approvals int := 0;
  v_crm int := 0;
  v_active_biz_count int := 0;
  v_active_branch_count int := 0;
  v_is_main boolean := false;
  v_biz_id uuid;
  v_total_records int := 0;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_owner() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  IF p_entity_type = 'business' THEN
    SELECT count(*)::int INTO v_active_biz_count
    FROM public.businesses
    WHERE account_id = p_account_id AND is_active = true AND archived_at IS NULL AND deleted_at IS NULL;

    SELECT count(*)::int INTO v_docs FROM public.unified_documents WHERE business_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_payments FROM public.unified_payments WHERE business_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_stock_lots FROM public.wms_stock_lots WHERE business_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_staff FROM public.staff WHERE business_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_tasks FROM public.tasks WHERE business_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_approvals FROM public.platform_approval_requests WHERE business_id = p_entity_id AND status = 'pending' AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_crm FROM public.crm_parties WHERE business_id = p_entity_id AND deleted_at IS NULL;

    v_total_records := v_docs + v_payments + v_stock_lots + v_staff + v_tasks + v_approvals + v_crm;

    RETURN jsonb_build_object(
      'success', true,
      'entity_type', 'business',
      'entity_id', p_entity_id,
      'is_only_active_business', v_active_biz_count <= 1,
      'is_only_active_branch', false,
      'is_main_branch_with_siblings', false,
      'has_records', v_total_records > 0,
      'can_hard_delete', v_total_records = 0 AND v_active_biz_count > 1,
      'can_archive', v_active_biz_count > 1,
      'counts', jsonb_build_object(
        'documents', v_docs,
        'payments', v_payments,
        'stock_lots', v_stock_lots,
        'staff', v_staff,
        'tasks', v_tasks,
        'pending_approvals', v_approvals,
        'customers', v_crm
      )
    );
  ELSIF p_entity_type = 'branch' THEN
    SELECT business_id, is_main_branch INTO v_biz_id, v_is_main
    FROM public.branches
    WHERE id = p_entity_id AND account_id = p_account_id AND deleted_at IS NULL;

    IF v_biz_id IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'NOT_FOUND');
    END IF;

    SELECT count(*)::int INTO v_active_branch_count
    FROM public.branches
    WHERE business_id = v_biz_id AND is_active = true AND archived_at IS NULL AND deleted_at IS NULL;

    SELECT count(*)::int INTO v_docs FROM public.unified_documents WHERE branch_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_payments FROM public.unified_payments WHERE branch_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_stock_lots FROM public.wms_stock_lots WHERE branch_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_staff FROM public.staff WHERE branch_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_tasks FROM public.tasks WHERE branch_id = p_entity_id AND deleted_at IS NULL;
    SELECT count(*)::int INTO v_approvals FROM public.platform_approval_requests WHERE branch_id = p_entity_id AND status = 'pending' AND deleted_at IS NULL;

    v_total_records := v_docs + v_payments + v_stock_lots + v_staff + v_tasks + v_approvals;

    RETURN jsonb_build_object(
      'success', true,
      'entity_type', 'branch',
      'entity_id', p_entity_id,
      'is_only_active_business', false,
      'is_only_active_branch', v_active_branch_count <= 1,
      'is_main_branch_with_siblings', v_is_main AND v_active_branch_count > 1,
      'has_records', v_total_records > 0,
      'can_hard_delete', v_total_records = 0 AND v_active_branch_count > 1 AND NOT v_is_main,
      'can_archive', v_active_branch_count > 1 AND NOT v_is_main,
      'counts', jsonb_build_object(
        'documents', v_docs,
        'payments', v_payments,
        'stock_lots', v_stock_lots,
        'staff', v_staff,
        'tasks', v_tasks,
        'pending_approvals', v_approvals,
        'customers', 0
      )
    );
  END IF;

  RETURN jsonb_build_object('success', false, 'error', 'INVALID_ENTITY_TYPE');
END;
$$;

CREATE OR REPLACE FUNCTION public.archive_or_delete_tenant_entity(
  p_account_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_mode text DEFAULT 'archive'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := public.get_auth_account_id();
  v_impact jsonb;
  v_mode text := COALESCE(NULLIF(trim(p_mode), ''), 'archive');
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_owner() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  v_impact := public.inspect_tenant_deletion_impact(p_account_id, p_entity_type, p_entity_id);
  IF COALESCE((v_impact->>'success')::boolean, false) = false THEN
    RETURN v_impact;
  END IF;

  IF COALESCE((v_impact->>'can_archive')::boolean, false) = false THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', CASE
        WHEN COALESCE((v_impact->>'is_only_active_business')::boolean, false) THEN 'CANNOT_ARCHIVE_ONLY_BUSINESS'
        WHEN COALESCE((v_impact->>'is_only_active_branch')::boolean, false) THEN 'CANNOT_ARCHIVE_ONLY_BRANCH'
        WHEN COALESCE((v_impact->>'is_main_branch_with_siblings')::boolean, false) THEN 'REASSIGN_MAIN_BRANCH_FIRST'
        ELSE 'ACTION_BLOCKED'
      END,
      'impact', v_impact
    );
  END IF;

  IF v_mode = 'delete' THEN
    IF COALESCE((v_impact->>'can_hard_delete')::boolean, false) = false THEN
      RETURN jsonb_build_object('success', false, 'error', 'NON_EMPTY_ENTITY_REQUIRES_ARCHIVE', 'impact', v_impact);
    END IF;
    IF p_entity_type = 'business' THEN
      DELETE FROM public.branches WHERE business_id = p_entity_id AND account_id = p_account_id;
      DELETE FROM public.businesses WHERE id = p_entity_id AND account_id = p_account_id;
    ELSE
      DELETE FROM public.branches WHERE id = p_entity_id AND account_id = p_account_id;
    END IF;
    RETURN jsonb_build_object('success', true, 'mode', 'delete', 'entity_id', p_entity_id);
  ELSE
    IF p_entity_type = 'business' THEN
      UPDATE public.branches
      SET is_active = false, operational_status = 'archived', archived_at = now(), archived_by = auth.uid(), updated_at = now()
      WHERE business_id = p_entity_id AND account_id = p_account_id AND deleted_at IS NULL;

      UPDATE public.businesses
      SET is_active = false, archived_at = now(), archived_by = auth.uid(), updated_at = now()
      WHERE id = p_entity_id AND account_id = p_account_id AND deleted_at IS NULL;
    ELSE
      UPDATE public.branches
      SET is_active = false, operational_status = 'archived', archived_at = now(), archived_by = auth.uid(), updated_at = now()
      WHERE id = p_entity_id AND account_id = p_account_id AND deleted_at IS NULL;
    END IF;
    RETURN jsonb_build_object('success', true, 'mode', 'archive', 'entity_id', p_entity_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_tenant_entity(
  p_account_id uuid,
  p_entity_type text,
  p_entity_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := public.get_auth_account_id();
  v_count int;
  v_entitlement jsonb;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_owner() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  IF p_entity_type = 'business' THEN
    SELECT count(*)::int INTO v_count
    FROM public.businesses WHERE account_id = p_account_id AND is_active = true AND archived_at IS NULL AND deleted_at IS NULL;
    v_entitlement := public.check_account_license_entitlement(p_account_id, 'businesses', v_count);
    IF COALESCE((v_entitlement->>'allowed')::boolean, false) = false THEN
      RETURN jsonb_build_object('success', false, 'error', 'PLAN_LIMIT_REACHED', 'entitlement', v_entitlement);
    END IF;
    UPDATE public.businesses SET is_active = true, archived_at = NULL, archived_by = NULL, updated_at = now()
    WHERE id = p_entity_id AND account_id = p_account_id AND deleted_at IS NULL;
    UPDATE public.branches SET is_active = true, operational_status = 'active', archived_at = NULL, archived_by = NULL, updated_at = now()
    WHERE business_id = p_entity_id AND account_id = p_account_id AND deleted_at IS NULL;
  ELSIF p_entity_type = 'branch' THEN
    SELECT count(*)::int INTO v_count
    FROM public.branches WHERE account_id = p_account_id AND is_active = true AND archived_at IS NULL AND deleted_at IS NULL;
    v_entitlement := public.check_account_license_entitlement(p_account_id, 'branches', v_count);
    IF COALESCE((v_entitlement->>'allowed')::boolean, false) = false THEN
      RETURN jsonb_build_object('success', false, 'error', 'PLAN_LIMIT_REACHED', 'entitlement', v_entitlement);
    END IF;
    UPDATE public.branches SET is_active = true, operational_status = 'active', archived_at = NULL, archived_by = NULL, updated_at = now()
    WHERE id = p_entity_id AND account_id = p_account_id AND deleted_at IS NULL;
  END IF;

  RETURN jsonb_build_object('success', true, 'entity_id', p_entity_id);
END;
$$;

REVOKE ALL ON FUNCTION public.create_business_atomic(uuid, text, text, text, text, text, text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_business_atomic(uuid, text, text, text, text, text, text, uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.create_branch_atomic(uuid, uuid, text, text, text, text, text, text, int, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_branch_atomic(uuid, uuid, text, text, text, text, text, text, int, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.update_business_details(uuid, uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_business_details(uuid, uuid, text, text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.update_branch_details(uuid, uuid, text, text, text, text, text, text, int, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_branch_details(uuid, uuid, text, text, text, text, text, text, int, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.inspect_tenant_deletion_impact(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_tenant_deletion_impact(uuid, text, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.archive_or_delete_tenant_entity(uuid, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_or_delete_tenant_entity(uuid, text, uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.restore_tenant_entity(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_tenant_entity(uuid, text, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Inter-Branch Stock Transfers & Workspace Management Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.wms_stock_transfers
  ADD COLUMN IF NOT EXISTS to_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS transfer_scope text NOT NULL DEFAULT 'intra_branch'
    CHECK (transfer_scope IN ('intra_branch', 'inter_branch'));

CREATE TABLE IF NOT EXISTS public.bi_daily_branch_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  day_date date NOT NULL,
  kpi_code text NOT NULL,
  value_numeric numeric(18,2) NOT NULL DEFAULT 0,
  currency_code text NOT NULL DEFAULT 'DZD',
  basis text NOT NULL DEFAULT 'accrual' CHECK (basis IN ('cash', 'accrual')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_bi_daily_branch_snapshot
  ON public.bi_daily_branch_snapshots (branch_id, day_date, kpi_code, basis);

ALTER TABLE public.bi_daily_branch_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bi_daily_branch_snapshots_read" ON public.bi_daily_branch_snapshots;
CREATE POLICY "bi_daily_branch_snapshots_read"
  ON public.bi_daily_branch_snapshots FOR SELECT TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.can_access_branch(branch_id))
  );

CREATE TABLE IF NOT EXISTS public.workspace_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  title text NOT NULL,
  kpi_code text,
  target_value numeric(18,2) NOT NULL DEFAULT 0,
  current_value numeric(18,2) NOT NULL DEFAULT 0,
  unit_type text NOT NULL DEFAULT 'centimes',
  period_label text NOT NULL,
  owner_staff_id uuid,
  status text NOT NULL DEFAULT 'on_track' CHECK (status IN ('on_track', 'at_risk', 'behind', 'completed')),
  last_checkin_note text,
  last_checkin_at timestamptz,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.workspace_goals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workspace_goals_read" ON public.workspace_goals;
CREATE POLICY "workspace_goals_read" ON public.workspace_goals FOR SELECT TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (branch_id IS NULL OR (SELECT public.can_access_branch(branch_id)))
    AND deleted_at IS NULL
  );
DROP POLICY IF EXISTS "workspace_goals_write" ON public.workspace_goals;
CREATE POLICY "workspace_goals_write" ON public.workspace_goals FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()) AND (SELECT public.is_tenant_admin()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()) AND (SELECT public.is_tenant_admin()));

CREATE TABLE IF NOT EXISTS public.workspace_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  rule_code text NOT NULL,
  severity text NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  title text NOT NULL,
  metric_value text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'snoozed', 'resolved')),
  owner_staff_id uuid,
  snoozed_until timestamptz,
  resolution_note text,
  linked_task_id uuid,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.workspace_alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workspace_alerts_read" ON public.workspace_alerts;
CREATE POLICY "workspace_alerts_read" ON public.workspace_alerts FOR SELECT TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.can_access_branch(branch_id))
    AND deleted_at IS NULL
  );
DROP POLICY IF EXISTS "workspace_alerts_write" ON public.workspace_alerts;
CREATE POLICY "workspace_alerts_write" ON public.workspace_alerts FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()) AND (SELECT public.can_access_branch(branch_id)))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()) AND (SELECT public.can_access_branch(branch_id)));

CREATE TABLE IF NOT EXISTS public.workspace_branch_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  visitor_staff_id uuid,
  visitor_name text NOT NULL,
  visit_date date NOT NULL DEFAULT CURRENT_DATE,
  audit_score int CHECK (audit_score IS NULL OR (audit_score >= 0 AND audit_score <= 100)),
  summary text NOT NULL,
  follow_up_action text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.workspace_branch_visits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workspace_branch_visits_read" ON public.workspace_branch_visits;
CREATE POLICY "workspace_branch_visits_read" ON public.workspace_branch_visits FOR SELECT TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.can_access_branch(branch_id))
    AND deleted_at IS NULL
  );
DROP POLICY IF EXISTS "workspace_branch_visits_write" ON public.workspace_branch_visits;
CREATE POLICY "workspace_branch_visits_write" ON public.workspace_branch_visits FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()) AND (SELECT public.is_tenant_admin()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()) AND (SELECT public.is_tenant_admin()));

COMMIT;
