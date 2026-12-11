import type { AppState } from '../services/store';
import type {
  BusinessCategory,
  BusinessCategoryConfig,
  BusinessSize,
  DocumentNumberingDomain,
  PrintTemplateLegalIdKey,
  PrintTemplatePaperFormat,
  SettingsTabId,
} from '../types/index';
import type { ResolvedCategoryCapabilities } from './categoryCapabilities';
import { getCategoryGovernanceBlueprint } from './organizationGovernanceEngine';
import { normalizeCategoryKey } from './roleCatalog';

/**
 * Pure Domain Policy & Category Context Resolver for Settings.
 * Zero React/UI imports so store, search, onboarding, server validation, and UI
 * consume a single source of truth.
 */

export const PROMOTION_ELIGIBLE_CATEGORIES: ReadonlySet<BusinessCategory> = new Set<BusinessCategory>([
  'pos_inventory',
  'membership_session',
  'appointment_service',
  'rental_booking',
  'education_cohort',
  'trading_commercial',
  'auto_garage',
]);

export function isPromotionsFormuleEligibleCategory(
  category: BusinessCategory | string | undefined
): boolean {
  const cat = normalizeCategoryKey(category);
  return PROMOTION_ELIGIBLE_CATEGORIES.has(cat);
}

export function isRemindersEligibleCategory(
  category: BusinessCategory | string | undefined,
  capabilities?: Pick<ResolvedCategoryCapabilities, 'isModuleEnabled'> | null
): boolean {
  const cat = normalizeCategoryKey(category);
  if (cat === 'freelance_solo') return false;
  if (capabilities && !capabilities.isModuleEnabled('reminders_automation')) {
    return false;
  }
  return true;
}

export function isPlatformApiVisibleForCategory(
  category: BusinessCategory | string | undefined
): boolean {
  const cat = normalizeCategoryKey(category);
  return cat !== 'freelance_solo';
}

export const isPlatformGovernanceEligibleCategory = isPlatformApiVisibleForCategory;

export function isBranchesDevicesVisibleForCategory(
  category: BusinessCategory | string | undefined,
  capabilities?: Pick<
    ResolvedCategoryCapabilities,
    'hasAnyCaptureChannel' | 'allowedLabelSizes'
  > | null,
  businessSize?: BusinessSize | null
): boolean {
  const cat = normalizeCategoryKey(category);
  if (cat === 'freelance_solo') return false;
  if (
    businessSize === 'solo' &&
    capabilities &&
    !capabilities.hasAnyCaptureChannel &&
    capabilities.allowedLabelSizes.length === 0
  ) {
    return false;
  }
  return true;
}

export function isSecurityPinLockoutRelevant(
  category: BusinessCategory | string | undefined,
  businessSize?: BusinessSize | null
): boolean {
  const cat = normalizeCategoryKey(category);
  if (cat === 'freelance_solo') return false;
  if (businessSize === 'solo') return false;
  return true;
}

export function isSettingsTabVisibleForContext(params: {
  tab: SettingsTabId | string;
  category: BusinessCategory | string | undefined;
  capabilities?: ResolvedCategoryCapabilities | null;
  businessSize?: BusinessSize | null;
  preferencesOnly?: boolean;
  phase2_5On?: boolean;
  isOwner?: boolean;
}): boolean {
  const {
    tab,
    category,
    capabilities,
    businessSize,
    preferencesOnly,
    phase2_5On = true,
    isOwner = false,
  } = params;

  if (preferencesOnly) {
    return tab === 'preferences' || tab === 'guide';
  }

  switch (tab) {
    case 'integrations':
      return Boolean(isOwner);
    case 'preferences':
    case 'business_fiscal':
    case 'formules':
    case 'modules':
    case 'roles_access':
    case 'messaging':
    case 'license':
    case 'cloud_backup':
    case 'guide':
      return true;
    case 'reminders':
      return phase2_5On && isRemindersEligibleCategory(category, capabilities);
    case 'security_rbac':
      return phase2_5On;
    case 'platform_governance':
      return phase2_5On && isPlatformApiVisibleForCategory(category);
    case 'branches_devices':
      return isBranchesDevicesVisibleForCategory(category, capabilities, businessSize);
    default:
      return false;
  }
}

export interface OrganizationCategoryContext {
  category: BusinessCategory;
  recommendedLegalIds: PrintTemplateLegalIdKey[];
  allowedNumberingDomains: DocumentNumberingDomain[];
  allowedTemplateFormats: PrintTemplatePaperFormat[];
  supportsClientCardStudio: boolean;
  supportsThermal80mm: boolean;
  supportsRetenueGarantie: boolean;
  showFiscalClosureLocks: boolean;
  attachmentEntities: Array<{
    entityType: string;
    labelEn: string;
    labelFr: string;
    labelAr: string;
  }>;
}

const INVENTORY_CATEGORIES = new Set<BusinessCategory>([
  'membership_session',
  'appointment_service',
  'pos_inventory',
  'project_milestone',
  'rental_booking',
  'education_cohort',
  'trading_commercial',
  'medical_clinic',
  'auto_garage',
  'manufacturing_production',
  'logistics_delivery',
  'construction_contractor',
  'agriculture_farming',
]);

const PURCHASE_CATEGORIES = new Set<BusinessCategory>([
  'pos_inventory',
  'trading_commercial',
  'auto_garage',
  'manufacturing_production',
  'construction_contractor',
  'agriculture_farming',
  'project_milestone',
  'medical_clinic',
]);

