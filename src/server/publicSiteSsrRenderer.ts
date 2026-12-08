import type {
  BusinessSiteRecord,
  SiteBackgroundTreatment,
  SiteCatalogItem,
  SiteLocationRecord,
  SiteModuleConfig,
  SiteTeamMemberRecord,
  WebsiteLanguage,
} from '../types';
import { ALGERIAN_WILAYAS } from '../utils/algerianWilayas';
import {
  escapeHtml,
  extractConfiguredSocialLinks,
  getNeutralPrivacyNotice,
  sanitizePublicHref,
} from '../utils/categoryContextRegistry';
import {
  generateCardMotifSvg,
  generateCategoryHeroSvg,
  getReferenceSymbolSheet,
  sanitizeSvgMarkup,
} from '../website/illustrations/generator';
import { getCategoryBlueprint, resolveOrderedModules } from '../website/resources/categoryBlueprints';
import { formatMoney, getWebsiteStrings } from '../website/resources/i18n';
import { SITE_MOTION_CSS } from '../website/resources/motionTokens';
import {
  ensureAccessibleAccent,
  ensureAccessibleInk,
  GLOBAL_BACKGROUND_PRESETS,
  PDF_EXACT_SURFACE_TOKENS,
  resolveModuleSurface,
} from '../website/resources/themePresets';

const ATRIUM_LOGO_MARK_PATHS = `<g fill="currentColor"><rect x="0" y="0" width="199.9" height="199.9" rx="29.4" /><rect x="647.1" y="0" width="199.9" height="199.9" rx="29.4" /><rect x="0" y="647.1" width="199.9" height="199.9" rx="29.4" /><rect x="647.1" y="647.1" width="199.9" height="199.9" rx="29.4" /></g><rect x="238.4" y="238.4" width="370.1" height="370.1" rx="8.7" fill="none" stroke="currentColor" stroke-width="77" />`;

const ATRIUM_LOGO_WORD_PATHS = `<g fill="currentColor"><path d="M1035.6 847.0V308.0H1061.6V847.0H1125.6V77.0C1125.6 35.0 1090.6 0.0 1048.6 0.0C1006.6 0.0 971.6 35.0 971.6 77.0V847.0ZM1035.6 90.0C1035.6 83.0 1041.6 77.0 1048.6 77.0C1055.6 77.0 1061.6 83.0 1061.6 90.0V231.0H1035.6Z" /><path d="M1155.2 77.0H1200.2V847.0H1264.2V77.0H1309.2V0.0H1155.2Z" /><path d="M1338.8 847.0H1402.8V308.0H1415.8C1422.8 308.0 1428.8 314.0 1428.8 321.0V847.0H1492.8V307.0C1492.8 286.0 1475.8 269.0 1454.8 269.0C1475.8 269.0 1492.8 252.0 1492.8 232.0V77.0C1492.8 35.0 1457.8 0.0 1415.8 0.0H1338.8ZM1402.8 78.0H1415.8C1422.8 78.0 1428.8 83.0 1428.8 90.0V219.0C1428.8 226.0 1422.8 231.0 1415.8 231.0H1402.8Z" /><path d="M1617.4 0.0H1540.4V847.0H1617.4Z" /><path d="M1664.9 770.0C1664.9 813.0 1698.9 847.0 1741.9 847.0C1783.9 847.0 1818.9 813.0 1818.9 770.0V0.0H1754.9V757.0C1754.9 764.0 1748.9 770.0 1741.9 770.0C1734.9 770.0 1728.9 764.0 1728.9 757.0V0.0H1664.9Z" /><path d="M1930.5 847.0V77.0H1956.5V847.0H2009.5V77.0H2021.5C2028.5 77.0 2034.5 83.0 2034.5 90.0V847.0H2098.5V77.0C2098.5 35.0 2064.5 0.0 2021.5 0.0H1866.5V847.0Z" /></g>`;

function renderAtriumLogoSvg(height: number, title = 'by Atrium', cls = ''): string {
  const width = ((height * 2098.5) / 847).toFixed(2);
  return `<svg role="img" aria-label="${escapeHtml(title)}" viewBox="0 0 2098.5 847" width="${width}" height="${height}" class="${escapeHtml(cls)}" style="display:block;max-width:100%;height:auto">${ATRIUM_LOGO_MARK_PATHS}${ATRIUM_LOGO_WORD_PATHS}</svg>`;
}

