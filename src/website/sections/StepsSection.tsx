import React from 'react';
import type { SiteModuleConfig } from '../../types';
import { RevealItem } from '../motion/RevealObserver';
import { getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface StepData {
  code: string;
  title: string;
  desc: string;
}

interface StepsSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const StepsSection: React.FC<StepsSectionProps> = ({ ctx, module }) => {
  const s = getWebsiteStrings(ctx.lang);
  const rawSteps = Array.isArray(ctx.customSections.steps)
    ? (ctx.customSections.steps as StepData[])
    : [];

  if (rawSteps.length === 0) {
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
      <div className="relative atr-cq-steps">
        {rawSteps.map((step, idx) => (
          <RevealItem key={`${step.code}-${idx}`} staggerIndex={idx}>
            <article className="k4 h-full flex flex-col gap-3 text-start relative">
              <div
                className="w-10 h-10 rounded-[10px] flex items-center justify-center font-bold text-base tabular-nums text-white shrink-0"
                style={{
                  backgroundColor: ctx.accentHex,
                  fontFamily: "'Barlow Condensed', sans-serif",
                }}
              >
                {step.code || String(idx + 1).padStart(2, '0')}
              </div>
              <h3
                className="text-xl font-bold uppercase tracking-wide"
                style={{
                  fontFamily: ctx.isRtl
                    ? "'Cairo', sans-serif"
                    : "'Barlow Condensed', sans-serif",
                }}
              >
                {step.title}
              </h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: 'var(--mod-muted, #5A534C)' }}
              >
                {step.desc}
              </p>
            </article>
          </RevealItem>
        ))}
      </div>
    </SectionShell>
  );
};
