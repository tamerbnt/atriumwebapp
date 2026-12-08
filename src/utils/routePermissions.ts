import {
  BusinessCategory,
  BusinessCategoryConfig,
  RbacPermissionRule,
  RegionalBranchAssignment,
} from '../types/index';
import {
  canAccessStaffScreen,
  getEffectiveUserRole,
  normalizeBusinessCategory,
  normalizeOperationalRole,
} from './staffRules';
import { getRoleDefinition, getAllRolesForCategory, isKnownBusinessCategory } from './roleCatalog';
import { can as rbacCan, mapScreenToRbacResource, normalizeRbacRole } from './rbacEngine';
import { resolveCategoryCapabilities } from './categoryCapabilities';
import { auditService } from '../lib/supabase/services/auditService';
import { isPhase2_5Enabled } from '../config/featureFlags';

export interface RolePermissionState {
  currentUser?: {
    id?: string;
    role?: string;
    roleRank?: number;
  } | null;
  accountId?: string | null;
  businessId?: string | null;
  branchId?: string | null;
  activePmRole?: string;
  activeGarageRole?: string;
  activeRealEstateRole?: string;
  activeManufacturingRole?: string;
  activeLegalRole?: string;
  activeLogisticsRole?: string;
  activeContractorRole?: string;
  activeAgriRole?: string;
  activeMembershipRole?: string;
  activeAppointmentRole?: string;
  activePosRole?: string;
  activeEducationRole?: string;
  activeTradingRole?: string;
  activeMedicalRole?: string;
  activeRentalRole?: string;
  activeFreelanceRole?: string;
  rbacMatrix?: RbacPermissionRule[];
  regionalBranchAssignments?: RegionalBranchAssignment[];
  businessConfig?: Partial<BusinessCategoryConfig> | null;
}

export interface EffectivePermissionContext {
  category: string;
  effectiveRole: string;
  normalizedRole: string;
  rawRole: string;
  roleRank: number;
  isExecutive: boolean;
}

const EXECUTIVE_ROLES = new Set([
  'owner',
  'gerant',
  'directeur_general',
  'admin',
  'direction',
  'agency_director',
  'agencydirector',
  'avocat_associe',
  'notaire_titulaire',
  'expert_comptable',
  'managing_partner',
  'medecin_chef',
]);

export const PREFERENCES_ONLY_SETTINGS_ROLES = new Set([
  'secretaire_caisse',
  'dispatcher',
  'metreur',
  'daf_metreur',
]);

export const LAW_18_07_SETTINGS_ROLES = new Set([
  'dpo_compliance_officer',
  'compliance_dpo',
]);

export function resolveSemanticRoute(
  category: BusinessCategory | string,
  _state: RolePermissionState,
  screen: string
): string {
  const canonicalCategory = normalizeBusinessCategory(category);
  switch (screen) {
    case 'qc':
      if (canonicalCategory === 'manufacturing_production') return 'finance';
      if (canonicalCategory === 'construction_contractor') return 'scheduler';
      if (canonicalCategory === 'project_milestone') return 'pm_cp_deliverables';
      return 'qc';
    case 'orders':
      if (canonicalCategory === 'project_milestone') return 'pm_cp_orders';
      if (canonicalCategory === 'auto_garage' || canonicalCategory === 'manufacturing_production') {
        return 'scheduler';
      }
      if (canonicalCategory === 'pos_inventory') return 'registrations';
      if (canonicalCategory === 'trading_commercial') return 'trading_purchases';
      return 'orders';
    case 'attendance':
      if (canonicalCategory === 'project_milestone') return 'pm_sup_attendance';
      if (canonicalCategory === 'education_cohort') return 'analytics';
      if (canonicalCategory === 'construction_contractor') return 'scheduler';
      if (canonicalCategory === 'agriculture_farming') return 'shop';
      return 'staff';
    case 'shop':
      if (canonicalCategory === 'real_estate') return 'realestate_mandates';
      return 'shop';
    case 'realestate_mandates':
      if (canonicalCategory !== 'real_estate') return 'shop';
      return 'realestate_mandates';
    case 'pm_dir_projects':
      return 'pm_dir_dashboard';
    case 'pm_cp_files':
      return 'pm_cp_deliverables';
    default:
      return screen;
  }
}

