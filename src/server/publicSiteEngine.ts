import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BusinessSiteRecord,
  RewardVoucher,
  SiteSubmissionLineItem,
  SiteSubmissionRecord,
  WebsiteSubmissionStatus,
} from '../types/index';
import { ALGERIAN_WILAYAS, getWilayaByCode } from '../utils/algerianWilayas';
import {
  escapeHtml,
  extractConfiguredSocialLinks,
  getCategoryWebsiteTemplate,
  getNeutralPrivacyNotice,
  sanitizePublicHref,
  type SocialPlatformKey,
} from '../utils/categoryContextRegistry';

const publicSiteStore = new Map<string, BusinessSiteRecord>(); // keyed by siteId
const slugToSiteId = new Map<string, string>();
const domainToSiteId = new Map<string, string>();
const submissionStore = new Map<string, SiteSubmissionRecord[]>(); // keyed by siteId
const submissionIdempotency = new Map<string, SiteSubmissionRecord>();
const parcelLookupStore = new Map<string, { businessId: string; status: string; updatedAt: string; wilayaName: string }>();
const publicVoucherStore = new Map<string, Map<string, RewardVoucher>>(); // businessId -> upperCode -> voucher

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getSiteAdminSupabase(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key || !url.startsWith('http')) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function persistPublicSiteToSupabase(site: BusinessSiteRecord): Promise<void> {
  const admin = getSiteAdminSupabase();
  if (!admin || !UUID_RE.test(site.id) || !UUID_RE.test(site.accountId) || !UUID_RE.test(site.businessId)) {
    return;
  }
  try {
    await admin.from('sites').upsert(
      {
        id: site.id,
        account_id: site.accountId,
        business_id: site.businessId,
        branch_id: site.branchId && UUID_RE.test(site.branchId) ? site.branchId : null,
        context: site.context,
        slug: site.slug,
        slug_history: site.slugHistory || [],
        status: site.status,
        suspension_reason: site.suspensionReason || null,
        suspended_at: site.suspendedAt || null,
        template_key: site.templateKey,
        trade_variant: site.tradeVariant || null,
        default_lang: site.defaultLang,
        published_version_id: site.publishedVersionId && UUID_RE.test(site.publishedVersionId) ? site.publishedVersionId : null,
        draft_content: site.draftContent || {},
        draft_updated_at: site.draftUpdatedAt || site.updatedAt,
        published_at: site.publishedAt || null,
        plan_flags: site.planFlags || {},
        updated_at: site.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (site.settings) {
      await admin.from('site_settings').upsert(
        {
          account_id: site.accountId,
          business_id: site.businessId,
          site_id: site.id,
          languages: site.settings.languages || ['fr', 'ar'],
          whatsapp: site.settings.whatsapp || null,
          phone: site.settings.phone || null,
          email: site.settings.email || null,
          address_fr: site.settings.addressFr || null,
          address_ar: site.settings.addressAr || null,
          wilaya_code: site.settings.wilayaCode ?? null,
          payment_options: site.settings.paymentOptions || {},
          shipping_options: site.settings.shippingOptions || {},
          wilaya_delivery_fees: site.settings.wilayaDeliveryFees || {},
          hours: site.settings.hours || {},
          after_submit_message: {
            fr: site.settings.afterSubmitMessageFr,
            ar: site.settings.afterSubmitMessageAr,
          },
          privacy_notice_fr: site.settings.privacyNoticeFr || null,
          privacy_notice_ar: site.settings.privacyNoticeAr || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'site_id' }
      );
    }
  } catch (err) {
    console.warn('[publicSiteEngine] supabase site upsert failed:', err);
  }
}

async function persistSiteSubmissionToSupabase(sub: SiteSubmissionRecord): Promise<void> {
  const admin = getSiteAdminSupabase();
  if (!admin || !UUID_RE.test(sub.accountId) || !UUID_RE.test(sub.businessId) || !UUID_RE.test(sub.siteId)) {
    return;
  }
  try {
    await admin.from('site_submissions').upsert(
      {
        id: UUID_RE.test(sub.id) ? sub.id : crypto.randomUUID(),
        account_id: sub.accountId,
        business_id: sub.businessId,
        branch_id: sub.branchId && UUID_RE.test(sub.branchId) ? sub.branchId : null,
        site_id: sub.siteId,
        reference_code: sub.referenceCode,
        kind: sub.kind,
        status: sub.status,
        customer_name: sub.customerName,
        customer_phone: sub.customerPhone,
        customer_email: sub.customerEmail || null,
        wilaya_code: sub.wilayaCode ?? null,
        commune: sub.commune || null,
        delivery_mode: sub.deliveryMode || 'pickup',
        payment_method: sub.paymentMethod || 'cod',
        payload: {
          ...sub.payload,
          items: sub.items,
          clientSubmissionId: sub.id,
        },
        computed_subtotal_centimes: sub.computedSubtotalCentimes,
        delivery_fee_centimes: sub.deliveryFeeCentimes,
        computed_total_centimes: sub.computedTotalCentimes,
        price_rechecked_at: sub.priceRecheckedAt,
        stock_deducted_at: sub.stockDeductedAt || null,
        converted_link_type: sub.convertedLinkType || null,
        converted_link_id: sub.convertedLinkId || null,
        utm_source: sub.utmSource || null,
        utm_medium: sub.utmMedium || null,
        utm_campaign: sub.utmCampaign || null,
        updated_at: sub.updatedAt,
      },
      { onConflict: 'site_id,reference_code' }
    );
  } catch (err) {
    console.warn('[publicSiteEngine] supabase submission upsert failed:', err);
  }
}

export async function hydratePublicSitesFromSupabase(): Promise<number> {
  const admin = getSiteAdminSupabase();
  if (!admin) return 0;
  try {
    const { data: siteRows } = await admin
      .from('sites')
      .select(
        'id, account_id, business_id, branch_id, context, slug, slug_history, status, suspension_reason, suspended_at, template_key, trade_variant, default_lang, published_version_id, draft_content, draft_updated_at, published_at, plan_flags, created_at, updated_at'
      )
      .is('deleted_at', null)
      .limit(1000);
    if (!Array.isArray(siteRows) || siteRows.length === 0) return 0;

    const [{ data: settingsRows }, { data: catalogRows }, { data: subRows }] = await Promise.all([
      admin.from('site_settings').select('*').is('deleted_at', null),
      admin.from('site_catalog_items').select('*').is('deleted_at', null),
      admin.from('site_submissions').select('*').is('deleted_at', null).order('created_at', { ascending: false }).limit(2000),
    ]);

    const settingsBySite = new Map<string, Record<string, unknown>>();
    for (const s of settingsRows || []) {
      settingsBySite.set(String(s.site_id), s as Record<string, unknown>);
    }
    const catalogBySite = new Map<string, Array<Record<string, unknown>>>();
    for (const c of catalogRows || []) {
      const sid = String(c.site_id);
      const arr = catalogBySite.get(sid) || [];
      arr.push(c as Record<string, unknown>);
      catalogBySite.set(sid, arr);
    }

    for (const r of siteRows) {
      const siteId = String(r.id);
      const st = settingsBySite.get(siteId);
      const msg = (st?.after_submit_message as { fr?: string; ar?: string } | undefined) || {};
      const record: BusinessSiteRecord = {
        id: siteId,
        accountId: String(r.account_id),
        businessId: String(r.business_id),
        branchId: r.branch_id ? String(r.branch_id) : undefined,
        context: r.context as BusinessSiteRecord['context'],
        slug: String(r.slug),
        slugHistory: Array.isArray(r.slug_history) ? (r.slug_history as string[]) : [],
        status: r.status as BusinessSiteRecord['status'],
        suspensionReason: (r.suspension_reason as string | null) || undefined,
        suspendedAt: (r.suspended_at as string | null) || undefined,
        templateKey: String(r.template_key || 'modern'),
        tradeVariant: (r.trade_variant as string | null) || undefined,
        defaultLang: (r.default_lang || 'fr') as BusinessSiteRecord['defaultLang'],
        publishedVersionId: (r.published_version_id as string | null) || undefined,
        draftContent: (r.draft_content || {}) as BusinessSiteRecord['draftContent'],
        draftUpdatedAt: String(r.draft_updated_at || r.updated_at),
        publishedAt: (r.published_at as string | null) || undefined,
        planFlags: (r.plan_flags || { allowCustomDomain: false, maxShowcaseItems: 12 }) as BusinessSiteRecord['planFlags'],
        catalogItems: (catalogBySite.get(siteId) || []).map((c) => ({
          id: String(c.id),
          siteId,
          businessId: String(c.business_id),
          sourceTable: String(c.source_table || 'products'),
          sourceId: String(c.source_id || ''),
          itemKind: String(c.item_kind || 'product') as BusinessSiteRecord['catalogItems'][number]['itemKind'],
          titleFr: String(c.title_fr || ''),
          titleAr: String(c.title_ar || ''),
          descFr: (c.desc_fr as string | null) || undefined,
          descAr: (c.desc_ar as string | null) || undefined,
          priceCentimes: Number(c.price_centimes || 0),
          priceOnRequest: Boolean(c.price_on_request),
          currency: String(c.currency || 'DZD'),
          stockQty: c.stock_qty != null ? Number(c.stock_qty) : null,
          available: Boolean(c.available),
          isVisible: Boolean(c.is_visible),
          photoUrl: (c.photo_url as string | null) || undefined,
          badgeFr: (c.badge_fr as string | null) || undefined,
          badgeAr: (c.badge_ar as string | null) || undefined,
          sortOrder: Number(c.sort_order || 0),
          updatedAt: String(c.updated_at || new Date().toISOString()),
        })),
        showcaseItems: [],
        versions: [],
        settings: {
          siteId,
          businessId: String(r.business_id),
          languages: Array.isArray(st?.languages) ? (st.languages as ('fr' | 'ar' | 'en')[]) : ['fr', 'ar'],
          whatsapp: (st?.whatsapp as string | null) || '',
          phone: (st?.phone as string | null) || '',
          email: (st?.email as string | null) || '',
          addressFr: (st?.address_fr as string | null) || '',
          addressAr: (st?.address_ar as string | null) || '',
          wilayaCode: st?.wilaya_code != null ? Number(st.wilaya_code) : undefined,
          paymentOptions: (st?.payment_options || { cod: true, pickupCash: true, ccpBaridimobInfo: false }) as BusinessSiteRecord['settings']['paymentOptions'],
          shippingOptions: (st?.shipping_options || { pickup: true, localDelivery: true, wilayaCourier: true }) as BusinessSiteRecord['settings']['shippingOptions'],
          wilayaDeliveryFees: (st?.wilaya_delivery_fees || {}) as Record<string, number>,
          hours: (st?.hours || {}) as BusinessSiteRecord['settings']['hours'],
          afterSubmitMessageFr: msg.fr || 'Merci ! Votre demande est enregistrée.',
          afterSubmitMessageAr: msg.ar || 'شكراً لكم! تم تسجيل طلبكم بنجاح.',
          privacyNoticeFr: (st?.privacy_notice_fr as string | null) || undefined,
          privacyNoticeAr: (st?.privacy_notice_ar as string | null) || undefined,
        },
        analytics: {
          views: 0,
          shares: 0,
          whatsappClicks: 0,
          callClicks: 0,
          submissions: 0,
          utmSources: {},
        },
        createdAt: String(r.created_at || new Date().toISOString()),
        updatedAt: String(r.updated_at || new Date().toISOString()),
      };
      publicSiteStore.set(record.id, record);
      slugToSiteId.set(record.slug.toLowerCase(), record.id);
      for (const prevSlug of record.slugHistory || []) {
        if (!slugToSiteId.has(prevSlug.toLowerCase())) {
          slugToSiteId.set(prevSlug.toLowerCase(), record.id);
        }
      }
    }

    for (const s of subRows || []) {
      const sid = String(s.site_id);
      const payload = (s.payload || {}) as Record<string, unknown>;
      const rec: SiteSubmissionRecord = {
        id: typeof payload.clientSubmissionId === 'string' ? payload.clientSubmissionId : String(s.id),
        accountId: String(s.account_id),
        businessId: String(s.business_id),
        branchId: s.branch_id ? String(s.branch_id) : undefined,
        siteId: sid,
        referenceCode: String(s.reference_code),
        kind: s.kind as SiteSubmissionRecord['kind'],
        status: s.status as WebsiteSubmissionStatus,
        customerName: String(s.customer_name || ''),
        customerPhone: String(s.customer_phone || ''),
        customerEmail: (s.customer_email as string | null) || undefined,
        wilayaCode: s.wilaya_code != null ? Number(s.wilaya_code) : undefined,
        commune: (s.commune as string | null) || undefined,
        deliveryMode: (s.delivery_mode || 'pickup') as SiteSubmissionRecord['deliveryMode'],
        paymentMethod: (s.payment_method || 'cod') as SiteSubmissionRecord['paymentMethod'],
        items: Array.isArray(payload.items) ? (payload.items as SiteSubmissionLineItem[]) : [],
        payload: {
          notes: typeof payload.notes === 'string' ? payload.notes : '',
          preferredDate: typeof payload.preferredDate === 'string' ? payload.preferredDate : undefined,
          regulatedLightMode: Boolean(payload.regulatedLightMode),
          signupType: payload.signupType === 'client_brief' || payload.signupType === 'talent' ? payload.signupType : undefined,
          voucherId: typeof payload.voucherId === 'string' ? payload.voucherId : undefined,
          voucherCode: typeof payload.voucherCode === 'string' ? payload.voucherCode : undefined,
          voucherDiscountCentimes: typeof payload.voucherDiscountCentimes === 'number' ? payload.voucherDiscountCentimes : undefined,
        },
        computedSubtotalCentimes: Number(s.computed_subtotal_centimes || 0),
        deliveryFeeCentimes: Number(s.delivery_fee_centimes || 0),
        computedTotalCentimes: Number(s.computed_total_centimes || 0),
        priceRecheckedAt: String(s.price_rechecked_at || s.created_at),
        stockDeductedAt: (s.stock_deducted_at as string | null) || null,
        convertedLinkType: (s.converted_link_type as SiteSubmissionRecord['convertedLinkType']) || undefined,
        convertedLinkId: (s.converted_link_id as string | null) || undefined,
        utmSource: (s.utm_source as string | null) || undefined,
        utmMedium: (s.utm_medium as string | null) || undefined,
        utmCampaign: (s.utm_campaign as string | null) || undefined,
        createdAt: String(s.created_at || new Date().toISOString()),
        updatedAt: String(s.updated_at || new Date().toISOString()),
      };
      const arr = submissionStore.get(sid) || [];
      arr.push(rec);
      submissionStore.set(sid, arr);
    }

    return siteRows.length;
  } catch (err) {
    console.warn('[publicSiteEngine] supabase hydration failed:', err);
    return 0;
  }
}

// CGNAT-safe sliding-window limiter: keyed by ip+uaHash+slug so shared mobile/carrier NAT IPs don't falsely collide
const rateBuckets = new Map<string, number[]>();

export function syncPublicSiteSnapshotToServer(site: BusinessSiteRecord): BusinessSiteRecord {
  publicSiteStore.set(site.id, structuredClone(site));
  slugToSiteId.set(site.slug.toLowerCase(), site.id);
  for (const prevSlug of site.slugHistory || []) {
    if (!slugToSiteId.has(prevSlug.toLowerCase())) {
      slugToSiteId.set(prevSlug.toLowerCase(), site.id);
    }
  }
  void persistPublicSiteToSupabase(site);
  return site;
}

export function registerCustomDomainHost(hostname: string, siteId: string): void {
  const clean = hostname.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  if (clean) domainToSiteId.set(clean, siteId);
}

export function resolveSiteBySlugOrHost(slug?: string, hostHeader?: string): BusinessSiteRecord | null {
  if (slug) {
    const id = slugToSiteId.get(slug.trim().toLowerCase());
    if (id) return publicSiteStore.get(id) || null;
  }
  if (hostHeader) {
    const bareHost = hostHeader.split(':')[0].trim().toLowerCase();
    const id = domainToSiteId.get(bareHost);
    if (id) return publicSiteStore.get(id) || null;
  }
  return null;
}

export function listAllPublicSites(): BusinessSiteRecord[] {
  return Array.from(publicSiteStore.values());
}

export function setParcelTrackingProjection(
  trackingNumber: string,
  info: { businessId: string; status: string; updatedAt: string; wilayaName: string }
): void {
  parcelLookupStore.set(trackingNumber.trim().toUpperCase(), info);
}

export function syncPublicVouchersForBusiness(
  businessId: string,
  vouchers: RewardVoucher[]
): number {
  const byCode = new Map<string, RewardVoucher>();
  for (const v of vouchers) {
    if (!v || v.businessId !== businessId || v.deletedAt) continue;
    const key = String(v.codeDisplay || '').trim().toUpperCase();
    if (!key) continue;
    byCode.set(key, structuredClone(v));
  }
  publicVoucherStore.set(businessId, byCode);
  return byCode.size;
}

export function validatePublicSiteVoucher(
  slug: string,
  rawCode: string,
  subtotalCentimes = 0
):
  | {
      ok: true;
      voucherId: string;
      codeDisplay: string;
      rewardKind: RewardVoucher['rewardKind'];
      rewardValue: number;
      discountCentimes: number;
    }
  | { ok: false; error: string } {
  const site = resolveSiteBySlugOrHost(slug);
  if (!site) return { ok: false, error: 'SITE_NOT_FOUND' };
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { ok: false, error: 'VOUCHER_CODE_REQUIRED' };
  const bizMap = publicVoucherStore.get(site.businessId);
  const v = bizMap?.get(code);
  if (!v || v.deletedAt) return { ok: false, error: 'VOUCHER_NOT_FOUND' };
  if (v.status !== 'active' || v.usedCount >= v.maxUses) {
    return { ok: false, error: 'VOUCHER_ALREADY_USED' };
  }
  const nowIso = new Date().toISOString();
  if (v.expiresAt && v.expiresAt < nowIso) {
    return { ok: false, error: 'VOUCHER_EXPIRED' };
  }
  const safeSub = Math.max(0, Math.round(Number(subtotalCentimes || 0)));
  let discountCentimes = 0;
  if (v.rewardKind === 'credit_centimes' || v.rewardKind === 'discount_fixed_centimes') {
    discountCentimes = Math.min(safeSub, Math.max(0, Math.round(Number(v.rewardValue || 0))));
  } else if (v.rewardKind === 'discount_percent') {
    const pct = Math.min(100, Math.max(0, Number(v.rewardValue || 0)));
    discountCentimes = Math.min(safeSub, Math.round((safeSub * pct) / 100));
  }
  return {
    ok: true,
    voucherId: v.id,
    codeDisplay: v.codeDisplay,
    rewardKind: v.rewardKind,
    rewardValue: v.rewardValue,
    discountCentimes,
  };
}

export function checkCgnatRateLimit(params: {
  ip: string;
  userAgent: string;
  slug: string;
  maxRequests?: number;
  windowMs?: number;
  nowMs?: number;
}): { allowed: boolean; retryAfterSec: number } {
  const nowMs = params.nowMs ?? Date.now();
  const windowMs = params.windowMs ?? 60_000;
  const maxRequests = params.maxRequests ?? 15;
  const uaHash = crypto
    .createHash('sha256')
    .update(params.userAgent || 'unknown')
    .digest('hex')
    .slice(0, 12);
  const key = `${params.ip || '127.0.0.1'}::${uaHash}::${params.slug}`;
  const recent = (rateBuckets.get(key) || []).filter((ts) => nowMs - ts < windowMs);
  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000)),
    };
  }
  recent.push(nowMs);
  rateBuckets.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

