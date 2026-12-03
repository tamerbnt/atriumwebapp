import crypto from 'node:crypto';
import type {
  BusinessSiteRecord,
  SiteSubmissionLineItem,
  SiteSubmissionRecord,
  WebsiteSubmissionStatus,
} from '../types/index';
import { ALGERIAN_WILAYAS, getWilayaByCode } from '../utils/algerianWilayas';
import {
  escapeHtml,
  getCategoryWebsiteTemplate,
  getNeutralPrivacyNotice,
  sanitizePublicHref,
} from '../utils/categoryContextRegistry';

const publicSiteStore = new Map<string, BusinessSiteRecord>(); // keyed by siteId
const slugToSiteId = new Map<string, string>();
const domainToSiteId = new Map<string, string>();
const submissionStore = new Map<string, SiteSubmissionRecord[]>(); // keyed by siteId
const submissionIdempotency = new Map<string, SiteSubmissionRecord>();
const parcelLookupStore = new Map<string, { businessId: string; status: string; updatedAt: string; wilayaName: string }>();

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

  const totalCentimes = subtotalCentimes + deliveryFeeCentimes;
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
  }).replace(/</g, '\\u003c');

  const wilayaOptionsHtml = ALGERIAN_WILAYAS.map(
    (w) =>
      `<option value="${w.code}">${String(w.code).padStart(2, '0')} - ${escapeHtml(
        isAr ? w.nameAr : w.nameFr
      )}</option>`
  ).join('');

  const catalogCardsHtml = visibleCatalog
    .map((item) => {
      const title = isAr ? item.titleAr : item.titleFr;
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

      return `<article class="card" data-item-id="${escapeHtml(item.id)}">
        ${item.photoUrl ? `<img class="thumb" src="${escapeHtml(sanitizePublicHref(item.photoUrl))}" alt="${escapeHtml(title)}" loading="lazy" />` : ''}
        <div class="card-body">
          <div class="card-top">
            <h3>${escapeHtml(title)}</h3>
            <span class="avail ${item.available ? 'ok' : 'no'}">${escapeHtml(availLabel)}</span>
          </div>
          ${desc ? `<p class="muted">${escapeHtml(desc)}</p>` : ''}
          <div class="card-foot">
            <strong class="price">${escapeHtml(priceText)}</strong>
            ${
              item.available && (tpl.supportsDirectOrder || tpl.submissionKind === 'quote')
                ? `<label class="qty-pick"><span>${isAr ? 'الكمية' : 'Qté'}</span><input type="number" min="0" max="99" value="0" data-catalog-id="${escapeHtml(item.id)}" data-price="${item.priceOnRequest ? 0 : item.priceCentimes}" /></label>`
                : ''
            }
          </div>
        </div>
      </article>`;
    })
    .join('');

  const showcaseHtml =
    content.showShowcaseSection && visibleShowcase.length > 0
      ? `<section class="section">
          <h2>${isAr ? 'معرض الأعمال والمنتجات' : 'Galerie & réalisations'}</h2>
          <div class="grid">
            ${visibleShowcase
              .map((sh) => {
                const t = isAr ? sh.titleAr : sh.titleFr;
                const d = isAr ? sh.descAr || sh.descFr || '' : sh.descFr || '';
                return `<figure class="card">
                  <img class="thumb" src="${escapeHtml(sanitizePublicHref(sh.photoUrl))}" alt="${escapeHtml(t)}" loading="lazy" />
                  <figcaption class="card-body">
                    <h3>${escapeHtml(t)}</h3>
                    ${d ? `<p class="muted">${escapeHtml(d)}</p>` : ''}
                    ${sh.priceCentimes ? `<strong class="price">${Math.round(sh.priceCentimes / 100).toLocaleString('fr-FR')} DZD</strong>` : ''}
                  </figcaption>
                </figure>`;
              })
              .join('')}
          </div>
        </section>`
      : '';

  const deliveryRatesJson = JSON.stringify(settings.wilayaDeliveryFees || {}).replace(/</g, '\\u003c');
  const waNumber = (settings.whatsapp || '').replace(/[^0-9]/g, '');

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
    :root{--accent:${escapeHtml(content.accentHex || tpl.accentHex)};--bg:#FBF8F5;--surface:#FFFFFF;--ink:#1F1D1B;--muted:#686059;--line:#E7DFD7}
    *{box-sizing:border-box}
    body{margin:0;font-family:${isAr ? "'Cairo',system-ui,sans-serif" : "'Inter',system-ui,-apple-system,sans-serif"};background:var(--bg);color:var(--ink);line-height:1.55}
    .wrap{max-width:1040px;margin:0 auto;padding:20px}
    .topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}
    .brand{display:flex;align-items:center;gap:12px;font-weight:700;font-size:1.1rem}
    .brand img{width:40px;height:40px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
    .lang-links{display:flex;gap:8px;align-items:center}
    .lang-links a{text-decoration:none;color:var(--ink);padding:6px 10px;border:1px solid var(--line);border-radius:8px;font-size:.85rem}
    .hero{padding:36px 24px;margin:20px 0;background:var(--surface);border:1px solid var(--line);border-radius:20px}
    .hero h1{margin:0 0 10px;font-size:clamp(1.6rem,3vw,2.4rem);line-height:1.15}
    .hero p{margin:0 0 18px;color:var(--muted);max-width:66ch}
    .actions{display:flex;flex-wrap:wrap;gap:10px}
    .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 18px;border-radius:10px;border:1px solid transparent;font-weight:600;text-decoration:none;cursor:pointer;font-size:.95rem}
    .btn-primary{background:var(--accent);color:#fff}
    .btn-outline{background:#fff;color:var(--ink);border-color:var(--line)}
    .section{margin:28px 0}
    .section-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:14px}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
    .card{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
    .thumb{width:100%;height:170px;object-fit:cover;background:#F3EDE7}
    .card-body{padding:14px;display:flex;flex-direction:column;gap:8px;flex:1}
    .card-top{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}
    .card-top h3{margin:0;font-size:1rem}
    .muted{color:var(--muted);font-size:.88rem;margin:0}
    .avail{font-size:.75rem;font-weight:600;white-space:nowrap}
    .avail.ok{color:#047857}.avail.no{color:#B91C1C}
    .card-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:8px;border-top:1px solid #F2ECE6}
    .price{font-variant-numeric:tabular-nums;color:var(--accent)}
    .qty-pick{display:flex;align-items:center;gap:6px;font-size:.82rem}
    .qty-pick input{width:60px;padding:5px 8px;border:1px solid var(--line);border-radius:8px}
    form.box{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px;display:grid;gap:12px}
    .row2{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
    label.field{display:grid;gap:5px;font-size:.85rem;font-weight:600}
    input,select,textarea{font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:#fff}
    .hp{position:absolute;left:-9999px;opacity:0}
    .notice{font-size:.82rem;color:var(--muted)}
    .status-box{padding:12px 14px;border-radius:10px;background:#ECFDF5;color:#065F46;display:none}
    .status-box.err{background:#FEF2F2;color:#991B1B}
    footer{margin-top:36px;padding-top:16px;border-top:1px solid var(--line);font-size:.82rem;color:var(--muted);display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <div class="brand">
        ${content.logoUrl ? `<img src="${escapeHtml(sanitizePublicHref(content.logoUrl))}" alt="${escapeHtml(bizName)}" />` : ''}
        <span>${escapeHtml(bizName)}</span>
      </div>
      <nav class="lang-links">
        <a href="/s/${encodeURIComponent(site.slug)}?lang=fr">FR</a>
        <a href="/s/${encodeURIComponent(site.slug)}?lang=ar">العربية</a>
        <a href="/s/${encodeURIComponent(site.slug)}/track?lang=${lang}">${isAr ? 'تتبع الطلب' : 'Suivi'}</a>
      </nav>
    </header>

    <section class="hero">
      <h1>${escapeHtml(heroTitle)}</h1>
      <p>${escapeHtml(heroSubtitle)}</p>
      <p class="muted">${escapeHtml(aboutText)}</p>
      <div class="actions" style="margin-top:16px">
        <a href="#request-form" class="btn btn-primary">${escapeHtml(ctaLabel)}</a>
        ${
          waNumber && content.allowWhatsappDirect
            ? `<a href="https://wa.me/${escapeHtml(waNumber)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'whatsapp'}))">WhatsApp</a>`
            : ''
        }
        ${
          settings.phone
            ? `<a href="tel:${escapeHtml(settings.phone)}" class="btn btn-outline" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'call'}))">${escapeHtml(settings.phone)}</a>`
            : ''
        }
      </div>
    </section>

    ${
      visibleCatalog.length > 0
        ? `<section class="section">
            <div class="section-head">
              <h2>${isAr ? 'الكتالوج والأسعار الحية' : 'Offres & catalogue en direct'}</h2>
              <span class="notice">${isAr ? 'آخر تحديث للأسعار والتوفر:' : 'Tarifs & disponibilités actualisés :'} ${escapeHtml(new Date(liveUpdatedAt).toLocaleString(isAr ? 'ar-DZ' : 'fr-DZ'))}</span>
            </div>
            <div class="grid">${catalogCardsHtml}</div>
          </section>`
        : ''
    }

    ${showcaseHtml}

    <section class="section" id="request-form">
      <h2>${escapeHtml(ctaLabel)}</h2>
      <form class="box" id="pubForm">
        <input class="hp" name="website_hp" tabindex="-1" autocomplete="off" />
        <div class="row2">
          <label class="field">${isAr ? 'الاسم الكامل *' : 'Nom complet *'}
            <input name="customerName" required minlength="2" />
          </label>
          <label class="field">${isAr ? 'رقم الهاتف *' : 'Téléphone *'}
            <input name="customerPhone" required minlength="8" />
          </label>
        </div>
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
                <textarea name="notes" rows="3"></textarea>
              </label>`
            : ''
        }
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:.84rem">
          <input type="checkbox" name="consentGiven" required checked />
          <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
        </label>
        <div id="orderSummaryLine" class="notice"></div>
        <button class="btn btn-primary" type="submit">${escapeHtml(ctaLabel)}</button>
        <div id="formResult" class="status-box"></div>
      </form>
    </section>

    <footer>
      <span>${escapeHtml(bizName)}${address ? ` · ${escapeHtml(address)}` : ''}</span>
      <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
    </footer>
  </div>
  <script>
    (function(){
      var fees = ${deliveryRatesJson};
      var form = document.getElementById('pubForm');
      var resBox = document.getElementById('formResult');
      var sumLine = document.getElementById('orderSummaryLine');
      function updateSummary(){
        var inputs = document.querySelectorAll('input[data-catalog-id]');
        var sub = 0;
        inputs.forEach(function(el){
          var q = Math.max(0, Number(el.value || 0));
          var p = Math.max(0, Number(el.getAttribute('data-price') || 0));
          sub += q * p;
        });
        var modeEl = document.getElementById('deliveryModeSelect');
        var wEl = document.getElementById('wilayaSelect');
        var fee = 0;
        if (modeEl && modeEl.value === 'wilaya_courier' && wEl && wEl.value) {
          fee = Number(fees[String(wEl.value)] || 60000);
        }
        if (sub > 0 || fee > 0) {
          sumLine.textContent = '${isAr ? 'المجموع التقديري:' : 'Total estimé :'} ' + Math.round((sub + fee) / 100).toLocaleString('fr-FR') + ' DZD';
        } else {
          sumLine.textContent = '';
        }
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
    input{width:100%;padding:10px 12px;border:1px solid #E7DFD7;border-radius:10px;margin:10px 0}
    button{background:${escapeHtml(site.draftContent.accentHex)};color:#fff;border:none;padding:10px 16px;border-radius:10px;cursor:pointer;font-weight:600}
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
    <p style="margin-top:18px"><a href="/s/${encodeURIComponent(site.slug)}?lang=${lang}">${isAr ? 'العودة إلى الموقع' : 'Retour au site'}</a></p>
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
