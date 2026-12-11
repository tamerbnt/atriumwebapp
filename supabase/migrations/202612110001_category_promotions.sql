-- ============================================================================
-- Category Promotions & Atomic Redemption Ledger (7 Commercial Verticals)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.category_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (
    category IN (
      'pos_inventory',
      'membership_session',
      'appointment_service',
      'rental_booking',
      'education_cohort',
      'trading_commercial',
      'auto_garage'
    )
  ),
  code text,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  description text,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed_amount', 'bundle_pack')),
  discount_value numeric(14,2) NOT NULL CHECK (discount_value > 0),
  max_discount_cap_dzd numeric(14,2) CHECK (max_discount_cap_dzd IS NULL OR max_discount_cap_dzd >= 0),
  min_order_amount_dzd numeric(14,2) NOT NULL DEFAULT 0 CHECK (min_order_amount_dzd >= 0),
  applies_to text NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all', 'specific_formules', 'specific_items')),
  target_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  valid_from date,
  valid_to date,
  active_days_of_week jsonb NOT NULL DEFAULT '[]'::jsonb,
  happy_hour_start text,
  happy_hour_end text,
  usage_limit_total integer CHECK (usage_limit_total IS NULL OR usage_limit_total >= 1),
  usage_limit_per_customer integer CHECK (usage_limit_per_customer IS NULL OR usage_limit_per_customer >= 1),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  auto_apply boolean NOT NULL DEFAULT true,
  stackable boolean NOT NULL DEFAULT false,
  tax_discount_mode text NOT NULL DEFAULT 'pre_tax_discount' CHECK (tax_discount_mode = 'pre_tax_discount'),
  currency text NOT NULL DEFAULT 'DZD' CHECK (currency IN ('DZD', 'EUR', 'USD')),
  is_active boolean NOT NULL DEFAULT true,
  version bigint NOT NULL DEFAULT 1,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT chk_category_promotions_percent_bounds CHECK (
    discount_type <> 'percent' OR (discount_value > 0 AND discount_value <= 100)
  ),
  CONSTRAINT chk_category_promotions_date_window CHECK (
    valid_from IS NULL OR valid_to IS NULL OR valid_to >= valid_from
  ),
  CONSTRAINT chk_category_promotions_usage_quota CHECK (
    usage_limit_total IS NULL OR used_count <= usage_limit_total
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_category_promotions_biz_code_active
  ON public.category_promotions (business_id, upper(code))
  WHERE deleted_at IS NULL AND code IS NOT NULL AND trim(code) <> '';

CREATE INDEX IF NOT EXISTS idx_category_promotions_biz_cat_active
  ON public.category_promotions (business_id, category, is_active, valid_from, valid_to)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.promotion_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  promotion_id uuid NOT NULL REFERENCES public.category_promotions(id) ON DELETE RESTRICT,
  promotion_code text,
  promotion_name text,
  party_id uuid,
  customer_name text,
  source_type text NOT NULL CHECK (
    source_type IN (
      'pos_sale',
      'membership',
      'appointment',
      'rental_booking',
      'education_enrollment',
      'trading_doc',
      'garage_order'
    )
  ),
  source_id text NOT NULL,
  order_subtotal_ht_dzd numeric(14,2) NOT NULL DEFAULT 0 CHECK (order_subtotal_ht_dzd >= 0),
  discount_applied_dzd numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_applied_dzd >= 0),
  tva_rate numeric(5,2) NOT NULL DEFAULT 19.00 CHECK (tva_rate >= 0 AND tva_rate <= 100),
  tva_saved_dzd numeric(14,2) NOT NULL DEFAULT 0 CHECK (tva_saved_dzd >= 0),
  net_payable_ttc_dzd numeric(14,2) NOT NULL DEFAULT 0 CHECK (net_payable_ttc_dzd >= 0),
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  version bigint NOT NULL DEFAULT 1,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_promotion_redemptions_promo_party
  ON public.promotion_redemptions (promotion_id, party_id, redeemed_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_promotion_redemptions_biz_source
  ON public.promotion_redemptions (business_id, source_type, source_id)
  WHERE deleted_at IS NULL;

-- Triggers & Hardened RLS matching category_formules
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['category_promotions', 'promotion_redemptions']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_trace ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_trace BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();',
      tbl, tbl
    );

    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_optimistic_version ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_optimistic_version BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();',
      tbl, tbl
    );

    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_audit ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();',
      tbl, tbl
    );

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%I_tenant_read" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_tenant_read" ON public.%I FOR SELECT TO authenticated USING (account_id = (SELECT public.get_auth_account_id()) AND deleted_at IS NULL AND (branch_id IS NULL OR public.can_access_branch(branch_id)));',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_admin_insert" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_admin_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (account_id = (SELECT public.get_auth_account_id()));',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_admin_update" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_admin_update" ON public.%I FOR UPDATE TO authenticated USING (account_id = (SELECT public.get_auth_account_id()) AND deleted_at IS NULL) WITH CHECK (account_id = (SELECT public.get_auth_account_id()));',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_admin_delete" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_admin_delete" ON public.%I FOR DELETE TO authenticated USING (account_id = (SELECT public.get_auth_account_id()) AND (SELECT public.is_tenant_admin()));',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Atomic Quota-Safe Promotion Redemption RPC
CREATE OR REPLACE FUNCTION public.apply_promotion_atomic(
  p_promotion_id uuid,
  p_business_id uuid,
  p_branch_id uuid DEFAULT NULL,
  p_party_id uuid DEFAULT NULL,
  p_customer_name text DEFAULT NULL,
  p_source_type text DEFAULT 'pos_sale',
  p_source_id text DEFAULT '',
  p_order_subtotal_ht_dzd numeric DEFAULT 0,
  p_tva_rate numeric DEFAULT 19.00,
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_promo record;
  v_customer_uses integer := 0;
  v_discount_dzd numeric(14,2) := 0;
  v_net_ht numeric(14,2) := 0;
  v_tva_saved numeric(14,2) := 0;
  v_net_ttc numeric(14,2) := 0;
  v_redemption_id uuid;
BEGIN
  IF v_account_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHENTICATED');
  END IF;

  SELECT * INTO v_promo
  FROM public.category_promotions
  WHERE id = p_promotion_id
    AND account_id = v_account_id
    AND business_id = p_business_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_NOT_FOUND');
  END IF;

  IF NOT v_promo.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_INACTIVE');
  END IF;

  IF v_promo.branch_id IS NOT NULL AND p_branch_id IS NOT NULL AND v_promo.branch_id <> p_branch_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_MISMATCH');
  END IF;

  IF v_promo.valid_from IS NOT NULL AND CURRENT_DATE < v_promo.valid_from THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_NOT_STARTED');
  END IF;

  IF v_promo.valid_to IS NOT NULL AND CURRENT_DATE > v_promo.valid_to THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROMOTION_EXPIRED');
  END IF;

  IF p_order_subtotal_ht_dzd < COALESCE(v_promo.min_order_amount_dzd, 0) THEN
    RETURN jsonb_build_object('success', false, 'error', 'MIN_ORDER_NOT_MET');
  END IF;

  IF v_promo.usage_limit_total IS NOT NULL AND v_promo.used_count >= v_promo.usage_limit_total THEN
    RETURN jsonb_build_object('success', false, 'error', 'USAGE_LIMIT_REACHED');
  END IF;

  IF v_promo.usage_limit_per_customer IS NOT NULL AND p_party_id IS NOT NULL THEN
    SELECT COUNT(*) INTO v_customer_uses
    FROM public.promotion_redemptions
    WHERE promotion_id = p_promotion_id
      AND party_id = p_party_id
      AND deleted_at IS NULL;

    IF v_customer_uses >= v_promo.usage_limit_per_customer THEN
      RETURN jsonb_build_object('success', false, 'error', 'CUSTOMER_LIMIT_REACHED');
    END IF;
  END IF;

  IF v_promo.discount_type = 'percent' THEN
    v_discount_dzd := round(p_order_subtotal_ht_dzd * (v_promo.discount_value / 100.0), 2);
    IF v_promo.max_discount_cap_dzd IS NOT NULL AND v_promo.max_discount_cap_dzd > 0 THEN
      v_discount_dzd := LEAST(v_discount_dzd, v_promo.max_discount_cap_dzd);
    END IF;
  ELSE
    v_discount_dzd := LEAST(p_order_subtotal_ht_dzd, v_promo.discount_value);
  END IF;

  v_discount_dzd := GREATEST(0, LEAST(p_order_subtotal_ht_dzd, v_discount_dzd));
  v_net_ht := GREATEST(0, p_order_subtotal_ht_dzd - v_discount_dzd);
  v_tva_saved := round(v_discount_dzd * (GREATEST(0, p_tva_rate) / 100.0), 2);
  v_net_ttc := round(v_net_ht * (1 + GREATEST(0, p_tva_rate) / 100.0), 2);

  UPDATE public.category_promotions
  SET used_count = used_count + 1,
      updated_by_staff_id = p_staff_id,
      updated_at = now()
  WHERE id = p_promotion_id;

  INSERT INTO public.promotion_redemptions (
    account_id,
    business_id,
    branch_id,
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
    staff_id
  ) VALUES (
    v_account_id,
    p_business_id,
    p_branch_id,
    p_promotion_id,
    v_promo.code,
    v_promo.name,
    p_party_id,
    p_customer_name,
    p_source_type,
    p_source_id,
    p_order_subtotal_ht_dzd,
    v_discount_dzd,
    p_tva_rate,
    v_tva_saved,
    v_net_ttc,
    p_staff_id
  )
  RETURNING id INTO v_redemption_id;

  RETURN jsonb_build_object(
    'success', true,
    'redemption_id', v_redemption_id,
    'discount_applied_dzd', v_discount_dzd,
    'tva_saved_dzd', v_tva_saved,
    'net_payable_ttc_dzd', v_net_ttc
  );
END;
$$;
