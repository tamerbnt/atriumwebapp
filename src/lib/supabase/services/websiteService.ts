import { getLocalStorageItem, setLocalStorageItem } from '../../../config/localStorageRegistry';
import {
  buildDefaultDraftContent,
  getCategoryWebsiteTemplate,
  getDefaultWilayaDeliveryFeesCentimes,
  getNeutralPrivacyNotice,
  sanitizeCsvCell,
  slugifyBusinessName,
  toAlgiersDateString,
} from '../../../utils/categoryContextRegistry';
import { dzdToCentimes } from '../../../utils/money';
import { normalizeBusinessCategory } from '../../../utils/staffRules';
import { storageService } from './storageService';
import type {
  Appointment,
  Branch,
  Business,
  BusinessCategory,
  BusinessCategoryConfig,
  BusinessSiteRecord,
  MembershipPlan,
  Product,
  RentalBooking,
  Sale,
  ServiceItem,
  SiteCatalogItem,
  SiteDraftContent,
  SiteSettingsRecord,
  SiteShowcaseItem,
  SiteSubmissionRecord,
  SiteVersionSnapshot,
  TaskLinkType,
  WebsiteSubmissionStatus,
} from '../../../types/index';

export interface LiveErpSourceBundle {
  products: Product[];
  plans: MembershipPlan[];
  services: ServiceItem[];
  rentableUnits?: Array<{ id: string; businessId: string; name: string; dailyRateDzd?: number; isActive?: boolean }>;
  eduCourses?: Array<{ id: string; businessId: string; title: string; feeDzd?: number; tuitionDzd?: number; isActive?: boolean }>;
}

function readSites(): BusinessSiteRecord[] {
  const raw = getLocalStorageItem('atrium_websites_cache_v1');
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BusinessSiteRecord[]) : [];
  } catch {
    return [];
  }
}

function writeSites(sites: BusinessSiteRecord[]): void {
  try {
    setLocalStorageItem('atrium_websites_cache_v1', JSON.stringify(sites));
  } catch {
    // ignore storage quota error
  }
}

