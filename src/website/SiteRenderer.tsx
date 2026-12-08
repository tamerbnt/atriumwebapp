import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type {
  BusinessSiteRecord,
  SiteBackgroundTreatment,
  SiteCatalogItem,
  SiteModuleConfig,
  SiteSectionKind,
  WebsiteLanguage,
} from '../types';
import { getCategoryBlueprint, resolveOrderedModules } from './resources/categoryBlueprints';
import { SITE_MOTION_CSS } from './resources/motionTokens';
import { ensureAccessibleAccent, GLOBAL_BACKGROUND_PRESETS } from './resources/themePresets';
import { getWebsiteStrings } from './resources/i18n';
import {
  CartDrawer,
  type ItemDetailPayload,
  ItemDetailModal,
  type LenisScrollState,
  LenisScrollController,
  type LightboxItem,
  LightboxModal,
  ModalDialog,
  MotionReducedProvider,
  type SiteCartItem,
  type SiteToastItem,
  ToastBanner,
} from './motion';
import { getReferenceSymbolSheet } from './illustrations/generator';
import {
  AvailabilityCalendarSection,
  extractLocationsFromSite,
  extractTeamFromSite,
  FaqSection,
  hasCollectionSectionContent,
  FeatureCardsSection,
  FinalCtaSection,
  FooterSection,
  FormSection,
  GallerySection,
  HeaderNav,
  HeroSection,
  ListingsSection,
  LogoStripSection,
  MilestonesSection,
  pickLocalized,
  PlansSection,
  PriceListSection,
  ScheduleSection,
  type SiteRenderContext,
  type SiteSubmissionPayload,
  StatsBandSection,
  StepsSection,
  TeamSection,
  TestimonialsSection,
  TrackerSection,
  VisitMapSection,
} from './sections';

export interface SiteRendererProps {
  site: BusinessSiteRecord;
  businessName: string;
  lang?: WebsiteLanguage;
  onLangChange?: (lang: WebsiteLanguage) => void;
  /** Optional scroll container ref when embedded inside Studio Preview */
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  forcedBackground?: SiteBackgroundTreatment;
  forcedReducedMotion?: boolean;
  onSubmitForm?: (
    payload: SiteSubmissionPayload
  ) => Promise<{ ok: boolean; referenceCode?: string; errorMessage?: string }>;
  onVerifyVoucher?: (code: string) => Promise<{ valid: boolean; discountLabel?: string }>;
  onTrackParcel?: (trackingCode: string) => Promise<{
    found: boolean;
    stageIndex?: number;
    statusLabel?: string;
    destination?: string;
    updatedAt?: string;
  }>;
  isEditorPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
  overlayContainerRef?: React.RefObject<HTMLElement | null>;
  onJumpToCatalog?: (sectionKind?: SiteSectionKind, moduleId?: string) => void;
  onFillSectionSample?: (sectionKind: SiteSectionKind, moduleId: string) => void;
}

const DEFAULT_PREFORM_STATE = {};

