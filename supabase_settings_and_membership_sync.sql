-- =====================================================================
-- Atrium ERP & CRM — Settings, Templates, Promotions & Sequence Sync Migration
-- Reconciled against:
--   - final_supabase_schema.md (live public schema)
--   - src/lib/supabase/services/configService.ts
--   - src/lib/supabase/services/promotionsService.ts
--   - src/lib/supabase/services/platformGovernanceService.ts
--   - src/lib/supabase/services/sequenceService.ts
--   - src/lib/supabase/mappers.ts
--
-- Covers:
--   1. businesses.email column + public.update_business_identity(...) RPC
--   2. public.business_configs table + RLS + triggers + public.upsert_business_config(...) RPC
--   3. public.category_formules table + RLS + triggers
--   4. public.category_promotions + public.promotion_redemptions + public.apply_promotion_atomic(...) RPC
--   5. public.platform_print_templates table + RLS + triggers
--   6. public.sequence_counters + public.sequence_device_blocks
--      + public.allocate_sequence_number(...) + public.reserve_sequence_block(...) RPCs
--   7. PostgREST schema cache reload (NOTIFY pgrst, 'reload schema')
--
-- Safe & idempotent: paste and execute in Supabase SQL Editor.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. Standalone optimistic version trigger helper (safe if already defined)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_enforce_optimistic_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.version := COALESCE(NEW.version, 1);
    RETURN NEW;
  END IF;

  IF OLD.deleted_at IS DISTINCT FROM NEW.deleted_at THEN
    NEW.version := COALESCE(OLD.version, 1) + 1;
    RETURN NEW;
  END IF;

  IF NEW.version IS NOT NULL AND NEW.version IS DISTINCT FROM OLD.version THEN
    RAISE EXCEPTION 'CONFLICT_STALE_VERSION: expected version %, current server version %',
      NEW.version, OLD.version
      USING ERRCODE = '40001';
  END IF;

  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------
-- 1. Businesses email column + update_business_identity RPC
-- ---------------------------------------------------------------------
ALTER TABLE IF EXISTS public.businesses
  ADD COLUMN IF NOT EXISTS email text;

CREATE OR REPLACE FUNCTION public.update_business_identity(
  p_business_id uuid,
  p_name text,
  p_display_name text DEFAULT NULL,
  p_address text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_biz record;
BEGIN
  IF v_account_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT public.is_tenant_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN_ROLE');
  END IF;

  SELECT id, account_id
    INTO v_biz
  FROM public.businesses
  WHERE id = p_business_id
    AND account_id = v_account_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'BUSINESS_NOT_FOUND');
  END IF;

  UPDATE public.businesses
  SET name = COALESCE(NULLIF(btrim(p_name), ''), name),
      display_name = COALESCE(NULLIF(btrim(COALESCE(p_display_name, p_name)), ''), display_name),
      address = NULLIF(btrim(COALESCE(p_address, '')), ''),
      phone = NULLIF(btrim(COALESCE(p_phone, '')), ''),
      updated_at = now()
  WHERE id = p_business_id
    AND account_id = v_account_id;

  RETURN jsonb_build_object(
    'success', true,
    'businessId', p_business_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_business_identity(uuid, text, text, text, text) TO authenticated;

-- ---------------------------------------------------------------------
-- 2. business_configs table + RLS + triggers + upsert_business_config RPC
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  category text NOT NULL DEFAULT 'membership_session',
  business_size text,
  currency text NOT NULL DEFAULT 'DZD',
  default_tva_rate numeric NOT NULL DEFAULT 19,
  apply_timbre_fiscal boolean NOT NULL DEFAULT true,
  fiscal_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  onboarding_context jsonb NOT NULL DEFAULT '{}'::jsonb,
  category_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  fiscal_calendar jsonb NOT NULL DEFAULT '{}'::jsonb,
  numbering_series jsonb NOT NULL DEFAULT '[]'::jsonb,
  default_template_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  currency_locked boolean NOT NULL DEFAULT false,
  setup_state jsonb NOT NULL DEFAULT '{"dismissed":false}'::jsonb,
  neg_variance_pin_threshold_centimes bigint NOT NULL DEFAULT 50000,
  trade_preset_id text,
  enabled_modules jsonb,
  disabled_modules jsonb,
  terminology_overrides jsonb,
  active_field_sets jsonb,
  default_document_template jsonb,
  invoice_footer text,
  rewards_policy jsonb,
  is_active boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT business_configs_business_id_key UNIQUE (business_id)
);

