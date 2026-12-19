import crypto from 'node:crypto';
import { checkPersistentRateLimit } from './rateLimitStore';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getAdminSupabase as getSharedAdminSupabase } from './emailService';
import type {
  BusinessSiteRecord,
  RewardVoucher,
  SiteSubmissionLineItem,
  SiteSubmissionRecord,
  WebsiteLanguage,
  WebsiteSubmissionStatus,
} from '../types/index';
import { getWilayaByCode } from '../utils/algerianWilayas';
import {
  escapeHtml,
  getCategoryWebsiteTemplate,
} from '../utils/categoryContextRegistry';
import { ensureAccessibleAccent, ensureAccessibleInk } from '../website/resources/themePresets';
import {
  renderModularPublicSiteHtml,
  renderPublicLegalPageHtml,
} from './publicSiteSsrRenderer';

export { renderPublicLegalPageHtml };

const publicSiteStore = new Map<string, BusinessSiteRecord>(); // keyed by siteId
const slugToSiteId = new Map<string, string>();
const domainToSiteId = new Map<string, string>();
const submissionStore = new Map<string, SiteSubmissionRecord[]>(); // keyed by siteId
const submissionIdempotency = new Map<string, SiteSubmissionRecord>();
const parcelLookupStore = new Map<string, { businessId: string; status: string; updatedAt: string; wilayaName: string; phoneLast4?: string }>();
const publicVoucherStore = new Map<string, Map<string, RewardVoucher>>(); // businessId -> upperCode -> voucher

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getSiteAdminSupabase(): SupabaseClient | null {
  return getSharedAdminSupabase();
}

export async function getPublicSiteOwnerBusinessIdFromSupabase(
  siteId: string
): Promise<string | null> {
  const cached = publicSiteStore.get(siteId);
  if (cached?.businessId) return cached.businessId;
  const admin = getSiteAdminSupabase();
  if (!admin || !UUID_RE.test(siteId)) return null;
  try {
    const { data, error } = await admin
      .from('sites')
      .select('business_id')
      .eq('id', siteId)
      .is('deleted_at', null)
      .maybeSingle();
    if (error || !data?.business_id) return null;
    return String(data.business_id);
  } catch {
    return null;
  }
}

