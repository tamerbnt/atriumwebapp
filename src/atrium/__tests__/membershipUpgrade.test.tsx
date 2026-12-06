import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INITIAL_PLANS } from '../../services/seedData';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  setLanguageAction,
  switchBusinessAction,
  useAtriumStore,
} from '../../services/store';
import { GuideController, getGuidePersistedCompletion } from '../../guide/guideStore';
import {
  evaluateAppOpenUpgradeTrigger,
  isGuideTourBlockingUpgrade,
  MEMBERSHIP_TIER_HEX,
  resolveMembershipUpgradeContext,
} from '../../utils/membershipUpgradeContext';
import { SidebarMembershipCard } from '../../components/layout/SidebarMembershipCard';
import { DesktopUpgradeModal } from '../../components/modals/DesktopUpgradeModal';
import { Sidebar } from '../../components/layout/Sidebar';
import type { AccountSubscription } from '../../types/index';

function getStoreActions() {
  let storeActions: ReturnType<typeof useAtriumStore> | null = null;
  const Probe: React.FC = () => {
    storeActions = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  return storeActions!;
}

function makeMockStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
  };
}

describe('Membership-Aware Upgrade Modal, V7 Sidebar Card & Post-Guide Launch Orchestrator', () => {
  const prevLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;

  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = makeMockStorage() as Storage;
    atriumActions.resetAllData();
    loginWithPinAction('1234');
    setLanguageAction('en');
  });

  afterEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = prevLocalStorage;
  });

  it('resolves all 5 membership states and expired/grace with accurate targets, colors, and auto-open flags', () => {
    const state = getGlobalState();

    // 1. Free Web -> recommends Pro, auto-opens
    const freeCtx = resolveMembershipUpgradeContext({
      subscription: {
        id: 'sub_free',
        accountId: state.account.id,
        planId: 'plan_free_web',
        status: 'active',
        isLifetime: true,
        plan: INITIAL_PLANS[0],
      },
      businesses: state.businesses.slice(0, 1),
      branches: state.branches.slice(0, 1),
      devices: state.devices.slice(0, 1),
      staff: state.staff.slice(0, 3),
      category: 'auto_garage',
      reason: 'app_open',
      language: 'en',
    });
    expect(freeCtx.currentTier).toBe('free');
    expect(freeCtx.recommendedTier).toBe('pro');
    expect(freeCtx.shouldAutoOpenOnLaunch).toBe(true);
    expect(freeCtx.accentHex).toBe(MEMBERSHIP_TIER_HEX.pro);
    expect(freeCtx.sentence.toLowerCase()).toContain('garage');

    // 2. Trial -> recommends Pro, shows days remaining, auto-opens
    const futureTrial = new Date(Date.now() + 9 * 24 * 60 * 60 * 1000).toISOString();
    const trialCtx = resolveMembershipUpgradeContext({
      subscription: {
        id: 'sub_trial',
        accountId: state.account.id,
        planId: 'plan_pro',
        status: 'trial',
        isLifetime: false,
        trialEndsAt: futureTrial,
        plan: INITIAL_PLANS[2],
      },
      businesses: state.businesses.slice(0, 1),
      branches: state.branches.slice(0, 1),
      devices: state.devices,
      staff: state.staff,
      category: 'medical_clinic',
      reason: 'app_open',
      language: 'fr',
    });
    expect(trialCtx.currentTier).toBe('trial');
    expect(trialCtx.trialDaysRemaining).toBeGreaterThanOrEqual(8);
    expect(trialCtx.recommendedTier).toBe('pro');
    expect(trialCtx.shouldAutoOpenOnLaunch).toBe(true);
    expect(trialCtx.sentence).toContain('clinique');

    // 3. Starter -> steps up to Pro, auto-opens
    const starterCtx = resolveMembershipUpgradeContext({
      subscription: {
        id: 'sub_starter',
        accountId: state.account.id,
        planId: 'plan_starter',
        status: 'active',
        isLifetime: true,
        plan: INITIAL_PLANS[1],
      },
      businesses: state.businesses.slice(0, 1),
      branches: state.branches.slice(0, 2),
      devices: state.devices,
      staff: state.staff,
      category: 'pos_inventory',
      reason: 'app_open',
      language: 'en',
    });
    expect(starterCtx.currentTier).toBe('starter');
    expect(starterCtx.recommendedTier).toBe('pro');
    expect(starterCtx.shouldAutoOpenOnLaunch).toBe(true);
    expect(starterCtx.headlineAccentWord).toBe('PRO');

    // 4. Pro -> steps up to Enterprise, auto-opens
    const proCtx = resolveMembershipUpgradeContext({
      subscription: {
        id: 'sub_pro',
        accountId: state.account.id,
        planId: 'plan_pro',
        status: 'active',
        isLifetime: true,
        plan: INITIAL_PLANS[2],
      },
      businesses: state.businesses.slice(0, 2),
      branches: state.branches.slice(0, 3),
      devices: state.devices,
      staff: state.staff,
      category: 'membership_session',
      reason: 'app_open',
      language: 'en',
    });
    expect(proCtx.currentTier).toBe('pro');
    expect(proCtx.recommendedTier).toBe('enterprise');
    expect(proCtx.shouldAutoOpenOnLaunch).toBe(true);
    expect(proCtx.headlineAccentWord).toBe('ENTERPRISE');
    expect(proCtx.accentHex).toBe(MEMBERSHIP_TIER_HEX.enterprise);

    // 5. Active Perpetual Enterprise -> suppresses auto-open, openable manually
    const entCtx = resolveMembershipUpgradeContext({
      subscription: {
        id: 'sub_ent',
        accountId: state.account.id,
        planId: 'plan_enterprise',
        status: 'active',
        isLifetime: true,
        plan: INITIAL_PLANS[3],
      },
      businesses: state.businesses,
      branches: state.branches,
      devices: state.devices,
      staff: state.staff,
      category: 'legal_accounting',
      reason: 'app_open',
      language: 'ar',
    });
    expect(entCtx.currentTier).toBe('enterprise');
    expect(entCtx.recommendedTier).toBeNull();
    expect(entCtx.shouldAutoOpenOnLaunch).toBe(false);
    expect(entCtx.isPerpetualTopTier).toBe(true);

    // 6. Expired / Grace -> coral alert accent, auto-opens
    const expiredSub: AccountSubscription = {
      id: 'sub_exp',
      accountId: state.account.id,
      planId: 'plan_pro',
      status: 'expired',
      isLifetime: false,
      plan: INITIAL_PLANS[2],
    };
    const expiredCtx = resolveMembershipUpgradeContext({
      subscription: expiredSub,
      businesses: state.businesses,
      branches: state.branches,
      devices: state.devices,
      staff: state.staff,
      category: 'agriculture_farming',
      reason: 'app_open',
      language: 'fr',
    });
    expect(expiredCtx.isExpiredOrGrace).toBe(true);
    expect(expiredCtx.shouldAutoOpenOnLaunch).toBe(true);
    expect(expiredCtx.accentHex).toBe(MEMBERSHIP_TIER_HEX.alert);
  });

  it('defers app-open upgrade modal during first-run guide and fires right after tour finish or skip', () => {
    const scope = {
      accountId: 'acc_test',
      businessId: 'biz_test',
      category: 'membership_session',
      role: 'owner',
    };
    const ctrl = new GuideController();
    const permState = {
      currentUser: getGlobalState().currentUser,
      businessId: scope.businessId,
    };

    // Initial first visit: before guide pack loads (mode = 'closed', nothing persisted yet)
    const beforeLoadPersisted = getGuidePersistedCompletion(scope);
    expect(beforeLoadPersisted.isFirstRunDoneOrSkipped).toBe(false);
    expect(
      isGuideTourBlockingUpgrade({
        guideMode: ctrl.getSnapshot().mode,
        hasCompletedTourInMemory: ctrl.getSnapshot().hasCompletedTour,
        isFirstRunDoneOrSkippedInStorage: beforeLoadPersisted.isFirstRunDoneOrSkipped,
      })
    ).toBe(true);

    // Guide auto-boots into 'tour'
    ctrl.syncContext(
      {
        ...scope,
        language: 'fr',
        permState,
      },
      true
    );
    expect(ctrl.getSnapshot().mode).toBe('tour');

    const duringTourDecision = evaluateAppOpenUpgradeTrigger({
      isAuthenticated: true,
      isIntroActive: false,
      showPowerOnboarding: false,
      isOnboardingOpen: false,
      hasVerifyParamToken: false,
      hasConcurrencyConflicts: false,
      hasOtherOpenModal: false,
      alreadyAutoOpenedThisLaunch: false,
      guideMode: ctrl.getSnapshot().mode,
      hasCompletedTourInMemory: ctrl.getSnapshot().hasCompletedTour,
      isFirstRunDoneOrSkippedInStorage: getGuidePersistedCompletion(scope).isFirstRunDoneOrSkipped,
      shouldAutoOpenForPlan: true,
    });
    expect(duringTourDecision).toEqual({ action: 'wait', reason: 'deferred_for_guide' });

    // User skips or finishes the tour -> guide moves to 'explore', persisted flag written
    ctrl.skipTour();
    expect(ctrl.getSnapshot().mode).toBe('explore');
    expect(ctrl.getSnapshot().hasCompletedTour).toBe(true);
    expect(getGuidePersistedCompletion(scope).isFirstRunDoneOrSkipped).toBe(true);

    const postTourDecision = evaluateAppOpenUpgradeTrigger({
      isAuthenticated: true,
      isIntroActive: false,
      showPowerOnboarding: false,
      isOnboardingOpen: false,
      hasVerifyParamToken: false,
      hasConcurrencyConflicts: false,
      hasOtherOpenModal: false,
      alreadyAutoOpenedThisLaunch: false,
      guideMode: ctrl.getSnapshot().mode,
      hasCompletedTourInMemory: ctrl.getSnapshot().hasCompletedTour,
      isFirstRunDoneOrSkippedInStorage: getGuidePersistedCompletion(scope).isFirstRunDoneOrSkipped,
      shouldAutoOpenForPlan: true,
    });
    expect(postTourDecision).toEqual({ action: 'open', reason: 'app_open' });

    // Once auto-opened for this launch, it does not repeat
    const repeatDecision = evaluateAppOpenUpgradeTrigger({
      isAuthenticated: true,
      isIntroActive: false,
      showPowerOnboarding: false,
      isOnboardingOpen: false,
      hasVerifyParamToken: false,
      hasConcurrencyConflicts: false,
      hasOtherOpenModal: false,
      alreadyAutoOpenedThisLaunch: true,
      guideMode: 'closed',
      hasCompletedTourInMemory: true,
      isFirstRunDoneOrSkippedInStorage: true,
      shouldAutoOpenForPlan: true,
    });
    expect(repeatDecision).toEqual({ action: 'skip', reason: 'already_opened_this_launch' });

    // Returning visit on active perpetual Enterprise stays skipped
    const enterpriseReturningDecision = evaluateAppOpenUpgradeTrigger({
      isAuthenticated: true,
      isIntroActive: false,
      showPowerOnboarding: false,
      isOnboardingOpen: false,
      hasVerifyParamToken: false,
      hasConcurrencyConflicts: false,
      hasOtherOpenModal: false,
      alreadyAutoOpenedThisLaunch: false,
      guideMode: 'closed',
      hasCompletedTourInMemory: true,
      isFirstRunDoneOrSkippedInStorage: true,
      shouldAutoOpenForPlan: false,
    });
    expect(enterpriseReturningDecision).toEqual({ action: 'skip', reason: 'top_tier_enterprise' });
  });

  it('transforms SidebarMembershipCard from Free Web promo to Active Tier Status Card upon voucher redemption', () => {
    const actions = getStoreActions();

    // Free Web initial state
    const freeCardHtml = renderToStaticMarkup(<SidebarMembershipCard />);
    expect(freeCardHtml).toContain('data-membership-card-wrap="true"');
    expect(freeCardHtml).toContain('data-membership-card="true"');
    expect(freeCardHtml).toContain('data-membership-tier="free"');
    expect(freeCardHtml).toContain('FREE WEB');
    expect(freeCardHtml).toContain('ATRIUM');
    expect(freeCardHtml).toContain('PRO');
    expect(freeCardHtml).toContain('h-[128px]');
    expect(freeCardHtml).not.toContain('!rounded-full');

    // Redeem Pro perpetual voucher
    const res = actions.redeemVoucher('ATR-PRO-LIFE-E5F6-G7H8');
    expect(res.success).toBe(true);

    const proCardHtml = renderToStaticMarkup(<SidebarMembershipCard />);
    expect(proCardHtml).toContain('data-membership-tier="pro"');
    expect(proCardHtml).toContain('ENTERPRISE');
    expect(proCardHtml).toContain('LIFETIME');

    // Redeem Enterprise perpetual voucher
    const entRes = actions.redeemVoucher('ATR-ENTERPRISE-LIFE-9988-7766');
    expect(entRes.success).toBe(true);

    const entCardHtml = renderToStaticMarkup(<SidebarMembershipCard />);
    expect(entCardHtml).toContain('data-membership-tier="enterprise"');
    expect(entCardHtml).toContain('ENTERPRISE');
    expect(entCardHtml).toContain('Unlimited scale');
  });

  it('renders DesktopUpgradeModal with Variation 3 dark obsidian halo, RTL Arabic copy, and quota alerts', () => {
    const actions = getStoreActions();
    const gymBiz = getGlobalState().businesses.find((b) => b.category === 'membership_session');
    if (gymBiz) switchBusinessAction(gymBiz.id);

    // Branch limit alert in French
    setLanguageAction('fr');
    const frBranchHtml = renderToStaticMarkup(
      <DesktopUpgradeModal isOpen onClose={() => {}} reason="branch_limit" />
    );
    expect(frBranchHtml).toContain('role="dialog"');
    expect(frBranchHtml).toContain('aria-modal="true"');
    expect(frBranchHtml).toContain('data-upgrade-modal="true"');
    expect(frBranchHtml).toContain('background-color:#100D0B');
    expect(frBranchHtml).toContain('ATRIUM');
    expect(frBranchHtml).toContain('PRO');
    expect(frBranchHtml).toContain(MEMBERSHIP_TIER_HEX.alert);
    expect(frBranchHtml).toContain('Voir les plans et activer une clé');

    // Arabic RTL rendering after upgrading to Pro
    actions.redeemVoucher('ATR-PRO-LIFE-E5F6-G7H8');
    setLanguageAction('ar');
    const arProHtml = renderToStaticMarkup(
      <DesktopUpgradeModal isOpen onClose={() => {}} reason="app_open" />
    );
    expect(arProHtml).toContain('dir="rtl"');
    expect(arProHtml).toContain('أتريوم');
    expect(arProHtml).toContain('ENTERPRISE');
    expect(arProHtml).toContain('data-current-tier="pro"');
    expect(arProHtml).toContain('data-target-tier="enterprise"');

    // Full Sidebar integration keeps Sidebar 1B intact with membership card present
    setLanguageAction('fr');
    const sidebarHtml = renderToStaticMarkup(<Sidebar open onOpenChange={() => {}} />);
    expect(sidebarHtml).toContain('data-membership-card="true"');
    expect(sidebarHtml).toContain('ATRIUM PRO');
    expect(sidebarHtml).toContain('Changer de commerce ou succursale');
  });
});
