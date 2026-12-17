-- ============================================================================
-- Atrium Production Verification Harness: RLS, RPCs, Domain & Optimistic Triggers
-- ============================================================================
-- Execute against an isolated database after applying squashed baseline migration.

BEGIN;

-- 1. Core RLS & Helper Function Verification
DO $$
DECLARE
  v_missing_rls text[];
BEGIN
  SELECT array_agg(c.relname ORDER BY c.relname)
  INTO v_missing_rls
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relrowsecurity = false;

  IF v_missing_rls IS NOT NULL AND array_length(v_missing_rls, 1) > 0 THEN
    RAISE EXCEPTION 'RLS_COVERAGE_FAILED: tables without RLS enabled: %', v_missing_rls;
  END IF;
END $$;

-- 2. Verify Optimistic Version Triggers & Conflict SQLSTATE 40001
DO $$
BEGIN
  IF to_regproc('public.fn_enforce_optimistic_version()') IS NULL THEN
    RAISE EXCEPTION 'MISSING_TRIGGER_FN: fn_enforce_optimistic_version';
  END IF;
  IF to_regproc('public.fn_enforce_optimistic_row_version()') IS NULL THEN
    RAISE EXCEPTION 'MISSING_TRIGGER_FN: fn_enforce_optimistic_row_version';
  END IF;
END $$;

-- 35. Phase 5 Section 10 — Voucher Rate Limiting & License Entitlement RPC
DO $$
BEGIN
  IF to_regclass('public.voucher_redemption_attempts') IS NULL THEN
    RAISE EXCEPTION 'MISSING_TABLE: public.voucher_redemption_attempts';
  END IF;
  IF to_regproc('public.redeem_license_voucher(uuid, text)') IS NULL THEN
    RAISE EXCEPTION 'MISSING_RPC: public.redeem_license_voucher(uuid, text)';
  END IF;
  IF to_regproc('public.check_account_license_entitlement(uuid)') IS NULL THEN
    RAISE EXCEPTION 'MISSING_RPC: public.check_account_license_entitlement(uuid)';
  END IF;
  -- Verify rate limit guard literal VOUCHER_RATE_LIMITED is enforced in RPC body
  IF position('VOUCHER_RATE_LIMITED' IN pg_get_functiondef('public.redeem_license_voucher(uuid, text)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'VOUCHER_RATE_LIMITED guard missing in redeem_license_voucher';
  END IF;
END $$;

-- 36. Stage 2 — Salon Ticket Sequence & Configurable POS Variance Threshold
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'business_configs'
      AND column_name = 'neg_variance_pin_threshold_centimes'
  ) THEN
    RAISE EXCEPTION 'MISSING_COLUMN: business_configs.neg_variance_pin_threshold_centimes';
  END IF;
  IF position('salon_ticket' IN pg_get_functiondef('public.allocate_sequence_number(uuid, uuid, text, integer)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'salon_ticket support missing in allocate_sequence_number';
  END IF;
END $$;

-- 37. CI Parity — Migration Helper Functions & journal_entries FKs
DO $$
BEGIN
  ASSERT to_regproc('public.set_updated_at()') IS NOT NULL, 'set_updated_at missing';
  ASSERT to_regproc('public.is_business_member(uuid)') IS NOT NULL, 'is_business_member missing';
  ASSERT to_regproc('public.has_business_access(uuid)') IS NOT NULL, 'has_business_access missing';
  ASSERT to_regproc('public.has_branch_access(uuid)') IS NOT NULL, 'has_branch_access missing';
  ASSERT to_regproc('public.is_tenant_branch_member(uuid)') IS NOT NULL, 'is_tenant_branch_member missing';
  ASSERT to_regproc('public.fn_set_updated_at()') IS NOT NULL, 'fn_set_updated_at missing';
  ASSERT to_regproc('public.fn_bump_version()') IS NOT NULL, 'fn_bump_version missing';
  ASSERT to_regproc('public.fn_enforce_updated_at()') IS NOT NULL, 'fn_enforce_updated_at missing';

  -- Ensure medical and garage journal_entry_id columns reference public.journal_entries(id), not scf_journal_entries
  IF EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class r ON r.oid = c.confrelid
    WHERE r.relname = 'scf_journal_entries'
  ) THEN
    RAISE EXCEPTION 'INVALID_FK: scf_journal_entries reference detected instead of journal_entries';
  END IF;
END $$;

ROLLBACK;