export const SiteRenderer: React.FC<SiteRendererProps> = React.memo(
  ({
    site,
    businessName,
    lang: controlledLang,
    onLangChange,
    scrollContainerRef,
    forcedBackground,
    forcedReducedMotion,
    onSubmitForm,
    onVerifyVoucher,
    onTrackParcel,
    isEditorPreview,
    previewDevice,
    overlayContainerRef,
    onJumpToCatalog,
    onFillSectionSample,
  }) => {
    const category = site.context;
    const blueprint = getCategoryBlueprint(category);
    const [internalLang, setInternalLang] = useState<WebsiteLanguage>(
      controlledLang || site.defaultLang || 'fr'
    );
    const lang = controlledLang || internalLang;
    const s = getWebsiteStrings(lang);

    useEffect(() => {
      if (controlledLang) setInternalLang(controlledLang);
    }, [controlledLang]);

    const handleChangeLang = useCallback(
      (next: WebsiteLanguage) => {
        setInternalLang(next);
        onLangChange?.(next);
      },
      [onLangChange]
    );

    const globalBackground: SiteBackgroundTreatment =
      forcedBackground ||
      site.draftContent.backgroundTreatment ||
      blueprint.defaultBackground;

    const globalPreset =
      GLOBAL_BACKGROUND_PRESETS[globalBackground] ||
      GLOBAL_BACKGROUND_PRESETS.warm_paper;

    const accentHex = ensureAccessibleAccent(
      site.draftContent.accentHex || blueprint.accentHex,
      globalPreset.surfaceBg
    );

    const orderedModules = useMemo(
      () =>
        resolveOrderedModules(category, site.draftContent.modules, {
          showHoursSection: site.draftContent.showHoursSection,
          showShowcaseSection: site.draftContent.showShowcaseSection,
        }).filter(
          (m) => m.enabled && (isEditorPreview || hasCollectionSectionContent(m, site))
        ),
      [category, site, isEditorPreview]
    );

    const navAnchors = useMemo(
      () =>
        orderedModules.filter(
          (m) =>
            m.kind !== 'header' &&
            m.kind !== 'hero' &&
            m.kind !== 'final_cta' &&
            m.kind !== 'footer'
        ),
      [orderedModules]
    );

    const headerRef = useRef<HTMLElement | null>(null);
    const progressBarRef = useRef<HTMLDivElement | null>(null);
    const parallaxRef = useRef<HTMLDivElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const scrollToRef = useRef<((target: string | number) => void) | null>(null);

    const [activeSectionId, setActiveSectionId] = useState<string>(
      navAnchors[0]?.id || 'hero'
    );
    const [cart, setCart] = useState<SiteCartItem[]>([]);
    const [cartOpen, setCartOpen] = useState(false);
    const [badgeBumpTick, setBadgeBumpTick] = useState(0);
    const [preselectedFormState, setPreselectedFormState] = useState<{
      itemId?: string;
      itemTitle?: string;
      staffName?: string;
      dateFrom?: string;
      dateTo?: string;
      notes?: string;
      targetStep?: 1 | 2 | 3;
      seq?: number;
    }>(DEFAULT_PREFORM_STATE);
    const [listingsFilter, setListingsFilter] = useState<{
      query?: string;
      category?: string;
      sort?: 'featured' | 'price_asc' | 'price_desc';
      seq?: number;
    }>({});

    const [lightboxItems, setLightboxItems] = useState<LightboxItem[]>([]);
    const [lightboxIdx, setLightboxIdx] = useState(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);

    const [detailItem, setDetailItem] = useState<ItemDetailPayload | null>(null);
    const [detailOpen, setDetailOpen] = useState(false);

    const [modalState, setModalState] = useState<{
      open: boolean;
      refCode?: string;
    }>({ open: false });

    const [toasts, setToasts] = useState<SiteToastItem[]>([]);

    const pushToast = useCallback((message: string) => {
      const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message }]);
    }, []);

    const dismissToast = useCallback((id: string) => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const handleScrollState = useCallback(
      (state: LenisScrollState) => {
        if (state.scrollY < 80 && navAnchors[0]) {
          setActiveSectionId(navAnchors[0].id);
        }
      },
      [navAnchors]
    );

    const scrollToSection = useCallback((selector: string) => {
      if (scrollToRef.current) {
        scrollToRef.current(selector);
      } else {
        const clean = selector.startsWith('#') ? selector : `#${selector}`;
        document.querySelector(clean)?.scrollIntoView({ behavior: 'smooth' });
      }
      const id = selector.replace(/^#/, '');
      if (id) setActiveSectionId(id);
    }, []);

    const handleAddToCartQty = useCallback(
      (item: SiteCatalogItem, qty = 1) => {
        const count = Math.max(1, Math.floor(qty));
        const title = lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr;
        const unitPrice = Math.round(item.priceCentimes / 100);
        setCart((prev) => {
          const existing = prev.find((c) => c.id === item.id);
          if (existing) {
            return prev.map((c) =>
              c.id === item.id ? { ...c, qty: c.qty + count } : c
            );
          }
          return [...prev, { id: item.id, name: title, unitPrice, qty: count }];
        });
        setBadgeBumpTick((n) => n + 1);
        pushToast(`${title} +${count}`);
      },
      [lang, pushToast]
    );

    const handleAddToCart = useCallback(
      (item: SiteCatalogItem) => handleAddToCartQty(item, 1),
      [handleAddToCartQty]
    );

    const locations = useMemo(() => extractLocationsFromSite(site), [site]);
    const teamMembers = useMemo(() => extractTeamFromSite(site), [site]);
    const customSections = useMemo(
      () => (site.draftContent.customSectionsData || {}) as Record<string, unknown>,
      [site.draftContent.customSectionsData]
    );

    const handleSubmitWrapper = useCallback(
      async (payload: SiteSubmissionPayload) => {
        if (onSubmitForm) {
          return onSubmitForm(payload);
        }
        return {
          ok: true,
          referenceCode: `ATR-${Date.now().toString(36).slice(-6).toUpperCase()}`,
        };
      },
      [onSubmitForm]
    );

    const ctx: SiteRenderContext = useMemo(
      () => ({
        site,
        businessName,
        category,
        blueprint,
        lang,
        isRtl: lang === 'ar',
        globalBackground,
        accentHex,
        modules: orderedModules,
        navAnchors,
        locations,
        teamMembers,
        catalogItems: site.catalogItems || [],
        showcaseItems: site.showcaseItems || [],
        cart,
        onAddToCart: handleAddToCart,
        onOpenCart: () => setCartOpen(true),
        onChangeLang: handleChangeLang,
        onScrollToSection: scrollToSection,
        onSelectForForm: (patch) =>
          setPreselectedFormState((prev) => ({
            ...prev,
            ...patch,
            seq: (prev.seq || 0) + 1,
          })),
        preselectedFormState,
        onSubmitForm: handleSubmitWrapper,
        onVerifyVoucher,
        onTrackParcel,
        onOpenLightbox: (items, idx) => {
          setLightboxItems(items);
          setLightboxIdx(idx);
          setLightboxOpen(true);
        },
        onOpenItemDetail: (item) => {
          setDetailItem(item);
          setDetailOpen(true);
        },
        onNotifyToast: pushToast,
        customSections,
        listingsFilter,
        onApplyListingsFilter: (patch) =>
          setListingsFilter((prev) => ({
            ...prev,
            ...patch,
            seq: (prev.seq || 0) + 1,
          })),
        isEditorPreview,
        previewDevice,
        onJumpToCatalog,
        onFillSectionSample,
      }),
      [
        site,
        businessName,
        category,
        blueprint,
        lang,
        globalBackground,
        accentHex,
        orderedModules,
        navAnchors,
        locations,
        teamMembers,
        cart,
        handleAddToCart,
        handleChangeLang,
        scrollToSection,
        preselectedFormState,
        handleSubmitWrapper,
        onVerifyVoucher,
        onTrackParcel,
        pushToast,
        customSections,
        listingsFilter,
        isEditorPreview,
        previewDevice,
        onJumpToCatalog,
        onFillSectionSample,
      ]
    );

    const schemaOrgJson = useMemo(
      () =>
        JSON.stringify({
          '@context': 'https://schema.org',
          '@type': blueprint.schemaOrgType,
          name: businessName,
          description: pickLocalized(lang, {
            fr: site.draftContent.aboutFr,
            ar: site.draftContent.aboutAr,
            en: site.draftContent.aboutEn,
          }),
          telephone: site.settings.phone || undefined,
          email: site.settings.email || undefined,
          address: locations[0]
            ? {
                '@type': 'PostalAddress',
                streetAddress: locations[0].address || locations[0].addressFr,
                addressCountry: 'DZ',
              }
            : undefined,
        }),
      [blueprint.schemaOrgType, businessName, lang, site, locations]
    );

    const deliveryFee = useMemo(() => {
      const w = String(site.settings.wilayaCode || 16);
      const c = site.settings.wilayaDeliveryFees?.[w] ?? 0;
      return Math.round(c / 100);
    }, [site.settings.wilayaCode, site.settings.wilayaDeliveryFees]);

    const renderModule = (mod: SiteModuleConfig) => {
      switch (mod.kind) {
        case 'header':
          return (
            <HeaderNav
              key={mod.id}
              ctx={ctx}
              module={mod}
              headerRef={headerRef}
              progressBarRef={progressBarRef}
              activeSectionId={activeSectionId}
              badgeBumpTick={badgeBumpTick}
            />
          );
        case 'hero':
          return (
            <HeroSection
              key={mod.id}
              ctx={ctx}
              module={mod}
              parallaxRef={parallaxRef}
            />
          );
        case 'feature_cards':
          return <FeatureCardsSection key={mod.id} ctx={ctx} module={mod} />;
        case 'plans':
          return <PlansSection key={mod.id} ctx={ctx} module={mod} />;
        case 'schedule':
          return <ScheduleSection key={mod.id} ctx={ctx} module={mod} />;
        case 'steps':
          return <StepsSection key={mod.id} ctx={ctx} module={mod} />;
        case 'listings':
          return <ListingsSection key={mod.id} ctx={ctx} module={mod} />;
        case 'milestones':
          return <MilestonesSection key={mod.id} ctx={ctx} module={mod} />;
        case 'stats':
          return <StatsBandSection key={mod.id} ctx={ctx} module={mod} />;
        case 'testimonials':
          return <TestimonialsSection key={mod.id} ctx={ctx} module={mod} />;
        case 'team':
          return <TeamSection key={mod.id} ctx={ctx} module={mod} />;
        case 'price_list':
          return <PriceListSection key={mod.id} ctx={ctx} module={mod} />;
        case 'form':
          return (
            <FormSection
              key={mod.id}
              ctx={ctx}
              module={mod}
              onSubmissionSuccess={(refCode) =>
                setModalState({ open: true, refCode })
              }
            />
          );
        case 'tracker':
          return <TrackerSection key={mod.id} ctx={ctx} module={mod} />;
        case 'faq':
          return <FaqSection key={mod.id} ctx={ctx} module={mod} />;
        case 'gallery':
          return <GallerySection key={mod.id} ctx={ctx} module={mod} />;
        case 'visit':
          return <VisitMapSection key={mod.id} ctx={ctx} module={mod} />;
        case 'logo_strip':
          return <LogoStripSection key={mod.id} ctx={ctx} module={mod} />;
        case 'availability_calendar':
          return (
            <AvailabilityCalendarSection key={mod.id} ctx={ctx} module={mod} />
          );
        case 'final_cta':
          return <FinalCtaSection key={mod.id} ctx={ctx} module={mod} />;
        case 'footer':
          return <FooterSection key={mod.id} ctx={ctx} module={mod} />;
        default:
          return null;
      }
    };

    const currency = site.catalogItems[0]?.currency || 'DZD';

    const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
    useEffect(() => {
      setPortalHost(overlayContainerRef?.current ?? null);
    }, [overlayContainerRef]);

    const overlaysMarkup = (
      <>
        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cart}
          currency={currency}
          lang={lang}
          deliveryFee={deliveryFee}
          onUpdateQty={(id, delta) => {
            setCart((prev) =>
              prev
                .map((item) =>
                  item.id === id ? { ...item, qty: item.qty + delta } : item
                )
                .filter((item) => item.qty > 0)
            );
          }}
          onRemoveItem={(id) =>
            setCart((prev) => prev.filter((item) => item.id !== id))
          }
          onCheckout={() => {
            setCartOpen(false);
            const formId =
              orderedModules.find((m) => m.kind === 'form')?.id || 'final_cta';
            scrollToSection(`#${formId}`);
          }}
        />

        <LightboxModal
          items={lightboxItems}
          activeIndex={lightboxIdx}
          open={lightboxOpen}
          lang={lang}
          onClose={() => setLightboxOpen(false)}
          onNavigate={setLightboxIdx}
        />

        <ItemDetailModal
          open={detailOpen}
          item={detailItem}
          lang={lang}
          accentHex={accentHex}
          onClose={() => setDetailOpen(false)}
          onAddCatalogQty={handleAddToCartQty}
          onSelectAndScroll={(patch) => {
            setPreselectedFormState((prev) => ({
              ...prev,
              ...patch,
              seq: (prev.seq || 0) + 1,
            }));
            const formId =
              orderedModules.find((m) => m.kind === 'form')?.id || 'final_cta';
            scrollToSection(`#${formId}`);
          }}
        />

        <ModalDialog
          open={modalState.open}
          onClose={() => setModalState({ open: false })}
          title={s.submissionSuccessTitle}
          body={s.submissionSuccessBody}
          referenceCode={modalState.refCode}
          lang={lang}
        />

        <ToastBanner toasts={toasts} onDismiss={dismissToast} />
      </>
    );

    const rootCssVars = {
      '--a': accentHex,
      '--site-bg': globalPreset.surfaceBg,
      '--site-alt': globalPreset.surfaceAlt,
      '--site-card': globalPreset.cardBg,
      '--site-fg': globalPreset.inkPrimary,
      '--site-line': globalPreset.lineColor,
      '--site-header-bg': globalPreset.headerBg,
      background: globalPreset.backgroundCss || globalPreset.surfaceBg,
    } as React.CSSProperties;

    return (
      <MotionReducedProvider
        forcedReduced={forcedReducedMotion}
        scrollContainerRef={scrollContainerRef}
      >
        <div
          ref={contentRef}
          data-atrium-site="true"
          data-category={category}
          data-bg-treatment={globalBackground}
          data-preview-device={previewDevice}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className={`w-full min-h-full ${forcedReducedMotion ? 'rm' : ''}`}
          style={rootCssVars}
        >
          <style>{SITE_MOTION_CSS}</style>
          <div
            className="sr-only"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: getReferenceSymbolSheet() }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: schemaOrgJson }}
          />

          <LenisScrollController
            scrollContainerRef={scrollContainerRef}
            scrollContentRef={contentRef}
            onScrollState={handleScrollState}
            parallaxTargetRef={parallaxRef}
            progressBarRef={progressBarRef}
            headerRef={headerRef}
            scrollToRef={scrollToRef}
          />

          {orderedModules.map((mod) => renderModule(mod))}

          {portalHost
            ? createPortal(
                <div
                  data-atrium-site="true"
                  data-preview-overlay-root="true"
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className={forcedReducedMotion ? 'rm' : ''}
                  style={{
                    ...rootCssVars,
                    background: 'transparent',
                  }}
                >
                  {overlaysMarkup}
                </div>,
                portalHost
              )
            : overlaysMarkup}
        </div>
      </MotionReducedProvider>
    );
  }
);

SiteRenderer.displayName = 'SiteRenderer';
