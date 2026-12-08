import type {
  BusinessCategory,
  BusinessSiteRecord,
  SiteBackgroundTreatment,
  SiteCatalogItem,
  SiteLocationRecord,
  SiteModuleConfig,
  SiteShowcaseItem,
  SiteTeamMemberRecord,
  WebsiteLanguage,
} from '../../types';
import type { CategoryBlueprint } from '../resources/categoryBlueprints';
import type { SiteCartItem } from '../motion/CartDrawer';
import type { LightboxItem } from '../motion/LightboxModal';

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
  onSelectForForm: (patch: {
    itemId?: string;
    itemTitle?: string;
    staffName?: string;
    dateFrom?: string;
    dateTo?: string;
    notes?: string;
  }) => void;
  preselectedFormState: {
    itemId?: string;
    itemTitle?: string;
    staffName?: string;
    dateFrom?: string;
    dateTo?: string;
    notes?: string;
  };
  onSubmitForm: (payload: SiteSubmissionPayload) => Promise<{
    ok: boolean;
    referenceCode?: string;
    errorMessage?: string;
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
  onNotifyToast: (message: string) => void;
  customSections: Record<string, unknown>;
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