function readSubmissions(): SiteSubmissionRecord[] {
  const raw = getLocalStorageItem('atrium_site_submissions_cache_v1');
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SiteSubmissionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeSubmissions(items: SiteSubmissionRecord[]): void {
  try {
    setLocalStorageItem('atrium_site_submissions_cache_v1', JSON.stringify(items));
  } catch {
    // ignore storage quota error
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultHours(): SiteSettingsRecord['hours'] {
  return {
    sun: { open: '09:00', close: '18:00' },
    mon: { open: '09:00', close: '18:00' },
    tue: { open: '09:00', close: '18:00' },
    wed: { open: '09:00', close: '18:00' },
    thu: { open: '09:00', close: '18:00' },
    fri: { open: '09:00', close: '18:00', closed: true },
    sat: { open: '09:00', close: '17:00' },
  };
}

export function buildCatalogFromErp(params: {
  siteId: string;
  businessId: string;
  category: BusinessCategory;
  existingCatalog: SiteCatalogItem[];
  source: LiveErpSourceBundle;
  priceOnRequestAll?: boolean;
}): SiteCatalogItem[] {
  const visibilityBySourceId = new Map(
    params.existingCatalog.map((item) => [item.sourceId, item.isVisible])
  );
  const nowIso = new Date().toISOString();
  const items: SiteCatalogItem[] = [];
  let sortOrder = 0;

  if (
    params.category === 'pos_inventory' ||
    params.category === 'trading_commercial' ||
    params.category === 'agriculture_farming' ||
    params.category === 'manufacturing_production'
  ) {
    const bizProducts = params.source.products.filter(
      (p) => p.businessId === params.businessId
    );
    for (const p of bizProducts) {
      sortOrder += 1;
      const priceCentimes = dzdToCentimes(Number(p.price?.amount || 0));
      const qty = typeof p.stockQuantity === 'number' ? p.stockQuantity : 0;
      items.push({
        id: `cat_${params.businessId}_${p.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'products',
        sourceId: p.id,
        itemKind: 'product',
        titleFr: p.name,
        titleAr: p.name,
        descFr: p.category || undefined,
        descAr: p.category || undefined,
        priceCentimes,
        priceOnRequest: Boolean(params.priceOnRequestAll),
        currency: 'DZD',
        stockQty: qty,
        available: qty > 0 && p.isActive !== false,
        isVisible: visibilityBySourceId.get(p.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
  }

  if (params.category === 'membership_session') {
    for (const plan of params.source.plans) {
      sortOrder += 1;
      items.push({
        id: `cat_${params.businessId}_${plan.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'gym_plans',
        sourceId: plan.id,
        itemKind: 'plan',
        titleFr: plan.name,
        titleAr: plan.name,
        descFr: `Abonnement · ${plan.durationDays ?? 30} jours`,
        descAr: `اشتراك · ${plan.durationDays ?? 30} يوم`,
        priceCentimes: dzdToCentimes(Number(plan.price?.amount || 0)),
        priceOnRequest: false,
        currency: 'DZD',
        stockQty: null,
        available: plan.isActive !== false,
        isVisible: visibilityBySourceId.get(plan.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }

    const bizServices = params.source.services.filter(
      (sv) => !sv.businessId || sv.businessId === params.businessId
    );
    for (const sv of bizServices) {
      sortOrder += 1;
      items.push({
        id: `cat_${params.businessId}_${sv.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'services',
        sourceId: sv.id,
        itemKind: 'service',
        titleFr: sv.name,
        titleAr: sv.name,
        descFr: `Coaching & Service · ${sv.durationMinutes || 45} min`,
        descAr: `تدريب وخدمة · ${sv.durationMinutes || 45} دقيقة`,
        priceCentimes: dzdToCentimes(Number(sv.price || 0)),
        priceOnRequest: false,
        currency: 'DZD',
        stockQty: null,
        available: sv.isActive !== false,
        isVisible: visibilityBySourceId.get(sv.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }

    const bizProducts = params.source.products.filter(
      (p) => p.businessId === params.businessId
    );
    for (const p of bizProducts) {
      sortOrder += 1;
      const priceCentimes = dzdToCentimes(Number(p.price?.amount || 0));
      const qty = typeof p.stockQuantity === 'number' ? p.stockQuantity : 0;
      items.push({
        id: `cat_${params.businessId}_${p.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'products',
        sourceId: p.id,
        itemKind: 'product',
        titleFr: p.name,
        titleAr: p.name,
        descFr: p.category || 'Matériel & Produits',
        descAr: p.category || 'معدات ومنتجات',
        priceCentimes,
        priceOnRequest: Boolean(params.priceOnRequestAll),
        currency: 'DZD',
        stockQty: qty,
        available: qty > 0 && p.isActive !== false,
        isVisible: visibilityBySourceId.get(p.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
  }

  if (
    params.category === 'appointment_service' ||
    params.category === 'medical_clinic' ||
    params.category === 'legal_accounting' ||
    params.category === 'auto_garage' ||
    params.category === 'freelance_solo'
  ) {
    const bizServices = params.source.services.filter(
      (sv) => !sv.businessId || sv.businessId === params.businessId
    );
    for (const sv of bizServices) {
      sortOrder += 1;
      items.push({
        id: `cat_${params.businessId}_${sv.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'services',
        sourceId: sv.id,
        itemKind: params.category === 'legal_accounting' ? 'practice_area' : 'service',
        titleFr: sv.name,
        titleAr: sv.name,
        descFr: `${sv.durationMinutes || 45} min`,
        descAr: `${sv.durationMinutes || 45} دقيقة`,
        priceCentimes: dzdToCentimes(Number(sv.price || 0)),
        priceOnRequest: params.category === 'legal_accounting',
        currency: 'DZD',
        stockQty: null,
        available: sv.isActive !== false,
        isVisible: visibilityBySourceId.get(sv.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
  }

  if (params.category === 'rental_booking' && params.source.rentableUnits) {
    for (const unit of params.source.rentableUnits.filter(
      (u) => u.businessId === params.businessId
    )) {
      sortOrder += 1;
      items.push({
        id: `cat_${params.businessId}_${unit.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'rentable_units',
        sourceId: unit.id,
        itemKind: 'room',
        titleFr: unit.name,
        titleAr: unit.name,
        priceCentimes: dzdToCentimes(Number(unit.dailyRateDzd || 0)),
        priceOnRequest: false,
        currency: 'DZD',
        stockQty: null,
        available: unit.isActive !== false,
        isVisible: visibilityBySourceId.get(unit.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
  }

  if (params.category === 'education_cohort') {
    for (const c of (params.source.eduCourses || []).filter(
      (x) => x.businessId === params.businessId
    )) {
      sortOrder += 1;
      items.push({
        id: `cat_${params.businessId}_${c.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'edu_courses',
        sourceId: c.id,
        itemKind: 'course',
        titleFr: c.title,
        titleAr: c.title,
        descFr: 'Formation & Cohorte',
        descAr: 'تكوين وفوج دراسي',
        priceCentimes: dzdToCentimes(Number(c.feeDzd || c.tuitionDzd || 0)),
        priceOnRequest: false,
        currency: 'DZD',
        stockQty: null,
        available: c.isActive !== false,
        isVisible: visibilityBySourceId.get(c.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
    for (const sv of params.source.services.filter((sv) => sv.businessId === params.businessId)) {
      sortOrder += 1;
      items.push({
        id: `cat_${params.businessId}_${sv.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'services',
        sourceId: sv.id,
        itemKind: 'service',
        titleFr: sv.name,
        titleAr: sv.name,
        descFr: 'Atelier & Accompagnement',
        descAr: 'ورشة ومرافقة',
        priceCentimes: dzdToCentimes(Number(sv.price || 0)),
        priceOnRequest: false,
        currency: 'DZD',
        stockQty: null,
        available: sv.isActive !== false,
        isVisible: visibilityBySourceId.get(sv.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
    for (const p of params.source.products.filter((p) => p.businessId === params.businessId)) {
      sortOrder += 1;
      const qty = typeof p.stockQuantity === 'number' ? p.stockQuantity : 0;
      items.push({
        id: `cat_${params.businessId}_${p.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'products',
        sourceId: p.id,
        itemKind: 'product',
        titleFr: p.name,
        titleAr: p.name,
        descFr: p.category || 'Manuels & Matériel',
        descAr: p.category || 'كتب ومستلزمات',
        priceCentimes: dzdToCentimes(Number(p.price?.amount || 0)),
        priceOnRequest: Boolean(params.priceOnRequestAll),
        currency: 'DZD',
        stockQty: qty,
        available: qty > 0 && p.isActive !== false,
        isVisible: visibilityBySourceId.get(p.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
  }

  if (params.category === 'project_milestone') {
    for (const sv of params.source.services.filter(
      (sv) => !sv.businessId || sv.businessId === params.businessId
    )) {
      sortOrder += 1;
      items.push({
        id: `cat_${params.businessId}_${sv.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'services',
        sourceId: sv.id,
        itemKind: 'service',
        titleFr: sv.name,
        titleAr: sv.name,
        descFr: 'Prestation & Activation',
        descAr: 'خدمة وتنشيط ميداني',
        priceCentimes: dzdToCentimes(Number(sv.price || 0)),
        priceOnRequest: true,
        currency: 'DZD',
        stockQty: null,
        available: sv.isActive !== false,
        isVisible: visibilityBySourceId.get(sv.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
    for (const p of params.source.products.filter((p) => p.businessId === params.businessId)) {
      sortOrder += 1;
      const qty = typeof p.stockQuantity === 'number' ? p.stockQuantity : 0;
      items.push({
        id: `cat_${params.businessId}_${p.id}`,
        siteId: params.siteId,
        businessId: params.businessId,
        sourceTable: 'products',
        sourceId: p.id,
        itemKind: 'product',
        titleFr: p.name,
        titleAr: p.name,
        descFr: p.category || 'Matériel & PLV',
        descAr: p.category || 'عتاد وتجهيزات',
        priceCentimes: dzdToCentimes(Number(p.price?.amount || 0)),
        priceOnRequest: Boolean(params.priceOnRequestAll),
        currency: 'DZD',
        stockQty: qty,
        available: qty > 0 && p.isActive !== false,
        isVisible: visibilityBySourceId.get(p.id) ?? true,
        sortOrder,
        updatedAt: nowIso,
      });
    }
  }

  return items;
}

async function syncSiteSnapshotToServer(site: BusinessSiteRecord): Promise<void> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
  try {
    await fetch('/api/sites/sync-public', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ site }),
    });
  } catch (err) {
    console.warn('[websiteService] /api/sites/sync-public skipped:', err);
  }
}

export const websiteService = {
  getSiteForBusiness(businessId: string): BusinessSiteRecord | null {
    return readSites().find((s) => s.businessId === businessId) || null;
  },

  initializeOrLoadSiteFromBusiness(params: {
    business: Business;
    branch?: Branch;
    config?: BusinessCategoryConfig;
    source: LiveErpSourceBundle;
  }): BusinessSiteRecord {
    const existing = websiteService.getSiteForBusiness(params.business.id);
    const cat = normalizeBusinessCategory(params.business.category) as BusinessCategory;
    if (existing) {
      const updatedCatalog = buildCatalogFromErp({
        siteId: existing.id,
        businessId: params.business.id,
        category: cat,
        existingCatalog: existing.catalogItems,
        source: params.source,
        priceOnRequestAll: existing.tradeVariant === 'price_on_request',
      });
      const updatedSite: BusinessSiteRecord = {
        ...existing,
        draftContent: {
          ...existing.draftContent,
          logoUrl: existing.draftContent.logoUrl || params.business.logoUrl,
        },
        catalogItems: updatedCatalog,
      };
      const all = readSites().map((s) => (s.id === existing.id ? updatedSite : s));
      writeSites(all);
      void syncSiteSnapshotToServer(updatedSite);
      return updatedSite;
    }

    const template = getCategoryWebsiteTemplate(cat);
    const siteId = `site_${params.business.id}`;
    const slug = slugifyBusinessName(params.business.displayName || params.business.name);
    const nowIso = new Date().toISOString();
    const wilayaCode = Number(params.config?.fiscalProfile?.wilayaCode || 16);

    const site: BusinessSiteRecord = {
      id: siteId,
      accountId: params.business.accountId,
      businessId: params.business.id,
      branchId: params.branch?.id || null,
      context: cat,
      slug,
      slugHistory: [],
      status: 'draft',
      templateKey: template.templateKey,
      tradeVariant: template.defaultVariant,
      defaultLang: 'fr',
      draftContent: buildDefaultDraftContent({
        businessName: params.business.displayName || params.business.name,
        category: cat,
        logoUrl: params.business.logoUrl,
        tradeVariant: template.defaultVariant,
      }),
      draftUpdatedAt: nowIso,
      settings: {
        siteId,
        businessId: params.business.id,
        languages: ['fr', 'ar', 'en'],
        phone: params.business.phone || params.branch?.phone || '',
        whatsapp: params.business.phone || params.branch?.phone || '',
        email: params.config?.fiscalProfile?.email || '',
        addressFr: params.business.address || params.branch?.address || '',
        addressAr: params.business.address || params.branch?.address || '',
        wilayaCode: Number.isFinite(wilayaCode) ? wilayaCode : 16,
        paymentOptions: {
          cod: template.supportsDirectOrder,
          pickupCash: true,
          ccpBaridimobInfo: template.supportsDirectOrder,
        },
        shippingOptions: {
          pickup: true,
          localDelivery: template.supportsDirectOrder,
          wilayaCourier: template.supportsDirectOrder,
        },
        wilayaDeliveryFees: getDefaultWilayaDeliveryFeesCentimes(
          Number.isFinite(wilayaCode) ? wilayaCode : 16
        ),
        hours: defaultHours(),
        afterSubmitMessageFr:
          'Votre demande a bien été enregistrée. Notre équipe vous contactera rapidement.',
        afterSubmitMessageAr:
          'تم تسجيل طلبكم بنجاح. سيتواصل معكم فريقنا في أقرب وقت.',
        privacyNoticeFr: getNeutralPrivacyNotice('fr'),
        privacyNoticeAr: getNeutralPrivacyNotice('ar'),
      },
      catalogItems: buildCatalogFromErp({
        siteId,
        businessId: params.business.id,
        category: cat,
        existingCatalog: [],
        source: params.source,
      }),
      showcaseItems: [],
      versions: [],
      analytics: {
        views: 0,
        shares: 0,
        submissions: 0,
        whatsappClicks: 0,
        callClicks: 0,
        utmSources: {},
      },
      updatedAt: nowIso,
    };

    writeSites([...readSites(), site]);
    void syncSiteSnapshotToServer(site);
    return site;
  },

  resyncLiveCatalogPricesAndStock(
    siteId: string,
    source: LiveErpSourceBundle
  ): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx < 0) return null;
    const site = sites[idx];
    const updatedCatalog = buildCatalogFromErp({
      siteId: site.id,
      businessId: site.businessId,
      category: site.context,
      existingCatalog: site.catalogItems,
      source,
      priceOnRequestAll: site.tradeVariant === 'price_on_request',
    });
    const updated: BusinessSiteRecord = {
      ...site,
      catalogItems: updatedCatalog,
      updatedAt: new Date().toISOString(),
    };
    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);
    return updated;
  },

  saveDraftAutosave(
    siteId: string,
    patch: {
      slug?: string;
      defaultLang?: 'fr' | 'ar' | 'en';
      tradeVariant?: string;
      draftContent?: Partial<SiteDraftContent>;
      settings?: Partial<SiteSettingsRecord>;
    }
  ): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx < 0) return null;
    const current = sites[idx];
    const nowIso = new Date().toISOString();

    let nextSlug = current.slug;
    const nextHistory = [...current.slugHistory];
    if (patch.slug && slugifyBusinessName(patch.slug) !== current.slug) {
      nextHistory.push(current.slug);
      nextSlug = slugifyBusinessName(patch.slug);
    }

    const template = getCategoryWebsiteTemplate(
      current.context,
      patch.tradeVariant ?? current.tradeVariant
    );

    const updated: BusinessSiteRecord = {
      ...current,
      slug: nextSlug,
      slugHistory: Array.from(new Set(nextHistory)),
      defaultLang: patch.defaultLang ?? current.defaultLang,
      tradeVariant: patch.tradeVariant ?? current.tradeVariant,
      templateKey: template.templateKey,
      draftContent: {
        ...current.draftContent,
        ...(patch.draftContent || {}),
      },
      settings: {
        ...current.settings,
        ...(patch.settings || {}),
        socialLinks: patch.settings?.socialLinks
          ? { ...(current.settings.socialLinks || {}), ...patch.settings.socialLinks }
          : current.settings.socialLinks,
      },
      draftUpdatedAt: nowIso,
      updatedAt: nowIso,
    };

    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);
    return updated;
  },

  publishSiteVersion(params: {
    siteId: string;
    businessName: string;
    staffId?: string | null;
  }): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === params.siteId);
    if (idx < 0) return null;
    const current = sites[idx];
    if (current.status === 'suspended') {
      return current;
    }

    const nowIso = new Date().toISOString();
    const nextVersionNum = (current.publishedVersionNumber || 0) + 1;
    const versionRecord: SiteVersionSnapshot = {
      id: makeId('sver'),
      siteId: current.id,
      versionNumber: nextVersionNum,
      snapshot: {
        businessName: params.businessName,
        category: current.context,
        templateKey: current.templateKey,
        tradeVariant: current.tradeVariant || undefined,
        defaultLang: current.defaultLang,
        content: { ...current.draftContent },
        settings: { ...current.settings },
      },
      publishedByStaffId: params.staffId || null,
      publishedAt: nowIso,
    };

    const updated: BusinessSiteRecord = {
      ...current,
      status: 'published',
      publishedVersionId: versionRecord.id,
      publishedVersionNumber: nextVersionNum,
      publishedAt: nowIso,
      versions: [versionRecord, ...current.versions].slice(0, 20),
      updatedAt: nowIso,
    };

    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);
    return updated;
  },

  rollbackToVersion(siteId: string, versionId: string): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx < 0) return null;
    const current = sites[idx];
    const target = current.versions.find((v) => v.id === versionId);
    if (!target) return null;

    const nowIso = new Date().toISOString();
    const updated: BusinessSiteRecord = {
      ...current,
      publishedVersionId: target.id,
      publishedVersionNumber: target.versionNumber,
      draftContent: { ...target.snapshot.content },
      settings: { ...target.snapshot.settings },
      draftUpdatedAt: nowIso,
      updatedAt: nowIso,
    };
    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);
    return updated;
  },

  toggleSiteOnlineStatus(siteId: string): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx < 0) return null;
    const current = sites[idx];
    if (current.status === 'suspended') {
      return current;
    }

    const nextStatus = current.status === 'published' ? 'disabled' : 'published';
    const updated: BusinessSiteRecord = {
      ...current,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);
    return updated;
  },

  toggleCatalogItemVisibility(siteId: string, catalogItemId: string): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx < 0) return null;
    const current = sites[idx];
    const updated: BusinessSiteRecord = {
      ...current,
      catalogItems: current.catalogItems.map((c) =>
        c.id === catalogItemId ? { ...c, isVisible: !c.isVisible } : c
      ),
      updatedAt: new Date().toISOString(),
    };
    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);
    return updated;
  },

  addShowcaseItem(
    siteId: string,
    input: Omit<SiteShowcaseItem, 'id' | 'siteId' | 'sortOrder' | 'createdAt'>
  ): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx < 0) return null;
    const current = sites[idx];
    const item: SiteShowcaseItem = {
      ...input,
      id: makeId('show'),
      siteId,
      sortOrder: current.showcaseItems.length + 1,
      createdAt: new Date().toISOString(),
    };
    const updated: BusinessSiteRecord = {
      ...current,
      showcaseItems: [...current.showcaseItems, item],
      updatedAt: new Date().toISOString(),
    };
    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);
    return updated;
  },

  removeShowcaseItem(siteId: string, showcaseId: string): BusinessSiteRecord | null {
    const sites = readSites();
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx < 0) return null;
    const current = sites[idx];
    const targetItem = current.showcaseItems.find((i) => i.id === showcaseId);
    const updated: BusinessSiteRecord = {
      ...current,
      showcaseItems: current.showcaseItems.filter((i) => i.id !== showcaseId),
      updatedAt: new Date().toISOString(),
    };
    sites[idx] = updated;
    writeSites(sites);
    void syncSiteSnapshotToServer(updated);

    if (targetItem?.photoUrl && targetItem.photoUrl.includes('/site-assets/')) {
      const idxMarker = targetItem.photoUrl.indexOf('/site-assets/');
      const pathPart = targetItem.photoUrl.slice(idxMarker + '/site-assets/'.length).split('?')[0];
      if (pathPart) {
        void storageService.deleteScopedFiles('site-assets', [decodeURIComponent(pathPart)]);
      }
    }
    return updated;
  },

  async fetchSubmissions(siteId: string): Promise<SiteSubmissionRecord[]> {
    const cached = readSubmissions().filter((s) => s.siteId === siteId);
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return cached;
    try {
      const resp = await fetch(`/api/sites/${encodeURIComponent(siteId)}/submissions`);
      if (!resp.ok) return cached;
      const data = (await resp.json()) as {
        ok?: boolean;
        submissions?: SiteSubmissionRecord[];
      };
      if (Array.isArray(data.submissions)) {
        const mergedMap = new Map<string, SiteSubmissionRecord>();
        for (const c of cached) mergedMap.set(c.id, c);
        for (const s of data.submissions) {
          const prev = mergedMap.get(s.id);
          mergedMap.set(s.id, prev ? { ...s, ...prev, status: prev.status || s.status } : s);
        }
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const others = readSubmissions().filter((s) => s.siteId !== siteId);
        writeSubmissions([...others, ...merged]);
        return merged;
      }
    } catch {
      // return local cache safely
    }
    return cached;
  },

  async transitionSubmissionStatus(params: {
    siteId: string;
    submissionId: string;
    nextStatus: WebsiteSubmissionStatus;
    deductStockCallback?: (items: Array<{ productId: string; quantity: number }>) => void;
    convertedLinkType?: TaskLinkType;
    convertedLinkId?: string;
  }): Promise<SiteSubmissionRecord | null> {
    const all = readSubmissions();
    const idx = all.findIndex((s) => s.id === params.submissionId && s.siteId === params.siteId);
    if (idx < 0) return null;
    const current = all[idx];
    const nowIso = new Date().toISOString();

    const shouldDeduct =
      !current.stockDeductedAt &&
      (params.nextStatus === 'confirmed' ||
        params.nextStatus === 'preparing' ||
        params.nextStatus === 'converted') &&
      current.items.length > 0;

    if (shouldDeduct && params.deductStockCallback) {
      const stockLines = current.items
        .filter((it) => it.sourceTable === 'products' && Boolean(it.sourceId))
        .map((it) => ({
          productId: String(it.sourceId),
          quantity: Math.max(1, it.quantity),
        }));
      if (stockLines.length > 0) {
        params.deductStockCallback(stockLines);
      }
    }

    const updated: SiteSubmissionRecord = {
      ...current,
      status: params.nextStatus,
      stockDeductedAt: shouldDeduct ? nowIso : current.stockDeductedAt,
      convertedLinkType: params.convertedLinkType ?? current.convertedLinkType,
      convertedLinkId: params.convertedLinkId ?? current.convertedLinkId,
      updatedAt: nowIso,
    };

    all[idx] = updated;
    writeSubmissions(all);

    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      try {
        await fetch(
          `/api/sites/${encodeURIComponent(params.siteId)}/submissions/${encodeURIComponent(
            params.submissionId
          )}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: updated.status,
              stockDeductedAt: updated.stockDeductedAt,
              convertedLinkType: updated.convertedLinkType,
              convertedLinkId: updated.convertedLinkId,
            }),
          }
        );
      } catch (err) {
        console.warn('[websiteService] submission status patch skipped:', err);
      }
    }
    return updated;
  },

  buildErpConversionTarget(params: {
    category: BusinessCategory;
    submission: SiteSubmissionRecord;
  }): {
    linkType: TaskLinkType;
    erpRecordId: string;
    saleRecord?: Partial<Sale>;
    appointmentRecord?: Partial<Appointment>;
    bookingRecord?: Partial<RentalBooking>;
    leadPayload: {
      name: string;
      phone: string;
      source: 'website';
      siteSubmissionId: string;
    };
  } {
    const sub = params.submission;
    const erpRecordId = makeId('web_erp');
    const baseLead = {
      name: sub.customerName,
      phone: sub.customerPhone,
      source: 'website' as const,
      siteSubmissionId: sub.id,
    };

    if (params.category === 'pos_inventory' && sub.kind === 'order') {
      return {
        linkType: 'pos_order',
        erpRecordId,
        saleRecord: {
          id: erpRecordId,
          totalAmount: Math.round(sub.computedTotalCentimes / 100),
          source: 'website',
          siteSubmissionId: sub.id,
          createdAt: new Date().toISOString(),
        } as Partial<Sale>,
        leadPayload: baseLead,
      };
    }

    if (
      params.category === 'appointment_service' ||
      params.category === 'medical_clinic'
    ) {
      return {
        linkType:
          params.category === 'medical_clinic' ? 'patient_appointment' : 'appointment',
        erpRecordId,
        appointmentRecord: {
          id: erpRecordId,
          clientName: sub.customerName,
          status: 'Booked',
          source: 'website',
          siteSubmissionId: sub.id,
        } as Partial<Appointment>,
        leadPayload: baseLead,
      };
    }

    if (params.category === 'rental_booking') {
      return {
        linkType: 'rental_booking',
        erpRecordId,
        leadPayload: baseLead,
      };
    }

    if (params.category === 'trading_commercial') {
      return {
        linkType: 'commercial_doc',
        erpRecordId,
        leadPayload: baseLead,
      };
    }

    if (params.category === 'education_cohort') {
      return {
        linkType: 'student_admission',
        erpRecordId,
        leadPayload: baseLead,
      };
    }

    if (params.category === 'project_milestone') {
      return {
        linkType: 'project_deliverable',
        erpRecordId,
        leadPayload: baseLead,
      };
    }

    return {
      linkType: 'member',
      erpRecordId,
      leadPayload: baseLead,
    };
  },

  exportSubmissionsCsv(submissions: SiteSubmissionRecord[]): string {
    const header = [
      'Reference',
      'Date',
      'Kind',
      'Status',
      'Customer',
      'Phone',
      'Wilaya',
      'DeliveryMode',
      'PaymentMethod',
      'Subtotal_DZD',
      'DeliveryFee_DZD',
      'Total_DZD',
      'UTM_Source',
    ]
      .map(sanitizeCsvCell)
      .join(',');

    const rows = submissions.map((s) =>
      [
        s.referenceCode,
        s.createdAt,
        s.kind,
        s.status,
        s.customerName,
        s.customerPhone,
        s.wilayaCode ?? '',
        s.deliveryMode,
        s.paymentMethod,
        (s.computedSubtotalCentimes / 100).toFixed(2),
        (s.deliveryFeeCentimes / 100).toFixed(2),
        (s.computedTotalCentimes / 100).toFixed(2),
        s.utmSource || 'direct',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );

    return [header, ...rows].join('\r\n');
  },

  computeInboxSalesTotals(submissions: SiteSubmissionRecord[]) {
    const today = toAlgiersDateString(new Date());
    let totalOrders = 0;
    let totalConfirmedDzdCentimes = 0;
    let todayDzdCentimes = 0;
    let pendingCount = 0;

    for (const s of submissions) {
      if (s.status === 'new') pendingCount += 1;
      if (s.status === 'rejected' || s.status === 'cancelled') continue;
      if (s.computedTotalCentimes > 0) {
        totalOrders += 1;
        totalConfirmedDzdCentimes += s.computedTotalCentimes;
        if (toAlgiersDateString(new Date(s.createdAt)) === today) {
          todayDzdCentimes += s.computedTotalCentimes;
        }
      }
    }

    return {
      totalSubmissions: submissions.length,
      pendingCount,
      totalOrders,
      totalConfirmedDzdCentimes,
      todayDzdCentimes,
    };
  },
};
