import React from 'react';
import type { SiteModuleConfig, WebsiteLanguage } from '../../types';
import { resolveModuleSurface } from '../resources/themePresets';
import type { SiteRenderContext } from './types';
import { pickModuleHeader } from './types';

interface SectionShellProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
  children: React.ReactNode;
  hideHeader?: boolean;
  className?: string;
}

export const SectionShell: React.FC<SectionShellProps> = ({
  ctx,
  module,
  children,
  hideHeader = false,
  className = '',
}) => {
  const surface = resolveModuleSurface(
    ctx.globalBackground,
    module.backgroundStyle,
    ctx.accentHex
  );
  const hdr = pickModuleHeader(module, ctx.lang);
  const isCompact = module.density === 'compact';

  const cssVars = {
    '--mod-bg': surface.bg,
    '--mod-card-bg': surface.cardBg,
    '--mod-fg': surface.fg,
    '--mod-muted': surface.muted,
    '--mod-line': surface.line,
    '--a': surface.accent,
    '--a-fg': surface.accentFg,
  } as React.CSSProperties;

  return (
    <section
      id={module.id}
      data-section-kind={module.kind}
      data-density={module.density || 'comfortable'}
      data-bg-style={module.backgroundStyle || 'inherit'}
      className={`w-full transition-colors ${className}`}
      style={{
        ...cssVars,
        backgroundColor: surface.bg,
        color: surface.fg,
        borderTop: `1px solid ${surface.line}`,
      }}
    >
      <div
        className="mx-auto w-full max-w-[1440px]"
        style={{
          padding: isCompact
            ? '36px clamp(20px, 4.5vw, 64px)'
            : '56px clamp(20px, 4.5vw, 64px)',
        }}
      >
        {!hideHeader && (hdr.eyebrow || hdr.heading) && (
          <header className="mb-8 flex flex-col gap-2 text-start">
            {hdr.eyebrow && <span className="atr-cap">{hdr.eyebrow}</span>}
            {hdr.heading && <h2 className="atr-sec-title">{hdr.heading}</h2>}
            {hdr.subtitle && (
              <p
                className="max-w-2xl text-[15px] leading-relaxed"
                style={{ color: surface.muted }}
              >
                {hdr.subtitle}
              </p>
            )}
          </header>
        )}
        {children}
      </div>
    </section>
  );
};

export function renderEmptyNotice(lang: WebsiteLanguage, message: string) {
  return (
    <div
      data-empty-section="true"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="rounded-[12px] border border-dashed px-5 py-8 text-center text-sm opacity-75"
      style={{ borderColor: 'var(--mod-line, #E4DCD5)' }}
    >
      {message}
    </div>
  );
}
