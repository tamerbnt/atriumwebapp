import React, { useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Eye,
  Globe,
  Monitor,
  Palette,
  PanelRightOpen,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { Button, Segmented } from '@/atrium/core';
import { ScreenPod } from '../../ui/kinetic';
import { useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { WebsiteStudioTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import { getCategoryWebsiteTemplate } from '../../../utils/categoryContextRegistry';
import type {
  BusinessSiteRecord,
  SiteBackgroundTreatment,
  SiteCatalogItem,
  WebsiteLanguage,
} from '../../../types/index';
import { SiteRenderer } from '../../../website/SiteRenderer';

export interface WebsitePreviewStudioProps {
  site: BusinessSiteRecord;
  businessName: string;
  publicSiteUrl: string;
  hasUnpublishedChanges: boolean;
  language: string;
  onInspectPreviewDrawer: (openerEl?: HTMLElement | null) => void;
  onInspectCatalogItem?: (
    item: SiteCatalogItem,
    openerEl?: HTMLElement | null
  ) => void;
  onJumpToCatalog?: () => void;
}

export const WebsitePreviewStudio: React.FC<WebsitePreviewStudioProps> = React.memo(
  ({
    site,
    businessName,
    publicSiteUrl,
    hasUnpublishedChanges,
    language,
    onInspectPreviewDrawer,
    onJumpToCatalog,
  }) => {
    const isAr = language === 'ar';
    const isFr = language === 'fr';
    const L = (en: string, fr: string, ar: string) =>
      isAr ? ar : isFr ? fr : en;

    const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>(
      'desktop'
    );
    const deviceTransition = useTabTransition(device, { kind: 'segmented' });
    const [previewLang, setPreviewLang] = useState<WebsiteLanguage>(
      site.defaultLang || 'fr'
    );
    const previewLangTransition = useTabTransition(previewLang, {
      kind: 'segmented',
    });
    const [qaMode, setQaMode] = useState<'theme' | 'wireframe'>('theme');
    const scrollViewportRef = useRef<HTMLDivElement | null>(null);
    const overlayContainerRef = useRef<HTMLDivElement | null>(null);

    const tpl = useMemo(
      () => getCategoryWebsiteTemplate(site.context, site.tradeVariant),
      [site.context, site.tradeVariant]
    );

    const forcedBg: SiteBackgroundTreatment | undefined =
      qaMode === 'wireframe' ? 'wireframe_qa' : undefined;

    const frameMaxWidth =
      device === 'mobile'
        ? 'max-w-[390px]'
        : device === 'tablet'
          ? 'max-w-[768px]'
          : 'max-w-full';

    return (
      <ScreenPod className="gap-4">
        {/* Studio Preview Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              data-sq="tile"
              data-sq-border="none"
              className="w-9 h-9 bg-[var(--atr-hl)] text-[var(--brand-text)] grid place-items-center shrink-0"
            >
              <Eye size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="t-pod text-[var(--ink)] truncate">
                {L(
                  'Live Template Studio',
                  'Aperçu en direct du modèle',
                  'معاينة القالب التفاعلية'
                )}
              </h2>
              <p className="t-cap text-[var(--muted)] truncate">
                {tpl.templateKey} ·{' '}
                {hasUnpublishedChanges
                  ? L('Draft live preview', 'Brouillon en direct', 'مسودة مباشرة')
                  : L(
                      'Synced with published version',
                      'Synchronisé en ligne',
                      'متزامن مع النسخة المنشورة'
                    )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              aria-label={L('Preview Device', 'Format d’aperçu', 'حجم المعاينة')}
              size="sm"
              value={device}
              onValueChange={(v) =>
                setDevice(v as 'desktop' | 'tablet' | 'mobile')
              }
              onTransitionSettle={deviceTransition.notifySettled}
              options={[
                {
                  value: 'desktop',
                  icon: <Monitor size={14} />,
                  label: L('Desktop', 'Bureau', 'حاسوب'),
                },
                {
                  value: 'tablet',
                  icon: <Tablet size={14} />,
                  label: L('Tablet', 'Tablette', 'لوحي'),
                },
                {
                  value: 'mobile',
                  icon: <Smartphone size={14} />,
                  label: L('Mobile', 'Mobile', 'هاتف'),
                },
              ]}
            />

            <Segmented
              aria-label={L('Preview Language', 'Langue aperçu', 'لغة المعاينة')}
              size="sm"
              value={previewLang}
              onValueChange={(v) => setPreviewLang(v as WebsiteLanguage)}
              onTransitionSettle={previewLangTransition.notifySettled}
              options={[
                { value: 'fr', label: 'FR' },
                { value: 'ar', label: 'AR' },
                { value: 'en', label: 'EN' },
              ]}
            />

            <Button
              type="button"
              tone={qaMode === 'wireframe' ? 'accent' : 'soft'}
              size="sm"
              leading={<Palette size={14} />}
              onClick={() =>
                setQaMode((prev) => (prev === 'theme' ? 'wireframe' : 'theme'))
              }
              title={L('Wireframe QA Mode', 'Mode Filaire QA', 'نمط المراجعة الهيكلية')}
            >
              {qaMode === 'wireframe' ? 'QA' : L('Theme', 'Thème', 'المظهر')}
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
          isSwitching={
            deviceTransition.isSwitching || previewLangTransition.isSwitching
          }
          revealKey={`${deviceTransition.revealKey}-${previewLangTransition.revealKey}`}
          skeleton={<WebsiteStudioTabSkeleton tab="design" />}
        >
          <div className="w-full flex justify-center py-1">
            <div
              data-sq="panel"
              data-sq-border="solid"
              className={`relative w-full ${frameMaxWidth} transition-[max-width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden shadow-[0_20px_50px_rgba(23,19,15,0.12)] bg-[#FBF8F5]`}
            >
              {/* Browser Chrome */}
              <div className="px-4 py-2.5 flex items-center justify-between gap-3 border-b bg-[#EFE9E2] border-black/10">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                </div>

                <div className="flex-1 max-w-md mx-auto px-3 py-1 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 truncate bg-white text-black/75">
                  <Globe
                    size={11}
                    style={{ color: site.draftContent.accentHex }}
                    className="shrink-0"
                  />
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
                  style={{ color: site.draftContent.accentHex }}
                >
                  <ExternalLink size={12} />
                </a>
              </div>

              {/* Embedded Contained Scroll Viewport with Lenis + Preview Overlay Portal */}
              <div className="relative w-full h-[720px]">
                <div
                  ref={scrollViewportRef}
                  className="w-full h-full overflow-y-auto overflow-x-hidden relative"
                >
                  <SiteRenderer
                    site={site}
                    businessName={businessName}
                    lang={previewLang}
                    onLangChange={setPreviewLang}
                    scrollContainerRef={scrollViewportRef}
                    overlayContainerRef={overlayContainerRef}
                    previewDevice={device}
                    forcedBackground={forcedBg}
                    isEditorPreview={true}
                    onJumpToCatalog={onJumpToCatalog}
                    onVerifyVoucher={async (code) => {
                      try {
                        const res = await fetch(
                          `/api/public/sites/${encodeURIComponent(site.slug)}/validate-voucher`,
                          {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ code }),
                          }
                        );
                        const data = (await res.json()) as {
                          ok?: boolean;
                          rewardKind?: string;
                          rewardValue?: number;
                          discountCentimes?: number;
                        };
                        if (!res.ok || !data?.ok) return { valid: false };
                        const discountLabel =
                          data.rewardKind === 'percent' && data.rewardValue
                            ? `(-${data.rewardValue}%)`
                            : data.discountCentimes
                              ? `(-${Math.round(data.discountCentimes / 100)} DZD)`
                              : '';
                        return { valid: true, discountLabel };
                      } catch {
                        return { valid: false };
                      }
                    }}
                    onTrackParcel={async (trackingCode) => {
                      try {
                        const res = await fetch(
                          `/api/public/sites/${encodeURIComponent(site.slug)}/track?ref=${encodeURIComponent(trackingCode)}`
                        );
                        const data = (await res.json()) as {
                          found?: boolean;
                          status?: string;
                          wilayaName?: string;
                          updatedAt?: string;
                        };
                        if (!res.ok || !data?.found) return { found: false };
                        const st = (data.status || '').toLowerCase();
                        const stageIndex = st.includes('deliver') || st.includes('livr')
                          ? 3
                          : st.includes('transit') || st.includes('dispatch') || st.includes('route')
                            ? 2
                            : st.includes('confirm') || st.includes('pack')
                              ? 1
                              : 0;
                        return {
                          found: true,
                          stageIndex,
                          statusLabel: data.status,
                          destination: data.wilayaName,
                          updatedAt: data.updatedAt,
                        };
                      } catch {
                        return { found: false };
                      }
                    }}
                  />
                </div>
                <div
                  ref={overlayContainerRef}
                  className="pointer-events-none absolute inset-0 z-30"
                />
              </div>
            </div>
          </div>
        </TabTransitionPanel>
      </ScreenPod>
    );
  }
);

WebsitePreviewStudio.displayName = 'WebsitePreviewStudio';
