-- ============================================================================
-- ATRIUM ERP & CRM — END-TO-END 16-CATEGORY REWARDS ENGINE & TRACK 0 FIXES
-- Covers:
--   1. Track 0 Foundation Repairs:
--      - business_configs full preset/module/rewards_policy persistence columns
--      - CRM / Wallet / Credentials / Relationships / Card RLS tightening
--      - Group B crm_party_id foreign keys on operational tables
--      - platform_approval_rules action_scope extension ('reward_manual_grant')
--      - crm_parties referrer_party_id & referral_code
--   2. Unified Rewards Engine Tables (append-only FIFO ledger + atomic wallets):
--      - reward_policies, reward_programs, reward_rules, reward_tiers,
--        reward_events, reward_wallets, reward_ledger_entries,
--        reward_vouchers, reward_redemptions, reward_referrals
--   3. Atomic SECURITY DEFINER RPCs:
--      - rpc_reward_reserve, rpc_reward_commit, rpc_reward_reverse,
--        rpc_reward_manual_grant, rpc_crm_merge_parties
--   4. Non-destructive opening-balance backfill from crm_wallets & salon_loyalty_ledger
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. TRACK 0 FOUNDATION REPAIRS
-- ----------------------------------------------------------------------------

-- 1a. Complete business_configs persistence columns (fixes tradePreset/modules drop)
ALTER TABLE public.business_configs
  ADD COLUMN IF NOT EXISTS trade_preset_id text,
  ADD COLUMN IF NOT EXISTS enabled_modules jsonb,
  ADD COLUMN IF NOT EXISTS disabled_modules jsonb,
  ADD COLUMN IF NOT EXISTS terminology_overrides jsonb,
  ADD COLUMN IF NOT EXISTS active_field_sets jsonb,
  ADD COLUMN IF NOT EXISTS default_document_template jsonb,
  ADD COLUMN IF NOT EXISTS invoice_footer text,
  ADD COLUMN IF NOT EXISTS rewards_policy jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 1b. Add referral attribution fields on canonical crm_parties master
ALTER TABLE public.crm_parties
  ADD COLUMN IF NOT EXISTS referrer_party_id uuid REFERENCES public.crm_parties(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referral_code text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_parties_referral_code
  ON public.crm_parties (business_id, referral_code)
  WHERE deleted_at IS NULL AND referral_code IS NOT NULL;

-- 1c. Add crm_party_id foreign keys on the 5 Group B operational table families
DO $$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY[
    'mfg_orders',
    'legal_matters',
    'legal_invoices',
    'logistics_parcels',
    'logistics_remittances',
    'logistics_merchant_fee_invoices',
    'btp_projects',
    'btp_decomptes',
    'btp_quick_quotes',
    'agri_sales',
    'agri_harvests'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    IF to_regclass(format('public.%I', v_tbl)) IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS crm_party_id uuid REFERENCES public.crm_parties(id) ON DELETE SET NULL',
        v_tbl
      );
      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS idx_%I_crm_party ON public.%I (business_id, crm_party_id) WHERE deleted_at IS NULL AND crm_party_id IS NOT NULL',
        v_tbl,
        v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- 1d. Extend platform_approval_rules action_scope to include 'reward_manual_grant'
DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.platform_approval_rules'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%action_scope%'
  LOOP
    EXECUTE format('ALTER TABLE public.platform_approval_rules DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.platform_approval_rules
    ADD CONSTRAINT platform_approval_rules_action_scope_check
    CHECK (action_scope IN ('discount', 'refund', 'expense', 'payroll_release', 'price_change', 'reward_manual_grant'));
END $$;

-- 1e. Tighten RLS on CRM, Wallet, Credentials, Relationships & Client Cards
-- Adds has_business_access(business_id) and branch isolation on top of account_id
DO $$
DECLARE
  v_tbl text;
  v_branch_tables text[] := ARRAY[
    'crm_parties',
    'crm_party_links',
    'crm_party_notes',
    'crm_follow_up_tasks',
    'crm_communication_logs',
    'crm_credentials',
    'crm_party_relationships',
    'crm_wallets',
    'card'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_branch_tables LOOP
    IF to_regclass(format('public.%I', v_tbl)) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_tbl || '_tenant_access', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_tbl || '_strict_isolation', v_tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated
         USING (
           account_id = (SELECT public.get_auth_account_id())
           AND (SELECT public.has_business_access(business_id))
           AND (branch_id IS NULL OR (SELECT public.has_branch_access(business_id, branch_id)))
         )
         WITH CHECK (
           account_id = (SELECT public.get_auth_account_id())
           AND (SELECT public.has_business_access(business_id))
           AND (branch_id IS NULL OR (SELECT public.has_branch_access(business_id, branch_id)))
         )',
        v_tbl || '_strict_isolation',
        v_tbl
      );
    END IF;
  END LOOP;
END $$;

DROP POLICY IF EXISTS "card_event_tenant_access" ON public.card_event;
DROP POLICY IF EXISTS "card_event_strict_isolation" ON public.card_event;
CREATE POLICY "card_event_strict_isolation"
  ON public.card_event
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.has_business_access(business_id))
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.has_business_access(business_id))
  );

-- ----------------------------------------------------------------------------
-- 2. UNIFIED REWARDS ENGINE TABLES
-- ----------------------------------------------------------------------------

-- 2a. reward_policies (Dynamic owner configuration replacing hardcoded assumptions)
CREATE TABLE IF NOT EXISTS public.reward_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  wallet_scope text NOT NULL DEFAULT 'business'
    CHECK (wallet_scope IN ('branch', 'business', 'account_group')),
  cross_branch_redeem boolean NOT NULL DEFAULT true,
  cross_branch_settlement text NOT NULL DEFAULT 'issuing_branch'
    CHECK (cross_branch_settlement IN ('issuing_branch', 'redeeming_branch', 'inter_branch_clearing')),
  qr_public_visibility text NOT NULL DEFAULT 'points_stamps_only'
    CHECK (qr_public_visibility IN ('hidden', 'points_stamps_only', 'phone_last4_unlock')),
  shared_phone_policy text NOT NULL DEFAULT 'per_person_wallet'
    CHECK (shared_phone_policy IN ('per_person_wallet', 'household_payer_link')),
  merge_balance_policy text NOT NULL DEFAULT 'auto_sum_with_threshold'
    CHECK (merge_balance_policy IN ('auto_sum_with_threshold', 'always_require_pin')),
  offline_redemption_mode text NOT NULL DEFAULT 'online_only'
    CHECK (offline_redemption_mode IN ('online_only', 'single_branch_capped_wallet')),
  offline_wallet_cap_centimes bigint NOT NULL DEFAULT 200000 CHECK (offline_wallet_cap_centimes >= 0),
  default_currency_mode text NOT NULL DEFAULT 'points'
    CHECK (default_currency_mode IN ('points', 'stamps', 'credit_centimes')),
  point_unit_value_centimes bigint NOT NULL DEFAULT 1000 CHECK (point_unit_value_centimes >= 0),
  manual_grant_pin_required boolean NOT NULL DEFAULT true,
  manual_grant_approval_threshold_centimes bigint NOT NULL DEFAULT 200000 CHECK (manual_grant_approval_threshold_centimes >= 0),
  staff_daily_grant_cap_centimes bigint NOT NULL DEFAULT 1000000 CHECK (staff_daily_grant_cap_centimes >= 0),
  expiry_notice_days integer NOT NULL DEFAULT 14 CHECK (expiry_notice_days >= 0 AND expiry_notice_days <= 365),
  block_silent_expiry boolean NOT NULL DEFAULT true,
  notification_channels jsonb NOT NULL DEFAULT '{"receipt":true,"qr":true,"whatsapp":false,"sms":false,"email":false}'::jsonb,
  tax_discount_mode text NOT NULL DEFAULT 'pre_tax_discount'
    CHECK (tax_discount_mode IN ('pre_tax_discount', 'post_tax_tender')),
  scf_liability_account text NOT NULL DEFAULT '419800',
  scf_expense_account text NOT NULL DEFAULT '709000',
  scf_breakage_account text NOT NULL DEFAULT '758000',
  exclude_chifa_third_party boolean NOT NULL DEFAULT true,
  exclude_carpa_escrow boolean NOT NULL DEFAULT true,
  exclude_rental_deposits boolean NOT NULL DEFAULT true,
  exclude_cod_principal boolean NOT NULL DEFAULT true,
  regulated_vertical_unlocked boolean NOT NULL DEFAULT false,
  regulated_unlock_attestation text,
  regulated_unlocked_by_staff_id uuid,
  regulated_unlocked_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_policies_business
  ON public.reward_policies (business_id)
  WHERE deleted_at IS NULL AND branch_id IS NULL;