ALTER TABLE IF EXISTS public.business_configs
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS staff_id uuid,
  ADD COLUMN IF NOT EXISTS updated_by_staff_id uuid,
  ADD COLUMN IF NOT EXISTS device_id text,
  ADD COLUMN IF NOT EXISTS business_size text,
  ADD COLUMN IF NOT EXISTS fiscal_calendar jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS numbering_series jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS default_template_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS currency_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS neg_variance_pin_threshold_centimes bigint NOT NULL DEFAULT 50000,
  ADD COLUMN IF NOT EXISTS trade_preset_id text,
  ADD COLUMN IF NOT EXISTS enabled_modules jsonb,
  ADD COLUMN IF NOT EXISTS disabled_modules jsonb,
  ADD COLUMN IF NOT EXISTS terminology_overrides jsonb,
  ADD COLUMN IF NOT EXISTS active_field_sets jsonb,
  ADD COLUMN IF NOT EXISTS default_document_template jsonb,
  ADD COLUMN IF NOT EXISTS invoice_footer text,
  ADD COLUMN IF NOT EXISTS rewards_policy jsonb,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.business_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS business_configs_tenant_read ON public.business_configs;
CREATE POLICY business_configs_tenant_read
  ON public.business_configs
  FOR SELECT
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS business_configs_tenant_write ON public.business_configs;
CREATE POLICY business_configs_tenant_write
  ON public.business_configs
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (
      public.is_tenant_admin()
      OR branch_id IS NULL
      OR public.can_access_branch(branch_id)
    )
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND (
      public.is_tenant_admin()
      OR branch_id IS NULL
      OR public.can_access_branch(branch_id)
    )
  );

DROP TRIGGER IF EXISTS trg_business_configs_trace ON public.business_configs;
CREATE TRIGGER trg_business_configs_trace
  BEFORE INSERT OR UPDATE ON public.business_configs
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_business_configs_audit ON public.business_configs;
CREATE TRIGGER trg_business_configs_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.business_configs
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_business_configs_version ON public.business_configs;
CREATE TRIGGER trg_business_configs_version
  BEFORE INSERT OR UPDATE ON public.business_configs
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();

