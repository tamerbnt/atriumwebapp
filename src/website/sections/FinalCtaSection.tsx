import React from 'react';
import { MessageCircle } from 'lucide-react';
import type { SiteModuleConfig } from '../../types';
import { MagneticButton } from '../motion/MagneticButton';
import { ensureAccessibleInk } from '../resources/themePresets';
import type { SiteRenderContext } from './types';
import { pickModuleHeader } from './types';

interface FinalCtaSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({
  ctx,
  module,
}) => {
  const hdr = pickModuleHeader(module, ctx.lang);
  const bg = '#0E0B0A';
  const fg = '#FBF8F5';
  const accentFg = ensureAccessibleInk(ctx.accentHex);
  const targetId =
    ctx.modules.find((m) => m.kind === 'form')?.id ||
    ctx.modules.find((m) => m.kind === 'listings' || m.kind === 'plans')?.id ||
    'contact';

  const whatsapp = (ctx.site.settings.whatsapp || '').replace(/[^0-9]/g, '');

  return (
    <section
      id={module.id}
      data-section-kind="final_cta"
      className="w-full"
      style={{
        backgroundColor: bg,
        color: fg,
        ['--a' as string]: ctx.accentHex,
        ['--a-fg' as string]: accentFg,
      }}
    >
      <div
        className="mx-auto w-full max-w-[1440px] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
        style={{ padding: '64px clamp(20px, 4.5vw, 64px)' }}
      >
        <div className="space-y-2 max-w-2xl text-start">
          {hdr.eyebrow && <span className="atr-cap">{hdr.eyebrow}</span>}
          <h2 className="atr-sec-title" style={{ color: fg }}>
            {hdr.heading || ctx.businessName}
          </h2>
          {hdr.subtitle && (
            <p className="text-sm text-[#CFC4B9] leading-relaxed">{hdr.subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <MagneticButton
            onClick={() => ctx.onScrollToSection(`#${targetId}`)}
          >
            {hdr.ctaLabel || ctx.site.draftContent.ctaLabelFr}
          </MagneticButton>
          {whatsapp && ctx.site.draftContent.allowWhatsappDirect && (
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn b1 sm no-underline inline-flex items-center gap-2"
              style={{
                backgroundColor: 'transparent',
                color: '#FBF8F5',
                border: '1.5px solid rgba(251,248,245,0.45)',
              }}
            >
              <MessageCircle size={15} />
              <span>WhatsApp</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
};
