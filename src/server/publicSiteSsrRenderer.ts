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
import { hasCollectionSectionContent } from '../website/sections/types';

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
  yearlyPrice?: number;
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
.atr-brand-mark{width:36px;height:36px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;color:#fff;flex-shrink:0;overflow:hidden;border:1px solid rgba(128,120,112,.2)}
.atr-brand-name{font-weight:700;font-size:18px;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.atr-langs{display:inline-flex;align-items:center;border-radius:8px;border:1px solid rgba(128,120,112,.25);padding:2px;gap:2px}
.atr-lang-btn{padding:4px 8px;border-radius:6px;font-size:12px;font-weight:600;text-decoration:none;color:inherit}
.atr-lang-btn.act{background:var(--a);color:var(--a-fg,#fff)}
.atr-cart-btn{position:relative;width:40px;height:40px;border-radius:10px;border:1px solid rgba(128,120,112,.3);display:inline-flex;align-items:center;justify-content:center;color:inherit}
.atr-cart-badge{position:absolute;top:-4px;inset-inline-end:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--a);color:var(--a-fg,#fff);font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center}
.atr-mob-menu-btn{display:none;width:38px;height:38px;border-radius:10px;border:1px solid rgba(128,120,112,.3);align-items:center;justify-content:center;color:inherit;flex-shrink:0}
.atr-mob-drawer{position:absolute;top:100%;inset-inline:0;z-index:45;background:var(--site-header-bg,rgba(251,248,245,0.98));backdrop-filter:blur(10px);border-bottom:1px solid var(--site-line,#E4DCD5);padding:14px 20px 18px;display:none;flex-direction:column;gap:8px;box-shadow:0 18px 40px -18px rgba(0,0,0,.28)}
.atr-mob-drawer.open{display:flex}
.atr-mob-drawer-link{width:100%;padding:10px 12px;border-radius:8px;font:600 14px/1.3 'Inter',sans-serif;text-align:start;color:var(--site-fg,#14110F);border-bottom:1px solid rgba(128,120,112,.12)}
@media(max-width:1023px){#atr-nav-bar,.atr-hdr-cta-desk{display:none !important}.atr-mob-menu-btn{display:inline-flex}}
#hero{overflow:hidden}
.atr-hero-grid{max-width:1440px;margin:0 auto;padding:44px clamp(20px,4.5vw,64px);min-height:580px;display:grid;grid-template-columns:1fr;gap:40px;align-items:center}
@media(min-width:1024px){.atr-hero-grid{grid-template-columns:1fr 1fr}}
.atr-hero-copy{display:flex;flex-direction:column;align-items:flex-start;gap:20px;text-align:start}
.atr-hero-sub{max-width:560px;font-size:16px;line-height:1.65;color:var(--mod-muted,#5A534C)}
.atr-hero-ctas{display:flex;flex-wrap:wrap;gap:12px;padding-top:4px}
.atr-trust-list{display:flex;flex-wrap:wrap;gap:10px 24px;padding-top:10px;font-size:13px;font-weight:500;color:var(--mod-muted,#5A534C)}
.atr-trust-list li{display:inline-flex;align-items:center;gap:8px}
.atr-trust-dot{width:8px;height:8px;border-radius:999px;background:var(--a);display:inline-block}
.atr-hero-stage{position:relative;width:100%;max-width:560px;aspect-ratio:560/440;border-radius:14px;background:#0E0B0A;overflow:hidden;box-shadow:0 24px 60px -22px rgba(0,0,0,.45);justify-self:center}
@media(min-width:1024px){.atr-hero-stage{justify-self:end}}
.atr-hero-stage svg,.atr-hero-stage img{width:100%;height:100%;display:block;object-fit:cover}
.atr-split1{display:grid;grid-template-columns:1fr;gap:24px;align-items:center}
@media(min-width:768px){.atr-split1{grid-template-columns:5fr 7fr}}
.atr-sec-head{margin-bottom:32px;display:flex;flex-direction:column;gap:8px;text-align:start}
.atr-sec-sub{max-width:640px;font-size:15px;line-height:1.6;color:var(--mod-muted,#5A534C)}
.atr-g2,.atr-g3,.atr-g4{display:grid;grid-template-columns:1fr;gap:20px}
@media(min-width:640px){.atr-g2,.atr-g3,.atr-g4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:1024px){.atr-g3{grid-template-columns:repeat(3,minmax(0,1fr))}.atr-g4{grid-template-columns:repeat(4,minmax(0,1fr))}}
.atr-form-grid{display:grid;grid-template-columns:1fr;gap:28px;align-items:start}
@media(min-width:1024px){.atr-form-grid{grid-template-columns:8fr 4fr}}
.atr-visit-grid{display:grid;grid-template-columns:1fr;gap:24px;align-items:start}
@media(min-width:1024px){.atr-visit-grid{grid-template-columns:5fr 7fr}}
.atr-gal-grid{display:grid;grid-template-columns:1fr;gap:16px}
.atr-gal-lead,.atr-gal-cell,.atr-gal-tri{position:relative;overflow:hidden;border-radius:12px}
.atr-gal-lead{height:240px}
.atr-gal-cell,.atr-gal-tri{height:190px}
@media(min-width:640px){.atr-gal-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.atr-gal-lead{grid-column:span 2;height:280px}.atr-gal-cell,.atr-gal-tri{grid-column:span 1;height:200px}}
@media(min-width:1024px){.atr-gal-grid{grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:190px}.atr-gal-lead{grid-column:span 6;grid-row:span 2;height:100%;min-height:396px}.atr-gal-cell{grid-column:span 3;height:100%;min-height:190px}.atr-gal-tri{grid-column:span 4;height:220px}}
.atr-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.atr-price-list{border-block:1px solid var(--mod-line,#E4DCD5)}
.atr-price-row{width:100%;padding:16px 10px;border-bottom:1px solid var(--mod-line,#E4DCD5);display:flex;flex-direction:column;gap:8px;justify-content:space-between;text-align:start;cursor:pointer;transition:background-color .16s}
.atr-price-row:hover{background:color-mix(in srgb,var(--mod-line,#E4DCD5) 22%,transparent)}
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
.atr-badge{display:inline-flex;align-items:center;padding:3px 10px;border-radius:6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.atr-search{width:100%;max-width:280px;height:40px;padding:0 14px;border-radius:10px;border:1px solid var(--mod-line,#E4DCD5);background:var(--mod-card-bg,#fff);color:var(--mod-fg,#14110F);font:400 14px 'Inter',sans-serif}
.atr-dtl-wrap{display:flex;flex-direction:column;max-height:85vh;overflow:hidden;width:100%}
.atr-dtl-vis{position:relative;height:192px;width:100%;background:#0E0B0A;overflow:hidden;flex-shrink:0}
.atr-dtl-vis img{width:100%;height:100%;object-fit:cover;display:block}
.atr-dtl-vis svg{width:100%;height:100%;display:block}
.atr-dtl-body{flex:1;overflow-y:auto;padding:24px;display:flex;flex-direction:column;gap:14px}
.atr-dtl-foot{padding:16px 24px;border-top:1px solid var(--site-line,#E4DCD5);background:var(--site-alt,#F4EDE5);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0}
.atr-qty-box{display:inline-flex;align-items:center;border-radius:10px;border:1px solid var(--site-line,#E4DCD5);background:var(--site-card,#FFFFFF);overflow:hidden}
.atr-qty-btn{width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;cursor:pointer}
.atr-tiers-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding-top:8px}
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
    site.businessName ||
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

  const effectiveSite: BusinessSiteRecord = {
    ...site,
    draftContent: content,
    settings,
  };

  const orderedModules = resolveOrderedModules(category, content.modules, {
    showHoursSection: content.showHoursSection,
    showShowcaseSection: content.showShowcaseSection,
  }).filter((m) => m.enabled && hasCollectionSectionContent(m, effectiveSite));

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
  const locations = extractSsrLocations(effectiveSite);
  const teamMembers = extractSsrTeam(effectiveSite);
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

    const styleAttr = `background:${escapeHtml(surface.backgroundCss || surface.bg)};--mod-bg:${escapeHtml(surface.bg)};--mod-card-bg:${escapeHtml(surface.cardBg)};--mod-fg:${escapeHtml(surface.fg)};--mod-muted:${escapeHtml(surface.muted)};--mod-line:${escapeHtml(surface.line)};--a:${escapeHtml(surface.accent)};--a-fg:${escapeHtml(surface.accentFg)}`;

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

        const mobileNavLinks = navAnchors
          .slice(0, blueprint.navAnchorLimit)
          .map((m) => {
            const lbl =
              pickLoc(lang, {
                fr: m.eyebrowFr || m.headingFr,
                ar: m.eyebrowAr || m.headingAr,
                en: m.eyebrowEn || m.headingEn,
              }) || m.id;
            return `<button type="button" class="atr-mob-drawer-link" data-mob-nav-id="${escapeHtml(m.id)}">${escapeHtml(lbl)}</button>`;
          })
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
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
              <div class="atr-langs">${langSwitchers}</div>
              ${
                blueprint.supportsCartDrawer
                  ? `<button type="button" id="atr-open-cart" class="atr-cart-btn" aria-label="${escapeHtml(s.cartTitle)}">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                      <span id="atr-cart-count" class="atr-cart-badge" hidden>0</span>
                    </button>`
                  : ''
              }
              <button type="button" class="btn b1 sm mag atr-hdr-cta-desk" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(ctaText)}</button>
              <button type="button" id="atr-mob-menu-btn" class="atr-mob-menu-btn" aria-expanded="false" aria-controls="atr-mob-drawer" aria-label="${escapeHtml(s.nav)}">
                <svg id="atr-mob-icon-open" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
                <svg id="atr-mob-icon-close" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="display:none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
          <div id="atr-mob-drawer" class="atr-mob-drawer" aria-label="${escapeHtml(s.nav)}" hidden>
            ${mobileNavLinks}
            <button type="button" class="btn b1 sm" style="width:100%;margin-top:6px" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(ctaText)}</button>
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

        const heroFx = content.heroFocalPoint?.x ?? 50;
        const heroFy = content.heroFocalPoint?.y ?? 50;
        let heroMediaHtml = '';
        if (visualMode === 'custom_photo' && content.coverUrl) {
          heroMediaHtml = `<picture style="display:block;width:100%;height:100%"><img src="${escapeHtml(sanitizePublicHref(content.coverUrl))}" alt="${escapeHtml(title)}" style="width:100%;height:100%;object-fit:cover;object-position:${heroFx}% ${heroFy}%" referrerpolicy="no-referrer" /></picture><div data-hero-scrim="true" aria-hidden="true" style="pointer-events:none;position:absolute;inset:0;background:linear-gradient(180deg, rgba(14,11,10,0.58) 0%, rgba(14,11,10,0.18) 50%, rgba(14,11,10,0.62) 100%)"></div>`;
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

        return `<section id="hero" data-section-kind="hero" style="width:100%;background:${escapeHtml(surface.backgroundCss || surface.bg)};color:${escapeHtml(surface.fg)};--a:${escapeHtml(surface.accent)};--a-fg:${escapeHtml(surface.accentFg)};--mod-muted:${escapeHtml(surface.muted)}">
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

        const isZonesMap = mod.variant === 'zones_3' && category === 'logistics_delivery';
        const zonesMapKey = (
          process.env.VITE_GOOGLE_MAPS_API_KEY ||
          process.env.GOOGLE_MAPS_API_KEY ||
          ''
        ).trim();
        const zoneLoc = locations[0];
        const zoneEmbed =
          isZonesMap && zonesMapKey && zoneLoc
            ? `<div style="margin-top:24px"><iframe title="${escapeHtml(zoneLoc.name || bizName)}" width="100%" height="300" style="border:1px solid var(--mod-line,#E4DCD5);border-radius:14px;display:block" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(zonesMapKey)}&q=${encodeURIComponent(Number.isFinite(zoneLoc.lat) && Number.isFinite(zoneLoc.lng) ? `${zoneLoc.lat},${zoneLoc.lng}` : zoneLoc.address || 'Algiers Algeria')}"></iframe></div>`
            : '';

        return sectionWrapper(mod, `<div class="${gridCls}">${cardsHtml}</div>${zoneEmbed}`);
      }

      case 'plans': {
        const customPlans = Array.isArray(customSections.plans)
          ? (customSections.plans as PlanEntry[]).slice(0, 4)
          : [];
        const directPlanItems = visibleCatalog.filter(
          (item) =>
            item.itemKind === 'plan' ||
            item.itemKind === 'pack' ||
            item.itemKind === 'course' ||
            category === 'membership_session' ||
            category === 'freelance_solo'
        );
        const allowCatalogFallbackForPlans =
          category === 'logistics_delivery' ||
          category === 'agriculture_farming' ||
          !orderedModules.some((m) => m.kind === 'listings');
        const fallbackCatalogItems =
          directPlanItems.length > 0
            ? directPlanItems
            : allowCatalogFallbackForPlans
              ? visibleCatalog
              : [];
        const plans: PlanEntry[] =
          customPlans.length > 0
            ? customPlans
            : fallbackCatalogItems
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

        const hasPrices = content.showPrices && plans.some((p) => p.price > 0);
        const toggleBar = hasPrices
          ? `<div style="margin-bottom:20px"><div data-plan-billing-toggle="true" role="tablist" style="display:inline-flex;align-items:center;gap:4px;padding:4px;border-radius:10px;border:1px solid var(--mod-line,#E4DCD5);background:var(--mod-card-bg,#fff)">
              <button type="button" role="tab" data-plan-billing="monthly" aria-selected="true" style="padding:6px 14px;border-radius:7px;font-size:12px;font-weight:700;text-transform:uppercase;background:${escapeHtml(accentHex)};color:${escapeHtml(accentFg)}">${escapeHtml(s.monthlyLabel)}</button>
              <button type="button" role="tab" data-plan-billing="yearly" aria-selected="false" style="padding:6px 14px;border-radius:7px;font-size:12px;font-weight:700;text-transform:uppercase;background:transparent;color:var(--mod-fg,#14110F)">${escapeHtml(s.yearlyLabel)} <span style="font-size:10px;opacity:.85">${escapeHtml(s.yearlySaveLabel)}</span></button>
            </div></div>`
          : '';

        const gridCls = plans.length === 2 ? 'atr-g2' : plans.length === 4 ? 'atr-g4' : 'atr-g3';
        const cardsHtml = plans
          .map((plan, idx) => {
            const isFeat = Boolean(plan.highlighted ?? idx === 1);
            const cur = plan.currency || defaultCurrency;
            const monthlyStr =
              !content.showPrices || plan.price <= 0
                ? ''
                : formatMoney(plan.price, cur, lang);
            const yearlyNum = plan.yearlyPrice ?? Math.round(plan.price * 0.8);
            const yearlyStr =
              !content.showPrices || yearlyNum <= 0
                ? ''
                : formatMoney(yearlyNum, cur, lang);
            const detailJson = escapeHtml(
              JSON.stringify({
                kind: 'plan',
                id: plan.id || plan.title,
                title: plan.title,
                priceMonthly: monthlyStr || null,
                priceYearly: yearlyStr || null,
                perks: plan.perks || [],
                featured: isFeat,
                motifIdx: (idx + 2) % 6,
              })
            );
            return `<article class="k4 rv" data-stagger="${idx % 6}" data-detail-trigger="true" data-detail-payload="${detailJson}" style="cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;gap:20px;border-color:${isFeat ? escapeHtml(accentHex) : 'var(--mod-line,#E4DCD5)'};border-width:${isFeat ? '2px' : '1.5px'}">
              <div style="display:flex;flex-direction:column;gap:12px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                  <h3 style="font:700 24px/1.1 ${headingFont};text-transform:uppercase">${escapeHtml(plan.title)}</h3>
                  ${isFeat ? `<span class="atr-badge" style="background:${escapeHtml(accentHex)};color:${escapeHtml(accentFg)}">★</span>` : ''}
                </div>
                ${
                  monthlyStr
                    ? `<div data-plan-price="true" data-price-monthly="${escapeHtml(monthlyStr)}" data-price-yearly="${escapeHtml(yearlyStr)}" style="font:700 36px/1 ${headingFont};color:${escapeHtml(accentHex)};font-variant-numeric:tabular-nums">${escapeHtml(monthlyStr)}</div>`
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
              <button type="button" class="btn b1 mag${isFeat ? '' : ' gh'}" style="width:100%" data-detail-stop="true" data-select-id="${escapeHtml(plan.id || plan.title)}" data-select-title="${escapeHtml(plan.title)}" data-select-step="1" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(s.choose)}</button>
            </article>`;
          })
          .join('');

        return sectionWrapper(mod, `${toggleBar}<div class="${gridCls}">${cardsHtml}</div>`);
      }

      case 'schedule': {
        const rawSlots = Array.isArray(customSections.scheduleSlots)
          ? (customSections.scheduleSlots as ScheduleSlotEntry[])
          : [];
        if (rawSlots.length === 0) {
          return sectionWrapper(mod, `<div class="atr-empty">${escapeHtml(s.emptySection)}</div>`);
        }
        const days = Array.from(new Set(rawSlots.map((slot) => slot.day)));
        const tabsHtml = `<div style="overflow-x:auto;padding-bottom:4px"><div class="k10" data-tab-group="schedule">
          <button type="button" data-tab-val="ALL" aria-selected="true">${escapeHtml(s.filterAll)} (${rawSlots.length})</button>
          ${days
            .map(
              (d) =>
                `<button type="button" data-tab-val="${escapeHtml(d)}" aria-selected="false">${escapeHtml(d)}</button>`
            )
            .join('')}
          <i class="atr-tab-line" aria-hidden="true"></i>
        </div></div>`;

        const slotsHtml = rawSlots
          .map((slot, idx) => {
            const detailJson = escapeHtml(
              JSON.stringify({
                kind: 'slot',
                day: slot.day,
                time: slot.time,
                activity: slot.activity,
                coach: slot.coach || '',
                motifIdx: (idx + 1) % 6,
              })
            );
            return `<button type="button" class="k4 rv" data-stagger="${idx % 6}" data-schedule-day="${escapeHtml(slot.day)}" data-detail-trigger="true" data-detail-payload="${detailJson}" style="display:flex;flex-direction:column;gap:8px;text-align:start;cursor:pointer">
              <div style="display:flex;justify-content:space-between;width:100%;font-size:12px;font-weight:700">
                <span style="color:${escapeHtml(accentHex)}">${escapeHtml(slot.day)}</span>
                <span style="font-variant-numeric:tabular-nums;opacity:.75">${escapeHtml(slot.time)}</span>
              </div>
              <div style="font:700 18px/1.2 ${headingFont}">${escapeHtml(slot.activity)}</div>
              ${slot.coach ? `<div style="font-size:12px;color:var(--mod-muted,#5A534C)">${escapeHtml(slot.coach)}</div>` : ''}
            </button>`;
          })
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
            const detailJson = escapeHtml(
              JSON.stringify({
                kind: 'price_row',
                id: row.id || row.title,
                title: row.title,
                description: row.meta || '',
                priceLabel: t1,
                tiers: isVolumeB2B
                  ? [
                      { label: '1–9', price: t1 },
                      { label: '10–49', price: t2 },
                      { label: '50+', price: t3 },
                    ]
                  : [],
                motifIdx: idx % 6,
              })
            );
            return `<button type="button" class="atr-price-row rv" data-stagger="${idx % 6}" data-detail-trigger="true" data-detail-payload="${detailJson}">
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
        const kindLabel = (k: SiteCatalogItem['itemKind']): string => {
          if (lang === 'ar') {
            if (k === 'service' || k === 'practice_area') return 'خدمات';
            if (k === 'plan' || k === 'pack') return 'عروض';
            if (k === 'course') return 'تكوين';
            if (k === 'room') return 'إقامة';
            return 'منتجات';
          }
          if (lang === 'en') {
            if (k === 'service' || k === 'practice_area') return 'Services';
            if (k === 'plan' || k === 'pack') return 'Plans';
            if (k === 'course') return 'Courses';
            if (k === 'room') return 'Units';
            return 'Products';
          }
          if (k === 'service' || k === 'practice_area') return 'Services';
          if (k === 'plan' || k === 'pack') return 'Formules';
          if (k === 'course') return 'Formations';
          if (k === 'room') return 'Unités';
          return 'Produits';
        };
        const explicitBadges = Array.from(
          new Set(
            visibleCatalog
              .map((i) => (lang === 'ar' ? i.badgeAr || i.badgeFr : i.badgeFr) || '')
              .map((b) => b.trim())
              .filter(Boolean)
          )
        );
        const useKindFallback = explicitBadges.length <= 1;
        const resolveItemFilterCat = (item: SiteCatalogItem): string => {
          const explicit = ((lang === 'ar' ? item.badgeAr || item.badgeFr : item.badgeFr) || '').trim();
          if (!useKindFallback) return explicit;
          return explicit || kindLabel(item.itemKind);
        };
        const badges = useKindFallback
          ? Array.from(new Set(visibleCatalog.map(resolveItemFilterCat).filter(Boolean)))
          : explicitBadges;
        const canAddCart =
          blueprint.supportsCartDrawer &&
          content.showPrices &&
          site.tradeVariant !== 'price_on_request';

        if (total === 1) {
          const item = visibleCatalog[0];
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
            : `<div class="art" style="width:100%;height:100%">${generateCardMotifSvg(0, accentHex)}</div>`;
          const singleDetailJson = escapeHtml(
            JSON.stringify({
              kind: 'listing',
              id: item.id,
              title,
              description: desc,
              badge,
              priceLabel,
              unitPriceNum,
              currency: item.currency || defaultCurrency,
              imageUrl: item.photoUrl ? sanitizePublicHref(item.photoUrl) : '',
              motifIdx: 0,
              available: item.available,
              stockQty: item.stockQty ?? 0,
              priceOnRequest: Boolean(item.priceOnRequest),
              canAddCart: Boolean(canAddCart && !item.priceOnRequest && item.available),
            })
          );

          return sectionWrapper(
            mod,
            `<div data-listings-mode="single">
              <article class="k4 atr-split1" data-listings-layout="single_split" data-detail-trigger="true" data-detail-payload="${singleDetailJson}" style="cursor:pointer">
                <div style="position:relative;aspect-ratio:4/3;width:100%;border-radius:12px;overflow:hidden;background:#0E0B0A">
                  ${mediaHtml}
                  ${
                    badge
                      ? `<span class="atr-badge" style="position:absolute;top:12px;inset-inline-start:12px;background:${escapeHtml(accentHex)};color:${escapeHtml(accentFg)}">${escapeHtml(badge)}</span>`
                      : ''
                  }
                </div>
                <div style="display:flex;flex-direction:column;justify-content:space-between;gap:18px">
                  <div>
                    <h3 style="font:700 28px/1.1 ${headingFont};text-transform:uppercase">${escapeHtml(title)}</h3>
                    ${desc ? `<p style="font-size:15px;line-height:1.6;color:var(--mod-muted,#5A534C);margin-top:8px">${escapeHtml(desc)}</p>` : ''}
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:14px;border-top:1px solid var(--mod-line,#E4DCD5)">
                    <span style="font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:${escapeHtml(accentHex)}">${escapeHtml(priceLabel)}</span>
                    ${
                      canAddCart && !item.priceOnRequest && item.available
                        ? `<button type="button" class="btn b1 sm" data-detail-stop="true" data-add-cart-id="${escapeHtml(item.id)}" data-add-cart-name="${escapeHtml(title)}" data-add-cart-price="${unitPriceNum}">+ ${escapeHtml(s.addToCart)}</button>`
                        : `<button type="button" class="btn b1 sm gh" data-detail-stop="true" ${item.available ? '' : 'disabled'} data-select-id="${escapeHtml(item.id)}" data-select-title="${escapeHtml(title)}" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(s.choose)}</button>`
                    }
                  </div>
                </div>
              </article>
            </div>`
          );
        }

        const filterToolbar =
          total >= 4 || badges.length > 1
            ? `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;margin-bottom:22px">
                ${
                  badges.length > 1
                    ? `<div style="overflow-x:auto;padding-bottom:4px"><div class="k10" data-tab-group="listings">
                        <button type="button" data-cat-filter="ALL" aria-selected="true">${escapeHtml(s.filterAll)} (${total})</button>
                        ${badges
                          .map(
                            (b) =>
                              `<button type="button" data-cat-filter="${escapeHtml(b)}" aria-selected="false">${escapeHtml(b)}</button>`
                          )
                          .join('')}
                        <i class="atr-tab-line" aria-hidden="true"></i>
                      </div></div>`
                    : ''
                }
                ${
                  total >= 4 || badges.length > 1
                    ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-inline-start:auto">
                        <select id="atr-listings-sort" aria-label="${escapeHtml(s.sortFeatured)}" style="height:40px;padding:0 12px;border-radius:10px;border:1px solid var(--mod-line,#E4DCD5);background:var(--mod-card-bg,#fff);color:var(--mod-fg,#14110F);font:600 12px 'Inter',sans-serif">
                          <option value="featured">${escapeHtml(s.sortFeatured)}</option>
                          <option value="price_asc">${escapeHtml(s.sortPriceAsc)}</option>
                          <option value="price_desc">${escapeHtml(s.sortPriceDesc)}</option>
                        </select>
                        <input type="search" id="siteSearchInput" class="atr-search" placeholder="${escapeHtml(s.searchPlaceholder)}" />
                      </div>`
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
            const filterCat = resolveItemFilterCat(item);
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
            const cardDetailJson = escapeHtml(
              JSON.stringify({
                kind: 'listing',
                id: item.id,
                title,
                description: desc,
                badge,
                priceLabel,
                unitPriceNum,
                currency: item.currency || defaultCurrency,
                imageUrl: item.photoUrl ? sanitizePublicHref(item.photoUrl) : '',
                motifIdx: idx % 6,
                available: item.available,
                stockQty: item.stockQty ?? 0,
                priceOnRequest: Boolean(item.priceOnRequest),
                canAddCart: Boolean(canAddCart && !item.priceOnRequest && item.available),
              })
            );

            return `<article class="k4 rv" data-stagger="${idx % 6}" data-listing-card="true" data-cat="${escapeHtml(filterCat)}" data-price="${unitPriceNum}" data-order="${idx}" data-hay="${escapeHtml(searchHay)}" data-detail-trigger="true" data-detail-payload="${cardDetailJson}" style="cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;gap:14px">
              <div style="display:flex;flex-direction:column;gap:12px">
                <div style="position:relative;height:160px;border-radius:10px;overflow:hidden;background:#0E0B0A">
                  ${mediaHtml}
                  ${
                    badge
                      ? `<span class="atr-badge" style="position:absolute;top:10px;inset-inline-start:10px;background:${escapeHtml(accentHex)};color:${escapeHtml(accentFg)}">${escapeHtml(badge)}</span>`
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
                    ? `<button type="button" class="btn b1 sm" data-detail-stop="true" data-add-cart-id="${escapeHtml(item.id)}" data-add-cart-name="${escapeHtml(title)}" data-add-cart-price="${unitPriceNum}">+ ${escapeHtml(s.addToCart)}</button>`
                    : `<button type="button" class="btn b1 sm gh" data-detail-stop="true" ${item.available ? '' : 'disabled'} data-select-id="${escapeHtml(item.id)}" data-select-title="${escapeHtml(title)}" data-scroll-target="#${escapeHtml(targetFormId)}">${escapeHtml(s.choose)}</button>`
                }
              </div>
            </article>`;
          })
          .join('');

        return sectionWrapper(
          mod,
          `${filterToolbar}<div class="${gridCls}" id="atr-listings-grid" data-listings-mode="${total >= 25 ? 'paginated' : total >= 9 ? 'expandable' : 'standard'}"${total > 100 ? ' data-virtualized-window="true"' : ''}>${cardsHtml}</div><div id="atr-listings-empty" class="atr-empty" hidden style="margin-top:12px">${escapeHtml(s.emptySection)}</div>${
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
            const detailJson = escapeHtml(
              JSON.stringify({
                kind: 'team',
                id: member.id,
                name: member.name,
                role: role || '',
                imageUrl:
                  member.avatarUrl || member.photoUrl
                    ? sanitizePublicHref(member.avatarUrl || member.photoUrl)
                    : '',
                initials,
              })
            );
            return `<article class="k4 rv" data-stagger="${idx % 6}" data-detail-trigger="true" data-detail-payload="${detailJson}" style="cursor:pointer;display:flex;flex-direction:column;gap:12px">
              ${
                member.avatarUrl || member.photoUrl
                  ? `<img src="${escapeHtml(sanitizePublicHref(member.avatarUrl || member.photoUrl))}" alt="${escapeHtml(member.name)}" style="width:64px;height:64px;border-radius:999px;object-fit:cover;border:2px solid ${escapeHtml(accentHex)}" referrerpolicy="no-referrer" />`
                  : `<div style="width:64px;height:64px;border-radius:999px;background:${escapeHtml(accentHex)};color:${escapeHtml(accentFg)};display:flex;align-items:center;justify-content:center;font:700 20px 'Barlow Condensed',sans-serif">${escapeHtml(initials)}</div>`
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
        if (mod.variant === 'property_search') {
          const propBadges = Array.from(
            new Set(
              visibleCatalog
                .map((i) => (lang === 'ar' ? i.badgeAr || i.badgeFr : i.badgeFr) || '')
                .map((b) => b.trim())
                .filter(Boolean)
            )
          );
          const propCatOpts = propBadges
            .map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`)
            .join('');
          return sectionWrapper(
            mod,
            `<form id="atr-prop-search-form" class="k4" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;align-items:end">
              <label class="fl">
                <input type="search" id="atr-prop-search-q" placeholder=" " />
                <span class="atr-fl-label">${escapeHtml(s.searchPlaceholder)}</span>
              </label>
              ${
                propBadges.length > 1
                  ? `<label class="fl">
                      <select id="atr-prop-search-cat" data-filled="true">
                        <option value="ALL">${escapeHtml(s.filterAll)}</option>
                        ${propCatOpts}
                      </select>
                      <span class="atr-fl-label">${escapeHtml(s.categoryLabel)}</span>
                    </label>`
                  : ''
              }
              <label class="fl">
                <select id="atr-prop-search-sort" data-filled="true">
                  <option value="featured">${escapeHtml(s.sortFeatured)}</option>
                  <option value="price_asc">${escapeHtml(s.sortPriceAsc)}</option>
                  <option value="price_desc">${escapeHtml(s.sortPriceDesc)}</option>
                </select>
                <span class="atr-fl-label">${escapeHtml(s.sortFeatured)}</span>
              </label>
              <button type="submit" class="btn b1" style="height:50px">${escapeHtml(s.searchPlaceholder.replace(/\.+$/, '') || s.choose)}</button>
            </form>`
          );
        }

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

        const customPlansForForm = Array.isArray(customSections.plans)
          ? (customSections.plans as PlanEntry[]).slice(0, 4)
          : [];
        const serviceChoiceMap = new Map<string, string>();
        for (const i of visibleCatalog) {
          serviceChoiceMap.set(i.id, lang === 'ar' ? i.titleAr || i.titleFr : i.titleFr);
        }
        for (const p of customPlansForForm) {
          const pid = p.id || p.title;
          if (pid && !serviceChoiceMap.has(pid)) {
            serviceChoiceMap.set(pid, p.title);
          }
        }
        const serviceOptions = Array.from(serviceChoiceMap.entries())
          .map(
            ([id, label]) =>
              `<option value="${escapeHtml(id)}">${escapeHtml(label)}</option>`
          )
          .join('');

        const staffOptions = teamMembers
          .map((m) => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)}</option>`)
          .join('');

        const branchSelectHtml =
          locations.length > 1
            ? `<label class="fl">
                <select name="branchId" id="atr-form-branch" data-filled="true">
                  ${locations
                    .map(
                      (loc) =>
                        `<option value="${escapeHtml(loc.id)}">${escapeHtml(loc.name || loc.labelFr || loc.address || s.branchLabel)}</option>`
                    )
                    .join('')}
                </select>
                <span class="atr-fl-label">${escapeHtml(s.branchLabel)}</span>
              </label>`
            : '';

        const bookingStepHeader = isBookingVariant
          ? `<div style="display:flex;flex-wrap:wrap;gap:8px;padding-bottom:12px;border-bottom:1px solid var(--mod-line,#E4DCD5)" role="tablist" aria-label="${escapeHtml(s.bookingStepLabel)}">
              <button type="button" role="tab" data-step-btn="1" aria-selected="true" style="padding:6px 12px;border-radius:10px;font-size:12px;font-weight:700;text-transform:uppercase;border:1px solid ${escapeHtml(accentHex)};background:${escapeHtml(accentHex)};color:${escapeHtml(accentFg)}">1 · ${escapeHtml(s.stepService)}</button>
              <button type="button" role="tab" data-step-btn="2" aria-selected="false" style="padding:6px 12px;border-radius:10px;font-size:12px;font-weight:700;text-transform:uppercase;border:1px solid var(--mod-line,#E4DCD5);background:transparent;color:var(--mod-fg,#14110F)">2 · ${escapeHtml(s.stepDate)}</button>
              <button type="button" role="tab" data-step-btn="3" aria-selected="false" style="padding:6px 12px;border-radius:10px;font-size:12px;font-weight:700;text-transform:uppercase;border:1px solid var(--mod-line,#E4DCD5);background:transparent;color:var(--mod-fg,#14110F)">3 · ${escapeHtml(s.contact)}</button>
            </div>`
          : '';

        const step1Html = isBookingVariant
          ? `<div data-step-panel="1" style="display:flex;flex-direction:column;gap:14px">
              <div class="atr-g2">
                ${
                  serviceChoiceMap.size > 0
                    ? `<label class="fl">
                        <select name="selectedCatalogItemId" id="atr-form-item" data-filled="true">
                          <option value="">${escapeHtml(s.selectService)}</option>
                          ${serviceOptions}
                        </select>
                        <span class="atr-fl-label">${escapeHtml(s.selectService)}</span>
                      </label>`
                    : ''
                }
                ${branchSelectHtml}
              </div>
            </div>`
          : '';

        const step2Html = isBookingVariant
          ? `<div data-step-panel="2" hidden style="display:none;flex-direction:column;gap:14px">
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
              <div class="atr-g2">
                <label class="fl">
                  <input type="date" name="preferredDate" id="atr-form-date" placeholder=" " />
                  <span class="atr-fl-label">${escapeHtml(s.stepDate)}</span>
                </label>
                <label class="fl">
                  <input type="time" name="preferredTime" id="atr-form-time" placeholder=" " />
                  <span class="atr-fl-label">${escapeHtml(s.stepTime)}</span>
                </label>
              </div>
            </div>`
          : '';

        const contactFieldsHtml = `<div class="atr-g2">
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
              ${!isBookingVariant ? branchSelectHtml : ''}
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
              }`;

        return sectionWrapper(
          mod,
          `<div class="atr-form-grid">
            <form id="atr-public-form" class="k4" data-order-variant="${isOrderVariant ? '1' : '0'}" ${isBookingVariant ? 'data-booking-step="1"' : ''} style="display:flex;flex-direction:column;gap:18px" novalidate>
              <input type="text" name="website_hp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;opacity:0" />
              ${bookingStepHeader}
              ${step1Html}
              ${step2Html}
              ${
                isBookingVariant
                  ? `<div data-step-panel="3" hidden style="display:none;flex-direction:column;gap:16px">${contactFieldsHtml}</div>`
                  : contactFieldsHtml
              }
              <p id="atr-form-error" style="font-size:12.5px;font-weight:600;color:#C23B3B" hidden></p>
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px">
                <p style="font-size:12px;opacity:.75;max-width:420px;line-height:1.5">${escapeHtml(getNeutralPrivacyNotice(lang))}</p>
                <div style="display:flex;align-items:center;gap:8px">
                  ${
                    isBookingVariant
                      ? `<button type="button" id="atr-step-prev" class="btn b1 sm gh" hidden>${escapeHtml(s.previous)}</button>
                         <button type="button" id="atr-step-next" class="btn b1">${escapeHtml(s.next)}</button>`
                      : ''
                  }
                  <button type="submit" id="atr-form-submit" class="btn b1 ldb" ${isBookingVariant ? 'hidden style="display:none"' : ''}>
                    <span class="spn" aria-hidden="true"></span>
                    <svg class="cks" viewBox="0 0 24 24" aria-hidden="true"><polyline points="4 12 10 18 20 6"/></svg>
                    <span class="t">${escapeHtml(pickLoc(lang, { fr: mod.ctaLabelFr, ar: mod.ctaLabelAr, en: mod.ctaLabelEn }) || s.send)}</span>
                  </button>
                </div>
              </div>
            </form>
            <aside class="k4" style="display:flex;flex-direction:column;gap:14px">
              <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:${escapeHtml(accentHex)}">${escapeHtml(isOrderVariant ? s.cartTitle : s.contact)}</div>
              <div id="atr-preselect-banner" style="padding:10px 12px;border-radius:10px;background:var(--site-alt,rgba(128,120,112,.12));border:1px solid var(--mod-line,var(--site-line,#E4DCD5));color:var(--mod-fg,var(--site-fg,#14110F));font-size:13px;font-weight:600" hidden></div>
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
              <figure class="k5 rv" data-stagger="${idx % 6}" data-lightbox-idx="${idx}" data-caption="${escapeHtml(e.caption)}" data-photo="${escapeHtml(e.imageUrl)}" data-motif="${idx % 6}" style="width:100%;height:100%;cursor:pointer;overflow:hidden;border-radius:12px;position:relative">
                ${
                  e.imageUrl
                    ? `<img src="${escapeHtml(e.imageUrl)}" alt="${escapeHtml(e.caption)}" style="width:100%;height:100%;object-fit:cover;display:block" referrerpolicy="no-referrer" />`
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
        const daySpecs: Array<{
          keys: string[];
          fr: string;
          ar: string;
          en: string;
        }> = [
          { keys: ['saturday', 'sat'], fr: 'SAM', ar: 'السبت', en: 'SAT' },
          { keys: ['sunday', 'sun'], fr: 'DIM', ar: 'الأحد', en: 'SUN' },
          { keys: ['monday', 'mon'], fr: 'LUN', ar: 'الإثنين', en: 'MON' },
          { keys: ['tuesday', 'tue'], fr: 'MAR', ar: 'الثلاثاء', en: 'TUE' },
          { keys: ['wednesday', 'wed'], fr: 'MER', ar: 'الأربعاء', en: 'WED' },
          { keys: ['thursday', 'thu'], fr: 'JEU', ar: 'الخميس', en: 'THU' },
          { keys: ['friday', 'fri'], fr: 'VEN', ar: 'الجمعة', en: 'FRI' },
        ];
        const hoursRows =
          customHours.length > 0
            ? customHours
            : daySpecs
                .map((spec) => {
                  const sl = spec.keys
                    .map((k) => settings.hours?.[k])
                    .find(Boolean);
                  if (!sl) return null;
                  return {
                    day: lang === 'ar' ? spec.ar : lang === 'en' ? spec.en : spec.fr,
                    value: sl.closed ? s.closedDay : `${sl.open}–${sl.close}`,
                  };
                })
                .filter((row): row is { day: string; value: string } => Boolean(row));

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

        const pinSwitchersHtml =
          locations.length > 1
            ? `<div style="display:flex;flex-wrap:wrap;gap:6px">${locations
                .map((loc, lIdx) => {
                  const q =
                    Number.isFinite(loc.lat) && Number.isFinite(loc.lng)
                      ? `${loc.lat},${loc.lng}`
                      : loc.address || 'Algiers Algeria';
                  return `<button type="button" data-visit-pin="${escapeHtml(loc.id)}" data-pin-addr="${escapeHtml(loc.formattedAddress || loc.address || loc.addressFr || '')}" data-pin-href="${escapeHtml(buildDirectionsHref(loc))}" data-pin-q="${escapeHtml(q)}" style="padding:4px 10px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid ${lIdx === 0 ? escapeHtml(accentHex) : 'var(--mod-line,#E4DCD5)'};color:${lIdx === 0 ? escapeHtml(accentHex) : 'inherit'}">${escapeHtml(loc.name || loc.labelFr || s.branchLabel)}</button>`;
                })
                .join('')}</div>`
            : '';

        const mapPanelHtml = mapsEmbedKey
          ? `<iframe id="atr-visit-iframe" data-embed-key="${escapeHtml(mapsEmbedKey)}" title="${escapeHtml(activeLoc?.name || bizName)}" width="100%" height="380" style="border:1px solid var(--mod-line,#E4DCD5);border-radius:14px;display:block" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsEmbedKey)}&q=${encodeURIComponent(coordQuery)}"></iframe>`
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
              ${pinSwitchersHtml}
              ${
                activeLoc
                  ? `<div style="display:flex;flex-direction:column;gap:8px;font-size:14px">
                      <div id="atr-visit-addr" style="font-weight:600">${escapeHtml(activeLoc.formattedAddress || activeLoc.address)}</div>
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
              <a id="atr-visit-dir" href="${escapeHtml(dirHref)}" target="_blank" rel="noopener noreferrer" class="btn b1 sm" style="width:100%;text-decoration:none">${escapeHtml(s.directionsCta)}</a>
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
                            `<a href="${escapeHtml(soc.url)}" target="_blank" rel="noopener noreferrer" style="padding:4px 12px;border-radius:8px;font-size:12px;border:1px solid rgba(255,255,255,.22);color:#FBF8F5;text-decoration:none">${escapeHtml(soc.label)}</a>`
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

    var setBookingStepFn = null;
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
        var pOffset = Math.min(28, Math.max(0, y * 0.25));
        px.style.transform = 'translate3d(0,' + pOffset.toFixed(2) + 'px,0)';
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

    /* Nav & Tab underline indicators (RTL/LTR safe via getBoundingClientRect) */
    function positionIndicator(container, activeBtn, indicatorSel){
      var ind = container ? container.querySelector(indicatorSel) : null;
      if (!ind || !activeBtn) return;
      var applyPos = function(){
        var cRect = container.getBoundingClientRect();
        var bRect = activeBtn.getBoundingClientRect();
        if (!bRect.width) return;
        ind.style.width = bRect.width + 'px';
        ind.style.transform = 'translateX(' + (bRect.left - cRect.left) + 'px)';
      };
      applyPos();
      requestAnimationFrame(applyPos);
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

    /* Mobile nav hamburger drawer */
    var mobBtn = document.getElementById('atr-mob-menu-btn');
    var mobDrawer = document.getElementById('atr-mob-drawer');
    var mobIconOpen = document.getElementById('atr-mob-icon-open');
    var mobIconClose = document.getElementById('atr-mob-icon-close');
    function setMobMenuOpen(open){
      if (!mobBtn || !mobDrawer) return;
      mobDrawer.classList.toggle('open', open);
      mobDrawer.hidden = !open;
      mobBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (mobIconOpen) mobIconOpen.style.display = open ? 'none' : '';
      if (mobIconClose) mobIconClose.style.display = open ? '' : 'none';
    }
    if (mobBtn && mobDrawer) {
      mobBtn.addEventListener('click', function(){
        setMobMenuOpen(!mobDrawer.classList.contains('open'));
      });
      mobDrawer.querySelectorAll('button[data-mob-nav-id]').forEach(function(b){
        b.addEventListener('click', function(){
          setMobMenuOpen(false);
          var t = document.getElementById(b.getAttribute('data-mob-nav-id') || '');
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
        setMobMenuOpen(false);
        var itemTitle = el.getAttribute('data-select-title');
        var itemId = el.getAttribute('data-select-id');
        var staff = el.getAttribute('data-select-staff');
        var notes = el.getAttribute('data-select-notes');
        var explicitStep = Number(el.getAttribute('data-select-step') || 0);
        var banner = document.getElementById('atr-preselect-banner');
        if ((itemTitle || staff) && banner) { banner.textContent = itemTitle || staff || ''; banner.hidden = false; }
        var itemSel = document.getElementById('atr-form-item');
        var selVal = itemId || itemTitle;
        if (selVal && itemSel) {
          var hasOpt = Array.prototype.some.call(itemSel.options, function(o){ return o.value === selVal; });
          if (!hasOpt) {
            var newOpt = document.createElement('option');
            newOpt.value = selVal;
            newOpt.textContent = itemTitle || selVal;
            itemSel.appendChild(newOpt);
          }
          itemSel.value = selVal;
        }
        var staffSel = document.getElementById('atr-form-staff');
        if (staff && staffSel) staffSel.value = staff;
        var notesEl = document.getElementById('atr-form-notes');
        if (notes && notesEl) notesEl.value = notes;
        if (setBookingStepFn) {
          if (staff) setBookingStepFn(2);
          else if (explicitStep === 1 || explicitStep === 2 || explicitStep === 3) setBookingStepFn(explicitStep);
        }
        var target = document.querySelector(sel);
        if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      });
    });

    /* Availability calendar day selection -> Form preferredDate + Step 2 */
    var calButtons = Array.prototype.slice.call(document.querySelectorAll('[data-cal-day]'));
    calButtons.forEach(function(btn){
      if (btn.disabled) return;
      btn.addEventListener('click', function(){
        var iso = btn.getAttribute('data-cal-day') || '';
        if (!iso) return;
        calButtons.forEach(function(other){
          if (other.disabled) return;
          other.removeAttribute('data-cal-selected');
          other.style.borderColor = '#8FCB6B';
          other.style.background = '#8FCB6B24';
          other.style.color = 'var(--mod-fg,#14110F)';
        });
        btn.setAttribute('data-cal-selected', 'true');
        btn.style.borderColor = 'var(--a)';
        btn.style.background = 'var(--a)';
        btn.style.color = 'var(--a-fg,#FFFFFF)';
        var dateIn = document.getElementById('atr-form-date');
        if (dateIn) dateIn.value = iso;
        var banner = document.getElementById('atr-preselect-banner');
        if (banner) { banner.textContent = iso; banner.hidden = false; }
        if (setBookingStepFn) setBookingStepFn(2);
        var f = document.getElementById(${JSON.stringify(targetFormId)});
        if (f) f.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      });
    });

    /* Reveal observer (above-the-fold immediate check + low threshold for tall mobile sections + stagger) */
    var reveals = Array.prototype.slice.call(document.querySelectorAll('.rv'));
    function checkRevealEl(el){
      if (!el || el.classList.contains('in')) return true;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      var rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;
      var vh = window.innerHeight || document.documentElement.clientHeight || 720;
      if (rect.top < vh - 12 && rect.bottom > 0) {
        var idx = Number(el.getAttribute('data-stagger') || 0);
        el.style.transitionDelay = Math.min(idx, 5) * 60 + 'ms';
        el.classList.add('in');
        return true;
      }
      return false;
    }
    function scanReveals(){
      reveals.forEach(checkRevealEl);
    }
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
      }, { threshold: 0.05 });
      reveals.forEach(function(el){
        if (!checkRevealEl(el)) io.observe(el);
      });
      requestAnimationFrame(scanReveals);
      window.addEventListener('scroll', scanReveals, { passive: true });
      window.addEventListener('resize', scanReveals, { passive: true });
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
            scanReveals();
          } else if (grp === 'listings') {
            activeListCat = btn.getAttribute('data-cat-filter') || 'ALL';
            currentPage = 1;
            refreshListings();
          }
        });
      });
    });

    /* Plans Monthly / Yearly toggle */
    document.querySelectorAll('[data-plan-billing-toggle="true"]').forEach(function(bar){
      var btns = bar.querySelectorAll('button[data-plan-billing]');
      btns.forEach(function(btn){
        btn.addEventListener('click', function(){
          var cycle = btn.getAttribute('data-plan-billing') || 'monthly';
          btns.forEach(function(b){
            var act = b === btn;
            b.setAttribute('aria-selected', act ? 'true' : 'false');
            b.style.background = act ? 'var(--a)' : 'transparent';
            b.style.color = act ? 'var(--a-fg,#FFFFFF)' : 'var(--mod-fg,#14110F)';
          });
          document.querySelectorAll('[data-plan-price="true"]').forEach(function(pEl){
            var nxt = pEl.getAttribute(cycle === 'yearly' ? 'data-price-yearly' : 'data-price-monthly');
            if (nxt) pEl.textContent = nxt;
          });
        });
      });
    });

    /* Visit multi-pin switcher */
    document.querySelectorAll('[data-visit-pin]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var addr = btn.getAttribute('data-pin-addr') || '';
        var href = btn.getAttribute('data-pin-href') || '';
        var q = btn.getAttribute('data-pin-q') || '';
        var addrEl = document.getElementById('atr-visit-addr');
        var dirEl = document.getElementById('atr-visit-dir');
        var frameEl = document.getElementById('atr-visit-iframe');
        if (addrEl && addr) addrEl.textContent = addr;
        if (dirEl && href) dirEl.setAttribute('href', href);
        if (frameEl && q) {
          var k = frameEl.getAttribute('data-embed-key') || '';
          if (k) frameEl.setAttribute('src', 'https://www.google.com/maps/embed/v1/place?key=' + encodeURIComponent(k) + '&q=' + encodeURIComponent(q));
        }
      });
    });

    var listingCards = Array.prototype.slice.call(document.querySelectorAll('[data-listing-card="true"]'));
    var listGrid = document.getElementById('atr-listings-grid');
    var listSp = (typeof URLSearchParams !== 'undefined') ? new URLSearchParams(window.location.search) : null;
    var activeListCat = (listSp && listSp.get('cat')) || 'ALL';
    var searchTerm = ((listSp && listSp.get('q')) || '').toLowerCase();
    var sortOrder = (listSp && listSp.get('sort')) || 'featured';
    var visibleLimitMed = 12;
    var currentPage = Math.max(1, Number((listSp && listSp.get('page')) || 1) || 1);
    var listSearch = document.getElementById('siteSearchInput');
    var listSort = document.getElementById('atr-listings-sort');
    var showMoreBtn = document.getElementById('atr-listings-showmore');
    var prevBtn = document.getElementById('atr-page-prev');
    var nextBtn = document.getElementById('atr-page-next');
    var pagerInfo = document.getElementById('atr-pager-info');
    var listingEmpty = document.getElementById('atr-listings-empty');
    if (listSearch && searchTerm) listSearch.value = searchTerm;
    if (listSort && sortOrder) listSort.value = sortOrder;

    function syncListingsUrl(){
      if (!window.history || !window.history.replaceState || listingCards.length < 25) return;
      var url = new URL(window.location.href);
      if (searchTerm) url.searchParams.set('q', searchTerm); else url.searchParams.delete('q');
      if (activeListCat !== 'ALL') url.searchParams.set('cat', activeListCat); else url.searchParams.delete('cat');
      if (currentPage > 1) url.searchParams.set('page', String(currentPage)); else url.searchParams.delete('page');
      if (sortOrder !== 'featured') url.searchParams.set('sort', sortOrder); else url.searchParams.delete('sort');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }

    function syncListingTabSelection(){
      var bar = document.querySelector('.k10[data-tab-group="listings"]');
      if (!bar) return;
      var buttons = Array.prototype.slice.call(bar.querySelectorAll('button[data-cat-filter]'));
      var matched = null;
      buttons.forEach(function(b){
        var isAct = (b.getAttribute('data-cat-filter') || 'ALL') === activeListCat;
        b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        if (isAct) matched = b;
      });
      if (matched) positionIndicator(bar, matched, 'i.atr-tab-line');
    }

    function refreshListings(){
      if (!listingCards.length) return;
      var total = listingCards.length;
      var matches = listingCards.filter(function(card){
        var cat = card.getAttribute('data-cat') || '';
        var hay = card.getAttribute('data-hay') || '';
        return (activeListCat === 'ALL' || cat === activeListCat) && (!searchTerm || hay.indexOf(searchTerm) >= 0);
      });
      matches.sort(function(a, b){
        if (sortOrder === 'price_asc') return Number(a.getAttribute('data-price') || 0) - Number(b.getAttribute('data-price') || 0);
        if (sortOrder === 'price_desc') return Number(b.getAttribute('data-price') || 0) - Number(a.getAttribute('data-price') || 0);
        return Number(a.getAttribute('data-order') || 0) - Number(b.getAttribute('data-order') || 0);
      });
      if (listGrid) {
        matches.forEach(function(c){ listGrid.appendChild(c); });
      }
      listingCards.forEach(function(c){ c.style.display = 'none'; });
      var sliceStart = total >= 25 ? (currentPage - 1) * 20 : 0;
      var sliceEnd = total >= 25 ? currentPage * 20 : (total >= 9 && total <= 24 ? visibleLimitMed : matches.length);
      matches.slice(sliceStart, sliceEnd).forEach(function(c){ c.style.display = 'flex'; });
      if (listingEmpty) listingEmpty.hidden = matches.length > 0;
      if (pagerInfo && total >= 25) {
        pagerInfo.textContent = (matches.length ? (sliceStart + 1) : 0) + '–' + Math.min(sliceEnd, matches.length) + ' / ' + matches.length;
      }
      if (showMoreBtn) {
        var remaining = Math.max(0, matches.length - visibleLimitMed);
        showMoreBtn.parentElement.style.display = (total >= 9 && total <= 24 && remaining > 0) ? 'block' : 'none';
        if (remaining > 0) showMoreBtn.textContent = ${JSON.stringify(s.showMore)} + ' (+' + Math.min(8, remaining) + ')';
      }
      syncListingTabSelection();
      scanReveals();
      syncListingsUrl();
    }
    if (listSearch) listSearch.addEventListener('input', function(){ searchTerm = (listSearch.value || '').toLowerCase(); visibleLimitMed = 12; currentPage = 1; refreshListings(); });
    if (listSort) listSort.addEventListener('change', function(){ sortOrder = listSort.value || 'featured'; currentPage = 1; refreshListings(); });
    if (showMoreBtn) showMoreBtn.addEventListener('click', function(){ visibleLimitMed += 8; refreshListings(); });
    if (prevBtn) prevBtn.addEventListener('click', function(){ currentPage = Math.max(1, currentPage - 1); refreshListings(); });
    if (nextBtn) nextBtn.addEventListener('click', function(){ currentPage += 1; refreshListings(); });
    var propSearchForm = document.getElementById('atr-prop-search-form');
    if (propSearchForm) {
      propSearchForm.addEventListener('submit', function(ev){
        ev.preventDefault();
        var pq = document.getElementById('atr-prop-search-q');
        var pcat = document.getElementById('atr-prop-search-cat');
        var psort = document.getElementById('atr-prop-search-sort');
        if (pq) {
          searchTerm = (pq.value || '').toLowerCase();
          if (listSearch) listSearch.value = pq.value || '';
        }
        if (pcat) activeListCat = pcat.value || 'ALL';
        if (psort) {
          sortOrder = psort.value || 'featured';
          if (listSort) listSort.value = sortOrder;
        }
        visibleLimitMed = 12;
        currentPage = 1;
        refreshListings();
        var listingsSec = document.getElementById('listings');
        if (listingsSec) listingsSec.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      });
    }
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
        if (!cart.length) {
          var emp = document.createElement('p');
          emp.style.cssText = 'font-size:13.5px;opacity:.68;padding:36px 0;text-align:center;margin:0';
          emp.textContent = ${JSON.stringify(s.cartEmpty)};
          cartList.appendChild(emp);
        }
        cart.forEach(function(item){
          var row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--site-line,#E4DCD5);font-size:13.5px';
          var leftCol = document.createElement('div');
          leftCol.style.cssText = 'min-width:0;flex:1';
          var nameDiv = document.createElement('div');
          nameDiv.style.cssText = 'font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
          nameDiv.textContent = item.name;
          var priceDiv = document.createElement('div');
          priceDiv.style.cssText = 'font-size:12px;opacity:.75;font-variant-numeric:tabular-nums';
          priceDiv.textContent = String(item.unitPrice * item.qty) + ' ' + ${JSON.stringify(defaultCurrency)};
          leftCol.appendChild(nameDiv);
          leftCol.appendChild(priceDiv);
          var ctrlWrap = document.createElement('div');
          ctrlWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0';
          var btnMinus = document.createElement('button');
          btnMinus.type = 'button';
          btnMinus.textContent = '−';
          btnMinus.style.cssText = 'width:28px;height:28px;border-radius:6px;border:1px solid var(--site-line,#D6CCC2);font-weight:700;color:var(--site-fg,#14110F);background:transparent';
          btnMinus.onclick = function(){
            item.qty -= 1;
            if (item.qty <= 0) cart = cart.filter(function(x){ return x.id !== item.id; });
            syncCartUi();
          };
          var qtySpan = document.createElement('span');
          qtySpan.textContent = String(item.qty);
          qtySpan.style.cssText = 'min-width:18px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums';
          var btnPlus = document.createElement('button');
          btnPlus.type = 'button';
          btnPlus.textContent = '+';
          btnPlus.style.cssText = 'width:28px;height:28px;border-radius:6px;border:1px solid var(--site-line,#D6CCC2);font-weight:700;color:var(--site-fg,#14110F);background:transparent';
          btnPlus.onclick = function(){ item.qty += 1; syncCartUi(); };
          var btnDel = document.createElement('button');
          btnDel.type = 'button';
          btnDel.textContent = '×';
          btnDel.style.cssText = 'width:26px;height:26px;border-radius:6px;color:#C23B3B;font-weight:700;background:transparent';
          btnDel.onclick = function(){ cart = cart.filter(function(x){ return x.id !== item.id; }); syncCartUi(); };
          ctrlWrap.appendChild(btnMinus);
          ctrlWrap.appendChild(qtySpan);
          ctrlWrap.appendChild(btnPlus);
          ctrlWrap.appendChild(btnDel);
          row.appendChild(leftCol);
          row.appendChild(ctrlWrap);
          cartList.appendChild(row);
        });
      }
    }
    syncCartUi();
    function addCatalogQtyToCart(id, name, unitPrice, qty){
      var addQ = Math.max(1, Number(qty) || 1);
      var found = cart.find(function(c){ return c.id === id; });
      if (found) found.qty += addQ; else cart.push({ id: id, name: name, unitPrice: unitPrice, qty: addQ });
      syncCartUi();
      showToast(name + ' ×' + addQ);
    }
    document.querySelectorAll('[data-add-cart-id]').forEach(function(btn){
      btn.addEventListener('click', function(ev){
        ev.stopPropagation();
        var id = btn.getAttribute('data-add-cart-id');
        var name = btn.getAttribute('data-add-cart-name') || '';
        var price = Number(btn.getAttribute('data-add-cart-price') || 0);
        addCatalogQtyToCart(id, name, price, 1);
      });
    });
    var openCartBtn = document.getElementById('atr-open-cart');
    var closeCartBtn = document.getElementById('atr-close-cart');
    var checkoutCartBtn = document.getElementById('atr-cart-checkout');
    function setCartOpen(open){
      if (cartOverlay) {
        cartOverlay.classList.toggle('open', open);
        cartOverlay.setAttribute('aria-hidden', open ? 'false' : 'true');
      }
      if (cartDrawer) cartDrawer.classList.toggle('open', open);
    }
    if (openCartBtn) openCartBtn.addEventListener('click', function(){ setCartOpen(true); });
    if (closeCartBtn) closeCartBtn.addEventListener('click', function(){ setCartOpen(false); });
    if (cartOverlay) cartOverlay.addEventListener('click', function(ev){ if (ev.target === cartOverlay) setCartOpen(false); });
    if (checkoutCartBtn) checkoutCartBtn.addEventListener('click', function(){
      setCartOpen(false);
      var f = document.getElementById(${JSON.stringify(targetFormId)});
      if (f) f.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });

    /* Gallery Lightbox */
    var galleryFigs = Array.prototype.slice.call(document.querySelectorAll('figure[data-lightbox-idx]'));
    var lbOv = document.getElementById('atr-lb-ov');
    var lbDlg = document.getElementById('atr-lb-dialog');
    var lbStage = document.getElementById('atr-lb-stage');
    var lbCap = document.getElementById('atr-lb-cap');
    var lbCount = document.getElementById('atr-lb-count');
    var lbClose = document.getElementById('atr-lb-close');
    var lbPrev = document.getElementById('atr-lb-prev');
    var lbNext = document.getElementById('atr-lb-next');
    var lbIdx = -1;
    function renderLightboxAt(idx){
      if (!galleryFigs.length || !lbOv || !lbDlg || !lbStage) return;
      lbIdx = ((idx % galleryFigs.length) + galleryFigs.length) % galleryFigs.length;
      var fig = galleryFigs[lbIdx];
      var caption = fig.getAttribute('data-caption') || '';
      var photo = fig.getAttribute('data-photo') || '';
      lbStage.innerHTML = '';
      if (photo) {
        var img = document.createElement('img');
        img.src = photo;
        img.alt = caption;
        img.referrerPolicy = 'no-referrer';
        img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block';
        lbStage.appendChild(img);
      } else {
        var art = fig.querySelector('.art');
        if (art) {
          var clone = art.cloneNode(true);
          clone.style.cssText = 'width:100%;height:100%;display:block';
          lbStage.appendChild(clone);
        }
      }
      if (lbCap) lbCap.textContent = caption;
      if (lbCount) lbCount.textContent = (lbIdx + 1) + ' / ' + galleryFigs.length;
      if (lbPrev) lbPrev.style.display = galleryFigs.length > 1 ? 'inline-flex' : 'none';
      if (lbNext) lbNext.style.display = galleryFigs.length > 1 ? 'inline-flex' : 'none';
      lbOv.classList.add('open');
      lbOv.setAttribute('aria-hidden', 'false');
      lbDlg.classList.add('open');
    }
    function closeLightbox(){
      lbIdx = -1;
      if (lbOv) { lbOv.classList.remove('open'); lbOv.setAttribute('aria-hidden', 'true'); }
      if (lbDlg) lbDlg.classList.remove('open');
    }
    galleryFigs.forEach(function(fig, idx){
      fig.addEventListener('click', function(){ renderLightboxAt(idx); });
    });
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lbPrev) lbPrev.addEventListener('click', function(){ renderLightboxAt(lbIdx - 1); });
    if (lbNext) lbNext.addEventListener('click', function(){ renderLightboxAt(lbIdx + 1); });
    if (lbOv) lbOv.addEventListener('click', function(ev){ if (ev.target === lbOv) closeLightbox(); });

    /* Interactive Item / Plan / Slot / Price Row / Team Detail Modal (#itemDetailModal) */
    var dtlOv = document.getElementById('itemDetailModalOverlay');
    var dtlDlg = document.getElementById('itemDetailModal');
    var dtlVis = document.getElementById('atr-dtl-vis');
    var dtlBody = document.getElementById('atr-dtl-body');
    var dtlFoot = document.getElementById('atr-dtl-foot');
    var dtlClose = document.getElementById('atr-dtl-close');
    function closeItemDetailModal(){
      if (dtlOv) { dtlOv.classList.remove('open'); dtlOv.setAttribute('aria-hidden', 'true'); }
      if (dtlDlg) dtlDlg.classList.remove('open');
    }
    function applyFormSelectionAndScroll(opts){
      var banner = document.getElementById('atr-preselect-banner');
      if ((opts.itemTitle || opts.staffName) && banner) {
        banner.textContent = opts.itemTitle || opts.staffName || '';
        banner.hidden = false;
      }
      var itemSel = document.getElementById('atr-form-item');
      var selVal = opts.itemId || opts.itemTitle;
      if (selVal && itemSel) {
        var hasOpt = Array.prototype.some.call(itemSel.options, function(o){ return o.value === selVal; });
        if (!hasOpt) {
          var newOpt = document.createElement('option');
          newOpt.value = selVal;
          newOpt.textContent = opts.itemTitle || selVal;
          itemSel.appendChild(newOpt);
        }
        itemSel.value = selVal;
      }
      var staffSel = document.getElementById('atr-form-staff');
      if (opts.staffName && staffSel) staffSel.value = opts.staffName;
      var notesEl = document.getElementById('atr-form-notes');
      if (opts.notes && notesEl) notesEl.value = opts.notes;
      if (setBookingStepFn && (opts.targetStep === 1 || opts.targetStep === 2 || opts.targetStep === 3)) {
        setBookingStepFn(opts.targetStep);
      }
      var target = document.getElementById(${JSON.stringify(targetFormId)});
      if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
    function openItemDetailModal(triggerEl){
      if (!dtlOv || !dtlDlg || !dtlVis || !dtlBody || !dtlFoot) return;
      var raw = triggerEl.getAttribute('data-detail-payload');
      if (!raw) return;
      var payload = null;
      try { payload = JSON.parse(raw); } catch (err) { void err; return; }
      if (!payload || !payload.kind) return;
      var dtlQty = 1;
      dtlVis.innerHTML = '';
      dtlVis.style.display = 'block';
      dtlBody.innerHTML = '';
      dtlFoot.innerHTML = '';

      if (payload.kind === 'team') {
        dtlVis.style.display = 'none';
        var teamHead = document.createElement('div');
        teamHead.style.cssText = 'display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:1px solid var(--site-line,#E4DCD5)';
        if (payload.imageUrl) {
          var av = document.createElement('img');
          av.src = payload.imageUrl;
          av.alt = payload.name || '';
          av.referrerPolicy = 'no-referrer';
          av.style.cssText = 'width:76px;height:76px;border-radius:999px;object-fit:cover;border:2px solid var(--a);flex-shrink:0';
          teamHead.appendChild(av);
        } else {
          var initBox = document.createElement('div');
          initBox.style.cssText = 'width:76px;height:76px;border-radius:999px;background:var(--a);color:var(--a-fg,#fff);display:flex;align-items:center;justify-content:center;font:700 24px ' + ${JSON.stringify(headingFont)} + ';flex-shrink:0';
          initBox.textContent = payload.initials || '';
          teamHead.appendChild(initBox);
        }
        var metaCol = document.createElement('div');
        var roleEyebrow = document.createElement('div');
        roleEyebrow.style.cssText = 'font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;opacity:.7';
        roleEyebrow.textContent = ${JSON.stringify(s.stepStaff)};
        var nameEl = document.createElement('h3');
        nameEl.style.cssText = 'font:700 24px/1.15 ' + ${JSON.stringify(headingFont)} + ';text-transform:uppercase;margin:4px 0 0';
        nameEl.textContent = payload.name || '';
        metaCol.appendChild(roleEyebrow);
        metaCol.appendChild(nameEl);
        if (payload.role) {
          var roleP = document.createElement('p');
          roleP.style.cssText = 'font-size:14px;opacity:.78;margin:4px 0 0';
          roleP.textContent = payload.role;
          metaCol.appendChild(roleP);
        }
        teamHead.appendChild(metaCol);
        dtlBody.appendChild(teamHead);
        var bioP = document.createElement('p');
        bioP.style.cssText = 'font-size:14px;opacity:.82;line-height:1.6;margin:0';
        bioP.textContent = ${JSON.stringify(s.bookWithSpecialist)};
        dtlBody.appendChild(bioP);
      } else {
        if (payload.imageUrl) {
          dtlVis.style.height = '192px';
          var heroImg = document.createElement('img');
          heroImg.src = payload.imageUrl;
          heroImg.alt = payload.title || payload.activity || '';
          heroImg.referrerPolicy = 'no-referrer';
          dtlVis.appendChild(heroImg);
        } else {
          var srcArt = triggerEl.querySelector('.art');
          if (srcArt) {
            dtlVis.style.height = '192px';
            var artClone = srcArt.cloneNode(true);
            artClone.style.cssText = 'width:100%;height:100%;display:block';
            dtlVis.appendChild(artClone);
          } else {
            dtlVis.style.height = '72px';
            dtlVis.style.background = 'linear-gradient(135deg, #17130F 0%, var(--a) 160%)';
          }
        }
        var scrim = document.createElement('div');
        scrim.style.cssText = 'pointer-events:none;position:absolute;inset:0;background:linear-gradient(180deg,rgba(14,11,10,.45) 0%,rgba(14,11,10,.06) 55%,rgba(14,11,10,.55) 100%)';
        dtlVis.appendChild(scrim);
        if (payload.badge) {
          var bdg = document.createElement('span');
          bdg.className = 'atr-badge';
          bdg.style.cssText = 'position:absolute;bottom:12px;inset-inline-start:16px;background:var(--a);color:var(--a-fg,#fff)';
          bdg.textContent = payload.badge;
          dtlVis.appendChild(bdg);
        }

        if (payload.kind === 'slot') {
          var slotTop = document.createElement('div');
          slotTop.style.cssText = 'display:flex;justify-content:space-between;font-size:12px;font-weight:700;text-transform:uppercase';
          var dSpan = document.createElement('span');
          dSpan.style.color = 'var(--a)';
          dSpan.textContent = payload.day || '';
          var tSpan = document.createElement('span');
          tSpan.style.cssText = 'font-variant-numeric:tabular-nums;opacity:.8';
          tSpan.textContent = payload.time || '';
          slotTop.appendChild(dSpan);
          slotTop.appendChild(tSpan);
          dtlBody.appendChild(slotTop);
          var actH = document.createElement('h3');
          actH.style.cssText = 'font:700 24px/1.15 ' + ${JSON.stringify(headingFont)} + ';text-transform:uppercase;margin:0';
          actH.textContent = payload.activity || '';
          dtlBody.appendChild(actH);
          if (payload.coach) {
            var coachP = document.createElement('p');
            coachP.style.cssText = 'font-size:14px;opacity:.82;margin:0';
            coachP.textContent = ${JSON.stringify(s.stepStaff)} + ': ' + payload.coach;
            dtlBody.appendChild(coachP);
          }
        } else {
          var headRow = document.createElement('div');
          headRow.style.cssText = 'display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px';
          var h3 = document.createElement('h3');
          h3.style.cssText = 'font:700 24px/1.15 ' + ${JSON.stringify(headingFont)} + ';text-transform:uppercase;margin:0';
          h3.textContent = payload.title || '';
          headRow.appendChild(h3);

          var activePlanPrice = payload.priceLabel || '';
          var activeCycleLabel = '';
          if (payload.kind === 'plan') {
            var yearlyBtn = document.querySelector('[data-plan-billing-toggle="true"] [data-plan-billing="yearly"]');
            var isYearly = yearlyBtn && yearlyBtn.getAttribute('aria-selected') === 'true';
            activePlanPrice = (isYearly ? payload.priceYearly : payload.priceMonthly) || '';
            activeCycleLabel = isYearly ? ${JSON.stringify(s.yearlyLabel)} : ${JSON.stringify(s.monthlyLabel)};
          }
          if (activePlanPrice) {
            var pEl = document.createElement('div');
            pEl.style.cssText = 'font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--a);flex-shrink:0';
            pEl.textContent = activePlanPrice;
            headRow.appendChild(pEl);
          }
          dtlBody.appendChild(headRow);

          if (payload.kind === 'listing') {
            var availEl = document.createElement('div');
            availEl.style.cssText = 'font-size:12px;font-weight:600;opacity:.78';
            availEl.textContent = (payload.available ? ${JSON.stringify(s.availableNow)} : ${JSON.stringify(s.unavailableNow)}) + (payload.stockQty > 0 && payload.available ? ' · ' + payload.stockQty : '');
            dtlBody.appendChild(availEl);
          }
          if (payload.description) {
            var descP = document.createElement('p');
            descP.style.cssText = 'font-size:14px;line-height:1.6;opacity:.86;margin:0;white-space:pre-line';
            descP.textContent = payload.description;
            dtlBody.appendChild(descP);
          }
          if (payload.kind === 'plan' && Array.isArray(payload.perks) && payload.perks.length) {
            var ul = document.createElement('ul');
            ul.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding-top:10px;border-top:1px solid var(--site-line,#E4DCD5);font-size:14px;margin:0;list-style:none';
            payload.perks.forEach(function(pk){
              var li = document.createElement('li');
              li.textContent = '✓ ' + pk;
              ul.appendChild(li);
            });
            dtlBody.appendChild(ul);
          }
          if (payload.kind === 'price_row' && Array.isArray(payload.tiers) && payload.tiers.length) {
            var tTitle = document.createElement('div');
            tTitle.style.cssText = 'font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;opacity:.7;padding-top:8px;border-top:1px solid var(--site-line,#E4DCD5)';
            tTitle.textContent = ${JSON.stringify(s.volumeTiersTitle)};
            dtlBody.appendChild(tTitle);
            var tGrid = document.createElement('div');
            tGrid.className = 'atr-tiers-grid';
            payload.tiers.forEach(function(tier){
              var card = document.createElement('div');
              card.style.cssText = 'padding:10px;border-radius:10px;border:1px solid var(--site-line,#E4DCD5);background:var(--site-alt,#F4EDE5);text-align:center';
              var tl = document.createElement('div');
              tl.style.cssText = 'font-size:11.5px;font-weight:700;opacity:.75';
              tl.textContent = tier.label;
              var tp = document.createElement('div');
              tp.style.cssText = 'font-size:13.5px;font-weight:700;color:var(--a);margin-top:4px;font-variant-numeric:tabular-nums';
              tp.textContent = tier.price;
              card.appendChild(tl);
              card.appendChild(tp);
              tGrid.appendChild(card);
            });
            dtlBody.appendChild(tGrid);
          }
          payload._activeCycleLabel = activeCycleLabel;
        }
      }

      var showStepper = payload.kind === 'listing' && payload.canAddCart && payload.available && !payload.priceOnRequest;
      if (showStepper) {
        var stepWrap = document.createElement('div');
        stepWrap.style.cssText = 'display:flex;align-items:center;gap:10px';
        var qLbl = document.createElement('span');
        qLbl.style.cssText = 'font-size:12px;font-weight:600;opacity:.75';
        qLbl.textContent = ${JSON.stringify(s.quantityLabel)};
        var qBox = document.createElement('div');
        qBox.className = 'atr-qty-box';
        var qMinus = document.createElement('button');
        qMinus.type = 'button';
        qMinus.className = 'atr-qty-btn';
        qMinus.textContent = '−';
        var qVal = document.createElement('span');
        qVal.style.cssText = 'min-width:30px;text-align:center;font-size:14px;font-weight:700;font-variant-numeric:tabular-nums';
        qVal.textContent = '1';
        var qPlus = document.createElement('button');
        qPlus.type = 'button';
        qPlus.className = 'atr-qty-btn';
        qPlus.textContent = '+';
        var qSum = document.createElement('span');
        qSum.style.cssText = 'font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums;opacity:.82';
        function syncModalQty(){
          qVal.textContent = String(dtlQty);
          qSum.textContent = String((Number(payload.unitPriceNum) || 0) * dtlQty) + ' ' + (payload.currency || ${JSON.stringify(defaultCurrency)});
        }
        qMinus.onclick = function(){ dtlQty = Math.max(1, dtlQty - 1); syncModalQty(); };
        qPlus.onclick = function(){ dtlQty = Math.min(99, dtlQty + 1); syncModalQty(); };
        syncModalQty();
        qBox.appendChild(qMinus);
        qBox.appendChild(qVal);
        qBox.appendChild(qPlus);
        stepWrap.appendChild(qLbl);
        stepWrap.appendChild(qBox);
        stepWrap.appendChild(qSum);
        dtlFoot.appendChild(stepWrap);
      } else {
        dtlFoot.appendChild(document.createElement('span'));
      }

      var actBtns = document.createElement('div');
      actBtns.style.cssText = 'display:flex;align-items:center;gap:8px;margin-inline-start:auto';
      var cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn sm gh';
      cancelBtn.textContent = ${JSON.stringify(s.close)};
      cancelBtn.onclick = closeItemDetailModal;
      var okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'btn b1 sm';
      if (payload.kind === 'listing' && !payload.available) okBtn.disabled = true;
      okBtn.textContent = showStepper
        ? ${JSON.stringify(s.addToCart)}
        : (payload.kind === 'team' ? ${JSON.stringify(s.bookWithSpecialist)} : ${JSON.stringify(s.selectAndContinue)});
      okBtn.onclick = function(){
        if (showStepper) {
          addCatalogQtyToCart(payload.id, payload.title || '', Number(payload.unitPriceNum) || 0, dtlQty);
          closeItemDetailModal();
          return;
        }
        closeItemDetailModal();
        if (payload.kind === 'team') {
          applyFormSelectionAndScroll({ staffName: payload.name, targetStep: 2 });
        } else if (payload.kind === 'slot') {
          applyFormSelectionAndScroll({
            notes: (payload.day || '') + ' · ' + (payload.time || '') + ' — ' + (payload.activity || ''),
            staffName: payload.coach || undefined,
            targetStep: 2
          });
        } else if (payload.kind === 'plan') {
          var cyc = payload._activeCycleLabel ? ' (' + payload._activeCycleLabel + ')' : '';
          applyFormSelectionAndScroll({ itemId: payload.id, itemTitle: (payload.title || '') + cyc, targetStep: 1 });
        } else {
          applyFormSelectionAndScroll({ itemId: payload.id, itemTitle: payload.title, targetStep: 1 });
        }
      };
      actBtns.appendChild(cancelBtn);
      actBtns.appendChild(okBtn);
      dtlFoot.appendChild(actBtns);

      dtlOv.classList.add('open');
      dtlOv.setAttribute('aria-hidden', 'false');
      dtlDlg.classList.add('open');
    }
    document.querySelectorAll('[data-detail-trigger="true"]').forEach(function(el){
      el.addEventListener('click', function(ev){
        if (ev.target && ev.target.closest && ev.target.closest('[data-detail-stop="true"]')) return;
        openItemDetailModal(el);
      });
    });
    if (dtlClose) dtlClose.addEventListener('click', closeItemDetailModal);
    if (dtlOv) dtlOv.addEventListener('click', function(ev){ if (ev.target === dtlOv) closeItemDetailModal(); });

    /* Confirmation modal & Public Form submit (+ 3-step booking flow) */
    var confOv = document.getElementById('atr-confirm-ov');
    var confMd = document.getElementById('atr-confirm-md');
    var confRef = document.getElementById('atr-confirm-ref');
    var confClose = document.getElementById('atr-confirm-close');
    function closeConfirmModal(){
      if (confOv) confOv.classList.remove('open');
      if (confMd) confMd.classList.remove('open');
    }
    if (confClose) confClose.addEventListener('click', closeConfirmModal);
    if (confOv) confOv.addEventListener('click', function(ev){ if (ev.target === confOv) closeConfirmModal(); });

    document.addEventListener('keydown', function(ev){
      if (ev.key === 'Escape') {
        setMobMenuOpen(false);
        setCartOpen(false);
        closeLightbox();
        closeItemDetailModal();
        closeConfirmModal();
      } else if (lbIdx >= 0 && ev.key === 'ArrowLeft') {
        renderLightboxAt(lbIdx - 1);
      } else if (lbIdx >= 0 && ev.key === 'ArrowRight') {
        renderLightboxAt(lbIdx + 1);
      }
    });

    /* Voucher verification */
    var voucherBtn = document.getElementById('atr-voucher-btn');
    var voucherIn = document.getElementById('atr-voucher-input');
    var voucherMsg = document.getElementById('atr-voucher-msg');
    if (voucherBtn && voucherIn) {
      voucherBtn.addEventListener('click', function(){
        var code = (voucherIn.value || '').trim();
        if (!code) return;
        var subTotalCentimes = cart.reduce(function(s, i){ return s + i.unitPrice * i.qty * 100; }, 0);
        fetch('/api/public/sites/' + encodeURIComponent(slug) + '/validate-voucher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: code, subtotalCentimes: subTotalCentimes })
        }).then(function(r){ return r.json(); }).then(function(d){
          if (!voucherMsg) return;
          voucherMsg.hidden = false;
          if (d && d.ok) {
            var discDzd = d.discountCentimes ? Math.round(d.discountCentimes / 100) : 0;
            voucherMsg.style.color = '#15803D';
            voucherMsg.textContent = (discDzd > 0 ? '-' + discDzd + ' DZD' : 'OK');
          } else {
            voucherMsg.style.color = '#C23B3B';
            voucherMsg.textContent = (d && d.error) ? d.error : 'Invalid code';
          }
        }).catch(function(err){
          if (voucherMsg) {
            voucherMsg.hidden = false;
            voucherMsg.style.color = '#C23B3B';
            voucherMsg.textContent = String(err && err.message ? err.message : 'Error');
          }
        });
      });
    }

    var form = document.getElementById('atr-public-form');
    if (form) {
      var stepCur = form.hasAttribute('data-booking-step') ? 1 : 0;
      var stepPrev = document.getElementById('atr-step-prev');
      var stepNext = document.getElementById('atr-step-next');
      var submitBtnEl = document.getElementById('atr-form-submit');
      function setBookingStep(n){
        if (!stepCur) return;
        stepCur = Math.max(1, Math.min(3, n));
        form.setAttribute('data-booking-step', String(stepCur));
        form.querySelectorAll('[data-step-btn]').forEach(function(b){
          var act = Number(b.getAttribute('data-step-btn')) === stepCur;
          b.setAttribute('aria-selected', act ? 'true' : 'false');
          b.style.background = act ? 'var(--a)' : 'transparent';
          b.style.color = act ? 'var(--a-fg,#FFFFFF)' : 'var(--mod-fg,#14110F)';
          b.style.borderColor = act ? 'var(--a)' : 'var(--mod-line,#E4DCD5)';
        });
        form.querySelectorAll('[data-step-panel]').forEach(function(p){
          var show = Number(p.getAttribute('data-step-panel')) === stepCur;
          p.hidden = !show;
          p.style.display = show ? 'flex' : 'none';
        });
        if (stepPrev) stepPrev.hidden = stepCur <= 1;
        if (stepNext) stepNext.hidden = stepCur >= 3;
        if (submitBtnEl) { submitBtnEl.hidden = stepCur < 3; submitBtnEl.style.display = stepCur < 3 ? 'none' : ''; }
      }
      setBookingStepFn = setBookingStep;
      if (stepCur) {
        form.querySelectorAll('[data-step-btn]').forEach(function(b){
          b.addEventListener('click', function(){ setBookingStep(Number(b.getAttribute('data-step-btn') || 1)); });
        });
        if (stepPrev) stepPrev.addEventListener('click', function(){ setBookingStep(stepCur - 1); });
        if (stepNext) stepNext.addEventListener('click', function(){ setBookingStep(stepCur + 1); });
        setBookingStep(1);
      }

      form.addEventListener('submit', function(ev){
        ev.preventDefault();
        if (stepCur && stepCur < 3) { setBookingStep(stepCur + 1); return; }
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
        var branchSel = document.getElementById('atr-form-branch');
        var branchName = branchSel && branchSel.selectedOptions && branchSel.selectedOptions[0] ? branchSel.selectedOptions[0].text : undefined;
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
            preferredTime: fd.get('preferredTime') || undefined,
            preferredStaffName: fd.get('preferredStaffName') || undefined,
            notes: fd.get('notes') || '',
            voucherCode: fd.get('voucherCode') || undefined,
            extra: fd.get('branchId') ? { branchId: String(fd.get('branchId')), branchName: branchName || '' } : undefined,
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
  <div id="atrium-site-root" data-atrium-site="true" data-category="${escapeHtml(category)}" data-bg-treatment="${escapeHtml(globalBackground)}" dir="${dir}" style="background:${escapeHtml(globalPreset.backgroundCss || globalPreset.surfaceBg)};--a:${escapeHtml(accentHex)};--a-fg:${escapeHtml(accentFg)};--site-bg:${escapeHtml(globalPreset.surfaceBg)};--site-alt:${escapeHtml(globalPreset.surfaceAlt)};--site-card:${escapeHtml(globalPreset.cardBg)};--site-fg:${escapeHtml(globalPreset.inkPrimary)};--site-line:${escapeHtml(globalPreset.lineColor)};--site-header-bg:${escapeHtml(globalPreset.headerBg)}">
    <div class="sr-only" aria-hidden="true">${getReferenceSymbolSheet()}</div>
    ${visibleCatalog.length < 4 ? '<input type="search" id="siteSearchInput" class="sr-only" aria-hidden="true" tabindex="-1" />' : ''}
    ${modulesHtml}
    <div id="atr-cart-overlay" class="ov" aria-hidden="true">
      <div id="atr-cart-drawer" class="md2 dr" role="dialog" aria-label="${escapeHtml(s.cartTitle)}">
        <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;border-bottom:1px solid var(--site-line,#E4DCD5)">
          <strong style="font:700 20px ${headingFont}">${escapeHtml(s.cartTitle)}</strong>
          <button type="button" id="atr-close-cart" class="btn sm gh" style="border-radius:8px">${escapeHtml(s.close)}</button>
        </div>
        <div id="atr-cart-items" style="flex:1;overflow-y:auto"></div>
        <div style="display:flex;flex-direction:column;gap:8px;padding-top:12px;border-top:1px solid var(--site-line,#E4DCD5)">
          <div style="display:flex;justify-content:space-between;font-weight:700"><span>${escapeHtml(s.subtotal)}</span><span id="atr-cart-subtotal" style="font-variant-numeric:tabular-nums">0</span></div>
          <div style="display:flex;justify-content:space-between;font-size:12.5px;opacity:.75"><span>${escapeHtml(s.deliveryFee)}</span><span>${defaultDeliveryFeeDisplay > 0 ? escapeHtml(formatMoney(defaultDeliveryFeeDisplay, defaultCurrency, lang)) : escapeHtml(s.freeDelivery)}</span></div>
          <button type="button" id="atr-cart-checkout" class="btn b1" style="margin-top:4px">${escapeHtml(s.checkout)}</button>
        </div>
      </div>
    </div>
    <div id="atr-lb-ov" class="ov" aria-hidden="true">
      <div id="atr-lb-dialog" class="md2 lbx" role="dialog" aria-modal="true" aria-label="${escapeHtml(s.close)}">
        <button type="button" id="atr-lb-close" aria-label="${escapeHtml(s.close)}" style="position:absolute;top:12px;inset-inline-end:12px;z-index:10;width:36px;height:36px;border-radius:10px;background:rgba(14,11,10,.8);border:1px solid rgba(255,255,255,.25);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:20px;line-height:1">×</button>
        <button type="button" id="atr-lb-prev" aria-label="${escapeHtml(s.previous)}" style="position:absolute;top:50%;inset-inline-start:12px;transform:translateY(-50%);z-index:10;width:38px;height:38px;border-radius:10px;background:rgba(14,11,10,.8);border:1px solid rgba(255,255,255,.25);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:18px;line-height:1">${isRtl ? '›' : '‹'}</button>
        <button type="button" id="atr-lb-next" aria-label="${escapeHtml(s.next)}" style="position:absolute;top:50%;inset-inline-end:12px;transform:translateY(-50%);z-index:10;width:38px;height:38px;border-radius:10px;background:rgba(14,11,10,.8);border:1px solid rgba(255,255,255,.25);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:18px;line-height:1">${isRtl ? '‹' : '›'}</button>
        <div id="atr-lb-stage" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0E0B0A"></div>
        <div id="atr-lb-bar" style="position:absolute;left:0;right:0;bottom:0;padding:12px 16px;background:linear-gradient(to top,rgba(10,8,7,.88),transparent);color:#fff;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:13.5px">
          <span id="atr-lb-cap" style="font-weight:500"></span>
          <span id="atr-lb-count" style="font-size:11.5px;opacity:.75;font-variant-numeric:tabular-nums"></span>
        </div>
      </div>
    </div>
    <div id="itemDetailModalOverlay" class="ov" role="dialog" aria-modal="true" aria-hidden="true">
      <div id="itemDetailModal" class="md2 dtl relative">
        <button type="button" id="atr-dtl-close" aria-label="${escapeHtml(s.close)}" style="position:absolute;top:12px;inset-inline-end:12px;z-index:20;width:36px;height:36px;border-radius:10px;background:rgba(14,11,10,.8);border:1px solid rgba(255,255,255,.25);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:20px;line-height:1">×</button>
        <div class="atr-dtl-wrap">
          <div id="atr-dtl-vis" class="atr-dtl-vis"></div>
          <div id="atr-dtl-body" class="atr-dtl-body"></div>
          <div id="atr-dtl-foot" class="atr-dtl-foot"></div>
        </div>
      </div>
    </div>
    <div id="atr-confirm-ov" class="ov">
      <div id="atr-confirm-md" class="md2" role="dialog" aria-modal="true" aria-label="${escapeHtml(s.submissionSuccessTitle)}">
        <svg class="okc" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" /><path d="M25 41 L36 52 L56 30" /></svg>
        <h3 style="font:700 28px ${headingFont};margin:0">${escapeHtml(s.submissionSuccessTitle)}</h3>
        <p style="font-size:14px;opacity:.78;margin:0">${escapeHtml(s.submissionSuccessBody)}</p>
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