export function recordSiteBeaconEvent(
  slug: string,
  eventType: 'view' | 'share' | 'whatsapp' | 'call',
  utmSource?: string
): boolean {
  const site = resolveSiteBySlugOrHost(slug);
  if (!site) return false;
  if (eventType === 'view') site.analytics.views += 1;
  if (eventType === 'share') site.analytics.shares += 1;
  if (eventType === 'whatsapp') site.analytics.whatsappClicks += 1;
  if (eventType === 'call') site.analytics.callClicks += 1;
  if (utmSource) {
    const cleanUtm = utmSource.trim().slice(0, 40);
    site.analytics.utmSources[cleanUtm] = (site.analytics.utmSources[cleanUtm] || 0) + 1;
  }
  publicSiteStore.set(site.id, site);
  return true;
}

export interface PublicSubmissionInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  wilayaCode?: number;
  commune?: string;
  deliveryMode?: 'pickup' | 'local_delivery' | 'wilaya_courier' | 'none';
  paymentMethod?: 'cod' | 'pickup_cash' | 'ccp_baridimob_info' | 'quote_only';
  items?: Array<{ catalogItemId?: string; quantity?: number }>;
  notes?: string;
  preferredDate?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  idempotencyKey?: string;
  honeypot?: string;
  consentGiven?: boolean;
  signupType?: 'client_brief' | 'talent';
  voucherCode?: string;
}

