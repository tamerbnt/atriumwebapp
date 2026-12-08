import React, { Suspense, useEffect, useMemo, useState } from 'react';
import type { SiteModuleConfig } from '../../types';
import { generateCardMotifSvg } from '../illustrations/generator';
import type { MapPinKind, MapPinMarker } from '../maps/mapUtils';
import { RevealItem } from '../motion/RevealObserver';
import { getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

const LazyLocationGoogleMap = React.lazy(() =>
  import('../maps/LocationGoogleMap').then((m) => ({
    default: m.LocationGoogleMap,
  }))
);

interface FeatureCardData {
  id?: string;
  title: string;
  desc: string;
  tag?: string;
}

interface FeatureCardsSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const FeatureCardsSection: React.FC<FeatureCardsSectionProps> = ({
  ctx,
  module,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const customKey =
    module.id === 'feature_cards_2' ||
    module.variant === 'secondary' ||
    module.variant === 'patient_info_3' ||
    module.variant === 'zones_3'
      ? 'featureCardsSecondary'
      : 'featureCards';
  const rawList = ctx.customSections[customKey];
  const fromCustom: FeatureCardData[] = Array.isArray(rawList)
    ? (rawList as FeatureCardData[])
    : [];

  // Derive fallback from catalog categories or practice areas if custom list is unset
  const fromCatalog: FeatureCardData[] =
    fromCustom.length > 0
      ? fromCustom
      : ctx.catalogItems
          .filter((i) => i.isVisible)
          .slice(0, 6)
          .map((i) => ({
            id: i.id,
            title: ctx.lang === 'ar' ? i.titleAr || i.titleFr : i.titleFr,
            desc:
              (ctx.lang === 'ar' ? i.descAr || i.descFr : i.descFr) || '',
            tag: ctx.lang === 'ar' ? i.badgeAr || i.badgeFr : i.badgeFr,
          }));

  const isLogisticsZonesMap =
    module.variant === 'zones_3' && ctx.category === 'logistics_delivery';

  const zonePins = useMemo<MapPinMarker[]>(() => {
    if (!isLogisticsZonesMap) return [];
    const base: MapPinMarker[] = ctx.locations.map((loc) => ({
      id: loc.id,
      label: loc.name || loc.labelFr || s.addressLabel,
      subLabel: (loc.pinKind || 'hub').toUpperCase(),
      address: loc.formattedAddress || loc.address || loc.addressFr,
      lat: loc.lat,
      lng: loc.lng,
      placeId: loc.placeId,
      pinKind: loc.pinKind || 'hub',
    }));
    const rawPins = ctx.customSections.mapPins;
    if (Array.isArray(rawPins)) {
      for (const item of rawPins) {
        if (!item || typeof item !== 'object') continue;
        const r = item as Record<string, unknown>;
        const lat = Number(r.lat);
        const lng = Number(r.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        base.push({
          id: String(r.id || `zone-pin-${base.length}`),
          label: String(r.label || r.name || s.addressLabel),
          subLabel: r.subLabel ? String(r.subLabel) : 'RELAY',
          address: r.address ? String(r.address) : undefined,
          lat,
          lng,
          placeId: r.placeId ? String(r.placeId) : undefined,
          pinKind: (r.pinKind as MapPinKind) || 'relay',
        });
      }
    }
    return base;
  }, [isLogisticsZonesMap, ctx.locations, ctx.customSections.mapPins, s.addressLabel]);

  if (fromCatalog.length === 0) {
    return (
      <SectionShell ctx={ctx} module={module}>
        {renderEmptyNotice(
          ctx.lang,
          s.emptySection,
          ctx.isEditorPreview
            ? {
                onAddFirst: () => ctx.onJumpToCatalog?.(module.kind, module.id),
                onFillSample: ctx.onFillSectionSample
                  ? () => ctx.onFillSectionSample?.(module.kind, module.id)
                  : undefined,
                category: ctx.category,
                accentHex: ctx.accentHex,
              }
            : undefined
        )}
      </SectionShell>
    );
  }

  const colsCls =
    fromCatalog.length === 1
      ? 'grid grid-cols-1 max-w-2xl gap-5'
      : fromCatalog.length === 2
        ? 'atr-cq-g2'
        : fromCatalog.length === 3
          ? 'atr-cq-g3'
          : 'atr-cq-g4';

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="space-y-6">
        <div className={colsCls}>
          {fromCatalog.map((card, idx) => {
            const motifIdx = idx % 6;
            const cardSvg = generateCardMotifSvg(motifIdx, ctx.accentHex);
            return (
              <RevealItem key={card.id || `${card.title}-${idx}`} staggerIndex={idx}>
                <article
                  className="k4 h-full flex flex-col justify-between gap-4 text-start cursor-pointer"
                  onClick={() => {
                    const target =
                      ctx.modules.find((m) => m.kind === 'listings' || m.kind === 'form')
                        ?.id || 'final_cta';
                    ctx.onSelectForForm({ notes: card.title });
                    ctx.onScrollToSection(`#${target}`);
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="art w-12 h-12 rounded-[10px] overflow-hidden bg-[#0E0B0A] shrink-0"
                        dangerouslySetInnerHTML={{ __html: cardSvg }}
                      />
                      {card.tag && (
                        <span
                          className="px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide"
                          style={{
                            backgroundColor: `${ctx.accentHex}1F`,
                            color: ctx.accentHex,
                          }}
                        >
                          {card.tag}
                        </span>
                      )}
                    </div>
                    <h3
                      className="text-xl font-bold uppercase tracking-wide"
                      style={{
                        fontFamily: ctx.isRtl
                          ? "'Cairo', sans-serif"
                          : "'Barlow Condensed', sans-serif",
                      }}
                    >
                      {card.title}
                    </h3>
                    {card.desc && (
                      <p
                        className="text-sm leading-relaxed"
                        style={{ color: 'var(--mod-muted, #5A534C)' }}
                      >
                        {card.desc}
                      </p>
                    )}
                  </div>
                </article>
              </RevealItem>
            );
          })}
        </div>

        {isLogisticsZonesMap && isClient && zonePins.length > 0 && (
          <Suspense fallback={null}>
            <LazyLocationGoogleMap
              locations={[]}
              pins={zonePins}
              lang={ctx.lang}
              accentHex={ctx.accentHex}
              heightPx={300}
            />
          </Suspense>
        )}
      </div>
    </SectionShell>
  );
};
