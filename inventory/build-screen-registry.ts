import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

import {
  getAllRolesForCategory,
  normalizeCategoryKey,
  type RoleDefinition,
} from '../src/utils/roleCatalog';
import {
  canAccessRoute,
  resolveSemanticRoute,
  getEffectivePermissionContext,
  type RolePermissionState,
} from '../src/utils/routePermissions';
import type { BusinessCategory } from '../src/types/index';

const require = createRequire(import.meta.url);

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const CATEGORIES: BusinessCategory[] = [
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

const ALL_SCREEN_KEYS: string[] = [
  'home',
  'dashboard',
  'analytics',
  'members',
  'clients',
  'staff',
  'registrations',
  'shop',
  'scheduler',
  'agenda',
  'finance',
  'history',
  'settings',
  'preferences',
  'qc',
  'orders',
  'attendance',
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
  'trading_dashboard',
  'trading_sales',
  'trading_purchases',
  'trading_inventory',
  'trading_directory',
  'trading_catalog',
  'trading_finance',
  'realestate_mandates',
  'bi_reports',
  'workspace',
  'tasks',
  'website',
  'chart_catalog',
];

function makePermState(cat: BusinessCategory, roleDef: RoleDefinition): RolePermissionState {
  const sw = roleDef.switcherRole;
  const state: RolePermissionState = {
    currentUser: {
      id: `probe_${cat}_${roleDef.key}`,
      role: roleDef.staffRoleValue,
      roleRank: roleDef.rank,
    },
    accountId: 'acc_probe',
    businessId: 'biz_probe',
    branchId: 'br_probe',
    rbacMatrix: [],
    regionalBranchAssignments: [],
  };
  switch (cat) {
    case 'membership_session': state.activeMembershipRole = sw; break;
    case 'appointment_service': state.activeAppointmentRole = sw; break;
    case 'pos_inventory': state.activePosRole = sw; break;
    case 'education_cohort': state.activeEducationRole = sw; break;
    case 'project_milestone': state.activePmRole = sw; break;
    case 'auto_garage': state.activeGarageRole = sw; break;
    case 'real_estate': state.activeRealEstateRole = sw; break;
    case 'manufacturing_production': state.activeManufacturingRole = sw; break;
    case 'legal_accounting': state.activeLegalRole = sw; break;
    case 'logistics_delivery': state.activeLogisticsRole = sw; break;
    case 'construction_contractor': state.activeContractorRole = sw; break;
    case 'agriculture_farming': state.activeAgriRole = sw; break;
    case 'trading_commercial': state.activeTradingRole = sw; break;
    case 'medical_clinic': state.activeMedicalRole = sw; break;
    case 'rental_booking': state.activeRentalRole = sw; break;
    case 'freelance_solo': state.activeFreelanceRole = sw; break;
  }
  return state;
}

const lazyScreensSrc = read('src/components/screens/lazyScreens.ts');
const compFileMap: Record<string, string> = {};
for (const m of lazyScreensSrc.matchAll(/export const (\w+)\s*=\s*lazyNamed[^(]*\(\(\)\s*=>\s*import\('([^']+)'\)/g)) {
  compFileMap[m[1]] = path.normalize(path.join('src/components/screens', m[2])).replace(/\\/g, '/') + '.tsx';
}
compFileMap['AccessRestrictedView'] = 'src/components/common/AccessRestrictedView.tsx';
compFileMap['LoginScreen'] = 'src/components/auth/LoginScreen.tsx';
compFileMap['PowerOnboardingScreen'] = 'src/components/auth/PowerOnboardingScreen.tsx';
compFileMap['PublicVerifyScreen'] = 'src/components/common/autoid/PublicVerifyScreen.tsx';

function resolveRenderedComponent(
  cat: BusinessCategory,
  roleDef: RoleDefinition,
  resolvedScreen: string
): { component: string; file: string; note: string } {
  const sw = roleDef.switcherRole;
  const ctx = getEffectivePermissionContext(cat, makePermState(cat, roleDef));

  if (resolvedScreen === 'chart_catalog') {
    return { component: 'DashboardCatalogScreen', file: compFileMap['DashboardCatalogScreen'], note: 'DEV only (import.meta.env.DEV)' };
  }
  if (resolvedScreen === 'workspace') {
    return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'Not switched in App.tsx (WorkspaceScreen rendered via bi_reports)' };
  }
  if (resolvedScreen === 'preferences') {
    return { component: 'SettingsScreen (preferencesOnly)', file: compFileMap['SettingsScreen'], note: 'preferencesOnly=true' };
  }
  if (resolvedScreen === 'settings') {
    return {
      component: ctx.isExecutive ? 'SettingsScreen' : 'SettingsScreen (preferencesOnly)',
      file: compFileMap['SettingsScreen'],
      note: ctx.isExecutive ? 'Full settings' : 'preferencesOnly=!isExecutive / Law 18-07 for DPO',
    };
  }
  if (resolvedScreen === 'bi_reports') return { component: 'BiAnalyticsWorkspace -> WorkspaceScreen', file: 'src/components/common/workspace/WorkspaceScreen.tsx', note: 'Phase 2-5 gated' };
  if (resolvedScreen === 'tasks') return { component: 'TasksWorkspace', file: compFileMap['TasksWorkspace'], note: 'Feature flag isTasksModuleEnabled' };
  if (resolvedScreen === 'website') return { component: 'WebsiteStudioWorkspace', file: compFileMap['WebsiteStudioWorkspace'], note: ctx.isExecutive ? 'Full studio' : 'Inbox-only scope' };
  if (resolvedScreen === 'home') {
    const homeMap: Record<BusinessCategory, string> = {
      membership_session: 'MembershipHomeView (CoreServiceHomeViews.tsx)',
      appointment_service: 'AppointmentHomeView (CoreServiceHomeViews.tsx)',
      pos_inventory: 'PosHomeView (CoreServiceHomeViews.tsx)',
      education_cohort: 'EducationHomeView (CoreServiceHomeViews.tsx)',
      project_milestone: 'ProjectHomeView (CoreBusinessHomeViews.tsx)',
      rental_booking: 'VenueHomeView (CoreBusinessHomeViews.tsx)',
      freelance_solo: 'FreelanceHomeView (CoreBusinessHomeViews.tsx)',
      trading_commercial: 'TradingHomeView (CoreBusinessHomeViews.tsx)',
      medical_clinic: 'MedicalHomeView (ClinicalWorkshopHomeViews.tsx)',
      auto_garage: 'AutoGarageHomeView (ClinicalWorkshopHomeViews.tsx)',
      real_estate: 'RealEstateHomeView (ClinicalWorkshopHomeViews.tsx)',
      manufacturing_production: 'ManufacturingHomeView (ClinicalWorkshopHomeViews.tsx)',
      legal_accounting: 'LegalHomeView (FieldAdvisoryHomeViews.tsx)',
      logistics_delivery: 'LogisticsHomeView (FieldAdvisoryHomeViews.tsx)',
      construction_contractor: 'ContractorHomeView (FieldAdvisoryHomeViews.tsx)',
      agriculture_farming: 'AgricultureHomeView (FieldAdvisoryHomeViews.tsx)',
    };
    const h = homeMap[cat];
    const [comp, f] = h.replace(')', '').split(' (');
    return { component: comp, file: `src/components/screens/home/${f}`, note: 'Via CategoryHomeRouter' };
  }
  if (resolvedScreen === 'staff') {
    const staffMap: Record<BusinessCategory, string> = {
      project_milestone: 'ProjectRhView',
      freelance_solo: 'FreelanceStaffView',
      rental_booking: 'VenueStaffView',
      education_cohort: 'EducationStaffView',
      appointment_service: 'AppointmentStaffView',
      pos_inventory: 'PosStaffView',
      trading_commercial: 'TradingStaffView',
      medical_clinic: 'MedicalStaffView',
      auto_garage: 'AutoGarageStaffView',
      real_estate: 'RealEstateStaffView',
      manufacturing_production: 'ManufacturingStaffView',
      legal_accounting: 'LegalStaffView',
      logistics_delivery: 'LogisticsStaffView',
      construction_contractor: 'ContractorStaffView',
      agriculture_farming: 'AgricultureStaffView',
      membership_session: 'MembershipStaffView',
    };
    const comp = staffMap[cat];
    return { component: comp, file: compFileMap[comp], note: 'Staff/HR view' };
  }

  // Category-specific App.tsx resolution
  if (cat === 'project_milestone') {
    const pmMap: Record<string, [string, string]> = {
      pm_dir_dashboard: ['ProjectDirectionView (dashboard)', 'ProjectDirectionView'],
      pm_dir_new_project: ['ProjectDirectionView (new_project)', 'ProjectDirectionView'],
      pm_dir_projects: ['ProjectDirectionView (projects)', 'ProjectDirectionView'],
      pm_dir_approvals: ['ProjectDirectionView (approvals)', 'ProjectDirectionView'],
      pm_dir_reports: ['ProjectDirectionView (reports)', 'ProjectDirectionView'],
      pm_cp_projects: ['ProjectChefProjetView (portfolio)', 'ProjectChefProjetView'],
      pm_cp_catalog: ['ProjectChefProjetView (catalog)', 'ProjectChefProjetView'],
      pm_cp_orders: ['ProjectChefProjetView (orders)', 'ProjectChefProjetView'],
      pm_cp_files: ['ProjectChefProjetView (bat)', 'ProjectChefProjetView'],
      pm_cp_deliverables: ['ProjectChefProjetView (bat)', 'ProjectChefProjetView'],
      pm_cp_expenses: ['ProjectChefProjetView (expenses)', 'ProjectChefProjetView'],
      pm_crea_kanban: ['ProjectCreaView (kanban)', 'ProjectCreaView'],
      pm_crea_production: ['ProjectCreaView (production)', 'ProjectCreaView'],
      pm_crea_upload: ['ProjectCreaView (upload)', 'ProjectCreaView'],
      pm_crea_briefs: ['ProjectCreaView (briefs)', 'ProjectCreaView'],
      pm_sup_missions: ['ProjectSuperviseurView (missions)', 'ProjectSuperviseurView'],
      pm_sup_attendance: ['ProjectSuperviseurView (attendance)', 'ProjectSuperviseurView'],
      pm_sup_staffing: ['ProjectSuperviseurView (staffing)', 'ProjectSuperviseurView'],
      pm_sup_expenses: ['ProjectSuperviseurView (expense)', 'ProjectSuperviseurView'],
      pm_rh_talents: ['ProjectRhView (talents)', 'ProjectRhView'],
      pm_rh_dossier: ['ProjectRhView (dossier)', 'ProjectRhView'],
      pm_rh_walkin: ['ProjectRhView (walkin)', 'ProjectRhView'],
      pm_compta_payroll: ['ProjectComptaView (payroll)', 'ProjectComptaView'],
      pm_compta_ccp: ['ProjectComptaView (ccp)', 'ProjectComptaView'],
      pm_compta_expenses: ['ProjectComptaView (expenses)', 'ProjectComptaView'],
      pm_compta_stock: ['ProjectComptaView (stock)', 'ProjectComptaView'],
      dashboard: ['ProjectDirectionView (dashboard)', 'ProjectDirectionView'],
      scheduler: ['ProjectChefProjetView (portfolio)', 'ProjectChefProjetView'],
      registrations: ['ProjectCreaView (kanban)', 'ProjectCreaView'],
      analytics: ['ProjectSuperviseurView (missions)', 'ProjectSuperviseurView'],
      members: ['ProjectRhView (talents)', 'ProjectRhView'],
      clients: ['ProjectClientsView', 'ProjectClientsView'],
      finance: ['ProjectComptaView (payroll)', 'ProjectComptaView'],
      shop: ['ProjectComptaView (payroll)', 'ProjectComptaView'],
    };
    if (resolvedScreen === 'history') {
      const ok = ctx.isExecutive || sw === 'direction' || sw === 'cfo_auditor';
      return ok
        ? { component: 'ProjectHistoryView', file: compFileMap['ProjectHistoryView'], note: 'History' }
        : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx restricts history to executive/direction/cfo_auditor' };
    }
    const hit = pmMap[resolvedScreen];
    return hit
      ? { component: hit[0], file: compFileMap[hit[1]], note: '' }
      : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'Unhandled in App.tsx' };
  }

  if (cat === 'freelance_solo') {
    const m: Record<string, string> = {
      dashboard: 'FreelanceDashboardView',
      analytics: 'FreelanceTimeTrackerView',
      members: 'FreelanceClientsView',
      registrations: 'FreelanceProposalsView',
      scheduler: 'FreelanceDeliverablesView',
      shop: 'FreelanceInvoicesView',
      finance: 'FreelanceFinanceView',
      history: 'FreelanceHistoryView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'rental_booking') {
    const m: Record<string, string> = {
      dashboard: 'VenueDashboardView',
      scheduler: 'VenueTimelineView',
      registrations: 'VenueBookingsView',
      shop: 'VenueInventoryView',
      members: 'VenueRentersView',
      finance: 'VenueFinanceView',
      history: 'VenueHistoryView',
      analytics: 'VenueDashboardView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: resolvedScreen === 'analytics' ? 'Aliases VenueDashboardView' : '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'education_cohort') {
    if (sw === 'staff') {
      if (resolvedScreen === 'dashboard' || resolvedScreen === 'analytics') return { component: 'AcademyRollCallKiosk', file: compFileMap['AcademyRollCallKiosk'], note: 'Staff kiosk' };
      if (resolvedScreen === 'scheduler') return { component: 'EducationTimetableView', file: compFileMap['EducationTimetableView'], note: '' };
      if (resolvedScreen === 'members') return { component: 'EducationStudentsView', file: compFileMap['EducationStudentsView'], note: '' };
      if (resolvedScreen === 'shop') return { component: 'EducationCohortsView', file: compFileMap['EducationCohortsView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'Blocked in App.tsx education staff branch' };
    }
    const m: Record<string, string> = {
      dashboard: 'EducationDashboardView',
      scheduler: 'EducationTimetableView',
      members: 'EducationStudentsView',
      shop: 'EducationCohortsView',
      analytics: 'EducationAttendanceView',
      finance: 'EducationFinanceView',
      history: 'EducationHistoryView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'trading_commercial') {
    const m: Record<string, string> = {
      dashboard: 'TradingDashboardView',
      trading_dashboard: 'TradingDashboardView',
      trading_sales: 'TradingSalesView',
      registrations: 'TradingSalesView',
      trading_purchases: 'TradingPurchasesView',
      scheduler: 'TradingPurchasesView',
      trading_inventory: 'TradingInventoryView',
      shop: 'TradingInventoryView',
      trading_directory: 'TradingDirectoryView',
      members: 'TradingDirectoryView',
      trading_catalog: 'TradingCatalogView',
      trading_finance: 'TradingFinanceView',
      finance: 'TradingFinanceView',
      history: 'TradingHistoryView',
      analytics: 'TradingDashboardView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'medical_clinic') {
    const m: Record<string, string> = {
      dashboard: 'MedicalDashboardView',
      scheduler: 'MedicalQueueView',
      agenda: 'MedicalAgendaView',
      members: 'MedicalPatientsView',
      shop: 'MedicalPrescriptionsView',
      registrations: 'MedicalCertificatesView',
      finance: 'MedicalBillingView',
      history: 'MedicalHistoryView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'auto_garage') {
    if (sw === 'mecanicien') {
      if (['dashboard', 'scheduler', 'registrations'].includes(resolvedScreen)) return { component: 'AutoGarageOrdersView', file: compFileMap['AutoGarageOrdersView'], note: 'Mechanic role route' };
      if (resolvedScreen === 'members') return { component: 'AutoGarageVehiclesView', file: compFileMap['AutoGarageVehiclesView'], note: '' };
      if (resolvedScreen === 'shop') return { component: 'AutoGaragePartsView', file: compFileMap['AutoGaragePartsView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx mechanic guard' };
    }
    if (sw === 'magasinier') {
      if (resolvedScreen === 'dashboard' || resolvedScreen === 'shop') return { component: 'AutoGaragePartsView', file: compFileMap['AutoGaragePartsView'], note: 'Storekeeper role route' };
      if (resolvedScreen === 'scheduler' || resolvedScreen === 'registrations') return { component: 'AutoGarageOrdersView', file: compFileMap['AutoGarageOrdersView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx magasinier guard' };
    }
    if (resolvedScreen === 'history' && (sw === 'reception' || sw === 'caisse')) {
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx blocks reception/caisse history' };
    }
    const m: Record<string, string> = {
      dashboard: 'AutoGarageDashboardView',
      scheduler: 'AutoGarageOrdersView',
      registrations: 'AutoGarageOrdersView',
      members: 'AutoGarageVehiclesView',
      clients: 'AutoGarageClientsView',
      shop: 'AutoGaragePartsView',
      finance: 'AutoGarageBillingView',
      history: 'AutoGarageHistoryView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'real_estate') {
    if (sw === 'negociateur' && (resolvedScreen === 'scheduler' || resolvedScreen === 'finance')) return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx negociateur guard' };
    if (sw === 'gestionnaire_locatif' && (resolvedScreen === 'realestate_mandates' || resolvedScreen === 'shop')) return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx gestionnaire_locatif guard' };
    if (sw === 'notaire_compta' && (resolvedScreen === 'registrations' || resolvedScreen === 'members')) return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx notaire_compta guard' };
    if (resolvedScreen === 'history') {
      const ok = ctx.isExecutive || sw === 'direction' || sw === 'branch_director' || sw === 'compliance_notary_auditor';
      return ok ? { component: 'RealEstateHistoryView', file: compFileMap['RealEstateHistoryView'], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx restricts real_estate history' };
    }
    const m: Record<string, string> = {
      dashboard: 'RealEstateDashboardView',
      realestate_mandates: 'RealEstateMandatesView',
      shop: 'RealEstateMandatesView',
      members: 'RealEstatePropertiesView',
      clients: 'RealEstateClientsView',
      scheduler: 'RealEstateLeasesView',
      registrations: 'RealEstateInspectionsView',
      finance: 'RealEstateFinanceView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'manufacturing_production') {
    if (sw === 'operateur') {
      if (resolvedScreen === 'dashboard') return { component: 'ManufacturingWorkstationView', file: compFileMap['ManufacturingWorkstationView'], note: 'Operator workstation' };
      if (resolvedScreen === 'scheduler' || resolvedScreen === 'registrations') return { component: 'ManufacturingOrdersView', file: compFileMap['ManufacturingOrdersView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx operator guard' };
    }
    if (sw === 'magasinier') {
      if (resolvedScreen === 'dashboard') return { component: 'ManufacturingDashboardView', file: compFileMap['ManufacturingDashboardView'], note: '' };
      if (resolvedScreen === 'clients') return { component: 'ManufacturingClientsView', file: compFileMap['ManufacturingClientsView'], note: '' };
      if (['shop', 'members', 'finance'].includes(resolvedScreen)) return { component: 'ManufacturingMaterialsView', file: compFileMap['ManufacturingMaterialsView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx magasinier guard' };
    }
    if (sw === 'qualite') {
      if (resolvedScreen === 'dashboard') return { component: 'ManufacturingDashboardView', file: compFileMap['ManufacturingDashboardView'], note: '' };
      if (resolvedScreen === 'scheduler' || resolvedScreen === 'registrations') return { component: 'ManufacturingOrdersView', file: compFileMap['ManufacturingOrdersView'], note: '' };
      if (resolvedScreen === 'finance') return { component: 'ManufacturingQcView', file: compFileMap['ManufacturingQcView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx qualite guard' };
    }
    if (sw === 'chef_atelier' && resolvedScreen === 'history') {
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx chef_atelier omits history' };
    }
    const m: Record<string, string> = {
      dashboard: 'ManufacturingDashboardView',
      scheduler: 'ManufacturingOrdersView',
      registrations: 'ManufacturingOrdersView',
      shop: 'ManufacturingBomView',
      members: 'ManufacturingMaterialsView',
      clients: 'ManufacturingClientsView',
      finance: 'ManufacturingQcView',
      history: 'ManufacturingHistoryView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'legal_accounting') {
    if (sw === 'secretaire_caisse') {
      if (resolvedScreen === 'dashboard' || resolvedScreen === 'finance') return { component: 'LegalTrustView', file: compFileMap['LegalTrustView'], note: 'Cashier dashboard' };
      if (resolvedScreen === 'members') return { component: 'LegalMattersView', file: compFileMap['LegalMattersView'], note: '' };
      if (resolvedScreen === 'clients') return { component: 'LegalClientsView', file: compFileMap['LegalClientsView'], note: '' };
      if (resolvedScreen === 'scheduler') return { component: 'LegalHearingsView', file: compFileMap['LegalHearingsView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx secretaire_caisse guard' };
    }
    const m: Record<string, string> = {
      dashboard: 'LegalDashboardView',
      members: 'LegalMattersView',
      clients: 'LegalClientsView',
      scheduler: 'LegalHearingsView',
      registrations: 'LegalVaultView',
      finance: 'LegalTrustView',
      history: 'LegalHistoryView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'logistics_delivery') {
    if (sw === 'hub_sorter') {
      if (resolvedScreen === 'dashboard') return { component: 'RoleHeader + LogisticsScannerView', file: compFileMap['LogisticsScannerView'], note: 'Hub sorter scanner dashboard' };
      if (resolvedScreen === 'registrations') return { component: 'LogisticsScannerView', file: compFileMap['LogisticsScannerView'], note: '' };
      if (resolvedScreen === 'members') return { component: 'LogisticsShipmentsView', file: compFileMap['LogisticsShipmentsView'], note: '' };
      if (resolvedScreen === 'scheduler') return { component: 'LogisticsManifestsView', file: compFileMap['LogisticsManifestsView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx hub_sorter guard' };
    }
    if (sw === 'stop_desk_agent') {
      if (resolvedScreen === 'dashboard') return { component: 'RoleHeader + LogisticsScannerView', file: compFileMap['LogisticsScannerView'], note: 'Stop desk OTP scanner dashboard' };
      if (resolvedScreen === 'registrations') return { component: 'LogisticsScannerView', file: compFileMap['LogisticsScannerView'], note: '' };
      if (resolvedScreen === 'members') return { component: 'LogisticsShipmentsView', file: compFileMap['LogisticsShipmentsView'], note: '' };
      if (resolvedScreen === 'clients') return { component: 'LogisticsClientsView', file: compFileMap['LogisticsClientsView'], note: '' };
      if (resolvedScreen === 'scheduler') return { component: 'LogisticsManifestsView', file: compFileMap['LogisticsManifestsView'], note: '' };
      if (resolvedScreen === 'finance') return { component: 'LogisticsCodView', file: compFileMap['LogisticsCodView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx stop_desk_agent guard' };
    }
    if (resolvedScreen === 'history' && sw === 'dispatcher') {
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx blocks dispatcher history' };
    }
    const m: Record<string, string> = {
      dashboard: 'LogisticsDashboardView',
      members: 'LogisticsShipmentsView',
      clients: 'LogisticsClientsView',
      scheduler: 'LogisticsManifestsView',
      registrations: 'LogisticsScannerView',
      finance: 'LogisticsCodView',
      history: 'LogisticsHistoryView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'construction_contractor') {
    if (sw === 'chef_chantier') {
      if (resolvedScreen === 'dashboard' || resolvedScreen === 'scheduler') return { component: 'ContractorDailyLogsView', file: compFileMap['ContractorDailyLogsView'], note: 'Chef chantier daily logs dashboard' };
      if (resolvedScreen === 'members' || resolvedScreen === 'registrations') return { component: 'ContractorSitesView', file: compFileMap['ContractorSitesView'], note: '' };
      if (resolvedScreen === 'shop') return { component: 'ContractorBoqView', file: compFileMap['ContractorBoqView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx chef_chantier guard' };
    }
    if (resolvedScreen === 'history') {
      const ok = ctx.isExecutive || sw === 'gerant' || sw === 'directeur_travaux' || sw === 'comptable';
      return ok ? { component: 'ContractorHistoryView', file: compFileMap['ContractorHistoryView'], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx restricts contractor history' };
    }
    const m: Record<string, string> = {
      dashboard: 'ContractorDashboardView',
      members: 'ContractorSitesView',
      registrations: 'ContractorSitesView',
      clients: 'ContractorClientsView',
      shop: 'ContractorBoqView',
      scheduler: 'ContractorDailyLogsView',
      finance: 'ContractorBillingView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'agriculture_farming') {
    if (sw === 'chef_culture') {
      const m: Record<string, string> = { members: 'AgricultureParcelsView', clients: 'AgricultureClientsView', scheduler: 'AgricultureCyclesView', shop: 'AgricultureHarvestView' };
      const c = m[resolvedScreen];
      return c ? { component: c, file: compFileMap[c], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx chef_culture guard' };
    }
    if (sw === 'zootechnicien') {
      return resolvedScreen === 'registrations'
        ? { component: 'AgricultureLivestockView', file: compFileMap['AgricultureLivestockView'], note: '' }
        : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx zootechnicien guard' };
    }
    if (sw === 'magasinier') {
      const m: Record<string, string> = { finance: 'AgricultureWholesaleView', shop: 'AgricultureHarvestView', clients: 'AgricultureClientsView' };
      const c = m[resolvedScreen];
      return c ? { component: c, file: compFileMap[c], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx magasinier guard' };
    }
    const m: Record<string, string> = {
      dashboard: 'AgricultureDashboardView',
      members: 'AgricultureParcelsView',
      clients: 'AgricultureClientsView',
      scheduler: 'AgricultureCyclesView',
      shop: 'AgricultureHarvestView',
      registrations: 'AgricultureLivestockView',
      finance: 'AgricultureWholesaleView',
      history: 'AgricultureHistoryView',
    };
    if (sw === 'comptable_agricole' && resolvedScreen === 'registrations') {
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx comptable_agricole omits livestock' };
    }
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'membership_session') {
    if (sw === 'staff') {
      if (resolvedScreen === 'dashboard') return { component: 'GymFrontDeskKiosk', file: compFileMap['GymFrontDeskKiosk'], note: 'Staff front-desk kiosk' };
      if (resolvedScreen === 'members') return { component: 'MembershipMembersView', file: compFileMap['MembershipMembersView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx membership staff guard' };
    }
    const m: Record<string, string> = {
      dashboard: 'MembershipDashboardView',
      members: 'MembershipMembersView',
      shop: 'MembershipShopView',
      scheduler: 'MembershipSchedulerView',
      finance: 'MembershipFinanceView',
      history: 'MembershipHistoryView',
      analytics: 'MembershipDashboardView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: resolvedScreen === 'analytics' ? 'Aliases MembershipDashboardView' : '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'appointment_service') {
    if (sw === 'staff') {
      if (resolvedScreen === 'dashboard') return { component: 'SalonQuickChairKiosk', file: compFileMap['SalonQuickChairKiosk'], note: 'Staff chair kiosk' };
      if (resolvedScreen === 'scheduler') return { component: 'AppointmentScheduleView', file: compFileMap['AppointmentScheduleView'], note: '' };
      if (resolvedScreen === 'members') return { component: 'AppointmentClientsView', file: compFileMap['AppointmentClientsView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx appointment staff guard' };
    }
    const m: Record<string, string> = {
      dashboard: 'AppointmentDashboardView',
      members: 'AppointmentClientsView',
      scheduler: 'AppointmentScheduleView',
      shop: 'AppointmentServicesView',
      finance: 'AppointmentFinanceView',
      history: 'AppointmentHistoryView',
      registrations: 'AppointmentScheduleView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: resolvedScreen === 'registrations' ? 'Aliases AppointmentScheduleView' : '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  if (cat === 'pos_inventory') {
    if (sw === 'staff') {
      if (resolvedScreen === 'dashboard' || resolvedScreen === 'shop') return { component: 'PosRegisterView (initialTab=register)', file: compFileMap['PosRegisterView'], note: 'Staff POS register' };
      if (resolvedScreen === 'scheduler') return { component: 'PosInventoryView', file: compFileMap['PosInventoryView'], note: '' };
      if (resolvedScreen === 'registrations' || resolvedScreen === 'members') return { component: 'PosOrdersView', file: compFileMap['PosOrdersView'], note: '' };
      if (resolvedScreen === 'clients') return { component: 'PosClientsView', file: compFileMap['PosClientsView'], note: '' };
      return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'App.tsx pos staff guard' };
    }
    const m: Record<string, string> = {
      dashboard: 'PosDashboardView',
      shop: 'PosRegisterView',
      scheduler: 'PosInventoryView',
      registrations: 'PosOrdersView',
      clients: 'PosClientsView',
      finance: 'PosFinanceView',
      history: 'PosHistoryView',
      members: 'PosOrdersView',
      analytics: 'PosDashboardView',
    };
    const comp = m[resolvedScreen];
    return comp ? { component: comp, file: compFileMap[comp], note: resolvedScreen === 'analytics' ? 'Aliases PosDashboardView' : '' } : { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: '' };
  }

  return { component: 'AccessRestrictedView', file: compFileMap['AccessRestrictedView'], note: 'Unmapped category' };
}

function csvEsc(v: string | number | boolean | undefined): string {
  const s = String(v ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const rows: string[] = [
  'category,role_key,role_tier,role_rank,is_executive,switcher_role,screen_key,resolved_screen,route_guard_allowed,path_exists,reached_via,rendered_component,component_file,notes',
];

let reachableCount = 0;
let conflictCount = 0;

for (const cat of CATEGORIES) {
  const roles = getAllRolesForCategory(cat);
  for (const role of roles) {
    const pState = makePermState(cat, role);
    for (const sk of ALL_SCREEN_KEYS) {
      const resolved = resolveSemanticRoute(cat, pState, sk);
      const allowedProd = canAccessRoute(cat, pState, sk, { isDev: false });
      const allowedDev = canAccessRoute(cat, pState, sk, { isDev: true });
      const inRoleCatalog = role.allowedScreens.includes(sk) || role.allowedScreens.includes(resolved);
      const isGlobalOrUniversal = ['home', 'preferences', 'settings', 'bi_reports', 'tasks', 'website', 'staff', 'chart_catalog'].includes(sk);

      // Include row if allowed in role OR explicitly in allowedScreens OR global/universal
      if (!allowedDev && !inRoleCatalog && !isGlobalOrUniversal) continue;

      const rendered = resolveRenderedComponent(cat, role, resolved);
      const actuallyMounts = rendered.component !== 'AccessRestrictedView';
      const pathExists = allowedDev && actuallyMounts;
      if (pathExists) reachableCount++;
      if (allowedProd !== actuallyMounts && sk !== 'chart_catalog') conflictCount++;

      // Reachability determination
      const reachList: string[] = [];
      if (sk === 'home') reachList.push('sidebar', 'topbar-breadcrumb', 'command-palette');
      else if (sk === 'chart_catalog') reachList.push('dev-setScreen-only');
      else if (sk === 'preferences') reachList.push('topbar-user-menu', 'sidebar(mapped-as-settings)', 'command-palette');
      else if (sk === 'settings') reachList.push('sidebar', 'topbar-user-menu', 'command-palette');
      else if (sk === 'tasks') reachList.push('sidebar', 'topbar-tasks-dropdown', 'command-palette');
      else if (sk === 'website') reachList.push('sidebar', 'home-card', 'command-palette');
      else if (sk === 'bi_reports') reachList.push('sidebar', 'home-card', 'command-palette');
      else if (sk === 'workspace') reachList.push('NONE-unreachable-screen-key');
      else if (sk === 'qc' || sk === 'orders' || sk === 'attendance') reachList.push('semantic-alias-via-scanBus/home/search');
      else if (pathExists) reachList.push('sidebar-or-home-or-command-palette');
      else reachList.push('blocked');

      const noteParts: string[] = [];
      if (rendered.note) noteParts.push(rendered.note);
      if (allowedProd && !actuallyMounts) noteParts.push('CONFLICT: canAccessRoute=true but App.tsx renders AccessRestrictedView');
      if (!allowedProd && role.allowedScreens.includes(sk)) noteParts.push('In allowedScreens but blocked by canAccessRoute');

      rows.push(
        [
          cat,
          role.key,
          role.tier,
          role.rank,
          Boolean(role.isExecutive),
          role.switcherRole,
          sk,
          resolved,
          allowedProd,
          pathExists,
          reachList.join('; '),
          rendered.component,
          rendered.file,
          noteParts.join(' | '),
        ]
          .map(csvEsc)
          .join(',')
      );
    }
  }
}

// Add pre-auth / public / standalone routes
const standalone = [
  ['all', 'unauthenticated', 'global', '0', 'false', 'none', 'login', 'login', 'true', 'true', 'initial-boot (!isAuthenticated)', 'LoginScreen', 'src/components/auth/LoginScreen.tsx', 'PIN/Password gate'],
  ['all', 'first_run_or_help', 'global', '0', 'false', 'none', 'onboarding', 'onboarding', 'true', 'true', 'localStorage(!atrium_has_onboarded_v1)|TopBar->SetupWizard|Login->StartOnboarding', 'PowerOnboardingScreen', 'src/components/auth/PowerOnboardingScreen.tsx', '8-step category/trade wizard'],
  ['all', 'public', 'global', '0', 'false', 'none', 'public_verify', 'public_verify', 'true', 'true', 'URL(?verify=<token> | /c/<token>)', 'PublicVerifyScreen', 'src/components/common/autoid/PublicVerifyScreen.tsx', 'Pre-auth Auto-ID verification page'],
  ['all', 'public', 'global', '0', 'false', 'none', 'ssr_storefront', '/s/:slug', 'true', 'true', 'Express server.ts SSR (/s/:slug)', 'server.ts SSR HTML', 'server.ts', 'Public website storefront'],
  ['all', 'public', 'global', '0', 'false', 'none', 'ssr_parcel_track', '/s/:slug/track', 'true', 'true', 'Express server.ts SSR (/s/:slug/track)', 'server.ts SSR HTML', 'server.ts', 'Logistics parcel tracking page'],
];
for (const s of standalone) {
  rows.push(s.map(csvEsc).join(','));
}

fs.writeFileSync(path.join(ROOT, 'inventory/screen-registry.csv'), rows.join('\n') + '\n', 'utf8');
console.log(`Wrote inventory/screen-registry.csv with ${rows.length - 1} rows (reachable=${reachableCount}, conflicts=${conflictCount}).`);