export function createPublicSiteSubmission(
  slug: string,
  input: PublicSubmissionInput
): {
  ok: true;
  submission: SiteSubmissionRecord;
  deduplicated: boolean;
} | {
  ok: false;
  statusCode: number;
  error: string;
} {
  const site = resolveSiteBySlugOrHost(slug);
  if (!site) {
    return { ok: false, statusCode: 404, error: 'SITE_NOT_FOUND' };
  }
  if (site.status !== 'published') {
    return { ok: false, statusCode: 503, error: `SITE_${site.status.toUpperCase()}` };
  }
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: false, statusCode: 400, error: 'BOT_TRAP_TRIGGERED' };
  }

  const name = (input.customerName || '').trim();
  const phone = (input.customerPhone || '').trim();
  if (!name || name.length < 2 || !phone || phone.length < 8) {
    return { ok: false, statusCode: 400, error: 'INVALID_CONTACT_FIELDS' };
  }
  if (input.consentGiven === false) {
    return { ok: false, statusCode: 400, error: 'CONSENT_REQUIRED' };
  }

  if (input.idempotencyKey) {
    const existing = submissionIdempotency.get(`${site.id}::${input.idempotencyKey}`);
    if (existing) {
      return { ok: true, submission: existing, deduplicated: true };
    }
  }

  const tpl = getCategoryWebsiteTemplate(site.context, site.tradeVariant);
  // Recheck authoritative live catalog prices & availability at submit time (NEVER deduct stock here!)
  const verifiedItems: SiteSubmissionLineItem[] = [];
  let subtotalCentimes = 0;

  for (const reqItem of input.items || []) {
    if (!reqItem.catalogItemId) continue;
    const catItem = site.catalogItems.find(
      (c) => c.id === reqItem.catalogItemId && c.isVisible
    );
    if (!catItem) {
      return { ok: false, statusCode: 400, error: 'CATALOG_ITEM_UNAVAILABLE' };
    }
    if (!catItem.available) {
      return { ok: false, statusCode: 409, error: `OUT_OF_STOCK:${catItem.titleFr}` };
    }
    const qty = Math.max(1, Math.min(99, Math.round(Number(reqItem.quantity || 1))));
    if (typeof catItem.stockQty === 'number' && catItem.stockQty >= 0 && qty > catItem.stockQty && catItem.itemKind === 'product') {
      return { ok: false, statusCode: 409, error: `INSUFFICIENT_STOCK:${catItem.titleFr}` };
    }
    const unitPrice = catItem.priceOnRequest ? 0 : Math.max(0, Math.round(catItem.priceCentimes));
    const lineTotal = unitPrice * qty;
    subtotalCentimes += lineTotal;
    verifiedItems.push({
      catalogItemId: catItem.id,
      sourceTable: catItem.sourceTable,
      sourceId: catItem.sourceId,
      title: catItem.titleFr,
      quantity: qty,
      unitPriceCentimes: unitPrice,
      lineTotalCentimes: lineTotal,
    });
  }

  const deliveryMode =
    input.deliveryMode || (tpl.supportsDirectOrder ? 'pickup' : 'none');
  let deliveryFeeCentimes = 0;
  if (deliveryMode === 'wilaya_courier' && input.wilayaCode) {
    deliveryFeeCentimes = Math.max(
      0,
      Math.round(Number(site.settings.wilayaDeliveryFees[String(input.wilayaCode)] ?? 60000))
    );
  } else if (deliveryMode === 'local_delivery') {
    const localCode = String(site.settings.wilayaCode || 16);
    deliveryFeeCentimes = Math.max(
      0,
      Math.round(Number(site.settings.wilayaDeliveryFees[localCode] ?? 30000))
    );
  }

  let voucherId: string | undefined;
  let voucherCodeApplied: string | undefined;
  let voucherDiscountCentimes = 0;
  const rawVoucherCode = (input.voucherCode || '').trim();
  if (rawVoucherCode) {
    const vRes = validatePublicSiteVoucher(slug, rawVoucherCode, subtotalCentimes);
    if (!vRes.ok) {
      const errMsg = 'error' in vRes ? vRes.error : 'VOUCHER_INVALID';
      return { ok: false, statusCode: 400, error: errMsg };
    }
    voucherId = vRes.voucherId;
    voucherCodeApplied = vRes.codeDisplay;
    voucherDiscountCentimes = vRes.discountCentimes;
    const bizMap = publicVoucherStore.get(site.businessId);
    const vEntry = bizMap?.get(vRes.codeDisplay.trim().toUpperCase());
    if (vEntry) {
      const nextUsed = vEntry.usedCount + 1;
      bizMap!.set(vRes.codeDisplay.trim().toUpperCase(), {
        ...vEntry,
        usedCount: nextUsed,
        status: nextUsed >= vEntry.maxUses ? 'reserved' : 'active',
        updatedAt: new Date().toISOString(),
      });
    }
  }

  const netSubtotalCentimes = Math.max(0, subtotalCentimes - voucherDiscountCentimes);
  const totalCentimes = netSubtotalCentimes + deliveryFeeCentimes;
  const list = submissionStore.get(site.id) || [];
  const seq = list.length + 1;
  const year = new Date().getUTCFullYear();
  const referenceCode = `WEB-${year}-${String(seq).padStart(4, '0')}`;
  const nowIso = new Date().toISOString();

  const submission: SiteSubmissionRecord = {
    id: `sub_${crypto.randomUUID()}`,
    accountId: site.accountId,
    businessId: site.businessId,
    branchId: site.branchId,
    siteId: site.id,
    referenceCode,
    kind: tpl.submissionKind,
    status: 'new',
    customerName: name,
    customerPhone: phone,
    customerEmail: input.customerEmail?.trim() || undefined,
    wilayaCode: input.wilayaCode,
    commune: input.commune?.trim() || undefined,
    deliveryMode,
    paymentMethod:
      input.paymentMethod || (tpl.supportsDirectOrder ? 'cod' : 'quote_only'),
    items: verifiedItems,
    payload: {
      notes: tpl.isRegulatedLight ? '' : (input.notes || '').trim().slice(0, 600),
      preferredDate: input.preferredDate || undefined,
      regulatedLightMode: tpl.isRegulatedLight,
      signupType: input.signupType || undefined,
      voucherId,
      voucherCode: voucherCodeApplied,
      voucherDiscountCentimes,
    },
    computedSubtotalCentimes: subtotalCentimes,
    deliveryFeeCentimes,
    computedTotalCentimes: totalCentimes,
    priceRecheckedAt: nowIso,
    stockDeductedAt: null, // Strictly NEVER deducted until staff clicks Accept
    utmSource: input.utmSource,
    utmMedium: input.utmMedium,
    utmCampaign: input.utmCampaign,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  list.unshift(submission);
  submissionStore.set(site.id, list);
  if (input.idempotencyKey) {
    submissionIdempotency.set(`${site.id}::${input.idempotencyKey}`, submission);
  }
  site.analytics.submissions += 1;
  publicSiteStore.set(site.id, site);
  void persistSiteSubmissionToSupabase(submission);

  return { ok: true, submission, deduplicated: false };
}

export function listSubmissionsForSite(siteId: string): SiteSubmissionRecord[] {
  return [...(submissionStore.get(siteId) || [])];
}