export function getEffectivePermissionContext(
  category: BusinessCategory | string,
  state: RolePermissionState
): EffectivePermissionContext {
  const canonicalCategory = normalizeBusinessCategory(category);
  const effectiveRole = getEffectiveUserRole(canonicalCategory, state);
  const normalizedRole = normalizeOperationalRole(effectiveRole).toLowerCase();
  const rawRole = normalizeOperationalRole(state.currentUser?.role || '').toLowerCase();
  const roleRank = Number(state.currentUser?.roleRank ?? 0);

  const roleDef = getRoleDefinition(canonicalCategory, normalizedRole);
  const isExecutive =
    EXECUTIVE_ROLES.has(normalizedRole) ||
    Boolean(roleDef?.isExecutive) ||
    (roleRank >= 8 &&
      (!roleDef || Boolean(roleDef.isExecutive)) &&
      (!state.activeMembershipRole || state.activeMembershipRole === 'owner') &&
      (!state.activeAppointmentRole || state.activeAppointmentRole === 'owner') &&
      (!state.activePosRole || state.activePosRole === 'owner') &&
      (!state.activeEducationRole || state.activeEducationRole === 'owner'));

  return {
    category: canonicalCategory,
    effectiveRole,
    normalizedRole,
    rawRole,
    roleRank,
    isExecutive,
  };
}

const PM_DIRECTION_ROUTES = new Set([
  'home',
  'dashboard',
  'scheduler',
  'registrations',
  'analytics',
  'members',
  'clients',
  'finance',
  'shop',
  'history',
  'settings',
  'staff',
  'preferences',
  'bi_reports',
  'tasks',
  'website',
  'pm_dir_dashboard',
  'pm_dir_new_project',
  'pm_dir_projects',
  'pm_dir_approvals',
  'pm_dir_reports',
  'pm_cp_projects',
  'pm_cp_catalog',
  'pm_cp_orders',
  'pm_cp_files',
  'pm_cp_deliverables',
  'pm_cp_expenses',
  'pm_crea_kanban',
  'pm_crea_production',
  'pm_crea_upload',
  'pm_crea_briefs',
  'pm_sup_missions',
  'pm_sup_attendance',
  'pm_sup_staffing',
  'pm_sup_expenses',
  'pm_rh_talents',
  'pm_rh_dossier',
  'pm_rh_walkin',
  'pm_compta_payroll',
  'pm_compta_ccp',
  'pm_compta_expenses',
  'pm_compta_stock',
]);

function getExecutiveRoutesForCategory(category: string): Set<string> {
  if (category === 'project_milestone') return PM_DIRECTION_ROUTES;
  const execDef = getAllRolesForCategory(category).find((r) => r.isExecutive);
  return new Set(execDef?.allowedScreens || ['home', 'dashboard', 'settings', 'preferences']);
}