-- 2b. reward_programs
CREATE TABLE IF NOT EXISTS public.reward_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  category_context text NOT NULL,
  name text NOT NULL,
  description text,
  audience_filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  scope text NOT NULL DEFAULT 'business'
    CHECK (scope IN ('branch', 'business', 'account_group')),
  cross_branch_redeem boolean NOT NULL DEFAULT true,
  budget_cap_centimes bigint CHECK (budget_cap_centimes IS NULL OR budget_cap_centimes >= 0),
  spent_centimes bigint NOT NULL DEFAULT 0 CHECK (spent_centimes >= 0),
  auto_pause_on_budget boolean NOT NULL DEFAULT true,
  kill_switch_active boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'archived')),
  active_from timestamptz,
  active_to timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_by_staff_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_reward_programs_biz_status
  ON public.reward_programs (business_id, status)
  WHERE deleted_at IS NULL;

-- 2c. reward_tiers
CREATE TABLE IF NOT EXISTS public.reward_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  program_id uuid REFERENCES public.reward_programs(id) ON DELETE CASCADE,
  name text NOT NULL,
  rank_order integer NOT NULL DEFAULT 1,
  min_lifetime_spend_centimes bigint NOT NULL DEFAULT 0 CHECK (min_lifetime_spend_centimes >= 0),
  min_visits integer NOT NULL DEFAULT 0 CHECK (min_visits >= 0),
  points_multiplier numeric(6,2) NOT NULL DEFAULT 1.00 CHECK (points_multiplier >= 0.10 AND points_multiplier <= 20.00),
  perks jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- 2d. reward_rules (Versioned typed AST rules)
CREATE TABLE IF NOT EXISTS public.reward_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  program_id uuid NOT NULL REFERENCES public.reward_programs(id) ON DELETE CASCADE,
  linked_formule_id text,
  recipe_key text,
  name text NOT NULL,
  trigger_type text NOT NULL,
  rule_version integer NOT NULL DEFAULT 1,
  rule_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
  limits_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
  stacking_mode text NOT NULL DEFAULT 'stack'
    CHECK (stacking_mode IN ('stack', 'highest_only', 'exclusive')),
  priority integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_reward_rules_program_active
  ON public.reward_rules (program_id, trigger_type, is_active)
  WHERE deleted_at IS NULL;

-- 2e. reward_events (Idempotent domain event stream)
CREATE TABLE IF NOT EXISTS public.reward_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  idempotency_key text NOT NULL,
  event_type text NOT NULL,
  source_vertical text NOT NULL,
  party_id uuid REFERENCES public.crm_parties(id) ON DELETE SET NULL,
  source_record_type text,
  source_record_id text,
  amount_centimes bigint NOT NULL DEFAULT 0,
  excluded_centimes bigint NOT NULL DEFAULT 0,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  staff_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'processed'
    CHECK (status IN ('queued', 'processed', 'reversed', 'ignored', 'failed')),
  matched_rule_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_events_idempotency
  ON public.reward_events (account_id, business_id, idempotency_key)
  WHERE deleted_at IS NULL;

-- 2f. reward_wallets (Separate Prepaid Avoir, Promotional Credit, Points, Stamps, Reserves)
CREATE TABLE IF NOT EXISTS public.reward_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  scope_key text NOT NULL DEFAULT 'business',
  prepaid_avoir_centimes bigint NOT NULL DEFAULT 0 CHECK (prepaid_avoir_centimes >= 0),
  reward_credit_centimes bigint NOT NULL DEFAULT 0 CHECK (reward_credit_centimes >= 0),
  points_balance integer NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  stamps_by_program jsonb NOT NULL DEFAULT '{}'::jsonb,
  reserved_avoir_centimes bigint NOT NULL DEFAULT 0 CHECK (reserved_avoir_centimes >= 0),
  reserved_credit_centimes bigint NOT NULL DEFAULT 0 CHECK (reserved_credit_centimes >= 0),
  reserved_points integer NOT NULL DEFAULT 0 CHECK (reserved_points >= 0),
  lifetime_earned_points integer NOT NULL DEFAULT 0 CHECK (lifetime_earned_points >= 0),
  lifetime_redeemed_centimes bigint NOT NULL DEFAULT 0 CHECK (lifetime_redeemed_centimes >= 0),
  current_tier_id uuid REFERENCES public.reward_tiers(id) ON DELETE SET NULL,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_wallets_scope_party
  ON public.reward_wallets (business_id, scope_key, party_id)
  WHERE deleted_at IS NULL;

-- 2g. reward_vouchers
CREATE TABLE IF NOT EXISTS public.reward_vouchers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  party_id uuid REFERENCES public.crm_parties(id) ON DELETE SET NULL,
  program_id uuid REFERENCES public.reward_programs(id) ON DELETE SET NULL,
  rule_id uuid REFERENCES public.reward_rules(id) ON DELETE SET NULL,
  code_display text NOT NULL,
  code_hash text NOT NULL,
  reward_kind text NOT NULL
    CHECK (reward_kind IN ('discount_percent', 'discount_fixed_centimes', 'free_item', 'free_class', 'credit_centimes', 'extra_days')),
  reward_value bigint NOT NULL DEFAULT 0 CHECK (reward_value >= 0),
  target_item_id text,
  max_uses integer NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'reserved', 'redeemed', 'expired', 'revoked')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  redeemed_at timestamptz,
  redeemed_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_vouchers_code_hash
  ON public.reward_vouchers (business_id, code_hash)
  WHERE deleted_at IS NULL;

-- 2h. reward_redemptions (Reserve -> Commit -> Reverse state machine)
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  issuing_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  redeeming_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  wallet_id uuid NOT NULL REFERENCES public.reward_wallets(id) ON DELETE CASCADE,
  party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  voucher_id uuid REFERENCES public.reward_vouchers(id) ON DELETE SET NULL,
  idempotency_key text NOT NULL,
  source_doc_type text NOT NULL,
  source_doc_id text NOT NULL,
  avoir_centimes integer NOT NULL DEFAULT 0 CHECK (avoir_centimes >= 0),
  credit_centimes bigint NOT NULL DEFAULT 0 CHECK (credit_centimes >= 0),
  points_spent integer NOT NULL DEFAULT 0 CHECK (points_spent >= 0),
  stamps_spent integer NOT NULL DEFAULT 0 CHECK (stamps_spent >= 0),
  discount_centimes bigint NOT NULL DEFAULT 0 CHECK (discount_centimes >= 0),
  status text NOT NULL DEFAULT 'reserved'
    CHECK (status IN ('reserved', 'committed', 'released', 'reversed')),
  reserved_until timestamptz,
  committed_at timestamptz,
  reversed_at timestamptz,
  reversal_reason text,
  staff_id uuid,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_redemptions_idempotency
  ON public.reward_redemptions (business_id, idempotency_key)
  WHERE deleted_at IS NULL;

