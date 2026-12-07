import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../lib/supabase/offlineQueue';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  setLanguageAction,
  switchBusinessAction,
} from '../../services/store';
import {
  REWARD_RECIPE_TEMPLATES,
  buildRewardScfPostingDraft,
  canExpireLedgerLot,
  computeTicketTotalsWithRewards,
  evaluateRewardRulesForEvent,
  getDefaultRewardsPolicy,
  isRegulatedRewardCategory,
  isRewardsActiveForBusiness,
  renderRulePlainSentence,
} from '../../utils/rewardsEngine';
import {
  createPublicSiteSubmission,
  syncPublicSiteSnapshotToServer,
  syncPublicVouchersForBusiness,
  validatePublicSiteVoucher,
} from '../../server/publicSiteEngine';
import { dzdToCentimes } from '../../utils/money';
import type {
  BusinessCategory,
  BusinessSiteRecord,
  CrmParty,
  RewardLedgerEntry,
  RewardProgram,
  RewardRule,
} from '../../types/index';

const ALL_16_CATEGORIES: BusinessCategory[] = [
  'membership_session',
  'appointment_service',
  'pos_inventory',
  'project_milestone',
  'rental_booking',
  'education_cohort',
  'freelance_solo',
  'trading_commercial',
  'medical_clinic',
  'auto_garage',
  'real_estate',
  'manufacturing_production',
  'legal_accounting',
  'logistics_delivery',
  'construction_contractor',
  'agriculture_farming',
];