CREATE INDEX IF NOT EXISTS idx_business_configs_account_updated
  ON public.business_configs (account_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.upsert_business_config(
  p_business_id uuid,
  p_branch_id uuid DEFAULT NULL,
  p_category text DEFAULT 'membership_session',
  p_currency text DEFAULT 'DZD',
  p_default_tva_rate numeric DEFAULT 19,
  p_apply_timbre_fiscal boolean DEFAULT true,
  p_fiscal_ids jsonb DEFAULT '{}'::jsonb,
  p_onboarding_context jsonb DEFAULT '{}'::jsonb,
  p_category_settings jsonb DEFAULT '{}'::jsonb,
  p_setup_state jsonb DEFAULT '{"dismissed":false}'::jsonb,
  p_expected_version integer DEFAULT NULL,
  p_device_id text DEFAULT NULL,
  p_neg_variance_pin_threshold_centimes bigint DEFAULT 50000
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_staff_id uuid := public.get_auth_staff_id();
  v_biz record;
  v_existing record;
  v_settings jsonb := COALESCE(p_category_settings, '{}'::jsonb);
  v_now timestamptz := now();
  v_next_version integer := 1;
  v_id uuid;
BEGIN
  IF v_account_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  SELECT id, account_id, category
    INTO v_biz
  FROM public.businesses
  WHERE id = p_business_id
    AND account_id = v_account_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'BUSINESS_NOT_FOUND');
  END IF;

  SELECT *
    INTO v_existing
  FROM public.business_configs
  WHERE business_id = p_business_id
  FOR UPDATE;

  IF FOUND THEN
    IF p_expected_version IS NOT NULL AND v_existing.version IS DISTINCT FROM p_expected_version THEN
      RAISE EXCEPTION 'CONFLICT_STALE_VERSION: expected version %, current server version %',
        p_expected_version, v_existing.version
        USING ERRCODE = '40001';
    END IF;

    v_next_version := COALESCE(v_existing.version, 1) + 1;

    UPDATE public.business_configs
    SET branch_id = COALESCE(p_branch_id, branch_id),
        category = COALESCE(NULLIF(p_category, ''), category),
        currency = CASE WHEN currency_locked THEN currency ELSE COALESCE(NULLIF(p_currency, ''), currency) END,
        default_tva_rate = COALESCE(p_default_tva_rate, default_tva_rate),
        apply_timbre_fiscal = COALESCE(p_apply_timbre_fiscal, apply_timbre_fiscal),
        fiscal_ids = COALESCE(p_fiscal_ids, fiscal_ids),
        onboarding_context = COALESCE(p_onboarding_context, onboarding_context),
        category_settings = v_settings,
        fiscal_calendar = COALESCE(v_settings->'__fiscalCalendar', fiscal_calendar),
        numbering_series = COALESCE(v_settings->'__numberingSeries', numbering_series),
        default_template_ids = COALESCE(v_settings->'__defaultTemplateIds', default_template_ids),
        currency_locked = COALESCE((v_settings->>'__currencyLocked')::boolean, currency_locked),
        trade_preset_id = COALESCE(NULLIF(v_settings->>'__tradePresetId', ''), trade_preset_id),
        enabled_modules = CASE WHEN v_settings ? '__enabledModules' THEN v_settings->'__enabledModules' ELSE enabled_modules END,
        disabled_modules = CASE WHEN v_settings ? '__disabledModules' THEN v_settings->'__disabledModules' ELSE disabled_modules END,
        terminology_overrides = CASE WHEN v_settings ? '__terminologyOverrides' THEN v_settings->'__terminologyOverrides' ELSE terminology_overrides END,
        active_field_sets = CASE WHEN v_settings ? '__activeFieldSets' THEN v_settings->'__activeFieldSets' ELSE active_field_sets END,
        default_document_template = CASE WHEN v_settings ? '__defaultDocumentTemplate' THEN v_settings->'__defaultDocumentTemplate' ELSE default_document_template END,
        invoice_footer = CASE WHEN v_settings ? '__invoiceFooter' THEN NULLIF(v_settings->>'__invoiceFooter', '') ELSE invoice_footer END,
        rewards_policy = CASE WHEN v_settings ? '__rewardsPolicy' THEN v_settings->'__rewardsPolicy' ELSE rewards_policy END,
        setup_state = COALESCE(p_setup_state, setup_state),
        neg_variance_pin_threshold_centimes = GREATEST(0, COALESCE(p_neg_variance_pin_threshold_centimes, neg_variance_pin_threshold_centimes)),
        updated_by_staff_id = COALESCE(v_staff_id, updated_by_staff_id),
        device_id = COALESCE(NULLIF(p_device_id, ''), device_id),
        deleted_at = NULL,
        is_active = true,
        updated_at = v_now
    WHERE id = v_existing.id
    RETURNING id, version INTO v_id, v_next_version;
  ELSE
    INSERT INTO public.business_configs (
      account_id,
      business_id,
      branch_id,
      staff_id,
      updated_by_staff_id,
      device_id,
      category,
      currency,
      default_tva_rate,
      apply_timbre_fiscal,
      fiscal_ids,
      onboarding_context,
      category_settings,
      fiscal_calendar,
      numbering_series,
      default_template_ids,
      currency_locked,
      trade_preset_id,
      enabled_modules,
      disabled_modules,
      terminology_overrides,
      active_field_sets,
      default_document_template,
      invoice_footer,
      rewards_policy,
      setup_state,
      neg_variance_pin_threshold_centimes,
      is_active,
      version,
      created_at,
      updated_at
    ) VALUES (
      v_account_id,
      p_business_id,
      p_branch_id,
      v_staff_id,
      v_staff_id,
      NULLIF(p_device_id, ''),
      COALESCE(NULLIF(p_category, ''), v_biz.category),
      COALESCE(NULLIF(p_currency, ''), 'DZD'),
      COALESCE(p_default_tva_rate, 19),
      COALESCE(p_apply_timbre_fiscal, true),
      COALESCE(p_fiscal_ids, '{}'::jsonb),
      COALESCE(p_onboarding_context, '{}'::jsonb),
      v_settings,
      COALESCE(v_settings->'__fiscalCalendar', '{}'::jsonb),
      COALESCE(v_settings->'__numberingSeries', '[]'::jsonb),
      COALESCE(v_settings->'__defaultTemplateIds', '{}'::jsonb),
      COALESCE((v_settings->>'__currencyLocked')::boolean, false),
      NULLIF(v_settings->>'__tradePresetId', ''),
      CASE WHEN v_settings ? '__enabledModules' THEN v_settings->'__enabledModules' ELSE NULL END,
      CASE WHEN v_settings ? '__disabledModules' THEN v_settings->'__disabledModules' ELSE NULL END,
      CASE WHEN v_settings ? '__terminologyOverrides' THEN v_settings->'__terminologyOverrides' ELSE NULL END,
      CASE WHEN v_settings ? '__activeFieldSets' THEN v_settings->'__activeFieldSets' ELSE NULL END,
      CASE WHEN v_settings ? '__defaultDocumentTemplate' THEN v_settings->'__defaultDocumentTemplate' ELSE NULL END,
      NULLIF(v_settings->>'__invoiceFooter', ''),
      CASE WHEN v_settings ? '__rewardsPolicy' THEN v_settings->'__rewardsPolicy' ELSE NULL END,
      COALESCE(p_setup_state, '{"dismissed":false}'::jsonb),
      GREATEST(0, COALESCE(p_neg_variance_pin_threshold_centimes, 50000)),
      true,
      1,
      v_now,
      v_now
    )
    RETURNING id, version INTO v_id, v_next_version;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_id,
    'businessId', p_business_id,
    'version', v_next_version
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_business_config(
  uuid, uuid, text, text, numeric, boolean, jsonb, jsonb, jsonb, jsonb, integer, text, bigint
) TO authenticated;

-- ---------------------------------------------------------------------
-- 3. category_formules table + RLS + triggers
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.category_formules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  category text NOT NULL,
  formule_type text NOT NULL,
  code text,
  name text NOT NULL,
  description text,
  price_amount numeric NOT NULL DEFAULT 0,
  rate_percent numeric NOT NULL DEFAULT 0,
  duration_value integer NOT NULL DEFAULT 0,
  duration_unit text NOT NULL DEFAULT 'days',
  currency text NOT NULL DEFAULT 'DZD',
  tax_rate numeric NOT NULL DEFAULT 19,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.category_formules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS category_formules_tenant_isolated ON public.category_formules;
CREATE POLICY category_formules_tenant_isolated
  ON public.category_formules
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (branch_id IS NULL OR public.can_access_branch(branch_id) OR public.is_tenant_admin())
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND (branch_id IS NULL OR public.can_access_branch(branch_id) OR public.is_tenant_admin())
  );

