import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Layers,
  MapPin,
  Minus,
  Monitor,
  Moon,
  Package,
  PanelRightOpen,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Smartphone,
  Sun,
  Tablet,
  X,
} from 'lucide-react';
import { Button, Segmented } from '@/atrium/core';
import { motion } from '@/atrium/motion/env';
import { EmptyState } from '../../../atrium/components/EmptyState';
import { KineticEmptyStateMotion, ScreenPod } from '../../ui/kinetic';
import { useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { WebsiteStudioTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import {
  extractConfiguredSocialLinks,
  getCategoryWebsiteTemplate,
  type SocialPlatformKey,
} from '../../../utils/categoryContextRegistry';
import { centimesToDzd } from '../../../utils/money';
import type {
  BusinessSiteRecord,
  SiteCatalogItem,
  SiteShowcaseItem,
} from '../../../types/index';

export interface WebsitePreviewStudioProps {
  site: BusinessSiteRecord;
  businessName: string;
  publicSiteUrl: string;
  hasUnpublishedChanges: boolean;
  language: string;
  onInspectPreviewDrawer: (openerEl?: HTMLElement | null) => void;
  onInspectCatalogItem?: (item: SiteCatalogItem, openerEl?: HTMLElement | null) => void;
  onJumpToCatalog?: () => void;
}

const SocialBrandGlyph: React.FC<{ platform: SocialPlatformKey; size?: number }> = ({
  platform,
  size = 14,
}) => {
  switch (platform) {
    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.3z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.94C17.92 4.8 12 4.8 12 4.8s-5.92 0-7.64.45A2.75 2.75 0 0 0 2.42 7.19 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.94c1.72.45 7.64.45 7.64.45s5.92 0 7.64-.45a2.75 2.75 0 0 0 1.94-1.94A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81zM10 15.1V8.9l5.4 3.1L10 15.1z" />
        </svg>
      );
    case 'x':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
        </svg>
      );
    default:
      return <Globe size={size} aria-hidden="true" />;
  }
};

