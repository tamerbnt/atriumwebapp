import React from 'react';
import { Info, Lock, X } from 'lucide-react';
import type { BusinessCategory, SupportedLanguage } from '../../../types/index';
import type { ModuleCardContext } from './moduleCatalogContext';
import { ConstructivistPosterSvg } from './ConstructivistPosterSvg';
import { LiveSwitch } from '../../ui/live/LiveSwitch';

export interface ModuleShowcaseCardProps {
  moduleId: string;
  context: ModuleCardContext;
  category: BusinessCategory;
  active: boolean;
  locked?: boolean;
  disabled?: boolean;
  infoOpen: boolean;
  onToggleInfo: () => void;
  onToggleActive?: (next: boolean) => void;
  language: SupportedLanguage;
  statusText: string;
  extraMeta?: string;
  actionSlot?: React.ReactNode;
}

export const ModuleShowcaseCard: React.FC<ModuleShowcaseCardProps> = ({
  moduleId,
  context,
  category,
  active,
  locked = false,
  disabled = false,
  infoOpen,
  onToggleInfo,
  onToggleActive,
  language,
  statusText,
  extraMeta,
  actionSlot,
}) => {
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const unlocksKicker = locked
    ? L('Core capability', 'Capacité socle', 'قدرة أساسية')
    : L('What this unlocks', 'Ce que cela débloque', 'ما تفتحه هذه الوحدة');

  const affectsLabel = L('Affects', 'Impact', 'التأثير');
  const infoOpenLabel = L(
    `Show impact details for ${context.title}`,
    `Afficher l’impact pour ${context.title}`,
    `عرض تفاصيل تأثير ${context.title}`
  );
  const infoCloseLabel = L(
    `Close impact details for ${context.title}`,
    `Fermer les détails pour ${context.title}`,
    `إغلاق تفاصيل ${context.title}`
  );

  const affectedNames = context.affectedTargets.map((t) => t.label).slice(0, 2);

  return (
    <article
      data-module-card={moduleId}
      data-module-active={active ? 'true' : 'false'}
      data-sq="card"
      data-sq-border="solid"
      className={`group/card relative flex flex-col overflow-hidden bg-[var(--card)] transition-opacity duration-200 ${
        !active && !locked ? 'opacity-90' : ''
      }`}
    >
      {/* 8:5 Yusaku Kamekura Constructivist Poster Artwork Frame */}
      <div className="relative aspect-[8/5] w-full overflow-hidden bg-[#0B0A09] border-b border-[var(--atr-divider)]">
        <ConstructivistPosterSvg
          grammar={context.grammar}
          ground={context.ground}
          motif={context.motif}
          accentHex={context.accentHex}
          palette={context.palette}
          category={category}
          active={active || locked}
          className="transition-[filter,opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.03] group-hover/card:brightness-[0.38]"
        />

        {/* Darkened Impact Overlay: revealed on desktop card hover OR explicit Info toggle */}
        <div
          aria-hidden={!infoOpen ? undefined : false}
          className={`absolute inset-0 z-10 flex flex-col justify-between gap-2 p-3.5 sm:p-4 bg-[#0B0A09]/92 text-[#FBF8F5] transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-y-auto ${
            infoOpen
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none group-hover/card:opacity-100 group-hover/card:pointer-events-auto'
          }`}
        >
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <span
                className="text-[12px] leading-[16px] font-semibold uppercase tracking-[0.05em] text-[#F2B632] text-start"
              >
                {unlocksKicker}
              </span>
              {infoOpen && (
                <button
                  type="button"
                  data-no-liquid="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleInfo();
                  }}
                  aria-label={infoCloseLabel}
                  className="w-9 h-9 -mt-1.5 -me-1.5 rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center bg-white/10 hover:bg-white/20 text-[#FBF8F5] transition-colors cursor-pointer shrink-0"
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>

            <ul className="flex flex-col gap-1.5 text-start">
              {context.whatYouGet.slice(0, 2).map((line, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-[12px] leading-[16px] text-[#FBF8F5]/95"
                >
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 mt-[5px] shrink-0 bg-[#F2B632]"
                  />
                  <span className="line-clamp-2">{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-1.5 border-t border-white/15 flex flex-col gap-0.5 text-start">
            {affectedNames.length > 0 && (
              <p className="text-[12px] leading-[16px] font-medium text-[#FF9C70] truncate">
                {affectsLabel}: {affectedNames.join(' · ')}
              </p>
            )}
            <p className="text-[12px] leading-[16px] text-[#C8BFB4] line-clamp-2">
              {context.whenDisabled}
            </p>
          </div>
        </div>
      </div>

      {/* Card Body & Control Footer */}
      <div className="p-[var(--s3,12px)] sm:p-[var(--s4,16px)] flex-1 flex flex-col justify-between gap-3">
        <div className="min-w-0 text-start">
          <h3 className="t-card font-semibold text-[var(--ink)] line-clamp-1">
            {context.title}
          </h3>
          <p className="t-cap text-[var(--muted)] line-clamp-2 mt-1">
            {context.sectorSummary}
          </p>
        </div>

        {/* Zero-pill status bar + Info tap toggle + Switch/Lock */}
        <div className="pt-2.5 border-t border-[var(--atr-divider)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 text-start">
            <span
              className={`t-cap font-semibold truncate ${
                locked
                  ? 'text-[var(--muted)]'
                  : active
                  ? 'text-[var(--ok-fg)]'
                  : 'text-[var(--muted)]'
              }`}
            >
              {statusText}
            </span>
            {extraMeta && (
              <span className="t-cap text-[var(--muted)] truncate">
                · {extraMeta}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {actionSlot}
            <button
              type="button"
              data-no-liquid="true"
              onClick={onToggleInfo}
              aria-expanded={infoOpen}
              aria-label={infoOpen ? infoCloseLabel : infoOpenLabel}
              className={`w-10 h-10 rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                infoOpen
                  ? 'bg-[var(--pri)] text-[var(--on-pri)]'
                  : 'bg-[var(--chip)]/75 hover:bg-[var(--chip)] text-[var(--ink)]'
              }`}
            >
              {infoOpen ? (
                <X size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Info size={16} strokeWidth={2} aria-hidden="true" />
              )}
            </button>

            {locked ? (
              <span
                className="w-10 h-10 inline-flex items-center justify-center text-[var(--muted)] shrink-0"
                title={L('Locked active for your sector', 'Verrouillé actif pour votre secteur', 'مفعّل دائماً لهذا النشاط')}
              >
                <Lock size={20} strokeWidth={1.8} aria-hidden="true" />
              </span>
            ) : (
              <LiveSwitch
                checked={active}
                disabled={disabled}
                aria-label={context.title}
                onCheckedChange={(val) => onToggleActive?.(val)}
              />
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