DROP TRIGGER IF EXISTS trg_category_formules_trace ON public.category_formules;
CREATE TRIGGER trg_category_formules_trace
  BEFORE INSERT OR UPDATE ON public.category_formules
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_category_formules_audit ON public.category_formules;
CREATE TRIGGER trg_category_formules_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.category_formules
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_category_formules_version ON public.category_formules;
CREATE TRIGGER trg_category_formules_version
  BEFORE INSERT OR UPDATE ON public.category_formules
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();

CREATE INDEX IF NOT EXISTS idx_category_formules_biz_sort
  ON public.category_formules (account_id, business_id, sort_order ASC, updated_at DESC)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------
-- 4. category_promotions, promotion_redemptions + apply_promotion_atomic RPC
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.category_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  category text NOT NULL,
  code text,
  name text NOT NULL,
  description text,
  discount_type text NOT NULL DEFAULT 'percent',
  discount_value numeric NOT NULL DEFAULT 0,
  max_discount_cap_dzd numeric,
  min_order_amount_dzd numeric NOT NULL DEFAULT 0,
  applies_to text NOT NULL DEFAULT 'all',
  target_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  valid_from timestamptz,
  valid_to timestamptz,
  active_days_of_week integer[] NOT NULL DEFAULT ARRAY[]::integer[],
  happy_hour_start text,
  happy_hour_end text,
  usage_limit_total integer,
  usage_limit_per_customer integer,
  used_count integer NOT NULL DEFAULT 0,
  auto_apply boolean NOT NULL DEFAULT true,
  stackable boolean NOT NULL DEFAULT false,
  tax_discount_mode text NOT NULL DEFAULT 'pre_tax_discount',
  currency text NOT NULL DEFAULT 'DZD',
  is_active boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.category_promotions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS category_promotions_tenant_isolated ON public.category_promotions;
