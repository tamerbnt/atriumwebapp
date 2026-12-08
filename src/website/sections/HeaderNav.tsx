import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isCompactPreview =
    ctx.previewDevice === 'mobile' || ctx.previewDevice === 'tablet';
  const isMobilePreview = ctx.previewDevice === 'mobile';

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
      <div className="mx-auto w-full max-w-[1440px] flex items-center justify-between gap-2 min-w-0">
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
            ctx.onScrollToSection('#hero');
          }}
          className="flex items-center gap-2.5 min-w-0 no-underline text-inherit"
        >
          {ctx.site.draftContent.logoUrl ? (
            <img
              src={ctx.site.draftContent.logoUrl}
              alt={ctx.businessName}
              className="w-8 h-8 rounded-lg object-cover shrink-0 border"
              style={{ borderColor: 'var(--site-line, #E4DCD5)' }}
            />
          ) : (
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm shrink-0"
              style={{
                backgroundColor: ctx.accentHex,
                color: 'var(--a-fg, #FFFFFF)',
                fontFamily: "'Barlow Condensed', sans-serif",
              }}
            >
              {ctx.businessName.slice(0, 2).toUpperCase()}
            </span>
          )}
          <span
            className="font-bold text-base tracking-wide truncate"
            style={{
              fontFamily: ctx.isRtl
                ? "'Cairo', sans-serif"
                : "'Barlow Condensed', sans-serif",
            }}
          >
            {ctx.businessName}
          </span>
        </a>

        <div className={isCompactPreview ? 'hidden' : 'atr-sh-desk-nav'}>
          <NavBlobBar
            items={navItems}
            activeId={activeSectionId}
            onSelect={(item) => ctx.onScrollToSection(`#${item.id}`)}
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center rounded-lg border p-0.5 text-[11px] font-semibold"
            style={{ borderColor: 'var(--site-line, #E4DCD5)' }}
          >
            {availableLangs.map((langCode) => (
              <button
                key={langCode}
                type="button"
                onClick={() => ctx.onChangeLang(langCode)}
                className="px-2 py-1 rounded-md transition-colors"
                style={
                  ctx.lang === langCode
                    ? { backgroundColor: ctx.accentHex, color: 'var(--a-fg, #FFFFFF)' }
                    : { opacity: 0.72 }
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
              className="relative w-9 h-9 rounded-full border flex items-center justify-center hover:border-[var(--a)]"
              style={{ borderColor: 'var(--site-line, #E4DCD5)' }}
            >
              <ShoppingBag size={16} />
              {cartCount > 0 && (
                <span
                  key={badgeBumpTick}
                  className="bump absolute -top-1 -end-1 min-w-[20px] h-5 px-1 rounded-full text-[11px] font-bold flex items-center justify-center"
                  style={{
                    backgroundColor: ctx.accentHex,
                    color: 'var(--a-fg, #FFFFFF)',
                  }}
                >
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {!isMobilePreview && (
            <MagneticButton
              size="sm"
              onClick={() => ctx.onScrollToSection(`#${targetActionId}`)}
              className="atr-hdr-cta-desk"
            >
              {ctaText}
            </MagneticButton>
          )}

          {navItems.length > 0 && (
            <button
              type="button"
              aria-label={s.nav}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`w-9 h-9 rounded-lg border items-center justify-center hover:border-[var(--a)] ${
                isCompactPreview ? 'inline-flex' : 'atr-mob-menu-btn'
              }`}
              style={{ borderColor: 'var(--site-line, #E4DCD5)' }}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          )}
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label={s.nav}
          className={`absolute top-full inset-x-0 z-50 border-b border-[var(--site-line,#E4DCD5)] shadow-lg px-4 py-3 flex flex-col gap-1.5 ${
            isCompactPreview ? 'flex' : 'atr-hdr-mob-drawer'
          }`}
          style={{
            background: 'var(--site-bg, #FBF8F5)',
            color: 'var(--site-fg, #14110F)',
          }}
        >
          {navItems.map((item) => {
            const active = activeSectionId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  ctx.onScrollToSection(`#${item.id}`);
                }}
                className="w-full text-start px-3 py-2 rounded-lg text-sm font-semibold transition-colors"
                style={
                  active
                    ? { backgroundColor: ctx.accentHex, color: 'var(--a-fg, #FFFFFF)' }
                    : undefined
                }
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              ctx.onScrollToSection(`#${targetActionId}`);
            }}
            className="btn b1 sm w-full mt-1"
          >
            {ctaText}
          </button>
        </nav>
      )}

      <div ref={progressBarRef} id="pbar" className="atr-pbar" aria-hidden="true" />
    </header>
  );
};
