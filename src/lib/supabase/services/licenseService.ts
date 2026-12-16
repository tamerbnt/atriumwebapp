import { isPhase2_5RpcQuarantined } from '../../../config/featureFlags';
import { getSupabaseClient } from '../client';

export type LicenseEntitlementResource =
  | 'businesses'
  | 'branches'
  | 'devices'
  | 'staff'
  | 'cross_branch_reports'
  | 'shared_members';

export interface LicenseEntitlementResult {
  allowed: boolean;
  reason:
    | 'OK'
    | 'UNAUTHORIZED'
    | 'NO_SUBSCRIPTION'
    | 'SUBSCRIPTION_INACTIVE'
    | 'TRIAL_EXPIRED'
    | 'SUBSCRIPTION_EXPIRED'
    | 'PLAN_FEATURE_LOCKED'
    | 'LIMIT_REACHED'
    | 'INVALID_RESOURCE';
  plan_name: string | null;
  tier_rank: number;
  status: string;
  is_lifetime: boolean;
  limit_value: number;
  current_count: number;
}

export interface LicenseSubscriptionSnapshot {
  status?: string | null;
  is_lifetime?: boolean | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
  grace_ends_at?: string | null;
  subscription_plans?: {
    name?: string | null;
    tier_rank?: number | null;
    max_businesses?: number | null;
    max_branches?: number | null;
    max_devices?: number | null;
    max_staff?: number | null;
    cross_branch_reports?: boolean | null;
    shared_members?: boolean | null;
  } | null;
}

/**
 * Pure deterministic license entitlement evaluator mirroring server RPC
 * `check_account_license_entitlement` for unit verification & offline cache reads.
 */
export function evaluateLicenseEntitlement(
  subscription: LicenseSubscriptionSnapshot | null | undefined,
  resource: LicenseEntitlementResource,
  currentCount = 0,
  nowMs = Date.now()
): LicenseEntitlementResult {
  const safeCount = Math.max(0, Math.floor(Number(currentCount) || 0));
  if (!subscription || !subscription.subscription_plans) {
    return {
      allowed: false,
      reason: 'NO_SUBSCRIPTION',
      plan_name: null,
      tier_rank: 0,
      status: 'none',
      is_lifetime: false,
      limit_value: 0,
      current_count: safeCount,
    };
  }

  const plan = subscription.subscription_plans;
  const planName = plan.name ?? null;
  const tierRank = Number(plan.tier_rank ?? 0);
  const status = String(subscription.status || 'trial').toLowerCase();
  const isLifetime = Boolean(subscription.is_lifetime);

  const graceMs = subscription.grace_ends_at ? Date.parse(subscription.grace_ends_at) : NaN;
  const inGrace = Number.isFinite(graceMs) && graceMs >= nowMs;

  if (['suspended', 'cancelled', 'expired'].includes(status) && !inGrace) {
    return {
      allowed: false,
      reason: 'SUBSCRIPTION_INACTIVE',
      plan_name: planName,
      tier_rank: tierRank,
      status,
      is_lifetime: isLifetime,
      limit_value: 0,
      current_count: safeCount,
    };
  }

  if (!isLifetime && !inGrace) {
    const trialEndsMs = subscription.trial_ends_at ? Date.parse(subscription.trial_ends_at) : NaN;
    if (status === 'trial' && Number.isFinite(trialEndsMs) && trialEndsMs < nowMs) {
      return {
        allowed: false,
        reason: 'TRIAL_EXPIRED',
        plan_name: planName,
        tier_rank: tierRank,
        status: 'expired',
        is_lifetime: false,
        limit_value: 0,
        current_count: safeCount,
      };
    }

    const periodEndsMs = subscription.current_period_end
      ? Date.parse(subscription.current_period_end)
      : NaN;
    if (status === 'active' && Number.isFinite(periodEndsMs) && periodEndsMs < nowMs) {
      return {
        allowed: false,
        reason: 'SUBSCRIPTION_EXPIRED',
        plan_name: planName,
        tier_rank: tierRank,
        status: 'expired',
        is_lifetime: false,
        limit_value: 0,
        current_count: safeCount,
      };
    }
  }

  if (resource === 'cross_branch_reports') {
    const enabled = Boolean(plan.cross_branch_reports);
    return {
      allowed: enabled,
      reason: enabled ? 'OK' : 'PLAN_FEATURE_LOCKED',
      plan_name: planName,
      tier_rank: tierRank,
      status,
      is_lifetime: isLifetime,
      limit_value: enabled ? 1 : 0,
      current_count: safeCount,
    };
  }

  if (resource === 'shared_members') {
    const enabled = Boolean(plan.shared_members);
    return {
      allowed: enabled,
      reason: enabled ? 'OK' : 'PLAN_FEATURE_LOCKED',
      plan_name: planName,
      tier_rank: tierRank,
      status,
      is_lifetime: isLifetime,
      limit_value: enabled ? 1 : 0,
      current_count: safeCount,
    };
  }

  let limit = 0;
  if (resource === 'businesses') limit = Number(plan.max_businesses ?? 1);
  else if (resource === 'branches') limit = Number(plan.max_branches ?? 1);
  else if (resource === 'devices') limit = Number(plan.max_devices ?? 1);
  else if (resource === 'staff') limit = Number(plan.max_staff ?? 3);
  else {
    return {
      allowed: false,
      reason: 'INVALID_RESOURCE',
      plan_name: planName,
      tier_rank: tierRank,
      status,
      is_lifetime: isLifetime,
      limit_value: 0,
      current_count: safeCount,
    };
  }

  return {
    allowed: safeCount < limit,
    reason: safeCount < limit ? 'OK' : 'LIMIT_REACHED',
    plan_name: planName,
    tier_rank: tierRank,
    status,
    is_lifetime: isLifetime,
    limit_value: limit,
    current_count: safeCount,
  };
}