export function updateSiteSubmissionStatus(
  siteId: string,
  submissionId: string,
  status: WebsiteSubmissionStatus,
  extra?: { stockDeductedAt?: string | null; convertedLinkType?: SiteSubmissionRecord['convertedLinkType']; convertedLinkId?: string }
): SiteSubmissionRecord | null {
  const list = submissionStore.get(siteId);
  if (!list) return null;
  const idx = list.findIndex((s) => s.id === submissionId);
  if (idx < 0) return null;
  const updated: SiteSubmissionRecord = {
    ...list[idx],
    status,
    stockDeductedAt: extra?.stockDeductedAt !== undefined ? extra.stockDeductedAt : list[idx].stockDeductedAt,
    convertedLinkType: extra?.convertedLinkType || list[idx].convertedLinkType,
    convertedLinkId: extra?.convertedLinkId || list[idx].convertedLinkId,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  submissionStore.set(siteId, list);
  void persistSiteSubmissionToSupabase(updated);
  return updated;
}

export function lookupCustomerTrackingStatus(
  slug: string,
  referenceOrParcel: string
): {
  found: boolean;
  kind?: 'site_submission' | 'logistics_parcel';
  referenceCode?: string;
  status?: string;
  updatedAt?: string;
  wilayaName?: string;
  totalDzd?: number;
} {
  const site = resolveSiteBySlugOrHost(slug);
  const query = (referenceOrParcel || '').trim().toUpperCase();
  if (!site || !query) return { found: false };

  const parcelHit = parcelLookupStore.get(query);
  if (parcelHit && parcelHit.businessId === site.businessId) {
    return {
      found: true,
      kind: 'logistics_parcel',
      referenceCode: query,
      status: parcelHit.status,
      updatedAt: parcelHit.updatedAt,
      wilayaName: parcelHit.wilayaName,
    };
  }

  const list = submissionStore.get(site.id) || [];
  const sub = list.find((s) => s.referenceCode.toUpperCase() === query);
  if (!sub) return { found: false };

  const w = sub.wilayaCode ? getWilayaByCode(sub.wilayaCode) : undefined;
  return {
    found: true,
    kind: 'site_submission',
    referenceCode: sub.referenceCode,
    status: sub.status,
    updatedAt: sub.updatedAt,
    wilayaName: w ? `${String(w.code).padStart(2, '0')} - ${w.nameFr}` : undefined,
    totalDzd: Math.round(sub.computedTotalCentimes / 100),
  };
}

export function renderDisabledOrSuspendedSiteHtml(params: {
  site: BusinessSiteRecord | null;
  lang: 'fr' | 'ar';
}): { statusCode: number; html: string } {
  const isAr = params.lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const isSuspended = params.site?.status === 'suspended';
  const title = isSuspended
    ? isAr
      ? 'الموقع موقوف مؤقتاً'
      : 'Site suspendu temporairement'
    : isAr
    ? 'الصفحة غير متاحة مؤقتاً'
    : 'Site temporairement indisponible';
  const body = isSuspended
    ? isAr
      ? 'تم تعليق هذا الموقع من قبل الإدارة.'
      : 'Ce site public a été suspendu par la plateforme.'
    : isAr
    ? 'أغلق صاحب المنشأة هذه الصفحة مؤقتاً. لا يتم قبول أي طلبات حالياً.'
    : 'Cet établissement a mis sa page hors ligne temporairement. Aucune commande ou demande n’est acceptée pour le moment.';

  const html = `<!doctype html>
<html lang="${isAr ? 'ar' : 'fr'}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(title)}</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#FBF8F5;color:#1F1D1B;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}
    .card{max-width:480px;background:#fff;border:1px solid #E6DED5;border-radius:16px;padding:32px;text-align:center}
    h1{font-size:1.35rem;margin:0 0 12px}
    p{color:#665F59;line-height:1.6;margin:0}
  </style>
</head>
<body>
  <main class="card">
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(body)}</p>
  </main>
</body>
</html>`;
  return { statusCode: 503, html };
}

function renderSocialGlyphSvg(platform: SocialPlatformKey): string {
  switch (platform) {
    case 'instagram':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>';
    case 'tiktok':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.3z"/></svg>';
    case 'facebook':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>';
    case 'youtube':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.94C17.92 4.8 12 4.8 12 4.8s-5.92 0-7.64.45A2.75 2.75 0 0 0 2.42 7.19 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.94c1.72.45 7.64.45 7.64.45s5.92 0 7.64-.45a2.75 2.75 0 0 0 1.94-1.94A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81zM10 15.1V8.9l5.4 3.1L10 15.1z"/></svg>';
    case 'x':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
    case 'linkedin':
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z"/></svg>';
    default:
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
  }
}

export function renderPublishedPublicSiteHtml(params: {
  site: BusinessSiteRecord;
  lang: 'fr' | 'ar';
  originUrl?: string;
}): string {
  const { site, lang, originUrl = '' } = params;
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const published = site.versions.find((v) => v.id === site.publishedVersionId)?.snapshot;
  const content = published?.content || site.draftContent;
  const settings = published?.settings || site.settings;
  const bizName = published?.businessName || content.heroTitleFr.split('—')[0]?.trim() || site.slug;
  const tpl = getCategoryWebsiteTemplate(site.context, site.tradeVariant);

  const heroTitle = isAr ? content.heroTitleAr : content.heroTitleFr;
  const heroSubtitle = isAr ? content.heroSubtitleAr : content.heroSubtitleFr;
  const aboutText = isAr ? content.aboutAr : content.aboutFr;
  const ctaLabel = isAr ? content.ctaLabelAr : content.ctaLabelFr;
  const address = isAr ? settings.addressAr || settings.addressFr || '' : settings.addressFr || '';
  const canonicalUrl = `${(originUrl || '').replace(/\/$/, '')}/s/${encodeURIComponent(site.slug)}`;
  const liveUpdatedAt =
    site.catalogItems.reduce(
      (latest, item) => (item.updatedAt > latest ? item.updatedAt : latest),
      site.draftUpdatedAt
    ) || new Date().toISOString();

  const visibleCatalog = site.catalogItems.filter((c) => c.isVisible).sort((a, b) => a.sortOrder - b.sortOrder);
  const visibleShowcase = site.showcaseItems.filter((s) => s.isVisible).sort((a, b) => a.sortOrder - b.sortOrder);
  const configuredSocials = extractConfiguredSocialLinks(settings.socialLinks);

  const categoryTags = Array.from(
    new Set(
      visibleCatalog
        .map((c) => (isAr ? c.descAr || c.descFr : c.descFr) || '')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 6);

  const surfacePalette =
    tpl.surfaceTone === 'crisp_white'
      ? { bg: '#FAFAFA', surface: '#FFFFFF', soft: '#F4F4F5', ink: '#18181B', muted: '#52525B', line: '#E4E4E7' }
      : tpl.surfaceTone === 'slate_technical'
      ? { bg: '#F3F5F8', surface: '#FFFFFF', soft: '#EBF0F5', ink: '#0F172A', muted: '#475569', line: '#CBD5E1' }
      : tpl.surfaceTone === 'calm_mineral'
      ? { bg: '#F4F8F7', surface: '#FFFFFF', soft: '#EAF1EF', ink: '#14201E', muted: '#4B5E5A', line: '#D5E1DE' }
      : { bg: '#FBF8F5', surface: '#FFFFFF', soft: '#F4EEE7', ink: '#1F1D1B', muted: '#645C54', line: '#E6DDD3' };

  const headingFontCss = isAr
    ? "'Cairo',system-ui,sans-serif"
    : tpl.fontPairing === 'condensed_sans'
    ? "'Barlow Condensed',system-ui,sans-serif"
    : tpl.fontPairing === 'editorial_serif'
    ? "Georgia,'Times New Roman',serif"
    : "'Inter',system-ui,-apple-system,sans-serif";

  const bodyFontCss = isAr
    ? "'Cairo',system-ui,sans-serif"
    : "'Inter',system-ui,-apple-system,sans-serif";

  const schemaType =
    site.context === 'medical_clinic'
      ? 'MedicalClinic'
      : site.context === 'legal_accounting'
      ? 'LegalService'
      : site.context === 'pos_inventory' && site.tradeVariant === 'restaurant_menu'
      ? 'Restaurant'
      : 'LocalBusiness';

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': schemaType,
    name: bizName,
    description: heroSubtitle,
    url: canonicalUrl,
    telephone: settings.phone || settings.whatsapp || undefined,
    address: address ? { '@type': 'PostalAddress', streetAddress: address, addressCountry: 'DZ' } : undefined,
    sameAs: configuredSocials.length > 0 ? configuredSocials.map((s) => s.url) : undefined,
  }).replace(/</g, '\\u003c');

  const wilayaOptionsHtml = ALGERIAN_WILAYAS.map(
    (w) =>
      `<option value="${w.code}">${String(w.code).padStart(2, '0')} - ${escapeHtml(
        isAr ? w.nameAr : w.nameFr
      )}</option>`
  ).join('');

  const supportsQtyPick = tpl.supportsDirectOrder || tpl.submissionKind === 'quote';

  const catalogCardsHtml = visibleCatalog
    .map((item) => {
      const title = isAr ? item.titleAr || item.titleFr : item.titleFr;
      const desc = isAr ? item.descAr || item.descFr || '' : item.descFr || '';
      const priceText =
        !content.showPrices || item.priceOnRequest
          ? isAr
            ? 'السعر عند الطلب'
            : 'Prix sur demande'
          : `${Math.round(item.priceCentimes / 100).toLocaleString('fr-FR')} ${escapeHtml(item.currency || 'DZD')}`;
      const availLabel = item.available
        ? isAr
          ? 'متوفر'
          : 'Disponible'
        : isAr
        ? 'غير متوفر'
        : 'Indisponible';
      const searchHay = `${item.titleFr} ${item.titleAr || ''} ${item.descFr || ''} ${item.descAr || ''}`.toLowerCase();

      return `<article class="card interactive-card" tabindex="0" role="button" data-card-kind="catalog" data-item-id="${escapeHtml(item.id)}" data-item-title="${escapeHtml(title)}" data-item-desc="${escapeHtml(desc)}" data-item-price="${escapeHtml(priceText)}" data-item-avail="${escapeHtml(availLabel)}" data-item-available="${item.available ? '1' : '0'}" data-item-photo="${item.photoUrl ? escapeHtml(sanitizePublicHref(item.photoUrl)) : ''}" data-item-kind="${escapeHtml(item.itemKind)}" data-search-hay="${escapeHtml(searchHay)}" data-cat-tag="${escapeHtml(desc.trim())}">
        ${
          item.photoUrl
            ? `<div class="thumb-wrap"><img class="thumb" src="${escapeHtml(sanitizePublicHref(item.photoUrl))}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer" /></div>`
            : ''
        }
        <div class="card-body">
          <div class="card-meta">
            <span>${escapeHtml(desc || item.itemKind)}</span>
            <span aria-hidden="true">·</span>
            <span class="avail ${item.available ? 'ok' : 'no'}">${escapeHtml(availLabel)}</span>
          </div>
          <h3>${escapeHtml(title)}</h3>
          <div class="card-foot">
            <strong class="price">${escapeHtml(priceText)}</strong>
            ${
              item.available && supportsQtyPick
                ? `<div class="qty-stepper" onclick="event.stopPropagation()">
                    <button type="button" class="step-btn" data-step="-1" data-target-id="${escapeHtml(item.id)}" aria-label="${isAr ? 'إنقاص' : 'Diminuer'}">−</button>
                    <input type="number" min="0" max="99" value="0" data-catalog-id="${escapeHtml(item.id)}" data-price="${item.priceOnRequest ? 0 : item.priceCentimes}" aria-label="${isAr ? 'الكمية' : 'Quantité'}" />
                    <button type="button" class="step-btn step-add" data-step="1" data-target-id="${escapeHtml(item.id)}" aria-label="${isAr ? 'إضافة' : 'Ajouter'}">+</button>
                  </div>`
                : `<span class="card-cta">${isAr ? 'عرض التفاصيل' : 'Détails →'}</span>`
            }
          </div>
        </div>
      </article>`;
    })
    .join('');

  const showcaseHtml =
    content.showShowcaseSection && visibleShowcase.length > 0
      ? `<section class="section" id="showcaseSection">
          <div class="section-head">
            <h2>${isAr ? 'معرض الأعمال والمنتجات' : 'Galerie & réalisations'}</h2>
          </div>
          <div class="grid showcase-grid">
            ${visibleShowcase
              .map((sh) => {
                const t = isAr ? sh.titleAr || sh.titleFr : sh.titleFr;
                const d = isAr ? sh.descAr || sh.descFr || '' : sh.descFr || '';
                const pText = sh.priceCentimes ? `${Math.round(sh.priceCentimes / 100).toLocaleString('fr-FR')} DZD` : '';
                const hay = `${sh.titleFr} ${sh.titleAr || ''} ${sh.descFr || ''}`.toLowerCase();
                return `<figure class="card interactive-card" tabindex="0" role="button" data-card-kind="showcase" data-item-title="${escapeHtml(t)}" data-item-desc="${escapeHtml(d)}" data-item-price="${escapeHtml(pText)}" data-item-photo="${escapeHtml(sanitizePublicHref(sh.photoUrl))}" data-search-hay="${escapeHtml(hay)}">
                  <div class="thumb-wrap"><img class="thumb" src="${escapeHtml(sanitizePublicHref(sh.photoUrl))}" alt="${escapeHtml(t)}" loading="lazy" referrerpolicy="no-referrer" /></div>
                  <figcaption class="card-body">
                    <h3>${escapeHtml(t)}</h3>
                    ${d ? `<p class="muted">${escapeHtml(d)}</p>` : ''}
                    ${pText ? `<strong class="price">${escapeHtml(pText)}</strong>` : ''}
                  </figcaption>
                </figure>`;
              })
              .join('')}
          </div>
        </section>`
      : '';

  const hoursListHtml = content.showHoursSection
    ? `<div class="hours-drawer" id="hoursPanel" hidden>
        <div class="hours-grid">
          ${Object.entries(settings.hours || {})
            .map(
              ([day, slot]) =>
                `<div class="hour-row"><span class="hour-day">${escapeHtml(day)}</span><span class="tabular">${
                  slot.closed ? (isAr ? 'مغلق' : 'Fermé') : `${escapeHtml(slot.open)}–${escapeHtml(slot.close)}`
                }</span></div>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  const highlightsHtml = `<div class="highlights-grid">
    ${tpl.highlights
      .map(
        (hl) => `<div class="highlight-card">
          <div class="hl-title">${escapeHtml(isAr ? hl.titleAr : hl.titleFr)}</div>
          <div class="hl-meta">${escapeHtml(isAr ? hl.metaAr : hl.metaFr)}</div>
        </div>`
      )
      .join('')}
  </div>`;

  const headerSocialsHtml = configuredSocials
    .slice(0, 5)
    .map(
      (soc) =>
        `<a class="social-icon-btn" href="${escapeHtml(soc.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(soc.label)}" data-feedback="${escapeHtml(soc.label)}">${renderSocialGlyphSvg(soc.key)}</a>`
    )
    .join('');

  const footerSocialsHtml =
    configuredSocials.length > 0
      ? `<div class="footer-socials" aria-label="${isAr ? 'روابط التواصل الاجتماعي' : 'Réseaux sociaux'}">
          ${configuredSocials
            .map(
              (soc) =>
                `<a class="social-pill-link" href="${escapeHtml(soc.url)}" target="_blank" rel="noopener noreferrer" data-feedback="${escapeHtml(soc.label)}">${renderSocialGlyphSvg(soc.key)}<span>${escapeHtml(soc.label)}</span></a>`
            )
            .join('')}
        </div>`
      : '';

  const deliveryRatesJson = JSON.stringify(settings.wilayaDeliveryFees || {}).replace(/</g, '\\u003c');
  const waNumber = (settings.whatsapp || '').replace(/[^0-9]/g, '');
  const madeByLabel = isAr ? 'صُمم عبر Atrium' : 'Conçu avec Atrium';

  return `<!doctype html>
<html lang="${isAr ? 'ar' : 'fr'}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(bizName)}</title>
  <meta name="description" content="${escapeHtml(heroSubtitle)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(bizName)}" />
  <meta property="og:description" content="${escapeHtml(heroSubtitle)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  ${content.coverUrl ? `<meta property="og:image" content="${escapeHtml(sanitizePublicHref(content.coverUrl))}" />` : ''}
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${jsonLd}</script>
  <style>
    @font-face{font-family:'Barlow Condensed';src:url('/fonts/BarlowCondensed-Bold.woff2') format('woff2');font-weight:700;font-display:swap}
    @font-face{font-family:'Barlow Condensed';src:url('/fonts/BarlowCondensed-Medium.woff2') format('woff2');font-weight:500;font-display:swap}
    @font-face{font-family:'Cairo';src:url('/fonts/Cairo-arabic.woff2') format('woff2');font-weight:400 700;font-display:swap}
    :root{--accent:${escapeHtml(content.accentHex || tpl.accentHex)};--bg:${surfacePalette.bg};--surface:${surfacePalette.surface};--soft:${surfacePalette.soft};--ink:${surfacePalette.ink};--muted:${surfacePalette.muted};--line:${surfacePalette.line}}
    *{box-sizing:border-box}
    html{scroll-behavior:smooth}
    body{margin:0;font-family:${bodyFontCss};background:var(--bg);color:var(--ink);line-height:1.6;-webkit-font-smoothing:antialiased}
    .tabular{font-variant-numeric:tabular-nums}
    .wrap{max-width:1120px;margin:0 auto;padding:16px 20px 40px}
    .topbar{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(10px);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}
    .brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:1.05rem;white-space:nowrap;text-decoration:none;color:var(--ink)}
    .brand img{width:38px;height:38px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
    .brand-monogram{width:38px;height:38px;border-radius:10px;background:var(--accent);color:#fff;display:grid;place-items:center;font-weight:700;font-size:.85rem}
    .search-wrap{position:relative;flex:1 1 240px;max-width:380px}
    .search-icon{position:absolute;top:50%;transform:translateY(-50%);inset-inline-start:12px;color:var(--muted);pointer-events:none;display:flex}
    .search-input{width:100%;height:42px;padding-inline:38px 36px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);font:inherit;font-size:.9rem;transition:border-color 150ms ease,box-shadow 150ms ease}
    .search-input:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 16%,transparent)}
    .search-clear{position:absolute;top:50%;transform:translateY(-50%);inset-inline-end:8px;width:28px;height:28px;border-radius:8px;border:0;background:transparent;color:var(--muted);cursor:pointer;display:none;place-items:center;font-size:1rem}
    .search-clear.visible{display:grid}
    .top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .social-icon-btn{width:40px;height:40px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);display:grid;place-items:center;text-decoration:none;transition:transform 150ms cubic-bezier(.16,1,.3,1),border-color 150ms ease}
    .social-icon-btn:hover{border-color:var(--accent);color:var(--accent);transform:translateY(-1px)}
    .social-icon-btn:active{transform:scale(.95)}
    .nav-link{text-decoration:none;color:var(--ink);min-height:40px;padding:0 12px;border:1px solid var(--line);border-radius:10px;font-size:.84rem;font-weight:600;display:inline-flex;align-items:center;background:var(--surface);white-space:nowrap;transition:transform 150ms ease,border-color 150ms ease}
    .nav-link:hover{border-color:var(--accent)}
    .nav-link:active{transform:scale(.97)}
    .hero{margin:24px 0;background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:clamp(24px,4vw,42px)}
    .hero.split{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:28px;align-items:center}
    .hero.editorial{text-align:center}
    .hero.editorial .hero-inner{max-width:68ch;margin:0 auto}
    .hero.editorial .actions{justify-content:center}
    .kicker{font-size:.82rem;font-weight:600;color:var(--muted);margin-bottom:10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    .hero.editorial .kicker{justify-content:center}
    .kicker strong{color:var(--accent);font-weight:700}
    h1,h2,h3{font-family:${headingFontCss};margin:0}
    .hero h1{font-size:clamp(1.85rem,3.6vw,2.85rem);line-height:1.12;letter-spacing:-0.015em;text-wrap:balance;margin-bottom:14px}
    .hero p{margin:0 0 12px;color:var(--muted);font-size:1rem;max-width:64ch}
    .hero.editorial p{margin-inline:auto}
    .hero-about{font-size:.9rem;opacity:.88}
    .actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
    .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 20px;border-radius:12px;border:1px solid transparent;font:inherit;font-weight:600;text-decoration:none;cursor:pointer;font-size:.92rem;white-space:nowrap;transition:transform 150ms cubic-bezier(.16,1,.3,1),background-color 150ms ease,border-color 150ms ease}
    .btn:active{transform:scale(.97)}
    .btn:focus-visible,.interactive-card:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    .btn-primary{background:var(--accent);color:#fff}
    .btn-primary:hover{filter:brightness(1.06)}
    .btn-outline{background:var(--surface);color:var(--ink);border-color:var(--line)}
    .btn-outline:hover{border-color:var(--accent)}
    .hero-rail{background:var(--soft);border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:12px}
    .hero-rail-title{font-size:.82rem;font-weight:700;color:var(--muted)}
    .highlights-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:24px 0}
    .highlight-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px}
    .hero-rail .highlight-card{background:var(--surface);padding:12px 14px;border-radius:12px}
    .hl-title{font-weight:700;font-size:.92rem;margin-bottom:4px}
    .hl-meta{font-size:.82rem;color:var(--muted)}
    .hours-drawer{margin-top:16px;background:var(--soft);border:1px solid var(--line);border-radius:14px;padding:14px}
    .hours-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
    .hour-row{display:flex;justify-content:space-between;gap:8px;font-size:.82rem;padding:4px 8px;background:var(--surface);border-radius:8px;border:1px solid var(--line)}
    .hour-day{font-weight:700;text-transform:uppercase;color:var(--muted)}
    .section{margin:36px 0}
    .section-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:16px}
    .section-head h2{font-size:clamp(1.3rem,2.2vw,1.7rem)}
    .filter-bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
    .filter-tab{min-height:38px;padding:6px 14px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:.84rem;font-weight:600;cursor:pointer;transition:transform 150ms ease,background-color 150ms ease,color 150ms ease}
    .filter-tab:active{transform:scale(.96)}
    .filter-tab.active{background:var(--accent);border-color:var(--accent);color:#fff}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(255px,1fr));gap:18px}
    .card{background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;transition:transform 160ms cubic-bezier(.16,1,.3,1),box-shadow 160ms ease,border-color 160ms ease}
    .interactive-card{cursor:pointer}
    .interactive-card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--accent) 45%,var(--line));box-shadow:0 10px 24px rgba(15,23,42,.06)}
    .interactive-card:active{transform:scale(.99)}
    .thumb-wrap{aspect-ratio:4/3;background:var(--soft);overflow:hidden}
    .thumb{width:100%;height:100%;object-fit:cover;display:block}
    .card-body{padding:16px;display:flex;flex-direction:column;gap:10px;flex:1}
    .card-meta{display:flex;align-items:center;gap:6px;font-size:.78rem;color:var(--muted)}
    .card-body h3{font-size:1.05rem;line-height:1.3}
    .muted{color:var(--muted);font-size:.86rem;margin:0}
    .avail{font-weight:600;white-space:nowrap}
    .avail.ok{color:#047857}.avail.no{color:#B91C1C}
    .card-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:12px;border-top:1px solid var(--line)}
    .price{font-variant-numeric:tabular-nums;color:var(--accent);font-size:.98rem}
    .card-cta{font-size:.8rem;font-weight:600;color:var(--muted)}
    .qty-stepper{display:inline-flex;align-items:center;gap:4px}
    .step-btn{width:34px;height:34px;border-radius:9px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font-weight:700;font-size:1rem;cursor:pointer;display:grid;place-items:center;transition:transform 120ms ease}
    .step-btn.step-add{background:var(--accent);border-color:var(--accent);color:#fff}
    .step-btn:active{transform:scale(.9)}
    .qty-stepper input{width:46px;height:34px;padding:0 4px;text-align:center;border:1px solid var(--line);border-radius:9px;background:var(--soft);font:inherit;font-size:.86rem;font-weight:700;font-variant-numeric:tabular-nums}
    .empty-search{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:28px;text-align:center;display:none}
    .empty-search.visible{display:block}
    .tracker-box{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:20px;display:grid;gap:12px}
    .tracker-row{display:flex;flex-wrap:wrap;gap:10px}
    .tracker-row input{flex:1 1 200px}
    form.box{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:24px;display:grid;gap:14px}
    .row2{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
    label.field{display:grid;gap:6px;font-size:.86rem;font-weight:600}
    input,select,textarea{font:inherit;min-height:44px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)}
    textarea{min-height:92px}
    .selected-banner{display:none;padding:10px 14px;border-radius:10px;background:var(--soft);border:1px solid var(--line);font-size:.86rem;font-weight:600;justify-content:space-between;align-items:center;gap:10px}
    .selected-banner.visible{display:flex}
    .hp{position:absolute;left:-9999px;opacity:0}
    .notice{font-size:.84rem;color:var(--muted)}
    .status-box{padding:12px 14px;border-radius:10px;background:#ECFDF5;color:#065F46;display:none}
    .status-box.err{background:#FEF2F2;color:#991B1B}
    .floating-cart{position:sticky;bottom:14px;z-index:18;margin:18px auto 0;max-width:520px;background:var(--ink);color:#fff;border-radius:14px;padding:12px 16px;display:none;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 16px 32px rgba(15,23,42,.22)}
    .floating-cart.visible{display:flex}
    .toast{position:fixed;bottom:20px;inset-inline-end:20px;z-index:60;background:var(--ink);color:#fff;padding:11px 16px;border-radius:12px;font-size:.86rem;font-weight:600;box-shadow:0 14px 30px rgba(0,0,0,.22);opacity:0;transform:translateY(10px);pointer-events:none;transition:opacity 180ms ease,transform 180ms ease}
    .toast.show{opacity:1;transform:translateY(0)}
    .modal-backdrop{position:fixed;inset:0;z-index:50;background:rgba(15,23,42,.52);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;padding:16px}
    .modal-backdrop.open{display:flex}
    .modal-card{width:100%;max-width:480px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:20px;padding:22px;display:grid;gap:14px;max-height:90vh;overflow:auto;box-shadow:0 24px 60px rgba(15,23,42,.24)}
    .modal-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
    .modal-close{width:36px;height:36px;border-radius:10px;border:1px solid var(--line);background:var(--soft);color:var(--ink);cursor:pointer;font-size:1.1rem;display:grid;place-items:center}
    .modal-img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:12px;background:var(--soft)}
    footer{margin-top:44px;padding-top:22px;border-top:1px solid var(--line);font-size:.84rem;color:var(--muted);display:grid;gap:14px}
    .footer-top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center}
    .footer-socials{display:flex;flex-wrap:wrap;gap:8px}
    .social-pill-link{min-height:36px;padding:6px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none;font-size:.82rem;font-weight:600;display:inline-flex;align-items:center;gap:7px;transition:transform 150ms ease,border-color 150ms ease}
    .social-pill-link:hover{border-color:var(--accent);color:var(--accent)}
    .footer-bottom{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding-top:10px;border-top:1px solid var(--line)}
    .atrium-badge{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none;font-size:.8rem;font-weight:600;transition:border-color 150ms ease,transform 150ms ease}
    .atrium-badge:hover{border-color:var(--accent);transform:translateY(-1px)}
    .atrium-dot{width:8px;height:8px;border-radius:3px;background:var(--accent);display:inline-block}
    @media (max-width:780px){
      .hero.split{grid-template-columns:1fr}
      .search-wrap{order:3;max-width:none;flex-basis:100%}
    }
    @media (prefers-reduced-motion:reduce){
      *{transition:none!important;scroll-behavior:auto!important}
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <a class="brand" href="/s/${encodeURIComponent(site.slug)}?lang=${lang}">
        ${
          content.logoUrl
            ? `<img src="${escapeHtml(sanitizePublicHref(content.logoUrl))}" alt="${escapeHtml(bizName)}" referrerpolicy="no-referrer" />`
            : `<span class="brand-monogram" aria-hidden="true">${escapeHtml(bizName.slice(0, 2).toUpperCase())}</span>`
        }
        <span>${escapeHtml(bizName)}</span>
      </a>

      <div class="search-wrap">
        <span class="search-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </span>
        <input id="siteSearchInput" class="search-input" type="search" placeholder="${isAr ? 'ابحث عن منتج أو خدمة...' : 'Rechercher un article, service...'}" aria-label="${isAr ? 'بحث' : 'Rechercher'}" />
        <button id="siteSearchClear" class="search-clear" type="button" aria-label="${isAr ? 'مسح البحث' : 'Effacer la recherche'}">×</button>
      </div>

      <nav class="top-actions" aria-label="${isAr ? 'روابط سريعة' : 'Actions rapides'}">
        ${headerSocialsHtml}
        <a class="nav-link" href="/s/${encodeURIComponent(site.slug)}?lang=${isAr ? 'fr' : 'ar'}">${isAr ? 'FR' : 'العربية'}</a>
        <a class="nav-link" href="/s/${encodeURIComponent(site.slug)}/track?lang=${lang}">${isAr ? 'تتبع الطلب' : 'Suivi'}</a>
      </nav>
    </header>

    <section class="hero ${
      tpl.heroStyle === 'split_feature'
        ? 'split'
        : tpl.heroStyle === 'editorial_center'
        ? 'editorial'
        : ''
    }">
      <div class="hero-inner">
        <div class="kicker">
          <strong>${escapeHtml(isAr ? tpl.kickerAr : tpl.kickerFr)}</strong>
          ${address ? `<span aria-hidden="true">·</span><span>${escapeHtml(address)}</span>` : ''}
        </div>
        <h1>${escapeHtml(heroTitle)}</h1>
        <p>${escapeHtml(heroSubtitle)}</p>
        <p class="hero-about">${escapeHtml(aboutText)}</p>
        <div class="actions">
          <a href="#request-form" class="btn btn-primary" data-feedback="${escapeHtml(ctaLabel)}">${escapeHtml(ctaLabel)}</a>
          ${
            waNumber && content.allowWhatsappDirect
              ? `<a href="https://wa.me/${escapeHtml(waNumber)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" data-feedback="WhatsApp" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'whatsapp'}))">WhatsApp</a>`
              : ''
          }
          ${
            settings.phone
              ? `<a href="tel:${escapeHtml(settings.phone)}" class="btn btn-outline tabular" data-feedback="${escapeHtml(settings.phone)}" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'call'}))">${escapeHtml(settings.phone)}</a>`
              : ''
          }
          ${
            content.showHoursSection
              ? `<button type="button" id="hoursToggleBtn" class="btn btn-outline" aria-expanded="false">${isAr ? 'أوقات العمل' : 'Horaires'}</button>`
              : ''
          }
        </div>
        ${hoursListHtml}
      </div>
      ${
        tpl.heroStyle === 'split_feature'
          ? `<aside class="hero-rail" aria-label="${escapeHtml(isAr ? tpl.highlightsHeadingAr : tpl.highlightsHeadingFr)}">
              <div class="hero-rail-title">${escapeHtml(isAr ? tpl.highlightsHeadingAr : tpl.highlightsHeadingFr)}</div>
              ${tpl.highlights
                .map(
                  (hl) => `<div class="highlight-card">
                    <div class="hl-title">${escapeHtml(isAr ? hl.titleAr : hl.titleFr)}</div>
                    <div class="hl-meta">${escapeHtml(isAr ? hl.metaAr : hl.metaFr)}</div>
                  </div>`
                )
                .join('')}
            </aside>`
          : ''
      }
    </section>

    ${tpl.heroStyle !== 'split_feature' ? highlightsHtml : ''}

    ${
      site.context === 'logistics_delivery'
        ? `<section class="section">
            <div class="section-head">
              <h2>${isAr ? 'تتبع الطرود الفوري' : 'Suivi colis en direct'}</h2>
            </div>
            <div class="tracker-box">
              <div class="tracker-row">
                <input id="inlineTrackInput" type="text" placeholder="${isAr ? 'أدخل رقم التتبع أو المرجع...' : 'Entrez votre n° colis ou référence WEB-...'}" />
                <button type="button" id="inlineTrackBtn" class="btn btn-primary">${isAr ? 'تحقق من الحالة' : 'Vérifier'}</button>
              </div>
              <div id="inlineTrackResult" class="status-box"></div>
            </div>
          </section>`
        : ''
    }

    ${
      visibleCatalog.length > 0
        ? `<section class="section" id="catalogSection">
            <div class="section-head">
              <h2>${escapeHtml(isAr ? tpl.catalogHeadingAr : tpl.catalogHeadingFr)} <span id="catalogCountLabel" class="notice tabular">(${visibleCatalog.length})</span></h2>
              <span class="notice">${isAr ? 'آخر تحديث للأسعار والتوفر:' : 'Tarifs & disponibilités actualisés :'} ${escapeHtml(new Date(liveUpdatedAt).toLocaleString(isAr ? 'ar-DZ' : 'fr-DZ'))}</span>
            </div>
            ${
              categoryTags.length > 1
                ? `<div class="filter-bar" role="tablist" aria-label="${isAr ? 'تصنيف العناصر' : 'Catégories'}">
                    <button type="button" class="filter-tab active" data-cat-filter="all">${isAr ? 'الكل' : 'Tous'}</button>
                    ${categoryTags
                      .map(
                        (tag) =>
                          `<button type="button" class="filter-tab" data-cat-filter="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
            <div class="grid" id="catalogGrid">${catalogCardsHtml}</div>
            <div class="empty-search" id="emptySearchBox">
              <p>${isAr ? 'لم يتم العثور على عناصر مطابقة لبحثك.' : 'Aucun article ne correspond à votre recherche.'}</p>
              <button type="button" class="btn btn-primary" id="resetSearchBtn">${isAr ? 'إعادة ضبط البحث' : 'Réinitialiser'}</button>
            </div>
          </section>`
        : ''
    }

    ${showcaseHtml}

    <div class="floating-cart" id="floatingCartBar">
      <span id="floatingCartText" class="tabular"></span>
      <a href="#request-form" class="btn btn-primary" style="min-height:36px;padding:6px 14px">${escapeHtml(ctaLabel)}</a>
    </div>

    <section class="section" id="request-form">
      <div class="section-head">
        <h2>${escapeHtml(ctaLabel)}</h2>
      </div>
      <form class="box" id="pubForm">
        <input class="hp" name="website_hp" tabindex="-1" autocomplete="off" />
        <div id="selectedItemBanner" class="selected-banner">
          <span id="selectedItemLabel"></span>
          <button type="button" id="clearSelectedItemBtn" class="modal-close" aria-label="Clear">×</button>
        </div>
        <div class="row2">
          <label class="field">${isAr ? 'الاسم الكامل *' : 'Nom complet *'}
            <input name="customerName" required minlength="2" />
          </label>
          <label class="field">${isAr ? 'رقم الهاتف *' : 'Téléphone *'}
            <input name="customerPhone" required minlength="8" />
          </label>
        </div>
        ${
          site.context === 'project_milestone'
            ? `<label class="field">${isAr ? 'نوع التسجيل / الطلب' : 'Type de demande / candidature'}
                <select name="signupType">
                  <option value="talent">${isAr ? 'ترشح منشط / مضيفة (بوابة المواهب)' : 'Candidature Animateur / Hôtesse (Portail Talents)'}</option>
                  <option value="client_brief">${isAr ? 'طلب عرض سعر / تفعيل ميداني' : 'Demande Client / Brief Activation'}</option>
                </select>
              </label>`
            : ''
        }
        ${
          !tpl.isRegulatedLight
            ? `<div class="row2">
                <label class="field">${isAr ? 'الولاية' : 'Wilaya'}
                  <select name="wilayaCode" id="wilayaSelect">
                    <option value="">—</option>
                    ${wilayaOptionsHtml}
                  </select>
                </label>
                <label class="field">${isAr ? 'طريقة الاستلام' : 'Mode'}
                  <select name="deliveryMode" id="deliveryModeSelect">
                    ${settings.shippingOptions.pickup ? `<option value="pickup">${isAr ? 'استلام من المحل' : 'Retrait sur place'}</option>` : ''}
                    ${settings.shippingOptions.localDelivery ? `<option value="local_delivery">${isAr ? 'توصيل محلي' : 'Livraison locale'}</option>` : ''}
                    ${settings.shippingOptions.wilayaCourier ? `<option value="wilaya_courier">${isAr ? 'توصيل عبر الولايات (الدفع عند الاستلام)' : 'Livraison wilaya (COD)'}</option>` : ''}
                    ${!tpl.supportsDirectOrder ? `<option value="none">${isAr ? 'استشارة / حجز فقط' : 'Rendez-vous / Devis'}</option>` : ''}
                  </select>
                </label>
              </div>`
            : `<label class="field">${isAr ? 'التاريخ أو الفترة المطلوبة' : 'Date ou créneau souhaité'}
                <input name="preferredDate" type="date" />
              </label>`
        }
        ${
          !tpl.isRegulatedLight
            ? `<label class="field">${isAr ? 'ملاحظات إضافية' : 'Précisions / Message'}
                <textarea name="notes" id="pubNotesInput" rows="3"></textarea>
              </label>`
            : ''
        }
        ${
          !tpl.isRegulatedLight && tpl.supportsDirectOrder
            ? `<div style="display:grid;gap:6px">
                <label class="field" for="voucherCodeInput">${isAr ? 'رمز القسيمة أو المكافأة (اختياري)' : 'Code promo / Bon fidélité (optionnel)'}</label>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <input id="voucherCodeInput" name="voucherCode" placeholder="${isAr ? 'مثال: ATR-1234' : 'Ex: ATR-1234'}" style="flex:1 1 180px;text-transform:uppercase" />
                  <button type="button" id="applyVoucherBtn" class="btn btn-outline">${isAr ? 'تطبيق' : 'Appliquer'}</button>
                </div>
                <div id="voucherStatusMsg" class="notice"></div>
              </div>`
            : ''
        }
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:.84rem">
          <input type="checkbox" name="consentGiven" required checked style="min-height:auto;margin-top:3px" />
          <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
        </label>
        <div id="orderSummaryLine" class="notice tabular"></div>
        <button class="btn btn-primary" type="submit">${escapeHtml(ctaLabel)}</button>
        <div id="formResult" class="status-box"></div>
      </form>
    </section>

    <footer>
      <div class="footer-top">
        <span>${escapeHtml(bizName)}${address ? ` · ${escapeHtml(address)}` : ''}</span>
        <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
      </div>
      ${footerSocialsHtml}
      <div class="footer-bottom">
        <span>© ${new Date().getUTCFullYear()} ${escapeHtml(bizName)}</span>
        <a class="atrium-badge" href="https://atrium.dz" target="_blank" rel="noopener noreferrer" data-feedback="Atrium">
          <span class="atrium-dot" aria-hidden="true"></span>
          <span>${escapeHtml(madeByLabel)}</span>
        </a>
      </div>
    </footer>
  </div>

  <div class="modal-backdrop" id="itemDetailModal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <div id="modalMeta" class="card-meta"></div>
          <h3 id="modalTitle" style="font-size:1.25rem;margin-top:4px"></h3>
        </div>
        <button type="button" class="modal-close" id="modalCloseBtn" aria-label="${isAr ? 'إغلاق' : 'Fermer'}">×</button>
      </div>
      <img id="modalImg" class="modal-img" alt="" hidden referrerpolicy="no-referrer" />
      <p id="modalDesc" class="muted"></p>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:10px;border-top:1px solid var(--line)">
        <strong id="modalPrice" class="price tabular"></strong>
        <button type="button" id="modalActionBtn" class="btn btn-primary"></button>
      </div>
    </div>
  </div>

  <div id="siteToast" class="toast" role="status" aria-live="polite"></div>

  <script>
    (function(){
      var fees = ${deliveryRatesJson};
      var isAr = ${isAr ? 'true' : 'false'};
      var supportsQtyPick = ${supportsQtyPick ? 'true' : 'false'};
      var form = document.getElementById('pubForm');
      var resBox = document.getElementById('formResult');
      var sumLine = document.getElementById('orderSummaryLine');
      var toastEl = document.getElementById('siteToast');
      var toastTimer = null;
      var activeCat = 'all';
      var modal = document.getElementById('itemDetailModal');
      var modalTargetItem = null;
      var appliedVoucher = null;

      function showToastMsg(msg){
        if (!toastEl || !msg) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); }, 2200);
      }

      function computeCartSubtotalCentimes(){
        var inputs = document.querySelectorAll('input[data-catalog-id]');
        var sub = 0;
        var totalQty = 0;
        inputs.forEach(function(el){
          var q = Math.max(0, Number(el.value || 0));
          var p = Math.max(0, Number(el.getAttribute('data-price') || 0));
          totalQty += q;
          sub += q * p;
        });
        return { sub: sub, totalQty: totalQty };
      }

      function updateSummary(){
        var cart = computeCartSubtotalCentimes();
        var sub = cart.sub;
        var totalQty = cart.totalQty;
        var discount = appliedVoucher ? Math.min(sub, Number(appliedVoucher.discountCentimes || 0)) : 0;
        var netSub = Math.max(0, sub - discount);
        var modeEl = document.getElementById('deliveryModeSelect');
        var wEl = document.getElementById('wilayaSelect');
        var fee = 0;
        if (modeEl && modeEl.value === 'wilaya_courier' && wEl && wEl.value) {
          fee = Number(fees[String(wEl.value)] || 60000);
        }
        var totalTxt = Math.round((netSub + fee) / 100).toLocaleString('fr-FR') + ' DZD';
        if (sub > 0 || fee > 0) {
          var discLabel = discount > 0
            ? (' · -' + Math.round(discount / 100).toLocaleString('fr-FR') + ' DZD')
            : '';
          sumLine.textContent = (isAr ? 'المجموع التقديري: ' : 'Total estimé : ') + totalTxt + discLabel;
        } else {
          sumLine.textContent = '';
        }
        var floatBar = document.getElementById('floatingCartBar');
        var floatTxt = document.getElementById('floatingCartText');
        if (floatBar && floatTxt) {
          if (totalQty > 0) {
            floatBar.classList.add('visible');
            floatTxt.textContent = totalQty + '× · ' + totalTxt;
          } else {
            floatBar.classList.remove('visible');
          }
        }
      }

      function applySearchAndFilter(){
        var input = document.getElementById('siteSearchInput');
        var clearBtn = document.getElementById('siteSearchClear');
        var q = (input ? input.value : '').trim().toLowerCase();
        if (clearBtn) clearBtn.classList.toggle('visible', q.length > 0);
        var visibleCount = 0;
        document.querySelectorAll('#catalogGrid [data-card-kind="catalog"]').forEach(function(card){
          var hay = card.getAttribute('data-search-hay') || '';
          var tag = card.getAttribute('data-cat-tag') || '';
          var matchSearch = !q || hay.indexOf(q) !== -1;
          var matchCat = activeCat === 'all' || tag === activeCat;
          var show = matchSearch && matchCat;
          card.style.display = show ? '' : 'none';
          if (show) visibleCount += 1;
        });
        document.querySelectorAll('#showcaseSection [data-card-kind="showcase"]').forEach(function(card){
          var hay = card.getAttribute('data-search-hay') || '';
          card.style.display = (!q || hay.indexOf(q) !== -1) ? '' : 'none';
        });
        var countEl = document.getElementById('catalogCountLabel');
        if (countEl) countEl.textContent = '(' + visibleCount + ')';
        var emptyBox = document.getElementById('emptySearchBox');
        if (emptyBox) emptyBox.classList.toggle('visible', visibleCount === 0);
      }

      var searchInput = document.getElementById('siteSearchInput');
      if (searchInput) {
        searchInput.addEventListener('input', applySearchAndFilter);
        searchInput.addEventListener('keydown', function(e){
          if (e.key === 'Escape') {
            searchInput.value = '';
            applySearchAndFilter();
          }
        });
      }
      var clearSearchBtn = document.getElementById('siteSearchClear');
      if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener('click', function(){
          searchInput.value = '';
          applySearchAndFilter();
          showToastMsg(isAr ? 'تم مسح البحث' : 'Recherche réinitialisée');
        });
      }
      var resetSearchBtn = document.getElementById('resetSearchBtn');
      if (resetSearchBtn && searchInput) {
        resetSearchBtn.addEventListener('click', function(){
          searchInput.value = '';
          activeCat = 'all';
          document.querySelectorAll('.filter-tab').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-cat-filter') === 'all'); });
          applySearchAndFilter();
        });
      }

      document.querySelectorAll('.filter-tab').forEach(function(btn){
        btn.addEventListener('click', function(){
          activeCat = btn.getAttribute('data-cat-filter') || 'all';
          document.querySelectorAll('.filter-tab').forEach(function(b){ b.classList.remove('active'); });
          btn.classList.add('active');
          applySearchAndFilter();
          showToastMsg(btn.textContent || '');
        });
      });

      var hoursBtn = document.getElementById('hoursToggleBtn');
      var hoursPanel = document.getElementById('hoursPanel');
      if (hoursBtn && hoursPanel) {
        hoursBtn.addEventListener('click', function(){
          var isHidden = hoursPanel.hasAttribute('hidden');
          if (isHidden) hoursPanel.removeAttribute('hidden');
          else hoursPanel.setAttribute('hidden', '');
          hoursBtn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
          showToastMsg(isAr ? 'أوقات العمل' : 'Horaires du jour');
        });
      }

      document.querySelectorAll('.step-btn').forEach(function(btn){
        btn.addEventListener('click', function(ev){
          ev.stopPropagation();
          var targetId = btn.getAttribute('data-target-id');
          var delta = Number(btn.getAttribute('data-step') || 0);
          var inp = document.querySelector('input[data-catalog-id="' + targetId + '"]');
          if (!inp) return;
          var next = Math.max(0, Math.min(99, Number(inp.value || 0) + delta));
          inp.value = String(next);
          updateSummary();
          showToastMsg(delta > 0 ? (isAr ? 'تمت الإضافة للطلب' : 'Ajouté à votre demande') : (isAr ? 'تم تحديث الكمية' : 'Quantité mise à jour'));
        });
      });

      function openCardModal(card){
        if (!modal) return;
        var kind = card.getAttribute('data-card-kind');
        var itemId = card.getAttribute('data-item-id') || '';
        var title = card.getAttribute('data-item-title') || '';
        var desc = card.getAttribute('data-item-desc') || '';
        var price = card.getAttribute('data-item-price') || '';
        var avail = card.getAttribute('data-item-avail') || '';
        var isAvailable = card.getAttribute('data-item-available') !== '0';
        var photo = card.getAttribute('data-item-photo') || '';

        modalTargetItem = { kind: kind, id: itemId, title: title, available: isAvailable };
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalDesc').textContent = desc;
        document.getElementById('modalPrice').textContent = price;
        document.getElementById('modalMeta').textContent = avail ? avail : (isAr ? 'معرض الأعمال' : 'Réalisation');
        var imgEl = document.getElementById('modalImg');
        if (photo) {
          imgEl.src = photo;
          imgEl.alt = title;
          imgEl.removeAttribute('hidden');
        } else {
          imgEl.setAttribute('hidden', '');
        }
        var actBtn = document.getElementById('modalActionBtn');
        if (kind === 'catalog' && supportsQtyPick && isAvailable) {
          actBtn.textContent = isAr ? 'إضافة للطلب' : 'Ajouter à ma commande';
        } else {
          actBtn.textContent = isAr ? 'اختيار وطلب' : 'Sélectionner & demander';
        }
        modal.classList.add('open');
      }

      document.querySelectorAll('.interactive-card').forEach(function(card){
        card.addEventListener('click', function(){ openCardModal(card); });
        card.addEventListener('keydown', function(ev){
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            openCardModal(card);
          }
        });
      });

      var closeModal = function(){ if (modal) modal.classList.remove('open'); };
      var modalCloseBtn = document.getElementById('modalCloseBtn');
      if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
      if (modal) {
        modal.addEventListener('click', function(ev){ if (ev.target === modal) closeModal(); });
      }
      var modalActionBtn = document.getElementById('modalActionBtn');
      if (modalActionBtn) {
        modalActionBtn.addEventListener('click', function(){
          if (!modalTargetItem) return;
          if (modalTargetItem.kind === 'catalog' && supportsQtyPick && modalTargetItem.available) {
            var inp = document.querySelector('input[data-catalog-id="' + modalTargetItem.id + '"]');
            if (inp) {
              inp.value = String(Math.min(99, Number(inp.value || 0) + 1));
              updateSummary();
              showToastMsg((isAr ? 'تمت إضافة ' : 'Ajouté : ') + modalTargetItem.title);
            }
          } else {
            var banner = document.getElementById('selectedItemBanner');
            var labelEl = document.getElementById('selectedItemLabel');
            var notesEl = document.getElementById('pubNotesInput');
            if (banner && labelEl) {
              labelEl.textContent = (isAr ? 'العنصر المحدد: ' : 'Sélection : ') + modalTargetItem.title;
              banner.classList.add('visible');
            }
            if (notesEl && !notesEl.value) {
              notesEl.value = modalTargetItem.title;
            }
            var reqForm = document.getElementById('request-form');
            if (reqForm) reqForm.scrollIntoView({ behavior: 'smooth' });
            showToastMsg((isAr ? 'تم اختيار ' : 'Sélectionné : ') + modalTargetItem.title);
          }
          closeModal();
        });
      }
      var clearSelectedBtn = document.getElementById('clearSelectedItemBtn');
      if (clearSelectedBtn) {
        clearSelectedBtn.addEventListener('click', function(){
          var banner = document.getElementById('selectedItemBanner');
          if (banner) banner.classList.remove('visible');
        });
      }

      document.querySelectorAll('[data-feedback]').forEach(function(el){
        el.addEventListener('click', function(){
          showToastMsg(el.getAttribute('data-feedback') || '');
        });
      });

      var trackBtn = document.getElementById('inlineTrackBtn');
      var trackInp = document.getElementById('inlineTrackInput');
      var trackOut = document.getElementById('inlineTrackResult');
      if (trackBtn && trackInp && trackOut) {
        trackBtn.addEventListener('click', function(){
          var ref = (trackInp.value || '').trim();
          if (!ref) return;
          fetch('/api/public/sites/${escapeHtml(site.slug)}/track?ref=' + encodeURIComponent(ref))
            .then(function(r){ return r.json(); })
            .then(function(d){
              trackOut.style.display = 'block';
              if (d && d.found) {
                trackOut.className = 'status-box';
                trackOut.textContent = d.referenceCode + ' · ' + d.status + (d.wilayaName ? ' · ' + d.wilayaName : '');
              } else {
                trackOut.className = 'status-box err';
                trackOut.textContent = isAr ? 'لم يتم العثور على المرجع.' : 'Référence introuvable.';
              }
            }).catch(function(){
              trackOut.style.display = 'block';
              trackOut.className = 'status-box err';
              trackOut.textContent = isAr ? 'تعذر التحقق حالياً' : 'Erreur de vérification';
            });
        });
      }

      var applyVoucherBtn = document.getElementById('applyVoucherBtn');
      var voucherInp = document.getElementById('voucherCodeInput');
      var voucherOut = document.getElementById('voucherStatusMsg');
      if (applyVoucherBtn && voucherInp && voucherOut) {
        applyVoucherBtn.addEventListener('click', function(){
          var code = (voucherInp.value || '').trim();
          if (!code) {
            appliedVoucher = null;
            voucherOut.textContent = '';
            updateSummary();
            return;
          }
          var cart = computeCartSubtotalCentimes();
          fetch('/api/public/sites/${escapeHtml(site.slug)}/validate-voucher', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code, subtotalCentimes: cart.sub })
          })
            .then(function(r){ return r.json(); })
            .then(function(d){
              if (d && d.ok) {
                appliedVoucher = d;
                voucherOut.style.color = '#065F46';
                voucherOut.textContent = (isAr ? 'تم تطبيق القسيمة: ' : 'Bon appliqué : ') + d.codeDisplay + (d.discountCentimes > 0 ? (' (-' + Math.round(d.discountCentimes / 100).toLocaleString('fr-FR') + ' DZD)') : '');
              } else {
                appliedVoucher = null;
                voucherOut.style.color = '#991B1B';
                voucherOut.textContent = (d && d.error) ? d.error : (isAr ? 'رمز غير صالح' : 'Code invalide');
              }
              updateSummary();
            })
            .catch(function(){
              appliedVoucher = null;
              voucherOut.style.color = '#991B1B';
              voucherOut.textContent = isAr ? 'تعذر التحقق من الرمز' : 'Erreur de validation';
              updateSummary();
            });
        });
      }

      document.addEventListener('input', updateSummary);
      document.addEventListener('change', updateSummary);
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon', JSON.stringify({ event: 'view' }));
      }
      form.addEventListener('submit', function(ev){
        ev.preventDefault();
        var fd = new FormData(form);
        var items = [];
        document.querySelectorAll('input[data-catalog-id]').forEach(function(el){
          var q = Number(el.value || 0);
          if (q > 0) items.push({ catalogItemId: el.getAttribute('data-catalog-id'), quantity: q });
        });
        fetch('/api/public/sites/${escapeHtml(site.slug)}/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: fd.get('customerName'),
            customerPhone: fd.get('customerPhone'),
            wilayaCode: fd.get('wilayaCode') ? Number(fd.get('wilayaCode')) : undefined,
            deliveryMode: fd.get('deliveryMode') || 'none',
            preferredDate: fd.get('preferredDate') || undefined,
            notes: fd.get('notes') || '',
            signupType: fd.get('signupType') || undefined,
            voucherCode: appliedVoucher ? appliedVoucher.codeDisplay : (fd.get('voucherCode') ? String(fd.get('voucherCode')).trim() : undefined),
            honeypot: fd.get('website_hp') || '',
            consentGiven: Boolean(fd.get('consentGiven')),
            items: items,
            idempotencyKey: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now())
          })
        }).then(function(r){ return r.json(); }).then(function(data){
          resBox.style.display = 'block';
          if (data && data.ok) {
            resBox.className = 'status-box';
            resBox.textContent = (data.submission && data.submission.referenceCode ? ('Ref: ' + data.submission.referenceCode + ' — ') : '') + '${escapeHtml(isAr ? settings.afterSubmitMessageAr : settings.afterSubmitMessageFr)}';
            form.reset();
            appliedVoucher = null;
            if (voucherOut) voucherOut.textContent = '';
            updateSummary();
            showToastMsg(isAr ? 'تم إرسال الطلب بنجاح' : 'Demande enregistrée');
          } else {
            resBox.className = 'status-box err';
            resBox.textContent = (data && data.error) ? data.error : 'Error';
          }
        }).catch(function(){
          resBox.style.display = 'block';
          resBox.className = 'status-box err';
          resBox.textContent = 'Network error';
        });
      });
    })();
  </script>
