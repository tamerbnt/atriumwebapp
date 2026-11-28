-- ============================================================================
-- ROLLBACK FOR PHASE 5 SECTION 10:
-- 202611280017_phase5_security_voucher_rate_limit.sql
-- ============================================================================

BEGIN;

REVOKE ALL ON FUNCTION public.check_account_license_entitlement(uuid, text, integer) FROM PUBLIC, anon, authenticated;
DROP FUNCTION IF EXISTS public.check_account_license_entitlement(uuid, text, integer);

-- Restore prior redeem_license_voucher(uuid, text) definition from 202611180004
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
  v_auth_acc uuid := COALESCE(public.get_auth_account_id(), auth.uid());
  v_is_lifetime boolean;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id THEN
    RETURN jsonb_build_object('success', false, 'message', 'Unauthorized account operation');
  END IF;

  SELECT * INTO v_voucher
  FROM public.license_vouchers
  WHERE upper(trim(code)) = upper(trim(p_voucher_code))
    AND is_redeemed = false
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Invalid or already redeemed voucher code');
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_voucher.plan_id LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Plan configuration missing for voucher');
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

  RETURN jsonb_build_object(
    'success', true,
    'plan', jsonb_build_object('name', v_plan.name, 'tier_rank', v_plan.tier_rank, 'is_lifetime', v_is_lifetime),
    'message', 'License activated successfully!'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_license_voucher(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_license_voucher(uuid, text) TO authenticated;

DROP POLICY IF EXISTS "voucher_redemption_attempts_tenant_read" ON public.voucher_redemption_attempts;
DROP INDEX IF EXISTS public.idx_voucher_redemption_attempts_rate;
DROP TABLE IF EXISTS public.voucher_redemption_attempts;

COMMIT;
