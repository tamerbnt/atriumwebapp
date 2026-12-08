import React from 'react';
import type { SiteModuleConfig } from '../../types';
import { RevealItem } from '../motion/RevealObserver';
import { getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface MilestoneItem {
  code: string;
  title: string;
  desc: string;
}

interface MilestonesSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const MilestonesSection: React.FC<MilestonesSectionProps> = ({
  ctx,
  module,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const raw = Array.isArray(ctx.customSections.milestones)
    ? (ctx.customSections.milestones as MilestoneItem[])
    : [];

  if (raw.length === 0) {
    return (
      <SectionShell ctx={ctx} module={module}>
        {renderEmptyNotice(
          ctx.lang,
          s.emptySection,
          ctx.isEditorPreview
            ? {
                category: ctx.category,
                accentHex: ctx.accentHex,
                onAddFirst: () => ctx.onJumpToCatalog?.(module.kind, module.id),
                onFillSample: ctx.onFillSectionSample
                  ? () => ctx.onFillSectionSample?.(module.kind, module.id)
                  : undefined,
              }
            : undefined
        )}
      </SectionShell>
    );
  }

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="relative space-y-4">
        {raw.map((item, idx) => (
          <RevealItem key={`${item.code}-${idx}`} staggerIndex={idx}>
            <div className="k4 atr-cq-row text-start" style={{ gap: '16px' }}>
              <div
                className="w-14 h-10 rounded-lg flex items-center justify-center font-bold text-sm tracking-widest shrink-0 text-white"
                style={{
                  backgroundColor: ctx.accentHex,
                  fontFamily: "'Barlow Condensed', sans-serif",
                }}
              >
                {item.code}
              </div>
              <div className="space-y-1 flex-1">
                <h3
                  className="text-xl font-bold uppercase tracking-wide"
                  style={{
                    fontFamily: ctx.isRtl
                      ? "'Cairo', sans-serif"
                      : "'Barlow Condensed', sans-serif",
                  }}
                >
                  {item.title}
                </h3>
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: 'var(--mod-muted, #5A534C)' }}
                >
                  {item.desc}
                </p>
              </div>
            </div>
          </RevealItem>
        ))}
      </div>
    </SectionShell>
  );
};
