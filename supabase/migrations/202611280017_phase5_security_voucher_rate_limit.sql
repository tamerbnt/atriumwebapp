-- ============================================================================
-- Atrium Phase 5 Section 10 — Security & Compliance Hardening
-- Migration: 202611280017_phase5_security_voucher_rate_limit.sql
-- Purpose:
--   1. Add tenant-isolated `voucher_redemption_attempts` ledger for forensic
--      auditing and rolling 15-minute brute-force rate limiting (5 failures).
--   2. Harden `public.redeem_license_voucher(uuid, text)` with advisory lock,
--      rate-limit enforcement (`VOUCHER_RATE_LIMITED`), and attempt logging.
--   3. Add server-enforced `public.check_account_license_entitlement(...)`
--      RPC for subscription expiry/grace and plan quota checks.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 10.1 Voucher Redemption Attempt Ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.voucher_redemption_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  actor_auth_id uuid,
  attempted_code_hash text NOT NULL,
  succeeded boolean NOT NULL DEFAULT false,
  failure_reason text,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_voucher_redemption_attempts_rate
  ON public.voucher_redemption_attempts (account_id, attempted_at DESC);

ALTER TABLE public.voucher_redemption_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "voucher_redemption_attempts_tenant_read" ON public.voucher_redemption_attempts;
CREATE POLICY "voucher_redemption_attempts_tenant_read"
  ON public.voucher_redemption_attempts
  FOR SELECT
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 10.2 Hardened Voucher Redemption RPC (Brute-Force Rate Limit: 5 / 15m)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.redeem_license_voucher(
  p_account_id uuid,
  p_voucher_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_voucher record;
  v_plan record;
  v_auth_uid uuid := auth.uid();
  v_auth_acc uuid := COALESCE(public.get_auth_account_id(), auth.uid());
  v_is_lifetime boolean;
  v_code_norm text := upper(trim(COALESCE(p_voucher_code, '')));
  v_code_hash text := md5(upper(trim(COALESCE(p_voucher_code, ''))));
  v_recent_failures integer := 0;
BEGIN
  IF p_account_id IS NULL OR v_auth_acc IS NULL OR v_auth_acc <> p_account_id THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'UNAUTHORIZED',
      'message', 'Unauthorized account operation'
    );
  END IF;

  -- Serialize voucher attempts per account inside transaction to close parallel races
  PERFORM pg_advisory_xact_lock(hashtext('redeem_voucher:' || p_account_id::text));

  SELECT count(*) INTO v_recent_failures
  FROM public.voucher_redemption_attempts
  WHERE account_id = p_account_id
    AND succeeded = false
    AND attempted_at >= now() - interval '15 minutes';

  IF v_recent_failures >= 5 THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', 'VOUCHER_RATE_LIMITED',
      'retry_after_minutes', 15,
      'message', 'Too many failed voucher attempts. Please wait 15 minutes before retrying.'
    );
  END IF;

  IF v_code_norm = '' THEN
    INSERT INTO public.voucher_redemption_attempts (
      account_id, actor_auth_id, attempted_code_hash, succeeded, failure_reason
    ) VALUES (
      p_account_id, v_auth_uid, v_code_hash, false, 'EMPTY_CODE'
    );
    RETURN jsonb_build_object(
      'success', false,
      'code', 'INVALID_VOUCHER',
      'message', 'Voucher code cannot be empty'
    );
  END IF;

  SELECT * INTO v_voucher
  FROM public.license_vouchers
  WHERE upper(trim(code)) = v_code_norm
    AND is_redeemed = false
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.voucher_redemption_attempts (
      account_id, actor_auth_id, attempted_code_hash, succeeded, failure_reason
    ) VALUES (
      p_account_id, v_auth_uid, v_code_hash, false, 'INVALID_OR_REDEEMED'
    );
    RETURN jsonb_build_object(
      'success', false,
      'code', 'INVALID_VOUCHER',
      'message', 'Invalid or already redeemed voucher code'
    );
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_voucher.plan_id LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO public.voucher_redemption_attempts (
      account_id, actor_auth_id, attempted_code_hash, succeeded, failure_reason
    ) VALUES (
      p_account_id, v_auth_uid, v_code_hash, false, 'PLAN_MISSING'
    );
    RETURN jsonb_build_object(
      'success', false,
      'code', 'PLAN_MISSING',
      'message', 'Plan configuration missing for voucher'
    );
  END IF;

  v_is_lifetime := (COALESCE(v_voucher.duration_months, 0) <= 0);

  UPDATE public.license_vouchers
  SET is_redeemed = true,
      redeemed_by_account_id = p_account_id,
      redeemed_at = now()
  WHERE id = v_voucher.id;

  INSERT INTO public.account_subscriptions (
    account_id, plan_id, status, is_lifetime, activated_by_voucher, created_at, updated_at
  ) VALUES (
    p_account_id, v_voucher.plan_id, 'active', v_is_lifetime, v_voucher.id, now(), now()
  )
  ON CONFLICT (account_id) DO UPDATE
    SET plan_id = EXCLUDED.plan_id,
        status = 'active',
        is_lifetime = EXCLUDED.is_lifetime,
        activated_by_voucher = EXCLUDED.activated_by_voucher,
        updated_at = now();

  INSERT INTO public.voucher_redemption_attempts (
    account_id, actor_auth_id, attempted_code_hash, succeeded, failure_reason
  ) VALUES (
    p_account_id, v_auth_uid, v_code_hash, true, NULL
  );

  RETURN jsonb_build_object(
    'success', true,
    'plan', jsonb_build_object('name', v_plan.name, 'tier_rank', v_plan.tier_rank, 'is_lifetime', v_is_lifetime),
    'message', 'License activated successfully!'
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 10.3 Server-Enforced License Entitlement RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_account_license_entitlement(
  p_account_id uuid,
  p_resource text,
  p_current_count integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_acc uuid := COALESCE(public.get_auth_account_id(), auth.uid());
  v_sub record;
  v_res text := lower(trim(COALESCE(p_resource, '')));
  v_count integer := GREATEST(0, COALESCE(p_current_count, 0));
  v_limit integer := 0;
  v_in_grace boolean := false;
BEGIN
  IF p_account_id IS NULL OR v_auth_acc IS NULL OR v_auth_acc <> p_account_id THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'UNAUTHORIZED',
      'plan_name', NULL,
      'tier_rank', 0,
      'status', 'unauthorized',
      'is_lifetime', false,
      'limit_value', 0,
      'current_count', v_count
    );
  END IF;

  SELECT
    s.status,
    s.is_lifetime,
    s.trial_ends_at,
    s.current_period_end,
    s.grace_ends_at,
    p.name AS plan_name,
    p.tier_rank,
    p.max_businesses,
    p.max_branches,
    p.max_devices,
    p.max_staff,
    p.cross_branch_reports,
    p.shared_members
  INTO v_sub
  FROM public.account_subscriptions s
  JOIN public.subscription_plans p ON p.id = s.plan_id
  WHERE s.account_id = p_account_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'NO_SUBSCRIPTION',
      'plan_name', NULL,
      'tier_rank', 0,
      'status', 'none',
      'is_lifetime', false,
      'limit_value', 0,
      'current_count', v_count
    );
  END IF;

  v_in_grace := (v_sub.grace_ends_at IS NOT NULL AND v_sub.grace_ends_at >= now());

  IF v_sub.status IN ('suspended', 'cancelled', 'expired') AND NOT v_in_grace THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'SUBSCRIPTION_INACTIVE',
      'plan_name', v_sub.plan_name,
      'tier_rank', v_sub.tier_rank,
      'status', v_sub.status,
      'is_lifetime', v_sub.is_lifetime,
      'limit_value', 0,
      'current_count', v_count
    );
  END IF;

  IF NOT COALESCE(v_sub.is_lifetime, false) AND NOT v_in_grace THEN
    IF v_sub.status = 'trial' AND v_sub.trial_ends_at IS NOT NULL AND v_sub.trial_ends_at < now() THEN
      RETURN jsonb_build_object(
        'allowed', false,
        'reason', 'TRIAL_EXPIRED',
        'plan_name', v_sub.plan_name,
        'tier_rank', v_sub.tier_rank,
        'status', 'expired',
        'is_lifetime', false,
        'limit_value', 0,
        'current_count', v_count
      );
    END IF;

    IF v_sub.status = 'active' AND v_sub.current_period_end IS NOT NULL AND v_sub.current_period_end < now() THEN
      RETURN jsonb_build_object(
        'allowed', false,
        'reason', 'SUBSCRIPTION_EXPIRED',
        'plan_name', v_sub.plan_name,
        'tier_rank', v_sub.tier_rank,
        'status', 'expired',
        'is_lifetime', false,
        'limit_value', 0,
        'current_count', v_count
      );
    END IF;
  END IF;

  IF v_res = 'cross_branch_reports' THEN
    RETURN jsonb_build_object(
      'allowed', COALESCE(v_sub.cross_branch_reports, false),
      'reason', CASE WHEN COALESCE(v_sub.cross_branch_reports, false) THEN 'OK' ELSE 'PLAN_FEATURE_LOCKED' END,
      'plan_name', v_sub.plan_name,
      'tier_rank', v_sub.tier_rank,
      'status', v_sub.status,
      'is_lifetime', v_sub.is_lifetime,
      'limit_value', CASE WHEN COALESCE(v_sub.cross_branch_reports, false) THEN 1 ELSE 0 END,
      'current_count', v_count
    );
  ELSIF v_res = 'shared_members' THEN
    RETURN jsonb_build_object(
      'allowed', COALESCE(v_sub.shared_members, false),
      'reason', CASE WHEN COALESCE(v_sub.shared_members, false) THEN 'OK' ELSE 'PLAN_FEATURE_LOCKED' END,
      'plan_name', v_sub.plan_name,
      'tier_rank', v_sub.tier_rank,
      'status', v_sub.status,
      'is_lifetime', v_sub.is_lifetime,
      'limit_value', CASE WHEN COALESCE(v_sub.shared_members, false) THEN 1 ELSE 0 END,
      'current_count', v_count
    );
  ELSIF v_res = 'businesses' THEN
    v_limit := COALESCE(v_sub.max_businesses, 1);
  ELSIF v_res = 'branches' THEN
    v_limit := COALESCE(v_sub.max_branches, 1);
  ELSIF v_res = 'devices' THEN
    v_limit := COALESCE(v_sub.max_devices, 1);
  ELSIF v_res = 'staff' THEN
    v_limit := COALESCE(v_sub.max_staff, 3);
  ELSE
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'INVALID_RESOURCE',
      'plan_name', v_sub.plan_name,
      'tier_rank', v_sub.tier_rank,
      'status', v_sub.status,
      'is_lifetime', v_sub.is_lifetime,
      'limit_value', 0,
      'current_count', v_count
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', (v_count < v_limit),
    'reason', CASE WHEN v_count < v_limit THEN 'OK' ELSE 'LIMIT_REACHED' END,
    'plan_name', v_sub.plan_name,
    'tier_rank', v_sub.tier_rank,
    'status', v_sub.status,
    'is_lifetime', v_sub.is_lifetime,
    'limit_value', v_limit,
    'current_count', v_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_license_voucher(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_license_voucher(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.check_account_license_entitlement(uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_account_license_entitlement(uuid, text, integer) TO authenticated;

COMMIT;