export function resolveOrganizationContextForCategory(params: {
  category: BusinessCategory | string | undefined;
  config?: Partial<BusinessCategoryConfig> | null;
  capabilities: ResolvedCategoryCapabilities;
}): OrganizationCategoryContext {
  const cat = normalizeCategoryKey(params.category);
  const blueprint = getCategoryGovernanceBlueprint(cat);
  const { capabilities, config } = params;

  const allowedNumberingDomains: DocumentNumberingDomain[] = ['sales', 'treasury'];
  if (PURCHASE_CATEGORIES.has(cat) || capabilities.isModuleEnabled('stock') || capabilities.isModuleEnabled('wms_inventory')) {
    allowedNumberingDomains.push('purchases');
  }
  if (INVENTORY_CATEGORIES.has(cat) && (capabilities.isModuleEnabled('stock') || capabilities.isModuleEnabled('wms_inventory'))) {
    allowedNumberingDomains.push('stock');
  }
  allowedNumberingDomains.push('expenses');
  if (blueprint.verticalSeries.length > 0) {
    allowedNumberingDomains.push('vertical');
  }

  const allowedTemplateFormats: PrintTemplatePaperFormat[] = ['a4'];
  if (capabilities.allows80mmThermal) {
    allowedTemplateFormats.push('80mm');
  }
  if (capabilities.channels.barcodeLabels || capabilities.channels.awb100x150 || cat === 'medical_clinic') {
    allowedTemplateFormats.push('label');
  }
  if (capabilities.supportsClientCardStudio || capabilities.supportsStaffBadgeCard) {
    allowedTemplateFormats.push('cr80');
  }

  const isSimpleIfuSolo =
    cat === 'freelance_solo' &&
    (config?.fiscalProfile?.taxRegime === 'ifu' ||
      config?.fiscalProfile?.profileType === 'auto_entrepreneur');

  return {
    category: cat,
    recommendedLegalIds: blueprint.recommendedLegalIds,
    allowedNumberingDomains,
    allowedTemplateFormats,
    supportsClientCardStudio: capabilities.supportsClientCardStudio,
    supportsThermal80mm: capabilities.allows80mmThermal,
    supportsRetenueGarantie:
      cat === 'construction_contractor' ||
      cat === 'project_milestone' ||
      cat === 'manufacturing_production',
    showFiscalClosureLocks: !isSimpleIfuSolo,
    attachmentEntities: blueprint.attachmentEntities,
  };
}

export interface CategoryBackupCountsSummary {
  contactsCount: number;
  operationsCount: number;
  inventoryOrAssetsCount: number;
  financialDocsCount: number;
}

export function computeCategoryBackupCounts(
  state: Partial<AppState> & Record<string, any>,
  businessId?: string,
  category?: BusinessCategory | string
): CategoryBackupCountsSummary {
  const cat = normalizeCategoryKey(category || 'pos_inventory');
  const bizBranches = new Set(
    (state.branches || [])
      .filter((b: { businessId?: string }) => !businessId || b.businessId === businessId)
      .map((b: { id: string }) => b.id)
  );
  const inBiz = (row: { businessId?: string; branchId?: string; facilityId?: string; deletedAt?: string }) => {
    if (row.deletedAt) return false;
    if (!businessId) return true;
    if (row.businessId) return row.businessId === businessId;
    const ref = row.branchId || row.facilityId;
    return ref ? bizBranches.has(ref) : false;
  };

  const raw = state as Record<string, any>;
  const count = (arr?: any[]) => (Array.isArray(arr) ? arr.filter(inBiz).length : 0);

  const crmContacts = count(state.crmParties);
  const baseMembers = count(state.members);
  const freelanceClients = count(state.freelanceClients);
  const b2bClients = count(state.b2bClients);
  const pmClients = count(state.pmClients);
  const rentalRenters = count(state.rentalRenters);
  const patients = count(raw.medicalPatients);
  const students = count(state.eduStudents);

  const contactsCount =
    cat === 'medical_clinic'
      ? patients + crmContacts
      : cat === 'education_cohort'
      ? students + crmContacts
      : cat === 'freelance_solo'
      ? freelanceClients + crmContacts
      : cat === 'trading_commercial'
      ? b2bClients + crmContacts
      : cat === 'project_milestone'
      ? pmClients + crmContacts
      : cat === 'rental_booking'
      ? rentalRenters + crmContacts
      : baseMembers + freelanceClients + crmContacts;

  const inventoryOrAssetsCount =
    count(state.products) +
    count(state.rentableUnits) +
    count(state.eduCourses) +
    count(state.warehouses) +
    count(state.pmCollateralCatalog) +
    count(raw.garageVehicles) +
    count(raw.reProperties) +
    count(raw.agriParcels) +
    count(raw.agriLivestock) +
    count(raw.mfgBomRecipes) +
    count(state.contractorProjects);

  const operationsCount =
    count(state.sales) +
    count(state.appointments) +
    count(state.rentalBookings) +
    count(state.eduEnrollments) +
    count(state.pmProjects) +
    count(state.garageOrders) +
    count(raw.garageRepairOrders) +
    count(state.logisticsShipments) +
    count(state.legalMatters) +
    count(state.notaryDeeds) +
    count(raw.legalCases) +
    count(state.mfgOrders) +
    count(state.reLeases) +
    count(state.medicalPrescriptions) +
    count(state.chifaClaims) +
    count(raw.medicalConsultations) +
    count(state.agriTickets) +
    count(raw.agriCropCycles);

  const financialDocsCount =
    count(state.unifiedDocuments) +
    count(state.commercialDocs) +
    count(state.purchaseDocs) +
    count(state.freelanceInvoices) +
    count(state.freelanceExpenses) +
    count(state.pmExpenses) +
    count(state.contractorDgps) +
    count(raw.contractorSituations) +
    count(raw.expenses);

  return {
    contactsCount,
    operationsCount,
    inventoryOrAssetsCount,
    financialDocsCount,
  };
}
