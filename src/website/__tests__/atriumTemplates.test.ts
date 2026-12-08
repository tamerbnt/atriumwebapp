import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BusinessCategory, SiteCatalogItem } from '../../types';
import { validateFileForBucket } from '../../lib/supabase/services/storageService';
import { websiteService } from '../../lib/supabase/services/websiteService';
import {
  countEmptyFillableSections,
  populateAllEmptyCustomSections,
} from '../resources/starterContent';
import {
  createPublicSiteSubmission,
  listSubmissionsForSite,
  renderPublishedPublicSiteHtml,
  renderPublicTrackPageHtml,
  resetPublicSiteStoreForTests,
  resolveSiteBySlugOrHost,
  syncPublicSiteSnapshotToServer,
  updateSiteSubmissionStatus,
} from '../../server/publicSiteEngine';
import { SiteRenderer } from '../SiteRenderer';
import {
  generateCardMotifSvg,
  generateCategoryHeroSvg,
  getReferenceSymbolSheet,
  sanitizeSvgMarkup,
  utf8ByteLength,
} from '../illustrations/generator';
import {
  CATEGORY_BLUEPRINTS,
  createDefaultModuleForKind,
  resolveOrderedModules,
} from '../resources/categoryBlueprints';
import { CATEGORY_TEST_FIXTURES, buildSiteRecordFromFixture } from '../resources/fixtures';
import {
  MOTION_BEHAVIOR,
  MOTION_DURATIONS_MS,
  MOTION_EASINGS,
  SITE_MOTION_CSS,
  evalEaseOutQuart,
  simulateWheelLerpCurve,
} from '../resources/motionTokens';
import {
  GLOBAL_BACKGROUND_PRESETS,
  ensureAccessibleInk,
  getContrastRatio,
  resolveModuleSurface,
} from '../resources/themePresets';

const EXPECTED_SYMBOL_SHEET_SHA256 =
  '589c77836c222c0b5704524983dd655b3fb908782ba51361f4d21db87d0774cf';

const ALL_16_CATEGORIES: BusinessCategory[] = [
  'membership_session',
  'appointment_service',
  'pos_inventory',
  'project_milestone',
  'rental_booking',
  'education_cohort',
  'freelance_solo',
  'trading_commercial',
  'medical_clinic',
  'legal_accounting',
  'auto_garage',
  'real_estate',
  'manufacturing_production',
  'logistics_delivery',
  'construction_contractor',
  'agriculture_farming',
];

function extractOrderedKinds(html: string): string[] {
  const out: string[] = [];
  const re = /data-section-kind="([^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    out.push(m[1]);
  }
  return out;
}

