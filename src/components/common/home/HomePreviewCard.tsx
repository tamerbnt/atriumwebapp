import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  setActivePmSubScreenAction,
  setScreenAction,
} from '../../../services/store';
import { useTranslation } from '../../../utils/useTranslation';
import { EmptyState } from '../../../atrium/components/EmptyState';
import { KineticEmptyStateMotion } from '../../ui/kinetic/KineticEmptyStateMotion';
import type {
  HomeCardTone,
  HomeCompactStripConfig,
  HomePreviewCardConfig,
  HomeRowStatusTone,
} from './homeTypes';
import { getHomeStrings } from './homeLocalization';
import { useHomeAccess } from './HomeShell';

const STATUS_DOT_COLOR: Record<HomeRowStatusTone, string> = {
  positive: 'bg-[var(--ok-fg)]',
  warning: 'bg-[var(--atr-warn)]',
  danger: 'bg-[var(--danger-solid)]',
  neutral: 'bg-[var(--muted)]',
};

interface ToneStyles {
  card: string;
  iconWell: string;
  accentText: string;
  titleHover: string;
  divider: string;
  rowHover: string;
  neButton: string;
  ring: string;
  footerLink: string;
}

const BASE_CARD_TONE: Omit<ToneStyles, 'iconWell'> = {
  card: 'bg-[var(--card)] hover:bg-[var(--hover)]',
  accentText: 'text-[var(--brand-text)]',
  titleHover: 'group-hover/card:text-[var(--brand-text)]',
  divider: 'divide-[var(--line)] border-[var(--line)]',
  rowHover: 'hover:bg-[var(--hover)]',
  neButton:
    'bg-[var(--chip)] text-[var(--ink)] hover:bg-[var(--pri)] hover:text-[var(--on-pri)]',
  ring: 'focus-visible:ring-[var(--focus-ring)]',
  footerLink: 'text-[var(--brand-text)]',
};

const TONE_STYLES: Record<HomeCardTone, ToneStyles> = {
  terracotta: {
    ...BASE_CARD_TONE,
    iconWell: 'bg-[var(--m1)] [--sq-stroke:transparent] text-[var(--ink)]',
  },
  brown: {
    ...BASE_CARD_TONE,
    iconWell: 'bg-[var(--m2)] [--sq-stroke:transparent] text-[var(--ink)]',
  },
  lavender: {
    ...BASE_CARD_TONE,
    iconWell: 'bg-[var(--m3)] [--sq-stroke:transparent] text-[var(--ink)]',
  },
  sage: {
    ...BASE_CARD_TONE,
    iconWell: 'bg-[var(--m4)] [--sq-stroke:transparent] text-[var(--ink)]',
  },
};

function resolveTone(id: string, tone?: HomeCardTone): HomeCardTone {
  if (tone) return tone;
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) % 4;
  }
  return hash === 0 ? 'terracotta' : hash === 1 ? 'brown' : hash === 2 ? 'lavender' : 'sage';
}

export interface HomePreviewCardProps {
  config: HomePreviewCardConfig;
  className?: string;
}

