import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setPhase2_5EnabledForTests } from '../../config/featureFlags';
import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../lib/supabase/offlineQueue';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  setLanguageAction,
  useAtriumActions,
} from '../../services/store';
import type {
  AccountSubscription,
  Branch,
  Business,
  CrmParty,
  RegionalBranchAssignment,
} from '../../types/index';
import { canAccessRoute } from '../../utils/routePermissions';
import {
  buildIsolatedBusinessCustomerRows,
  computeWorkspaceMode,
  evaluateDynamicTenantEntitlement,
  resolveAuthorizedWorkspaceScope,
} from '../../utils/workspaceEngine';
import { WorkspaceScreen } from '../../components/common/workspace/WorkspaceScreen';
import { TenantLifecycleModal } from '../../components/modals/TenantLifecycleModal';

function HookBridge({
  onActions,
}: {
  onActions: (a: ReturnType<typeof useAtriumActions>) => void;
}) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function makePlanSub(overrides: Partial<AccountSubscription['plan']> = {}): AccountSubscription {
  return {
    id: 'sub_test',
    accountId: 'acc_test',
    planId: 'plan_custom_test',
    status: 'active',
    isLifetime: false,
    currentPeriodEnd: '2026-12-31T23:59:59Z',
    plan: {
      id: 'plan_custom_test',
      name: 'CustomTier-X' as unknown as AccountSubscription['plan']['name'],
      tierRank: 2,
      maxBusinesses: 3,
      maxBranches: 5,
      maxDevices: 10,
      maxStaff: 20,
      crossBranchReports: true,
      sharedMembers: true,
      isFreeTier: false,
      trialDays: 0,
      priceLabel: '5 000 DA/mois',
      ...overrides,
    },
  };
}