describe('Atrium 16-Category Dynamic Rewards Platform', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pin = loginWithPinAction('1234');
    expect(pin.success).toBe(true);
    const posBiz = getGlobalState().businesses.find((b) => b.category === 'pos_inventory');
    if (posBiz) {
      switchBusinessAction(posBiz.id);
    }
  });

  it('covers all 16 business categories in recipes and renders localized EN/FR/AR plain sentences', () => {
    const templateCategories = new Set(REWARD_RECIPE_TEMPLATES.map((t) => t.category));
    for (const cat of ALL_16_CATEGORIES) {
      expect(templateCategories.has(cat)).toBe(true);
    }

    for (const tpl of REWARD_RECIPE_TEMPLATES) {
      const ruleShape = {
        triggerType: tpl.triggerType,
        ruleSpec: tpl.ruleSpec,
        limitsSpec: tpl.ruleSpec.limits,
      };
      const en = renderRulePlainSentence(ruleShape, 'en');
      const fr = renderRulePlainSentence(ruleShape, 'fr');
      const ar = renderRulePlainSentence(ruleShape, 'ar');

      expect(en.length).toBeGreaterThan(10);
      expect(fr.length).toBeGreaterThan(10);
      expect(ar.length).toBeGreaterThan(10);
      expect(en).not.toContain('undefined');
      expect(fr).not.toContain('undefined');
      expect(ar).not.toContain('undefined');
    }

    const posRule: RewardRule = {
      id: 'rule_ast_1',
      accountId: 'acc_1',
      businessId: 'biz_1',
      programId: 'prog_1',
      name: 'POS Points',
      triggerType: 'sale_paid',
      ruleVersion: 1,
      ruleSpec: {
        conditions: { minAmountCentimes: dzdToCentimes(1000) },
        grant: { kind: 'points', mode: 'per_1000_dzd', value: 2, unitValueCentimes: 1000 },
        limits: { expiryDays: 365 },
      },
      limitsSpec: { expiryDays: 365 },
      stackingMode: 'stack',
      priority: 10,
      isActive: true,
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const program: RewardProgram = {
      id: 'prog_1',
      accountId: 'acc_1',
      businessId: 'biz_1',
      categoryContext: 'pos_inventory',
      name: 'POS Loyalty',
      audienceFilter: {},
      scope: 'business',
      crossBranchRedeem: true,
      spentCentimes: 0,
      autoPauseOnBudget: true,
      killSwitchActive: false,
      status: 'active',
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const party: CrmParty = {
      id: 'party_1',
      accountId: 'acc_1',
      businessId: 'biz_1',
      partyKind: 'person',
      preferredLanguage: 'fr',
      displayName: 'Karim Mansouri',
      walletBalanceCentimes: 0,
      loyaltyPoints: 0,
      phoneValid: true,
      consentSms: false,
      consentWhatsapp: false,
      consentEmail: false,
      optOutAll: false,
      tags: [],
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const grants = evaluateRewardRulesForEvent({
      category: 'pos_inventory',
      policy: getDefaultRewardsPolicy('biz_1', 'pos_inventory', 'acc_1'),
      programs: [program],
      rules: [posRule],
      event: {
        eventType: 'sale_paid',
        partyId: party.id,
        amountCentimes: dzdToCentimes(3500),
        excludedCentimes: 0,
        items: [],
        occurredAt: '2026-06-01T12:00:00.000Z',
      },
      party,
    });
    expect(grants).toHaveLength(1);
    expect(grants[0].currencyKind).toBe('points');
    expect(grants[0].units).toBe(6); // floor(3500/1000) * 2 pts
    expect(grants[0].liabilityCentimes).toBe(6000);
  });

  it('computes TVA accurately for pre_tax_discount vs post_tax_tender reward redemptions', () => {
    const lines = [
      { grossDzd: 11900, lineDiscountDzd: 0, taxRatePercent: 19 },
    ];

    // Pre-tax discount reduces taxable base before extracting included 19% TVA
    const preTax = computeTicketTotalsWithRewards({
      lines,
      ticketDiscountPct: 10,
      rewardDiscountDzd: 1000,
      taxDiscountMode: 'pre_tax_discount',
    });
    expect(preTax.ticketDiscountDzd).toBe(1190);
    expect(preTax.rewardDiscountDzd).toBe(1000);
    // Net = 11900 - 1190 - 1000 = 9710 -> TVA = round(971000 * 19 / 119) / 100 = 1550.34
    expect(preTax.totalToPayDzd).toBe(9710);
    expect(preTax.taxAmountDzd).toBe(1550.34);

    // Post-tax tender leaves taxable base (after commercial ticket discount) intact, then pays down total
    const postTax = computeTicketTotalsWithRewards({
      lines,
      ticketDiscountPct: 10,
      rewardDiscountDzd: 1000,
      taxDiscountMode: 'post_tax_tender',
    });
    // Net before tender = 11900 - 1190 = 10710 -> TVA = round(10710 * 19 / 119) = 1710; cash due = 9710
    expect(postTax.taxAmountDzd).toBe(1710);
    expect(postTax.totalToPayDzd).toBe(9710);
  });

  it('runs idempotent earn, budget auto-pause, reserve-commit-reverse lifecycle, overdraft & double-spend blocking', () => {
    const installed = atriumActions.installRewardRecipe('pos_points_cashback');
    expect(installed).not.toBeNull();
    if (!installed) return;

    // Set a tight budget cap on the program so a second earn auto-pauses when exceeding budget
    atriumActions.upsertRewardProgram({
      id: installed.program.id,
      name: installed.program.name,
      budgetCapCentimes: dzdToCentimes(60), // 6 pts max (10 DZD/pt = 60 DZD = 6000 centimes)
      autoPauseOnBudget: true,
    });

    const party = atriumActions.ensurePartyForEntity({
      sourceVertical: 'pos_inventory',
      entityType: 'pos_customer',
      entityId: 'cust_pos_1',
      displayName: 'Nadia Belaid',
      phone: '0551 00 11 22',
    }).party;

    // First sale: 5,000 DZD -> 5 pts (50 DZD liability, within 60 DZD cap)
    const ev1 = atriumActions.emitBusinessRewardEvent({
      eventType: 'sale_paid',
      sourceVertical: 'pos_inventory',
      partyId: party.id,
      amountCentimes: dzdToCentimes(5000),
      sourceRecordType: 'pos_sale',
      sourceRecordId: 'sale_1001',
      idempotencyKey: 'idem_pos_1001',
    });
    expect(ev1?.status).toBe('processed');

    // Duplicate idempotencyKey must NOT double-credit
    atriumActions.emitBusinessRewardEvent({
      eventType: 'sale_paid',
      sourceVertical: 'pos_inventory',
      partyId: party.id,
      amountCentimes: dzdToCentimes(5000),
      sourceRecordType: 'pos_sale',
      sourceRecordId: 'sale_1001',
      idempotencyKey: 'idem_pos_1001',
    });

    let wallet = getGlobalState().rewardWallets.find((w) => w.partyId === party.id)!;
    expect(wallet.pointsBalance).toBe(5);

    // Second sale: 2,000 DZD -> 2 pts would exceed 60 DZD cap (50 + 20 > 60) -> blocked by budget cap
    const ev2 = atriumActions.emitBusinessRewardEvent({
      eventType: 'sale_paid',
      sourceVertical: 'pos_inventory',
      partyId: party.id,
      amountCentimes: dzdToCentimes(2000),
      sourceRecordType: 'pos_sale',
      sourceRecordId: 'sale_1002',
      idempotencyKey: 'idem_pos_1002',
    });
    expect(ev2?.status).toBe('ignored');
    wallet = getGlobalState().rewardWallets.find((w) => w.partyId === party.id)!;
    expect(wallet.pointsBalance).toBe(5);

    // Overdraft attempt: 10 pts > 5 available -> blocked
    const overdraft = atriumActions.reserveRewardRedemption({
      partyId: party.id,
      sourceDocType: 'pos_sale',
      sourceDocId: 'sale_redeem_over',
      points: 10,
    });
    expect(overdraft.ok).toBe(false);
    if (!overdraft.ok) {
      expect(overdraft.errorCode).toBe('INSUFFICIENT_POINTS');
    }

    // Reserve -> Commit -> Reverse lifecycle with single-use voucher
    const voucher = atriumActions.issueRewardVoucher({
      partyId: party.id,
      rewardKind: 'discount_fixed_centimes',
      rewardValue: dzdToCentimes(200),
      codeDisplay: 'VIP200',
      maxUses: 1,
    });

    const res = atriumActions.reserveRewardRedemption({
      partyId: party.id,
      sourceDocType: 'pos_sale',
      sourceDocId: 'sale_redeem_1',
      points: 3,
      voucherId: voucher.id,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.redemption.discountCentimes).toBe(dzdToCentimes(230)); // 3*10 DZD + 200 DZD voucher

    // Concurrent double-spend of same reserved/used single-use voucher must fail
    const doubleSpend = atriumActions.reserveRewardRedemption({
      partyId: party.id,
      sourceDocType: 'pos_sale',
      sourceDocId: 'sale_redeem_2',
      voucherId: voucher.id,
    });
    expect(doubleSpend.ok).toBe(false);
    if (!doubleSpend.ok) {
      expect(doubleSpend.errorCode).toBe('VOUCHER_UNAVAILABLE');
    }

    // Commit
    const committed = atriumActions.commitRewardRedemption(res.redemption.id);
    expect(committed?.status).toBe('committed');
    wallet = getGlobalState().rewardWallets.find((w) => w.partyId === party.id)!;
    expect(wallet.pointsBalance).toBe(2);
    expect(wallet.reservedPoints).toBe(0);

    // SCF postings helper balanced check
    const scfLines = buildRewardScfPostingDraft({
      kind: 'redeem',
      amountCentimes: dzdToCentimes(30),
      policy: atriumActions.getRewardsPolicyForContext(),
      reference: 'sale_redeem_1',
    });
    expect(scfLines).toHaveLength(2);
    expect(scfLines[0].debitCentimes).toBe(scfLines[1].creditCentimes);

    // Reverse committed redemption restores points and voucher availability
    const reversed = atriumActions.reverseRewardRedemption(res.redemption.id, 'Customer refund');
    expect(reversed).toBe(true);
    wallet = getGlobalState().rewardWallets.find((w) => w.partyId === party.id)!;
    expect(wallet.pointsBalance).toBe(5);
    const voucherAfterRev = getGlobalState().rewardVouchers.find((v) => v.id === voucher.id)!;
    expect(voucherAfterRev.status).toBe('active');
    expect(voucherAfterRev.usedCount).toBe(0);
  });

  it('enforces compliance locks on Medical & Legal verticals and excludes fiduciary shares (Chifa, Deposits, COD)', () => {
    expect(isRegulatedRewardCategory('medical_clinic')).toBe(true);
    expect(isRegulatedRewardCategory('legal_accounting')).toBe(true);
    expect(isRegulatedRewardCategory('pos_inventory')).toBe(false);

    const medBiz = getGlobalState().businesses.find((b) => b.category === 'medical_clinic');
    expect(medBiz).toBeTruthy();
    if (medBiz) switchBusinessAction(medBiz.id);

    // Locked by default
    const lockedPolicy = atriumActions.getRewardsPolicyForContext();
    expect(isRewardsActiveForBusiness('medical_clinic', lockedPolicy)).toBe(false);
    expect(atriumActions.installRewardRecipe('medical_regulated_template')).toBeNull();

    // Unlocking without attestation must throw
    expect(() =>
      atriumActions.upsertRewardPolicy({
        isEnabled: true,
        regulatedVerticalUnlocked: true,
        regulatedUnlockAttestation: '',
      })
    ).toThrow('COMPLIANCE_ATTESTATION_REQUIRED');

    // Unlocking with written adviser attestation succeeds
    const unlockedPolicy = atriumActions.upsertRewardPolicy({
      isEnabled: true,
      regulatedVerticalUnlocked: true,
      regulatedUnlockAttestation: 'CNOM adviser clearance #DZ-2026-44',
    });
    expect(isRewardsActiveForBusiness('medical_clinic', unlockedPolicy)).toBe(true);

    const patient = atriumActions.ensurePartyForEntity({
      sourceVertical: 'medical_clinic',
      entityType: 'patient',
      entityId: 'pat_chifa_1',
      displayName: 'Samir Khelifi',
      phone: '0770 11 22 33',
    }).party;
    const medProg = atriumActions.upsertRewardProgram({
      name: 'Preventive Recall Credit',
      categoryContext: 'medical_clinic',
    });
    atriumActions.upsertRewardRule({
      programId: medProg.id,
      name: '10% on non-Chifa copay',
      triggerType: 'appointment_completed',
      ruleSpec: {
        conditions: { minAmountCentimes: 0 },
        grant: { kind: 'credit_centimes', mode: 'percent_of_spend', value: 10, unitValueCentimes: 1 },
        limits: {},
      },
    });

    // Consultation 3,500 DZD total with 2,800 DZD Chifa excluded -> credit only on 700 DZD copay = 70 DZD
    atriumActions.emitBusinessRewardEvent({
      eventType: 'appointment_completed',
      sourceVertical: 'medical_clinic',
      partyId: patient.id,
      amountCentimes: dzdToCentimes(3500),
      excludedCentimes: dzdToCentimes(2800),
      sourceRecordType: 'medical_consultation',
      sourceRecordId: 'cons_1',
      idempotencyKey: 'idem_med_chifa_1',
    });
    const medWallet = getGlobalState().rewardWallets.find((w) => w.partyId === patient.id)!;
    expect(medWallet.rewardCreditCentimes).toBe(dzdToCentimes(70));

    // Legal vertical also locked by default
    const legalBiz = getGlobalState().businesses.find((b) => b.category === 'legal_accounting');
    if (legalBiz) {
      switchBusinessAction(legalBiz.id);
      expect(isRewardsActiveForBusiness('legal_accounting', atriumActions.getRewardsPolicyForContext())).toBe(false);
    }

    // Rental security deposit exclusion
    const rentalBiz = getGlobalState().businesses.find((b) => b.category === 'rental_booking');
    if (rentalBiz) {
      switchBusinessAction(rentalBiz.id);
      atriumActions.installRewardRecipe('rental_repeat_credit'); // 3% credit over 5,000 DZD
      const renter = atriumActions.ensurePartyForEntity({
        sourceVertical: 'rental_booking',
        entityType: 'renter',
        entityId: 'renter_dep_1',
        displayName: 'Youssef Hamdi',
        phone: '0662 44 55 66',
      }).party;
      // 20,000 DZD total settled including 10,000 DZD security deposit excluded -> 3% of 10,000 = 300 DZD
      atriumActions.emitBusinessRewardEvent({
        eventType: 'rental_settled',
        sourceVertical: 'rental_booking',
        partyId: renter.id,
        amountCentimes: dzdToCentimes(20000),
        excludedCentimes: dzdToCentimes(10000),
        sourceRecordType: 'rental_booking',
        sourceRecordId: 'rent_1',
        idempotencyKey: 'idem_rent_dep_1',
      });
      const rentWallet = getGlobalState().rewardWallets.find((w) => w.partyId === renter.id)!;
      expect(rentWallet.rewardCreditCentimes).toBe(dzdToCentimes(300));
    }

    // Logistics COD principal exclusion
    const logBiz = getGlobalState().businesses.find((b) => b.category === 'logistics_delivery');
    if (logBiz) {
      switchBusinessAction(logBiz.id);
      atriumActions.installRewardRecipe('logistics_merchant_tier'); // 1 pt / 1,000 DZD shipping fee
      const merchant = atriumActions.ensurePartyForEntity({
        sourceVertical: 'logistics_delivery',
        entityType: 'merchant',
        entityId: 'merch_cod_1',
        displayName: 'Electro Dzair',
        phone: '0555 88 99 00',
      }).party;
      // 18,000 DZD COD parcel + 2,000 DZD delivery fee; 18,000 DZD COD excluded -> 2 pts only
      atriumActions.emitBusinessRewardEvent({
        eventType: 'shipment_settled_tier',
        sourceVertical: 'logistics_delivery',
        partyId: merchant.id,
        amountCentimes: dzdToCentimes(20000),
        excludedCentimes: dzdToCentimes(18000),
        sourceRecordType: 'logistics_parcel',
        sourceRecordId: 'parcel_1',
        idempotencyKey: 'idem_log_cod_1',
      });
      const logWallet = getGlobalState().rewardWallets.find((w) => w.partyId === merchant.id)!;
      expect(logWallet.pointsBalance).toBe(2);
    }
  });

  it('enforces manual grant PIN, daily staff cap, dual-control approval queue, atomic CRM merge, and expiry notification gate', () => {
    atriumActions.upsertRewardPolicy({
      manualGrantPinRequired: true,
      manualGrantApprovalThresholdCentimes: dzdToCentimes(2000),
      staffDailyGrantCapCentimes: dzdToCentimes(5000),
      blockSilentExpiry: true,
      expiryNoticeDays: 14,
    });

    const src = atriumActions.ensurePartyForEntity({
      sourceVertical: 'pos_inventory',
      entityType: 'pos_customer',
      entityId: 'merge_src',
      displayName: 'Meriem Duplicate',
      phone: '0559 12 34 56',
    }).party;
    const tgt = atriumActions.ensurePartyForEntity({
      sourceVertical: 'pos_inventory',
      entityType: 'pos_customer',
      entityId: 'merge_tgt',
      displayName: 'Meriem Main',
      phone: '+213559123456',
    }).party;

    // Wrong PIN rejected
    const badPin = atriumActions.manualRewardGrant({
      partyId: src.id,
      grantKind: 'reward_credit',
      amountDzd: 500,
      reasonCode: 'goodwill',
      pinCode: '9999',
    });
    expect(badPin.ok).toBe(false);
    expect(badPin.errorCode).toBe('PIN_REQUIRED');

    // Valid PIN under threshold grants immediately
    const okGrant = atriumActions.manualRewardGrant({
      partyId: src.id,
      grantKind: 'reward_credit',
      amountDzd: 1000,
      reasonCode: 'goodwill',
      pinCode: '1234',
    });
    expect(okGrant.ok).toBe(true);
    expect(okGrant.status).toBe('granted');

    // Grant also prepaid avoir separately
    const avoirGrant = atriumActions.manualRewardGrant({
      partyId: src.id,
      grantKind: 'prepaid_avoir',
      amountDzd: 1500,
      reasonCode: 'cash_deposit',
      pinCode: '1234',
    });
    expect(avoirGrant.ok).toBe(true);
    expect(avoirGrant.status).toBe('granted');

    // Grant >= threshold (2,000 DZD) routes to dual-control pending_approval
    const approvalGrant = atriumActions.manualRewardGrant({
      partyId: tgt.id,
      grantKind: 'reward_credit',
      amountDzd: 2500,
      reasonCode: 'vip_compensation',
      pinCode: '1234',
    });
    expect(approvalGrant.ok).toBe(true);
    expect(approvalGrant.status).toBe('pending_approval');
    expect(approvalGrant.approvalRequest?.actionScope).toBe('reward_manual_grant');

    // Over staffDailyGrantCapCentimes (5,000 DZD: already 1,000 DZD today, requesting +4,500 DZD) rejected
    const capBlocked = atriumActions.manualRewardGrant({
      partyId: tgt.id,
      grantKind: 'reward_credit',
      amountDzd: 4500,
      reasonCode: 'vip_compensation',
      pinCode: '1234',
    });
    expect(capBlocked.ok).toBe(false);
    expect(capBlocked.errorCode).toBe('STAFF_DAILY_CAP_EXCEEDED');

    // Merge src -> tgt transfers prepaid avoir and reward credit atomically
    const mergeRes = atriumActions.mergeCrmParties(src.id, tgt.id, 'Consolidated customer wallet');
    expect(mergeRes.ok).toBe(true);
    const mergedWallet = getGlobalState().rewardWallets.find((w) => w.partyId === tgt.id)!;
    expect(mergedWallet.rewardCreditCentimes).toBe(dzdToCentimes(1000));
    expect(mergedWallet.prepaidAvoirCentimes).toBe(dzdToCentimes(1500));
    expect(
      getGlobalState().rewardLedgerEntries.some(
        (l) => l.partyId === tgt.id && l.entryType === 'merge_transfer'
      )
    ).toBe(true);

    // Expiry pre-notification gate: cannot expire silently before notice
    const soonLot: Pick<RewardLedgerEntry, 'remainingUnits' | 'expiresAt' | 'notificationSentAt'> = {
      remainingUnits: dzdToCentimes(500),
      expiresAt: '2026-06-10T00:00:00.000Z',
    };
    const policy = atriumActions.getRewardsPolicyForContext();
    expect(canExpireLedgerLot(soonLot, policy, '2026-06-12T00:00:00.000Z')).toBe(false);
    expect(
      canExpireLedgerLot(
        { ...soonLot, notificationSentAt: '2026-06-01T00:00:00.000Z' },
        policy,
        '2026-06-12T00:00:00.000Z'
      )
    ).toBe(true);

    // Earn an expiring lot within the 14-day expiryNoticeDays window and verify notification dispatch
    const expProg = atriumActions.upsertRewardProgram({ name: 'Short Window Promo' });
    atriumActions.upsertRewardRule({
      programId: expProg.id,
      name: 'Short Expiry Points',
      triggerType: 'sale_paid',
      ruleSpec: {
        conditions: { minAmountCentimes: 0 },
        grant: { kind: 'points', mode: 'fixed', value: 10, unitValueCentimes: 1000 },
        limits: { expiryDays: 5 },
      },
    });
    atriumActions.emitBusinessRewardEvent({
      eventType: 'sale_paid',
      sourceVertical: 'pos_inventory',
      partyId: tgt.id,
      amountCentimes: dzdToCentimes(1000),
      sourceRecordType: 'pos_sale',
      sourceRecordId: 'sale_exp_1',
      idempotencyKey: 'idem_exp_notif_1',
    });

    const sent = atriumActions.processRewardExpiryNotifications();
    expect(sent.notifiedLots).toBe(1);
    expect(sent.notifiedParties).toBe(1);
    expect(
      getGlobalState().rewardLedgerEntries.some(
        (l) => l.partyId === tgt.id && Boolean(l.notificationSentAt)
      )
    ).toBe(true);
    const batch = atriumActions.processRewardExpiryBatch();
    expect(batch.expiredCount).toBe(0);
  });

  it('validates vouchers on public website checkouts, applies server discounts, and blocks voucher reuse', () => {
    const biz = getGlobalState().businesses.find((b) => b.category === 'pos_inventory')!;
    const site: BusinessSiteRecord = {
      id: 'site_test_pos_1',
      accountId: biz.accountId,
      businessId: biz.id,
      context: 'pos_inventory',
      slug: 'boutique-el-bahdja',
      slugHistory: [],
      status: 'published',
      templateKey: 'modern',
      defaultLang: 'fr',
      draftContent: {
        heroTitleFr: 'Boutique El Bahdja',
        heroTitleAr: 'متجر البهجة',
        heroSubtitleFr: 'Livraison 58 wilayas',
        heroSubtitleAr: 'توصيل لجميع الولايات',
        aboutFr: 'Boutique café',
        aboutAr: 'متجر القهوة',
        ctaLabelFr: 'Commander',
        ctaLabelAr: 'اطلب الآن',
        accentHex: '#C9461F',
        fontPreset: 'clean',
        showPrices: true,
        allowWhatsappDirect: true,
        showHoursSection: false,
        showShowcaseSection: false,
      },
      draftUpdatedAt: new Date().toISOString(),
      catalogItems: [
        {
          id: 'cat_item_1',
          siteId: 'site_test_pos_1',
          businessId: biz.id,
          sourceTable: 'products',
          sourceId: 'prod_1',
          itemKind: 'product',
          titleFr: 'Coffret Café Premium',
          titleAr: 'علبة قهوة فاخرة',
          priceCentimes: dzdToCentimes(3000),
          priceOnRequest: false,
          currency: 'DZD',
          stockQty: 20,
          available: true,
          isVisible: true,
          sortOrder: 1,
          updatedAt: new Date().toISOString(),
        },
      ],
      showcaseItems: [],
      versions: [],
      settings: {
        siteId: 'site_test_pos_1',
        businessId: biz.id,
        languages: ['fr', 'ar'],
        whatsapp: '0550123456',
        phone: '0550123456',
        email: 'shop@elbahdja.dz',
        addressFr: 'Alger Centre',
        addressAr: 'الجزائر الوسطى',
        wilayaCode: 16,
        paymentOptions: { cod: true, pickupCash: true, ccpBaridimobInfo: false },
        shippingOptions: { pickup: true, localDelivery: true, wilayaCourier: true },
        wilayaDeliveryFees: { '16': dzdToCentimes(400) },
        hours: {},
        afterSubmitMessageFr: 'Merci !',
        afterSubmitMessageAr: 'شكراً!',
      },
      analytics: {
        views: 0,
        shares: 0,
        whatsappClicks: 0,
        callClicks: 0,
        submissions: 0,
        utmSources: {},
      },
      updatedAt: new Date().toISOString(),
    };
    syncPublicSiteSnapshotToServer(site);

    const voucher = atriumActions.issueRewardVoucher({
      rewardKind: 'discount_fixed_centimes',
      rewardValue: dzdToCentimes(500),
      codeDisplay: 'WEB500',
      maxUses: 1,
      expiryDays: 30,
    });
    const syncedCount = syncPublicVouchersForBusiness(biz.id, [voucher]);
    expect(syncedCount).toBe(1);

    const preview = validatePublicSiteVoucher(site.slug, 'web500', dzdToCentimes(3000));
    expect(preview.ok).toBe(true);
    if (preview.ok) {
      expect(preview.discountCentimes).toBe(dzdToCentimes(500));
    }

    const subRes = createPublicSiteSubmission(site.slug, {
      customerName: 'Sofiane Kaci',
      customerPhone: '0552334455',
      deliveryMode: 'pickup',
      paymentMethod: 'cod',
      items: [{ catalogItemId: 'cat_item_1', quantity: 1 }],
      voucherCode: 'WEB500',
      consentGiven: true,
    });
    expect(subRes.ok).toBe(true);
    if (subRes.ok) {
      expect(subRes.submission.computedSubtotalCentimes).toBe(dzdToCentimes(3000));
      expect(subRes.submission.computedTotalCentimes).toBe(dzdToCentimes(2500));
      expect(subRes.submission.payload.voucherCode).toBe('WEB500');
      expect(subRes.submission.payload.voucherDiscountCentimes).toBe(dzdToCentimes(500));
    }

    // Reusing the same single-use voucher on a second submission must be rejected
    const secondSub = createPublicSiteSubmission(site.slug, {
      customerName: 'Amine Ziani',
      customerPhone: '0553667788',
      deliveryMode: 'pickup',
      paymentMethod: 'cod',
      items: [{ catalogItemId: 'cat_item_1', quantity: 1 }],
      voucherCode: 'WEB500',
      consentGiven: true,
    });
    expect(secondSub.ok).toBe(false);
    if (!secondSub.ok) {
      expect(secondSub.error).toBe('VOUCHER_ALREADY_USED');
    }
  });

  it('deducts WMS product stock on free_item voucher commit, blocks when out of stock, and restores on reversal', () => {
    const prod = atriumActions.addProduct({
      name: 'Gourde Atrium Gift',
      description: 'Cadeau fidélité',
      sku: 'GIFT-GOURDE-1',
      category: 'Other',
      price: { amount: 1500, currency: 'DZD' },
      cost: { amount: 700, currency: 'DZD' },
      taxRate: 19,
      stockQuantity: 1,
      reorderLevel: 0,
      unit: 'u',
      isActive: true,
      isPinned: false,
    });
    const party = atriumActions.ensurePartyForEntity({
      sourceVertical: 'pos_inventory',
      entityType: 'pos_customer',
      entityId: 'cust_gift_1',
      displayName: 'Lina Amrani',
      phone: '0554112233',
    }).party;

    const freeVoucher = atriumActions.issueRewardVoucher({
      partyId: party.id,
      rewardKind: 'free_item',
      rewardValue: dzdToCentimes(1500),
      targetItemId: prod.id,
      codeDisplay: 'FREEGIFT1',
      maxUses: 2,
    });

    // Reserve & commit consumes 1 unit from WMS product stock
    const res1 = atriumActions.reserveRewardRedemption({
      partyId: party.id,
      sourceDocType: 'pos_sale',
      sourceDocId: 'sale_gift_1',
      voucherId: freeVoucher.id,
    });
    expect(res1.ok).toBe(true);
    if (!res1.ok) return;

    const committed1 = atriumActions.commitRewardRedemption(res1.redemption.id);
    expect(committed1?.status).toBe('committed');
    expect(getGlobalState().products.find((p) => p.id === prod.id)?.stockQuantity).toBe(0);

    // Second attempt when stock is 0 under default 'block' policy must block commit without burning voucher
    atriumActions.setWmsNegativeStockPolicy('block');
    const res2 = atriumActions.reserveRewardRedemption({
      partyId: party.id,
      sourceDocType: 'pos_sale',
      sourceDocId: 'sale_gift_2',
      voucherId: freeVoucher.id,
    });
    expect(res2.ok).toBe(true);
    if (res2.ok) {
      const committed2 = atriumActions.commitRewardRedemption(res2.redemption.id);
      expect(committed2).toBeNull();
      expect(
        getGlobalState().rewardVouchers.find((v) => v.id === freeVoucher.id)?.usedCount
      ).toBe(1);
    }

    // Reversing first committed free_item redemption restores stock back to 1
    const reversed = atriumActions.reverseRewardRedemption(res1.redemption.id, 'Gift returned');
    expect(reversed).toBe(true);
    expect(getGlobalState().products.find((p) => p.id === prod.id)?.stockQuantity).toBe(1);
  });

  it('runs expiry cycle after notice, syncs CrmParty points, and posts balanced SCF breakage (758000)', () => {
    const tgt = atriumActions.ensurePartyForEntity({
      sourceVertical: 'pos_inventory',
      entityType: 'pos_customer',
      entityId: 'cust_breakage_1',
      displayName: 'Samir Boudiaf',
      phone: '0555998877',
    }).party;

    const expProg = atriumActions.upsertRewardProgram({
      name: 'Breakage Expiry Club',
      categoryContext: 'pos_inventory',
      status: 'active',
    });
    atriumActions.upsertRewardRule({
      programId: expProg.id,
      name: 'Already Expired Lot Rule',
      triggerType: 'sale_paid',
      ruleSpec: {
        conditions: { minAmountCentimes: 0 },
        grant: { kind: 'points', mode: 'fixed', value: 10, unitValueCentimes: 1000 },
        limits: { expiryDays: 1 },
      },
    });

    atriumActions.emitBusinessRewardEvent({
      eventType: 'sale_paid',
      sourceVertical: 'pos_inventory',
      partyId: tgt.id,
      amountCentimes: dzdToCentimes(1000),
      sourceRecordType: 'pos_sale',
      sourceRecordId: 'sale_brk_1',
      idempotencyKey: 'idem_brk_1',
      occurredAt: new Date(Date.now() - 10 * 86_400_000).toISOString(),
    });

    // Notice not yet sent -> blockSilentExpiry prevents expiration
    const blockedBatch = atriumActions.processRewardExpiryBatch();
    expect(blockedBatch.expiredCount).toBe(0);

    // Send expiry notification -> marks notificationSentAt
    const sent = atriumActions.processRewardExpiryNotifications();
    expect(sent.notifiedLots).toBe(1);

    // Now expiry batch after the 24h notice grace window expires the 10-point lot (100 DZD = 10,000 centimes breakage) and syncs CrmParty
    const afterNoticeIso = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const processed = atriumActions.processRewardExpiryBatch(afterNoticeIso);
    expect(processed.expiredCount).toBe(1);
    expect(processed.breakageCentimes).toBe(10000);
    expect(getGlobalState().crmParties.find((p) => p.id === tgt.id)?.loyaltyPoints).toBe(0);
    expect(
      getGlobalState().journalEntries.some(
        (j) =>
          j.idempotencyKey?.startsWith('scf_rew_breakage_') &&
          j.lines.some((l) => l.accountCode === '758000' && l.creditCentimes === 10000)
      )
    ).toBe(true);
  });
});
