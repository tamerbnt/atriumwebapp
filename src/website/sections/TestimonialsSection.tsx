import React from 'react';
import { Star } from 'lucide-react';
import type { SiteModuleConfig } from '../../types';
import { RevealItem } from '../motion/RevealObserver';
import { PDF_EXACT_SURFACE_TOKENS } from '../resources/themePresets';
import { getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface TestimonialItem {
  quote: string;
  author: string;
}

interface TestimonialsSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({
  ctx,
  module,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const raw = Array.isArray(ctx.customSections.testimonials)
    ? (ctx.customSections.testimonials as TestimonialItem[])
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
      <div className="atr-cq-g3">
        {raw.slice(0, 6).map((item, idx) => (
          <RevealItem key={`${item.author}-${idx}`} staggerIndex={idx}>
            <blockquote className="k4 h-full flex flex-col justify-between gap-4 text-start">
              <div className="space-y-3">
                <div
                  className="flex items-center gap-0.5"
                  style={{ color: PDF_EXACT_SURFACE_TOKENS.ratingGold }}
                  aria-label="5 stars"
                >
                  {[0, 1, 2, 3, 4].map((starIdx) => (
                    <Star key={starIdx} size={14} fill="currentColor" />
                  ))}
                </div>
                <p className="text-[15px] leading-relaxed font-medium">
                  {item.quote}
                </p>
              </div>
              <footer
                className="text-xs font-bold uppercase tracking-wider pt-2 border-t border-[var(--mod-line,#E4DCD5)]"
                style={{ color: ctx.accentHex }}
              >
                {item.author}
              </footer>
            </blockquote>
          </RevealItem>
        ))}
      </div>
    </SectionShell>
  );
};
