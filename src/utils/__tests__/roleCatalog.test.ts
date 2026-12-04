import { describe, it, expect, beforeEach } from 'vitest';
import type { BusinessCategory, BusinessSize } from '../../types/index';
import {
  getAllRolesForCategory,
  getStandardRolesForCategorySize,
  getAdvancedRolesForCategorySize,
  getDefaultRoleForCategorySize,
  filterRbacRolesForSize,
  getRoleDefinition,
  normalizeCategoryKey,
  resolveBusinessSize,
  mapStaffRoleToSwitcherState,
} from '../roleCatalog';
import {
  canAccessRoute,
  getEffectivePermissionContext,
} from '../routePermissions';
import { can as rbacCan, RBAC_RESOURCES, RBAC_ACTIONS } from '../rbacEngine';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  selectCurrentBusinessConfigFromState,
  selectCurrentRbacPermissionsFromState,
} from '../../services/store';

const ALL_16_CATEGORIES: readonly BusinessCategory[] = [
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

const ALL_SIZES: readonly BusinessSize[] = ['solo', 'small', 'mid', 'large'];

describe('Size-Aware Role & Permission Catalog (All 16 Categories x 4 Sizes)', () => {
  beforeEach(() => {
    atriumActions.resetAllData();
    loginWithPinAction('1234');
  });

  it('normalizes legacy category aliases and resolves sensible default business sizes', () => {
    expect(normalizeCategoryKey('legal_firm')).toBe('legal_accounting');
    expect(normalizeCategoryKey('legal_notary')).toBe('legal_accounting');
    expect(normalizeCategoryKey('logistics_courier')).toBe('logistics_delivery');
    expect(normalizeCategoryKey('contractor_construction')).toBe('construction_contractor');
    expect(normalizeCategoryKey('pos_retail')).toBe('pos_inventory');
    expect(normalizeCategoryKey('agriculture_livestock')).toBe('agriculture_farming');

    expect(resolveBusinessSize({ category: 'freelance_solo' })).toBe('solo');
    expect(resolveBusinessSize({ category: 'pos_inventory' })).toBe('small');
    expect(resolveBusinessSize({ businessSize: 'large', category: 'pos_inventory' })).toBe('large');
    expect(
      resolveBusinessSize({ onboardingContext: { teamScale: 'mid' }, category: 'freelance_solo' })
    ).toBe('mid');
  });

  it('covers all 16 categories across solo, small, mid, and large tiers with progressive expansion and zero paywall blocks', () => {
    for (const cat of ALL_16_CATEGORIES) {
      const allRoles = getAllRolesForCategory(cat);
      expect(allRoles.length).toBeGreaterThanOrEqual(4);

      let prevCount = 0;
      for (const size of ALL_SIZES) {
        const standard = getStandardRolesForCategorySize(cat, size);
        const advanced = getAdvancedRolesForCategorySize(cat, size);
        const defaultRole = getDefaultRoleForCategorySize(cat, size, true);

        expect(standard.length).toBeGreaterThanOrEqual(1);
        expect(standard.length).toBeGreaterThanOrEqual(prevCount);
        expect(standard.length + advanced.length).toBe(allRoles.length);
        expect(defaultRole).toBeTruthy();

        // Standard + advanced partition has no overlap and no missing roles
        const combined = new Set([...standard.map((r) => r.key), ...advanced.map((r) => r.key)]);
        expect(combined.size).toBe(allRoles.length);

        prevCount = standard.length;
      }

      // Large includes every role as standard (advanced = 0)
      expect(getAdvancedRolesForCategorySize(cat, 'large').length).toBe(0);
    }
  });

  it('enforces the Owner Has Everything invariant across all 16 categories and all executive aliases', () => {
    const execAliases = [
      'Owner',
      'gerant',
      'directeur_general',
      'admin',
      'direction',
      'avocat_associe',
      'notaire_titulaire',
      'expert_comptable',
      'managing_partner',
      'medecin_chef',
    ];

    for (const cat of ALL_16_CATEGORIES) {
      const execDef = getAllRolesForCategory(cat).find((r) => r.isExecutive);
      expect(execDef).toBeTruthy();

      for (const execScreen of execDef!.allowedScreens) {
        expect(
          canAccessRoute(cat, { currentUser: { role: 'Owner', roleRank: 8 } }, execScreen),
          `Owner must access '${execScreen}' in '${cat}'`
        ).toBe(true);
      }

      for (const alias of execAliases) {
        const ctx = getEffectivePermissionContext(cat, { currentUser: { role: alias, roleRank: 8 } });
        expect(ctx.isExecutive, `Alias '${alias}' in '${cat}' must be executive`).toBe(true);
        for (const res of RBAC_RESOURCES) {
          for (const act of RBAC_ACTIONS) {
            expect(
              rbacCan({ id: 'exec_test', role: alias, roleRank: 8 }, res, act, { category: cat }),
              `Executive alias '${alias}' must have ${res}:${act} in '${cat}'`
            ).toBe(true);
          }
        }
      }
    }
  });

  it('routes activeTradingRole, activeMedicalRole, activeRentalRole, and activeFreelanceRole cleanly', () => {
    // trading_commercial: credit_controller has history & trading_finance, not staff
    expect(
      canAccessRoute('trading_commercial', { activeTradingRole: 'credit_controller' }, 'trading_finance')
    ).toBe(true);
    expect(
      canAccessRoute('trading_commercial', { activeTradingRole: 'credit_controller' }, 'staff')
    ).toBe(false);

    // medical_clinic: dpo_compliance_officer has Law 18-07 settings & history, not finance
    expect(
      canAccessRoute('medical_clinic', { activeMedicalRole: 'dpo_compliance_officer' }, 'settings')
    ).toBe(true);
    expect(
      canAccessRoute('medical_clinic', { activeMedicalRole: 'dpo_compliance_officer' }, 'finance')
    ).toBe(false);

    // rental_booking: logistics_tech has scheduler/shop, not finance
    expect(
      canAccessRoute('rental_booking', { activeRentalRole: 'logistics_tech' }, 'scheduler')
    ).toBe(true);
    expect(
      canAccessRoute('rental_booking', { activeRentalRole: 'logistics_tech' }, 'finance')
    ).toBe(false);

    // freelance_solo: external_accountant has shop/finance/history, not registrations
    expect(
      canAccessRoute('freelance_solo', { activeFreelanceRole: 'external_accountant' }, 'finance')
    ).toBe(true);
    expect(
      canAccessRoute('freelance_solo', { activeFreelanceRole: 'external_accountant' }, 'registrations')
    ).toBe(false);

    expect(mapStaffRoleToSwitcherState('trading_commercial', 'credit_controller').activeTradingRole).toBe(
      'credit_controller'
    );
    expect(mapStaffRoleToSwitcherState('medical_clinic', 'dpo_compliance_officer').activeMedicalRole).toBe(
      'dpo_compliance_officer'
    );
    expect(mapStaffRoleToSwitcherState('rental_booking', 'fleet_auditor').activeRentalRole).toBe(
      'fleet_auditor'
    );
    expect(mapStaffRoleToSwitcherState('freelance_solo', 'external_accountant').activeFreelanceRole).toBe(
      'external_accountant'
    );
  });

  it('allows executive aliases & authorized auditors on history screens in PM, Real Estate, and Contractor', () => {
    expect(canAccessRoute('project_milestone', { currentUser: { role: 'Owner', roleRank: 8 }, activePmRole: 'direction' }, 'history')).toBe(true);
    expect(canAccessRoute('project_milestone', { activePmRole: 'cfo_auditor' }, 'history')).toBe(true);
    expect(canAccessRoute('real_estate', { currentUser: { role: 'Owner', roleRank: 8 }, activeRealEstateRole: 'direction' }, 'history')).toBe(true);
    expect(canAccessRoute('real_estate', { activeRealEstateRole: 'branch_director' }, 'history')).toBe(true);
    expect(canAccessRoute('real_estate', { activeRealEstateRole: 'compliance_notary_auditor' }, 'history')).toBe(true);
    expect(canAccessRoute('construction_contractor', { activeContractorRole: 'directeur_travaux' }, 'history')).toBe(true);
    expect(canAccessRoute('construction_contractor', { activeContractorRole: 'comptable' }, 'history')).toBe(true);
  });

  it('updates business size non-destructively while preserving custom RBAC overrides and assigned staff roles', () => {
    atriumActions.completeOnboarding({
      fullName: 'Founder Test',
      email: 'founder.size@atrium.dz',
      businessName: 'Size Co',
      branchName: 'HQ',
      category: 'pos_inventory',
      onboardingContext: { teamScale: 'small' },
    });

    const override = atriumActions.saveRbacPermissionCell({
      roleKey: 'cashier',
      resource: 'analytics',
      action: 'view',
      allowed: true,
    });
    expect(override.ok).toBe(true);

    // Resize from small -> solo -> large
    const soloCfg = atriumActions.updateBusinessSize('solo');
    expect(soloCfg?.businessSize).toBe('solo');
    expect(soloCfg?.onboardingContext?.teamScale).toBe('solo');

    const matrixAfterSolo = selectCurrentRbacPermissionsFromState(getGlobalState());
    expect(
      matrixAfterSolo.some(
        (r) => r.roleKey === 'cashier' && r.resource === 'analytics' && r.action === 'view' && r.allowed === true
      )
    ).toBe(true);

    // Even when resized to solo, filterRbacRolesForSize surfaces assigned higher-tier roles
    const visibleForSoloWithAssignedLarge = filterRbacRolesForSize(
      'pos_inventory',
      'solo',
      ['hq_controller'],
      false
    );
    expect(visibleForSoloWithAssignedLarge.some((r) => r.key === 'hq_controller')).toBe(true);
    expect(getRoleDefinition('pos_inventory', 'cashier')?.tier).toBe('small');

    const largeCfg = atriumActions.updateBusinessSize('large');
    expect(largeCfg?.businessSize).toBe('large');
    expect(selectCurrentBusinessConfigFromState(getGlobalState()).businessSize).toBe('large');
  });
});