export function canAccessRoute(
  category: BusinessCategory | string,
  state: RolePermissionState,
  screen: string,
  options?: { isDev?: boolean }
): boolean {
  if (!screen) return false;

  const ctx = getEffectivePermissionContext(category, state);
  const targetScreen = resolveSemanticRoute(ctx.category, state, screen);
  const roleDef = getRoleDefinition(ctx.category, ctx.effectiveRole);

  if (targetScreen === 'home') return true;
  if (!isKnownBusinessCategory(category)) return false;
  if (targetScreen === 'chart_catalog') return Boolean(options?.isDev);

  if (targetScreen === 'preferences') {
    return Boolean(state.currentUser || ctx.rawRole || ctx.normalizedRole !== 'staff');
  }

  if (
    state.businessConfig &&
    targetScreen !== 'settings' &&
    targetScreen !== 'preferences' &&
    targetScreen !== 'chart_catalog'
  ) {
    const capabilities = resolveCategoryCapabilities(
      ctx.category,
      ctx.effectiveRole,
      state.businessConfig
    );
    if (!capabilities.isScreenEnabledByModules(targetScreen)) {
      return false;
    }
  }

  // Known non-existent vertical screens remain blocked even for owners (e.g. appointment_service has no 'analytics')
  if (ctx.isExecutive) {
    if (
      (targetScreen === 'bi_reports' || targetScreen === 'tasks' || targetScreen === 'website') &&
      !isPhase2_5Enabled()
    ) {
      return false;
    }
    return getExecutiveRoutesForCategory(ctx.category).has(targetScreen);
  }

  // Evaluate explicit owner-configured RBAC matrix cell override for non-executives
  if (isPhase2_5Enabled()) {
    const mappedResource = mapScreenToRbacResource(ctx.category, targetScreen);
    if (mappedResource && state.rbacMatrix && state.rbacMatrix.length > 0) {
      const roleKey = normalizeRbacRole(ctx.effectiveRole);
      const hasExplicitRule = state.rbacMatrix.some(
        (r) =>
          !r.deletedAt &&
          (!state.businessId || r.businessId === state.businessId) &&
          normalizeRbacRole(r.roleKey) === roleKey &&
          r.resource === mappedResource &&
          r.action === 'view'
      );
      if (hasExplicitRule) {
        return rbacCan(
          {
            id: state.currentUser?.id,
            role: ctx.effectiveRole,
            roleRank: ctx.roleRank,
          },
          mappedResource,
          'view',
          {
            category: ctx.category,
            businessId: state.businessId,
            rbacMatrix: state.rbacMatrix,
            isExecutiveOverride: false,
          }
        );
      }
    }
  }

  if (targetScreen === 'staff') {
    return canAccessStaffScreen(ctx.category, ctx.effectiveRole);
  }

  if (targetScreen === 'settings') {
    return (
      LAW_18_07_SETTINGS_ROLES.has(ctx.normalizedRole) ||
      LAW_18_07_SETTINGS_ROLES.has(ctx.rawRole)
    );
  }

  if (targetScreen === 'bi_reports') {
    if (!isPhase2_5Enabled()) return false;
    if (roleDef?.biReportsDefault) return true;
    const staffId = state.currentUser?.id;
    const hasRegionalAssignments =
      Boolean(staffId) &&
      (state.regionalBranchAssignments || []).some(
        (a) => !a.deletedAt && a.staffId === staffId
      );
    return hasRegionalAssignments && roleDef?.biReportsDefault !== false;
  }

  if (targetScreen === 'tasks') {
    if (state.currentUser === null) return false;
    if (!isPhase2_5Enabled()) return false;
    const isIdentified = Boolean(
      state.currentUser ||
        ctx.rawRole ||
        state.activePmRole ||
        state.activeGarageRole ||
        state.activeRealEstateRole ||
        state.activeManufacturingRole ||
        state.activeLegalRole ||
        state.activeLogisticsRole ||
        state.activeContractorRole ||
        state.activeAgriRole ||
        state.activeMembershipRole ||
        state.activeAppointmentRole ||
        state.activePosRole ||
        state.activeEducationRole ||
        state.activeTradingRole ||
        state.activeMedicalRole ||
        state.activeRentalRole ||
        state.activeFreelanceRole
    );
    if (!isIdentified) return false;
    return roleDef ? roleDef.allowedScreens.includes('tasks') : true;
  }

  if (targetScreen === 'website') {
    if (!isPhase2_5Enabled()) return false;
    if (roleDef?.websiteMode === 'inbox' || roleDef?.websiteMode === 'full') return true;
    // Preserve legacy generic 'staff' inbox access in education_cohort and membership_session
    if (
      (ctx.category === 'education_cohort' || ctx.category === 'membership_session') &&
      ctx.normalizedRole === 'staff'
    ) {
      return true;
    }
    return false;
  }

  // Legacy 'staff' aliases for dual-role switchers in tests/legacy snapshots:
  if (ctx.normalizedRole === 'staff' && !roleDef) {
    if (ctx.category === 'membership_session') {
      return ['home', 'dashboard', 'members', 'tasks', 'preferences'].includes(targetScreen);
    }
    if (ctx.category === 'pos_inventory') {
      return [
        'home',
        'dashboard',
        'shop',
        'scheduler',
        'registrations',
        'members',
        'clients',
        'tasks',
        'preferences',
      ].includes(targetScreen);
    }
    return false;
  }

  if (roleDef) {
    return roleDef.allowedScreens.includes(targetScreen);
  }

  // Fail closed for unknown roles or unmapped categories
  return false;
}

