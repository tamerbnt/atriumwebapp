import React from 'react';
import { ShoppingBag } from 'lucide-react';
import type { SiteModuleConfig, WebsiteLanguage } from '../../types';
import { NavBlobBar } from '../motion/NavBlobBar';
import { MagneticButton } from '../motion/MagneticButton';
import { getWebsiteStrings } from '../resources/i18n';
import type { SiteRenderContext } from './types';
import { pickLocalized } from './types';

interface HeaderNavProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
  headerRef: React.RefObject<HTMLElement | null>;
  progressBarRef: React.RefObject<HTMLDivElement | null>;
  activeSectionId: string;
  badgeBumpTick: number;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  ctx,
  headerRef,
  progressBarRef,
  activeSectionId,
  badgeBumpTick,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const availableLangs: WebsiteLanguage[] =
    ctx.site.settings.languages && ctx.site.settings.languages.length > 0
      ? ctx.site.settings.languages
      : ['fr', 'ar', 'en'];

  const navItems = ctx.navAnchors.slice(0, ctx.blueprint.navAnchorLimit).map((m) => ({
    id: m.id,
    label:
      pickLocalized(ctx.lang, {
        fr: m.eyebrowFr || m.headingFr,
        ar: m.eyebrowAr || m.headingAr,
        en: m.eyebrowEn || m.headingEn,
      }) || m.id,
    href: `#${m.id}`,
  }));

  const cartCount = ctx.cart.reduce((sum, i) => sum + i.qty, 0);
  const ctaText =
    pickLocalized(ctx.lang, {
      fr: ctx.site.draftContent.ctaLabelFr,
      ar: ctx.site.draftContent.ctaLabelAr,
      en: ctx.site.draftContent.ctaLabelEn,
    }) || s.bookNow;

  const targetActionId =
    ctx.modules.find((m) => m.kind === 'form')?.id ||
    ctx.modules.find((m) => m.kind === 'listings' || m.kind === 'plans')?.id ||
    'final_cta';

  return (
    <header ref={headerRef} className="sh2" id="header" data-section-kind="header">
      <div className="mx-auto w-full max-w-[1440px] flex items-center justify-between gap-4">
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            ctx.onScrollToSection('#hero');
          }}
          className="flex items-center gap-3 min-w-0 no-underline text-inherit"
        >
          {ctx.site.draftContent.logoUrl ? (
            <img
              src={ctx.site.draftContent.logoUrl}
              alt={ctx.businessName}
              className="w-9 h-9 rounded-lg object-cover shrink-0 border border-black/10"
            />
          ) : (
            <span
              className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm shrink-0"
              style={{
                backgroundColor: ctx.accentHex,
                color: '#FFFFFF',
                fontFamily: "'Barlow Condensed', sans-serif",
              }}
            >
              {ctx.businessName.slice(0, 2).toUpperCase()}
            </span>
          )}
          <span
            className="font-bold text-lg tracking-wide truncate"
            style={{
              fontFamily: ctx.isRtl
                ? "'Cairo', sans-serif"
                : "'Barlow Condensed', sans-serif",
            }}
          >
            {ctx.businessName}
          </span>
        </a>

        <div className="hidden lg:flex items-center">
          <NavBlobBar
            items={navItems}
            activeId={activeSectionId}
            onSelect={(item) => ctx.onScrollToSection(`#${item.id}`)}
          />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-black/10 p-0.5 text-xs font-semibold">
            {availableLangs.map((langCode) => (
              <button
                key={langCode}
                type="button"
                onClick={() => ctx.onChangeLang(langCode)}
                className="px-2 py-1 rounded-md transition-colors"
                style={
                  ctx.lang === langCode
                    ? { backgroundColor: ctx.accentHex, color: '#FFFFFF' }
                    : { opacity: 0.7 }
                }
              >
                {langCode.toUpperCase()}
              </button>
            ))}
          </div>

          {ctx.blueprint.supportsCartDrawer && (
            <button
              type="button"
              onClick={ctx.onOpenCart}
              aria-label={s.cartTitle}
              className="relative w-10 h-10 rounded-full border border-black/15 flex items-center justify-center hover:border-[var(--a)]"
            >
              <ShoppingBag size={17} />
              {cartCount > 0 && (
                <span
                  key={badgeBumpTick}
                  className="bump absolute -top-1 -end-1 min-w-[20px] h-5 px-1 rounded-full text-[11px] font-bold flex items-center justify-center text-white"
                  style={{ backgroundColor: ctx.accentHex }}
                >
                  {cartCount}
                </span>
              )}
            </button>
          )}

          <MagneticButton
            size="sm"
            onClick={() => ctx.onScrollToSection(`#${targetActionId}`)}
            className="hidden sm:inline-flex"
          >
            {ctaText}
          </MagneticButton>
        </div>
      </div>

      <div ref={progressBarRef} id="pbar" className="atr-pbar" aria-hidden="true" />
    </header>
  );
};
