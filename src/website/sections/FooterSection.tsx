import React from 'react';
import { AtriumLogo } from '../../atrium/components/Logo/AtriumLogo';
import type { SiteModuleConfig } from '../../types';
import { extractConfiguredSocialLinks } from '../../utils/categoryContextRegistry';
import { getWebsiteStrings } from '../resources/i18n';
import type { SiteRenderContext } from './types';
import { pickLocalized } from './types';

interface FooterSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const FooterSection: React.FC<FooterSectionProps> = ({ ctx }) => {
  const s = getWebsiteStrings(ctx.lang);
  const socialLinks = extractConfiguredSocialLinks(ctx.site.settings.socialLinks);
  const aboutText = pickLocalized(ctx.lang, {
    fr: ctx.site.draftContent.aboutFr,
    ar: ctx.site.draftContent.aboutAr,
    en: ctx.site.draftContent.aboutEn || ctx.site.draftContent.aboutFr,
  });
  const addressText = pickLocalized(ctx.lang, {
    fr: ctx.site.settings.addressFr,
    ar: ctx.site.settings.addressAr,
  });
  const showByAtrium = ctx.site.draftContent.showByAtriumBadge !== false;
  const year = new Date().getFullYear();

  return (
    <footer
      id="footer"
      data-section-kind="footer"
      className="w-full"
      style={{
        backgroundColor: '#14110F',
        color: '#FBF8F5',
        borderTop: '1px solid #2E2723',
      }}
    >
      <div
        className="mx-auto w-full max-w-[1440px]"
        style={{ padding: '56px clamp(20px, 4.5vw, 64px) 36px' }}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#2E2723] text-start">
          <div className="md:col-span-5 space-y-3">
            <div
              className="text-2xl font-bold tracking-wide"
              style={{
                fontFamily: ctx.isRtl
                  ? "'Cairo', sans-serif"
                  : "'Barlow Condensed', sans-serif",
              }}
            >
              {ctx.businessName}
            </div>
            {aboutText && (
              <p className="text-sm text-[#CFC4B9] leading-relaxed max-w-md">
                {aboutText}
              </p>
            )}
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <div className="text-xs font-bold tracking-widest uppercase text-[#CFC4B9]">
              {s.nav}
            </div>
            <ul className="space-y-1.5 text-sm">
              {ctx.navAnchors.map((mod) => (
                <li key={mod.id}>
                  <a
                    href={`#${mod.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      ctx.onScrollToSection(`#${mod.id}`);
                    }}
                    className="lk2 text-[#FBF8F5]/85 hover:text-[#FBF8F5]"
                  >
                    {pickLocalized(ctx.lang, {
                      fr: mod.eyebrowFr || mod.headingFr,
                      ar: mod.eyebrowAr || mod.headingAr,
                      en: mod.eyebrowEn || mod.headingEn,
                    }) || mod.id}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="text-xs font-bold tracking-widest uppercase text-[#CFC4B9]">
              {s.contact}
            </div>
            <div className="space-y-1.5 text-sm text-[#CFC4B9]">
              {ctx.site.settings.phone && (
                <div>
                  {s.phoneLabel}:{' '}
                  <a
                    href={`tel:${ctx.site.settings.phone}`}
                    className="text-[#FBF8F5] underline"
                  >
                    {ctx.site.settings.phone}
                  </a>
                </div>
              )}
              {ctx.site.settings.email && (
                <div>
                  {s.emailLabel}:{' '}
                  <a
                    href={`mailto:${ctx.site.settings.email}`}
                    className="text-[#FBF8F5] underline"
                  >
                    {ctx.site.settings.email}
                  </a>
                </div>
              )}
              {addressText && (
                <div>
                  {s.addressLabel}: <span className="text-[#FBF8F5]">{addressText}</span>
                </div>
              )}
            </div>

            {socialLinks.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {socialLinks.map((lnk) => (
                  <a
                    key={lnk.key}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 rounded-full text-xs border border-white/20 text-white/90 hover:border-white no-underline"
                  >
                    {lnk.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Prominent "by Atrium" branding band using exact AtriumLogo geometry */}
        {showByAtrium && (
          <div
            data-by-atrium-signature="true"
            className="py-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-[#2E2723]"
          >
            <span
              className="text-xs font-bold uppercase tracking-[0.22em]"
              style={{ color: '#CFC4B9' }}
            >
              by
            </span>
            <div className="hidden sm:block" style={{ color: ctx.accentHex || '#E8643F' }}>
              <AtriumLogo variant="full" height={64} title="by Atrium" />
            </div>
            <div className="block sm:hidden" style={{ color: ctx.accentHex || '#E8643F' }}>
              <AtriumLogo variant="full" height={48} title="by Atrium" />
            </div>
          </div>
        )}

        <div className="pt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9C9187]">
          <span>
            © {year} {ctx.businessName} — {s.allRightsReserved}
          </span>
          <span>{s.poweredByAtrium} ATRIUM</span>
        </div>
      </div>
    </footer>
  );
};
