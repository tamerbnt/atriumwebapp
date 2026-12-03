import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Layers,
  MapPin,
  Monitor,
  Moon,
  PanelRightOpen,
  Phone,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
} from 'lucide-react';
import { Button, Segmented } from '@/atrium/core';
import { EmptyState } from '../../../atrium/components/EmptyState';
import { KineticEmptyStateMotion, ScreenPod } from '../../ui/kinetic';
import { centimesToDzd } from '../../../utils/money';
import type { BusinessSiteRecord, SiteCatalogItem } from '../../../types/index';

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
  const [previewLang, setPreviewLang] = useState<'fr' | 'ar'>(
    site.defaultLang === 'ar' ? 'ar' : 'fr'
  );
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light');

  const accentHex = site.draftContent.accentHex || '#D4522F';
  const visibleCatalog = site.catalogItems.filter((c) => c.isVisible);
  const visibleShowcase = site.showcaseItems.filter((s) => s.isVisible);

  const heroTitle =
    previewLang === 'ar'
      ? site.draftContent.heroTitleAr || businessName
      : site.draftContent.heroTitleFr || businessName;
  const heroSubtitle =
    previewLang === 'ar'
      ? site.draftContent.heroSubtitleAr
      : site.draftContent.heroSubtitleFr;
  const ctaLabel =
    previewLang === 'ar'
      ? site.draftContent.ctaLabelAr
      : site.draftContent.ctaLabelFr;

  const frameWidthClass =
    device === 'mobile'
      ? 'max-w-[375px]'
      : device === 'tablet'
      ? 'max-w-[680px]'
      : 'max-w-full';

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
              {hasUnpublishedChanges
                ? L('Previewing live draft edits · Unpublished changes pending', 'Aperçu du brouillon en direct · Modifications en attente', 'معاينة المسودة الحالية · تعديلات غير منشورة')
                : L('Synced with live published version', 'Synchronisé avec la version en ligne', 'متزامن مع النسخة المنشورة')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            aria-label={L('Preview Device', 'Format d’aperçu', 'حجم المعاينة')}
            size="sm"
            value={device}
            onValueChange={(v) => setDevice(v as 'desktop' | 'tablet' | 'mobile')}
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

      {/* Morphing Architectural Viewport Frame */}
      <div className="w-full flex justify-center py-1">
        <div
          data-sq="panel"
          data-sq-border="solid"
          dir={previewLang === 'ar' ? 'rtl' : 'ltr'}
          className={`w-full ${frameWidthClass} transition-[max-width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden shadow-[0_20px_50px_rgba(23,19,15,0.12)] ${
            previewTheme === 'dark'
              ? 'bg-[#171514] text-white [--sq-stroke:rgba(255,255,255,0.14)]'
              : 'bg-[#FBF8F5] text-[#1C1917] [--sq-stroke:rgba(23,19,15,0.12)]'
          }`}
        >
          {/* Browser Chrome */}
          <div
            className={`px-4 py-2.5 flex items-center justify-between gap-3 border-b ${
              previewTheme === 'dark'
                ? 'bg-[#22201E] border-white/10'
                : 'bg-[#F3EDE7] border-black/10'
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
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase shrink-0 ${
                  site.status === 'published'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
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

          {/* Storefront Content Canvas */}
          <div className="p-5 sm:p-6 space-y-6">
            {/* Hero Section */}
            <div
              data-sq="card"
              data-sq-border="solid"
              className={`relative overflow-hidden p-5 sm:p-7 ${
                previewTheme === 'dark' ? 'bg-[#22201E]' : 'bg-white'
              }`}
              style={{
                backgroundImage: `radial-gradient(360px circle at 92% 12%, ${accentHex}20, transparent 70%)`,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  {site.draftContent.logoUrl ? (
                    <img
                      src={site.draftContent.logoUrl}
                      alt={businessName}
                      className="w-11 h-11 rounded-xl object-cover shrink-0 border border-black/10"
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-xl grid place-items-center text-white font-bold shrink-0"
                      style={{ backgroundColor: accentHex }}
                    >
                      {businessName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="t-label font-bold truncate">{businessName}</div>
                    <div className="t-cap opacity-65 truncate">
                      {site.tradeVariant || site.templateKey}
                    </div>
                  </div>
                </div>
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1"
                  style={{ backgroundColor: `${accentHex}18`, color: accentHex }}
                >
                  <Sparkles size={12} />
                  {site.status === 'published'
                    ? previewLang === 'ar'
                      ? 'متاح أونلاين'
                      : 'En ligne'
                    : previewLang === 'ar'
                    ? 'مسودة معاينة'
                    : 'Brouillon'}
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight mb-2">
                {heroTitle}
              </h3>
              <p className="t-body opacity-75 max-w-xl mb-5">{heroSubtitle}</p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={(e) => onInspectPreviewDrawer(e.currentTarget)}
                  className="px-4 py-2 rounded-xl text-white t-small font-semibold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-transform hover:scale-[1.02]"
                  style={{ backgroundColor: accentHex }}
                >
                  <ShoppingBag size={14} />
                  <span>{ctaLabel}</span>
                </button>
                <span className="t-cap opacity-70 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06]">
                  <Clock size={12} />
                  {previewLang === 'ar' ? 'مفتوح اليوم 09:00–18:00' : 'Ouvert 09:00–18:00'}
                </span>
              </div>
            </div>

            {/* Live Catalog Preview Strip */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="t-small font-semibold flex items-center gap-1.5">
                  <Layers size={14} style={{ color: accentHex }} />
                  {previewLang === 'ar'
                    ? 'الكتالوج المعروض'
                    : 'Catalogue en vitrine'}
                  <span className="opacity-60 tabular-nums">({visibleCatalog.length})</span>
                </span>
                {onJumpToCatalog && (
                  <button
                    type="button"
                    onClick={onJumpToCatalog}
                    className="t-cap font-semibold hover:underline cursor-pointer"
                    style={{ color: accentHex }}
                  >
                    {previewLang === 'ar' ? 'تعديل الكتالوج' : 'Gérer le catalogue'}
                  </button>
                )}
              </div>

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
              ) : (
                <div
                  className={`grid gap-3 ${
                    device === 'mobile' ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {visibleCatalog.slice(0, 4).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-sq="card"
                      data-sq-border="solid"
                      onClick={(e) => onInspectCatalogItem?.(item, e.currentTarget)}
                      className={`p-3 text-left rtl:text-right flex flex-col justify-between gap-2 cursor-pointer transition-transform hover:-translate-y-0.5 ${
                        previewTheme === 'dark' ? 'bg-[#22201E]' : 'bg-white'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="t-small font-semibold line-clamp-1">
                          {previewLang === 'ar' ? item.titleAr || item.titleFr : item.titleFr}
                        </div>
                        <div className="t-cap opacity-65 tabular-nums">
                          {item.priceOnRequest
                            ? previewLang === 'ar'
                              ? 'حسب الطلب'
                              : 'Sur devis'
                            : `${centimesToDzd(item.priceCentimes).toLocaleString()} DZD`}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] opacity-75">
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                          <CheckCircle2 size={11} />
                          {previewLang === 'ar' ? 'متاح' : 'Disponible'}
                        </span>
                        {item.stockQty !== null && item.stockQty !== undefined && (
                          <span className="tabular-nums">×{item.stockQty}</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Showcase Strip */}
            {visibleShowcase.length > 0 ? (
              <div className="space-y-2.5">
                <span className="t-small font-semibold flex items-center gap-1.5">
                  <ImageIcon size={14} style={{ color: accentHex }} />
                  {previewLang === 'ar' ? 'معرض الصور' : 'Galerie Vitrine'}
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {visibleShowcase.slice(0, 4).map((sh) => (
                    <div
                      key={sh.id}
                      data-sq="ctl-sm"
                      className="overflow-hidden relative aspect-[4/3] bg-black/5"
                    >
                      <img
                        src={sh.photoUrl}
                        alt={sh.titleFr}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Footer Bar */}
            <div className="pt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 t-cap opacity-70">
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} />
                {previewLang === 'ar'
                  ? site.settings.addressAr || site.settings.addressFr || 'الجزائر · 58 ولاية'
                  : site.settings.addressFr || site.settings.addressAr || 'Algérie · 58 Wilayas'}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Phone size={12} />
                {site.settings.phone || '0550 00 00 00'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </ScreenPod>
  );
});

WebsitePreviewStudio.displayName = 'WebsitePreviewStudio';
