import React from 'react';
import { MessageCircle } from 'lucide-react';
import type { SiteModuleConfig } from '../../types';
import {
  generateCategoryHeroSvg,
  sanitizeSvgMarkup,
} from '../illustrations/generator';
import { MagneticButton } from '../motion/MagneticButton';
import { RevealItem } from '../motion/RevealObserver';
import { PDF_EXACT_SURFACE_TOKENS, resolveModuleSurface } from '../resources/themePresets';
import type { SiteRenderContext } from './types';
import { pickLocalized } from './types';

interface HeroSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
  parallaxRef: React.RefObject<HTMLDivElement | null>;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  ctx,
  module,
  parallaxRef,
}) => {
  const surface = resolveModuleSurface(
    ctx.globalBackground,
    module.backgroundStyle,
    ctx.accentHex
  );

  const eyebrow = pickLocalized(ctx.lang, {
    fr: module.eyebrowFr || ctx.blueprint.heroEyebrowFr,
    ar: module.eyebrowAr || ctx.blueprint.heroEyebrowAr,
    en: module.eyebrowEn || ctx.blueprint.heroEyebrowEn,
  });

  const title = pickLocalized(ctx.lang, {
    fr: module.headingFr || ctx.site.draftContent.heroTitleFr,
    ar: module.headingAr || ctx.site.draftContent.heroTitleAr,
    en: module.headingEn || ctx.site.draftContent.heroTitleEn || ctx.site.draftContent.heroTitleFr,
  });

  const subtitle = pickLocalized(ctx.lang, {
    fr: module.subtitleFr || ctx.site.draftContent.heroSubtitleFr,
    ar: module.subtitleAr || ctx.site.draftContent.heroSubtitleAr,
    en:
      module.subtitleEn ||
      ctx.site.draftContent.heroSubtitleEn ||
      ctx.site.draftContent.heroSubtitleFr,
  });

  const primaryCta = pickLocalized(ctx.lang, {
    fr: module.ctaLabelFr || ctx.site.draftContent.ctaLabelFr,
    ar: module.ctaLabelAr || ctx.site.draftContent.ctaLabelAr,
    en:
      module.ctaLabelEn ||
      ctx.site.draftContent.ctaLabelEn ||
      ctx.site.draftContent.ctaLabelFr,
  });

  const secondaryLabel = pickLocalized(ctx.lang, {
    fr: ctx.blueprint.secondaryCtaFr,
    ar: ctx.blueprint.secondaryCtaAr,
    en: ctx.blueprint.secondaryCtaEn,
  });

  const trustBadges =
    ctx.lang === 'ar'
      ? ctx.blueprint.trustBadgesAr
      : ctx.lang === 'en'
        ? ctx.blueprint.trustBadgesEn
        : ctx.blueprint.trustBadgesFr;

  const targetFormId =
    ctx.modules.find((m) => m.kind === 'form')?.id ||
    ctx.modules.find((m) => m.kind === 'listings' || m.kind === 'plans')?.id ||
    'final_cta';

  const secondaryTargetId =
    ctx.modules.find((m) => m.kind === 'plans' || m.kind === 'listings' || m.kind === 'schedule')?.id ||
    targetFormId;

  const visualMode = ctx.site.draftContent.heroVisualMode || 'generated_svg';
  const photoUrl = ctx.site.draftContent.coverUrl;
  const customSvgRaw = ctx.site.draftContent.heroIllustrationConfig?.customSvgMarkup;

  const generatedSvg = generateCategoryHeroSvg({
    category: ctx.category,
    accentHex: surface.accent,
    motif: ctx.site.draftContent.heroIllustrationConfig?.motif,
    seed: ctx.site.draftContent.heroIllustrationConfig?.seed,
    hueShift: ctx.site.draftContent.heroIllustrationConfig?.hueShift,
  });

  const sanitizedCustom =
    visualMode === 'custom_svg' && customSvgRaw
      ? sanitizeSvgMarkup(customSvgRaw)
      : null;
  const customSvgClean =
    sanitizedCustom && sanitizedCustom.ok ? sanitizedCustom.svg : '';

  const whatsappNum = (ctx.site.settings.whatsapp || '').replace(/[^0-9]/g, '');
  const whatsappUrl =
    ctx.site.draftContent.allowWhatsappDirect && whatsappNum
      ? `https://wa.me/${whatsappNum}`
      : undefined;

  return (
    <section
      id="hero"
      data-section-kind="hero"
      className="w-full overflow-hidden"
      style={{
        background: surface.backgroundCss || surface.bg,
        color: surface.fg,
        ['--a' as string]: surface.accent,
        ['--a-fg' as string]: surface.accentFg,
      }}
    >
      <div
        className="mx-auto w-full max-w-[1440px] grid grid-cols-1 lg:grid-cols-12 items-center gap-10"
        style={{
          minHeight: `${PDF_EXACT_SURFACE_TOKENS.heroHeight}px`,
          padding: '44px clamp(20px, 4.5vw, 64px)',
        }}
      >
        <div className="lg:col-span-6 flex flex-col items-start gap-5 text-start">
          <RevealItem staggerIndex={0}>
            <span className="atr-cap">{eyebrow}</span>
          </RevealItem>

          <RevealItem staggerIndex={1}>
            <h1 className="atr-hero-title">{title}</h1>
          </RevealItem>

          <RevealItem staggerIndex={2}>
            <p
              className="max-w-xl text-[16px] leading-relaxed"
              style={{ color: surface.muted }}
            >
              {subtitle}
            </p>
          </RevealItem>

          <RevealItem staggerIndex={3}>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MagneticButton
                onClick={() => ctx.onScrollToSection(`#${targetFormId}`)}
              >
                {primaryCta}
              </MagneticButton>

              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn b1 gh no-underline inline-flex items-center gap-2"
                >
                  <MessageCircle size={16} />
                  <span>WhatsApp</span>
                </a>
              ) : (
                <MagneticButton
                  variant="ghost"
                  onClick={() => ctx.onScrollToSection(`#${secondaryTargetId}`)}
                >
                  {secondaryLabel}
                </MagneticButton>
              )}
            </div>
          </RevealItem>

          <RevealItem staggerIndex={4}>
            <ul
              className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-[13px] font-medium"
              style={{ color: surface.muted }}
            >
              {trustBadges.map((badge, i) => (
                <li key={i} className="inline-flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full inline-block"
                    style={{ backgroundColor: surface.accent }}
                  />
                  <span>{badge}</span>
                </li>
              ))}
            </ul>
          </RevealItem>
        </div>

        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <div
            ref={parallaxRef}
            id="px"
            className="pxl w-full overflow-hidden shadow-2xl relative"
            style={{
              maxWidth: `${PDF_EXACT_SURFACE_TOKENS.heroStageWidth}px`,
              aspectRatio: '560 / 440',
              borderRadius: `${PDF_EXACT_SURFACE_TOKENS.cardRadiusPx}px`,
              backgroundColor: PDF_EXACT_SURFACE_TOKENS.heroStageBg,
            }}
          >
            {visualMode === 'custom_photo' && photoUrl ? (
              <>
                <picture className="w-full h-full block">
                  <img
                    src={photoUrl}
                    alt={title}
                    className="w-full h-full object-cover"
                    style={{
                      objectPosition: `${ctx.site.draftContent.heroFocalPoint?.x ?? 50}% ${ctx.site.draftContent.heroFocalPoint?.y ?? 50}%`,
                    }}
                  />
                </picture>
                <div
                  data-hero-scrim="true"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(14,11,10,0.58) 0%, rgba(14,11,10,0.18) 50%, rgba(14,11,10,0.62) 100%)',
                  }}
                />
              </>
            ) : customSvgClean ? (
              <div
                className="w-full h-full flex items-center justify-center"
                dangerouslySetInnerHTML={{ __html: customSvgClean }}
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center"
                dangerouslySetInnerHTML={{ __html: generatedSvg }}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
