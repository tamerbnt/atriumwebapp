-- ============================================================================
-- Rollback for 202611290002_stage2_salon_seq_z_threshold_storage_rls.sql
-- Restores prior sequence constraints/RPCs, drops neg_variance_pin_threshold_centimes,
-- restores 12-arg upsert_business_config, and restores prior 2-segment storage RLS.
-- ============================================================================

BEGIN;

-- 1. Restore storage.objects policies to 202611240001 definition (when storage schema exists)
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL AND to_regclass('storage.objects') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "atrium_storage_tenant_select" ON storage.objects';
    EXECUTE $sql$
      CREATE POLICY "atrium_storage_tenant_select"
        ON storage.objects
        FOR SELECT
        TO authenticated
        USING (
          bucket_id IN ('expense-receipts', 'bat-deliverables')
          AND split_part(name, '/', 1) = public.get_auth_account_id()::text
          AND split_part(name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND public.can_access_branch(split_part(name, '/', 3)::uuid)
        )
    $sql$;

    EXECUTE 'DROP POLICY IF EXISTS "atrium_storage_tenant_insert" ON storage.objects';
    EXECUTE $sql$
      CREATE POLICY "atrium_storage_tenant_insert"
        ON storage.objects
        FOR INSERT
        TO authenticated
        WITH CHECK (
          bucket_id IN ('expense-receipts', 'bat-deliverables')
          AND split_part(name, '/', 1) = public.get_auth_account_id()::text
          AND split_part(name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND public.can_access_branch(split_part(name, '/', 3)::uuid)
        )
    $sql$;

    EXECUTE 'DROP POLICY IF EXISTS "atrium_storage_tenant_update" ON storage.objects';
    EXECUTE $sql$
      CREATE POLICY "atrium_storage_tenant_update"
        ON storage.objects
        FOR UPDATE
        TO authenticated
        USING (
          bucket_id IN ('expense-receipts', 'bat-deliverables')
          AND split_part(name, '/', 1) = public.get_auth_account_id()::text
          AND split_part(name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND public.can_access_branch(split_part(name, '/', 3)::uuid)
        )
        WITH CHECK (
          bucket_id IN ('expense-receipts', 'bat-deliverables')
          AND split_part(name, '/', 1) = public.get_auth_account_id()::text
          AND split_part(name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND public.can_access_branch(split_part(name, '/', 3)::uuid)
        )
    $sql$;

    EXECUTE 'DROP POLICY IF EXISTS "atrium_storage_tenant_delete" ON storage.objects';
    EXECUTE $sql$
      CREATE POLICY "atrium_storage_tenant_delete"
        ON storage.objects
        FOR DELETE
        TO authenticated
        USING (
          bucket_id IN ('expense-receipts', 'bat-deliverables')
          AND split_part(name, '/', 1) = public.get_auth_account_id()::text
          AND split_part(name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND public.can_access_branch(split_part(name, '/', 3)::uuid)
        )
    $sql$;
  END IF;
END $$;

-- 2. Restore 12-arg upsert_business_config RPC & drop neg_variance_pin_threshold_centimes
DROP FUNCTION IF EXISTS public.upsert_business_config(
  uuid, uuid, text, text, numeric, boolean, jsonb, jsonb, jsonb, jsonb, bigint, text, bigint
);

ALTER TABLE public.business_configs
  DROP CONSTRAINT IF EXISTS chk_business_configs_neg_variance_pin_threshold,
  DROP COLUMN IF EXISTS neg_variance_pin_threshold_centimes;

CREATE OR REPLACE FUNCTION public.upsert_business_config(
  p_business_id uuid,
  p_branch_id uuid DEFAULT NULL,
  p_category text DEFAULT 'membership_session',
  p_currency text DEFAULT 'DZD',
  p_default_tva_rate numeric DEFAULT 19.00,
  p_apply_timbre_fiscal boolean DEFAULT true,
  p_fiscal_ids jsonb DEFAULT '{}'::jsonb,
  p_onboarding_context jsonb DEFAULT '{}'::jsonb,
  p_category_settings jsonb DEFAULT '{}'::jsonb,
  p_setup_state jsonb DEFAULT '{"dismissed":false}'::jsonb,
  p_expected_version bigint DEFAULT NULL,
  p_device_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_existing record;
  v_saved record;
BEGIN
  IF v_account_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHENTICATED');
  END IF;

  IF NOT public.is_tenant_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN_ADMIN_ONLY');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id
      AND b.account_id = v_account_id
      AND b.is_active = true
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BUSINESS_NOT_FOUND');
  END IF;

  SELECT id, version INTO v_existing
  FROM public.business_configs
  WHERE business_id = p_business_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF FOUND THEN
    IF p_expected_version IS NOT NULL AND p_expected_version < v_existing.version THEN
      RAISE EXCEPTION 'CONFLICT_STALE_VERSION: expected version %, current version %', p_expected_version, v_existing.version
        USING ERRCODE = '40001',
              DETAIL = jsonb_build_object(
                'table', 'business_configs',
                'id', v_existing.id,
                'expected_version', p_expected_version,
                'current_version', v_existing.version
              )::text;
    END IF;

    UPDATE public.business_configs
    SET branch_id = COALESCE(p_branch_id, branch_id),
        category = COALESCE(p_category, category),
        currency = COALESCE(p_currency, currency),
        default_tva_rate = COALESCE(p_default_tva_rate, default_tva_rate),
        apply_timbre_fiscal = COALESCE(p_apply_timbre_fiscal, apply_timbre_fiscal),
        fiscal_ids = COALESCE(p_fiscal_ids, fiscal_ids),
        onboarding_context = COALESCE(p_onboarding_context, onboarding_context),
        category_settings = COALESCE(p_category_settings, category_settings),
        setup_state = COALESCE(p_setup_state, setup_state),
        device_id = COALESCE(p_device_id, device_id),
        updated_by_staff_id = public.get_auth_staff_id(),
        updated_at = now()
    WHERE id = v_existing.id
    RETURNING * INTO v_saved;
  ELSE
    INSERT INTO public.business_configs (
      account_id, business_id, branch_id, category, currency,
      default_tva_rate, apply_timbre_fiscal, fiscal_ids,
      onboarding_context, category_settings, setup_state,
      device_id, staff_id
    ) VALUES (
      v_account_id, p_business_id, p_branch_id, p_category, COALESCE(p_currency, 'DZD'),
      COALESCE(p_default_tva_rate, 19.00), COALESCE(p_apply_timbre_fiscal, true), COALESCE(p_fiscal_ids, '{}'::jsonb),
      COALESCE(p_onboarding_context, '{}'::jsonb), COALESCE(p_category_settings, '{}'::jsonb), COALESCE(p_setup_state, '{"dismissed":false}'::jsonb),
      p_device_id, public.get_auth_staff_id()
    )
    RETURNING * INTO v_saved;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_saved.id,
    'business_id', v_saved.business_id,
    'version', v_saved.version,
    'updated_at', v_saved.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_business_config(uuid, uuid, text, text, numeric, boolean, jsonb, jsonb, jsonb, jsonb, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_business_config(uuid, uuid, text, text, numeric, boolean, jsonb, jsonb, jsonb, jsonb, bigint, text) TO authenticated;

-- 3. Restore sequence_counters, device_sequence_blocks & sequence RPCs to 202611280016 / 202611240001
DELETE FROM public.device_sequence_blocks WHERE doc_type = 'salon_ticket';
DELETE FROM public.sequence_counters WHERE doc_type = 'salon_ticket';

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.device_sequence_blocks'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%doc_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.device_sequence_blocks DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;
END $$;

ALTER TABLE public.device_sequence_blocks
  ADD CONSTRAINT device_sequence_blocks_doc_type_check
  CHECK (doc_type IN ('walk_in_ticket', 'deposit_receipt'));

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.sequence_counters'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%doc_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.sequence_counters DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;
END $$;

ALTER TABLE public.sequence_counters
  ADD CONSTRAINT chk_sequence_counters_doc_type
  CHECK (
    doc_type IN (
      'z_report',
      'walk_in_ticket',
      'deposit_receipt',
      'payroll_run',
      'ncr',
      'inspection',
      'quote',
      'order',
      'delivery_note',
      'invoice',
      'credit_note',
      'receipt',
      'proforma',
      'payment',
      'journal_entry',
      'quittance',
      're_mandate',
      're_lease',
      're_fund_call',
      'mfg_alert',
      'mfg_maint',
      'mfg_fg_lot',
      'mfg_cut',
      'legal_inv',
      'legal_bailiff',
      'legal_arb',
      'legal_tpl',
      'legal_ledger',
      'log_parcel',
      'log_manifest',
      'log_discharge',
      'log_remittance',
      'log_waybill',
      'log_towing',
      'log_customs',
      'log_driver_pay',
      'btp_tender',
      'btp_avenant',
      'btp_req',
      'btp_guarantee',
      'btp_sub_stmt',
      'btp_incident',
      'btp_quick_quote',
      'agri_harvest',
      'agri_cold_lot',
      'agri_stock_move',
      'agri_irrigation',
      'agri_herd_event',
      'agri_trade_batch'
    )
  );

CREATE OR REPLACE FUNCTION public._sequence_prefix(p_doc_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_doc_type
    WHEN 'z_report' THEN 'Z'
    WHEN 'walk_in_ticket' THEN 'WI'
    WHEN 'deposit_receipt' THEN 'DR'
    WHEN 'payroll_run' THEN 'PAY'
    WHEN 'ncr' THEN 'NCR'
    WHEN 'inspection' THEN 'INSP'
    WHEN 'quote' THEN 'DEV'
    WHEN 'order' THEN 'BC'
    WHEN 'delivery_note' THEN 'BL'
    WHEN 'invoice' THEN 'FAC'
    WHEN 'credit_note' THEN 'AV'
    WHEN 'receipt' THEN 'REC'
    WHEN 'proforma' THEN 'PRO'
    WHEN 'payment' THEN 'REG'
    WHEN 'journal_entry' THEN 'EC'
    WHEN 'quittance' THEN 'QTC'
    WHEN 're_mandate' THEN 'MND'
    WHEN 're_lease' THEN 'BAIL'
    WHEN 're_fund_call' THEN 'APP'
    WHEN 'mfg_alert' THEN 'ANDN'
    WHEN 'mfg_maint' THEN 'MNT'
    WHEN 'mfg_fg_lot' THEN 'PFG'
    WHEN 'mfg_cut' THEN 'CUT'
    WHEN 'legal_inv' THEN 'HNR'
    WHEN 'legal_bailiff' THEN 'HUI'
    WHEN 'legal_arb' THEN 'ARB'
    WHEN 'legal_tpl' THEN 'TPL'
    WHEN 'legal_ledger' THEN 'EXP'
    WHEN 'log_parcel' THEN 'AWB'
    WHEN 'log_manifest' THEN 'LVR'
    WHEN 'log_discharge' THEN 'DECH'
    WHEN 'log_remittance' THEN 'REM'
    WHEN 'log_waybill' THEN 'FRT'
    WHEN 'log_towing' THEN 'TOW'
    WHEN 'log_customs' THEN 'D10'
    WHEN 'log_driver_pay' THEN 'LPAY'
    WHEN 'btp_tender' THEN 'AO'
    WHEN 'btp_avenant' THEN 'AVN'
    WHEN 'btp_req' THEN 'BSM'
    WHEN 'btp_guarantee' THEN 'CAU'
    WHEN 'btp_sub_stmt' THEN 'ST'
    WHEN 'btp_incident' THEN 'HSE'
    WHEN 'btp_quick_quote' THEN 'DEVB'
    WHEN 'agri_harvest' THEN 'PB'
    WHEN 'agri_cold_lot' THEN 'CHF'
    WHEN 'agri_stock_move' THEN 'INT'
    WHEN 'agri_irrigation' THEN 'IRR'
    WHEN 'agri_herd_event' THEN 'VET'
    WHEN 'agri_trade_batch' THEN 'LOT'
    ELSE 'DOC'
  END;
$$;

CREATE OR REPLACE FUNCTION public.allocate_sequence_number(
  p_business_id uuid,
  p_branch_id uuid,
  p_doc_type text,
  p_fiscal_year smallint DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::smallint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid;
  v_branch_business_id uuid;
  v_caller_account_id uuid := public.get_auth_account_id();
  v_counter_id uuid;
  v_next_number bigint;
  v_prefix text;
  v_formatted text;
  v_year smallint := COALESCE(p_fiscal_year, EXTRACT(YEAR FROM CURRENT_DATE)::smallint);
BEGIN
  IF p_business_id IS NULL OR p_branch_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_SEQUENCE_CONTEXT' USING ERRCODE = '22023';
  END IF;

  IF p_doc_type NOT IN (
    'z_report', 'walk_in_ticket', 'deposit_receipt', 'payroll_run', 'ncr', 'inspection',
    'quote', 'order', 'delivery_note', 'invoice', 'credit_note', 'receipt', 'proforma',
    'payment', 'journal_entry',
    'quittance', 're_mandate', 're_lease', 're_fund_call',
    'mfg_alert', 'mfg_maint', 'mfg_fg_lot', 'mfg_cut',
    'legal_inv', 'legal_bailiff', 'legal_arb', 'legal_tpl', 'legal_ledger',
    'log_parcel', 'log_manifest', 'log_discharge', 'log_remittance',
    'log_waybill', 'log_towing', 'log_customs', 'log_driver_pay',
    'btp_tender', 'btp_avenant', 'btp_req', 'btp_guarantee',
    'btp_sub_stmt', 'btp_incident', 'btp_quick_quote',
    'agri_harvest', 'agri_cold_lot', 'agri_stock_move',
    'agri_irrigation', 'agri_herd_event', 'agri_trade_batch'
  ) THEN
    RAISE EXCEPTION 'UNSUPPORTED_SEQUENCE_DOC_TYPE' USING ERRCODE = '22023';
  END IF;

  SELECT b.account_id, b.business_id
    INTO v_account_id, v_branch_business_id
  FROM public.branches b
  WHERE b.id = p_branch_id
    AND b.is_active = true
  LIMIT 1;

  IF v_account_id IS NULL
     OR v_branch_business_id IS DISTINCT FROM p_business_id
     OR v_caller_account_id IS DISTINCT FROM v_account_id
     OR NOT public.can_access_branch(p_branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_SEQUENCE_ACCESS' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sequence_counters (
    account_id, business_id, branch_id, doc_type, fiscal_year, last_number
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, p_doc_type, v_year, 0
  )
  ON CONFLICT (business_id, branch_id, doc_type, fiscal_year) DO NOTHING;

  SELECT sc.id, sc.last_number
    INTO v_counter_id, v_next_number
  FROM public.sequence_counters sc
  WHERE sc.business_id = p_business_id
    AND sc.branch_id = p_branch_id
    AND sc.doc_type = p_doc_type
    AND sc.fiscal_year = v_year
  FOR UPDATE;

  v_next_number := v_next_number + 1;

  UPDATE public.sequence_counters
  SET last_number = v_next_number,
      updated_at = now()
  WHERE id = v_counter_id;

  v_prefix := public._sequence_prefix(p_doc_type);
  v_formatted := format('%s-%s-%s', v_prefix, v_year, lpad(v_next_number::text, 5, '0'));

  RETURN jsonb_build_object(
    'doc_type', p_doc_type,
    'fiscal_year', v_year,
    'seq_number', v_next_number,
    'prefix', v_prefix,
    'formatted_number', v_formatted
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_sequence_block(
  p_business_id uuid,
  p_branch_id uuid,
  p_device_id text,
  p_doc_type text,
  p_block_size integer DEFAULT 50,
  p_fiscal_year smallint DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::smallint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid;
  v_branch_business_id uuid;
  v_caller_account_id uuid := public.get_auth_account_id();
  v_counter_id uuid;
  v_prev_number bigint;
  v_range_start bigint;
  v_range_end bigint;
  v_prefix text;
  v_year smallint := COALESCE(p_fiscal_year, EXTRACT(YEAR FROM CURRENT_DATE)::smallint);
BEGIN
  IF p_business_id IS NULL OR p_branch_id IS NULL OR p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RAISE EXCEPTION 'INVALID_SEQUENCE_BLOCK_CONTEXT' USING ERRCODE = '22023';
  END IF;

  IF p_doc_type NOT IN ('walk_in_ticket', 'deposit_receipt') THEN
    RAISE EXCEPTION 'DEVICE_BLOCK_UNSUPPORTED_DOC_TYPE' USING ERRCODE = '22023';
  END IF;

  IF p_block_size IS NULL OR p_block_size < 1 OR p_block_size > 500 THEN
    RAISE EXCEPTION 'INVALID_SEQUENCE_BLOCK_SIZE' USING ERRCODE = '22023';
  END IF;

  SELECT b.account_id, b.business_id
    INTO v_account_id, v_branch_business_id
  FROM public.branches b
  WHERE b.id = p_branch_id
    AND b.is_active = true
  LIMIT 1;

  IF v_account_id IS NULL
     OR v_branch_business_id IS DISTINCT FROM p_business_id
     OR v_caller_account_id IS DISTINCT FROM v_account_id
     OR NOT public.can_access_branch(p_branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_SEQUENCE_ACCESS' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sequence_counters (
    account_id, business_id, branch_id, doc_type, fiscal_year, last_number
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, p_doc_type, v_year, 0
  )
  ON CONFLICT (business_id, branch_id, doc_type, fiscal_year) DO NOTHING;

  SELECT sc.id, sc.last_number
    INTO v_counter_id, v_prev_number
  FROM public.sequence_counters sc
  WHERE sc.business_id = p_business_id
    AND sc.branch_id = p_branch_id
    AND sc.doc_type = p_doc_type
    AND sc.fiscal_year = v_year
  FOR UPDATE;

  v_range_start := v_prev_number + 1;
  v_range_end := v_prev_number + p_block_size;

  UPDATE public.sequence_counters
  SET last_number = v_range_end,
      updated_at = now()
  WHERE id = v_counter_id;

  INSERT INTO public.device_sequence_blocks (
    account_id, business_id, branch_id, device_id, doc_type, fiscal_year, range_start, range_end
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, trim(p_device_id), p_doc_type, v_year, v_range_start, v_range_end
  );

  v_prefix := public._sequence_prefix(p_doc_type);

  RETURN jsonb_build_object(
    'doc_type', p_doc_type,
    'fiscal_year', v_year,
    'device_id', trim(p_device_id),
    'range_start', v_range_start,
    'range_end', v_range_end,
    'prefix', v_prefix
  );
END;
$$;

REVOKE ALL ON FUNCTION public.allocate_sequence_number(uuid, uuid, text, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.allocate_sequence_number(uuid, uuid, text, smallint) TO authenticated;

REVOKE ALL ON FUNCTION public.reserve_sequence_block(uuid, uuid, text, text, integer, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reserve_sequence_block(uuid, uuid, text, text, integer, smallint) TO authenticated;

COMMIT;
