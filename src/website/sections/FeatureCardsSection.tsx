import React from 'react';
import type { SiteModuleConfig } from '../../types';
import { generateCardMotifSvg } from '../illustrations/generator';
import { RevealItem } from '../motion/RevealObserver';
import { getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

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

  if (fromCatalog.length === 0) {
    return (
      <SectionShell ctx={ctx} module={module}>
        {renderEmptyNotice(ctx.lang, s.emptySection)}
      </SectionShell>
    );
  }

  const colsCls =
    fromCatalog.length === 1
      ? 'grid-cols-1 max-w-2xl'
      : fromCatalog.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : fromCatalog.length === 3
          ? 'grid-cols-1 md:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className={`grid ${colsCls} gap-5`}>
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
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide"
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
    </SectionShell>
  );
};