export const licenseService = {
  async redeemVoucher(accountId: string, voucherCode: string): Promise<{
    success: boolean;
    message?: string;
    plan?: { name?: string; tier_rank?: number; is_lifetime?: boolean } | null;
  }> {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured');
    }

    const { data, error } = await client.rpc('redeem_license_voucher', {
      p_account_id: accountId,
      p_voucher_code: voucherCode.trim().toUpperCase(),
    });

    if (error) {
      throw new Error(error.message);
    }
    const parsed = (data && typeof data === 'object' ? data : null) as {
      success?: boolean;
      message?: string;
      plan?: { name?: string; tier_rank?: number; is_lifetime?: boolean } | null;
    } | null;
    if (!parsed || parsed.success !== true) {
      return {
        success: false,
        message: parsed?.message || 'Invalid or already redeemed voucher code.',
        plan: parsed?.plan ?? null,
      };
    }
    return {
      success: true,
      message: parsed.message,
      plan: parsed.plan ?? null,
    };
  },

  async fetchSubscription(accountId: string) {
    const client = getSupabaseClient();
    if (!client) return null;

    const { data, error } = await client
      .from('account_subscriptions')
      .select(
        'id, account_id, plan_id, status, is_lifetime, trial_ends_at, current_period_end, grace_ends_at, activated_by_voucher, created_at, updated_at, subscription_plans(id, name, tier_rank, max_businesses, max_branches, max_devices, max_staff, cross_branch_reports, shared_members, is_free_tier, trial_days, price_label, created_at)'
      )
      .eq('account_id', accountId)
      .maybeSingle();

    if (error) {
      console.warn('[licenseService] fetchSubscription failed:', error);
      return null;
    }
    return data;
  },

  async checkAccountEntitlement(
    accountId: string,
    resource: LicenseEntitlementResource,
    currentCount = 0
  ): Promise<LicenseEntitlementResult | null> {
    if (isPhase2_5RpcQuarantined('check_account_license_entitlement')) return null;
    const client = getSupabaseClient();
    if (!client) return null;

    const rpcFn = client.rpc.bind(client) as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: unknown; error: { message: string } | null }>;

    const { data, error } = await rpcFn('check_account_license_entitlement', {
      p_account_id: accountId,
      p_resource: resource,
      p_current_count: Math.max(0, Math.floor(currentCount)),
    });

    if (error) {
      console.warn('[licenseService] checkAccountEntitlement failed:', error);
      return null;
    }
    return (data as LicenseEntitlementResult) || null;
  },
};