export const WebsitePreviewStudio: React.FC<WebsitePreviewStudioProps> = React.memo(({
  site,
  businessName,
  publicSiteUrl,
  hasUnpublishedChanges,
  language,
  onInspectPreviewDrawer,
  onInspectCatalogItem,
  onJumpToCatalog,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const deviceTransition = useTabTransition(device, { kind: 'segmented' });
  const [previewLang, setPreviewLang] = useState<'fr' | 'ar'>(
    site.defaultLang === 'ar' ? 'ar' : 'fr'
  );
  const previewLangTransition = useTabTransition(previewLang, { kind: 'segmented' });
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryTag, setActiveCategoryTag] = useState<string>('all');
  const [showHoursPanel, setShowHoursPanel] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<
    | { kind: 'catalog'; item: SiteCatalogItem }
    | { kind: 'showcase'; item: SiteShowcaseItem }
    | null
  >(null);
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({});
  const [selectedRequestItem, setSelectedRequestItem] = useState<string>('');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [trackProbe, setTrackProbe] = useState('');
  const [trackMessage, setTrackMessage] = useState<string | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
  const requestFormRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const triggerFeedback = (msg: string) => {
    setFeedbackToast(msg);
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedbackToast(null), 2200);
  };

  const tpl = useMemo(
    () => getCategoryWebsiteTemplate(site.context, site.tradeVariant),
    [site.context, site.tradeVariant]
  );

  const accentHex = site.draftContent.accentHex || tpl.accentHex || '#D4522F';
  const visibleCatalog = useMemo(
    () => site.catalogItems.filter((c) => c.isVisible).sort((a, b) => a.sortOrder - b.sortOrder),
    [site.catalogItems]
  );
  const visibleShowcase = useMemo(
    () => site.showcaseItems.filter((s) => s.isVisible).sort((a, b) => a.sortOrder - b.sortOrder),
    [site.showcaseItems]
  );
  const socialLinks = useMemo(
    () => extractConfiguredSocialLinks(site.settings.socialLinks),
    [site.settings.socialLinks]
  );

  const categoryTags = useMemo(() => {
    const tags = Array.from(
      new Set(
        visibleCatalog
          .map((c) => (previewLang === 'ar' ? c.descAr || c.descFr : c.descFr) || '')
          .map((t) => t.trim())
          .filter(Boolean)
      )
    );
    return tags.slice(0, 5);
  }, [visibleCatalog, previewLang]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCatalog = useMemo(() => {
    return visibleCatalog.filter((item) => {
      if (activeCategoryTag !== 'all') {
        const tag = ((previewLang === 'ar' ? item.descAr || item.descFr : item.descFr) || '').trim();
        if (tag !== activeCategoryTag) return false;
      }
      if (!normalizedQuery) return true;
      const hay = `${item.titleFr} ${item.titleAr || ''} ${item.descFr || ''} ${item.descAr || ''}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [visibleCatalog, activeCategoryTag, normalizedQuery, previewLang]);

  const filteredShowcase = useMemo(() => {
    if (!normalizedQuery) return visibleShowcase;
    return visibleShowcase.filter((sh) => {
      const hay = `${sh.titleFr} ${sh.titleAr || ''} ${sh.descFr || ''}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [visibleShowcase, normalizedQuery]);

  const heroTitle =
    previewLang === 'ar'
      ? site.draftContent.heroTitleAr || businessName
      : site.draftContent.heroTitleFr || businessName;
  const heroSubtitle =
    previewLang === 'ar'
      ? site.draftContent.heroSubtitleAr
      : site.draftContent.heroSubtitleFr;
  const aboutText =
    previewLang === 'ar' ? site.draftContent.aboutAr : site.draftContent.aboutFr;
  const ctaLabel =
    previewLang === 'ar'
      ? site.draftContent.ctaLabelAr
      : site.draftContent.ctaLabelFr;

  const totalSelectedQty = useMemo(
    () => Object.values(cartQuantities).reduce((acc, q) => acc + Math.max(0, q), 0),
    [cartQuantities]
  );
  const totalSelectedCentimes = useMemo(() => {
    return visibleCatalog.reduce((acc, item) => {
      const q = cartQuantities[item.id] || 0;
      if (q <= 0 || item.priceOnRequest) return acc;
      return acc + q * item.priceCentimes;
    }, 0);
  }, [visibleCatalog, cartQuantities]);

  const adjustItemQty = (item: SiteCatalogItem, delta: number) => {
    setCartQuantities((prev) => {
      const nextQty = Math.max(0, Math.min(99, (prev[item.id] || 0) + delta));
      return { ...prev, [item.id]: nextQty };
    });
    const title = previewLang === 'ar' ? item.titleAr || item.titleFr : item.titleFr;
    triggerFeedback(
      delta > 0
        ? previewLang === 'ar'
          ? `تمت إضافة: ${title}`
          : `Ajouté : ${title}`
        : previewLang === 'ar'
        ? `تم تحديث الكمية: ${title}`
        : `Quantité ajustée : ${title}`
    );
  };

  const selectForRequest = (title: string) => {
    setSelectedRequestItem(title);
    setInspectedCard(null);
    triggerFeedback(
      previewLang === 'ar' ? `تم اختيار: ${title}` : `Sélectionné : ${title}`
    );
    requestFormRef.current?.scrollIntoView({ behavior: motion.instant ? 'auto' : 'smooth', block: 'nearest' });
  };

  const surfaceBgClass =
    previewTheme === 'dark'
      ? tpl.surfaceTone === 'slate_technical'
        ? 'bg-[#12161B] text-white [--sq-stroke:rgba(255,255,255,0.14)]'
        : 'bg-[#171514] text-white [--sq-stroke:rgba(255,255,255,0.14)]'
      : tpl.surfaceTone === 'crisp_white'
      ? 'bg-[#FAFAFA] text-[#18181B] [--sq-stroke:rgba(23,19,15,0.11)]'
      : tpl.surfaceTone === 'slate_technical'
      ? 'bg-[#F3F5F8] text-[#0F172A] [--sq-stroke:rgba(15,23,42,0.12)]'
      : tpl.surfaceTone === 'calm_mineral'
      ? 'bg-[#F4F8F7] text-[#14201E] [--sq-stroke:rgba(20,32,30,0.11)]'
      : 'bg-[#FBF8F5] text-[#1C1917] [--sq-stroke:rgba(23,19,15,0.12)]';

  const cardSurfaceClass =
    previewTheme === 'dark'
      ? 'bg-[#1F1E1C] border-white/10 text-white'
      : 'bg-white border-black/10 text-[#18181B]';

  const headingFontStyle = useMemo<React.CSSProperties>(() => {
    if (previewLang === 'ar') return { fontFamily: "'Cairo', system-ui, sans-serif" };
    if (tpl.fontPairing === 'condensed_sans') {
      return { fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '-0.01em' };
    }
    if (tpl.fontPairing === 'editorial_serif') {
      return { fontFamily: "Georgia, 'Times New Roman', serif" };
    }
    return {};
  }, [previewLang, tpl.fontPairing]);

  const frameWidthClass =
    device === 'mobile'
      ? 'max-w-[390px]'
      : device === 'tablet'
      ? 'max-w-[700px]'
      : 'max-w-full';

  const gridColsClass =
    device === 'mobile'
      ? 'grid-cols-1'
      : tpl.layoutVariant === 'wholesale_matrix' || tpl.layoutVariant === 'clinic_directory' || tpl.layoutVariant === 'legal_counsel'
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-2 sm:grid-cols-3';

  return (
    <ScreenPod className="gap-4">
      {/* Studio Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            data-sq="tile"
            data-sq-border="none"
            className="w-9 h-9 bg-[#d4522f]/12 text-[var(--brand-text)] grid place-items-center shrink-0"
          >
            <Eye size={17} />
          </div>
          <div className="min-w-0">
            <h2 className="t-pod text-[var(--text-1)] dark:text-white truncate">
              {L('Interactive Storefront Studio', 'Aperçu interactif de la vitrine', 'معاينة المتجر التفاعلية')}
            </h2>
            <p className="t-cap text-[var(--text-2)] truncate">
              {tpl.templateKey} ·{' '}
              {hasUnpublishedChanges
                ? L('Live draft preview', 'Brouillon en direct', 'معاينة المسودة')
                : L('Synced with published version', 'Synchronisé en ligne', 'متزامن مع النسخة المنشورة')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            aria-label={L('Preview Device', 'Format d’aperçu', 'حجم المعاينة')}
            size="sm"
            value={device}
            onValueChange={(v) => setDevice(v as 'desktop' | 'tablet' | 'mobile')}
            onTransitionSettle={deviceTransition.notifySettled}
            options={[
              { value: 'desktop', icon: <Monitor size={14} />, label: L('Desktop', 'Bureau', 'حاسوب') },
              { value: 'tablet', icon: <Tablet size={14} />, label: L('Tablet', 'Tablette', 'لوحي') },
              { value: 'mobile', icon: <Smartphone size={14} />, label: L('Mobile', 'Mobile', 'هاتف') },
            ]}
          />

          <Segmented
            aria-label={L('Preview Language', 'Langue aperçu', 'لغة المعاينة')}
            size="sm"
            value={previewLang}
            onValueChange={(v) => setPreviewLang(v as 'fr' | 'ar')}
            onTransitionSettle={previewLangTransition.notifySettled}
            options={[
              { value: 'fr', label: 'FR' },
              { value: 'ar', label: 'AR' },
            ]}
          />

          <Button
            type="button"
            tone="soft"
            size="sm"
            iconOnly
            aria-label={L('Toggle preview light/dark mode', 'Basculer thème aperçu', 'تبديل المظهر')}
            onClick={() => setPreviewTheme((p) => (p === 'light' ? 'dark' : 'light'))}
          >
            {previewTheme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
          </Button>

          <Button
            type="button"
            tone="soft"
            size="sm"
            leading={<PanelRightOpen size={14} />}
            onClick={(e) => onInspectPreviewDrawer(e.currentTarget)}
            data-testid="website-inspect-preview-btn"
          >
            {L('Details & Versions', 'Détails & Versions', 'التفاصيل والنسخ')}
          </Button>
        </div>
      </div>

      <TabTransitionPanel
        isSwitching={deviceTransition.isSwitching || previewLangTransition.isSwitching}
        revealKey={`${deviceTransition.revealKey}-${previewLangTransition.revealKey}`}
        skeleton={<WebsiteStudioTabSkeleton tab="design" />}
      >
      {/* Morphing Architectural Viewport Frame */}
      <div className="w-full flex justify-center py-1">
        <div
          data-sq="panel"
          data-sq-border="solid"
          dir={previewLang === 'ar' ? 'rtl' : 'ltr'}
          className={`relative w-full ${frameWidthClass} transition-[max-width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden shadow-[0_20px_50px_rgba(23,19,15,0.12)] ${surfaceBgClass}`}
        >
          {/* Browser Chrome */}
          <div
            className={`px-4 py-2.5 flex items-center justify-between gap-3 border-b ${
              previewTheme === 'dark'
                ? 'bg-[#22201E] border-white/10'
                : 'bg-[#EFE9E2] border-black/10'
            }`}
          >
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
            </div>

            <div
              className={`flex-1 max-w-md mx-auto px-3 py-1 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 truncate ${
                previewTheme === 'dark' ? 'bg-black/35 text-white/80' : 'bg-white text-black/75'
              }`}
            >
              <Globe size={11} style={{ color: accentHex }} className="shrink-0" />
              <span className="truncate">/s/{site.slug}</span>
              <span className="opacity-50">·</span>
              <span className="text-[10px] font-semibold opacity-75 uppercase shrink-0">
                {site.status}
              </span>
            </div>

            <a
              href={publicSiteUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-semibold inline-flex items-center gap-1 hover:underline shrink-0"
              style={{ color: accentHex }}
            >
              <ExternalLink size={12} />
            </a>
          </div>

          {/* Click Feedback Toast inside Preview */}
          {feedbackToast && (
            <div
              role="status"
              aria-live="polite"
              className="sticky top-3 z-20 mx-auto w-fit max-w-[90%] px-3.5 py-2 rounded-xl text-xs font-semibold text-white shadow-lg flex items-center gap-2 animate-in fade-in duration-150"
              style={{ backgroundColor: accentHex }}
            >
              <CheckCircle2 size={14} className="shrink-0" />
              <span className="truncate">{feedbackToast}</span>
            </div>
          )}

          {/* Storefront Top Header with Live Search + Social Icons */}
          <header
            className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ${
              previewTheme === 'dark' ? 'border-white/10 bg-[#1B1917]/80' : 'border-black/10 bg-white/80'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {site.draftContent.logoUrl ? (
                <img
                  src={site.draftContent.logoUrl}
                  alt={businessName}
                  className="w-8 h-8 rounded-lg object-cover shrink-0 border border-black/10"
                />
              ) : (
                <div
                  className="w-8 h-8 rounded-lg grid place-items-center text-white text-xs font-bold shrink-0"
                  style={{ backgroundColor: accentHex }}
                >
                  {businessName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="font-bold text-sm truncate whitespace-nowrap">{businessName}</span>
            </div>

            {/* Live Top Search Bar */}
            <div
              className={`flex-1 min-w-[180px] ${
                device === 'mobile' ? 'order-3 basis-full' : 'max-w-xs'
              } relative`}
            >
              <Search
                size={14}
                className="absolute top-1/2 -translate-y-1/2 start-3 opacity-55 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchQuery('');
                }}
                placeholder={
                  previewLang === 'ar'
                    ? 'ابحث عن منتج أو خدمة...'
                    : 'Rechercher un article, service...'
                }
                aria-label={previewLang === 'ar' ? 'بحث' : 'Rechercher'}
                className={`w-full h-9 ps-9 pe-8 rounded-xl border text-xs outline-none transition-colors ${
                  previewTheme === 'dark'
                    ? 'bg-black/30 border-white/15 text-white placeholder:text-white/45 focus:border-white/40'
                    : 'bg-[#F8F6F3] border-black/10 text-[#18181B] placeholder:text-black/45 focus:border-black/30'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    triggerFeedback(previewLang === 'ar' ? 'تم مسح البحث' : 'Recherche réinitialisée');
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 -translate-y-1/2 end-2 p-1 rounded-md opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Social Links & Quick Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {socialLinks.slice(0, 4).map((soc) => (
                <a
                  key={soc.key}
                  href={soc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={soc.label}
                  onClick={() => triggerFeedback(`${soc.label}`)}
                  className={`w-8 h-8 rounded-lg border grid place-items-center transition-transform active:scale-95 ${
                    previewTheme === 'dark'
                      ? 'border-white/15 hover:bg-white/10 text-white/85'
                      : 'border-black/10 hover:bg-black/5 text-black/75'
                  }`}
                >
                  <SocialBrandGlyph platform={soc.key} size={13} />
                </a>
              ))}
              {totalSelectedQty > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    requestFormRef.current?.scrollIntoView({ behavior: motion.instant ? 'auto' : 'smooth', block: 'nearest' });
                    triggerFeedback(
                      previewLang === 'ar'
                        ? `${totalSelectedQty} عناصر في الطلب`
                        : `${totalSelectedQty} article(s) sélectionné(s)`
                    );
                  }}
                  className="h-8 px-2.5 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
                  style={{ backgroundColor: accentHex }}
                >
                  <ShoppingBag size={12} />
                  <span className="tabular-nums">{totalSelectedQty}</span>
                </button>
              )}
            </div>
          </header>

          {/* Storefront Content Canvas */}
          <div className="p-5 sm:p-7 space-y-8">
            {/* Category-Specific Hero */}
            <section
              className={`rounded-2xl border p-5 sm:p-7 ${cardSurfaceClass} ${
                tpl.heroStyle === 'split_feature' && device !== 'mobile'
                  ? 'grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-6 items-center'
                  : tpl.heroStyle === 'editorial_center'
                  ? 'text-center'
                  : ''
              }`}
              style={{
                backgroundImage:
                  tpl.heroStyle === 'calm_directory'
                    ? undefined
                    : `radial-gradient(420px circle at 90% 10%, ${accentHex}16, transparent 70%)`,
              }}
            >
              <div className={tpl.heroStyle === 'editorial_center' ? 'max-w-2xl mx-auto' : ''}>
                <div className="text-xs font-medium opacity-70 mb-2 flex flex-wrap items-center gap-1.5 justify-start">
                  <span
                    className={
                      tpl.heroStyle === 'editorial_center' ? 'mx-auto inline-flex items-center gap-1.5' : 'inline-flex items-center gap-1.5'
                    }
                  >
                    <span style={{ color: accentHex }} className="font-semibold">
                      {previewLang === 'ar' ? tpl.kickerAr : tpl.kickerFr}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {site.status === 'published'
                        ? previewLang === 'ar'
                          ? 'متاح أونلاين'
                          : 'En ligne'
                        : previewLang === 'ar'
                        ? 'معاينة المسودة'
                        : 'Aperçu brouillon'}
                    </span>
                  </span>
                </div>

                <h3
                  className="text-2xl sm:text-3xl font-bold tracking-tight mb-2.5 leading-[1.15] text-balance"
                  style={headingFontStyle}
                >
                  {heroTitle}
                </h3>
                <p className="text-sm opacity-80 leading-relaxed mb-2">{heroSubtitle}</p>
                {aboutText && <p className="text-xs opacity-65 leading-relaxed mb-5">{aboutText}</p>}

                <div
                  className={`flex flex-wrap items-center gap-2.5 ${
                    tpl.heroStyle === 'editorial_center' ? 'justify-center' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      requestFormRef.current?.scrollIntoView({ behavior: motion.instant ? 'auto' : 'smooth', block: 'nearest' });
                      triggerFeedback(ctaLabel);
                    }}
                    className="h-10 px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
                    style={{ backgroundColor: accentHex }}
                  >
                    <ShoppingBag size={14} />
                    <span>{ctaLabel}</span>
                  </button>

                  {site.draftContent.showHoursSection && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowHoursPanel((p) => !p);
                        triggerFeedback(
                          previewLang === 'ar' ? 'تم عرض أوقات العمل' : 'Horaires affichés'
                        );
                      }}
                      className={`h-10 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-transform duration-150 active:scale-[0.98] ${
                        previewTheme === 'dark'
                          ? 'border-white/15 bg-white/5 hover:bg-white/10'
                          : 'border-black/10 bg-black/[0.03] hover:bg-black/[0.06]'
                      }`}
                    >
                      <Clock size={13} />
                      <span>{previewLang === 'ar' ? 'أوقات العمل 09:00–18:00' : 'Horaires 09:00–18:00'}</span>
                      <ChevronDown
                        size={13}
                        className={`transition-transform ${showHoursPanel ? 'rotate-180' : ''}`}
                      />
                    </button>
                  )}

                  {site.settings.phone && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerFeedback(
                          previewLang === 'ar'
                            ? `اتصال: ${site.settings.phone}`
                            : `Appel : ${site.settings.phone}`
                        )
                      }
                      className={`h-10 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer tabular-nums transition-transform duration-150 active:scale-[0.98] ${
                        previewTheme === 'dark'
                          ? 'border-white/15 hover:bg-white/10'
                          : 'border-black/10 hover:bg-black/[0.04]'
                      }`}
                    >
                      <Phone size={13} />
                      <span>{site.settings.phone}</span>
                    </button>
                  )}
                </div>

                {showHoursPanel && (
                  <div
                    className={`mt-4 p-3 rounded-xl border text-xs grid grid-cols-2 sm:grid-cols-4 gap-2 text-start ${
                      previewTheme === 'dark'
                        ? 'border-white/10 bg-black/25'
                        : 'border-black/10 bg-[#F8F6F3]'
                    }`}
                  >
                    {Object.entries(site.settings.hours || {}).map(([day, slot]) => (
                      <div key={day} className="flex items-center justify-between gap-2">
                        <span className="font-semibold uppercase opacity-75">{day}</span>
                        <span className="tabular-nums opacity-80">
                          {slot.closed
                            ? previewLang === 'ar'
                              ? 'مغلق'
                              : 'Fermé'
                            : `${slot.open}–${slot.close}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Split Feature Right Rail (Category Highlights) */}
              {tpl.heroStyle === 'split_feature' && device !== 'mobile' && (
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    previewTheme === 'dark'
                      ? 'border-white/10 bg-black/25'
                      : 'border-black/10 bg-[#F9F7F4]'
                  }`}
                >
                  <div className="text-xs font-semibold opacity-75">
                    {previewLang === 'ar' ? tpl.highlightsHeadingAr : tpl.highlightsHeadingFr}
                  </div>
                  <div className="divide-y divide-black/10 dark:divide-white/10">
                    {tpl.highlights.map((hl) => (
                      <div key={hl.titleFr} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="text-xs font-semibold">
                          {previewLang === 'ar' ? hl.titleAr : hl.titleFr}
                        </div>
                        <div className="text-[11px] opacity-65">
                          {previewLang === 'ar' ? hl.metaAr : hl.metaFr}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Logistics Special Quick Tracker inside Preview */}
            {site.context === 'logistics_delivery' && (
              <section className={`rounded-2xl border p-4 sm:p-5 ${cardSurfaceClass} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold flex items-center gap-2" style={headingFontStyle}>
                    <Package size={15} style={{ color: accentHex }} />
                    <span>{previewLang === 'ar' ? 'تتبع الطرد السريع' : 'Suivi colis rapide'}</span>
                  </h4>
                  <span className="text-[11px] opacity-65">
                    {previewLang === 'ar' ? 'تجربة التتبع' : 'Simulateur de recherche'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={trackProbe}
                    onChange={(e) => setTrackProbe(e.target.value)}
                    placeholder={previewLang === 'ar' ? 'مثال: WEB-2026-0001' : 'Ex: WEB-2026-0001'}
                    className={`flex-1 min-w-[180px] h-10 px-3 rounded-xl border text-xs ${
                      previewTheme === 'dark'
                        ? 'bg-black/30 border-white/15 text-white'
                        : 'bg-[#F8F6F3] border-black/10 text-[#18181B]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const code = trackProbe.trim() || 'WEB-2026-0001';
                      setTrackMessage(
                        previewLang === 'ar'
                          ? `المرجع ${code}: جاهز للاستلام / قيد المعالجة`
                          : `Référence ${code} : Prise en charge confirmée`
                      );
                      triggerFeedback(
                        previewLang === 'ar' ? 'تم فحص التتبع' : 'Statut vérifié'
                      );
                    }}
                    className="h-10 px-4 rounded-xl text-white text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
                    style={{ backgroundColor: accentHex }}
                  >
                    {previewLang === 'ar' ? 'تحقق' : 'Vérifier'}
                  </button>
                </div>
                {trackMessage && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {trackMessage}
                  </p>
                )}
              </section>
            )}

            {/* Category Highlights Strip (when not already shown in split hero) */}
            {(tpl.heroStyle !== 'split_feature' || device === 'mobile') && (
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {tpl.highlights.map((hl) => (
                  <div
                    key={hl.titleFr}
                    className={`rounded-xl border p-4 space-y-1 ${cardSurfaceClass}`}
                  >
                    <div className="text-xs font-semibold">
                      {previewLang === 'ar' ? hl.titleAr : hl.titleFr}
                    </div>
                    <div className="text-[11px] opacity-65 leading-relaxed">
                      {previewLang === 'ar' ? hl.metaAr : hl.metaFr}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Interactive Catalog Section */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4
                    className="text-base sm:text-lg font-bold flex items-center gap-2"
                    style={headingFontStyle}
                  >
                    <Layers size={15} style={{ color: accentHex }} />
                    <span>{previewLang === 'ar' ? tpl.catalogHeadingAr : tpl.catalogHeadingFr}</span>
                    <span className="text-xs font-normal opacity-60 tabular-nums">
                      ({filteredCatalog.length})
                    </span>
                  </h4>
                </div>
                {onJumpToCatalog && (
                  <button
                    type="button"
                    onClick={onJumpToCatalog}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: accentHex }}
                  >
                    {previewLang === 'ar' ? 'تعديل الكتالوج' : 'Gérer le catalogue'}
                  </button>
                )}
              </div>

              {/* Interactive Category Filter Bar */}
              {categoryTags.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategoryTag('all');
                      triggerFeedback(previewLang === 'ar' ? 'عرض الكل' : 'Tous les éléments');
                    }}
                    className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-all active:scale-95 ${
                      activeCategoryTag === 'all'
                        ? 'text-white shadow-2xs'
                        : previewTheme === 'dark'
                        ? 'bg-white/5 text-white/75 hover:bg-white/10'
                        : 'bg-black/[0.04] text-black/75 hover:bg-black/[0.08]'
                    }`}
                    style={activeCategoryTag === 'all' ? { backgroundColor: accentHex } : undefined}
                  >
                    {previewLang === 'ar' ? 'الكل' : 'Tous'}
                  </button>
                  {categoryTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setActiveCategoryTag(tag);
                        triggerFeedback(tag);
                      }}
                      className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-all active:scale-95 ${
                        activeCategoryTag === tag
                          ? 'text-white shadow-2xs'
                          : previewTheme === 'dark'
                          ? 'bg-white/5 text-white/75 hover:bg-white/10'
                          : 'bg-black/[0.04] text-black/75 hover:bg-black/[0.08]'
                      }`}
                      style={activeCategoryTag === tag ? { backgroundColor: accentHex } : undefined}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}

              {visibleCatalog.length === 0 ? (
                <KineticEmptyStateMotion motionKey="preview_cat_empty">
                  <EmptyState
                    variant="compact"
                    icon={<Layers size={18} />}
                    title={
                      previewLang === 'ar'
                        ? 'لا توجد منتجات ظاهرة في الموقع'
                        : 'Aucun élément visible sur la vitrine'
                    }
                    description={
                      previewLang === 'ar'
                        ? 'قم بتفعيل العناصر من تبويب الكتالوج لعرضها للعملاء.'
                        : 'Activez des éléments dans Catalogue & Galerie pour les exposer ici.'
                    }
                    primaryAction={
                      onJumpToCatalog
                        ? {
                            label: previewLang === 'ar' ? 'فتح الكتالوج' : 'Ouvrir Catalogue',
                            onClick: onJumpToCatalog,
                          }
                        : undefined
                    }
                  />
                </KineticEmptyStateMotion>
              ) : filteredCatalog.length === 0 ? (
                <div className={`rounded-xl border p-6 text-center space-y-2 ${cardSurfaceClass}`}>
                  <p className="text-sm font-semibold">
                    {previewLang === 'ar'
                      ? 'لا توجد نتائج مطابقة للبحث'
                      : 'Aucun résultat ne correspond à votre recherche'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategoryTag('all');
                    }}
                    className="h-9 px-4 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: accentHex }}
                  >
                    {previewLang === 'ar' ? 'عرض جميع العناصر' : 'Réinitialiser la recherche'}
                  </button>
                </div>
              ) : (
                <div className={`grid gap-4 ${gridColsClass}`}>
                  {filteredCatalog.slice(0, 6).map((item) => {
                    const itemTitle = previewLang === 'ar' ? item.titleAr || item.titleFr : item.titleFr;
                    const itemDesc = previewLang === 'ar' ? item.descAr || item.descFr : item.descFr;
                    const qty = cartQuantities[item.id] || 0;
                    const priceText =
                      !site.draftContent.showPrices || item.priceOnRequest
                        ? previewLang === 'ar'
                          ? 'عند الطلب'
                          : 'Sur devis'
                        : `${centimesToDzd(item.priceCentimes).toLocaleString()} DZD`;

                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setInspectedCard({ kind: 'catalog', item });
                          triggerFeedback(itemTitle);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedCard({ kind: 'catalog', item });
                          }
                        }}
                        className={`group rounded-2xl border p-4 text-start flex flex-col justify-between gap-3 cursor-pointer transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 ${cardSurfaceClass}`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[11px] opacity-60 truncate">
                              {itemDesc || item.itemKind}
                            </span>
                            <span
                              className={`text-[11px] font-medium shrink-0 ${
                                item.available
                                  ? 'text-emerald-600 dark:text-emerald-300'
                                  : 'text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              {item.available
                                ? previewLang === 'ar'
                                  ? 'متوفر'
                                  : 'Disponible'
                                : previewLang === 'ar'
                                ? 'غير متوفر'
                                : 'Indisponible'}
                            </span>
                          </div>
                          <div className="text-sm font-semibold line-clamp-2 leading-snug">
                            {itemTitle}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2">
                          <span
                            className="text-sm font-bold tabular-nums"
                            style={{ color: accentHex }}
                          >
                            {priceText}
                          </span>

                          {item.available && (tpl.supportsDirectOrder || tpl.submissionKind === 'quote') ? (
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {qty > 0 && (
                                <>
                                  <button
                                    type="button"
                                    aria-label="Decrease quantity"
                                    onClick={() => adjustItemQty(item, -1)}
                                    className="w-7 h-7 rounded-lg border border-black/15 dark:border-white/20 grid place-items-center cursor-pointer active:scale-90"
                                  >
                                    <Minus size={12} />
                                  </button>
                                  <span className="w-5 text-center text-xs font-bold tabular-nums">
                                    {qty}
                                  </span>
                                </>
                              )}
                              <button
                                type="button"
                                aria-label="Add item"
                                onClick={() => adjustItemQty(item, 1)}
                                className="h-7 px-2.5 rounded-lg text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-95"
                                style={{ backgroundColor: accentHex }}
                              >
                                <Plus size={12} />
                                {qty === 0 && (
                                  <span>{previewLang === 'ar' ? 'أضف' : 'Ajouter'}</span>
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold opacity-65 group-hover:opacity-100">
                              {previewLang === 'ar' ? 'عرض التفاصيل' : 'Détails →'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Interactive Showcase Strip */}
            {site.draftContent.showShowcaseSection && filteredShowcase.length > 0 && (
              <section className="space-y-3">
                <span className="text-sm font-bold flex items-center gap-1.5" style={headingFontStyle}>
                  <ImageIcon size={14} style={{ color: accentHex }} />
                  {previewLang === 'ar' ? 'معرض الصور والأعمال' : 'Galerie & réalisations'}
                </span>
                <div className={`grid gap-3 ${device === 'mobile' ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                  {filteredShowcase.slice(0, 4).map((sh) => {
                    const shTitle = previewLang === 'ar' ? sh.titleAr || sh.titleFr : sh.titleFr;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => {
                          setInspectedCard({ kind: 'showcase', item: sh });
                          triggerFeedback(shTitle);
                        }}
                        className={`group rounded-xl border overflow-hidden text-start cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${cardSurfaceClass}`}
                      >
                        <div className="aspect-[4/3] overflow-hidden bg-black/5">
                          <img
                            src={sh.photoUrl}
                            alt={shTitle}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="p-2.5">
                          <div className="text-xs font-semibold truncate">{shTitle}</div>
                          {sh.priceCentimes ? (
                            <div className="text-[11px] font-bold tabular-nums" style={{ color: accentHex }}>
                              {centimesToDzd(sh.priceCentimes).toLocaleString()} DZD
                            </div>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Quick Interactive Request Summary Section */}
            <section
              ref={requestFormRef}
              className={`rounded-2xl border p-5 space-y-3 ${cardSurfaceClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold flex items-center gap-2" style={headingFontStyle}>
                  <Calendar size={15} style={{ color: accentHex }} />
                  <span>{ctaLabel}</span>
                </h4>
                {(totalSelectedQty > 0 || selectedRequestItem) && (
                  <span className="text-xs font-semibold tabular-nums" style={{ color: accentHex }}>
                    {totalSelectedQty > 0
                      ? `${totalSelectedQty}× · ${centimesToDzd(totalSelectedCentimes).toLocaleString()} DZD`
                      : selectedRequestItem}
                  </span>
                )}
              </div>
              <p className="text-xs opacity-70">
                {previewLang === 'ar'
                  ? 'نموذج الطلب التفاعلي يظهر هنا للزوار على الرابط العام.'
                  : 'Les clients confirment leurs coordonnées et leur sélection directement depuis ce bloc.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerFeedback(
                      previewLang === 'ar'
                        ? 'تمت محاكاة إرسال الطلب بنجاح'
                        : 'Simulation : demande envoyée au tableau des commandes'
                    )
                  }
                  className="h-10 px-4 rounded-xl text-white text-xs font-semibold cursor-pointer transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: accentHex }}
                >
                  {ctaLabel}
                </button>
                {totalSelectedQty > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCartQuantities({});
                      setSelectedRequestItem('');
                      triggerFeedback(
                        previewLang === 'ar' ? 'تم تفريغ الاختيار' : 'Sélection vidée'
                      );
                    }}
                    className={`h-10 px-3.5 rounded-xl border text-xs font-medium cursor-pointer ${
                      previewTheme === 'dark' ? 'border-white/15' : 'border-black/10'
                    }`}
                  >
                    {previewLang === 'ar' ? 'إعادة ضبط' : 'Réinitialiser'}
                  </button>
                )}
              </div>
            </section>

            {/* Footer with Social Links + Made by Atrium Badge */}
            <footer className="pt-5 border-t border-black/10 dark:border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs opacity-80">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} />
                  {previewLang === 'ar'
                    ? site.settings.addressAr || site.settings.addressFr || 'الجزائر · تغطية وطنية'
                    : site.settings.addressFr || site.settings.addressAr || 'Algérie · Couverture nationale'}
                </span>
                {site.settings.phone && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone size={13} />
                    {site.settings.phone}
                  </span>
                )}
              </div>

              {socialLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {socialLinks.map((soc) => (
                    <a
                      key={soc.key}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => triggerFeedback(`${soc.label}`)}
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-transform active:scale-95 ${
                        previewTheme === 'dark'
                          ? 'border-white/15 hover:bg-white/10 text-white/85'
                          : 'border-black/10 hover:bg-black/[0.04] text-black/80'
                      }`}
                    >
                      <SocialBrandGlyph platform={soc.key} size={12} />
                      <span>{soc.label}</span>
                    </a>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="opacity-60">© {new Date().getFullYear()} {businessName}</span>
                <a
                  href="https://atrium.dz"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerFeedback('Made by Atrium')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                    previewTheme === 'dark'
                      ? 'border-white/15 bg-white/[0.04] text-white/80 hover:text-white'
                      : 'border-black/10 bg-black/[0.02] text-black/70 hover:text-black'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-xs inline-block"
                    style={{ backgroundColor: accentHex }}
                    aria-hidden="true"
                  />
                  <span>
                    {previewLang === 'ar'
                      ? 'صُمم عبر Atrium'
                      : previewLang === 'fr'
                      ? 'Conçu avec Atrium'
                      : 'Made by Atrium'}
                  </span>
                </a>
              </div>
            </footer>
          </div>

          {/* Interactive In-Preview Detail Modal */}
          {inspectedCard && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setInspectedCard(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4 ${
                  previewTheme === 'dark'
                    ? 'bg-[#22201E] border-white/15 text-white'
                    : 'bg-white border-black/10 text-[#18181B]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs opacity-60">
                      {inspectedCard.kind === 'catalog'
                        ? inspectedCard.item.itemKind
                        : previewLang === 'ar'
                        ? 'معرض الأعمال'
                        : 'Galerie'}
                    </div>
                    <h4 className="text-base font-bold">
                      {previewLang === 'ar'
                        ? inspectedCard.item.titleAr || inspectedCard.item.titleFr
                        : inspectedCard.item.titleFr}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedCard(null)}
                    className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                    aria-label="Close"
                  >
                    <X size={16} />
                  </button>
                </div>

                {inspectedCard.item.photoUrl && (
                  <div className="aspect-[16/10] rounded-xl overflow-hidden bg-black/5">
                    <img
                      src={inspectedCard.item.photoUrl}
                      alt={inspectedCard.item.titleFr}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {(inspectedCard.item.descFr || inspectedCard.item.descAr) && (
                  <p className="text-xs opacity-80 leading-relaxed">
                    {previewLang === 'ar'
                      ? inspectedCard.item.descAr || inspectedCard.item.descFr
                      : inspectedCard.item.descFr}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                  {inspectedCard.kind === 'catalog' ? (
                    <>
                      <span className="text-sm font-bold tabular-nums" style={{ color: accentHex }}>
                        {!site.draftContent.showPrices || inspectedCard.item.priceOnRequest
                          ? previewLang === 'ar'
                            ? 'السعر عند الطلب'
                            : 'Prix sur devis'
                          : `${centimesToDzd(inspectedCard.item.priceCentimes).toLocaleString()} DZD`}
                      </span>
                      <div className="flex items-center gap-2">
                        {onInspectCatalogItem && (
                          <button
                            type="button"
                            onClick={(e) => {
                              const target = inspectedCard.item;
                              setInspectedCard(null);
                              onInspectCatalogItem(target, e.currentTarget);
                            }}
                            className="h-9 px-3 rounded-xl border border-black/15 dark:border-white/20 text-xs font-medium cursor-pointer"
                          >
                            {L('Edit in ERP', 'Fiche ERP', 'تعديل')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (tpl.supportsDirectOrder || tpl.submissionKind === 'quote') {
                              adjustItemQty(inspectedCard.item, 1);
                              setInspectedCard(null);
                            } else {
                              selectForRequest(
                                previewLang === 'ar'
                                  ? inspectedCard.item.titleAr || inspectedCard.item.titleFr
                                  : inspectedCard.item.titleFr
                              );
                            }
                          }}
                          className="h-9 px-4 rounded-xl text-white text-xs font-semibold cursor-pointer active:scale-95"
                          style={{ backgroundColor: accentHex }}
                        >
                          {tpl.supportsDirectOrder || tpl.submissionKind === 'quote'
                            ? previewLang === 'ar'
                              ? 'إضافة للطلب'
                              : 'Ajouter au panier'
                            : previewLang === 'ar'
                            ? 'اختيار وطلب'
                            : 'Choisir et demander'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        selectForRequest(
                          previewLang === 'ar'
                            ? inspectedCard.item.titleAr || inspectedCard.item.titleFr
                            : inspectedCard.item.titleFr
                        )
                      }
                      className="ms-auto h-9 px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: accentHex }}
                    >
                      {ctaLabel}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      </TabTransitionPanel>
    </ScreenPod>
  );
});

WebsitePreviewStudio.displayName = 'WebsitePreviewStudio';