-- 2i. reward_ledger_entries (Strictly append-only FIFO lot & liability ledger)
CREATE TABLE IF NOT EXISTS public.reward_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  issuing_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  redeeming_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  wallet_id uuid NOT NULL REFERENCES public.reward_wallets(id) ON DELETE CASCADE,
  party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  program_id uuid REFERENCES public.reward_programs(id) ON DELETE SET NULL,
  rule_id uuid REFERENCES public.reward_rules(id) ON DELETE SET NULL,
  rule_version integer,
  event_id uuid REFERENCES public.reward_events(id) ON DELETE SET NULL,
  redemption_id uuid REFERENCES public.reward_redemptions(id) ON DELETE SET NULL,
  approval_request_id uuid,
  entry_type text NOT NULL
    CHECK (entry_type IN (
      'earn', 'redeem', 'reserve', 'release', 'reverse', 'expire',
      'manual_grant', 'avoir_deposit', 'avoir_spend', 'merge_transfer', 'migration_opening'
    )),
  currency_kind text NOT NULL
    CHECK (currency_kind IN ('points', 'stamps', 'reward_credit', 'prepaid_avoir', 'days', 'gift')),
  units integer NOT NULL DEFAULT 0,
  remaining_units integer NOT NULL DEFAULT 0,
  centimes_delta bigint NOT NULL DEFAULT 0,
  unit_value_centimes bigint NOT NULL DEFAULT 0 CHECK (unit_value_centimes >= 0),
  balance_after_units bigint NOT NULL DEFAULT 0,
  balance_after_centimes bigint NOT NULL DEFAULT 0,
  idempotency_key text,
  expires_at timestamptz,
  notification_sent_at timestamptz,
  reason_code text,
  note text,
  staff_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_ledger_wallet_time
  ON public.reward_ledger_entries (wallet_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reward_ledger_expiry_fifo
  ON public.reward_ledger_entries (business_id, expires_at)
  WHERE remaining_units > 0 AND expires_at IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_ledger_idempotency
  ON public.reward_ledger_entries (business_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- Enforce true append-only immutability on reward_ledger_entries
REVOKE UPDATE, DELETE, TRUNCATE ON public.reward_ledger_entries FROM authenticated, anon;

-- 2j. reward_referrals
CREATE TABLE IF NOT EXISTS public.reward_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  program_id uuid REFERENCES public.reward_programs(id) ON DELETE SET NULL,
  referrer_party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  referee_party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  referral_code text,
  qualifying_event_id uuid REFERENCES public.reward_events(id) ON DELETE SET NULL,
  rewarded_ledger_entry_id uuid REFERENCES public.reward_ledger_entries(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'qualified', 'rewarded', 'reversed', 'rejected')),
  qualified_at timestamptz,
  reversed_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reward_referrals_referee
  ON public.reward_referrals (business_id, referee_party_id)
  WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 3. RLS POLICIES ON ALL REWARD ENGINE TABLES
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_tbl text;
  v_reward_tables text[] := ARRAY[
    'reward_policies',
    'reward_programs',
    'reward_tiers',
    'reward_rules',
    'reward_events',
    'reward_wallets',
    'reward_vouchers',
    'reward_redemptions',
    'reward_referrals'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_reward_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_tbl || '_strict_isolation', v_tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated
       USING (
         account_id = (SELECT public.get_auth_account_id())
         AND (SELECT public.has_business_access(business_id))
         AND (branch_id IS NULL OR (SELECT public.has_branch_access(business_id, branch_id)))
       )
       WITH CHECK (
         account_id = (SELECT public.get_auth_account_id())
         AND (SELECT public.has_business_access(business_id))
         AND (branch_id IS NULL OR (SELECT public.has_branch_access(business_id, branch_id)))
       )',
      v_tbl || '_strict_isolation',
      v_tbl
    );
  END LOOP;
END $$;

ALTER TABLE public.reward_ledger_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "reward_ledger_entries_strict_read" ON public.reward_ledger_entries;
CREATE POLICY "reward_ledger_entries_strict_read"
  ON public.reward_ledger_entries
  FOR SELECT
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.has_business_access(business_id))
    AND (branch_id IS NULL OR (SELECT public.has_branch_access(business_id, branch_id)))
  );

DROP POLICY IF EXISTS "reward_ledger_entries_strict_insert" ON public.reward_ledger_entries;
CREATE POLICY "reward_ledger_entries_strict_insert"
  ON public.reward_ledger_entries
  FOR INSERT
  TO authenticated
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND (SELECT public.has_business_access(business_id))
    AND (branch_id IS NULL OR (SELECT public.has_branch_access(business_id, branch_id)))
  );