CREATE POLICY category_promotions_tenant_isolated
  ON public.category_promotions
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (branch_id IS NULL OR public.can_access_branch(branch_id) OR public.is_tenant_admin())
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND (branch_id IS NULL OR public.can_access_branch(branch_id) OR public.is_tenant_admin())
  );

DROP TRIGGER IF EXISTS trg_category_promotions_trace ON public.category_promotions;
CREATE TRIGGER trg_category_promotions_trace
  BEFORE INSERT OR UPDATE ON public.category_promotions
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_category_promotions_audit ON public.category_promotions;
CREATE TRIGGER trg_category_promotions_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.category_promotions
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_category_promotions_version ON public.category_promotions;
CREATE TRIGGER trg_category_promotions_version
  BEFORE INSERT OR UPDATE ON public.category_promotions
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();

CREATE INDEX IF NOT EXISTS idx_category_promotions_biz_updated
  ON public.category_promotions (account_id, business_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.promotion_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  promotion_id uuid NOT NULL REFERENCES public.category_promotions(id) ON DELETE CASCADE,
  promotion_code text,
  promotion_name text,
  party_id uuid,
  customer_name text,
  source_type text NOT NULL DEFAULT 'pos_sale',
  source_id text NOT NULL,
  order_subtotal_ht_dzd numeric NOT NULL DEFAULT 0,
  discount_applied_dzd numeric NOT NULL DEFAULT 0,
  tva_rate numeric NOT NULL DEFAULT 19,
  tva_saved_dzd numeric NOT NULL DEFAULT 0,
  net_payable_ttc_dzd numeric NOT NULL DEFAULT 0,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.promotion_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS promotion_redemptions_tenant_isolated ON public.promotion_redemptions;
CREATE POLICY promotion_redemptions_tenant_isolated
  ON public.promotion_redemptions
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (branch_id IS NULL OR public.can_access_branch(branch_id) OR public.is_tenant_admin())
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND (branch_id IS NULL OR public.can_access_branch(branch_id) OR public.is_tenant_admin())
  );