function pickLoc(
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

function extractSsrLocations(site: BusinessSiteRecord): SiteLocationRecord[] {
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

function extractSsrTeam(site: BusinessSiteRecord): SiteTeamMemberRecord[] {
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

function buildDirectionsHref(loc?: Partial<SiteLocationRecord> | null): string {
  if (loc && typeof loc.lat === 'number' && typeof loc.lng === 'number' && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
    const q = encodeURIComponent(`${loc.lat},${loc.lng}`);
    const pid = loc.placeId ? `&query_place_id=${encodeURIComponent(loc.placeId)}` : '';
    return `https://www.google.com/maps/search/?api=1&query=${q}${pid}`;
  }
  const addressQuery = encodeURIComponent(loc?.address || loc?.addressFr || loc?.name || 'Algiers Algeria');
  return `https://www.google.com/maps/search/?api=1&query=${addressQuery}`;
}

interface FeatureCardEntry {
  id?: string;
  title: string;
  desc: string;
  tag?: string;
}

interface PlanEntry {
  id?: string;
  title: string;
  price: number;
  currency?: string;
  perks?: string[];
  highlighted?: boolean;
}

interface ScheduleSlotEntry {
  day: string;
  time: string;
  activity: string;
  coach?: string;
}

interface PriceRowEntry {
  id?: string;
  title: string;
  meta?: string;
  priceLabel?: string;
  priceNumber?: number;
  currency?: string;
}

interface StepEntry {
  code?: string;
  title: string;
  desc: string;
}

interface StatEntry {
  num: number;
  suffix?: string;
  label: string;
}

interface TestimonialEntry {
  quote: string;
  author: string;
}

interface FaqEntry {
  q: string;
  a: string;
}

const SELF_HOSTED_FONTS_CSS = `
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400 600;
  font-display: swap;
  src: url('/fonts/Inter-latin.woff2') format('woff2');
}
@font-face {
  font-family: 'Cairo';
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url('/fonts/Cairo-arabic.woff2') format('woff2');
}
@font-face {
  font-family: 'Barlow Condensed';
  src: url('/fonts/BarlowCondensed-Medium.woff2') format('woff2');
  font-weight: 400 500;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Barlow Condensed';
  src: url('/fonts/BarlowCondensed-Bold.woff2') format('woff2');
  font-weight: 600 700;
  font-style: normal;
  font-display: swap;
}`;

const SSR_LAYOUT_CSS = `
html,body{margin:0;padding:0;min-height:100%}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.atr-cnt{max-width:1440px;margin:0 auto;padding:56px clamp(20px,4.5vw,64px);width:100%}
.atr-cnt.compact{padding:36px clamp(20px,4.5vw,64px)}
.atr-sec{width:100%;border-top:1px solid var(--mod-line,#E4DCD5);background:var(--mod-bg);color:var(--mod-fg);transition:background-color .24s,color .24s}
.atr-hdr-row{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;max-width:1440px;margin:0 auto}
.atr-brand{display:flex;align-items:center;gap:12px;text-decoration:none;color:inherit;min-width:0}
.atr-brand-mark{width:36px;height:36px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;color:#fff;flex-shrink:0;overflow:hidden;border:1px solid rgba(0,0,0,.1)}
.atr-brand-name{font-weight:700;font-size:18px;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.atr-langs{display:inline-flex;align-items:center;border-radius:8px;border:1px solid rgba(128,120,112,.25);padding:2px;gap:2px}
.atr-lang-btn{padding:4px 8px;border-radius:6px;font-size:12px;font-weight:600;text-decoration:none;color:inherit}
.atr-lang-btn.act{background:var(--a);color:#fff}
.atr-cart-btn{position:relative;width:40px;height:40px;border-radius:999px;border:1px solid rgba(128,120,112,.3);display:inline-flex;align-items:center;justify-content:center;color:inherit}
.atr-cart-badge{position:absolute;top:-4px;inset-inline-end:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--a);color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center}
.atr-hero-grid{max-width:1440px;margin:0 auto;padding:44px clamp(20px,4.5vw,64px);min-height:580px;display:grid;grid-template-columns:1fr;gap:40px;align-items:center}
@media(min-width:1024px){.atr-hero-grid{grid-template-columns:1fr 1fr}}
.atr-hero-copy{display:flex;flex-direction:column;align-items:flex-start;gap:20px;text-align:start}
.atr-hero-sub{max-width:560px;font-size:16px;line-height:1.65;color:var(--mod-muted,#5A534C)}
.atr-hero-ctas{display:flex;flex-wrap:wrap;gap:12px;padding-top:4px}
.atr-trust-list{display:flex;flex-wrap:wrap;gap:10px 24px;padding-top:10px;font-size:13px;font-weight:500;color:var(--mod-muted,#5A534C)}
.atr-trust-list li{display:inline-flex;align-items:center;gap:8px}
.atr-trust-dot{width:8px;height:8px;border-radius:999px;background:var(--a);display:inline-block}
.atr-hero-stage{width:100%;max-width:560px;aspect-ratio:560/440;border-radius:14px;background:#0E0B0A;overflow:hidden;box-shadow:0 24px 60px -22px rgba(0,0,0,.45);justify-self:center}
@media(min-width:1024px){.atr-hero-stage{justify-self:end}}
.atr-hero-stage svg,.atr-hero-stage img{width:100%;height:100%;display:block;object-fit:cover}
.atr-sec-head{margin-bottom:32px;display:flex;flex-direction:column;gap:8px;text-align:start}
.atr-sec-sub{max-width:640px;font-size:15px;line-height:1.6;color:var(--mod-muted,#5A534C)}
.atr-g2{display:grid;grid-template-columns:1fr;gap:20px}
@media(min-width:768px){.atr-g2{grid-template-columns:repeat(2,minmax(0,1fr))}}
.atr-g3{display:grid;grid-template-columns:1fr;gap:20px}
@media(min-width:768px){.atr-g3{grid-template-columns:repeat(3,minmax(0,1fr))}}
.atr-g4{display:grid;grid-template-columns:1fr;gap:20px}
@media(min-width:640px){.atr-g4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:1024px){.atr-g4{grid-template-columns:repeat(4,minmax(0,1fr))}}
.atr-form-grid{display:grid;grid-template-columns:1fr;gap:28px;align-items:start}
@media(min-width:1024px){.atr-form-grid{grid-template-columns:8fr 4fr}}
.atr-visit-grid{display:grid;grid-template-columns:1fr;gap:24px;align-items:start}
@media(min-width:1024px){.atr-visit-grid{grid-template-columns:5fr 7fr}}
.atr-gal-grid{display:grid;grid-template-columns:1fr;gap:16px}
@media(min-width:768px){.atr-gal-grid{grid-template-columns:repeat(12,minmax(0,1fr))}}
.atr-gal-lead{min-height:280px}
.atr-gal-cell{min-height:170px}
@media(min-width:768px){.atr-gal-lead{grid-column:span 6;grid-row:span 2}.atr-gal-cell{grid-column:span 3}.atr-gal-tri{grid-column:span 4}}
.atr-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.atr-price-list{border-block:1px solid var(--mod-line,#E4DCD5)}
.atr-price-row{width:100%;padding:16px 8px;border-bottom:1px solid var(--mod-line,#E4DCD5);display:flex;flex-direction:column;gap:8px;justify-content:space-between;text-align:start}
.atr-price-row:last-child{border-bottom:0}
@media(min-width:640px){.atr-price-row{flex-direction:row;align-items:center}}
.atr-fcta-wrap{max-width:1440px;margin:0 auto;padding:64px clamp(20px,4.5vw,64px);display:flex;flex-direction:column;gap:24px;align-items:flex-start;justify-content:space-between}
@media(min-width:1024px){.atr-fcta-wrap{flex-direction:row;align-items:center}}
.atr-footer{width:100%;background:#14110F;color:#FBF8F5;border-top:1px solid #2E2723}
.atr-footer-grid{display:grid;grid-template-columns:1fr;gap:36px;padding-bottom:36px;border-bottom:1px solid #2E2723}
@media(min-width:768px){.atr-footer-grid{grid-template-columns:5fr 3fr 4fr}}
.atr-by-band{padding:28px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid #2E2723}
.atr-by-desk{display:none}
.atr-by-mob{display:block}
@media(min-width:640px){.atr-by-desk{display:block}.atr-by-mob{display:none}}
.atr-empty{border:1px dashed var(--mod-line,#E4DCD5);border-radius:12px;padding:28px 20px;text-align:center;font-size:14px;opacity:.75}
.atr-badge{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.atr-search{width:100%;max-width:280px;height:40px;padding:0 14px;border-radius:10px;border:1px solid var(--mod-line,#E4DCD5);background:var(--mod-card-bg,#fff);color:var(--mod-fg,#14110F);font:400 14px 'Inter',sans-serif}
`;

export function renderModularPublicSiteHtml(params: {
  site: BusinessSiteRecord;
  lang: WebsiteLanguage;
  originUrl?: string;
}): string {
  const { site, lang, originUrl = '' } = params;
  const s = getWebsiteStrings(lang);
  const isRtl = lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const category = site.context;
  const blueprint = getCategoryBlueprint(category);

  const published = site.versions.find((v) => v.id === site.publishedVersionId)?.snapshot;
  const content = published?.content || site.draftContent;
  const settings = published?.settings || site.settings;
  const bizName =
    published?.businessName ||
    content.heroTitleFr.split('—')[0]?.trim() ||
    site.slug;

  const globalBackground: SiteBackgroundTreatment =
    content.backgroundTreatment || blueprint.defaultBackground;
  const globalPreset =
    GLOBAL_BACKGROUND_PRESETS[globalBackground] ||
    GLOBAL_BACKGROUND_PRESETS.warm_paper;
  const accentHex = ensureAccessibleAccent(
    content.accentHex || blueprint.accentHex,
    globalPreset.surfaceBg
  );
  const accentFg = ensureAccessibleInk(accentHex);

  const orderedModules = resolveOrderedModules(category, content.modules, {
    showHoursSection: content.showHoursSection,
    showShowcaseSection: content.showShowcaseSection,
  }).filter((m) => m.enabled);

  const navAnchors = orderedModules.filter(
    (m) =>
      m.kind !== 'header' &&
      m.kind !== 'hero' &&
      m.kind !== 'final_cta' &&
      m.kind !== 'footer'
  );

  const visibleCatalog: SiteCatalogItem[] = [...(site.catalogItems || [])]
    .filter((i) => i.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const visibleShowcase = [...(site.showcaseItems || [])]
    .filter((i) => i.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const customSections = (content.customSectionsData || {}) as Record<string, unknown>;
  const locations = extractSsrLocations(site);
  const teamMembers = extractSsrTeam(site);
  const configuredSocials = extractConfiguredSocialLinks(settings.socialLinks);
  const availableLangs: WebsiteLanguage[] =
    settings.languages && settings.languages.length > 0
      ? settings.languages
      : ['fr', 'ar', 'en'];

  const canonicalUrl = `${originUrl.replace(/\/$/, '')}/s/${encodeURIComponent(site.slug)}`;
  const heroSubtitle = pickLoc(lang, {
    fr: content.heroSubtitleFr,
    ar: content.heroSubtitleAr,
    en: content.heroSubtitleEn || content.heroSubtitleFr,
  });

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': blueprint.schemaOrgType,
    name: bizName,
    description: heroSubtitle,
    url: canonicalUrl,
    telephone: settings.phone || settings.whatsapp || undefined,
    email: settings.email || undefined,
    address: locations[0]
      ? {
          '@type': 'PostalAddress',
          streetAddress: locations[0].address || locations[0].addressFr,
          addressCountry: 'DZ',
        }
      : undefined,
    sameAs: configuredSocials.length > 0 ? configuredSocials.map((x) => x.url) : undefined,
  }).replace(/</g, '\\u003c');

  const headingFont = isRtl
    ? "'Cairo', sans-serif"
    : "'Barlow Condensed', sans-serif";

  const targetFormId =
    orderedModules.find((m) => m.kind === 'form')?.id ||
    orderedModules.find((m) => m.kind === 'listings' || m.kind === 'plans')?.id ||
    'final_cta';

  const defaultCurrency = visibleCatalog[0]?.currency || 'DZD';
  const defaultWilayaCode = String(settings.wilayaCode || 16);
  const defaultDeliveryFeeDisplay = Math.round(
    (settings.wilayaDeliveryFees?.[defaultWilayaCode] ?? 0) / 100
  );

  const sectionWrapper = (
    mod: SiteModuleConfig,
    innerHtml: string,
    opts?: { hideHeader?: boolean }
  ): string => {
    const surface = resolveModuleSurface(globalBackground, mod.backgroundStyle, accentHex);
    const eyebrow = pickLoc(lang, {
      fr: mod.eyebrowFr,
      ar: mod.eyebrowAr,
      en: mod.eyebrowEn,
    });
    const heading = pickLoc(lang, {
      fr: mod.headingFr,
      ar: mod.headingAr,
      en: mod.headingEn,
    });
    const subtitle = pickLoc(lang, {
      fr: mod.subtitleFr,
      ar: mod.subtitleAr,
      en: mod.subtitleEn,
    });
    const isCompact = mod.density === 'compact';

    const styleAttr = `--mod-bg:${escapeHtml(surface.bg)};--mod-card-bg:${escapeHtml(surface.cardBg)};--mod-fg:${escapeHtml(surface.fg)};--mod-muted:${escapeHtml(surface.muted)};--mod-line:${escapeHtml(surface.line)};--a:${escapeHtml(surface.accent)};--a-fg:${escapeHtml(surface.accentFg)}`;

    return `<section id="${escapeHtml(mod.id)}" data-section-kind="${escapeHtml(mod.kind)}" data-density="${escapeHtml(mod.density || 'comfortable')}" data-bg-style="${escapeHtml(mod.backgroundStyle || 'inherit')}" class="atr-sec" style="${styleAttr}">
      <div class="atr-cnt${isCompact ? ' compact' : ''}">
        ${
          !opts?.hideHeader && (eyebrow || heading)
            ? `<header class="atr-sec-head">
                ${eyebrow ? `<span class="atr-cap">${escapeHtml(eyebrow)}</span>` : ''}
                ${heading ? `<h2 class="atr-sec-title">${escapeHtml(heading)}</h2>` : ''}
                ${subtitle ? `<p class="atr-sec-sub">${escapeHtml(subtitle)}</p>` : ''}
              </header>`
            : ''
        }
        ${innerHtml}
      </div>
    </section>`;
  };

  const renderModuleHtml = (mod: SiteModuleConfig): string => {
    switch (mod.kind) {
      case 'header': {
        const navLinks = navAnchors
          .slice(0, blueprint.navAnchorLimit)
          .map((m, idx) => {
            const lbl =
              pickLoc(lang, {
                fr: m.eyebrowFr || m.headingFr,
                ar: m.eyebrowAr || m.headingAr,
                en: m.eyebrowEn || m.headingEn,
              }) || m.id;
            return `<button type="button" data-nav-id="${escapeHtml(m.id)}" aria-current="${idx === 0 ? 'true' : 'false'}">${escapeHtml(lbl)}</button>`;
          })
          .join('');
        const ctaText =
          pickLoc(lang, {
            fr: content.ctaLabelFr,
            ar: content.ctaLabelAr,
            en: content.ctaLabelEn,
          }) || s.bookNow;
        const brandMark = content.logoUrl
          ? `<span class="atr-brand-mark"><img src="${escapeHtml(sanitizePublicHref(content.logoUrl))}" alt="${escapeHtml(bizName)}" style="width:100%;height:100%;object-fit:cover" referrerpolicy="no-referrer" /></span>`
          : `<span class="atr-brand-mark" style="background:${escapeHtml(accentHex)};font-family:'Barlow Condensed',sans-serif">${escapeHtml(bizName.slice(0, 2).toUpperCase())}</span>`;

        const langSwitchers = availableLangs
          .map(
            (l) =>
              `<a class="atr-lang-btn${l === lang ? ' act' : ''}" href="?lang=${escapeHtml(l)}">${escapeHtml(l.toUpperCase())}</a>`
          )
          .join('');

        return `<header class="sh2" id="header" data-section-kind="header">
          <div class="atr-hdr-row">
            <a href="#hero" data-scroll-target="#hero" class="atr-brand">
              ${brandMark}
              <span class="atr-brand-name" style="font-family:${headingFont}">${escapeHtml(bizName)}</span>
            </a>
            <nav class="k6" id="atr-nav-bar" aria-label="${escapeHtml(s.nav)}">
              <i class="atr-nvb-blob" aria-hidden="true"></i>
              ${navLinks}
            </nav>
            <div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
              <div class="atr-langs">${langSwitchers}</div>
              ${
                blueprint.supportsCartDrawer
                  ? `<button type="button" id="atr-open-cart" class="atr-cart-btn" aria-label="${escapeHtml(s.cartTitle)}">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                      <span id="atr-cart-count" class="atr-cart-badge" hidden>0</span>
                    </button>`
                  : ''
              }
              <button type="button" class="btn b1 sm mag" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(ctaText)}</button>
            </div>
          </div>
          <div id="pbar" class="atr-pbar" aria-hidden="true"></div>
        </header>`;
      }

      case 'hero': {
        const surface = resolveModuleSurface(globalBackground, mod.backgroundStyle, accentHex);
        const eyebrow = pickLoc(lang, {
          fr: mod.eyebrowFr || blueprint.heroEyebrowFr,
          ar: mod.eyebrowAr || blueprint.heroEyebrowAr,
          en: mod.eyebrowEn || blueprint.heroEyebrowEn,
        });
        const title = pickLoc(lang, {
          fr: mod.headingFr || content.heroTitleFr,
          ar: mod.headingAr || content.heroTitleAr,
          en: mod.headingEn || content.heroTitleEn || content.heroTitleFr,
        });
        const subtitle = pickLoc(lang, {
          fr: mod.subtitleFr || content.heroSubtitleFr,
          ar: mod.subtitleAr || content.heroSubtitleAr,
          en: mod.subtitleEn || content.heroSubtitleEn || content.heroSubtitleFr,
        });
        const primaryCta = pickLoc(lang, {
          fr: mod.ctaLabelFr || content.ctaLabelFr,
          ar: mod.ctaLabelAr || content.ctaLabelAr,
          en: mod.ctaLabelEn || content.ctaLabelEn || content.ctaLabelFr,
        });
        const secondaryLabel = pickLoc(lang, {
          fr: blueprint.secondaryCtaFr,
          ar: blueprint.secondaryCtaAr,
          en: blueprint.secondaryCtaEn,
        });
        const trustBadges =
          lang === 'ar'
            ? blueprint.trustBadgesAr
            : lang === 'en'
              ? blueprint.trustBadgesEn
              : blueprint.trustBadgesFr;

        const secondaryTargetId =
          orderedModules.find((m) => m.kind === 'plans' || m.kind === 'listings' || m.kind === 'schedule')?.id ||
          targetFormId;

        const visualMode = content.heroVisualMode || 'generated_svg';
        const customSvgRaw = content.heroIllustrationConfig?.customSvgMarkup;
        const sanitizedCustom =
          visualMode === 'custom_svg' && customSvgRaw ? sanitizeSvgMarkup(customSvgRaw) : null;

        let heroMediaHtml = '';
        if (visualMode === 'custom_photo' && content.coverUrl) {
          heroMediaHtml = `<picture style="display:block;width:100%;height:100%"><img src="${escapeHtml(sanitizePublicHref(content.coverUrl))}" alt="${escapeHtml(title)}" referrerpolicy="no-referrer" /></picture>`;
        } else if (sanitizedCustom && sanitizedCustom.ok) {
          heroMediaHtml = sanitizedCustom.svg;
        } else {
          heroMediaHtml = generateCategoryHeroSvg({
            category,
            accentHex: surface.accent,
            motif: content.heroIllustrationConfig?.motif,
            seed: content.heroIllustrationConfig?.seed,
            hueShift: content.heroIllustrationConfig?.hueShift,
          });
        }

        const whatsappNum = (settings.whatsapp || '').replace(/[^0-9]/g, '');
        const whatsappUrl =
          content.allowWhatsappDirect && whatsappNum ? `https://wa.me/${whatsappNum}` : '';

        return `<section id="hero" data-section-kind="hero" style="width:100%;background:${escapeHtml(surface.bg)};color:${escapeHtml(surface.fg)};--a:${escapeHtml(surface.accent)};--a-fg:${escapeHtml(surface.accentFg)};--mod-muted:${escapeHtml(surface.muted)}">
          <div class="atr-hero-grid">
            <div class="atr-hero-copy">
              <span class="atr-cap rv">${escapeHtml(eyebrow)}</span>
              <h1 class="atr-hero-title rv" data-stagger="1">${escapeHtml(title)}</h1>
              <p class="atr-hero-sub rv" data-stagger="2">${escapeHtml(subtitle)}</p>
              <div class="atr-hero-ctas rv" data-stagger="3">
                <button type="button" class="btn b1 mag" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(primaryCta)}</button>
                ${
                  whatsappUrl
                    ? `<a href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer" class="btn b1 gh" style="text-decoration:none">WhatsApp</a>`
                    : `<button type="button" class="btn b1 gh mag" data-scroll-target="#${escapeHtml(secondaryTargetId)}">${escapeHtml(secondaryLabel)}</button>`
                }
              </div>
              <ul class="atr-trust-list rv" data-stagger="4">
                ${trustBadges
                  .map(
                    (badge) =>
                      `<li><span class="atr-trust-dot" aria-hidden="true"></span><span>${escapeHtml(badge)}</span></li>`
                  )
                  .join('')}
              </ul>
            </div>
            <div id="px" class="pxl atr-hero-stage">${heroMediaHtml}</div>
          </div>
        </section>`;
      }

      case 'feature_cards': {
        const customKey =
          mod.id === 'feature_cards_2' ||
          mod.variant === 'secondary' ||
          mod.variant === 'patient_info_3' ||
          mod.variant === 'zones_3'
            ? 'featureCardsSecondary'
            : 'featureCards';
        const rawList = customSections[customKey];
        const fromCustom: FeatureCardEntry[] = Array.isArray(rawList)
          ? (rawList as FeatureCardEntry[])
          : [];
        const items: FeatureCardEntry[] =
          fromCustom.length > 0
            ? fromCustom
            : visibleCatalog.slice(0, 6).map((i) => ({
                id: i.id,
                title: lang === 'ar' ? i.titleAr || i.titleFr : i.titleFr,
                desc: (lang === 'ar' ? i.descAr || i.descFr : i.descFr) || '',
                tag: lang === 'ar' ? i.badgeAr || i.badgeFr : i.badgeFr,
              }));

        if (items.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }

        const gridCls =
          items.length === 2 ? 'atr-g2' : items.length === 3 ? 'atr-g3' : 'atr-g4';
        const selectTarget =
          orderedModules.find((m) => m.kind === 'listings' || m.kind === 'form')?.id || 'final_cta';

        const cardsHtml = items
          .map((card, idx) => {
            const svg = generateCardMotifSvg(idx % 6, accentHex);
            return `<article class="k4 rv" data-stagger="${idx % 6}" data-select-notes="${escapeHtml(card.title)}" data-scroll-target="#${escapeHtml(selectTarget)}" style="cursor:pointer;display:flex;flex-direction:column;gap:12px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <div class="art" style="width:48px;height:48px;border-radius:10px;overflow:hidden;background:#0E0B0A;flex-shrink:0">${svg}</div>
                ${
                  card.tag
                    ? `<span class="atr-badge" style="background:${escapeHtml(accentHex)}20;color:${escapeHtml(accentHex)}">${escapeHtml(card.tag)}</span>`
                    : ''
                }
              </div>
              <h3 style="font:700 20px/1.15 ${headingFont};text-transform:uppercase">${escapeHtml(card.title)}</h3>
              ${card.desc ? `<p style="font-size:14px;line-height:1.55;color:var(--mod-muted,#5A534C)">${escapeHtml(card.desc)}</p>` : ''}
            </article>`;
          })
          .join('');

        return sectionWrapper(mod, `<div class="${gridCls}">${cardsHtml}</div>`);
      }

      case 'plans': {
        const customPlans = Array.isArray(customSections.plans)
          ? (customSections.plans as PlanEntry[])
          : [];
        const plans: PlanEntry[] =
          customPlans.length > 0
            ? customPlans
            : visibleCatalog
                .filter(
                  (item) =>
                    item.itemKind === 'plan' ||
                    item.itemKind === 'pack' ||
                    item.itemKind === 'course' ||
                    category === 'membership_session' ||
                    category === 'freelance_solo'
                )
                .slice(0, 4)
                .map((item, idx) => ({
                  id: item.id,
                  title: lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr,
                  price: item.priceOnRequest ? 0 : Math.round(item.priceCentimes / 100),
                  currency: item.currency || defaultCurrency,
                  perks:
                    (lang === 'ar' ? item.descAr || item.descFr : item.descFr)
                      ?.split(/·|\n|,/)
                      .map((x) => x.trim())
                      .filter(Boolean) || [],
                  highlighted: idx === 1,
                }));

        if (plans.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }

        const gridCls = plans.length === 2 ? 'atr-g2' : 'atr-g3';
        const cardsHtml = plans
          .map((plan, idx) => {
            const isFeat = Boolean(plan.highlighted ?? idx === 1);
            const displayPrice =
              !content.showPrices || plan.price <= 0
                ? ''
                : formatMoney(plan.price, plan.currency || defaultCurrency, lang);
            return `<article class="k4 rv" data-stagger="${idx % 6}" style="display:flex;flex-direction:column;justify-content:space-between;gap:20px;border-color:${isFeat ? escapeHtml(accentHex) : 'var(--mod-line,#E4DCD5)'};border-width:${isFeat ? '2px' : '1.5px'}">
              <div style="display:flex;flex-direction:column;gap:12px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                  <h3 style="font:700 24px/1.1 ${headingFont};text-transform:uppercase">${escapeHtml(plan.title)}</h3>
                  ${isFeat ? `<span class="atr-badge" style="background:${escapeHtml(accentHex)};color:#fff">★</span>` : ''}
                </div>
                ${
                  displayPrice
                    ? `<div style="font:700 36px/1 ${headingFont};color:${escapeHtml(accentHex)};font-variant-numeric:tabular-nums">${escapeHtml(displayPrice)}</div>`
                    : ''
                }
                ${
                  plan.perks && plan.perks.length > 0
                    ? `<ul style="display:flex;flex-direction:column;gap:8px;padding-top:10px;border-top:1px solid var(--mod-line,#E4DCD5);font-size:14px;color:var(--mod-muted,#5A534C)">${plan.perks
                        .map((pk) => `<li>✓ ${escapeHtml(pk)}</li>`)
                        .join('')}</ul>`
                    : ''
                }
              </div>
              <button type="button" class="btn b1 mag${isFeat ? '' : ' gh'}" style="width:100%" data-select-title="${escapeHtml(plan.title)}" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(s.choose)}</button>
            </article>`;
          })
          .join('');

        return sectionWrapper(mod, `<div class="${gridCls}">${cardsHtml}</div>`);
      }

      case 'schedule': {
        const rawSlots = Array.isArray(customSections.scheduleSlots)
          ? (customSections.scheduleSlots as ScheduleSlotEntry[])
          : [];
        if (rawSlots.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const days = Array.from(new Set(rawSlots.map((slot) => slot.day)));
        const tabsHtml = `<div class="k10" data-tab-group="schedule">
          <button type="button" data-tab-val="ALL" aria-selected="true">${escapeHtml(s.filterAll)} (${rawSlots.length})</button>
          ${days
            .map(
              (d) =>
                `<button type="button" data-tab-val="${escapeHtml(d)}" aria-selected="false">${escapeHtml(d)}</button>`
            )
            .join('')}
          <i class="atr-tab-line" aria-hidden="true"></i>
        </div>`;

        const slotsHtml = rawSlots
          .map(
            (slot, idx) => `<button type="button" class="k4 rv" data-stagger="${idx % 6}" data-schedule-day="${escapeHtml(slot.day)}" data-select-notes="${escapeHtml(`${slot.day} · ${slot.time} — ${slot.activity}`)}" data-scroll-target="#${escapeHtml(targetFormId)}" style="display:flex;flex-direction:column;gap:8px;text-align:start">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700">
                <span style="color:${escapeHtml(accentHex)}">${escapeHtml(slot.day)}</span>
                <span style="font-variant-numeric:tabular-nums;opacity:.75">${escapeHtml(slot.time)}</span>
              </div>
              <div style="font:700 18px/1.2 ${headingFont}">${escapeHtml(slot.activity)}</div>
              ${slot.coach ? `<div style="font-size:12px;color:var(--mod-muted,#5A534C)">${escapeHtml(slot.coach)}</div>` : ''}
            </button>`
          )
          .join('');

        return sectionWrapper(mod, `${tabsHtml}<div class="atr-g4" id="atr-schedule-grid" style="margin-top:20px">${slotsHtml}</div>`);
      }

      case 'price_list': {
        const customRows = Array.isArray(customSections.priceRows)
          ? (customSections.priceRows as PriceRowEntry[])
          : [];
        const rows: PriceRowEntry[] =
          customRows.length > 0
            ? customRows
            : visibleCatalog.map((item) => ({
                id: item.id,
                title: lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr,
                meta: lang === 'ar' ? item.descAr || item.descFr : item.descFr,
                priceNumber: item.priceOnRequest ? 0 : Math.round(item.priceCentimes / 100),
                currency: item.currency || defaultCurrency,
                priceLabel: item.priceOnRequest
                  ? s.requestQuote
                  : formatMoney(Math.round(item.priceCentimes / 100), item.currency || defaultCurrency, lang),
              }));

        if (rows.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }

        const isVolumeB2B = mod.variant === 'volume_tiers' || category === 'trading_commercial';
        const hidePrices =
          !content.showPrices ||
          (category === 'trading_commercial' && site.tradeVariant === 'price_on_request');

        const rowsHtml = rows
          .map((row, idx) => {
            const baseNum = row.priceNumber || 0;
            const cur = row.currency || defaultCurrency;
            const t1 = hidePrices ? s.requestQuote : row.priceLabel || formatMoney(baseNum, cur, lang);
            const t2 = hidePrices || baseNum <= 0 ? s.requestQuote : formatMoney(Math.round(baseNum * 0.9), cur, lang);
            const t3 = hidePrices || baseNum <= 0 ? s.requestQuote : formatMoney(Math.round(baseNum * 0.8), cur, lang);
            return `<button type="button" class="atr-price-row rv" data-stagger="${idx % 6}" data-select-title="${escapeHtml(row.title)}" data-scroll-target="#${escapeHtml(targetFormId)}">
              <div>
                <div style="font:700 18px/1.2 ${headingFont};text-transform:uppercase">${escapeHtml(row.title)}</div>
                ${row.meta ? `<div style="font-size:12.5px;color:var(--mod-muted,#5A534C);margin-top:2px">${escapeHtml(row.meta)}</div>` : ''}
              </div>
              ${
                isVolumeB2B
                  ? `<div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13.5px;font-weight:600;font-variant-numeric:tabular-nums"><span>1–9: ${escapeHtml(t1)}</span><span style="color:${escapeHtml(accentHex)}">10–49: ${escapeHtml(t2)}</span><span style="color:${escapeHtml(accentHex)}">50+: ${escapeHtml(t3)}</span></div>`
                  : `<div style="font-size:18px;font-weight:700;font-variant-numeric:tabular-nums;color:${escapeHtml(accentHex)}">${escapeHtml(t1)}</div>`
              }
            </button>`;
          })
          .join('');

        return sectionWrapper(mod, `<div class="atr-price-list">${rowsHtml}</div>`);
      }

      case 'listings': {
        const total = visibleCatalog.length;
        if (total === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const badges = Array.from(
          new Set(
            visibleCatalog
              .map((i) => (lang === 'ar' ? i.badgeAr || i.badgeFr : i.badgeFr) || '')
              .map((b) => b.trim())
              .filter(Boolean)
          )
        );
        const canAddCart =
          blueprint.supportsCartDrawer &&
          content.showPrices &&
          site.tradeVariant !== 'price_on_request';

        const filterToolbar =
          total >= 4 || badges.length > 1
            ? `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;margin-bottom:22px">
                ${
                  badges.length > 1
                    ? `<div class="k10" data-tab-group="listings">
                        <button type="button" data-cat-filter="ALL" aria-selected="true">${escapeHtml(s.filterAll)} (${total})</button>
                        ${badges
                          .map(
                            (b) =>
                              `<button type="button" data-cat-filter="${escapeHtml(b)}" aria-selected="false">${escapeHtml(b)}</button>`
                          )
                          .join('')}
                        <i class="atr-tab-line" aria-hidden="true"></i>
                      </div>`
                    : ''
                }
                ${
                  total >= 9
                    ? `<input type="search" id="atr-listings-search" class="atr-search" placeholder="${escapeHtml(s.searchPlaceholder)}" />`
                    : ''
                }
              </div>`
            : '';

        const gridCls =
          total === 2
            ? 'atr-g2'
            : category === 'pos_inventory' && site.tradeVariant === 'restaurant_menu'
              ? 'atr-g2'
              : 'atr-g3';

        const cardsHtml = visibleCatalog
          .map((item, idx) => {
            const title = lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr;
            const desc = (lang === 'ar' ? item.descAr || item.descFr : item.descFr) || '';
            const badge = (lang === 'ar' ? item.badgeAr || item.badgeFr : item.badgeFr) || '';
            const hidePrice =
              !content.showPrices ||
              item.priceOnRequest ||
              (category === 'trading_commercial' && site.tradeVariant === 'price_on_request');
            const unitPriceNum = Math.round(item.priceCentimes / 100);
            const priceLabel = hidePrice
              ? s.requestQuote
              : formatMoney(unitPriceNum, item.currency || defaultCurrency, lang);
            const mediaHtml = item.photoUrl
              ? `<picture style="display:block;width:100%;height:100%"><img src="${escapeHtml(sanitizePublicHref(item.photoUrl))}" alt="${escapeHtml(title)}" style="width:100%;height:100%;object-fit:cover" referrerpolicy="no-referrer" /></picture>`
              : `<div class="art" style="width:100%;height:100%">${generateCardMotifSvg(idx % 6, accentHex)}</div>`;
            const searchHay = `${item.titleFr} ${item.titleAr || ''} ${desc} ${badge}`.toLowerCase();

            return `<article class="k4 rv" data-stagger="${idx % 6}" data-listing-card="true" data-cat="${escapeHtml(badge.trim())}" data-hay="${escapeHtml(searchHay)}" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px">
              <div style="display:flex;flex-direction:column;gap:12px">
                <div style="position:relative;height:160px;border-radius:10px;overflow:hidden;background:#0E0B0A">
                  ${mediaHtml}
                  ${
                    badge
                      ? `<span class="atr-badge" style="position:absolute;top:10px;inset-inline-start:10px;background:${escapeHtml(accentHex)};color:#fff">${escapeHtml(badge)}</span>`
                      : ''
                  }
                </div>
                <div>
                  <h3 style="font:700 20px/1.15 ${headingFont};text-transform:uppercase">${escapeHtml(title)}</h3>
                  ${desc ? `<p style="font-size:13.5px;line-height:1.5;color:var(--mod-muted,#5A534C);margin-top:4px">${escapeHtml(desc)}</p>` : ''}
                </div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:10px;border-top:1px solid var(--mod-line,#E4DCD5)">
                <span style="font-weight:700;font-variant-numeric:tabular-nums;color:${escapeHtml(accentHex)}">${escapeHtml(priceLabel)}</span>
                ${
                  canAddCart && !item.priceOnRequest && item.available
                    ? `<button type="button" class="btn b1 sm" data-add-cart-id="${escapeHtml(item.id)}" data-add-cart-name="${escapeHtml(title)}" data-add-cart-price="${unitPriceNum}">+ ${escapeHtml(s.addToCart)}</button>`
                    : `<button type="button" class="btn b1 sm gh" ${item.available ? '' : 'disabled'} data-select-id="${escapeHtml(item.id)}" data-select-title="${escapeHtml(title)}" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(s.choose)}</button>`
                }
              </div>
            </article>`;
          })
          .join('');

        return sectionWrapper(
          mod,
          `${filterToolbar}<div class="${gridCls}" id="atr-listings-grid" data-listings-mode="${total >= 25 ? 'paginated' : total >= 9 ? 'expandable' : 'standard'}">${cardsHtml}</div>${
            total >= 9 && total <= 24
              ? `<div id="atr-listings-more-wrap" style="text-align:center;margin-top:20px"><button type="button" id="atr-listings-showmore" class="btn b1 sm gh">${escapeHtml(s.showMore)}</button></div>`
              : ''
          }${
            total >= 25
              ? `<div id="atr-listings-pager" style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:12px;border-top:1px solid var(--mod-line,#E4DCD5);font-size:13.5px"><span id="atr-pager-info"></span><div style="display:flex;gap:8px"><button type="button" id="atr-page-prev" class="btn sm gh">${escapeHtml(s.previous)}</button><button type="button" id="atr-page-next" class="btn sm gh">${escapeHtml(s.next)}</button></div></div>`
              : ''
          }`
        );
      }

      case 'steps': {
        const steps = Array.isArray(customSections.steps) ? (customSections.steps as StepEntry[]) : [];
        if (steps.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const html = steps
          .map(
            (st, idx) => `<article class="k4 rv" data-stagger="${idx % 6}" style="display:flex;flex-direction:column;gap:12px">
              <div style="width:40px;height:40px;border-radius:999px;background:${escapeHtml(accentHex)};color:#fff;display:flex;align-items:center;justify-content:center;font:700 16px 'Barlow Condensed',sans-serif">${escapeHtml(st.code || String(idx + 1).padStart(2, '0'))}</div>
              <h3 style="font:700 20px/1.15 ${headingFont};text-transform:uppercase">${escapeHtml(st.title)}</h3>
              <p style="font-size:14px;line-height:1.55;color:var(--mod-muted,#5A534C)">${escapeHtml(st.desc)}</p>
            </article>`
          )
          .join('');
        return sectionWrapper(mod, `<div class="atr-g4">${html}</div>`);
      }

      case 'milestones': {
        const items = Array.isArray(customSections.milestones)
          ? (customSections.milestones as StepEntry[])
          : [];
        if (items.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const html = items
          .map(
            (m, idx) => `<div class="k4 rv" data-stagger="${idx % 6}" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">
              <div style="min-width:56px;height:40px;padding:0 10px;border-radius:8px;background:${escapeHtml(accentHex)};color:#fff;display:flex;align-items:center;justify-content:center;font:700 14px 'Barlow Condensed',sans-serif;letter-spacing:.08em">${escapeHtml(m.code || String(idx + 1).padStart(2, '0'))}</div>
              <div style="flex:1;min-width:220px">
                <h3 style="font:700 20px/1.15 ${headingFont};text-transform:uppercase">${escapeHtml(m.title)}</h3>
                <p style="font-size:14px;line-height:1.55;color:var(--mod-muted,#5A534C);margin-top:4px">${escapeHtml(m.desc)}</p>
              </div>
            </div>`
          )
          .join('');
        return sectionWrapper(mod, `<div style="display:flex;flex-direction:column;gap:14px">${html}</div>`);
      }

      case 'stats': {
        const stats = Array.isArray(customSections.stats) ? (customSections.stats as StatEntry[]) : [];
        if (stats.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`, { hideHeader: true });
        }
        const statAccent = ensureAccessibleAccent(accentHex, '#0A0807');
        const html = stats
          .slice(0, 4)
          .map(
            (st) => `<div>
              <b data-countup="${st.num}" data-suffix="${escapeHtml(st.suffix || '')}">${escapeHtml(String(st.num))}${escapeHtml(st.suffix || '')}</b>
              <small>${escapeHtml(st.label)}</small>
            </div>`
          )
          .join('');
        return sectionWrapper(mod, `<div class="sts2 atr-g4" style="--a:${escapeHtml(statAccent)}">${html}</div>`, {
          hideHeader: true,
        });
      }

      case 'testimonials': {
        const items = Array.isArray(customSections.testimonials)
          ? (customSections.testimonials as TestimonialEntry[])
          : [];
        if (items.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const stars = Array.from({ length: 5 })
          .map(
            () =>
              `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
          )
          .join('');
        const html = items
          .slice(0, 6)
          .map(
            (item, idx) => `<blockquote class="k4 rv" data-stagger="${idx % 6}" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:14px">
              <div>
                <div style="display:flex;gap:2px;color:${PDF_EXACT_SURFACE_TOKENS.ratingGold};margin-bottom:10px" aria-label="5 stars">${stars}</div>
                <p style="font-size:15px;line-height:1.6;font-weight:500">${escapeHtml(item.quote)}</p>
              </div>
              <footer style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;padding-top:10px;border-top:1px solid var(--mod-line,#E4DCD5);color:${escapeHtml(accentHex)}">${escapeHtml(item.author)}</footer>
            </blockquote>`
          )
          .join('');
        return sectionWrapper(mod, `<div class="atr-g3">${html}</div>`);
      }

      case 'team': {
        if (teamMembers.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const html = teamMembers
          .map((member, idx) => {
            const role = pickLoc(lang, {
              fr: member.roleFr,
              ar: member.roleAr,
              en: member.roleEn || member.roleFr,
            });
            const initials = member.name
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0] || '')
              .join('')
              .toUpperCase();
            return `<article class="k4 rv" data-stagger="${idx % 6}" data-select-staff="${escapeHtml(member.name)}" data-scroll-target="#${escapeHtml(targetFormId)}" style="cursor:pointer;display:flex;flex-direction:column;gap:12px">
              ${
                member.avatarUrl
                  ? `<img src="${escapeHtml(sanitizePublicHref(member.avatarUrl))}" alt="${escapeHtml(member.name)}" style="width:64px;height:64px;border-radius:999px;object-fit:cover;border:2px solid ${escapeHtml(accentHex)}" referrerpolicy="no-referrer" />`
                  : `<div style="width:64px;height:64px;border-radius:999px;background:${escapeHtml(accentHex)};color:#fff;display:flex;align-items:center;justify-content:center;font:700 20px 'Barlow Condensed',sans-serif">${escapeHtml(initials)}</div>`
              }
              <div>
                <h3 style="font:700 20px/1.15 ${headingFont};text-transform:uppercase">${escapeHtml(member.name)}</h3>
                ${role ? `<p style="font-size:14px;color:var(--mod-muted,#5A534C);margin-top:2px">${escapeHtml(role)}</p>` : ''}
              </div>
            </article>`;
          })
          .join('');
        return sectionWrapper(mod, `<div class="atr-g4">${html}</div>`);
      }

      case 'form': {
        const isBookingVariant =
          mod.variant === 'booking' ||
          mod.variant === 'booking_steps' ||
          mod.variant === 'booking_medical' ||
          mod.variant === 'booking_garage' ||
          category === 'appointment_service' ||
          category === 'medical_clinic' ||
          category === 'auto_garage';
        const isOrderVariant =
          blueprint.supportsCartDrawer || category === 'agriculture_farming';
        const isRegulatedLight =
          category === 'medical_clinic' || category === 'legal_accounting';

        const wilayaOptions = ALGERIAN_WILAYAS.map(
          (w) =>
            `<option value="${w.code}"${String(w.code) === defaultWilayaCode ? ' selected' : ''}>${String(w.code).padStart(2, '0')} — ${escapeHtml(lang === 'ar' ? w.nameAr : w.nameFr)}</option>`
        ).join('');

        const serviceOptions = visibleCatalog
          .map(
            (i) =>
              `<option value="${escapeHtml(i.id)}">${escapeHtml(lang === 'ar' ? i.titleAr || i.titleFr : i.titleFr)}</option>`
          )
          .join('');

        const staffOptions = teamMembers
          .map((m) => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)}</option>`)
          .join('');

        return sectionWrapper(
          mod,
          `<div class="atr-form-grid">
            <form id="atr-public-form" class="k4" data-order-variant="${isOrderVariant ? '1' : '0'}" style="display:flex;flex-direction:column;gap:18px" novalidate>
              <input type="text" name="website_hp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;opacity:0" />
              ${
                isBookingVariant && visibleCatalog.length > 0
                  ? `<div class="atr-g2">
                      <label class="fl">
                        <select name="selectedCatalogItemId" id="atr-form-item" data-filled="true">
                          <option value="">${escapeHtml(s.selectService)}</option>
                          ${serviceOptions}
                        </select>
                        <span class="atr-fl-label">${escapeHtml(s.selectService)}</span>
                      </label>
                      ${
                        teamMembers.length > 0
                          ? `<label class="fl">
                              <select name="preferredStaffName" id="atr-form-staff" data-filled="true">
                                <option value="">${escapeHtml(s.anyStaff)}</option>
                                ${staffOptions}
                              </select>
                              <span class="atr-fl-label">${escapeHtml(s.stepStaff)}</span>
                            </label>`
                          : ''
                      }
                    </div>`
                  : ''
              }
              ${
                isBookingVariant
                  ? `<div class="atr-g2">
                      <label class="fl">
                        <input type="date" name="preferredDate" id="atr-form-date" placeholder=" " />
                        <span class="atr-fl-label">${escapeHtml(s.stepDate)}</span>
                      </label>
                      <label class="fl">
                        <input type="time" name="preferredTime" id="atr-form-time" placeholder=" " />
                        <span class="atr-fl-label">${escapeHtml(s.stepTime)}</span>
                      </label>
                    </div>`
                  : ''
              }
              <div class="atr-g2">
                <label class="fl">
                  <input type="text" name="customerName" id="atr-form-name" placeholder=" " required autocomplete="name" />
                  <span class="atr-fl-label">${escapeHtml(s.fullNameLabel)} *</span>
                </label>
                <label class="fl">
                  <input type="tel" name="customerPhone" id="atr-form-phone" placeholder=" " required autocomplete="tel" />
                  <span class="atr-fl-label">${escapeHtml(s.phoneInputLabel)} *</span>
                </label>
              </div>
              <div class="atr-g2">
                <label class="fl">
                  <input type="email" name="customerEmail" id="atr-form-email" placeholder=" " autocomplete="email" />
                  <span class="atr-fl-label">${escapeHtml(s.emailInputLabel)}</span>
                </label>
                ${
                  isOrderVariant
                    ? `<label class="fl">
                        <select name="wilayaCode" id="atr-form-wilaya" data-filled="true">${wilayaOptions}</select>
                        <span class="atr-fl-label">${escapeHtml(s.wilayaLabel)}</span>
                      </label>`
                    : `<label class="fl">
                        <input type="text" name="commune" id="atr-form-commune" placeholder=" " />
                        <span class="atr-fl-label">${escapeHtml(s.communeLabel)}</span>
                      </label>`
                }
              </div>
              ${
                isOrderVariant
                  ? `<div class="atr-g2">
                      <label class="fl">
                        <input type="text" name="commune" id="atr-form-commune" placeholder=" " />
                        <span class="atr-fl-label">${escapeHtml(s.communeLabel)}</span>
                      </label>
                      <div style="display:flex;gap:8px;align-items:stretch">
                        <label class="fl" style="flex:1">
                          <input type="text" name="voucherCode" id="atr-voucher-input" placeholder=" " />
                          <span class="atr-fl-label">${escapeHtml(s.voucherCodeLabel)}</span>
                        </label>
                        <button type="button" id="atr-voucher-btn" class="btn sm gh" style="height:50px">${escapeHtml(s.verifyVoucher)}</button>
                      </div>
                    </div>
                    <p id="atr-voucher-msg" style="font-size:12px;font-weight:600;margin:0" hidden></p>`
                  : ''
              }
              ${
                !isRegulatedLight
                  ? `<label class="fl">
                      <textarea name="notes" id="atr-form-notes" placeholder=" "></textarea>
                      <span class="atr-fl-label">${escapeHtml(s.notesLabel)}</span>
                    </label>`
                  : ''
              }
              <p id="atr-form-error" style="font-size:12.5px;font-weight:600;color:#C23B3B" hidden></p>
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px">
                <p style="font-size:12px;opacity:.75;max-width:420px;line-height:1.5">${escapeHtml(getNeutralPrivacyNotice(lang))}</p>
                <button type="submit" id="atr-form-submit" class="btn b1 ldb">
                  <span class="spn" aria-hidden="true"></span>
                  <svg class="cks" viewBox="0 0 24 24" aria-hidden="true"><polyline points="4 12 10 18 20 6"/></svg>
                  <span class="t">${escapeHtml(pickLoc(lang, { fr: mod.ctaLabelFr, ar: mod.ctaLabelAr, en: mod.ctaLabelEn }) || s.send)}</span>
                </button>
              </div>
            </form>
            <aside class="k4" style="display:flex;flex-direction:column;gap:14px">
              <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:${escapeHtml(accentHex)}">${escapeHtml(isOrderVariant ? s.cartTitle : s.contact)}</div>
              <div id="atr-preselect-banner" style="padding:10px;border-radius:8px;background:rgba(128,120,112,.1);font-size:13px;font-weight:600" hidden></div>
              ${
                isOrderVariant
                  ? `<div style="display:flex;flex-direction:column;gap:8px;font-size:14px">
                      <div style="display:flex;justify-content:space-between"><span style="opacity:.75">${escapeHtml(s.subtotal)}</span><strong id="atr-summary-sub">0</strong></div>
                      <div style="display:flex;justify-content:space-between"><span style="opacity:.75">${escapeHtml(s.deliveryFee)}</span><strong id="atr-summary-del">${defaultDeliveryFeeDisplay > 0 ? escapeHtml(formatMoney(defaultDeliveryFeeDisplay, defaultCurrency, lang)) : escapeHtml(s.freeDelivery)}</strong></div>
                      <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid var(--mod-line,#E4DCD5);font-size:16px"><strong>${escapeHtml(s.total)}</strong><strong id="atr-summary-tot" style="color:${escapeHtml(accentHex)}">0</strong></div>
                      <p style="font-size:12px;opacity:.7">${escapeHtml(s.codNote)}</p>
                    </div>`
                  : `<div style="display:flex;flex-direction:column;gap:8px;font-size:14px;opacity:.88">
                      ${settings.phone ? `<div>${escapeHtml(settings.phone)}</div>` : ''}
                      ${settings.email ? `<div>${escapeHtml(settings.email)}</div>` : ''}
                      ${locations[0]?.address ? `<div>${escapeHtml(locations[0].address)}</div>` : ''}
                    </div>`
              }
            </aside>
          </div>`
        );
      }

      case 'tracker': {
        const stagesHtml = s.trackStatuses
          .map(
            (st, idx) => `<div data-track-stage="${idx}" style="padding:14px;border-radius:10px;border:1.5px solid var(--mod-line,#E4DCD5);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--mod-muted,#5A534C)">${escapeHtml(st)}</div>`
          )
          .join('');
        return sectionWrapper(
          mod,
          `<div class="k4" style="display:flex;flex-direction:column;gap:20px">
            <form id="atr-tracker-form" style="display:flex;flex-wrap:wrap;gap:12px;align-items:center">
              <label class="fl" style="flex:1;min-width:220px">
                <input type="text" id="atr-tracker-input" placeholder=" " required />
                <span class="atr-fl-label">${escapeHtml(s.trackingInputLabel)}</span>
              </label>
              <button type="submit" class="btn b1 ldb"><span class="spn" aria-hidden="true"></span><span class="t">${escapeHtml(s.trackButton)}</span></button>
            </form>
            <div class="atr-g4" id="atr-tracker-stages">${stagesHtml}</div>
            <div id="atr-tracker-output" style="font-size:14px" hidden></div>
          </div>`
        );
      }

      case 'faq': {
        const faqs = Array.isArray(customSections.faqs) ? (customSections.faqs as FaqEntry[]) : [];
        if (faqs.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const rowsHtml = faqs
          .map(
            (item, idx) => `<div class="k11">
              <button type="button" aria-expanded="${idx === 0 ? 'true' : 'false'}" data-faq-toggle>
                <span>${escapeHtml(item.q)}</span>
                <em aria-hidden="true">+</em>
              </button>
              <div class="acb"><div><p>${escapeHtml(item.a)}</p></div></div>
            </div>`
          )
          .join('');
        return sectionWrapper(
          mod,
          `<div style="max-width:860px;display:flex;flex-direction:column;gap:16px">
            ${faqs.length > 6 ? `<input type="search" id="atr-faq-search" class="atr-search" placeholder="${escapeHtml(s.searchPlaceholder)}" />` : ''}
            <div id="atr-faq-list">${rowsHtml}</div>
          </div>`
        );
      }

      case 'gallery': {
        const customLabels = Array.isArray(customSections.galleryLabels)
          ? (customSections.galleryLabels as string[])
          : [];
        const entries =
          visibleShowcase.length > 0
            ? visibleShowcase.map((item, idx) => ({
                caption: lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr,
                imageUrl: item.photoUrl ? sanitizePublicHref(item.photoUrl) : '',
                svg: !item.photoUrl ? generateCardMotifSvg(idx % 6, accentHex) : '',
              }))
            : customLabels.map((lbl, idx) => ({
                caption: lbl,
                imageUrl: '',
                svg: generateCardMotifSvg(idx % 6, accentHex),
              }));

        if (entries.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }

        const tilesHtml = entries
          .map((e, idx) => {
            const cls =
              entries.length >= 5 && idx === 0
                ? 'atr-gal-lead'
                : entries.length >= 5
                  ? 'atr-gal-cell'
                  : 'atr-gal-tri';
            return `<div class="${cls}">
              <figure class="k5 rv" data-stagger="${idx % 6}" data-lightbox-idx="${idx}" data-caption="${escapeHtml(e.caption)}" data-photo="${escapeHtml(e.imageUrl)}" data-motif="${idx % 6}" style="width:100%;height:100%;cursor:pointer">
                ${
                  e.imageUrl
                    ? `<img src="${escapeHtml(e.imageUrl)}" alt="${escapeHtml(e.caption)}" style="width:100%;height:100%;object-fit:cover" referrerpolicy="no-referrer" />`
                    : `<div class="art" style="width:100%;height:100%">${e.svg}</div>`
                }
                <figcaption>${escapeHtml(e.caption)}</figcaption>
              </figure>
            </div>`;
          })
          .join('');
        return sectionWrapper(mod, `<div class="atr-gal-grid">${tilesHtml}</div>`);
      }

      case 'visit': {
        const activeLoc = locations[0];
        const customHours = Array.isArray(customSections.hoursLines)
          ? (customSections.hoursLines as Array<{ day: string; value: string }>)
          : [];
        const weekOrder = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
        const hoursRows =
          customHours.length > 0
            ? customHours
            : weekOrder
                .filter((d) => settings.hours?.[d])
                .map((d) => {
                  const sl = settings.hours[d];
                  return {
                    day: d.slice(0, 3).toUpperCase(),
                    value: sl.closed ? s.closedDay : `${sl.open}–${sl.close}`,
                  };
                });

        const dirHref = buildDirectionsHref(activeLoc);
        const mapsEmbedKey = (
          process.env.VITE_GOOGLE_MAPS_API_KEY ||
          process.env.GOOGLE_MAPS_API_KEY ||
          ''
        ).trim();
        const coordQuery =
          activeLoc && Number.isFinite(activeLoc.lat) && Number.isFinite(activeLoc.lng)
            ? `${activeLoc.lat},${activeLoc.lng}`
            : activeLoc?.address || 'Algiers Algeria';

        const mapPanelHtml = mapsEmbedKey
          ? `<iframe title="${escapeHtml(activeLoc?.name || bizName)}" width="100%" height="380" style="border:1px solid var(--mod-line,#E4DCD5);border-radius:14px;display:block" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsEmbedKey)}&q=${encodeURIComponent(coordQuery)}"></iframe>`
          : `<div class="k4" style="height:360px;display:flex;flex-direction:column;justify-content:space-between;gap:16px">
              <div>
                <div style="font-size:14px;font-weight:700;color:${escapeHtml(accentHex)}">${escapeHtml(activeLoc?.name || s.addressLabel)}</div>
                <p style="font-size:14px;line-height:1.6;margin-top:8px">${escapeHtml(activeLoc?.formattedAddress || activeLoc?.address || s.mapFallbackNote)}</p>
                ${
                  activeLoc && Number.isFinite(activeLoc.lat) && Number.isFinite(activeLoc.lng)
                    ? `<p style="font-size:12px;font-family:monospace;opacity:.75;margin-top:6px">${activeLoc.lat.toFixed(5)}, ${activeLoc.lng.toFixed(5)}</p>`
                    : ''
                }
              </div>
              <a href="${escapeHtml(dirHref)}" target="_blank" rel="noopener noreferrer" class="btn b1 sm" style="align-self:flex-start;text-decoration:none">${escapeHtml(s.directionsCta)}</a>
            </div>`;

        return sectionWrapper(
          mod,
          `<div class="atr-visit-grid">
            <div class="k4" style="display:flex;flex-direction:column;gap:16px">
              ${
                activeLoc
                  ? `<div style="display:flex;flex-direction:column;gap:8px;font-size:14px">
                      <div style="font-weight:600">${escapeHtml(activeLoc.formattedAddress || activeLoc.address)}</div>
                      ${
                        activeLoc.phone || settings.phone
                          ? `<a href="tel:${escapeHtml(activeLoc.phone || settings.phone)}" style="color:inherit">${escapeHtml(activeLoc.phone || settings.phone)}</a>`
                          : ''
                      }
                    </div>`
                  : ''
              }
              ${
                hoursRows.length > 0
                  ? `<div style="padding-top:12px;border-top:1px solid var(--mod-line,#E4DCD5)">
                      <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;opacity:.75;margin-bottom:8px">${escapeHtml(s.hoursTitle)}</div>
                      <dl style="font-size:14px">${hoursRows
                        .map(
                          (r) =>
                            `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--mod-line,#E4DCD5)"><dt>${escapeHtml(r.day)}</dt><dd style="margin:0;font-weight:600;font-variant-numeric:tabular-nums">${escapeHtml(r.value)}</dd></div>`
                        )
                        .join('')}</dl>
                    </div>`
                  : ''
              }
              <a href="${escapeHtml(dirHref)}" target="_blank" rel="noopener noreferrer" class="btn b1 sm" style="width:100%;text-decoration:none">${escapeHtml(s.directionsCta)}</a>
            </div>
            <div>${mapPanelHtml}</div>
          </div>`
        );
      }

      case 'logo_strip': {
        const items = Array.isArray(customSections.logoStrip)
          ? (customSections.logoStrip as string[])
          : [];
        if (items.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const doubled = [...items, ...items]
          .map((lbl) => `<span>${escapeHtml(lbl)}</span>`)
          .join('');
        return sectionWrapper(mod, `<div class="mqw"><div class="mq">${doubled}</div></div>`);
      }

      case 'availability_calendar': {
        const blocked = new Set<number>(
          Array.isArray(customSections.blockedDays) ? (customSections.blockedDays as number[]) : [5, 12, 19]
        );
        const now = new Date();
        const yearMonth = now.toISOString().slice(0, 7);
        const daysHtml = Array.from({ length: 28 }, (_, i) => {
          const dayNum = i + 1;
          const isAvail = !blocked.has(dayNum);
          const iso = `${yearMonth}-${String(dayNum).padStart(2, '0')}`;
          return `<button type="button" data-cal-day="${iso}" ${isAvail ? '' : 'disabled'} style="height:40px;border-radius:8px;font-size:12px;font-weight:700;border:1.5px solid ${isAvail ? '#8FCB6B' : 'var(--mod-line,#E4DCD5)'};background:${isAvail ? '#8FCB6B24' : 'transparent'};color:${isAvail ? 'var(--mod-fg,#14110F)' : '#9C9187'};opacity:${isAvail ? '1' : '.45'}">${dayNum}</button>`;
        }).join('');
        return sectionWrapper(
          mod,
          `<div class="k4" style="display:flex;flex-direction:column;gap:16px">
            <div class="atr-cal-grid">${daysHtml}</div>
            <p style="font-size:12px;opacity:.75">${escapeHtml(s.availableDaysNote)}</p>
          </div>`
        );
      }

      case 'final_cta': {
        const eyebrow = pickLoc(lang, { fr: mod.eyebrowFr, ar: mod.eyebrowAr, en: mod.eyebrowEn });
        const heading = pickLoc(lang, { fr: mod.headingFr, ar: mod.headingAr, en: mod.headingEn }) || bizName;
        const subtitle = pickLoc(lang, { fr: mod.subtitleFr, ar: mod.subtitleAr, en: mod.subtitleEn });
        const cta =
          pickLoc(lang, { fr: mod.ctaLabelFr, ar: mod.ctaLabelAr, en: mod.ctaLabelEn }) ||
          content.ctaLabelFr;
        const whatsappNum = (settings.whatsapp || '').replace(/[^0-9]/g, '');

        return `<section id="${escapeHtml(mod.id)}" data-section-kind="final_cta" style="width:100%;background:#0E0B0A;color:#FBF8F5;--a:${escapeHtml(accentHex)};--a-fg:${escapeHtml(accentFg)}">
          <div class="atr-fcta-wrap">
            <div style="display:flex;flex-direction:column;gap:8px;max-width:680px;text-align:start">
              ${eyebrow ? `<span class="atr-cap">${escapeHtml(eyebrow)}</span>` : ''}
              <h2 class="atr-sec-title" style="color:#FBF8F5">${escapeHtml(heading)}</h2>
              ${subtitle ? `<p style="font-size:14.5px;color:#CFC4B9;line-height:1.6">${escapeHtml(subtitle)}</p>` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:12px">
              <button type="button" class="btn b1 mag" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(cta)}</button>
              ${
                whatsappNum && content.allowWhatsappDirect
                  ? `<a href="https://wa.me/${escapeHtml(whatsappNum)}" target="_blank" rel="noopener noreferrer" class="btn b1 sm" style="background:transparent;color:#FBF8F5;border:1.5px solid rgba(251,248,245,.45);text-decoration:none">WhatsApp</a>`
                  : ''
              }
            </div>
          </div>
        </section>`;
      }

      case 'footer': {
        const aboutText = pickLoc(lang, {
          fr: content.aboutFr,
          ar: content.aboutAr,
          en: content.aboutEn || content.aboutFr,
        });
        const addressText = pickLoc(lang, { fr: settings.addressFr, ar: settings.addressAr });
        const showByAtrium = content.showByAtriumBadge !== false;
        const year = new Date().getFullYear();

        return `<footer id="footer" data-section-kind="footer" class="atr-footer">
          <div class="atr-cnt" style="padding-bottom:36px">
            <div class="atr-footer-grid">
              <div style="display:flex;flex-direction:column;gap:12px">
                <div style="font:700 24px/1.1 ${headingFont};letter-spacing:.03em">${escapeHtml(bizName)}</div>
                ${aboutText ? `<p style="font-size:14px;color:#CFC4B9;line-height:1.6;max-width:420px">${escapeHtml(aboutText)}</p>` : ''}
              </div>
              <div style="display:flex;flex-direction:column;gap:10px">
                <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:#CFC4B9">${escapeHtml(s.nav)}</div>
                <ul style="display:flex;flex-direction:column;gap:6px;font-size:14px">
                  ${navAnchors
                    .map((m) => {
                      const lbl =
                        pickLoc(lang, {
                          fr: m.eyebrowFr || m.headingFr,
                          ar: m.eyebrowAr || m.headingAr,
                          en: m.eyebrowEn || m.headingEn,
                        }) || m.id;
                      return `<li><a href="#${escapeHtml(m.id)}" data-scroll-target="#${escapeHtml(m.id)}" class="lk2" style="color:rgba(251,248,245,.86)">${escapeHtml(lbl)}</a></li>`;
                    })
                    .join('')}
                </ul>
              </div>
              <div style="display:flex;flex-direction:column;gap:10px">
                <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:#CFC4B9">${escapeHtml(s.contact)}</div>
                <div style="display:flex;flex-direction:column;gap:6px;font-size:14px;color:#CFC4B9">
                  ${settings.phone ? `<div>${escapeHtml(s.phoneLabel)}: <a href="tel:${escapeHtml(settings.phone)}" style="color:#FBF8F5">${escapeHtml(settings.phone)}</a></div>` : ''}
                  ${settings.email ? `<div>${escapeHtml(s.emailLabel)}: <a href="mailto:${escapeHtml(settings.email)}" style="color:#FBF8F5">${escapeHtml(settings.email)}</a></div>` : ''}
                  ${addressText ? `<div>${escapeHtml(s.addressLabel)}: <span style="color:#FBF8F5">${escapeHtml(addressText)}</span></div>` : ''}
                </div>
                ${
                  configuredSocials.length > 0
                    ? `<div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:6px">${configuredSocials
                        .map(
                          (soc) =>
                            `<a href="${escapeHtml(soc.url)}" target="_blank" rel="noopener noreferrer" style="padding:4px 12px;border-radius:999px;font-size:12px;border:1px solid rgba(255,255,255,.22);color:#FBF8F5;text-decoration:none">${escapeHtml(soc.label)}</a>`
                        )
                        .join('')}</div>`
                    : ''
                }
              </div>
            </div>
            ${
              showByAtrium
                ? `<div data-by-atrium-signature="true" class="atr-by-band">
                    <span style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.22em;color:#CFC4B9">by</span>
                    <div class="atr-by-desk" style="color:${escapeHtml(accentHex || '#E8643F')}">${renderAtriumLogoSvg(64, 'by Atrium')}</div>
                    <div class="atr-by-mob" style="color:${escapeHtml(accentHex || '#E8643F')}">${renderAtriumLogoSvg(48, 'by Atrium')}</div>
                  </div>`
                : ''
            }
            <div style="padding-top:20px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;font-size:12px;color:#9C9187">
              <span>© ${year} ${escapeHtml(bizName)} — ${escapeHtml(s.allRightsReserved)}</span>
              <span>${lang === 'ar' ? 'صُمم عبر Atrium' : lang === 'en' ? 'Powered by Atrium' : 'Conçu avec Atrium'}</span>
            </div>
          </div>
        </footer>`;
      }

      default:
        return '';
    }
  };

  const modulesHtml = orderedModules.map((m) => renderModuleHtml(m)).join('');
  const afterSubmitMsg =
    lang === 'ar'
      ? settings.afterSubmitMessageAr
      : settings.afterSubmitMessageFr;

  const clientScript = `(function(){
    var root = document.getElementById('atrium-site-root');
    if (!root) return;
    var slug = ${JSON.stringify(site.slug)};
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var header = document.getElementById('header');
    var pbar = document.getElementById('pbar');
    var px = document.getElementById('px');

    /* Wheel lerp curve matching Reference (lerp = 0.1, stop < 0.4px) */
    var targetY = window.scrollY || 0;
    var currentY = targetY;
    var ticking = false;
    function applyScrollEffects(y){
      var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (pbar) pbar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, y / maxScroll)) + ')';
      if (header) {
        if (y > 40) header.classList.add('cp'); else header.classList.remove('cp');
      }
      if (px && !reduced) {
        px.style.transform = 'translate3d(0,' + (-y * 0.25).toFixed(2) + 'px,0)';
      }
    }
    window.addEventListener('scroll', function(){
      targetY = window.scrollY || 0;
      if (reduced) { currentY = targetY; applyScrollEffects(currentY); return; }
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(function step(){
          var d = targetY - currentY;
          if (Math.abs(d) < 0.4) { currentY = targetY; applyScrollEffects(currentY); ticking = false; return; }
          currentY += d * 0.1;
          applyScrollEffects(currentY);
          requestAnimationFrame(step);
        });
      }
    }, { passive: true });
    applyScrollEffects(targetY);

    /* Nav & Tab underline indicators */
    function positionIndicator(container, activeBtn, indicatorSel){
      var ind = container ? container.querySelector(indicatorSel) : null;
      if (!ind || !activeBtn) return;
      ind.style.width = activeBtn.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + activeBtn.offsetLeft + 'px)';
    }
    var navBar = document.getElementById('atr-nav-bar');
    if (navBar) {
      var actNav = navBar.querySelector('button[aria-current="true"]');
      positionIndicator(navBar, actNav, 'i.atr-nvb-blob');
      navBar.querySelectorAll('button[data-nav-id]').forEach(function(btn){
        btn.addEventListener('click', function(){
          navBar.querySelectorAll('button').forEach(function(b){ b.setAttribute('aria-current','false'); });
          btn.setAttribute('aria-current','true');
          positionIndicator(navBar, btn, 'i.atr-nvb-blob');
          var t = document.getElementById(btn.getAttribute('data-nav-id') || '');
          if (t) t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
        });
      });
    }

    /* Generic scroll-to triggers */
    document.querySelectorAll('[data-scroll-target]').forEach(function(el){
      el.addEventListener('click', function(ev){
        var sel = el.getAttribute('data-scroll-target');
        if (!sel) return;
        if (el.tagName === 'A') ev.preventDefault();
        var itemTitle = el.getAttribute('data-select-title');
        var itemId = el.getAttribute('data-select-id');
        var staff = el.getAttribute('data-select-staff');
        var notes = el.getAttribute('data-select-notes');
        var banner = document.getElementById('atr-preselect-banner');
        if (itemTitle && banner) { banner.textContent = itemTitle; banner.hidden = false; }
        var itemSel = document.getElementById('atr-form-item');
        if (itemId && itemSel) itemSel.value = itemId;
        var staffSel = document.getElementById('atr-form-staff');
        if (staff && staffSel) staffSel.value = staff;
        var notesEl = document.getElementById('atr-form-notes');
        if (notes && notesEl) notesEl.value = notes;
        var target = document.querySelector(sel);
        if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      });
    });

    /* Reveal observer (threshold 0.2, 60ms stagger, max 6) */
    var reveals = Array.prototype.slice.call(document.querySelectorAll('.rv'));
    if ('IntersectionObserver' in window && !reduced) {
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(entry){
          if (entry.isIntersecting) {
            var idx = Number(entry.target.getAttribute('data-stagger') || 0);
            entry.target.style.transitionDelay = Math.min(idx, 5) * 60 + 'ms';
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.2 });
      reveals.forEach(function(el){ io.observe(el); });
    } else {
      reveals.forEach(function(el){ el.classList.add('in'); });
    }

    /* CountUp 1200ms ease-out quartic */
    var countEls = Array.prototype.slice.call(document.querySelectorAll('[data-countup]'));
    function animateCount(el){
      if (el.getAttribute('data-counted')) return;
      el.setAttribute('data-counted', '1');
      var target = Number(el.getAttribute('data-countup') || 0);
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduced || !target) { el.textContent = target + suffix; return; }
      var start = performance.now();
      var isFloat = String(target).indexOf('.') >= 0;
      function frame(now){
        var p = Math.min(1, (now - start) / 1200);
        var e = 1 - Math.pow(1 - p, 4);
        var val = target * e;
        el.textContent = (isFloat ? val.toFixed(1) : Math.round(val)) + suffix;
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function(entries){
        entries.forEach(function(en){ if (en.isIntersecting) { animateCount(en.target); cio.unobserve(en.target); } });
      }, { threshold: 0.2 });
      countEls.forEach(function(el){ cio.observe(el); });
    } else {
      countEls.forEach(animateCount);
    }

    /* Schedule & Listings tabs + filtering + data volume controls */
    document.querySelectorAll('.k10[data-tab-group]').forEach(function(bar){
      var btns = bar.querySelectorAll('button');
      positionIndicator(bar, btns[0], 'i.atr-tab-line');
      btns.forEach(function(btn){
        btn.addEventListener('click', function(){
          btns.forEach(function(b){ b.setAttribute('aria-selected','false'); });
          btn.setAttribute('aria-selected','true');
          positionIndicator(bar, btn, 'i.atr-tab-line');
          var grp = bar.getAttribute('data-tab-group');
          if (grp === 'schedule') {
            var day = btn.getAttribute('data-tab-val');
            document.querySelectorAll('[data-schedule-day]').forEach(function(slot){
              slot.style.display = (day === 'ALL' || slot.getAttribute('data-schedule-day') === day) ? 'flex' : 'none';
            });
          } else if (grp === 'listings') {
            activeListCat = btn.getAttribute('data-cat-filter') || 'ALL';
            currentPage = 1;
            refreshListings();
          }
        });
      });
    });

    var listingCards = Array.prototype.slice.call(document.querySelectorAll('[data-listing-card="true"]'));
    var activeListCat = 'ALL';
    var searchTerm = '';
    var showAllMed = false;
    var currentPage = 1;
    var listSearch = document.getElementById('siteSearchInput');
    var showMoreBtn = document.getElementById('atr-listings-showmore');
    var prevBtn = document.getElementById('atr-page-prev');
    var nextBtn = document.getElementById('atr-page-next');
    var pagerInfo = document.getElementById('atr-pager-info');
    function refreshListings(){
      if (!listingCards.length) return;
      var total = listingCards.length;
      var matches = listingCards.filter(function(card){
        var cat = card.getAttribute('data-cat') || '';
        var hay = card.getAttribute('data-hay') || '';
        return (activeListCat === 'ALL' || cat === activeListCat) && (!searchTerm || hay.indexOf(searchTerm) >= 0);
      });
      listingCards.forEach(function(c){ c.style.display = 'none'; });
      var sliceStart = total >= 25 ? (currentPage - 1) * 20 : 0;
      var sliceEnd = total >= 25 ? currentPage * 20 : (total >= 9 && total <= 24 && !showAllMed ? 12 : matches.length);
      matches.slice(sliceStart, sliceEnd).forEach(function(c){ c.style.display = 'flex'; });
      if (pagerInfo && total >= 25) {
        pagerInfo.textContent = (sliceStart + 1) + '–' + Math.min(sliceEnd, matches.length) + ' / ' + matches.length;
      }
      if (showMoreBtn) {
        showMoreBtn.parentElement.style.display = (total >= 9 && total <= 24 && !showAllMed && matches.length > 12) ? 'block' : 'none';
      }
    }
    if (listSearch) listSearch.addEventListener('input', function(){ searchTerm = (listSearch.value || '').toLowerCase(); currentPage = 1; refreshListings(); });
    if (showMoreBtn) showMoreBtn.addEventListener('click', function(){ showAllMed = true; refreshListings(); });
    if (prevBtn) prevBtn.addEventListener('click', function(){ currentPage = Math.max(1, currentPage - 1); refreshListings(); });
    if (nextBtn) nextBtn.addEventListener('click', function(){ currentPage += 1; refreshListings(); });
    refreshListings();

    /* Accordion toggle */
    document.querySelectorAll('[data-faq-toggle]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var cur = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', cur ? 'false' : 'true');
      });
    });

    /* Toast & Cart Drawer */
    var toastsWrap = document.getElementById('siteToast');
    function showToast(msg){
      if (!toastsWrap || !msg) return;
      var el = document.createElement('div');
      el.className = 'ts';
      var span = document.createElement('span');
      span.textContent = msg;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '×';
      btn.onclick = function(){ el.classList.add('out'); setTimeout(function(){ el.remove(); }, 260); };
      el.appendChild(span);
      el.appendChild(btn);
      toastsWrap.appendChild(el);
      setTimeout(function(){
        el.classList.add('out');
        setTimeout(function(){ el.remove(); }, 260);
      }, 3200);
    }

    var cart = [];
    var cartOverlay = document.getElementById('atr-cart-overlay');
    var cartDrawer = document.getElementById('atr-cart-drawer');
    var cartBadge = document.getElementById('atr-cart-count');
    var cartList = document.getElementById('atr-cart-items');
    var cartSubEl = document.getElementById('atr-cart-subtotal');
    function syncCartUi(){
      var qtyTotal = cart.reduce(function(s, i){ return s + i.qty; }, 0);
      var subTotal = cart.reduce(function(s, i){ return s + i.unitPrice * i.qty; }, 0);
      if (cartBadge) {
        cartBadge.textContent = String(qtyTotal);
        cartBadge.hidden = qtyTotal === 0;
        cartBadge.classList.remove('bump');
        void cartBadge.offsetWidth;
        cartBadge.classList.add('bump');
      }
      var sumSub = document.getElementById('atr-summary-sub');
      var sumTot = document.getElementById('atr-summary-tot');
      if (sumSub) sumSub.textContent = String(subTotal);
      if (sumTot) sumTot.textContent = String(subTotal + ${defaultDeliveryFeeDisplay});
      if (cartSubEl) cartSubEl.textContent = String(subTotal);
      if (cartList) {
        cartList.innerHTML = '';
        cart.forEach(function(item){
          var row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #E4DCD5;font-size:13.5px';
          var nameSpan = document.createElement('span');
          nameSpan.textContent = item.name + ' × ' + item.qty;
          var priceSpan = document.createElement('strong');
          priceSpan.textContent = String(item.unitPrice * item.qty);
          row.appendChild(nameSpan);
          row.appendChild(priceSpan);
          cartList.appendChild(row);
        });
      }
    }
    document.querySelectorAll('[data-add-cart-id]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-add-cart-id');
        var name = btn.getAttribute('data-add-cart-name') || '';
        var price = Number(btn.getAttribute('data-add-cart-price') || 0);
        var found = cart.find(function(c){ return c.id === id; });
        if (found) found.qty += 1; else cart.push({ id: id, name: name, unitPrice: price, qty: 1 });
        syncCartUi();
        showToast(name + ' +1');
      });
    });
    var openCartBtn = document.getElementById('atr-open-cart');
    var closeCartBtn = document.getElementById('atr-close-cart');
    var checkoutCartBtn = document.getElementById('atr-cart-checkout');
    function setCartOpen(open){
      if (cartOverlay) cartOverlay.classList.toggle('open', open);
      if (cartDrawer) cartDrawer.classList.toggle('open', open);
    }
    if (openCartBtn) openCartBtn.addEventListener('click', function(){ setCartOpen(true); });
    if (closeCartBtn) closeCartBtn.addEventListener('click', function(){ setCartOpen(false); });
    if (checkoutCartBtn) checkoutCartBtn.addEventListener('click', function(){
      setCartOpen(false);
      var f = document.getElementById('${escapeHtml(targetFormId)}');
      if (f) f.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });

    /* Confirmation modal & Public Form submit */
    var confOv = document.getElementById('atr-confirm-ov');
    var confMd = document.getElementById('atr-confirm-md');
    var confRef = document.getElementById('atr-confirm-ref');
    var confClose = document.getElementById('atr-confirm-close');
    if (confClose) confClose.addEventListener('click', function(){
      if (confOv) confOv.classList.remove('open');
      if (confMd) confMd.classList.remove('open');
    });

    var form = document.getElementById('atr-public-form');
    if (form) {
      form.addEventListener('submit', function(ev){
        ev.preventDefault();
        var nameIn = document.getElementById('atr-form-name');
        var phoneIn = document.getElementById('atr-form-phone');
        var errBox = document.getElementById('atr-form-error');
        var submitBtn = document.getElementById('atr-form-submit');
        if (!nameIn || !phoneIn) return;
        if (!nameIn.value.trim()) {
          nameIn.classList.add('shake');
          setTimeout(function(){ nameIn.classList.remove('shake'); }, 380);
          return;
        }
        if (!phoneIn.value.trim()) {
          phoneIn.classList.add('shake');
          setTimeout(function(){ phoneIn.classList.remove('shake'); }, 380);
          return;
        }
        if (submitBtn) submitBtn.classList.add('is-l');
        var fd = new FormData(form);
        var itemsPayload = cart.map(function(c){ return { catalogItemId: c.id, quantity: c.qty }; });
        fetch('/api/public/sites/' + encodeURIComponent(slug) + '/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: fd.get('customerName'),
            customerPhone: fd.get('customerPhone'),
            customerEmail: fd.get('customerEmail') || undefined,
            wilayaCode: fd.get('wilayaCode') ? Number(fd.get('wilayaCode')) : undefined,
            commune: fd.get('commune') || undefined,
            preferredDate: fd.get('preferredDate') || undefined,
            notes: fd.get('notes') || '',
            voucherCode: fd.get('voucherCode') || undefined,
            honeypot: fd.get('website_hp') || '',
            consentGiven: true,
            items: itemsPayload,
            idempotencyKey: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now())
          })
        }).then(function(r){ return r.json(); }).then(function(data){
          if (submitBtn) submitBtn.classList.remove('is-l');
          if (data && data.ok) {
            if (submitBtn) submitBtn.classList.add('is-d');
            if (confRef) confRef.textContent = (data.submission && data.submission.referenceCode) ? data.submission.referenceCode : '';
            if (confOv) confOv.classList.add('open');
            if (confMd) confMd.classList.add('open');
            form.reset();
            cart = [];
            syncCartUi();
            showToast(${JSON.stringify(afterSubmitMsg || s.submissionSuccessTitle)});
            setTimeout(function(){ if (submitBtn) submitBtn.classList.remove('is-d'); }, 1400);
          } else if (errBox) {
            errBox.textContent = (data && data.error) ? data.error : ${JSON.stringify(s.requiredFieldsError)};
            errBox.hidden = false;
          }
        }).catch(function(err){
          if (submitBtn) submitBtn.classList.remove('is-l');
          if (errBox) {
            errBox.textContent = (err && err.message) ? err.message : 'Network error';
            errBox.hidden = false;
          }
        });
      });
    }

    /* Parcel Tracker */
    var trackerForm = document.getElementById('atr-tracker-form');
    if (trackerForm) {
      trackerForm.addEventListener('submit', function(ev){
        ev.preventDefault();
        var inp = document.getElementById('atr-tracker-input');
        var out = document.getElementById('atr-tracker-output');
        if (!inp || !inp.value.trim()) return;
        fetch('/api/public/sites/' + encodeURIComponent(slug) + '/track?ref=' + encodeURIComponent(inp.value.trim()))
          .then(function(r){ return r.json(); })
          .then(function(d){
            if (!out) return;
            out.hidden = false;
            out.textContent = (d && d.found) ? (d.referenceCode + ' · ' + d.status + (d.wilayaName ? ' · ' + d.wilayaName : '')) : ${JSON.stringify(s.trackNotFound)};
          })
          .catch(function(err){
            if (out) { out.hidden = false; out.textContent = String(err && err.message ? err.message : 'Error'); }
          });
      });
    }

    /* Beacon page view */
    if (navigator.sendBeacon) {
      try {
        navigator.sendBeacon('/api/public/sites/' + encodeURIComponent(slug) + '/beacon', JSON.stringify({ event: 'view' }));
      } catch (err) {
        void err;
      }
    }
  })();`;

  return `<!doctype html>
<html lang="${escapeHtml(lang)}" dir="${dir}">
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
  <style>${SELF_HOSTED_FONTS_CSS}\n${SITE_MOTION_CSS}\n${SSR_LAYOUT_CSS}</style>
</head>
<body>
  <div id="atrium-site-root" data-atrium-site="true" data-category="${escapeHtml(category)}" data-bg-treatment="${escapeHtml(globalBackground)}" dir="${dir}" style="--a:${escapeHtml(accentHex)};--a-fg:${escapeHtml(accentFg)};--site-bg:${escapeHtml(globalPreset.surfaceBg)};--site-alt:${escapeHtml(globalPreset.surfaceAlt)};--site-card:${escapeHtml(globalPreset.cardBg)};--site-fg:${escapeHtml(globalPreset.inkPrimary)};--site-line:${escapeHtml(globalPreset.lineColor)};--site-header-bg:${escapeHtml(globalPreset.headerBg)}">
    <div class="sr-only" aria-hidden="true">${getReferenceSymbolSheet()}</div>
    ${modulesHtml}
    <div id="atr-cart-overlay" class="ov" aria-hidden="true">
      <div id="atr-cart-drawer" class="md2 dr" role="dialog" aria-label="${escapeHtml(s.cartTitle)}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong style="font:700 20px ${headingFont}">${escapeHtml(s.cartTitle)}</strong>
          <button type="button" id="atr-close-cart" class="btn sm gh">${escapeHtml(s.close)}</button>
        </div>
        <div id="atr-cart-items" style="flex:1;overflow-y:auto"></div>
        <div style="display:flex;justify-content:space-between;font-weight:700"><span>${escapeHtml(s.subtotal)}</span><span id="atr-cart-subtotal">0</span></div>
        <button type="button" id="atr-cart-checkout" class="btn b1">${escapeHtml(s.checkout)}</button>
      </div>
    </div>
    <div id="itemDetailModal" class="ov" aria-hidden="true"></div>
    <div id="atr-confirm-ov" class="ov">
      <div id="atr-confirm-md" class="md2" role="dialog" aria-modal="true" aria-label="${escapeHtml(s.submissionSuccessTitle)}">
        <svg class="okc" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" /><path d="M25 41 L36 52 L56 30" /></svg>
        <h3 style="font:700 28px ${headingFont};margin:0">${escapeHtml(s.submissionSuccessTitle)}</h3>
        <p style="font-size:14px;color:#5A534C;margin:0">${escapeHtml(s.submissionSuccessBody)}</p>
        <div id="atr-confirm-ref" style="font-family:monospace;font-weight:700;color:${escapeHtml(accentHex)}"></div>
        <button type="button" id="atr-confirm-close" class="btn b1 sm">${escapeHtml(s.close)}</button>
      </div>
    </div>
    <div id="siteToast" class="tsts" aria-live="polite"></div>
  </div>
  <script>${clientScript}</script>
</body>
</html>`;
}