-- ----------------------------------------------------------------------------
-- 4. ATOMIC SERVER RPCs (Row-locked wallets, Overdraft rejection, Audit trail)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_reward_reserve(
  p_business_id uuid,
  p_branch_id uuid,
  p_party_id uuid,
  p_source_doc_type text,
  p_source_doc_id text,
  p_points integer DEFAULT 0,
  p_credit_centimes bigint DEFAULT 0,
  p_avoir_centimes bigint DEFAULT 0,
  p_voucher_id uuid DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL,
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_idem text := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
  v_existing record;
  v_wallet record;
  v_avail_points integer;
  v_avail_credit bigint;
  v_avail_avoir bigint;
  v_redemption_id uuid;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT public.has_business_access(p_business_id) THEN
    RAISE EXCEPTION 'Business access denied';
  END IF;

  SELECT * INTO v_existing
  FROM public.reward_redemptions
  WHERE business_id = p_business_id
    AND idempotency_key = v_idem
    AND deleted_at IS NULL
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'redemption_id', v_existing.id, 'status', v_existing.status);
  END IF;

  INSERT INTO public.reward_wallets (account_id, business_id, branch_id, party_id, scope_key)
  VALUES (v_account_id, p_business_id, p_branch_id, p_party_id, 'business')
  ON CONFLICT (business_id, scope_key, party_id) WHERE deleted_at IS NULL DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.reward_wallets
  WHERE business_id = p_business_id
    AND party_id = p_party_id
    AND deleted_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE;

  v_avail_points := COALESCE(v_wallet.points_balance, 0) - COALESCE(v_wallet.reserved_points, 0);
  v_avail_credit := COALESCE(v_wallet.reward_credit_centimes, 0) - COALESCE(v_wallet.reserved_credit_centimes, 0);
  v_avail_avoir  := COALESCE(v_wallet.prepaid_avoir_centimes, 0) - COALESCE(v_wallet.reserved_avoir_centimes, 0);

  IF COALESCE(p_points, 0) > v_avail_points THEN
    RAISE EXCEPTION 'Insufficient available points (% available, % requested)', v_avail_points, p_points;
  END IF;
  IF COALESCE(p_credit_centimes, 0) > v_avail_credit THEN
    RAISE EXCEPTION 'Insufficient reward credit (% centimes available)', v_avail_credit;
  END IF;
  IF COALESCE(p_avoir_centimes, 0) > v_avail_avoir THEN
    RAISE EXCEPTION 'Insufficient prepaid Avoir (% centimes available)', v_avail_avoir;
  END IF;

  UPDATE public.reward_wallets
  SET reserved_points = reserved_points + GREATEST(0, COALESCE(p_points, 0)),
      reserved_credit_centimes = reserved_credit_centimes + GREATEST(0, COALESCE(p_credit_centimes, 0)),
      reserved_avoir_centimes = reserved_avoir_centimes + GREATEST(0, COALESCE(p_avoir_centimes, 0)),
      version = version + 1,
      updated_at = now()
  WHERE id = v_wallet.id;

  IF p_voucher_id IS NOT NULL THEN
    UPDATE public.reward_vouchers
    SET status = 'reserved', version = version + 1, updated_at = now()
    WHERE id = p_voucher_id AND business_id = p_business_id AND status = 'active' AND deleted_at IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Voucher unavailable or already reserved';
    END IF;
  END IF;

  INSERT INTO public.reward_redemptions (
    account_id, business_id, branch_id, issuing_branch_id, redeeming_branch_id,
    wallet_id, party_id, voucher_id, idempotency_key, source_doc_type, source_doc_id,
    avoir_centimes, credit_centimes, points_spent, status,
    reserved_until, staff_id
  )
  VALUES (
    v_account_id, p_business_id, p_branch_id, v_wallet.branch_id, p_branch_id,
    v_wallet.id, p_party_id, p_voucher_id, v_idem, p_source_doc_type, p_source_doc_id,
    GREATEST(0, COALESCE(p_avoir_centimes, 0))::integer,
    GREATEST(0, COALESCE(p_credit_centimes, 0)),
    GREATEST(0, COALESCE(p_points, 0)),
    'reserved',
    now() + interval '15 minutes',
    p_staff_id
  )
  RETURNING id INTO v_redemption_id;

  RETURN jsonb_build_object('ok', true, 'idempotent', false, 'redemption_id', v_redemption_id, 'status', 'reserved');
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_reward_commit(
  p_redemption_id uuid,
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_red record;
  v_wallet record;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_red
  FROM public.reward_redemptions
  WHERE id = p_redemption_id
    AND account_id = v_account_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Redemption record not found';
  END IF;
  IF v_red.status = 'committed' THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'redemption_id', v_red.id, 'status', 'committed');
  END IF;
  IF v_red.status <> 'reserved' THEN
    RAISE EXCEPTION 'Cannot commit redemption in status %', v_red.status;
  END IF;

  SELECT * INTO v_wallet
  FROM public.reward_wallets
  WHERE id = v_red.wallet_id
  FOR UPDATE;

  UPDATE public.reward_wallets
  SET points_balance = GREATEST(0, points_balance - v_red.points_spent),
      reserved_points = GREATEST(0, reserved_points - v_red.points_spent),
      reward_credit_centimes = GREATEST(0, reward_credit_centimes - v_red.credit_centimes),
      reserved_credit_centimes = GREATEST(0, reserved_credit_centimes - v_red.credit_centimes),
      prepaid_avoir_centimes = GREATEST(0, prepaid_avoir_centimes - v_red.avoir_centimes),
      reserved_avoir_centimes = GREATEST(0, reserved_avoir_centimes - v_red.avoir_centimes),
      lifetime_redeemed_centimes = lifetime_redeemed_centimes + v_red.credit_centimes + v_red.avoir_centimes,
      version = version + 1,
      updated_at = now()
  WHERE id = v_wallet.id;

  IF v_red.voucher_id IS NOT NULL THEN
    UPDATE public.reward_vouchers
    SET status = 'redeemed',
        used_count = used_count + 1,
        redeemed_at = now(),
        redeemed_branch_id = v_red.redeeming_branch_id,
        version = version + 1,
        updated_at = now()
    WHERE id = v_red.voucher_id;
  END IF;

  UPDATE public.reward_redemptions
  SET status = 'committed', committed_at = now(), staff_id = COALESCE(p_staff_id, staff_id), version = version + 1, updated_at = now()
  WHERE id = v_red.id;

  IF v_red.points_spent > 0 THEN
    INSERT INTO public.reward_ledger_entries (
      account_id, business_id, branch_id, issuing_branch_id, redeeming_branch_id,
      wallet_id, party_id, redemption_id, entry_type, currency_kind,
      units, remaining_units, centimes_delta, balance_after_units, note, staff_id
    ) VALUES (
      v_red.account_id, v_red.business_id, v_red.redeeming_branch_id, v_red.issuing_branch_id, v_red.redeeming_branch_id,
      v_wallet.id, v_red.party_id, v_red.id, 'redeem', 'points',
      -v_red.points_spent, 0, 0, GREATEST(0, v_wallet.points_balance - v_red.points_spent),
      format('Committed redemption %s:%s', v_red.source_doc_type, v_red.source_doc_id), p_staff_id
    );
  END IF;

  IF v_red.credit_centimes > 0 THEN
    INSERT INTO public.reward_ledger_entries (
      account_id, business_id, branch_id, issuing_branch_id, redeeming_branch_id,
      wallet_id, party_id, redemption_id, entry_type, currency_kind,
      units, remaining_units, centimes_delta, balance_after_centimes, note, staff_id
    ) VALUES (
      v_red.account_id, v_red.business_id, v_red.redeeming_branch_id, v_red.issuing_branch_id, v_red.redeeming_branch_id,
      v_wallet.id, v_red.party_id, v_red.id, 'redeem', 'reward_credit',
      0, 0, -v_red.credit_centimes, GREATEST(0, v_wallet.reward_credit_centimes - v_red.credit_centimes),
      format('Committed reward credit %s:%s', v_red.source_doc_type, v_red.source_doc_id), p_staff_id
    );
  END IF;

  IF v_red.avoir_centimes > 0 THEN
    INSERT INTO public.reward_ledger_entries (
      account_id, business_id, branch_id, issuing_branch_id, redeeming_branch_id,
      wallet_id, party_id, redemption_id, entry_type, currency_kind,
      units, remaining_units, centimes_delta, balance_after_centimes, note, staff_id
    ) VALUES (
      v_red.account_id, v_red.business_id, v_red.redeeming_branch_id, v_red.issuing_branch_id, v_red.redeeming_branch_id,
      v_wallet.id, v_red.party_id, v_red.id, 'avoir_spend', 'prepaid_avoir',
      0, 0, -v_red.avoir_centimes, GREATEST(0, v_wallet.prepaid_avoir_centimes - v_red.avoir_centimes),
      format('Committed prepaid Avoir %s:%s', v_red.source_doc_type, v_red.source_doc_id), p_staff_id
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'idempotent', false, 'redemption_id', v_red.id, 'status', 'committed');
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_reward_reverse(
  p_redemption_id uuid,
  p_reason text DEFAULT 'Refund or cancellation',
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_red record;
  v_wallet record;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_red
  FROM public.reward_redemptions
  WHERE id = p_redemption_id
    AND account_id = v_account_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Redemption record not found';
  END IF;
  IF v_red.status IN ('released', 'reversed') THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'redemption_id', v_red.id, 'status', v_red.status);
  END IF;

  SELECT * INTO v_wallet
  FROM public.reward_wallets
  WHERE id = v_red.wallet_id
  FOR UPDATE;

  IF v_red.status = 'reserved' THEN
    UPDATE public.reward_wallets
    SET reserved_points = GREATEST(0, reserved_points - v_red.points_spent),
        reserved_credit_centimes = GREATEST(0, reserved_credit_centimes - v_red.credit_centimes),
        reserved_avoir_centimes = GREATEST(0, reserved_avoir_centimes - v_red.avoir_centimes),
        version = version + 1,
        updated_at = now()
    WHERE id = v_wallet.id;

    UPDATE public.reward_redemptions
    SET status = 'released', reversal_reason = p_reason, version = version + 1, updated_at = now()
    WHERE id = v_red.id;
  ELSE
    UPDATE public.reward_wallets
    SET points_balance = points_balance + v_red.points_spent,
        reward_credit_centimes = reward_credit_centimes + v_red.credit_centimes,
        prepaid_avoir_centimes = prepaid_avoir_centimes + v_red.avoir_centimes,
        version = version + 1,
        updated_at = now()
    WHERE id = v_wallet.id;

    UPDATE public.reward_redemptions
    SET status = 'reversed', reversed_at = now(), reversal_reason = p_reason, version = version + 1, updated_at = now()
    WHERE id = v_red.id;

    INSERT INTO public.reward_ledger_entries (
      account_id, business_id, branch_id, wallet_id, party_id, redemption_id,
      entry_type, currency_kind, units, remaining_units, centimes_delta,
      balance_after_units, balance_after_centimes, note, staff_id
    ) VALUES (
      v_red.account_id, v_red.business_id, v_red.redeeming_branch_id, v_wallet.id, v_red.party_id, v_red.id,
      'reverse',
      CASE WHEN v_red.points_spent > 0 THEN 'points' WHEN v_red.credit_centimes > 0 THEN 'reward_credit' ELSE 'prepaid_avoir' END,
      v_red.points_spent, v_red.points_spent, v_red.credit_centimes + v_red.avoir_centimes,
      v_wallet.points_balance + v_red.points_spent,
      v_wallet.reward_credit_centimes + v_red.credit_centimes,
      p_reason, p_staff_id
    );
  END IF;

  IF v_red.voucher_id IS NOT NULL THEN
    UPDATE public.reward_vouchers
    SET status = 'active', version = version + 1, updated_at = now()
    WHERE id = v_red.voucher_id AND status IN ('reserved', 'redeemed');
  END IF;

  RETURN jsonb_build_object('ok', true, 'idempotent', false, 'redemption_id', v_red.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_reward_manual_grant(
  p_business_id uuid,
  p_branch_id uuid,
  p_party_id uuid,
  p_currency_kind text,
  p_units integer DEFAULT 0,
  p_centimes bigint DEFAULT 0,
  p_unit_value_centimes bigint DEFAULT 1000,
  p_reason_code text DEFAULT 'manual_goodwill',
  p_note text DEFAULT NULL,
  p_approval_request_id uuid DEFAULT NULL,
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_wallet record;
  v_entry_id uuid;
  v_next_pts integer;
  v_next_credit bigint;
  v_next_avoir bigint;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT public.has_business_access(p_business_id) THEN
    RAISE EXCEPTION 'Business access denied';
  END IF;
  IF COALESCE(p_units, 0) < 0 OR COALESCE(p_centimes, 0) < 0 THEN
    RAISE EXCEPTION 'Manual grant amounts must be non-negative';
  END IF;

  INSERT INTO public.reward_wallets (account_id, business_id, branch_id, party_id, scope_key)
  VALUES (v_account_id, p_business_id, p_branch_id, p_party_id, 'business')
  ON CONFLICT (business_id, scope_key, party_id) WHERE deleted_at IS NULL DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.reward_wallets
  WHERE business_id = p_business_id AND party_id = p_party_id AND deleted_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE;

  v_next_pts := v_wallet.points_balance + CASE WHEN p_currency_kind = 'points' THEN p_units ELSE 0 END;
  v_next_credit := v_wallet.reward_credit_centimes + CASE WHEN p_currency_kind = 'reward_credit' THEN p_centimes ELSE 0 END;
  v_next_avoir := v_wallet.prepaid_avoir_centimes + CASE WHEN p_currency_kind = 'prepaid_avoir' THEN p_centimes ELSE 0 END;

  UPDATE public.reward_wallets
  SET points_balance = v_next_pts,
      reward_credit_centimes = v_next_credit,
      prepaid_avoir_centimes = v_next_avoir,
      lifetime_earned_points = lifetime_earned_points + CASE WHEN p_currency_kind = 'points' THEN p_units ELSE 0 END,
      version = version + 1,
      updated_at = now()
  WHERE id = v_wallet.id;

  INSERT INTO public.reward_ledger_entries (
    account_id, business_id, branch_id, issuing_branch_id, wallet_id, party_id,
    approval_request_id, entry_type, currency_kind, units, remaining_units,
    centimes_delta, unit_value_centimes, balance_after_units, balance_after_centimes,
    reason_code, note, staff_id
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, p_branch_id, v_wallet.id, p_party_id,
    p_approval_request_id,
    CASE WHEN p_currency_kind = 'prepaid_avoir' THEN 'avoir_deposit' ELSE 'manual_grant' END,
    p_currency_kind, p_units, p_units, p_centimes, p_unit_value_centimes,
    v_next_pts, CASE WHEN p_currency_kind = 'prepaid_avoir' THEN v_next_avoir ELSE v_next_credit END,
    p_reason_code, p_note, p_staff_id
  )
  RETURNING id INTO v_entry_id;

  -- Sync summary fields back onto crm_parties cache
  UPDATE public.crm_parties
  SET wallet_balance_centimes = v_next_avoir + v_next_credit,
      loyalty_points = v_next_pts,
      version = version + 1,
      updated_at = now()
  WHERE id = p_party_id;

  RETURN jsonb_build_object('ok', true, 'entry_id', v_entry_id, 'points_balance', v_next_pts, 'reward_credit_centimes', v_next_credit, 'prepaid_avoir_centimes', v_next_avoir);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_crm_merge_parties(
  p_source_party_id uuid,
  p_target_party_id uuid,
  p_reason text DEFAULT 'Duplicate merge',
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_source record;
  v_target record;
  v_src_wallet record;
  v_tgt_wallet record;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_source FROM public.crm_parties WHERE id = p_source_party_id AND account_id = v_account_id AND deleted_at IS NULL FOR UPDATE;
  SELECT * INTO v_target FROM public.crm_parties WHERE id = p_target_party_id AND account_id = v_account_id AND deleted_at IS NULL FOR UPDATE;

  IF NOT FOUND OR v_source.business_id <> v_target.business_id THEN
    RAISE EXCEPTION 'Source and target parties must exist in the same business';
  END IF;

  SELECT * INTO v_src_wallet FROM public.reward_wallets WHERE party_id = p_source_party_id AND deleted_at IS NULL LIMIT 1 FOR UPDATE;
  IF FOUND THEN
    INSERT INTO public.reward_wallets (account_id, business_id, branch_id, party_id, scope_key)
    VALUES (v_account_id, v_target.business_id, v_target.branch_id, p_target_party_id, v_src_wallet.scope_key)
    ON CONFLICT (business_id, scope_key, party_id) WHERE deleted_at IS NULL DO NOTHING;

    SELECT * INTO v_tgt_wallet FROM public.reward_wallets WHERE party_id = p_target_party_id AND scope_key = v_src_wallet.scope_key AND deleted_at IS NULL LIMIT 1 FOR UPDATE;

    UPDATE public.reward_wallets
    SET prepaid_avoir_centimes = prepaid_avoir_centimes + v_src_wallet.prepaid_avoir_centimes,
        reward_credit_centimes = reward_credit_centimes + v_src_wallet.reward_credit_centimes,
        points_balance = points_balance + v_src_wallet.points_balance,
        lifetime_earned_points = lifetime_earned_points + v_src_wallet.lifetime_earned_points,
        version = version + 1,
        updated_at = now()
    WHERE id = v_tgt_wallet.id;

    INSERT INTO public.reward_ledger_entries (
      account_id, business_id, branch_id, wallet_id, party_id,
      entry_type, currency_kind, units, remaining_units, centimes_delta,
      balance_after_units, balance_after_centimes, note, staff_id
    ) VALUES (
      v_account_id, v_target.business_id, v_target.branch_id, v_tgt_wallet.id, p_target_party_id,
      'merge_transfer', 'points', v_src_wallet.points_balance, v_src_wallet.points_balance,
      v_src_wallet.prepaid_avoir_centimes + v_src_wallet.reward_credit_centimes,
      v_tgt_wallet.points_balance + v_src_wallet.points_balance,
      v_tgt_wallet.prepaid_avoir_centimes + v_tgt_wallet.reward_credit_centimes + v_src_wallet.prepaid_avoir_centimes + v_src_wallet.reward_credit_centimes,
      format('Merged from party %s: %s', p_source_party_id, p_reason), p_staff_id
    );

    UPDATE public.reward_wallets
    SET prepaid_avoir_centimes = 0, reward_credit_centimes = 0, points_balance = 0, deleted_at = now(), version = version + 1, updated_at = now()
    WHERE id = v_src_wallet.id;
  END IF;

  UPDATE public.reward_vouchers SET party_id = p_target_party_id, version = version + 1, updated_at = now() WHERE party_id = p_source_party_id AND deleted_at IS NULL;
  UPDATE public.crm_credentials SET party_id = p_target_party_id, version = version + 1, updated_at = now() WHERE party_id = p_source_party_id AND deleted_at IS NULL;
  UPDATE public.crm_party_links SET party_id = p_target_party_id, updated_at = now() WHERE party_id = p_source_party_id AND deleted_at IS NULL;

  UPDATE public.crm_parties
  SET wallet_balance_centimes = COALESCE(wallet_balance_centimes, 0) + COALESCE(v_source.wallet_balance_centimes, 0),
      loyalty_points = COALESCE(loyalty_points, 0) + COALESCE(v_source.loyalty_points, 0),
      version = version + 1,
      updated_at = now()
  WHERE id = p_target_party_id;

  UPDATE public.crm_parties
  SET deleted_at = now(), merged_into_party_id = p_target_party_id, merged_at = now(), merged_by_staff_id = p_staff_id,
      wallet_balance_centimes = 0, loyalty_points = 0, version = version + 1, updated_at = now()
  WHERE id = p_source_party_id;

  RETURN jsonb_build_object('ok', true, 'target_party_id', p_target_party_id, 'source_party_id', p_source_party_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_reward_process_event(
  p_business_id uuid,
  p_branch_id uuid,
  p_party_id uuid,
  p_event_type text,
  p_source_vertical text,
  p_amount_centimes bigint,
  p_excluded_centimes bigint DEFAULT 0,
  p_source_record_type text DEFAULT NULL,
  p_source_record_id text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL,
  p_staff_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_idem text := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
  v_existing record;
  v_policy record;
  v_biz record;
  v_wallet record;
  v_net_centimes bigint := GREATEST(0, COALESCE(p_amount_centimes, 0) - COALESCE(p_excluded_centimes, 0));
  v_rule record;
  v_unit_val bigint := 1000;
  v_pts integer := 0;
  v_credit bigint := 0;
  v_stamps integer := 0;
  v_total_pts integer := 0;
  v_total_credit bigint := 0;
  v_matched_ids jsonb := '[]'::jsonb;
  v_event_id uuid;
  v_rule_kind text;
  v_rule_val numeric;
  v_step_dzd numeric;
  v_min_spend numeric;
  v_exp_days integer;
  v_exp_at timestamptz;
  v_ref record;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT public.has_business_access(p_business_id) THEN
    RAISE EXCEPTION 'Business access denied';
  END IF;

  SELECT * INTO v_existing
  FROM public.reward_events
  WHERE account_id = v_account_id
    AND business_id = p_business_id
    AND idempotency_key = v_idem
    AND deleted_at IS NULL
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'event_id', v_existing.id, 'matched_rule_ids', v_existing.matched_rule_ids);
  END IF;

  SELECT category INTO v_biz FROM public.businesses WHERE id = p_business_id LIMIT 1;
  SELECT * INTO v_policy FROM public.reward_policies WHERE business_id = p_business_id AND deleted_at IS NULL ORDER BY branch_id NULLS LAST LIMIT 1;

  IF v_policy IS NOT NULL THEN
    v_unit_val := GREATEST(1, COALESCE(v_policy.point_unit_value_centimes, 1000));
    IF NOT COALESCE(v_policy.is_enabled, true) THEN
      INSERT INTO public.reward_events (
        account_id, business_id, branch_id, idempotency_key, event_type, source_vertical,
        party_id, source_record_type, source_record_id, amount_centimes, excluded_centimes,
        staff_id, status
      ) VALUES (
        v_account_id, p_business_id, p_branch_id, v_idem, p_event_type, p_source_vertical,
        p_party_id, p_source_record_type, p_source_record_id, COALESCE(p_amount_centimes, 0), COALESCE(p_excluded_centimes, 0),
        p_staff_id, 'ignored'
      ) RETURNING id INTO v_event_id;
      RETURN jsonb_build_object('ok', true, 'ignored', true, 'reason', 'policy_disabled', 'event_id', v_event_id);
    END IF;
    IF v_biz.category IN ('medical_clinic', 'legal_accounting') AND NOT COALESCE(v_policy.regulated_vertical_unlocked, false) THEN
      INSERT INTO public.reward_events (
        account_id, business_id, branch_id, idempotency_key, event_type, source_vertical,
        party_id, source_record_type, source_record_id, amount_centimes, excluded_centimes,
        staff_id, status
      ) VALUES (
        v_account_id, p_business_id, p_branch_id, v_idem, p_event_type, p_source_vertical,
        p_party_id, p_source_record_type, p_source_record_id, COALESCE(p_amount_centimes, 0), COALESCE(p_excluded_centimes, 0),
        p_staff_id, 'ignored'
      ) RETURNING id INTO v_event_id;
      RETURN jsonb_build_object('ok', true, 'ignored', true, 'reason', 'regulated_locked', 'event_id', v_event_id);
    END IF;
  END IF;

  INSERT INTO public.reward_wallets (account_id, business_id, branch_id, party_id, scope_key)
  VALUES (v_account_id, p_business_id, p_branch_id, p_party_id, COALESCE(v_policy.wallet_scope, 'business'))
  ON CONFLICT (business_id, scope_key, party_id) WHERE deleted_at IS NULL DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.reward_wallets
  WHERE business_id = p_business_id AND party_id = p_party_id AND deleted_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE;

  INSERT INTO public.reward_events (
    account_id, business_id, branch_id, idempotency_key, event_type, source_vertical,
    party_id, source_record_type, source_record_id, amount_centimes, excluded_centimes,
    staff_id, status
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, v_idem, p_event_type, p_source_vertical,
    p_party_id, p_source_record_type, p_source_record_id, COALESCE(p_amount_centimes, 0), COALESCE(p_excluded_centimes, 0),
    p_staff_id, 'processed'
  ) RETURNING id INTO v_event_id;

  FOR v_rule IN
    SELECT r.*, p.budget_cap_centimes, p.spent_centimes, p.auto_pause_on_budget
    FROM public.reward_rules r
    JOIN public.reward_programs p ON p.id = r.program_id
    WHERE r.business_id = p_business_id
      AND r.deleted_at IS NULL
      AND p.deleted_at IS NULL
      AND r.is_active = true
      AND p.status = 'active'
      AND p.kill_switch_active = false
      AND r.trigger_type = p_event_type
    ORDER BY r.priority ASC, r.created_at ASC
  LOOP
    IF v_rule.budget_cap_centimes IS NOT NULL AND v_rule.auto_pause_on_budget AND v_rule.spent_centimes >= v_rule.budget_cap_centimes THEN
      CONTINUE;
    END IF;

    v_min_spend := COALESCE((v_rule.rule_spec->'conditions'->>'minAmountCentimes')::numeric, 0);
    IF v_net_centimes < v_min_spend THEN
      CONTINUE;
    END IF;

    v_rule_kind := COALESCE(v_rule.rule_spec->'grant'->>'kind', 'points');
    v_rule_val := COALESCE((v_rule.rule_spec->'grant'->>'value')::numeric, 0);
    v_step_dzd := COALESCE((v_rule.rule_spec->'grant'->>'unitValueCentimes')::numeric, v_unit_val);
    v_pts := 0;
    v_credit := 0;
    v_stamps := 0;

    IF v_rule_kind = 'points' THEN
      IF (v_rule.rule_spec->'grant'->>'mode') = 'fixed' THEN
        v_pts := FLOOR(v_rule_val)::integer;
      ELSIF (v_rule.rule_spec->'grant'->>'mode') = 'percent_of_spend' THEN
        v_pts := FLOOR((v_net_centimes * (v_rule_val / 100.0)) / GREATEST(1, v_step_dzd))::integer;
      ELSE
        -- per_1000_dzd (100000 centimes)
        v_pts := FLOOR((v_net_centimes / 100000.0) * v_rule_val)::integer;
      END IF;
    ELSIF v_rule_kind = 'stamps' THEN
      IF (v_rule.rule_spec->'grant'->>'mode') = 'per_1000_dzd' THEN
        v_stamps := GREATEST(0, FLOOR((v_net_centimes / 100000.0) * v_rule_val)::integer);
      ELSE
        v_stamps := GREATEST(1, FLOOR(v_rule_val)::integer);
      END IF;
    ELSIF v_rule_kind = 'credit_centimes' THEN
      IF (v_rule.rule_spec->'grant'->>'mode') = 'percent_of_spend' THEN
        v_credit := FLOOR(v_net_centimes * (v_rule_val / 100.0))::bigint;
      ELSIF (v_rule.rule_spec->'grant'->>'mode') = 'per_1000_dzd' THEN
        v_credit := FLOOR((v_net_centimes / 100000.0) * v_rule_val)::bigint;
      ELSE
        v_credit := FLOOR(v_rule_val)::bigint;
      END IF;
    END IF;

    IF v_pts = 0 AND v_credit = 0 AND v_stamps = 0 THEN
      CONTINUE;
    END IF;

    v_exp_days := NULLIF(COALESCE((v_rule.limits_spec->>'expiryDays')::integer, (v_rule.rule_spec->'limits'->>'expiryDays')::integer), 0);
    v_exp_at := CASE WHEN v_exp_days IS NOT NULL AND v_exp_days > 0 THEN now() + make_interval(days => v_exp_days) ELSE NULL END;

    v_total_pts := v_total_pts + v_pts;
    v_total_credit := v_total_credit + v_credit;
    v_matched_ids := v_matched_ids || to_jsonb(v_rule.id::text);

    IF v_pts > 0 THEN
      INSERT INTO public.reward_ledger_entries (
        account_id, business_id, branch_id, issuing_branch_id, wallet_id, party_id,
        program_id, rule_id, rule_version, event_id, entry_type, currency_kind,
        units, remaining_units, centimes_delta, unit_value_centimes,
        balance_after_units, balance_after_centimes, idempotency_key, expires_at, note, staff_id
      ) VALUES (
        v_account_id, p_business_id, p_branch_id, p_branch_id, v_wallet.id, p_party_id,
        v_rule.program_id, v_rule.id, v_rule.rule_version, v_event_id, 'earn', 'points',
        v_pts, v_pts, 0, v_unit_val,
        v_wallet.points_balance + v_total_pts, v_wallet.reward_credit_centimes + v_total_credit,
        v_idem || ':pts:' || v_rule.id::text, v_exp_at, v_rule.name, p_staff_id
      );
    END IF;

    IF v_credit > 0 THEN
      INSERT INTO public.reward_ledger_entries (
        account_id, business_id, branch_id, issuing_branch_id, wallet_id, party_id,
        program_id, rule_id, rule_version, event_id, entry_type, currency_kind,
        units, remaining_units, centimes_delta, unit_value_centimes,
        balance_after_units, balance_after_centimes, idempotency_key, expires_at, note, staff_id
      ) VALUES (
        v_account_id, p_business_id, p_branch_id, p_branch_id, v_wallet.id, p_party_id,
        v_rule.program_id, v_rule.id, v_rule.rule_version, v_event_id, 'earn', 'reward_credit',
        v_credit::integer, v_credit::integer, v_credit, 1,
        v_wallet.points_balance + v_total_pts, v_wallet.reward_credit_centimes + v_total_credit,
        v_idem || ':crd:' || v_rule.id::text, v_exp_at, v_rule.name, p_staff_id
      );
    END IF;

    IF v_stamps > 0 THEN
      INSERT INTO public.reward_ledger_entries (
        account_id, business_id, branch_id, issuing_branch_id, wallet_id, party_id,
        program_id, rule_id, rule_version, event_id, entry_type, currency_kind,
        units, remaining_units, centimes_delta, unit_value_centimes,
        balance_after_units, balance_after_centimes, idempotency_key, expires_at, note, staff_id
      ) VALUES (
        v_account_id, p_business_id, p_branch_id, p_branch_id, v_wallet.id, p_party_id,
        v_rule.program_id, v_rule.id, v_rule.rule_version, v_event_id, 'earn', 'stamps',
        v_stamps, v_stamps, 0, 0,
        v_wallet.points_balance + v_total_pts, v_wallet.reward_credit_centimes + v_total_credit,
        v_idem || ':stp:' || v_rule.id::text, v_exp_at, v_rule.name, p_staff_id
      );
      UPDATE public.reward_wallets
      SET stamps_by_program = jsonb_set(
            COALESCE(stamps_by_program, '{}'::jsonb),
            ARRAY[v_rule.program_id::text],
            to_jsonb(COALESCE((stamps_by_program->>v_rule.program_id::text)::integer, 0) + v_stamps),
            true
          )
      WHERE id = v_wallet.id;
    END IF;

    UPDATE public.reward_programs
    SET spent_centimes = spent_centimes + v_credit + (v_pts * v_unit_val),
        updated_at = now()
    WHERE id = v_rule.program_id;
  END LOOP;

  UPDATE public.reward_wallets
  SET points_balance = points_balance + v_total_pts,
      lifetime_earned_points = lifetime_earned_points + v_total_pts,
      reward_credit_centimes = reward_credit_centimes + v_total_credit,
      version = version + 1,
      updated_at = now()
  WHERE id = v_wallet.id;

  UPDATE public.reward_events
  SET matched_rule_ids = v_matched_ids, updated_at = now()
  WHERE id = v_event_id;

  UPDATE public.crm_parties
  SET loyalty_points = COALESCE(loyalty_points, 0) + v_total_pts,
      wallet_balance_centimes = COALESCE(wallet_balance_centimes, 0) + v_total_credit,
      version = version + 1,
      updated_at = now()
  WHERE id = p_party_id;

  -- Qualify pending referral upon first settled payment event
  IF v_net_centimes > 0 THEN
    SELECT * INTO v_ref
    FROM public.reward_referrals
    WHERE business_id = p_business_id
      AND referee_party_id = p_party_id
      AND status = 'pending'
      AND deleted_at IS NULL
    LIMIT 1
    FOR UPDATE;
    IF FOUND THEN
      UPDATE public.reward_referrals
      SET status = 'qualified', qualifying_event_id = v_event_id, qualified_at = now(), version = version + 1, updated_at = now()
      WHERE id = v_ref.id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'event_id', v_event_id,
    'points_awarded', v_total_pts,
    'credit_awarded_centimes', v_total_credit,
    'matched_rule_ids', v_matched_ids
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_reward_replay_90d(
  p_business_id uuid,
  p_days integer DEFAULT 90
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid := public.get_auth_account_id();
  v_days integer := LEAST(365, GREATEST(1, COALESCE(p_days, 90)));
  v_cutoff timestamptz := now() - make_interval(days => v_days);
  v_policy record;
  v_unit_val bigint := 1000;
  v_event_count integer := 0;
  v_member_count integer := 0;
  v_projected_points bigint := 0;
  v_projected_credit bigint := 0;
  v_gross_centimes bigint := 0;
BEGIN
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT public.has_business_access(p_business_id) THEN
    RAISE EXCEPTION 'Business access denied';
  END IF;

  SELECT * INTO v_policy FROM public.reward_policies WHERE business_id = p_business_id AND deleted_at IS NULL ORDER BY branch_id NULLS LAST LIMIT 1;
  IF v_policy IS NOT NULL THEN
    v_unit_val := GREATEST(1, COALESCE(v_policy.point_unit_value_centimes, 1000));
  END IF;

  SELECT COUNT(*)::integer,
         COUNT(DISTINCT party_id)::integer,
         COALESCE(SUM(GREATEST(0, amount_centimes - excluded_centimes)), 0)::bigint
  INTO v_event_count, v_member_count, v_gross_centimes
  FROM public.reward_events
  WHERE account_id = v_account_id
    AND business_id = p_business_id
    AND deleted_at IS NULL
    AND status = 'processed'
    AND occurred_at >= v_cutoff;

  -- Add historical settled POS sales when reward_events history is sparse
  IF v_event_count = 0 THEN
    SELECT COUNT(*)::integer,
           COUNT(DISTINCT COALESCE(customer_id::text, id::text))::integer,
           COALESCE(SUM(GREATEST(0, COALESCE(total_amount, 0) * 100)), 0)::bigint
    INTO v_event_count, v_member_count, v_gross_centimes
    FROM public.pos_sales
    WHERE account_id = v_account_id
      AND business_id = p_business_id
      AND deleted_at IS NULL
      AND created_at >= v_cutoff;
  END IF;

  SELECT
    COALESCE(SUM(
      CASE
        WHEN (r.rule_spec->'grant'->>'kind') = 'points' AND (r.rule_spec->'grant'->>'mode') = 'fixed' THEN
          v_event_count * FLOOR(COALESCE((r.rule_spec->'grant'->>'value')::numeric, 0))
        WHEN (r.rule_spec->'grant'->>'kind') = 'points' THEN
          FLOOR((v_gross_centimes / 100000.0) * COALESCE((r.rule_spec->'grant'->>'value')::numeric, 1))
        ELSE 0
      END
    ), 0)::bigint,
    COALESCE(SUM(
      CASE
        WHEN (r.rule_spec->'grant'->>'kind') = 'credit_centimes' AND (r.rule_spec->'grant'->>'mode') = 'percent_of_spend' THEN
          FLOOR(v_gross_centimes * (COALESCE((r.rule_spec->'grant'->>'value')::numeric, 0) / 100.0))
        WHEN (r.rule_spec->'grant'->>'kind') = 'credit_centimes' THEN
          v_event_count * FLOOR(COALESCE((r.rule_spec->'grant'->>'value')::numeric, 0))
        ELSE 0
      END
    ), 0)::bigint
  INTO v_projected_points, v_projected_credit
  FROM public.reward_rules r
  JOIN public.reward_programs p ON p.id = r.program_id
  WHERE r.business_id = p_business_id
    AND r.deleted_at IS NULL
    AND p.deleted_at IS NULL
    AND r.is_active = true
    AND p.kill_switch_active = false;

  RETURN jsonb_build_object(
    'ok', true,
    'window_days', v_days,
    'sampled_events', v_event_count,
    'impacted_members', v_member_count,
    'gross_eligible_centimes', v_gross_centimes,
    'projected_points', v_projected_points,
    'projected_credit_centimes', v_projected_credit,
    'projected_liability_centimes', (v_projected_points * v_unit_val) + v_projected_credit
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. NON-DESTRUCTIVE OPENING-BALANCE BACKFILL (crm_parties & salon_loyalty_ledger)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_p record;
  v_wallet_id uuid;
  v_sal record;
BEGIN
  FOR v_p IN
    SELECT id, account_id, business_id, branch_id,
           GREATEST(0, COALESCE(wallet_balance_centimes, 0)) AS avoir_c,
           GREATEST(0, COALESCE(loyalty_points, 0)) AS pts
    FROM public.crm_parties
    WHERE deleted_at IS NULL
      AND (COALESCE(wallet_balance_centimes, 0) > 0 OR COALESCE(loyalty_points, 0) > 0)
  LOOP
    INSERT INTO public.reward_wallets (
      account_id, business_id, branch_id, party_id, scope_key,
      prepaid_avoir_centimes, points_balance, lifetime_earned_points
    )
    VALUES (
      v_p.account_id, v_p.business_id, v_p.branch_id, v_p.id, 'business',
      v_p.avoir_c, v_p.pts, v_p.pts
    )
    ON CONFLICT (business_id, scope_key, party_id) WHERE deleted_at IS NULL DO NOTHING
    RETURNING id INTO v_wallet_id;

    IF v_wallet_id IS NOT NULL THEN
      INSERT INTO public.reward_ledger_entries (
        account_id, business_id, branch_id, issuing_branch_id, wallet_id, party_id,
        entry_type, currency_kind, units, remaining_units, centimes_delta,
        unit_value_centimes, balance_after_units, balance_after_centimes, idempotency_key, note
      ) VALUES (
        v_p.account_id, v_p.business_id, v_p.branch_id, v_p.branch_id, v_wallet_id, v_p.id,
        'migration_opening',
        CASE WHEN v_p.pts > 0 THEN 'points' ELSE 'prepaid_avoir' END,
        v_p.pts, v_p.pts, v_p.avoir_c,
        1000, v_p.pts, v_p.avoir_c,
        'backfill:' || v_p.id::text,
        'Opening migration balance from crm_parties'
      );
    END IF;
  END LOOP;

  -- Backfill salon_loyalty_ledger net deltas when linked to a canonical crm_party without an existing salon backfill lot
  IF to_regclass('public.salon_loyalty_ledger') IS NOT NULL THEN
    FOR v_sal IN
      SELECT s.account_id, s.business_id, MAX(s.branch_id) AS branch_id,
             COALESCE(l.party_id, sc.crm_party_id) AS party_id,
             GREATEST(0, SUM(s.points_delta))::integer AS net_pts
      FROM public.salon_loyalty_ledger s
      LEFT JOIN public.salon_clients sc ON sc.id = s.client_id AND sc.deleted_at IS NULL
      LEFT JOIN public.crm_party_links l
        ON l.business_id = s.business_id
       AND l.source_table = 'salon_clients'
       AND l.source_id = s.client_id::text
       AND l.deleted_at IS NULL
      WHERE s.deleted_at IS NULL
        AND COALESCE(l.party_id, sc.crm_party_id) IS NOT NULL
      GROUP BY s.account_id, s.business_id, COALESCE(l.party_id, sc.crm_party_id)
      HAVING SUM(s.points_delta) > 0
    LOOP
      INSERT INTO public.reward_wallets (
        account_id, business_id, branch_id, party_id, scope_key,
        points_balance, lifetime_earned_points
      ) VALUES (
        v_sal.account_id, v_sal.business_id, v_sal.branch_id, v_sal.party_id, 'business',
        v_sal.net_pts, v_sal.net_pts
      )
      ON CONFLICT (business_id, scope_key, party_id) WHERE deleted_at IS NULL DO NOTHING
      RETURNING id INTO v_wallet_id;

      IF v_wallet_id IS NULL THEN
        SELECT id INTO v_wallet_id
        FROM public.reward_wallets
        WHERE business_id = v_sal.business_id AND scope_key = 'business' AND party_id = v_sal.party_id AND deleted_at IS NULL
        LIMIT 1;
      END IF;

      IF v_wallet_id IS NOT NULL THEN
        INSERT INTO public.reward_ledger_entries (
          account_id, business_id, branch_id, issuing_branch_id, wallet_id, party_id,
          entry_type, currency_kind, units, remaining_units, centimes_delta,
          unit_value_centimes, balance_after_units, balance_after_centimes, idempotency_key, note
        ) VALUES (
          v_sal.account_id, v_sal.business_id, v_sal.branch_id, v_sal.branch_id, v_wallet_id, v_sal.party_id,
          'migration_opening', 'points', v_sal.net_pts, v_sal.net_pts, 0,
          1000, v_sal.net_pts, 0, 'salon_backfill:' || v_sal.party_id::text,
          'Opening migration balance from salon_loyalty_ledger'
        )
        ON CONFLICT (business_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
      END IF;
    END LOOP;
  END IF;
END $$;

COMMIT;