export const HomePreviewCard: React.FC<HomePreviewCardProps> = React.memo(({
  config,
  className = '',
}) => {
  const { language } = useTranslation();
  const strings = getHomeStrings(language);
  const { canAccessScreen } = useHomeAccess();
  const styles = TONE_STYLES[resolveTone(config.id, config.tone)];

  if (!canAccessScreen(config.targetScreen)) {
    return null;
  }

  const navigate = () => {
    if (config.onNavigate) {
      config.onNavigate();
      return;
    }
    setScreenAction(config.targetScreen);
    if (config.targetPmSubScreen) {
      setActivePmSubScreenAction(config.targetPmSubScreen);
    }
  };

  const countDisplay =
    config.count !== undefined ? config.count : config.items.length;

  return (
    <div
      data-sq="card"
      data-sq-border="solid"
      className={`group/card sq-elev-card sq-elev-card-hover relative overflow-hidden h-full p-[var(--card-pad,20px)] card-opt flex flex-col justify-between transition-colors duration-200 min-w-0 ${styles.card} ${className}`}
      data-testid={`home-preview-${config.id}`}
    >
      <div className="flex-1 flex flex-col gap-[var(--card-body-gap,20px)] min-h-0">
        {/* Card Header + Top-Right North-East Arrow */}
        <div className="flex items-start justify-between gap-[var(--card-head-gap,12px)] shrink-0">
          <button
            type="button"
            data-no-liquid="true"
            data-sq="row"
            data-sq-border="none"
            onClick={navigate}
            className={`relative flex items-center gap-[var(--card-head-gap,12px)] min-w-0 flex-1 text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${styles.ring}`}
          >
            <span
              data-sq="ctl-sm"
              data-sq-border="none"
              className={`relative w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] flex items-center justify-center shrink-0 ${styles.iconWell}`}
            >
              {config.icon}
            </span>
            <span className="min-w-0 flex-1 flex flex-col gap-[var(--title-cap-gap,2px)]">
              <span className="flex items-baseline gap-[var(--s2,8px)] min-w-0">
                <span
                  className={`t-card dark:font-medium text-[var(--ink)] truncate transition-colors ${styles.titleHover}`}
                >
                  {config.title}
                </span>
                <span
                  className={`t-label font-semibold tabular-nums shrink-0 ${styles.accentText}`}
                >
                  {countDisplay}
                </span>
              </span>
              {config.subtitle && (
                <span className="block t-cap text-[var(--muted)] truncate">
                  {config.subtitle}
                </span>
              )}
            </span>
          </button>

          {/* Fast North-East Navigation Trigger (40x40 minimum touch target) */}
          <button
            type="button"
            data-no-liquid="true"
            onClick={navigate}
            aria-label={`${strings.openModule} ${config.title}`}
            title={`${strings.openModule} ${config.title}`}
            className={`group/nav w-[var(--btn-h,40px)] h-[var(--btn-h,40px)] rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${styles.neButton} ${styles.ring}`}
          >
            <ArrowUpRight
              size={16}
              strokeWidth={1.5}
              className="rtl:-scale-x-100 transition-transform duration-200 ease-out ltr:group-hover/nav:translate-x-0.5 rtl:group-hover/nav:-translate-x-0.5 group-hover/nav:-translate-y-0.5 motion-reduce:transform-none"
            />
          </button>
        </div>

        {/* Top 3 Live Rows or Clean Empty Prompt (Zero Nested Card Border) */}
        {config.items.length > 0 ? (
          <ul className={`divide-y ${styles.divider}`}>
            {config.items.slice(0, 3).map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  data-no-liquid="true"
                  data-sq="row"
                  data-sq-border="none"
                  onClick={() => {
                    if (row.onClick) {
                      row.onClick();
                    } else {
                      navigate();
                    }
                  }}
                  className={`relative w-full py-[var(--s2,8px)] flex items-center justify-between gap-[var(--s3,12px)] text-start transition-colors cursor-pointer group/row ${styles.rowHover}`}
                >
                  <div className="flex items-center gap-[var(--s2,8px)] min-w-0 flex-1">
                    {row.statusTone && (
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT_COLOR[row.statusTone]}`}
                      />
                    )}
                    <div className="min-w-0 flex-1 flex flex-col gap-[var(--title-cap-gap,2px)]">
                      <div
                        className={`t-label dark:font-medium text-[var(--ink)] truncate transition-colors ${styles.titleHover}`}
                      >
                        {row.primary}
                      </div>
                      {row.secondary && (
                        <div className="t-cap text-[var(--muted)] truncate tabular-nums">
                          {row.secondary}
                        </div>
                      )}
                    </div>
                  </div>

                  {row.trailing && (
                    <span className="t-small font-semibold text-[var(--ink)] tabular-nums whitespace-nowrap shrink-0">
                      {row.trailing}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex-1 flex flex-col justify-center">
            <KineticEmptyStateMotion motionKey={`home-${config.id}-${language}`}>
              <EmptyState
                variant="compact"
                tone="neutral"
                icon={config.icon}
                title={config.emptyTitle}
                secondaryAction={{
                  label: config.emptyCtaLabel,
                  icon: <ArrowUpRight size={16} strokeWidth={1.5} className="rtl:-scale-x-100" />,
                  onClick: config.onEmptyAction || navigate,
                }}
              />
            </KineticEmptyStateMotion>
          </div>
        )}
      </div>

      {/* Card Footer Navigation Link (suppressed on empty states per spec) */}
      {config.items.length > 0 && (
        <div
          className={`pt-[var(--footer-gap,16px)] border-t flex items-center justify-between gap-[var(--s2,8px)] shrink-0 ${styles.divider}`}
        >
          <span className="t-cap text-[var(--muted)] truncate tabular-nums">
            {config.countLabel || `${countDisplay}`}
          </span>
          <button
            type="button"
            data-no-liquid="true"
            onClick={navigate}
            className={`group/foot inline-flex items-center gap-[var(--s1,4px)] t-btn font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${styles.ring} rounded-[var(--r-check,6px)] ${styles.footerLink}`}
          >
            <span>{config.viewAllLabel || strings.viewAll}</span>
            <ArrowUpRight
              size={16}
              strokeWidth={1.5}
              className="rtl:-scale-x-100 transition-transform duration-200 ltr:group-hover/foot:translate-x-0.5 rtl:group-hover/foot:-translate-x-0.5 group-hover/foot:-translate-y-0.5 motion-reduce:transform-none"
            />
          </button>
        </div>
      )}
    </div>
  );
});

HomePreviewCard.displayName = 'HomePreviewCard';

export interface HomeCompactStripProps {
  config: HomeCompactStripConfig;
  className?: string;
}

/**
 * Compact horizontal shortcut strip used when the Pulse pod pairs Anchor + Preview + Team/Secondary route
 * while staying cleanly within the fixed desktop viewport budget.
 */
export const HomeCompactStrip: React.FC<HomeCompactStripProps> = ({
  config,
  className = '',
}) => {
  const { language } = useTranslation();
  const strings = getHomeStrings(language);
  const { canAccessScreen } = useHomeAccess();
  const styles = TONE_STYLES[resolveTone(config.id, config.tone || 'lavender')];

  if (!canAccessScreen(config.targetScreen)) {
    return null;
  }

  const navigate = () => {
    if (config.onNavigate) {
      config.onNavigate();
      return;
    }
    setScreenAction(config.targetScreen);
    if (config.targetPmSubScreen) {
      setActivePmSubScreenAction(config.targetPmSubScreen);
    }
  };

  return (
    <button
      type="button"
      data-no-liquid="true"
      data-sq="card"
      data-sq-border="solid"
      onClick={navigate}
      data-testid={`home-strip-${config.id}`}
      className={`group/card sq-elev-card sq-elev-card-hover relative overflow-hidden w-full text-start px-[var(--card-pad,20px)] py-[var(--s3,12px)] flex items-center justify-between gap-[var(--card-head-gap,12px)] transition-colors duration-200 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 ${styles.card} ${styles.ring} ${className}`}
    >
      <div className="flex items-center gap-[var(--card-head-gap,12px)] min-w-0 flex-1">
        <span
          data-sq="ctl-sm"
          data-sq-border="none"
          className={`relative w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] flex items-center justify-center shrink-0 ${styles.iconWell}`}
        >
          {config.icon}
        </span>
        <div className="min-w-0 flex-1 flex flex-col gap-[var(--title-cap-gap,2px)]">
          <div className="flex items-baseline gap-[var(--s2,8px)] min-w-0">
            <span
              className={`t-card dark:font-medium text-[var(--ink)] truncate transition-colors ${styles.titleHover}`}
            >
              {config.title}
            </span>
            <span
              className={`t-label font-semibold tabular-nums shrink-0 ${styles.accentText}`}
            >
              {config.count}
            </span>
          </div>
          <p className="t-cap text-[var(--muted)] truncate">
            {config.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
        {config.statusText && (
          <span className="hidden sm:inline t-small font-semibold text-[var(--muted)] tabular-nums whitespace-nowrap">
            {config.statusText}
          </span>
        )}
        <span
          aria-hidden="true"
          title={`${strings.openModule} ${config.title}`}
          className={`w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] rounded-full flex items-center justify-center shrink-0 transition-colors duration-150 ${styles.neButton}`}
        >
          <ArrowUpRight
            size={16}
            strokeWidth={1.5}
            className="rtl:-scale-x-100 transition-transform duration-200 ltr:group-hover/card:translate-x-0.5 rtl:group-hover/card:-translate-x-0.5 group-hover/card:-translate-y-0.5 motion-reduce:transform-none"
          />
        </span>
      </div>
    </button>
  );
};