export function isWebsiteScopedToInboxOnly(
  category: BusinessCategory | string,
  state: RolePermissionState
): boolean {
  const ctx = getEffectivePermissionContext(category, state);
  return !ctx.isExecutive;
}

export function isLaw1807OnlySettingsRole(
  category: BusinessCategory | string,
  state: RolePermissionState
): boolean {
  const ctx = getEffectivePermissionContext(category, state);
  return LAW_18_07_SETTINGS_ROLES.has(ctx.normalizedRole) || LAW_18_07_SETTINGS_ROLES.has(ctx.rawRole);
}

/**
 * Resolves whether the current user is a read-only auditor or financial controller.
 * Covers all 12+ read-only auditor/controller roles across categories plus DPOs outside Law 18-07 consent endpoints.
 */
export function isRoleReadOnlyAuditor(
  category: BusinessCategory | string,
  state: RolePermissionState
): boolean {
  const ctx = getEffectivePermissionContext(category, state);
  if (ctx.isExecutive) return false;
  const roleDef = getRoleDefinition(ctx.category, ctx.effectiveRole);
  if (roleDef?.isReadOnlyAuditor) return true;
  if (LAW_18_07_SETTINGS_ROLES.has(ctx.normalizedRole) || LAW_18_07_SETTINGS_ROLES.has(ctx.rawRole)) {
    return true;
  }
  return false;
}

/**
 * Enforces read-only auditor & CFO executive approval rules on mutations.
 * - Read-only auditors & controllers are blocked from operational writes across the system.
 * - Exception: `cfo_auditor` retains explicit executive approval authority inside `pm_dir_approvals`.
 */
export function assertCanMutate(
  category: BusinessCategory | string,
  state: RolePermissionState,
  actionContext?: { screen?: string; operation?: string; allowCfoExecutiveApproval?: boolean }
): { allowed: boolean; reason?: string } {
  const ctx = getEffectivePermissionContext(category, state);
  if (ctx.isExecutive) return { allowed: true };

  const isLaw1807Role =
    LAW_18_07_SETTINGS_ROLES.has(ctx.normalizedRole) || LAW_18_07_SETTINGS_ROLES.has(ctx.rawRole);
  if (isLaw1807Role && actionContext?.screen === 'security_law_18_07') {
    return { allowed: true };
  }

  const roleDef = getRoleDefinition(ctx.category, ctx.effectiveRole);
  if (roleDef?.isReadOnlyAuditor || isLaw1807Role) {
    if (
      ctx.normalizedRole === 'cfo_auditor' &&
      (actionContext?.allowCfoExecutiveApproval || actionContext?.screen === 'pm_dir_approvals')
    ) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'READ_ONLY_AUDITOR_LOCK',
    };
  }
  return { allowed: true };
}