DROP TRIGGER IF EXISTS trg_promotion_redemptions_trace ON public.promotion_redemptions;
CREATE TRIGGER trg_promotion_redemptions_trace
  BEFORE INSERT OR UPDATE ON public.promotion_redemptions
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_promotion_redemptions_audit ON public.promotion_redemptions;
CREATE TRIGGER trg_promotion_redemptions_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.promotion_redemptions
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_promotion_redemptions_biz_redeemed
  ON public.promotion_redemptions (account_id, business_id, redeemed_at DESC)
  WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.apply_promotion_atomic(
  p_promotion_id uuid,
  p_business_id uuid,
  p_branch_id uuid DEFAULT NULL,
  p_party_id uuid DEFAULT NULL,
  p_customer_name text DEFAULT NULL,
  p_source_type text DEFAULT 'pos_sale',
  p_source_id text DEFAULT '',
  p_order_subtotal_ht_dzd numeric DEFAULT 0,
  p_tva_rate numeric DEFAULT 19,
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_promo record;
  v_customer_uses integer := 0;
  v_discount numeric := 0;
  v_net_ht numeric := 0;
  v_tva_saved numeric := 0;
  v_net_ttc numeric := 0;
  v_redemption_id uuid;
  v_now timestamptz := now();
BEGIN
  IF v_account_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  IF p_branch_id IS NOT NULL AND NOT public.can_access_branch(p_branch_id) AND NOT public.is_tenant_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_ACCESS_DENIED');
  END IF;

  SELECT *
    INTO v_promo
  FROM public.category_promotions
  WHERE id = p_promotion_id
    AND business_id = p_business_id
    AND account_id = v_account_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR NOT v_promo.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_NOT_ACTIVE');
  END IF;

  IF v_promo.valid_from IS NOT NULL AND v_now < v_promo.valid_from THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_NOT_STARTED');
  END IF;

  IF v_promo.valid_to IS NOT NULL AND v_now > v_promo.valid_to THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_EXPIRED');
  END IF;

  IF COALESCE(p_order_subtotal_ht_dzd, 0) < COALESCE(v_promo.min_order_amount_dzd, 0) THEN
    RETURN jsonb_build_object('success', false, 'error', 'MIN_ORDER_NOT_MET');
  END IF;

  IF v_promo.usage_limit_total IS NOT NULL AND v_promo.used_count >= v_promo.usage_limit_total THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_USAGE_LIMIT_REACHED');
  END IF;

  IF p_party_id IS NOT NULL AND v_promo.usage_limit_per_customer IS NOT NULL THEN
    SELECT COUNT(*)::integer
      INTO v_customer_uses
    FROM public.promotion_redemptions
    WHERE promotion_id = p_promotion_id
      AND party_id = p_party_id
      AND deleted_at IS NULL;

    IF v_customer_uses >= v_promo.usage_limit_per_customer THEN
      RETURN jsonb_build_object('success', false, 'error', 'CUSTOMER_USAGE_LIMIT_REACHED');
    END IF;
  END IF;

  IF v_promo.discount_type = 'percent' THEN
    v_discount := ROUND(GREATEST(0, COALESCE(p_order_subtotal_ht_dzd, 0)) * (GREATEST(0, v_promo.discount_value) / 100.0), 2);
  ELSE
    v_discount := GREATEST(0, v_promo.discount_value);
  END IF;

  IF v_promo.max_discount_cap_dzd IS NOT NULL THEN
    v_discount := LEAST(v_discount, GREATEST(0, v_promo.max_discount_cap_dzd));
  END IF;
  v_discount := LEAST(v_discount, GREATEST(0, COALESCE(p_order_subtotal_ht_dzd, 0)));

  v_net_ht := GREATEST(0, COALESCE(p_order_subtotal_ht_dzd, 0) - v_discount);
  v_tva_saved := ROUND(v_discount * (GREATEST(0, COALESCE(p_tva_rate, 19)) / 100.0), 2);
  v_net_ttc := ROUND(v_net_ht * (1 + GREATEST(0, COALESCE(p_tva_rate, 19)) / 100.0), 2);

  UPDATE public.category_promotions
  SET used_count = used_count + 1,
      updated_at = v_now
  WHERE id = v_promo.id;

  INSERT INTO public.promotion_redemptions (
    account_id,
    business_id,
    branch_id,
    staff_id,
    updated_by_staff_id,
    promotion_id,
    promotion_code,
    promotion_name,
    party_id,
    customer_name,
    source_type,
    source_id,
    order_subtotal_ht_dzd,
    discount_applied_dzd,
    tva_rate,
    tva_saved_dzd,
    net_payable_ttc_dzd,
    redeemed_at
  ) VALUES (
    v_account_id,
    p_business_id,
    p_branch_id,
    COALESCE(p_staff_id, public.get_auth_staff_id()),
    COALESCE(p_staff_id, public.get_auth_staff_id()),
    v_promo.id,
    v_promo.code,
    v_promo.name,
    p_party_id,
    p_customer_name,
    COALESCE(NULLIF(p_source_type, ''), 'pos_sale'),
    COALESCE(NULLIF(p_source_id, ''), gen_random_uuid()::text),
    COALESCE(p_order_subtotal_ht_dzd, 0),
    v_discount,
    COALESCE(p_tva_rate, 19),
    v_tva_saved,
    v_net_ttc,
    v_now
  )
  RETURNING id INTO v_redemption_id;

  RETURN jsonb_build_object(
    'success', true,
    'redemptionId', v_redemption_id,
    'discountAppliedDzd', v_discount,
    'tvaSavedDzd', v_tva_saved,
    'netPayableTtcDzd', v_net_ttc
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_promotion_atomic(
  uuid, uuid, uuid, uuid, text, text, text, numeric, numeric, uuid
) TO authenticated;

-- ---------------------------------------------------------------------
-- 5. platform_print_templates table + RLS + triggers
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_print_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  doc_type text NOT NULL DEFAULT 'invoice',
  template_name text,
  doc_type_key text,
  category_scope text NOT NULL DEFAULT 'all',
  paper_format text NOT NULL DEFAULT 'a4',
  is_platform_default boolean NOT NULL DEFAULT false,
  is_default boolean NOT NULL DEFAULT false,
  header_note text,
  footer_note text,
  accent_color text NOT NULL DEFAULT '#D4522F',
  show_qr boolean NOT NULL DEFAULT true,
  show_stamp boolean NOT NULL DEFAULT true,
  show_signature boolean NOT NULL DEFAULT true,
  rtl_mirror_layout boolean NOT NULL DEFAULT true,
  layout_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.platform_print_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS platform_print_templates_tenant_isolated ON public.platform_print_templates;
CREATE POLICY platform_print_templates_tenant_isolated
  ON public.platform_print_templates
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
  );

DROP TRIGGER IF EXISTS trg_platform_print_templates_trace ON public.platform_print_templates;
CREATE TRIGGER trg_platform_print_templates_trace
  BEFORE INSERT OR UPDATE ON public.platform_print_templates
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_platform_print_templates_audit ON public.platform_print_templates;
CREATE TRIGGER trg_platform_print_templates_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.platform_print_templates
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_platform_print_templates_version ON public.platform_print_templates;
CREATE TRIGGER trg_platform_print_templates_version
  BEFORE INSERT OR UPDATE ON public.platform_print_templates
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();

CREATE INDEX IF NOT EXISTS idx_platform_print_templates_biz
  ON public.platform_print_templates (account_id, business_id, doc_type_key)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------
-- 6. Sequential numbering & offline device blocks (walk-in tickets, Z-reports, etc.)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sequence_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  doc_type text NOT NULL,
  fiscal_year integer NOT NULL,
  prefix text NOT NULL,
  last_number bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sequence_counters_scope_key UNIQUE (business_id, branch_id, doc_type, fiscal_year)
);