async function persistPublicSiteToSupabaseChecked(
  site: BusinessSiteRecord
): Promise<{ ok: boolean; error?: string }> {
  const admin = getSiteAdminSupabase();
  if (!admin || !UUID_RE.test(site.id) || !UUID_RE.test(site.accountId) || !UUID_RE.test(site.businessId)) {
    return { ok: true };
  }
  try {
    const { error: siteErr } = await admin.from('sites').upsert(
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
    if (siteErr) {
      console.warn('[publicSiteEngine] supabase sites upsert failed:', siteErr.message);
      return { ok: false, error: siteErr.message };
    }
    if (site.settings) {
      const { error: settingsErr } = await admin.from('site_settings').upsert(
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
      if (settingsErr) {
        console.warn('[publicSiteEngine] supabase site_settings upsert failed:', settingsErr.message);
        return { ok: false, error: settingsErr.message };
      }
    }

    if (Array.isArray(site.versions) && site.versions.length > 0) {
      const versionRows = site.versions
        .filter((v) => typeof v.versionNumber === 'number' && v.versionNumber >= 1)
        .map((v) => ({
          id: UUID_RE.test(v.id) ? v.id : crypto.randomUUID(),
          account_id: site.accountId,
          business_id: site.businessId,
          site_id: site.id,
          version_number: v.versionNumber,
          snapshot: v.snapshot || {},
          published_by_staff_id:
            v.publishedByStaffId && UUID_RE.test(v.publishedByStaffId)
              ? v.publishedByStaffId
              : null,
          published_at: v.publishedAt || site.publishedAt || new Date().toISOString(),
        }));
      if (versionRows.length > 0) {
        const { error: verErr } = await admin
          .from('site_versions')
          .upsert(versionRows, { onConflict: 'site_id,version_number' });
        if (verErr) {
          console.warn('[publicSiteEngine] supabase site_versions upsert failed:', verErr.message);
          return { ok: false, error: verErr.message };
        }
      }
    }

    if (Array.isArray(site.catalogItems) && site.catalogItems.length > 0) {
      const catalogRows = site.catalogItems
        .filter((c) => Boolean(c.sourceTable) && Boolean(c.sourceId))
        .map((c) => ({
          account_id: site.accountId,
          business_id: site.businessId,
          site_id: site.id,
          source_table: String(c.sourceTable),
          source_id: String(c.sourceId),
          item_kind: c.itemKind || 'product',
          title_fr: c.titleFr || '',
          title_ar: c.titleAr || '',
          desc_fr: c.descFr || null,
          desc_ar: c.descAr || null,
          price_centimes: Math.max(0, Math.round(Number(c.priceCentimes || 0))),
          price_on_request: Boolean(c.priceOnRequest),
          currency: c.currency || 'DZD',
          stock_qty: c.stockQty ?? null,
          available: Boolean(c.available),
          is_visible: Boolean(c.isVisible),
          photo_url: c.photoUrl || null,
          badge_fr: c.badgeFr || null,
          badge_ar: c.badgeAr || null,
          sort_order: Number(c.sortOrder || 0),
          updated_at: c.updatedAt || new Date().toISOString(),
          deleted_at: null,
        }));
      if (catalogRows.length > 0) {
        const { error: catErr } = await admin
          .from('site_catalog_items')
          .upsert(catalogRows, { onConflict: 'site_id,source_table,source_id' });
        if (catErr) {
          console.warn('[publicSiteEngine] supabase site_catalog_items upsert failed:', catErr.message);
          return { ok: false, error: catErr.message };
        }
      }
    }

    const showcaseItems = Array.isArray(site.showcaseItems) ? site.showcaseItems : [];
    const persistedShowcaseIds: string[] = [];
    if (showcaseItems.length > 0) {
      const showcaseRows = showcaseItems.map((sh) => {
        const sid = UUID_RE.test(sh.id) ? sh.id : crypto.randomUUID();
        persistedShowcaseIds.push(sid);
        return {
          id: sid,
          account_id: site.accountId,
          business_id: site.businessId,
          site_id: site.id,
          title_fr: sh.titleFr || '',
          title_ar: sh.titleAr || '',
          desc_fr: sh.descFr || null,
          desc_ar: sh.descAr || null,
          price_centimes: sh.priceCentimes ?? null,
          photo_url: sh.photoUrl || '',
          tag: sh.tag || null,
          is_visible: Boolean(sh.isVisible),
          sort_order: Number(sh.sortOrder || 0),
          created_at: sh.createdAt || new Date().toISOString(),
          updated_at: new Date().toISOString(),
          deleted_at: null,
        };
      });
      const { error: shErr } = await admin
        .from('site_showcase')
        .upsert(showcaseRows, { onConflict: 'id' });
      if (shErr) {
        console.warn('[publicSiteEngine] supabase site_showcase upsert failed:', shErr.message);
        return { ok: false, error: shErr.message };
      }
    }
    const { data: existingShowcase, error: selShErr } = await admin
      .from('site_showcase')
      .select('id')
      .eq('site_id', site.id)
      .is('deleted_at', null);
    if (selShErr) {
      console.warn('[publicSiteEngine] supabase site_showcase select failed:', selShErr.message);
    } else {
      const keepSet = new Set(persistedShowcaseIds);
      const toDeleteIds = (existingShowcase || [])
        .map((row) => String(row.id))
        .filter((id) => !keepSet.has(id));
      if (toDeleteIds.length > 0) {
        const { error: delShErr } = await admin
          .from('site_showcase')
          .update({ deleted_at: new Date().toISOString() })
          .in('id', toDeleteIds);
        if (delShErr) {
          console.warn('[publicSiteEngine] supabase site_showcase delete failed:', delShErr.message);
          return { ok: false, error: delShErr.message };
        }
      }
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[publicSiteEngine] supabase site upsert failed:', msg);
    return { ok: false, error: msg };
  }
}

async function persistPublicSiteToSupabase(site: BusinessSiteRecord): Promise<void> {
  await persistPublicSiteToSupabaseChecked(site);
}

async function persistSiteSubmissionToSupabaseChecked(
  sub: SiteSubmissionRecord
): Promise<{ ok: boolean; error?: string }> {
  const admin = getSiteAdminSupabase();
  if (!admin || !UUID_RE.test(sub.accountId) || !UUID_RE.test(sub.businessId) || !UUID_RE.test(sub.siteId)) {
    return { ok: true };
  }
  try {
    const { error } = await admin.from('site_submissions').upsert(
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
    if (error) {
      console.warn('[publicSiteEngine] supabase submission upsert failed:', error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[publicSiteEngine] supabase submission upsert failed:', msg);
    return { ok: false, error: msg };
  }
}

async function persistSiteSubmissionToSupabase(sub: SiteSubmissionRecord): Promise<void> {
  await persistSiteSubmissionToSupabaseChecked(sub);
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

    const [
      { data: settingsRows },
      { data: catalogRows },
      { data: showcaseRows },
      { data: versionRows },
      { data: bizRows },
      { data: subRows },
      { data: voucherRows },
    ] = await Promise.all([
      admin.from('site_settings').select('*').is('deleted_at', null),
      admin.from('site_catalog_items').select('*').is('deleted_at', null).order('sort_order', { ascending: true }),
      admin.from('site_showcase').select('*').is('deleted_at', null).order('sort_order', { ascending: true }),
      admin.from('site_versions').select('*').order('version_number', { ascending: false }).limit(2000),
      admin.from('businesses').select('id, name, display_name').limit(1000),
      admin.from('site_submissions').select('*').is('deleted_at', null).order('created_at', { ascending: false }).limit(2000),
      admin
        .from('reward_vouchers')
        .select(
          'id, account_id, business_id, branch_id, party_id, program_id, rule_id, code_display, code_hash, reward_kind, reward_value, target_item_id, max_uses, used_count, status, issued_at, expires_at, redeemed_at, redeemed_branch_id, version, created_at, updated_at, deleted_at'
        )
        .eq('status', 'active')
        .is('deleted_at', null)
        .limit(5000),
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
    const showcaseBySite = new Map<string, Array<Record<string, unknown>>>();
    for (const sh of showcaseRows || []) {
      const sid = String(sh.site_id);
      const arr = showcaseBySite.get(sid) || [];
      arr.push(sh as Record<string, unknown>);
      showcaseBySite.set(sid, arr);
    }
    const versionsBySite = new Map<string, Array<Record<string, unknown>>>();
    for (const v of versionRows || []) {
      const sid = String(v.site_id);
      const arr = versionsBySite.get(sid) || [];
      arr.push(v as Record<string, unknown>);
      versionsBySite.set(sid, arr);
    }
    const bizNameById = new Map<string, string>();
    for (const b of bizRows || []) {
      const bid = String(b.id);
      const bname = String(b.display_name || b.name || '').trim();
      if (bname) bizNameById.set(bid, bname);
    }

    for (const r of siteRows) {
      const siteId = String(r.id);
      const st = settingsBySite.get(siteId);
      const msg = (st?.after_submit_message as { fr?: string; ar?: string } | undefined) || {};
      const hydratedVersions: BusinessSiteRecord['versions'] = (
        versionsBySite.get(siteId) || []
      ).map((v) => ({
        id: String(v.id),
        siteId,
        versionNumber: Number(v.version_number || 1),
        snapshot: (v.snapshot || {}) as BusinessSiteRecord['versions'][number]['snapshot'],
        publishedByStaffId: (v.published_by_staff_id as string | null) || null,
        publishedAt: String(v.published_at || r.published_at || new Date().toISOString()),
      }));
      const publishedVerId = (r.published_version_id as string | null) || undefined;
      const matchedPublished =
        hydratedVersions.find((v) => v.id === publishedVerId) || hydratedVersions[0];

      const record: BusinessSiteRecord = {
        id: siteId,
        accountId: String(r.account_id),
        businessId: String(r.business_id),
        businessName:
          bizNameById.get(String(r.business_id)) ||
          matchedPublished?.snapshot?.businessName ||
          undefined,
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
        publishedVersionId: publishedVerId || matchedPublished?.id,
        publishedVersionNumber: matchedPublished?.versionNumber,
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
        showcaseItems: (showcaseBySite.get(siteId) || []).map((sh) => ({
          id: String(sh.id),
          siteId,
          businessId: String(sh.business_id),
          titleFr: String(sh.title_fr || ''),
          titleAr: String(sh.title_ar || ''),
          descFr: (sh.desc_fr as string | null) || undefined,
          descAr: (sh.desc_ar as string | null) || undefined,
          priceCentimes: sh.price_centimes != null ? Number(sh.price_centimes) : null,
          photoUrl: String(sh.photo_url || ''),
          tag: (sh.tag as string | null) || undefined,
          isVisible: Boolean(sh.is_visible),
          sortOrder: Number(sh.sort_order || 0),
          createdAt: String(sh.created_at || new Date().toISOString()),
        })),
        versions: hydratedVersions,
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
        notes: typeof payload.notes === 'string' ? payload.notes : '',
        payload: {
          notes: typeof payload.notes === 'string' ? payload.notes : '',
          formVariant: typeof payload.formVariant === 'string' ? payload.formVariant : undefined,
          preferredDate: typeof payload.preferredDate === 'string' ? payload.preferredDate : undefined,
          preferredTime: typeof payload.preferredTime === 'string' ? payload.preferredTime : undefined,
          preferredStaffName: typeof payload.preferredStaffName === 'string' ? payload.preferredStaffName : undefined,
          selectedCatalogItemId: typeof payload.selectedCatalogItemId === 'string' ? payload.selectedCatalogItemId : undefined,
          selectedCatalogTitle: typeof payload.selectedCatalogTitle === 'string' ? payload.selectedCatalogTitle : undefined,
          extra: payload.extra && typeof payload.extra === 'object' ? (payload.extra as Record<string, string>) : undefined,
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

    const vouchersByBiz = new Map<string, RewardVoucher[]>();
    for (const vr of voucherRows || []) {
      const bizId = String(vr.business_id || '');
      if (!bizId) continue;
      const mapped: RewardVoucher = {
        id: String(vr.id),
        accountId: String(vr.account_id),
        businessId: bizId,
        branchId: vr.branch_id ? String(vr.branch_id) : undefined,
        partyId: vr.party_id ? String(vr.party_id) : undefined,
        programId: vr.program_id ? String(vr.program_id) : undefined,
        ruleId: vr.rule_id ? String(vr.rule_id) : undefined,
        codeDisplay: String(vr.code_display || ''),
        codeHash: String(vr.code_hash || ''),
        rewardKind: String(vr.reward_kind || 'discount_fixed_centimes') as RewardVoucher['rewardKind'],
        rewardValue: Number(vr.reward_value ?? 0),
        targetItemId: vr.target_item_id ? String(vr.target_item_id) : undefined,
        maxUses: Number(vr.max_uses ?? 1),
        usedCount: Number(vr.used_count ?? 0),
        status: String(vr.status || 'active') as RewardVoucher['status'],
        issuedAt: String(vr.issued_at || vr.created_at || new Date().toISOString()),
        expiresAt: vr.expires_at ? String(vr.expires_at) : undefined,
        redeemedAt: vr.redeemed_at ? String(vr.redeemed_at) : undefined,
        redeemedBranchId: vr.redeemed_branch_id ? String(vr.redeemed_branch_id) : undefined,
        version: vr.version != null ? Number(vr.version) : undefined,
        createdAt: String(vr.created_at || new Date().toISOString()),
        updatedAt: String(vr.updated_at || new Date().toISOString()),
        deletedAt: vr.deleted_at ? String(vr.deleted_at) : undefined,
      };
      const arr = vouchersByBiz.get(bizId) || [];
      arr.push(mapped);
      vouchersByBiz.set(bizId, arr);
    }
    for (const [bizId, vouchers] of vouchersByBiz.entries()) {
      syncPublicVouchersForBusiness(bizId, vouchers);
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

export async function syncPublicSiteSnapshotToServerAsync(
  site: BusinessSiteRecord
): Promise<{ site: BusinessSiteRecord | null; persisted: boolean; error?: string }> {
  const persistRes = await persistPublicSiteToSupabaseChecked(site);
  if (!persistRes.ok) {
    return { site: null, persisted: false, error: persistRes.error };
  }
  publicSiteStore.set(site.id, structuredClone(site));
  slugToSiteId.set(site.slug.toLowerCase(), site.id);
  for (const prevSlug of site.slugHistory || []) {
    if (!slugToSiteId.has(prevSlug.toLowerCase())) {
      slugToSiteId.set(prevSlug.toLowerCase(), site.id);
    }
  }
  return { site, persisted: true };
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

export function getPublicSiteById(siteId: string): BusinessSiteRecord | null {
  const clean = String(siteId || '').trim();
  if (!clean) return null;
  return publicSiteStore.get(clean) || null;
}

export function listAllPublicSites(): BusinessSiteRecord[] {
  return Array.from(publicSiteStore.values());
}

export function setParcelTrackingProjection(
  trackingNumber: string,
  info: { businessId: string; status: string; updatedAt: string; wilayaName: string; phoneLast4?: string }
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

export async function checkCgnatRateLimitPersistent(params: {
  ip: string;
  userAgent: string;
  slug: string;
  maxRequests?: number;
  windowMs?: number;
  nowMs?: number;
}): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const windowMs = params.windowMs ?? 60_000;
  const maxRequests = params.maxRequests ?? 15;
  const uaHash = crypto
    .createHash('sha256')
    .update(params.userAgent || 'unknown')
    .digest('hex')
    .slice(0, 12);
  const key = `site_cgnat:${params.ip || '127.0.0.1'}::${uaHash}::${params.slug}`;
  return checkPersistentRateLimit(key, maxRequests, windowMs, params.nowMs ?? Date.now());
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
    const cleanUtm = utmSource.trim().replace(/[^\w.\-]/g, '').slice(0, 40);
    if (cleanUtm) {
      const existingCount = Object.keys(site.analytics.utmSources).length;
      if (Object.prototype.hasOwnProperty.call(site.analytics.utmSources, cleanUtm) || existingCount < 50) {
        site.analytics.utmSources[cleanUtm] = (site.analytics.utmSources[cleanUtm] || 0) + 1;
      }
    }
  }
  publicSiteStore.set(site.id, site);
  return true;
}

export interface PublicSubmissionInput {
  kind?: string;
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
  preferredTime?: string;
  preferredStaffName?: string;
  selectedCatalogItemId?: string;
  selectedCatalogTitle?: string;
  extra?: Record<string, string>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  idempotencyKey?: string;
  honeypot?: string;
  consentGiven?: boolean;
  signupType?: 'client_brief' | 'talent';
  voucherCode?: string;
}

const ALLOWED_SUBMISSION_EXTRA_KEYS = new Set([
  'plateNumber',
  'company',
  'budgetEstimate',
  'timeline',
  'quantity',
  'propertyAddress',
  'propertyType',
  'propertyArea',
  'blueprintRef',
  'fulfillment',
  'dateFrom',
  'dateTo',
  'branchId',
  'branchName',
]);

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
  if (!name || name.length < 2 || !phone || phone.length < 6) {
    return { ok: false, statusCode: 400, error: 'INVALID_CONTACT_FIELDS' };
  }
  if (input.consentGiven !== true) {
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

  const cleanField = (val?: string, maxLen = 160): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    return trimmed ? trimmed.slice(0, maxLen) : undefined;
  };
  const sanitizedExtra: Record<string, string> = {};
  if (input.extra && typeof input.extra === 'object') {
    for (const [key, rawVal] of Object.entries(input.extra)) {
      if (!ALLOWED_SUBMISSION_EXTRA_KEYS.has(key) || typeof rawVal !== 'string') continue;
      const cleaned = rawVal.trim().slice(0, 240);
      if (cleaned) sanitizedExtra[key] = cleaned;
    }
  }

  const sanitizedNotes =
    site.context === 'medical_clinic'
      ? ''
      : site.context === 'legal_accounting'
        ? (input.notes || '').trim().slice(0, 240)
        : (input.notes || '').trim().slice(0, 600);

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
    notes: sanitizedNotes,
    payload: {
      notes: sanitizedNotes,
      formVariant: cleanField(input.kind, 60),
      preferredDate: cleanField(input.preferredDate, 40),
      preferredTime: cleanField(input.preferredTime, 40),
      preferredStaffName: cleanField(input.preferredStaffName, 120),
      selectedCatalogItemId: cleanField(input.selectedCatalogItemId, 120),
      selectedCatalogTitle: cleanField(input.selectedCatalogTitle, 160),
      extra: Object.keys(sanitizedExtra).length > 0 ? sanitizedExtra : undefined,
      regulatedLightMode: tpl.isRegulatedLight,
      signupType: input.signupType || undefined,
      voucherId,
      voucherCode: voucherCodeApplied,
      voucherDiscountCentimes,
      consentGiven: true,
      consentAt: nowIso,
      consentPolicyVersion: 'v1',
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

/**
 * Async server entrypoint: validates site/contact/idempotency/stock FIRST,
 * then redeems vouchers atomically via Postgres `redeem_public_reward_voucher`
 * RPC when Supabase admin credentials are configured (falling back cleanly to
 * the in-memory store for local/offline preview or when the RPC is not yet installed).
 */
export async function createPublicSiteSubmissionAsync(
  slug: string,
  input: PublicSubmissionInput
): Promise<
  | { ok: true; submission: SiteSubmissionRecord; deduplicated: boolean }
  | { ok: false; statusCode: number; error: string }
> {
  const rawVoucherCode = (input.voucherCode || '').trim();
  const admin = getSiteAdminSupabase();
  if (!rawVoucherCode || !admin) {
    return createPublicSiteSubmission(slug, input);
  }

  const site = resolveSiteBySlugOrHost(slug);
  if (!site || !UUID_RE.test(site.businessId)) {
    return createPublicSiteSubmission(slug, input);
  }
  if (site.status !== 'published') {
    return { ok: false, statusCode: 503, error: `SITE_${site.status.toUpperCase()}` };
  }
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: false, statusCode: 400, error: 'BOT_TRAP_TRIGGERED' };
  }
  const name = (input.customerName || '').trim();
  const phone = (input.customerPhone || '').trim();
  if (!name || name.length < 2 || !phone || phone.length < 6) {
    return { ok: false, statusCode: 400, error: 'INVALID_CONTACT_FIELDS' };
  }
  if (input.consentGiven !== true) {
    return { ok: false, statusCode: 400, error: 'CONSENT_REQUIRED' };
  }
  if (input.idempotencyKey) {
    const existing = submissionIdempotency.get(`${site.id}::${input.idempotencyKey}`);
    if (existing) {
      return { ok: true, submission: existing, deduplicated: true };
    }
  }

  // Validate catalog items & stock and compute authoritative subtotal BEFORE touching voucher state
  let subtotalCentimes = 0;
  for (const reqItem of input.items || []) {
    if (!reqItem.catalogItemId) continue;
    const catItem = site.catalogItems.find((c) => c.id === reqItem.catalogItemId && c.isVisible);
    if (!catItem) {
      return { ok: false, statusCode: 400, error: 'CATALOG_ITEM_UNAVAILABLE' };
    }
    if (!catItem.available) {
      return { ok: false, statusCode: 409, error: `OUT_OF_STOCK:${catItem.titleFr}` };
    }
    const qty = Math.max(1, Math.min(99, Math.round(Number(reqItem.quantity || 1))));
    if (
      typeof catItem.stockQty === 'number' &&
      catItem.stockQty >= 0 &&
      qty > catItem.stockQty &&
      catItem.itemKind === 'product'
    ) {
      return { ok: false, statusCode: 409, error: `INSUFFICIENT_STOCK:${catItem.titleFr}` };
    }
    const unitPrice = catItem.priceOnRequest ? 0 : Math.max(0, Math.round(catItem.priceCentimes));
    subtotalCentimes += unitPrice * qty;
  }

  const { data: rpcRes, error: rpcErr } = await admin.rpc('redeem_public_reward_voucher', {
    p_business_id: site.businessId,
    p_code: rawVoucherCode,
    p_subtotal_centimes: subtotalCentimes,
  });
  if (rpcErr) {
    if (rpcErr.code === '42883' || rpcErr.code === 'PGRST202') {
      // RPC not yet migrated — safely fall back to local store behavior
      return createPublicSiteSubmission(slug, input);
    }
    return { ok: false, statusCode: 503, error: 'VOUCHER_VALIDATION_UNAVAILABLE' };
  }

  const parsed = (rpcRes || {}) as {
    ok?: boolean;
    error?: string;
    voucherId?: string;
    codeDisplay?: string;
    discountCentimes?: number;
  };
  if (!parsed.ok || !parsed.voucherId) {
    return { ok: false, statusCode: 400, error: parsed.error || 'VOUCHER_INVALID' };
  }

  // Record submission without double-redeeming in-memory; release DB voucher on failure
  const created = createPublicSiteSubmission(slug, { ...input, voucherCode: undefined });
  if (!created.ok) {
    await admin.rpc('release_public_reward_voucher', { p_voucher_id: parsed.voucherId });
    return created;
  }

  const discount = Math.max(0, Math.min(created.submission.computedSubtotalCentimes, Math.round(Number(parsed.discountCentimes || 0))));
  created.submission.payload = {
    ...created.submission.payload,
    voucherId: parsed.voucherId,
    voucherCode: parsed.codeDisplay || rawVoucherCode.toUpperCase(),
    voucherDiscountCentimes: discount,
  };
  created.submission.computedTotalCentimes =
    Math.max(0, created.submission.computedSubtotalCentimes - discount) +
    created.submission.deliveryFeeCentimes;
  const bizMap = publicVoucherStore.get(site.businessId);
  const upperCode = (parsed.codeDisplay || rawVoucherCode).trim().toUpperCase();
  const cachedVoucher = bizMap?.get(upperCode);
  if (cachedVoucher) {
    const nextUsed = cachedVoucher.usedCount + 1;
    bizMap!.set(upperCode, {
      ...cachedVoucher,
      usedCount: nextUsed,
      status: nextUsed >= cachedVoucher.maxUses ? 'reserved' : 'active',
      updatedAt: new Date().toISOString(),
    });
  }
  return created;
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

export async function updateSiteSubmissionStatusAsync(
  siteId: string,
  submissionId: string,
  status: WebsiteSubmissionStatus,
  extra?: { stockDeductedAt?: string | null; convertedLinkType?: SiteSubmissionRecord['convertedLinkType']; convertedLinkId?: string }
): Promise<{ submission: SiteSubmissionRecord | null; persisted: boolean; error?: string }> {
  const list = submissionStore.get(siteId);
  if (!list) return { submission: null, persisted: false };
  const idx = list.findIndex((s) => s.id === submissionId);
  if (idx < 0) return { submission: null, persisted: false };
  const updated: SiteSubmissionRecord = {
    ...list[idx],
    status,
    stockDeductedAt: extra?.stockDeductedAt !== undefined ? extra.stockDeductedAt : list[idx].stockDeductedAt,
    convertedLinkType: extra?.convertedLinkType || list[idx].convertedLinkType,
    convertedLinkId: extra?.convertedLinkId || list[idx].convertedLinkId,
    updatedAt: new Date().toISOString(),
  };
  const persistRes = await persistSiteSubmissionToSupabaseChecked(updated);
  if (!persistRes.ok) {
    return { submission: null, persisted: false, error: persistRes.error };
  }
  list[idx] = updated;
  submissionStore.set(siteId, list);
  return { submission: updated, persisted: true };
}

function extractLast4Digits(raw: string | undefined | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '';
}

export function lookupCustomerTrackingStatus(
  slug: string,
  referenceOrParcel: string,
  phoneLast4Input?: string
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
  const cleanPhoneLast4 = extractLast4Digits(phoneLast4Input);
  // Require both reference code and valid 4-digit phone verification to stop sequential enumeration
  if (!site || !query || cleanPhoneLast4.length !== 4) return { found: false };

  const parcelHit = parcelLookupStore.get(query);
  if (parcelHit && parcelHit.businessId === site.businessId) {
    if (!parcelHit.phoneLast4 || parcelHit.phoneLast4 !== cleanPhoneLast4) {
      return { found: false };
    }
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

  const storedLast4 = extractLast4Digits(sub.customerPhone);
  if (!storedLast4 || storedLast4 !== cleanPhoneLast4) {
    return { found: false };
  }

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
  lang: WebsiteLanguage;
}): { statusCode: number; html: string } {
  const isAr = params.lang === 'ar';
  const isEn = params.lang === 'en';
  const dir = isAr ? 'rtl' : 'ltr';
  const isSuspended = params.site?.status === 'suspended';
  const title = isSuspended
    ? isAr
      ? 'الموقع موقوف مؤقتاً'
      : isEn
        ? 'Site temporarily suspended'
        : 'Site suspendu temporairement'
    : isAr
      ? 'الصفحة غير متاحة مؤقتاً'
      : isEn
        ? 'Site temporarily unavailable'
        : 'Site temporairement indisponible';
  const body = isSuspended
    ? isAr
      ? 'تم تعليق هذا الموقع من قبل الإدارة.'
      : isEn
        ? 'This public site has been suspended by the platform.'
        : 'Ce site public a été suspendu par la plateforme.'
    : isAr
      ? 'أغلق صاحب المنشأة هذه الصفحة مؤقتاً. لا يتم قبول أي طلبات حالياً.'
      : isEn
        ? 'This business has temporarily taken its public page offline. No requests are accepted at the moment.'
        : 'Cet établissement a mis sa page hors ligne temporairement. Aucune commande ou demande n’est acceptée pour le moment.';

  const html = `<!doctype html>
<html lang="${escapeHtml(params.lang)}" dir="${dir}">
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

export function renderPublishedPublicSiteHtml(params: {
  site: BusinessSiteRecord;
  lang: WebsiteLanguage;
  originUrl?: string;
}): string {
  return renderModularPublicSiteHtml(params);
}

export function renderPublicTrackPageHtml(params: {
  site: BusinessSiteRecord;
  lang: WebsiteLanguage;
  queryRef?: string;
  phoneLast4?: string;
}): string {
  const { site, lang, queryRef, phoneLast4 } = params;
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const cleanPhone = String(phoneLast4 || '').replace(/\D/g, '').slice(-4);
  const lookup = queryRef && cleanPhone.length === 4 ? lookupCustomerTrackingStatus(site.slug, queryRef, cleanPhone) : null;
  const titleLabel = isAr ? 'تتبع الطلب' : isEn ? 'Order tracking' : 'Suivi de demande';
  const h1Label = isAr
    ? 'تتبع حالة الطلب / الطرد'
    : isEn
    ? 'Track your order or parcel'
    : 'Suivi de commande ou colis';
  const placeholderLabel = isAr
    ? 'مثال: WEB-2026-0001 أو رقم الطرد'
    : isEn
    ? 'Ex: WEB-2026-0001 or parcel ID'
    : 'Ex: WEB-2026-0001 ou n° colis';
  const phoneLabel = isAr
    ? 'آخر 4 أرقام من رقم الهاتف'
    : isEn
    ? 'Last 4 digits of your phone'
    : '4 derniers chiffres du téléphone';
  const submitLabel = isAr ? 'بحث' : isEn ? 'Check' : 'Vérifier';
  const notFoundLabel = isAr
    ? 'لم يتم العثور على المرجع.'
    : isEn
    ? 'Reference not found.'
    : 'Référence introuvable.';
  const backLabel = isAr ? 'العودة إلى الموقع' : isEn ? 'Back to website' : 'Retour au site';

  const trackAccent = ensureAccessibleAccent(site.draftContent.accentHex || '#E8643F', '#FFFFFF');
  const trackAccentFg = ensureAccessibleInk(trackAccent);

  return `<!doctype html>
<html lang="${escapeHtml(lang)}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(site.slug)} — ${escapeHtml(titleLabel)}</title>
  <style>
    body{margin:0;font-family:'Inter',system-ui,-apple-system,sans-serif;background:#FBF8F5;color:#14110F;padding:24px}
    .card{max-width:520px;margin:40px auto;background:#fff;border:1px solid #E4DCD5;border-radius:14px;padding:24px}
    input{width:100%;padding:10px 12px;border:1px solid #E4DCD5;border-radius:10px;margin:10px 0;min-height:44px;box-sizing:border-box}
    button{background:${escapeHtml(trackAccent)};color:${escapeHtml(trackAccentFg)};border:none;padding:10px 20px;border-radius:999px;cursor:pointer;font-weight:600;min-height:42px}
    .track-foot{margin-top:20px;padding-top:14px;border-top:1px solid #E4DCD5;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:.82rem}
  </style>
</head>
<body>
  <main class="card">
    <h1>${escapeHtml(h1Label)}</h1>
    <form method="GET">
      <input name="ref" placeholder="${escapeHtml(placeholderLabel)}" value="${escapeHtml(queryRef || '')}" required />
      <input name="phone4" placeholder="${escapeHtml(phoneLabel)}" value="${escapeHtml(cleanPhone)}" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" minlength="4" required />
      <input type="hidden" name="lang" value="${escapeHtml(lang)}" />
      <button type="submit">${escapeHtml(submitLabel)}</button>
    </form>
    ${
      lookup
        ? lookup.found
          ? `<div style="margin-top:16px;padding:12px;background:#ECFDF5;border-radius:10px">
              <strong>${escapeHtml(lookup.referenceCode)}</strong> · ${escapeHtml(lookup.status)}
              ${lookup.wilayaName ? `<div>${escapeHtml(lookup.wilayaName)}</div>` : ''}
            </div>`
          : `<div style="margin-top:16px;padding:12px;background:#FEF2F2;border-radius:10px">${escapeHtml(notFoundLabel)}</div>`
        : ''
    }
    <div class="track-foot">
      <a href="/s/${encodeURIComponent(site.slug)}?lang=${escapeHtml(lang)}">${escapeHtml(backLabel)}</a>
      <a href="https://atrium.dz" target="_blank" rel="noopener noreferrer" style="color:#645C54;text-decoration:none;font-weight:700">by Atrium</a>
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
  publicVoucherStore.clear();
  rateBuckets.clear();
}
