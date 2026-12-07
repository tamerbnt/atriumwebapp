import { getSupabaseClient, isUuid, toValidUuid } from '../client';
import { fetchAllPages } from '../pagination';
import { buildTraceEnvelope, syncCoordinator } from '../syncCoordinator';
import type {
  RewardEventRecord,
  RewardLedgerEntry,
  RewardProgram,
  RewardRedemption,
  RewardReferral,
  RewardRule,
  RewardsPolicyConfig,
  RewardTier,
  RewardVoucher,
  RewardWallet,
} from '../../../types/index';

export interface RewardsHydrationPayload {
  policies: RewardsPolicyConfig[];
  programs: RewardProgram[];
  rules: RewardRule[];
  tiers: RewardTier[];
  wallets: RewardWallet[];
  ledgerEntries: RewardLedgerEntry[];
  vouchers: RewardVoucher[];
  redemptions: RewardRedemption[];
  referrals: RewardReferral[];
  events: RewardEventRecord[];
}

export const rewardsService = {
  async fetchAllRewardsData(accountId: string): Promise<RewardsHydrationPayload> {
    const empty: RewardsHydrationPayload = {
      policies: [],
      programs: [],
      rules: [],
      tiers: [],
      wallets: [],
      ledgerEntries: [],
      vouchers: [],
      redemptions: [],
      referrals: [],
      events: [],
    };
    const client = getSupabaseClient();
    if (!client || !isUuid(accountId)) return empty;

    interface DynamicFromClient {
      from: (t: string) => {
        select: (cols: string, opts?: Record<string, unknown>) => {
          eq: (col: string, val: string) => {
            order: (col: string, opts: { ascending: boolean }) => {
              range: (from: number, to: number) => PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>;
            };
          };
        };
      };
    }

    const safeFetch = async <T>(table: string, orderCol = 'updated_at'): Promise<T[]> => {
      try {
        return await fetchAllPages<T>(
          (from, to) =>
            (client as unknown as DynamicFromClient)
              .from(table)
              .select('*')
              .eq('account_id', accountId)
              .order(orderCol, { ascending: false })
              .range(from, to),
          { throwOnError: true }
        );
      } catch (err) {
        console.warn(`[rewardsService] fetch ${table} skipped:`, err instanceof Error ? err.message : err);
        return [];
      }
    };

    const [
      policiesRows,
      programsRows,
      rulesRows,
      tiersRows,
      walletsRows,
      ledgerRows,
      vouchersRows,
      redemptionsRows,
      referralsRows,
      eventsRows,
    ] = await Promise.all([
      safeFetch<Record<string, unknown>>('reward_policies'),
      safeFetch<Record<string, unknown>>('reward_programs'),
      safeFetch<Record<string, unknown>>('reward_rules'),
      safeFetch<Record<string, unknown>>('reward_tiers'),
      safeFetch<Record<string, unknown>>('reward_wallets'),
      safeFetch<Record<string, unknown>>('reward_ledger_entries', 'created_at'),
      safeFetch<Record<string, unknown>>('reward_vouchers'),
      safeFetch<Record<string, unknown>>('reward_redemptions'),
      safeFetch<Record<string, unknown>>('reward_referrals'),
      safeFetch<Record<string, unknown>>('reward_events', 'occurred_at'),
    ]);

    return {
      policies: policiesRows.map((r) => ({
        id: String(r.id),
        accountId: String(r.account_id),
        businessId: String(r.business_id),
        branchId: r.branch_id ? String(r.branch_id) : undefined,
        isEnabled: Boolean(r.is_enabled),
        walletScope: (r.wallet_scope || 'business') as RewardsPolicyConfig['walletScope'],
        crossBranchRedeem: Boolean(r.cross_branch_redeem),
        crossBranchSettlement: (r.cross_branch_settlement || 'issuing_branch') as RewardsPolicyConfig['crossBranchSettlement'],
        qrPublicVisibility: (r.qr_public_visibility || 'points_stamps_only') as RewardsPolicyConfig['qrPublicVisibility'],
        sharedPhonePolicy: (r.shared_phone_policy || 'per_person_wallet') as RewardsPolicyConfig['sharedPhonePolicy'],
        mergeBalancePolicy: (r.merge_balance_policy || 'auto_sum_with_threshold') as RewardsPolicyConfig['mergeBalancePolicy'],
        offlineRedemptionMode: (r.offline_redemption_mode || 'online_only') as RewardsPolicyConfig['offlineRedemptionMode'],
        offlineWalletCapCentimes: Number(r.offline_wallet_cap_centimes ?? 200000),
        defaultCurrencyMode: (r.default_currency_mode || 'points') as RewardsPolicyConfig['defaultCurrencyMode'],
        pointUnitValueCentimes: Number(r.point_unit_value_centimes ?? 1000),
        manualGrantPinRequired: Boolean(r.manual_grant_pin_required ?? true),
        manualGrantApprovalThresholdCentimes: Number(r.manual_grant_approval_threshold_centimes ?? 200000),
        staffDailyGrantCapCentimes: Number(r.staff_daily_grant_cap_centimes ?? 1000000),
        expiryNoticeDays: Number(r.expiry_notice_days ?? 14),
        blockSilentExpiry: Boolean(r.block_silent_expiry ?? true),
        notificationChannels: (r.notification_channels || {
          receipt: true,
          qr: true,
          whatsapp: false,
          sms: false,
          email: false,
        }) as RewardsPolicyConfig['notificationChannels'],
        taxDiscountMode: (r.tax_discount_mode || 'pre_tax_discount') as RewardsPolicyConfig['taxDiscountMode'],
        scfLiabilityAccount: String(r.scf_liability_account || '419800'),
        scfExpenseAccount: String(r.scf_expense_account || '709000'),
        scfBreakageAccount: String(r.scf_breakage_account || '758000'),
        excludeChifaThirdParty: Boolean(r.exclude_chifa_third_party ?? true),
        excludeCarpaEscrow: Boolean(r.exclude_carpa_escrow ?? true),
        excludeRentalDeposits: Boolean(r.exclude_rental_deposits ?? true),
        excludeCodPrincipal: Boolean(r.exclude_cod_principal ?? true),
        regulatedVerticalUnlocked: Boolean(r.regulated_vertical_unlocked ?? false),
        regulatedUnlockAttestation: r.regulated_unlock_attestation ? String(r.regulated_unlock_attestation) : undefined,
        regulatedUnlockedByStaffId: r.regulated_unlocked_by_staff_id ? String(r.regulated_unlocked_by_staff_id) : undefined,
        regulatedUnlockedAt: r.regulated_unlocked_at ? String(r.regulated_unlocked_at) : undefined,
        version: r.version != null ? Number(r.version) : undefined,
        updatedAt: r.updated_at ? String(r.updated_at) : undefined,
      })),
      programs: programsRows as unknown as RewardProgram[],
      rules: rulesRows as unknown as RewardRule[],
      tiers: tiersRows as unknown as RewardTier[],
      wallets: walletsRows as unknown as RewardWallet[],
      ledgerEntries: ledgerRows as unknown as RewardLedgerEntry[],
      vouchers: vouchersRows as unknown as RewardVoucher[],
      redemptions: redemptionsRows as unknown as RewardRedemption[],
      referrals: referralsRows as unknown as RewardReferral[],
      events: eventsRows as unknown as RewardEventRecord[],
    };
  },

  async upsertPolicy(policy: RewardsPolicyConfig, ctx: { accountId: string; businessId: string; branchId?: string; staffId?: string }) {
    const trace = buildTraceEnvelope({
      accountId: ctx.accountId,
      businessId: ctx.businessId,
      branchId: policy.branchId || ctx.branchId,
      staffId: ctx.staffId,
    });
    const payload = {
      id: policy.id ? toValidUuid(policy.id) : toValidUuid(`rpol_${ctx.businessId}`),
      account_id: trace.account_id,
      business_id: trace.business_id,
      branch_id: policy.branchId ? toValidUuid(policy.branchId) : null,
      is_enabled: policy.isEnabled,
      wallet_scope: policy.walletScope,
      cross_branch_redeem: policy.crossBranchRedeem,
      cross_branch_settlement: policy.crossBranchSettlement,
      qr_public_visibility: policy.qrPublicVisibility,
      shared_phone_policy: policy.sharedPhonePolicy,
      merge_balance_policy: policy.mergeBalancePolicy,
      offline_redemption_mode: policy.offlineRedemptionMode,
      offline_wallet_cap_centimes: policy.offlineWalletCapCentimes,
      default_currency_mode: policy.defaultCurrencyMode,
      point_unit_value_centimes: policy.pointUnitValueCentimes,
      manual_grant_pin_required: policy.manualGrantPinRequired,
      manual_grant_approval_threshold_centimes: policy.manualGrantApprovalThresholdCentimes,
      staff_daily_grant_cap_centimes: policy.staffDailyGrantCapCentimes,
      expiry_notice_days: policy.expiryNoticeDays,
      block_silent_expiry: policy.blockSilentExpiry,
      notification_channels: policy.notificationChannels,
      tax_discount_mode: policy.taxDiscountMode,
      scf_liability_account: policy.scfLiabilityAccount,
      scf_expense_account: policy.scfExpenseAccount,
      scf_breakage_account: policy.scfBreakageAccount,
      exclude_chifa_third_party: policy.excludeChifaThirdParty,
      exclude_carpa_escrow: policy.excludeCarpaEscrow,
      exclude_rental_deposits: policy.excludeRentalDeposits,
      exclude_cod_principal: policy.excludeCodPrincipal,
      regulated_vertical_unlocked: policy.regulatedVerticalUnlocked,
      regulated_unlock_attestation: policy.regulatedUnlockAttestation || null,
      regulated_unlocked_by_staff_id: policy.regulatedUnlockedByStaffId ? toValidUuid(policy.regulatedUnlockedByStaffId) : null,
      regulated_unlocked_at: policy.regulatedUnlockedAt || null,
      updated_at: new Date().toISOString(),
    };
    return syncCoordinator.mutateOrQueueUpsert('reward_policies', payload, {
      onConflict: 'id',
      expectedVersion: policy.version,
      entityType: 'RewardPolicy',
      entityLabel: ctx.businessId,
      localData: payload,
    });
  },

  async upsertProgram(program: RewardProgram) {
    const payload = {
      id: toValidUuid(program.id),
      account_id: toValidUuid(program.accountId),
      business_id: toValidUuid(program.businessId),
      branch_id: program.branchId ? toValidUuid(program.branchId) : null,
      category_context: program.categoryContext,
      name: program.name,
      description: program.description || null,
      audience_filter: program.audienceFilter || {},
      scope: program.scope,
      cross_branch_redeem: program.crossBranchRedeem,
      budget_cap_centimes: program.budgetCapCentimes ?? null,
      spent_centimes: program.spentCentimes,
      auto_pause_on_budget: program.autoPauseOnBudget,
      kill_switch_active: program.killSwitchActive,
      status: program.status,
      active_from: program.activeFrom || null,
      active_to: program.activeTo || null,
      created_by_staff_id: program.createdByStaffId ? toValidUuid(program.createdByStaffId) : null,
      updated_at: program.updatedAt,
      deleted_at: program.deletedAt || null,
    };
    return syncCoordinator.mutateOrQueueUpsert('reward_programs', payload, {
      onConflict: 'id',
      expectedVersion: program.version,
      entityType: 'RewardProgram',
      entityLabel: program.name,
      localData: payload,
    });
  },

  async upsertRule(rule: RewardRule) {
    const payload = {
      id: toValidUuid(rule.id),
      account_id: toValidUuid(rule.accountId),
      business_id: toValidUuid(rule.businessId),
      branch_id: rule.branchId ? toValidUuid(rule.branchId) : null,
      program_id: toValidUuid(rule.programId),
      linked_formule_id: rule.linkedFormuleId || null,
      recipe_key: rule.recipeKey || null,
      name: rule.name,
      trigger_type: rule.triggerType,
      rule_version: rule.ruleVersion,
      rule_spec: rule.ruleSpec,
      limits_spec: rule.limitsSpec,
      stacking_mode: rule.stackingMode,
      priority: rule.priority,
      is_active: rule.isActive,
      updated_at: rule.updatedAt,
      deleted_at: rule.deletedAt || null,
    };
    return syncCoordinator.mutateOrQueueUpsert('reward_rules', payload, {
      onConflict: 'id',
      expectedVersion: rule.version,
      entityType: 'RewardRule',
      entityLabel: rule.name,
      localData: payload,
    });
  },

  async upsertEvent(ev: RewardEventRecord) {
    const payload = {
      id: toValidUuid(ev.id),
      account_id: toValidUuid(ev.accountId),
      business_id: toValidUuid(ev.businessId),
      branch_id: ev.branchId ? toValidUuid(ev.branchId) : null,
      idempotency_key: ev.idempotencyKey,
      event_type: ev.eventType,
      source_vertical: ev.sourceVertical,
      party_id: ev.partyId ? toValidUuid(ev.partyId) : null,
      source_record_type: ev.sourceRecordType || null,
      source_record_id: ev.sourceRecordId || null,
      amount_centimes: ev.amountCentimes,
      excluded_centimes: ev.excludedCentimes,
      items: ev.items,
      staff_id: ev.staffId ? toValidUuid(ev.staffId) : null,
      occurred_at: ev.occurredAt,
      status: ev.status,
      matched_rule_ids: ev.matchedRuleIds,
      payload: ev.payload,
      updated_at: ev.updatedAt,
    };
    return syncCoordinator.mutateOrQueueUpsert('reward_events', payload, {
      onConflict: 'id',
      entityType: 'RewardEvent',
      entityLabel: ev.eventType,
      localData: payload,
    });
  },

  async upsertWallet(wallet: RewardWallet) {
    const payload = {
      id: toValidUuid(wallet.id),
      account_id: toValidUuid(wallet.accountId),
      business_id: toValidUuid(wallet.businessId),
      branch_id: wallet.branchId ? toValidUuid(wallet.branchId) : null,
      party_id: toValidUuid(wallet.partyId),
      scope_key: wallet.scopeKey,
      prepaid_avoir_centimes: wallet.prepaidAvoirCentimes,
      reward_credit_centimes: wallet.rewardCreditCentimes,
      points_balance: wallet.pointsBalance,
      stamps_by_program: wallet.stampsByProgram,
      reserved_avoir_centimes: wallet.reservedAvoirCentimes,
      reserved_credit_centimes: wallet.reservedCreditCentimes,
      reserved_points: wallet.reservedPoints,
      lifetime_earned_points: wallet.lifetimeEarnedPoints,
      lifetime_redeemed_centimes: wallet.lifetimeRedeemedCentimes,
      current_tier_id: wallet.currentTierId ? toValidUuid(wallet.currentTierId) : null,
      updated_at: wallet.updatedAt,
    };
    return syncCoordinator.mutateOrQueueUpsert('reward_wallets', payload, {
      onConflict: 'id',
      expectedVersion: wallet.version,
      entityType: 'RewardWallet',
      entityLabel: wallet.partyId,
      localData: payload,
    });
  },

  async recordLedgerEntry(entry: RewardLedgerEntry) {
    const payload = {
      id: toValidUuid(entry.id),
      account_id: toValidUuid(entry.accountId),
      business_id: toValidUuid(entry.businessId),
      branch_id: entry.branchId ? toValidUuid(entry.branchId) : null,
      issuing_branch_id: entry.issuingBranchId ? toValidUuid(entry.issuingBranchId) : null,
      redeeming_branch_id: entry.redeemingBranchId ? toValidUuid(entry.redeemingBranchId) : null,
      wallet_id: toValidUuid(entry.walletId),
      party_id: toValidUuid(entry.partyId),
      program_id: entry.programId ? toValidUuid(entry.programId) : null,
      rule_id: entry.ruleId ? toValidUuid(entry.ruleId) : null,
      rule_version: entry.ruleVersion ?? null,
      event_id: entry.eventId ? toValidUuid(entry.eventId) : null,
      redemption_id: entry.redemptionId ? toValidUuid(entry.redemptionId) : null,
      approval_request_id: entry.approvalRequestId ? toValidUuid(entry.approvalRequestId) : null,
      entry_type: entry.entryType,
      currency_kind: entry.currencyKind,
      units: entry.units,
      remaining_units: entry.remainingUnits,
      centimes_delta: entry.centimesDelta,
      unit_value_centimes: entry.unitValueCentimes,
      balance_after_units: entry.balanceAfterUnits,
      balance_after_centimes: entry.balanceAfterCentimes,
      idempotency_key: entry.idempotencyKey || null,
      expires_at: entry.expiresAt || null,
      notification_sent_at: entry.notificationSentAt || null,
      reason_code: entry.reasonCode || null,
      note: entry.note || null,
      staff_id: entry.staffId ? toValidUuid(entry.staffId) : null,
      created_at: entry.createdAt,
    };
    return syncCoordinator.mutateOrQueueUpsert('reward_ledger_entries', payload, {
      onConflict: 'id',
      entityType: 'RewardLedgerEntry',
      entityLabel: entry.entryType,
      localData: payload,
    });
  },

  async upsertVoucher(voucher: RewardVoucher) {
    const payload = {
      id: toValidUuid(voucher.id),
      account_id: toValidUuid(voucher.accountId),
      business_id: toValidUuid(voucher.businessId),
      branch_id: voucher.branchId ? toValidUuid(voucher.branchId) : null,
      party_id: voucher.partyId ? toValidUuid(voucher.partyId) : null,
      program_id: voucher.programId ? toValidUuid(voucher.programId) : null,
      rule_id: voucher.ruleId ? toValidUuid(voucher.ruleId) : null,
      code_display: voucher.codeDisplay,
      code_hash: voucher.codeHash,
      reward_kind: voucher.rewardKind,
      reward_value: voucher.rewardValue,
      target_item_id: voucher.targetItemId || null,
      max_uses: voucher.maxUses,
      used_count: voucher.usedCount,
      status: voucher.status,
      issued_at: voucher.issuedAt,
      expires_at: voucher.expiresAt || null,
      redeemed_at: voucher.redeemedAt || null,
      redeemed_branch_id: voucher.redeemedBranchId ? toValidUuid(voucher.redeemedBranchId) : null,
      updated_at: voucher.updatedAt,
    };
    return syncCoordinator.mutateOrQueueUpsert('reward_vouchers', payload, {
      onConflict: 'id',
      entityType: 'RewardVoucher',
      entityLabel: voucher.codeDisplay,
      localData: payload,
    });
  },

  async reserveRpc(params: {
    businessId: string;
    branchId?: string;
    partyId: string;
    sourceDocType: string;
    sourceDocId: string;
    points?: number;
    creditCentimes?: number;
    avoirCentimes?: number;
    voucherId?: string;
    idempotencyKey: string;
    staffId?: string;
  }) {
    return syncCoordinator.rpcOrQueue(
      'rpc_reward_reserve',
      {
        p_business_id: toValidUuid(params.businessId),
        p_branch_id: params.branchId ? toValidUuid(params.branchId) : null,
        p_party_id: toValidUuid(params.partyId),
        p_source_doc_type: params.sourceDocType,
        p_source_doc_id: params.sourceDocId,
        p_points: params.points ?? 0,
        p_credit_centimes: params.creditCentimes ?? 0,
        p_avoir_centimes: params.avoirCentimes ?? 0,
        p_voucher_id: params.voucherId ? toValidUuid(params.voucherId) : null,
        p_idempotency_key: params.idempotencyKey,
        p_staff_id: params.staffId ? toValidUuid(params.staffId) : null,
      },
      {
        table: 'reward_redemptions',
        recordId: params.idempotencyKey,
        entityType: 'RewardRedemption',
        entityLabel: params.sourceDocId,
        localData: params as unknown as Record<string, unknown>,
      }
    );
  },

  async commitRpc(redemptionId: string, staffId?: string) {
    return syncCoordinator.rpcOrQueue(
      'rpc_reward_commit',
      {
        p_redemption_id: toValidUuid(redemptionId),
        p_staff_id: staffId ? toValidUuid(staffId) : null,
      },
      {
        table: 'reward_redemptions',
        recordId: redemptionId,
        entityType: 'RewardRedemption',
        entityLabel: redemptionId,
        localData: { redemptionId, staffId },
      }
    );
  },

  async reverseRpc(redemptionId: string, reason: string, staffId?: string) {
    return syncCoordinator.rpcOrQueue(
      'rpc_reward_reverse',
      {
        p_redemption_id: toValidUuid(redemptionId),
        p_reason: reason,
        p_staff_id: staffId ? toValidUuid(staffId) : null,
      },
      {
        table: 'reward_redemptions',
        recordId: redemptionId,
        entityType: 'RewardRedemption',
        entityLabel: redemptionId,
        localData: { redemptionId, reason, staffId },
      }
    );
  },
};
