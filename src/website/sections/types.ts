import type {
  BusinessCategory,
  BusinessSiteRecord,
  SiteBackgroundTreatment,
  SiteCatalogItem,
  SiteLocationRecord,
  SiteModuleConfig,
  SiteSectionKind,
  SiteShowcaseItem,
  SiteTeamMemberRecord,
  WebsiteLanguage,
} from '../../types';
import {
  resolveOrderedModules,
  type CategoryBlueprint,
} from '../resources/categoryBlueprints';
import type { SiteCartItem } from '../motion/CartDrawer';
import type { LightboxItem } from '../motion/LightboxModal';
import type { ItemDetailPayload } from '../motion/ItemDetailModal';

export interface SiteSubmissionPayload {
  kind: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  wilayaCode?: number;
  commune?: string;
  notes?: string;
  preferredDate?: string;
  preferredTime?: string;
  preferredStaffName?: string;
  selectedCatalogItemId?: string;
  selectedCatalogTitle?: string;
  voucherCode?: string;
  items?: SiteCartItem[];
  extra?: Record<string, string>;
}

export interface OpenFormModalOptions {
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  itemId?: string;
  itemTitle?: string;
  staffName?: string;
  dateFrom?: string;
  dateTo?: string;
  notes?: string;
  includeCart?: boolean;
  showDates?: boolean;
  showFulfillment?: boolean;
  showCompany?: boolean;
}

export function getPrimaryFormTargetId(modules: SiteModuleConfig[]): string | null {
  return (
    modules.find((m) => m.kind === 'form' && m.variant !== 'property_search')?.id || null
  );
}

export interface SiteRenderContext {
  site: BusinessSiteRecord;
  businessName: string;
  category: BusinessCategory;
  blueprint: CategoryBlueprint;
  lang: WebsiteLanguage;
  isRtl: boolean;
  globalBackground: SiteBackgroundTreatment;
  accentHex: string;
  modules: SiteModuleConfig[];
  navAnchors: SiteModuleConfig[];
  locations: SiteLocationRecord[];
  teamMembers: SiteTeamMemberRecord[];
  catalogItems: SiteCatalogItem[];
  showcaseItems: SiteShowcaseItem[];
  cart: SiteCartItem[];
  onAddToCart: (item: SiteCatalogItem) => void;
  onOpenCart: () => void;
  onChangeLang: (lang: WebsiteLanguage) => void;
  onScrollToSection: (sectionId: string) => void;
  onTriggerConversion: (patch?: {
    itemId?: string;
    itemTitle?: string;
    staffName?: string;
    dateFrom?: string;
    dateTo?: string;
    notes?: string;
    includeCart?: boolean;
    modalTitle?: string;
    modalSubtitle?: string;
    showDates?: boolean;
    showFulfillment?: boolean;
    showCompany?: boolean;
  }) => void;
  onOpenFormModal: (opts?: OpenFormModalOptions) => void;
  onRequestCancelModal: (label?: string) => void;
  onSelectForForm: (patch: {
    itemId?: string;
    itemTitle?: string;
    staffName?: string;
    dateFrom?: string;
    dateTo?: string;
    notes?: string;
    targetStep?: 1 | 2 | 3;
  }) => void;
  preselectedFormState: {
    itemId?: string;
    itemTitle?: string;
    staffName?: string;
    dateFrom?: string;
    dateTo?: string;
    notes?: string;
    targetStep?: 1 | 2 | 3;
    seq?: number;
  };
  onSubmitForm: (payload: SiteSubmissionPayload) => Promise<{
    ok: boolean;
    referenceCode?: string;
    errorMessage?: string;
    summaryRows?: Array<{ label: string; value: string }>;
  }>;
  onVerifyVoucher?: (code: string) => Promise<{ valid: boolean; discountLabel?: string }>;
  onTrackParcel?: (trackingCode: string) => Promise<{
    found: boolean;
    stageIndex?: number;
    statusLabel?: string;
    destination?: string;
    updatedAt?: string;
  }>;
  onOpenLightbox: (items: LightboxItem[], startIndex: number) => void;
  onOpenItemDetail: (item: ItemDetailPayload) => void;
  onNotifyToast: (message: string) => void;
  customSections: Record<string, unknown>;
  listingsFilter?: {
    query?: string;
    category?: string;
    maxBudget?: number;
    rooms?: number;
    sort?: 'featured' | 'price_asc' | 'price_desc';
    seq?: number;
  };
  onApplyListingsFilter?: (patch: {
    query?: string;
    category?: string;
    maxBudget?: number;
    rooms?: number;
    sort?: 'featured' | 'price_asc' | 'price_desc';
  }) => void;
  isEditorPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
  onJumpToCatalog?: (sectionKind?: SiteSectionKind, moduleId?: string) => void;
  onFillSectionSample?: (sectionKind: SiteSectionKind, moduleId: string) => void;
}

export function pickLocalized(
  lang: WebsiteLanguage,
  values: { fr?: string | null; ar?: string | null; en?: string | null },
  fallback = ''
): string {
  if (lang === 'ar') {
    return (values.ar || values.fr || values.en || fallback || '').trim();
  }
  if (lang === 'en') {
    return (values.en || values.fr || values.ar || fallback || '').trim();
  }
  return (values.fr || values.en || values.ar || fallback || '').trim();
}

