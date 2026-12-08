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
      <div className="atr-cq-steps" style={{ gap: '28px' }}>
        {rawSteps.map((step, idx) => (
          <RevealItem key={`${step.code}-${idx}`} staggerIndex={idx}>
            <article className="h-full flex flex-col gap-2.5 text-start">
              <div
                className="text-4xl font-bold tabular-nums leading-none"
                style={{
                  color: ctx.accentHex,
                  fontFamily: ctx.isRtl
                    ? "'Cairo', sans-serif"
                    : "'Barlow Condensed', sans-serif",
                }}
              >
                {step.code || String(idx + 1).padStart(2, '0')}
              </div>
              <h3 className="atr-card-title">{step.title}</h3>
              <p
                className="text-sm leading-relaxed"
                style={{ color: 'var(--mod-muted, #524B45)' }}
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