ALTER TABLE public.sequence_counters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sequence_counters_tenant_read ON public.sequence_counters;
CREATE POLICY sequence_counters_tenant_read
  ON public.sequence_counters
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
  );

CREATE TABLE IF NOT EXISTS public.sequence_device_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  device_id text NOT NULL,
  doc_type text NOT NULL,
  fiscal_year integer NOT NULL,
  prefix text NOT NULL,
  range_start bigint NOT NULL,
  range_end bigint NOT NULL,
  allocated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sequence_device_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sequence_device_blocks_tenant_read ON public.sequence_device_blocks;
CREATE POLICY sequence_device_blocks_tenant_read
  ON public.sequence_device_blocks
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
  );

CREATE OR REPLACE FUNCTION public.fn_resolve_sequence_prefix(p_doc_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_doc_type
    WHEN 'z_report' THEN 'Z'
    WHEN 'walk_in_ticket' THEN 'WI'
    WHEN 'deposit_receipt' THEN 'DR'
    WHEN 'salon_ticket' THEN 'SAL'
    WHEN 'payroll_run' THEN 'PAY'
    WHEN 'ncr' THEN 'NCR'
    WHEN 'inspection' THEN 'INSP'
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
    ELSE 'DOC'
  END;
$$;

CREATE OR REPLACE FUNCTION public.allocate_sequence_number(
  p_business_id uuid,
  p_branch_id uuid,
  p_doc_type text,
  p_fiscal_year integer DEFAULT EXTRACT(YEAR FROM now())::integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_year integer := COALESCE(p_fiscal_year, EXTRACT(YEAR FROM now())::integer);
  v_prefix text := public.fn_resolve_sequence_prefix(p_doc_type);
  v_next bigint;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF NOT public.can_access_branch(p_branch_id) THEN
    RAISE EXCEPTION 'BRANCH_ACCESS_DENIED';
  END IF;

  INSERT INTO public.sequence_counters (
    account_id, business_id, branch_id, doc_type, fiscal_year, prefix, last_number, updated_at
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, p_doc_type, v_year, v_prefix, 1, now()
  )
  ON CONFLICT (business_id, branch_id, doc_type, fiscal_year)
  DO UPDATE SET
    last_number = public.sequence_counters.last_number + 1,
    updated_at = now()
  RETURNING last_number INTO v_next;

  RETURN jsonb_build_object(
    'doc_type', p_doc_type,
    'fiscal_year', v_year,
    'seq_number', v_next,
    'prefix', v_prefix,
    'formatted_number', format('%s-%s-%s', v_prefix, v_year, lpad(v_next::text, 5, '0'))
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.allocate_sequence_number(uuid, uuid, text, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.reserve_sequence_block(
  p_business_id uuid,
  p_branch_id uuid,
  p_device_id text,
  p_doc_type text,
  p_block_size integer DEFAULT 50,
  p_fiscal_year integer DEFAULT EXTRACT(YEAR FROM now())::integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_year integer := COALESCE(p_fiscal_year, EXTRACT(YEAR FROM now())::integer);
  v_prefix text := public.fn_resolve_sequence_prefix(p_doc_type);
  v_size integer := LEAST(500, GREATEST(1, COALESCE(p_block_size, 50)));
  v_end bigint;
  v_start bigint;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF p_doc_type NOT IN ('walk_in_ticket', 'deposit_receipt', 'salon_ticket') THEN
    RAISE EXCEPTION 'DEVICE_BLOCK_UNSUPPORTED_DOC_TYPE: %', p_doc_type;
  END IF;

  IF NOT public.can_access_branch(p_branch_id) THEN
    RAISE EXCEPTION 'BRANCH_ACCESS_DENIED';
  END IF;

  INSERT INTO public.sequence_counters (
    account_id, business_id, branch_id, doc_type, fiscal_year, prefix, last_number, updated_at
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, p_doc_type, v_year, v_prefix, v_size, now()
  )
  ON CONFLICT (business_id, branch_id, doc_type, fiscal_year)
  DO UPDATE SET
    last_number = public.sequence_counters.last_number + v_size,
    updated_at = now()
  RETURNING last_number INTO v_end;

  v_start := v_end - v_size + 1;

  INSERT INTO public.sequence_device_blocks (
    account_id, business_id, branch_id, device_id, doc_type, fiscal_year, prefix, range_start, range_end
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, COALESCE(NULLIF(p_device_id, ''), 'device-unknown'),
    p_doc_type, v_year, v_prefix, v_start, v_end
  );

  RETURN jsonb_build_object(
    'doc_type', p_doc_type,
    'fiscal_year', v_year,
    'prefix', v_prefix,
    'range_start', v_start,
    'range_end', v_end
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.reserve_sequence_block(uuid, uuid, text, text, integer, integer) TO authenticated;

COMMIT;

-- Reload PostgREST schema cache so new columns, tables, and RPCs are available immediately
NOTIFY pgrst, 'reload schema';
