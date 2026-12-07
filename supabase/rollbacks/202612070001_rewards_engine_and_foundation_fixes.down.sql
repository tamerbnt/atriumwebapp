-- ============================================================================
-- ROLLBACK: 202612070001_rewards_engine_and_foundation_fixes
-- Reverses all RPCs, reward engine tables, RLS policies, Group B crm_party_id
-- columns, approval constraint extension, crm_parties referral fields, and
-- business_configs added columns.
-- ============================================================================

BEGIN;

-- 1. Drop Rewards & CRM Merge RPCs
DROP FUNCTION IF EXISTS public.rpc_reward_replay_90d(uuid, integer);
DROP FUNCTION IF EXISTS public.rpc_reward_process_event(uuid, uuid, uuid, text, text, bigint, bigint, text, text, text, uuid);
DROP FUNCTION IF EXISTS public.rpc_crm_merge_parties(uuid, uuid, text, uuid);
DROP FUNCTION IF EXISTS public.rpc_reward_manual_grant(uuid, uuid, uuid, text, integer, bigint, bigint, text, text, uuid, uuid);
DROP FUNCTION IF EXISTS public.rpc_reward_reverse(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.rpc_reward_commit(uuid, uuid);
DROP FUNCTION IF EXISTS public.rpc_reward_reserve(uuid, uuid, uuid, text, text, integer, bigint, bigint, uuid, text, uuid);

-- 2. Drop Rewards Engine tables in reverse dependency order
DROP TABLE IF EXISTS public.reward_referrals CASCADE;
DROP TABLE IF EXISTS public.reward_ledger_entries CASCADE;
DROP TABLE IF EXISTS public.reward_redemptions CASCADE;
DROP TABLE IF EXISTS public.reward_vouchers CASCADE;
DROP TABLE IF EXISTS public.reward_wallets CASCADE;
DROP TABLE IF EXISTS public.reward_events CASCADE;
DROP TABLE IF EXISTS public.reward_rules CASCADE;
DROP TABLE IF EXISTS public.reward_tiers CASCADE;
DROP TABLE IF EXISTS public.reward_programs CASCADE;
DROP TABLE IF EXISTS public.reward_policies CASCADE;

-- 3. Restore CRM / Card RLS policies to baseline tenant policies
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
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_tbl || '_strict_isolation', v_tbl);
    END IF;
  END LOOP;
END $$;

DROP POLICY IF EXISTS "card_event_strict_isolation" ON public.card_event;

-- 4. Restore platform_approval_rules action_scope constraint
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
    CHECK (action_scope IN ('discount', 'refund', 'expense', 'payroll_release', 'price_change'));
END $$;

-- 5. Drop Group B crm_party_id columns & indexes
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
      EXECUTE format('DROP INDEX IF EXISTS public.idx_%I_crm_party', v_tbl);
      EXECUTE format('ALTER TABLE public.%I DROP COLUMN IF EXISTS crm_party_id', v_tbl);
    END IF;
  END LOOP;
END $$;

-- 6. Drop crm_parties referral columns & unique index
DROP INDEX IF EXISTS public.uq_crm_parties_referral_code;
ALTER TABLE public.crm_parties
  DROP COLUMN IF EXISTS referral_code,
  DROP COLUMN IF EXISTS referrer_party_id;

-- 7. Drop business_configs added columns
ALTER TABLE public.business_configs
  DROP COLUMN IF EXISTS rewards_policy,
  DROP COLUMN IF EXISTS invoice_footer,
  DROP COLUMN IF EXISTS default_document_template,
  DROP COLUMN IF EXISTS active_field_sets,
  DROP COLUMN IF EXISTS terminology_overrides,
  DROP COLUMN IF EXISTS disabled_modules,
  DROP COLUMN IF EXISTS enabled_modules,
  DROP COLUMN IF EXISTS trade_preset_id;

COMMIT;