export function pickModuleHeader(
  mod: SiteModuleConfig,
  lang: WebsiteLanguage
): { eyebrow: string; heading: string; subtitle: string; ctaLabel: string } {
  return {
    eyebrow: pickLocalized(lang, {
      fr: mod.eyebrowFr,
      ar: mod.eyebrowAr,
      en: mod.eyebrowEn,
    }),
    heading: pickLocalized(lang, {
      fr: mod.headingFr,
      ar: mod.headingAr,
      en: mod.headingEn,
    }),
    subtitle: pickLocalized(lang, {
      fr: mod.subtitleFr,
      ar: mod.subtitleAr,
      en: mod.subtitleEn,
    }),
    ctaLabel: pickLocalized(lang, {
      fr: mod.ctaLabelFr,
      ar: mod.ctaLabelAr,
      en: mod.ctaLabelEn,
    }),
  };
}

export function extractLocationsFromSite(site: BusinessSiteRecord): SiteLocationRecord[] {
  const customLocs = site.draftContent.locations;
  if (Array.isArray(customLocs) && customLocs.length > 0) {
    return customLocs.map((l) => ({
      ...l,
      name: l.name || l.labelFr || site.slug,
      address: l.address || l.addressFr || site.settings.addressFr || '',
    }));
  }
  const addr = site.settings.addressFr || site.settings.addressAr;
  if (!addr && !site.settings.phone) return [];
  return [
    {
      id: 'primary-location',
      name: site.slug,
      labelFr: site.slug,
      address: addr || '',
      addressFr: site.settings.addressFr || '',
      addressAr: site.settings.addressAr || '',
      formattedAddress: addr || '',
      phone: site.settings.phone,
      wilayaCode: site.settings.wilayaCode,
      lat: 36.7538,
      lng: 3.0588,
      isPrimary: true,
    },
  ];
}

export function extractTeamFromSite(site: BusinessSiteRecord): SiteTeamMemberRecord[] {
  const explicit = site.draftContent.teamMembers;
  if (Array.isArray(explicit) && explicit.length > 0) {
    return explicit.filter((m) => m.isVisible !== false);
  }
  const practitioners = site.draftContent.practitionerList;
  if (Array.isArray(practitioners) && practitioners.length > 0) {
    return practitioners.map((p, idx) => ({
      id: p.staffId || `prac-${idx}`,
      staffId: p.staffId,
      name: p.name,
      roleFr: p.specialtyFr,
      roleAr: p.specialtyAr,
      roleEn: p.specialtyFr,
      avatarUrl: p.avatarUrl,
      isVisible: true,
    }));
  }
  return [];
}

export function hasCollectionSectionContent(
  mod: SiteModuleConfig,
  site: BusinessSiteRecord
): boolean {
  const custom = (site.draftContent.customSectionsData || {}) as Record<string, unknown>;
  const visibleCatalog = (site.catalogItems || []).filter((i) => i.isVisible);
  const visibleShowcase = (site.showcaseItems || []).filter((i) => i.isVisible);

  switch (mod.kind) {
    case 'feature_cards': {
      const customKey =
        mod.id === 'feature_cards_2' ||
        mod.variant === 'secondary' ||
        mod.variant === 'patient_info_3' ||
        mod.variant === 'zones_3'
          ? 'featureCardsSecondary'
          : 'featureCards';
      const arr = Array.isArray(custom[customKey]) ? custom[customKey] : [];
      return arr.length > 0 || visibleCatalog.length > 0;
    }
    case 'plans': {
      const customPlans = Array.isArray(custom.plans) ? custom.plans : [];
      if (customPlans.length > 0) return true;
      const hasDirectPlans = visibleCatalog.some(
        (item) =>
          item.itemKind === 'plan' ||
          item.itemKind === 'pack' ||
          item.itemKind === 'course' ||
          site.context === 'membership_session' ||
          site.context === 'freelance_solo'
      );
      if (hasDirectPlans) return true;
      const resolvedModules = resolveOrderedModules(
        site.context,
        site.draftContent.modules,
        {
          showHoursSection: site.draftContent.showHoursSection,
          showShowcaseSection: site.draftContent.showShowcaseSection,
        }
      );
      const allowCatalogFallback =
        site.context === 'logistics_delivery' ||
        site.context === 'agriculture_farming' ||
        !resolvedModules.some((m) => m.kind === 'listings' && m.enabled);
      return allowCatalogFallback && visibleCatalog.length > 0;
    }
    case 'schedule':
      return Array.isArray(custom.scheduleSlots) && custom.scheduleSlots.length > 0;
    case 'steps':
      return Array.isArray(custom.steps) && custom.steps.length > 0;
    case 'listings':
      return visibleCatalog.length > 0;
    case 'milestones':
      return Array.isArray(custom.milestones) && custom.milestones.length > 0;
    case 'stats':
      return Array.isArray(custom.stats) && custom.stats.length > 0;
    case 'testimonials':
      return Array.isArray(custom.testimonials) && custom.testimonials.length > 0;
    case 'team':
      return extractTeamFromSite(site).length > 0;
    case 'price_list':
      return (
        (Array.isArray(custom.priceRows) && custom.priceRows.length > 0) ||
        visibleCatalog.length > 0
      );
    case 'faq':
      return Array.isArray(custom.faqs) && custom.faqs.length > 0;
    case 'gallery':
      return (
        visibleShowcase.length > 0 ||
        (Array.isArray(custom.galleryLabels) && custom.galleryLabels.length > 0)
      );
    case 'logo_strip':
      return Array.isArray(custom.logoStrip) && custom.logoStrip.length > 0;
    default:
      return true;
  }
}