describe('Unified Workspace & In-App Tenant Lifecycle', () => {
  beforeEach(() => {
    setPhase2_5EnabledForTests(true);
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
  });

  afterEach(() => {
    setPhase2_5EnabledForTests(null);
  });

  it('computes adaptive Workspace modes S, B, M, G and respects pinnedMode override', () => {
    const biz1 = { id: 'b1', isActive: true } as Business;
    const biz2 = { id: 'b2', isActive: true } as Business;
    const br1 = { id: 'br1', businessId: 'b1', isActive: true } as Branch;
    const br2 = { id: 'br2', businessId: 'b1', isActive: true } as Branch;
    const br3 = { id: 'br3', businessId: 'b2', isActive: true } as Branch;

    expect(
      computeWorkspaceMode({ businesses: [biz1], branches: [br1] }).effectiveMode
    ).toBe('S');

    expect(
      computeWorkspaceMode({ businesses: [biz1], branches: [br1, br2] }).effectiveMode
    ).toBe('B');

    expect(
      computeWorkspaceMode({ businesses: [biz1, biz2], branches: [br1, br3] }).effectiveMode
    ).toBe('M');

    const groupMode = computeWorkspaceMode({
      businesses: [biz1, biz2],
      branches: [br1, br2, br3],
    });
    expect(groupMode.computedMode).toBe('G');
    expect(groupMode.effectiveMode).toBe('G');

    const pinned = computeWorkspaceMode({
      businesses: [biz1],
      branches: [br1],
      pinnedMode: 'B',
    });
    expect(pinned.computedMode).toBe('S');
    expect(pinned.effectiveMode).toBe('B');
  });

  it('evaluates tenant entitlements dynamically without hardcoded plan names and handles unlimited (999)', () => {
    const capped = evaluateDynamicTenantEntitlement(makePlanSub({ maxBusinesses: 2 }), 'businesses', 2);
    expect(capped.allowed).toBe(false);
    expect(capped.used).toBe(2);
    expect(capped.limit).toBe(2);
    expect(capped.planName).toBe('CustomTier-X');

    const unlimited = evaluateDynamicTenantEntitlement(
      makePlanSub({ maxBranches: 999 }),
      'branches',
      45
    );
    expect(unlimited.allowed).toBe(true);
    expect(unlimited.limit).toBeNull();
  });

  it('supports in-app create, stay/switch, edit, main-branch guard, empty hard-delete, soft-archive, and restore', async () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const initialState = getGlobalState();
    const origBizId = initialState.currentBusinessId;
    const origBranchId = initialState.currentBranchId;

    // Grant multi-business / multi-branch quota via perpetual Enterprise voucher
    const voucherRes = actions.redeemVoucher('ATR-ENTERPRISE-LIFE-9988-7766');
    expect(voucherRes.success).toBe(true);

    // 1. Create a second business WITHOUT switching
    const createdBiz = actions.createBusinessInApp({
      name: 'Alpha Studio',
      category: 'appointment_service',
      address: 'Algiers Hydra',
      switchToNew: false,
    });
    expect(getGlobalState().currentBusinessId).toBe(origBizId);
    expect(getGlobalState().currentBranchId).toBe(origBranchId);

    // 2. Edit business & create a second branch inside Alpha Studio
    const editedBiz = actions.updateBusinessDetails({
      businessId: createdBiz.business.id,
      name: 'Alpha Studio Pro',
      address: 'Oran Centre',
    });
    expect(editedBiz?.name).toBe('Alpha Studio Pro');

    const secondBranch = actions.createBranchInApp({
      businessId: createdBiz.business.id,
      name: 'Alpha Oran West',
      code: 'ORN-02',
      operationalStatus: 'ramping',
      capacityCount: 6,
      switchToNew: true,
    });
    expect(getGlobalState().currentBusinessId).toBe(createdBiz.business.id);
    expect(getGlobalState().currentBranchId).toBe(secondBranch.id);

    // 3. Cannot archive main branch while sibling branch exists
    const mainImpact = await actions.inspectTenantDeletionImpact('branch', createdBiz.branch.id);
    expect(mainImpact.isMainBranchWithSiblings).toBe(true);
    expect(mainImpact.canArchive).toBe(false);
    const blockedMain = actions.archiveOrDeleteBranch(createdBiz.branch.id, 'archive');
    expect(blockedMain.success).toBe(false);

    // 4. Promote sibling branch, then soft-archive old main branch, then restore it
    actions.updateBranchDetails({
      branchId: secondBranch.id,
      name: 'Alpha Oran West',
      code: 'ORN-02',
      setMain: true,
    });
    const archivedOldMain = actions.archiveOrDeleteBranch(createdBiz.branch.id, 'archive');
    expect(archivedOldMain.success).toBe(true);
    expect(
      getGlobalState().branches.find((b) => b.id === createdBiz.branch.id)?.isActive
    ).toBe(false);

    const restoredOldMain = actions.restoreTenantEntity('branch', createdBiz.branch.id);
    expect(restoredOldMain.success).toBe(true);
    expect(
      getGlobalState().branches.find((b) => b.id === createdBiz.branch.id)?.isActive
    ).toBe(true);

    // 5. Empty newly created branch (no records, not main) can be permanently deleted
    const emptyBranch = actions.createBranchInApp({
      businessId: createdBiz.business.id,
      name: 'Temp Pop-up',
      code: 'TMP-99',
      switchToNew: false,
    });
    const emptyImpact = await actions.inspectTenantDeletionImpact('branch', emptyBranch.id);
    expect(emptyImpact.hasRecords).toBe(false);
    expect(emptyImpact.canHardDelete).toBe(true);
    const deletedRes = actions.archiveOrDeleteBranch(emptyBranch.id, 'delete');
    expect(deletedRes.success).toBe(true);
    expect(getGlobalState().branches.some((b) => b.id === emptyBranch.id)).toBe(false);
  });

  it('strictly isolates CRM customers per business and seals strict privacy verticals', () => {
    const bizPos: Business = {
      id: 'biz_pos',
      accountId: 'acc_1',
      name: 'Metro Cafe',
      displayName: 'Metro Cafe',
      category: 'pos_inventory',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
    };
    const bizClinic: Business = {
      id: 'biz_med',
      accountId: 'acc_1',
      name: 'Clinique El Amal',
      displayName: 'Clinique El Amal',
      category: 'medical_clinic',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
    };
    const branches: Branch[] = [
      { id: 'br_pos_1', accountId: 'acc_1', businessId: 'biz_pos', name: 'Cafe 1', code: 'CAF-01', isMainBranch: true, isActive: true, createdAt: '2026-01-01' },
      { id: 'br_pos_2', accountId: 'acc_1', businessId: 'biz_pos', name: 'Cafe 2', code: 'CAF-02', isMainBranch: false, isActive: true, createdAt: '2026-01-01' },
      { id: 'br_med_1', accountId: 'acc_1', businessId: 'biz_med', name: 'Clinic 1', code: 'MED-01', isMainBranch: true, isActive: true, createdAt: '2026-01-01' },
    ];
    const parties: CrmParty[] = [
      {
        id: 'p1',
        accountId: 'acc_1',
        businessId: 'biz_pos',
        branchId: 'br_pos_1',
        displayName: 'Karim',
        phoneRaw: '0550112233',
        walletBalanceCentimes: 2000,
        consentSms: true,
        consentWhatsapp: true,
        consentEmail: false,
        optOutAll: false,
        version: 1,
        createdAt: '2026-01-01',
        updatedAt: '2026-05-01',
      } as CrmParty,
      {
        id: 'p2',
        accountId: 'acc_1',
        businessId: 'biz_pos',
        branchId: 'br_pos_2',
        displayName: 'Karim',
        phoneRaw: '0550112233',
        walletBalanceCentimes: 3000,
        consentSms: true,
        consentWhatsapp: true,
        consentEmail: false,
        optOutAll: false,
        version: 1,
        createdAt: '2026-01-01',
        updatedAt: '2026-06-01',
      } as CrmParty,
      {
        id: 'p3',
        accountId: 'acc_1',
        businessId: 'biz_med',
        branchId: 'br_med_1',
        displayName: 'Karim',
        phoneRaw: '0550112233',
        email: 'secret@clinic.dz',
        walletBalanceCentimes: 9000,
        consentSms: false,
        consentWhatsapp: false,
        consentEmail: false,
        optOutAll: true,
        version: 1,
        createdAt: '2026-01-01',
        updatedAt: '2026-06-01',
      } as CrmParty,
    ];

    const allowed = new Set(['br_pos_1', 'br_pos_2', 'br_med_1']);
    const posRows = buildIsolatedBusinessCustomerRows({
      business: bizPos,
      branches,
      allowedBranchIds: allowed,
      crmParties: parties,
      members: [],
      staff: [],
      perPersonView: true,
    });
    // Consolidated within biz_pos across br_pos_1 & br_pos_2, never touching biz_med
    expect(posRows).toHaveLength(1);
    expect(posRows[0].branchIds).toEqual(['br_pos_1', 'br_pos_2']);
    expect(posRows[0].lifetimeValueCentimes).toBe(5000);

    const medRows = buildIsolatedBusinessCustomerRows({
      business: bizClinic,
      branches,
      allowedBranchIds: allowed,
      crmParties: parties,
      members: [],
      staff: [],
      perPersonView: true,
    });
    expect(medRows).toHaveLength(1);
    expect(medRows[0].strictPrivacySealed).toBe(true);
    expect(medRows[0].phone).toBe('••••••2233');
    expect(medRows[0].email).toBeUndefined();
  });

  it('enforces Regional Manager branch-subset trimming while blocking regular non-executive staff', () => {
    const businesses: Business[] = [
      { id: 'b1', accountId: 'a1', name: 'B1', displayName: 'B1', category: 'pos_inventory', isActive: true, createdAt: '2026-01-01' },
      { id: 'b2', accountId: 'a1', name: 'B2', displayName: 'B2', category: 'pos_inventory', isActive: true, createdAt: '2026-01-01' },
    ];
    const branches: Branch[] = [
      { id: 'br1', accountId: 'a1', businessId: 'b1', name: 'B1-Main', code: 'B1-01', isMainBranch: true, isActive: true, createdAt: '2026-01-01' },
      { id: 'br2', accountId: 'a1', businessId: 'b1', name: 'B1-East', code: 'B1-02', isMainBranch: false, isActive: true, createdAt: '2026-01-01' },
      { id: 'br3', accountId: 'a1', businessId: 'b2', name: 'B2-Main', code: 'B2-01', isMainBranch: true, isActive: true, createdAt: '2026-01-01' },
    ];
    const assignments: RegionalBranchAssignment[] = [
      {
        id: 'reg_1',
        accountId: 'a1',
        staffId: 'stf_reg',
        businessId: 'b1',
        branchId: 'br2',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ];

    const regionalScope = resolveAuthorizedWorkspaceScope({
      category: 'pos_inventory',
      permState: {
        currentUser: { id: 'stf_reg', role: 'regional_manager', roleRank: 6 },
        businessId: 'b1',
        branchId: 'br1',
        activePosRole: 'regional_manager',
      },
      businesses,
      branches,
      regionalAssignments: assignments,
    });
    expect(regionalScope.canAccessWorkspace).toBe(true);
    expect(regionalScope.isRegionalManager).toBe(true);
    expect(Array.from(regionalScope.allowedBranchIds)).toEqual(['br2']);
    expect(Array.from(regionalScope.allowedBusinessIds)).toEqual(['b1']);

    expect(
      canAccessRoute(
        'pos_inventory',
        {
          currentUser: { id: 'stf_reg', role: 'regional_manager', roleRank: 6 },
          activePosRole: 'regional_manager',
          regionalBranchAssignments: assignments,
        },
        'bi_reports'
      )
    ).toBe(true);

    // Regular cashier/staff with no assignments cannot enter Workspace
    expect(
      canAccessRoute(
        'pos_inventory',
        {
          currentUser: { id: 'stf_cashier', role: 'cashier', roleRank: 2 },
          activePosRole: 'cashier',
          regionalBranchAssignments: assignments,
        },
        'bi_reports'
      )
    ).toBe(false);
  });

  it('renders WorkspaceScreen and TenantLifecycleModal across EN, FR, and AR locales cleanly', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    setLanguageAction('en');
    const wsEn = renderToStaticMarkup(<WorkspaceScreen />);
    expect(wsEn).toContain('Workspace');
    expect(wsEn).toContain('Unified BI KPI Registry');

    setLanguageAction('fr');
    const wsFr = renderToStaticMarkup(<WorkspaceScreen />);
    expect(wsFr).toContain('Espace Groupe');
    expect(wsFr).toContain('Registre KPI BI');

    setLanguageAction('ar');
    const wsAr = renderToStaticMarkup(<WorkspaceScreen />);
    expect(wsAr).toContain('dir="rtl"');
    expect(wsAr).toContain('مساحة العمل');
    expect(wsAr).toContain('سجل مؤشرات الأداء');

    actions.openTenantLifecycleModal({ mode: 'create_business' });
    setLanguageAction('en');
    const modalEn = renderToStaticMarkup(<TenantLifecycleModal />);
    expect(modalEn).toContain('Create Business');
    actions.closeTenantLifecycleModal();
  });
});