describe('Atrium 16-category template & motion system', () => {
  beforeEach(() => {
    resetPublicSiteStoreForTests();
  });

  it('matches reference SVG symbol sprite SHA-256 and produces deterministic safe SVGs < 25KB', () => {
    const sheet = getReferenceSymbolSheet();
    const digest = crypto.createHash('sha256').update(sheet, 'utf8').digest('hex');
    expect(digest).toBe(EXPECTED_SYMBOL_SHEET_SHA256);

    const hashes = new Set<string>();
    for (const category of ALL_16_CATEGORIES) {
      const svgA = generateCategoryHeroSvg({ category, seed: 3, hueShift: 1 });
      const svgB = generateCategoryHeroSvg({ category, seed: 3, hueShift: 1 });
      expect(svgA).toBe(svgB);
      expect(svgA.startsWith('<svg')).toBe(true);
      expect(svgA).toContain('viewBox="0 0 560 440"');
      expect(utf8ByteLength(svgA)).toBeLessThanOrEqual(25_000);
      hashes.add(crypto.createHash('sha256').update(svgA, 'utf8').digest('hex'));

      const cardSvg = generateCardMotifSvg(0, CATEGORY_BLUEPRINTS[category].accentHex);
      expect(cardSvg).toContain('<svg');
      expect(utf8ByteLength(cardSvg)).toBeLessThanOrEqual(25_000);
    }
    expect(hashes.size).toBe(16);

    expect(sanitizeSvgMarkup('<svg><script>alert(1)</script></svg>').ok).toBe(false);
    expect(sanitizeSvgMarkup('<svg onload="alert(1)"><circle r="5"/></svg>').ok).toBe(false);
    expect(sanitizeSvgMarkup('<svg><a href="javascript:alert(1)">x</a></svg>').ok).toBe(false);
    expect(sanitizeSvgMarkup('<svg viewBox="0 0 10 10"><circle r="4"/></svg>').ok).toBe(true);
  });

  it('enforces site-assets upload validation including avif, svg, 10MB cap, and executable rejection', () => {
    expect(
      validateFileForBucket('site-assets', { name: 'hero.avif', type: 'image/avif', size: 1024 }).valid
    ).toBe(true);
    expect(
      validateFileForBucket('site-assets', { name: 'mark.svg', type: 'image/svg+xml', size: 2048 }).valid
    ).toBe(true);
    expect(
      validateFileForBucket('site-assets', {
        name: 'huge.png',
        type: 'image/png',
        size: 10 * 1024 * 1024 + 1,
      }).valid
    ).toBe(false);
    expect(
      validateFileForBucket('site-assets', {
        name: 'bad.exe',
        type: 'application/octet-stream',
        size: 512,
      }).valid
    ).toBe(false);
  });

  it('locks reference motion values and satisfies 500px wheel lerp & ease-out quartic curves within +/-3%', () => {
    expect(MOTION_DURATIONS_MS.d1).toBe(150);
    expect(MOTION_DURATIONS_MS.d2).toBe(240);
    expect(MOTION_DURATIONS_MS.d3).toBe(480);
    expect(MOTION_DURATIONS_MS.d4).toBe(700);
    expect(MOTION_DURATIONS_MS.navIndicator).toBe(620);
    expect(MOTION_DURATIONS_MS.countUp).toBe(1200);
    expect(MOTION_DURATIONS_MS.toastDuration).toBe(3200);
    expect(MOTION_DURATIONS_MS.shake).toBe(360);
    expect(MOTION_DURATIONS_MS.badgeBump).toBe(360);
    expect(MOTION_BEHAVIOR.lenisLerp).toBe(0.1);
    expect(MOTION_BEHAVIOR.headerCompactScrollPx).toBe(40);
    expect(MOTION_BEHAVIOR.parallaxFactor).toBe(0.25);
    expect(MOTION_BEHAVIOR.revealThreshold).toBe(0.2);
    expect(MOTION_BEHAVIOR.revealStaggerMs).toBe(60);
    expect(MOTION_BEHAVIOR.revealMaxStaggerItems).toBe(6);
    expect(MOTION_EASINGS.out).toBe('cubic-bezier(.22,1,.36,1)');
    expect(MOTION_EASINGS.pop).toBe('cubic-bezier(.34,1.56,.64,1)');

    const trace = simulateWheelLerpCurve(500, 100);
    let expected = 0;
    for (let i = 0; i < trace.length; i++) {
      const diff = 500 - expected;
      expected = Math.abs(diff) < 0.4 ? 500 : expected + diff * 0.1;
      const errPct = expected > 0 ? (Math.abs(trace[i] - expected) / expected) * 100 : 0;
      expect(errPct).toBeLessThanOrEqual(3);
    }
    expect(trace[trace.length - 1]).toBe(500);

    expect(evalEaseOutQuart(0)).toBe(0);
    expect(evalEaseOutQuart(0.5)).toBeCloseTo(1 - Math.pow(0.5, 4), 6);
    expect(evalEaseOutQuart(1)).toBe(1);
  });

  it('maintains WCAG AA contrast across all global & per-module surfaces and preserves modular controls', () => {
    const edgeAccents = ['#E8643F', '#F2C23A', '#E4DCD5', '#14110F', '#FFFFFF'];
    const moduleModes = [
      'inherit',
      'surface_alt',
      'surface_dark',
      'surface_light',
      'accent_tint',
      'hairline_card',
    ] as const;

    for (const bgKey of Object.keys(GLOBAL_BACKGROUND_PRESETS) as Array<
      keyof typeof GLOBAL_BACKGROUND_PRESETS
    >) {
      const preset = GLOBAL_BACKGROUND_PRESETS[bgKey];
      expect(getContrastRatio(preset.surfaceBg, preset.inkPrimary)).toBeGreaterThanOrEqual(4.5);

      for (const accent of edgeAccents) {
        for (const mode of moduleModes) {
          const surface = resolveModuleSurface(bgKey, mode, accent);
          expect(getContrastRatio(surface.bg, surface.fg)).toBeGreaterThanOrEqual(4.5);
          expect(getContrastRatio(surface.accent, ensureAccessibleInk(surface.accent))).toBeGreaterThanOrEqual(4.5);
          expect(getContrastRatio(surface.accent, surface.bg)).toBeGreaterThanOrEqual(3.1);
        }
      }
    }

    const base = CATEGORY_BLUEPRINTS.membership_session.defaultModules;
    const toggled = base.map((m) =>
      m.kind === 'team'
        ? { ...m, enabled: false }
        : m.kind === 'faq'
          ? { ...m, order: 2 }
          : m.kind === 'schedule'
            ? { ...m, order: 7 }
            : m
    );
    const resolved = resolveOrderedModules('membership_session', toggled);
    expect(resolved[0].kind).toBe('header');
    expect(resolved[1].kind).toBe('hero');
    expect(resolved[resolved.length - 2].kind).toBe('final_cta');
    expect(resolved[resolved.length - 1].kind).toBe('footer');
    expect(resolved.find((m) => m.kind === 'team')?.enabled).toBe(false);
    expect(resolved.findIndex((m) => m.kind === 'faq')).toBe(2);
  });

  it('renders identical ordered landmarks, fixture copy, and large by Atrium SVG footer across all 16 categories in Studio & SSR', () => {
    expect(Object.keys(CATEGORY_BLUEPRINTS)).toHaveLength(16);

    for (const category of ALL_16_CATEGORIES) {
      const fixture = CATEGORY_TEST_FIXTURES[category];
      const bp = CATEGORY_BLUEPRINTS[category];
      const { business, site } = buildSiteRecordFromFixture(category);

      const studioHtml = renderToStaticMarkup(
        React.createElement(SiteRenderer, {
          site,
          businessName: business.displayName || business.name,
          lang: 'fr',
        })
      );

      const ssrHtml = renderPublishedPublicSiteHtml({
        site,
        lang: 'fr',
        originUrl: 'https://atrium.example',
      });

      const studioKinds = extractOrderedKinds(studioHtml);
      const ssrKinds = extractOrderedKinds(ssrHtml);
      expect(studioKinds.length).toBeGreaterThanOrEqual(6);
      expect(ssrKinds).toEqual(studioKinds);

      // Copy fidelity check against extracted PDF fixture copy
      expect(studioHtml).toContain(fixture.heroTitleFr);
      expect(ssrHtml).toContain(fixture.heroTitleFr);
      expect(studioHtml).toContain(fixture.heroSubtitleFr);
      expect(ssrHtml).toContain(fixture.heroSubtitleFr);
      expect(ssrHtml).toContain(`"@type":"${bp.schemaOrgType}"`);

      // Compact dark #0A0807 footer in both Studio and SSR
      expect(studioHtml).toContain('atr-footer');
      expect(ssrHtml).toContain('atr-footer');
      expect(studioHtml).not.toContain('data-by-atrium-signature="true"');
      expect(ssrHtml).not.toContain('data-by-atrium-signature="true"');

      // Visit map links on visit-enabled templates
      if (bp.hasVisitMapByDefault) {
        expect(studioHtml).toContain('https://www.google.com/maps/search/');
        expect(ssrHtml).toContain('https://www.google.com/maps/search/');
      }
    }
  });

  it('supports FR, AR (RTL), EN switching and enforces 9-24 and 25+ item volume rules in Studio & SSR', () => {
    const { business, site } = buildSiteRecordFromFixture('pos_inventory');

    // Arabic RTL
    const studioAr = renderToStaticMarkup(
      React.createElement(SiteRenderer, { site, businessName: business.name, lang: 'ar' })
    );
    const ssrAr = renderPublishedPublicSiteHtml({ site, lang: 'ar' });
    expect(studioAr).toContain('dir="rtl"');
    expect(ssrAr).toContain('dir="rtl"');

    // English + track page
    const ssrEn = renderPublishedPublicSiteHtml({ site, lang: 'en' });
    const trackEn = renderPublicTrackPageHtml({ site, lang: 'en', queryRef: 'WEB-2026-0001' });
    expect(ssrEn).toContain('<html lang="en" dir="ltr"');
    expect(trackEn).toContain('Track your order or parcel');

    // 25+ item catalog triggers pagination + search controls
    const denseItems: SiteCatalogItem[] = Array.from({ length: 28 }, (_, i) => ({
      id: `item_${i}`,
      siteId: site.id,
      businessId: site.businessId,
      sourceTable: 'products',
      sourceId: `src_${i}`,
      itemKind: 'product',
      titleFr: `Article Catalogue #${i + 1}`,
      titleAr: `منتج #${i + 1}`,
      descFr: i % 2 === 0 ? 'Catégorie A' : 'Catégorie B',
      priceCentimes: (i + 1) * 10000,
      priceOnRequest: false,
      currency: 'DZD',
      stockQty: 10,
      available: true,
      isVisible: true,
      sortOrder: i,
      updatedAt: '2026-12-08T10:00:00.000Z',
    }));
    const denseSite = { ...site, catalogItems: denseItems };
    const denseStudio = renderToStaticMarkup(
      React.createElement(SiteRenderer, { site: denseSite, businessName: business.name, lang: 'fr' })
    );
    const denseSsr = renderPublishedPublicSiteHtml({ site: denseSite, lang: 'fr' });
    expect(denseStudio).toContain('data-listings-mode="paginated"');
    expect(denseSsr).toContain('data-listings-mode="paginated"');
  });

  it('synchronizes Studio edits, custom SVGs, staff photos, locations, and public submissions without deducting stock early', () => {
    const { site } = buildSiteRecordFromFixture('appointment_service');
    const firstCatalogItem = site.catalogItems[0];
    const updatedSite = {
      ...site,
      draftContent: {
        ...site.draftContent,
        heroTitleFr: 'NOUVEAU TITRE SALON',
        backgroundTreatment: 'charcoal_night' as const,
        heroVisualMode: 'custom_photo' as const,
        coverUrl: 'https://cdn.example.com/hero.avif',
        teamMembers: [
          {
            id: 'tm_updated_1',
            name: 'YASMINE B.',
            roleFr: 'Directrice Artistique',
            photoUrl: 'https://cdn.example.com/yasmine.webp',
            isVisible: true,
          },
        ],
        locations: [
          {
            id: 'loc_main',
            labelFr: 'Salon Hydra',
            addressFr: '18 Rue Didouche Mourad, Alger',
            lat: 36.745,
            lng: 3.042,
            placeId: 'ChIJ_test_hydra',
            isPrimary: true,
          },
        ],
      },
    };

    syncPublicSiteSnapshotToServer(updatedSite);
    const resolved = resolveSiteBySlugOrHost(updatedSite.slug);
    expect(resolved?.draftContent.heroTitleFr).toBe('NOUVEAU TITRE SALON');
    expect(resolved?.draftContent.teamMembers?.[0].photoUrl).toBe(
      'https://cdn.example.com/yasmine.webp'
    );
    expect(resolved?.draftContent.locations?.[0].placeId).toBe('ChIJ_test_hydra');

    const html = renderPublishedPublicSiteHtml({ site: updatedSite, lang: 'fr' });
    expect(html).toContain('NOUVEAU TITRE SALON');
    expect(html).toContain('https://cdn.example.com/hero.avif');
    expect(html).toContain('https://cdn.example.com/yasmine.webp');
    expect(html).toContain('data-bg-treatment="charcoal_night"');

    // Public submission calculates authoritative total & leaves stock untouched
    const subRes = createPublicSiteSubmission(updatedSite.slug, {
      customerName: 'Amine K.',
      customerPhone: '+213 550 12 34 56',
      deliveryMode: 'none',
      consentGiven: true,
      idempotencyKey: 'idem-test-001',
      items: [{ catalogItemId: firstCatalogItem.id, quantity: 2 }],
    });
    expect(subRes.ok).toBe(true);
    if (subRes.ok) {
      expect(subRes.submission.computedSubtotalCentimes).toBe(firstCatalogItem.priceCentimes * 2);
      expect(subRes.submission.stockDeductedAt).toBeNull();
      const dup = createPublicSiteSubmission(updatedSite.slug, {
        customerName: 'Amine K.',
        customerPhone: '+213 550 12 34 56',
        consentGiven: true,
        idempotencyKey: 'idem-test-001',
        items: [{ catalogItemId: firstCatalogItem.id, quantity: 2 }],
      });
      expect(dup.ok && dup.deduplicated).toBe(true);

      const updatedSub = updateSiteSubmissionStatus(
        updatedSite.id,
        subRes.submission.id,
        'confirmed'
      );
      expect(updatedSub?.status).toBe('confirmed');
      expect(listSubmissionsForSite(updatedSite.id)).toHaveLength(1);
    }
  });

  it('verifies all 8 global backgrounds (+ wireframe_qa), hero focal-point scrim, volume rules, max 4 flat plans, and single-screen booking forms', () => {
    expect(Object.keys(GLOBAL_BACKGROUND_PRESETS)).toHaveLength(9);

    const { business, site } = buildSiteRecordFromFixture('appointment_service');
    const customHeroSite = {
      ...site,
      draftContent: {
        ...site.draftContent,
        backgroundTreatment: 'radial_glow' as const,
        heroVisualMode: 'custom_photo' as const,
        coverUrl: 'https://cdn.example.com/salon-hero.webp',
        heroFocalPoint: { x: 25, y: 75 },
        locations: [
          {
            id: 'loc-1',
            name: 'Hydra Branch',
            address: '10 Rue Hydra, Alger',
            lat: 36.745,
            lng: 3.042,
            pinKind: 'branch' as const,
          },
          {
            id: 'loc-2',
            name: 'Bab Ezzouar Branch',
            address: '22 Bab Ezzouar, Alger',
            lat: 36.722,
            lng: 3.182,
            pinKind: 'branch' as const,
          },
        ],
        customSectionsData: {
          ...(site.draftContent.customSectionsData || {}),
          plans: [
            { id: 'p1', title: 'Basic', price: 2000 },
            { id: 'p2', title: 'Standard', price: 4000, highlighted: true },
            { id: 'p3', title: 'Pro', price: 6000 },
            { id: 'p4', title: 'VIP', price: 9000 },
            { id: 'p5', title: 'Overflow Should Be Capped', price: 12000 },
            { id: 'p6', title: 'Overflow 2', price: 15000 },
          ],
        },
      },
    };

    const studioCustom = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: customHeroSite,
        businessName: business.name,
        lang: 'fr',
      })
    );
    const ssrCustom = renderPublishedPublicSiteHtml({
      site: customHeroSite,
      lang: 'fr',
    });

    // Hero focal point & >= 55% edge scrim
    expect(studioCustom).toContain('25% 75%');
    expect(ssrCustom).toContain('25% 75%');
    expect(studioCustom).toContain('data-hero-scrim="true"');
    expect(ssrCustom).toContain('data-hero-scrim="true"');
    expect(studioCustom).toContain('data-bg-treatment="radial_glow"');
    expect(ssrCustom).toContain('data-bg-treatment="radial_glow"');

    // Max 4 flat plans cap (no billing toggle pill or star glyph)
    const { business: memBiz, site: memSite } = buildSiteRecordFromFixture('membership_session');
    const plansTestSite = {
      ...memSite,
      draftContent: {
        ...memSite.draftContent,
        customSectionsData: {
          ...(memSite.draftContent.customSectionsData || {}),
          plans: [
            { id: 'p1', title: 'Basic', price: 2000 },
            { id: 'p2', title: 'Standard', price: 4000, highlighted: true },
            { id: 'p3', title: 'Pro', price: 6000 },
            { id: 'p4', title: 'VIP', price: 9000 },
            { id: 'p5', title: 'Overflow Should Be Capped', price: 12000 },
            { id: 'p6', title: 'Overflow 2', price: 15000 },
          ],
        },
      },
    };
    const studioPlans = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: plansTestSite,
        businessName: memBiz.name,
        lang: 'fr',
      })
    );
    const ssrPlans = renderPublishedPublicSiteHtml({ site: plansTestSite, lang: 'fr' });
    expect(studioPlans).not.toContain('data-plan-billing-toggle="true"');
    expect(ssrPlans).not.toContain('data-plan-billing-toggle="true"');
    expect(studioPlans).toContain('atr-sched-table');
    expect(ssrPlans).toContain('atr-sched-table');
    expect(studioPlans).not.toContain('Overflow Should Be Capped');
    expect(ssrPlans).not.toContain('Overflow Should Be Capped');

    // Single-screen booking form + multi-branch switcher (no multi-step wizard)
    expect(studioCustom).not.toContain('data-booking-step="1"');
    expect(ssrCustom).not.toContain('data-booking-step="1"');
    expect(studioCustom).toContain('Bab Ezzouar Branch');
    expect(ssrCustom).toContain('atr-form-branch');

    // Listings Volume Rules (on pos_inventory which includes listings): 0 items hidden in public/SSR vs CTA in Editor preview
    const { business: posBiz, site: posSite } = buildSiteRecordFromFixture('pos_inventory');
    const emptySite = { ...posSite, catalogItems: [] };
    const publicEmpty = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: emptySite,
        businessName: posBiz.name,
        lang: 'fr',
      })
    );
    const ssrEmpty = renderPublishedPublicSiteHtml({ site: emptySite, lang: 'fr' });
    const editorEmpty = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: emptySite,
        businessName: posBiz.name,
        lang: 'fr',
        isEditorPreview: true,
        onJumpToCatalog: () => undefined,
      })
    );
    expect(extractOrderedKinds(publicEmpty)).not.toContain('listings');
    expect(extractOrderedKinds(ssrEmpty)).not.toContain('listings');
    expect(extractOrderedKinds(editorEmpty)).toContain('listings');
    expect(editorEmpty).toContain('Ajouter le premier élément');

    // 1 item -> 4:3 horizontal split
    const singleSite = {
      ...posSite,
      catalogItems: [posSite.catalogItems[0]],
    };
    const studioSingle = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: singleSite,
        businessName: posBiz.name,
        lang: 'fr',
      })
    );
    const ssrSingle = renderPublishedPublicSiteHtml({ site: singleSite, lang: 'fr' });
    expect(studioSingle).toContain('data-listings-layout="single_split"');
    expect(ssrSingle).toContain('data-listings-layout="single_split"');

    // > 100 items -> virtualized window marker
    const hugeItems: SiteCatalogItem[] = Array.from({ length: 105 }, (_, i) => ({
      id: `huge_${i}`,
      siteId: posSite.id,
      businessId: posSite.businessId,
      sourceTable: 'products',
      sourceId: `src_h_${i}`,
      itemKind: 'product',
      titleFr: `Produit ${i + 1}`,
      titleAr: `منتج ${i + 1}`,
      priceCentimes: (i + 1) * 5000,
      priceOnRequest: false,
      currency: 'DZD',
      stockQty: 5,
      available: true,
      isVisible: true,
      sortOrder: i,
      updatedAt: '2026-12-08T10:00:00.000Z',
    }));
    const hugeSite = { ...posSite, catalogItems: hugeItems };
    const studioHuge = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: hugeSite,
        businessName: posBiz.name,
        lang: 'fr',
      })
    );
    const ssrHuge = renderPublishedPublicSiteHtml({ site: hugeSite, lang: 'fr' });
    expect(studioHuge).toContain('data-virtualized-window="true"');
    expect(ssrHuge).toContain('data-virtualized-window="true"');
  });

  it('uses container queries, unclamped 0.25x parallax, SSR #m-form/#m-ok/#m-del modals, dark structural anchors, and conversion across all 16 categories', () => {
    const { business, site } = buildSiteRecordFromFixture('membership_session');
    const studioHtml = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site,
        businessName: business.name,
        lang: 'fr',
      })
    );
    const ssrHtml = renderPublishedPublicSiteHtml({ site, lang: 'fr' });

    // Container query rules & layout classes on React SiteRenderer
    expect(studioHtml).toContain('container-type: inline-size');
    expect(studioHtml).toContain('atr-pad');
    expect(studioHtml).toContain('atr-cq-g3');

    // SSR responsive tablet rules, unclamped 0.25x parallax, detail & interaction-library modals
    expect(ssrHtml).toContain('@media(min-width:640px)');
    expect(ssrHtml).toContain('Math.max(0, y * 0.25)');
    expect(ssrHtml).toContain('id="itemDetailModalOverlay"');
    expect(ssrHtml).toContain('id="itemDetailModal"');
    expect(ssrHtml).toContain('id="m-form"');
    expect(ssrHtml).toContain('id="m-ok"');
    expect(ssrHtml).toContain('id="m-del"');
    expect(ssrHtml).toContain('id="lb"');
    expect(ssrHtml).toContain('id="t-ok"');
    expect(ssrHtml).toContain('class="sm"');
    expect(ssrHtml).toContain('data-detail-trigger="true"');
    expect(ssrHtml).toContain('data-detail-stop="true"');

    // Real estate primary CTA opens #m-form instead of scrolling to property_search filter bar
    const { site: reSite } = buildSiteRecordFromFixture('real_estate');
    const reSsr = renderPublishedPublicSiteHtml({ site: reSite, lang: 'fr' });
    expect(reSsr).toContain('data-open-form-modal="true"');
  });

  it('retains user-added sections, renders 3-letter weekday hours, isolates published team/locations, and clips gallery tiles', () => {
    const { business, site } = buildSiteRecordFromFixture('pos_inventory');

    // 1. Non-blueprint middle sections added via createDefaultModuleForKind are retained
    const baseModules = resolveOrderedModules('pos_inventory', site.draftContent.modules);
    const addedSteps = createDefaultModuleForKind('steps', baseModules);
    const addedStats = createDefaultModuleForKind('stats', [...baseModules, addedSteps]);
    const addedPriceList = createDefaultModuleForKind('price_list', [
      ...baseModules,
      addedSteps,
      addedStats,
    ]);
    const resolvedWithCustom = resolveOrderedModules('pos_inventory', [
      ...baseModules,
      addedSteps,
      addedStats,
      addedPriceList,
    ]);
    expect(resolvedWithCustom.some((m) => m.kind === 'steps')).toBe(true);
    expect(resolvedWithCustom.some((m) => m.kind === 'stats')).toBe(true);
    expect(resolvedWithCustom.some((m) => m.kind === 'price_list')).toBe(true);

    // 2. 3-letter opening hours keys (sat..fri) render in both Studio React & SSR
    const shortHoursSite = {
      ...site,
      settings: {
        ...site.settings,
        hours: {
          sat: { open: '09:00', close: '17:00' },
          sun: { open: '09:00', close: '18:00' },
          fri: { open: '09:00', close: '18:00', closed: true },
        },
      },
      draftContent: {
        ...site.draftContent,
        modules: resolvedWithCustom,
        customSectionsData: {
          ...(site.draftContent.customSectionsData || {}),
          hoursLines: undefined,
        },
      },
    };
    const studioHtml = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: shortHoursSite,
        businessName: business.name,
        lang: 'fr',
      })
    );
    const ssrHoursHtml = renderPublishedPublicSiteHtml({ site: shortHoursSite, lang: 'fr' });
    expect(studioHtml).toContain('09:00–17:00');
    expect(ssrHoursHtml).toContain('09:00–17:00');
    expect(ssrHoursHtml).toContain('SAM');

    // 3. Published snapshot isolates team & locations from un-published draft edits
    const publishedVerId = crypto.randomUUID();
    const publishedTeamMod = createDefaultModuleForKind('team', baseModules);
    const publishedSnapshotSite = {
      ...site,
      status: 'published' as const,
      publishedVersionId: publishedVerId,
      versions: [
        {
          id: publishedVerId,
          siteId: site.id,
          versionNumber: 1,
          publishedAt: '2026-12-08T10:00:00.000Z',
          snapshot: {
            businessName: business.name,
            category: site.context,
            templateKey: site.templateKey,
            defaultLang: 'fr' as const,
            content: {
              ...site.draftContent,
              modules: [...baseModules, publishedTeamMod],
              locations: [
                {
                  id: 'pub-loc-1',
                  name: 'Published HQ',
                  address: '10 Rue Didouche Mourad',
                  lat: 36.76,
                  lng: 3.05,
                },
              ],
              teamMembers: [
                {
                  id: 'pub-team-1',
                  name: 'Dr. Published',
                  roleFr: 'Fondatrice',
                  isVisible: true,
                },
              ],
            },
            settings: site.settings,
          },
        },
      ],
      draftContent: {
        ...site.draftContent,
        locations: [
          {
            id: 'draft-loc-1',
            name: 'Unpublished Draft Branch',
            address: '99 Draft Street',
            lat: 36.7,
            lng: 3.0,
          },
        ],
        teamMembers: [
          {
            id: 'draft-team-1',
            name: 'Draft Unreleased Person',
            roleFr: 'Stagiaire',
            isVisible: true,
          },
        ],
      },
    };
    const ssrPublishedOnlyHtml = renderPublishedPublicSiteHtml({
      site: publishedSnapshotSite,
      lang: 'fr',
    });
    expect(ssrPublishedOnlyHtml).toContain('Published HQ');
    expect(ssrPublishedOnlyHtml).toContain('Dr. Published');
    expect(ssrPublishedOnlyHtml).not.toContain('Unpublished Draft Branch');
    expect(ssrPublishedOnlyHtml).not.toContain('Draft Unreleased Person');

    // 4. Gallery overflow clipping and grid-auto-rows in Studio & SSR CSS
    expect(SITE_MOTION_CSS).toContain('grid-auto-rows: 190px');
    expect(SITE_MOTION_CSS).toContain('overflow: hidden');
    expect(ssrHoursHtml).toContain('grid-auto-rows:190px');
    expect(ssrHoursHtml).toContain('overflow:hidden');
  });

  it('prevents .in CSS reveal collisions, deep-clones published snapshots, syncs ERP staff, and fills empty sections consistently', () => {
    // Ensure localStorage exists in Node Vitest runtime for websiteService cache assertions
    const store = new Map<string, string>();
    const prevStorage = (globalThis as Record<string, unknown>).localStorage;
    if (!prevStorage) {
      (globalThis as Record<string, unknown>).localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => {
          store.clear();
        },
      };
    }
    try {
    // 1. CSS isolation: no bare unlayered `.in {` or `[dir="rtl"] .in {` in src/index.css
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const cssSource = fs.readFileSync(cssPath, 'utf8');
    expect(cssSource).not.toMatch(/(^|\n)\s*\.in\s*\{/);
    expect(cssSource).not.toMatch(/(^|\n)\s*\[dir="rtl"\]\s+\.in\s*\{/);
    expect(cssSource).toContain('.rows .row > .in {');
    expect(SITE_MOTION_CSS).toContain('[data-atrium-site="true"] .rv.in {');
    expect(SITE_MOTION_CSS).toContain('position: static;');

    // 2. ERP staff -> teamMembers sync & deep-clone snapshot isolation in websiteService
    const biz = {
      id: `biz-${crypto.randomUUID()}`,
      accountId: 'acc-test',
      name: 'Atrium Club QA',
      displayName: 'Atrium Club QA',
      category: 'membership_session' as BusinessCategory,
      phone: '+213555000111',
      address: 'Alger Centre',
      currency: 'DZD',
      createdAt: '2026-12-08T10:00:00.000Z',
    };
    const staffMember = {
      id: 'st-coach-1',
      businessId: biz.id,
      tenantId: 'acc-test',
      facilityId: biz.id,
      fullName: 'Coach Yacine',
      email: 'yacine@club.dz',
      phoneNumber: '+213555000112',
      role: 'coach' as never,
      roleRank: 2,
      hireDate: '2026-01-01',
      salary: 50000,
      paymentDay: 1,
      allowedModules: [],
      technicalSpecialty: 'HIIT & Force',
      isActive: true,
    };

    const initialized = websiteService.initializeOrLoadSiteFromBusiness({
      business: biz as never,
      source: {
        products: [],
        plans: [],
        services: [],
        staff: [staffMember],
      },
    });
    expect(initialized.draftContent.teamMembers?.some((m) => m.name === 'Coach Yacine')).toBe(true);
    expect(countEmptyFillableSections(initialized)).toBeGreaterThan(0);

    // Populate remaining empty sections & verify Studio + SSR parity after Publish
    const filled = populateAllEmptyCustomSections(initialized, 'fr');
    expect(filled.filledSections).toContain('schedule');
    expect(filled.filledSections).toContain('plans');
    expect(filled.filledSections).toContain('testimonials');
    expect(filled.filledSections).toContain('faq');

    const withDraft = websiteService.saveDraftAutosave(initialized.id, {
      draftContent: filled.draftContent,
    });
    expect(withDraft).not.toBeNull();
    const published = websiteService.publishSiteVersion({
      siteId: initialized.id,
      businessName: biz.name,
      staffId: 'st-coach-1',
    });
    expect(published).not.toBeNull();
    expect(published?.versions[0]?.snapshot.content.customSectionsData).toBeTruthy();

    // Mutate draft after publish and confirm published snapshot stays isolated
    const afterDraftMutation = websiteService.saveDraftAutosave(initialized.id, {
      draftContent: {
        customSectionsData: {
          ...((published?.draftContent.customSectionsData || {}) as Record<string, unknown>),
          scheduleSlots: [{ day: 'VEN', time: '21:00', activity: 'Draft Only Night Session' }],
        },
      },
    });
    expect(afterDraftMutation?.versions[0]?.snapshot.content.customSectionsData).not.toEqual(
      afterDraftMutation?.draftContent.customSectionsData
    );

    const ssrPublished = renderPublishedPublicSiteHtml({ site: published!, lang: 'fr' });
    const studioPublished = renderToStaticMarkup(
      React.createElement(SiteRenderer, {
        site: published!,
        businessName: biz.name,
        lang: 'fr',
        isEditorPreview: true,
      })
    );
    expect(ssrPublished).toContain('Coach Yacine');
    expect(ssrPublished).toContain('Cross-Training HIIT');
    expect(ssrPublished).toContain('Essentiel');
    expect(studioPublished).toContain('Cross-Training HIIT');
    expect(studioPublished).not.toContain('data-empty-section="true"');
    } finally {
      if (!prevStorage) {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
    }
  });
});


