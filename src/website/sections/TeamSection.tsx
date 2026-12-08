import React from 'react';
import type { SiteModuleConfig } from '../../types';
import { RevealItem } from '../motion/RevealObserver';
import { getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';
import { pickLocalized } from './types';

interface TeamSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const TeamSection: React.FC<TeamSectionProps> = ({ ctx, module }) => {
  const s = getWebsiteStrings(ctx.lang);
  const members = ctx.teamMembers;

  if (members.length === 0) {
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
      <div className="atr-cq-g4">
        {members.map((member, idx) => {
          const role = pickLocalized(ctx.lang, {
            fr: member.roleFr,
            ar: member.roleAr,
            en: member.roleEn || member.roleFr,
          });
          const initials = member.name
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0] || '')
            .join('')
            .toUpperCase();

          return (
            <RevealItem key={member.id || `${member.name}-${idx}`} staggerIndex={idx}>
              <article
                className="k4 flex flex-col items-start gap-3 text-start cursor-pointer"
                onClick={() => {
                  ctx.onOpenItemDetail({
                    kind: 'team',
                    id: member.id || member.name,
                    name: member.name,
                    role,
                    imageUrl: member.avatarUrl || member.photoUrl,
                    initials,
                  });
                }}
              >
                {member.avatarUrl || member.photoUrl ? (
                  <img
                    src={member.avatarUrl || member.photoUrl}
                    alt={member.name}
                    className="w-16 h-16 rounded-full object-cover border-2"
                    style={{ borderColor: ctx.accentHex }}
                  />
                ) : (
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center font-bold text-xl text-white"
                    style={{
                      backgroundColor: ctx.accentHex,
                      fontFamily: "'Barlow Condensed', sans-serif",
                    }}
                  >
                    {initials}
                  </div>
                )}
                <div>
                  <h3
                    className="text-xl font-bold uppercase tracking-wide"
                    style={{
                      fontFamily: ctx.isRtl
                        ? "'Cairo', sans-serif"
                        : "'Barlow Condensed', sans-serif",
                    }}
                  >
                    {member.name}
                  </h3>
                  {role && (
                    <p
                      className="text-sm"
                      style={{ color: 'var(--mod-muted, #5A534C)' }}
                    >
                      {role}
                    </p>
                  )}
                </div>
              </article>
            </RevealItem>
          );
        })}
      </div>
    </SectionShell>
  );
};