</body>
</html>`;
}

export function renderPublicTrackPageHtml(params: {
  site: BusinessSiteRecord;
  lang: 'fr' | 'ar';
  queryRef?: string;
}): string {
  const { site, lang, queryRef } = params;
  const isAr = lang === 'ar';
  const lookup = queryRef ? lookupCustomerTrackingStatus(site.slug, queryRef) : null;
  const madeByLabel = isAr ? 'صُمم عبر Atrium' : 'Conçu avec Atrium';

  return `<!doctype html>
<html lang="${isAr ? 'ar' : 'fr'}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(site.slug)} — ${isAr ? 'تتبع الطلب' : 'Suivi de demande'}</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#FBF8F5;color:#1F1D1B;padding:24px}
    .card{max-width:520px;margin:40px auto;background:#fff;border:1px solid #E7DFD7;border-radius:16px;padding:24px}
    input{width:100%;padding:10px 12px;border:1px solid #E7DFD7;border-radius:10px;margin:10px 0;min-height:44px;box-sizing:border-box}
    button{background:${escapeHtml(site.draftContent.accentHex)};color:#fff;border:none;padding:10px 18px;border-radius:10px;cursor:pointer;font-weight:600;min-height:42px}
    .track-foot{margin-top:20px;padding-top:14px;border-top:1px solid #E7DFD7;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:.82rem}
  </style>
</head>
<body>
  <main class="card">
    <h1>${isAr ? 'تتبع حالة الطلب / الطرد' : 'Suivi de commande ou colis'}</h1>
    <form method="GET">
      <input name="ref" placeholder="${isAr ? 'مثال: WEB-2026-0001 أو رقم الطرد' : 'Ex: WEB-2026-0001 ou n° colis'}" value="${escapeHtml(queryRef || '')}" required />
      <input type="hidden" name="lang" value="${lang}" />
      <button type="submit">${isAr ? 'بحث' : 'Vérifier'}</button>
    </form>
    ${
      lookup
        ? lookup.found
          ? `<div style="margin-top:16px;padding:12px;background:#ECFDF5;border-radius:10px">
              <strong>${escapeHtml(lookup.referenceCode)}</strong> · ${escapeHtml(lookup.status)}
              ${lookup.wilayaName ? `<div>${escapeHtml(lookup.wilayaName)}</div>` : ''}
            </div>`
          : `<div style="margin-top:16px;padding:12px;background:#FEF2F2;border-radius:10px">${isAr ? 'لم يتم العثور على المرجع.' : 'Référence introuvable.'}</div>`
        : ''
    }
    <div class="track-foot">
      <a href="/s/${encodeURIComponent(site.slug)}?lang=${lang}">${isAr ? 'العودة إلى الموقع' : 'Retour au site'}</a>
      <a href="https://atrium.dz" target="_blank" rel="noopener noreferrer" style="color:#645C54;text-decoration:none;font-weight:600">${escapeHtml(madeByLabel)}</a>
    </div>
  </main>
</body>
</html>`;
}

export function resetPublicSiteStoreForTests(): void {
  publicSiteStore.clear();
  slugToSiteId.clear();
  domainToSiteId.clear();
  submissionStore.clear();
  submissionIdempotency.clear();
  parcelLookupStore.clear();
  rateBuckets.clear();
}