export function getAllowedRoutesForCategoryRole(
  category: BusinessCategory | string,
  state: RolePermissionState,
  options?: { isDev?: boolean; includeUniversal?: boolean }
): string[] {
  const canonicalCategory = normalizeBusinessCategory(category);
  const candidateScreens = new Set<string>(
    canonicalCategory === 'project_milestone'
      ? PM_DIRECTION_ROUTES
      : [
          'home',
          'dashboard',
          'members',
          'clients',
          'registrations',
          'shop',
          'scheduler',
          'agenda',
          'finance',
          'history',
          'analytics',
          'staff',
          'settings',
          'realestate_mandates',
          'trading_dashboard',
          'trading_sales',
          'trading_purchases',
          'trading_inventory',
          'trading_directory',
          'trading_catalog',
          'trading_finance',
        ]
  );

  if (options?.includeUniversal) {
    candidateScreens.add('preferences');
    candidateScreens.add('bi_reports');
    candidateScreens.add('tasks');
    candidateScreens.add('website');
  } else {
    candidateScreens.delete('preferences');
    candidateScreens.delete('bi_reports');
    candidateScreens.delete('tasks');
    candidateScreens.delete('website');
  }

  return Array.from(candidateScreens).filter((screen) =>
    canAccessRoute(canonicalCategory, state, screen, options)
  );
}

export interface AccessDeniedAuditEvent {
  attemptedScreen: string;
  category: string;
  effectiveRole: string;
  rawRole: string;
  userId?: string | null;
  reason: string;
  occurredAt: string;
}

const SECURITY_AUDIT_STORAGE_KEY = 'atrium_security_audit_logs_v1';
const MAX_LOCAL_SECURITY_AUDIT_LOGS = 200;
const recentDeniedKeys = new Map<string, number>();

export function getRouteAccessDeniedLogs(): AccessDeniedAuditEvent[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(SECURITY_AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearRouteAccessDeniedLogs(): void {
  recentDeniedKeys.clear();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SECURITY_AUDIT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export async function recordRouteAccessDenied(params: {
  attemptedScreen: string;
  category: string;
  state: RolePermissionState;
  reason?: string;
}): Promise<{ recorded: boolean; event: AccessDeniedAuditEvent }> {
  const ctx = getEffectivePermissionContext(params.category, params.state);
  const userId = params.state.currentUser?.id || 'anonymous';
  const dedupeKey = `${userId}:${ctx.category}:${ctx.effectiveRole}:${params.attemptedScreen}`;
  const nowMs = Date.now();
  const prevMs = recentDeniedKeys.get(dedupeKey);

  const event: AccessDeniedAuditEvent = {
    attemptedScreen: params.attemptedScreen,
    category: ctx.category,
    effectiveRole: ctx.effectiveRole,
    rawRole: ctx.rawRole || 'none',
    userId,
    reason: params.reason || 'ROLE_NOT_AUTHORIZED',
    occurredAt: new Date(nowMs).toISOString(),
  };

  if (prevMs !== undefined && nowMs - prevMs < 4000) {
    return { recorded: false, event };
  }
  recentDeniedKeys.set(dedupeKey, nowMs);

  try {
    if (typeof localStorage !== 'undefined') {
      const current = getRouteAccessDeniedLogs();
      const next = [event, ...current].slice(0, MAX_LOCAL_SECURITY_AUDIT_LOGS);
      localStorage.setItem(SECURITY_AUDIT_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore local storage quota errors
  }

  await auditService.logAccessDeniedEvent({
    accountId: params.state.accountId ?? null,
    businessId: params.state.businessId ?? null,
    branchId: params.state.branchId ?? null,
    actorStaffId: params.state.currentUser?.id ?? null,
    attemptedScreen: event.attemptedScreen,
    category: event.category,
    effectiveRole: event.effectiveRole,
    rawRole: event.rawRole,
    reason: event.reason,
    occurredAt: event.occurredAt,
  });

  return { recorded: true, event };
}
