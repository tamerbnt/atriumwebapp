import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useSpringCountRef } from './kineticMotion';
import { useScreenFocus } from './ScreenFocusContext';
import { useAtriumSelector } from '../../../services/store';
import {
  getLocalStorageItem,
  setLocalStorageItem,
} from '../../../config/localStorageRegistry';
import { t } from '../../../utils/i18n';
import type { SupportedLanguage } from '../../../types/index';

export interface KpiFilterCardConfig {
  label: string;
  badgeText: string;
  count: number;
  isActive?: boolean;
  onToggle?: () => void;
  title?: string;
  tone?: 'emerald' | 'terracotta';
  formatValue?: (rounded: number) => string;
  filteredLabel?: string;
}

export interface KpiDarkCardConfig {
  label: string;
  badgeCount: number;
  badgeSuffix?: string;
  badgePrefix?: string;
  valueCount: number;
  valuePrefix?: string;
  valueSuffix?: string;
  caption: string;
  formatBadgeValue?: (rounded: number) => string;
  formatValue?: (rounded: number) => string;
}

export interface ScreenKpiBannerProps {
  heading: string;
  language?: string;
  primaryCard: KpiFilterCardConfig;
  secondaryCard: KpiFilterCardConfig;
  darkCard: KpiDarkCardConfig;
  className?: string;
}

export interface KpiBannerUserPref {
  expanded: boolean;
}

export const KPI_BANNER_PREFS_KEY = 'atrium_user_kpi_banner_prefs';

const prefListeners = new Set<() => void>();

function notifyPrefListeners() {
  prefListeners.forEach((fn) => fn());
}

function readAllPrefs(): Record<string, KpiBannerUserPref> {
  const raw = getLocalStorageItem(KPI_BANNER_PREFS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, KpiBannerUserPref>) : {};
  } catch {
    return {};
  }
}

function readUserKpiExpanded(scopeKey: string): boolean {
  const map = readAllPrefs();
  return Boolean(map[scopeKey]?.expanded);
}

function writeUserKpiExpanded(scopeKey: string, expanded: boolean): void {
  const map = readAllPrefs();
  map[scopeKey] = { expanded };
  setLocalStorageItem(KPI_BANNER_PREFS_KEY, JSON.stringify(map));
  notifyPrefListeners();
}

function useKpiBannerExpanded(scopeKey: string) {
  const [expanded, setExpanded] = useState<boolean>(() => readUserKpiExpanded(scopeKey));

  useEffect(() => {
    setExpanded(readUserKpiExpanded(scopeKey));
  }, [scopeKey]);

  useEffect(() => {
    const sync = () => setExpanded(readUserKpiExpanded(scopeKey));
    prefListeners.add(sync);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KPI_BANNER_PREFS_KEY) sync();
    };
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', onStorage);
    }
    return () => {
      prefListeners.delete(sync);
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('storage', onStorage);
      }
    };
  }, [scopeKey]);

  const toggle = useCallback(() => {
    const next = !readUserKpiExpanded(scopeKey);
    setExpanded(next);
    writeUserKpiExpanded(scopeKey, next);
  }, [scopeKey]);

  return [expanded, toggle] as const;
}

function normalizeLang(language?: string): SupportedLanguage {
  return language === 'ar' || language === 'en' || language === 'fr' ? language : 'fr';
}

function applySpotlightCoords(e: React.PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  e.currentTarget.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
}

function formatMetricValue(count: number, formatValue?: (rounded: number) => string): string {
  return formatValue ? formatValue(count) : String(count);
}

function formatDarkValue(card: KpiDarkCardConfig): string {
  return card.formatValue
    ? card.formatValue(card.valueCount)
    : `${card.valuePrefix ?? '+'}${card.valueCount}${card.valueSuffix ?? ''}`;
}

function formatDarkBadge(card: KpiDarkCardConfig): string {
  const core = card.formatBadgeValue
    ? card.formatBadgeValue(card.badgeCount)
    : `${card.badgePrefix ?? '+'}${card.badgeCount}`;
  return card.badgeSuffix ? `${core} ${card.badgeSuffix.trim()}` : core;
}

const WhiteKpiCard: React.FC<{
  card: KpiFilterCardConfig;
  defaultTone: 'emerald' | 'terracotta';
  language: SupportedLanguage;
  drawerOpen: boolean;
}> = React.memo(({ card, defaultTone, language, drawerOpen }) => {
  const tone = card.tone || defaultTone;
  const isEmerald = tone === 'emerald';
  const countRef = useSpringCountRef<HTMLDivElement>(card.count, {
    formatValue: card.formatValue,
  });
  const chipCountRef = useSpringCountRef<HTMLSpanElement>(card.count, {
    formatValue: card.formatValue,
  });

  const filteredText =
    card.filteredLabel ||
    (language === 'ar' ? 'مُصفّى' : language === 'fr' ? 'Filtré' : 'Filtered');

  const activeStrokeVars = isEmerald
    ? '[--sq-stroke:rgba(16,185,129,0.55)] dark:[--sq-stroke:rgba(52,211,153,0.65)]'
    : '[--sq-stroke:var(--pri)]';

  const inactiveStrokeVars =
    '[--sq-stroke:var(--sq-stroke-card,transparent)] dark:[--sq-stroke:var(--sq-stroke-card)] dark:group-hover:[--sq-stroke:var(--sq-stroke-ctl-hover,url(#sq-spec-dark-ctl-hover))]';

  const chipClass = isEmerald
    ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
    : 'text-[var(--brand-text)] bg-[var(--atr-hl)]';

  const filterHint = card.onToggle
    ? t(card.isActive ? 'kpi_banner_click_to_clear' : 'kpi_banner_click_to_filter', language)
    : null;

  const isInteractive = Boolean(card.onToggle);
  const tabIdx = drawerOpen && isInteractive ? 0 : -1;

  return (
    <div className="group sq-elev-card sq-elev-card-hover h-full">
      <div
        data-sq="card"
        data-sq-border="solid"
        data-sq-stroke-w={card.isActive ? '2' : '1'}
        data-tone={isEmerald ? 'emerald' : 'terracotta'}
        data-active={card.isActive ? 'true' : 'false'}
        onPointerMove={applySpotlightCoords}
        className={`kpi-acc-spot relative overflow-hidden p-[var(--card-pad,20px)] card-opt rounded-[var(--r-card,16px)] bg-[var(--card)] hover:bg-[var(--hover)] transition-colors duration-200 text-start flex flex-col justify-between gap-[var(--s3,12px)] min-h-[var(--kpi-min-h,168px)] h-full w-full select-none ${
          card.isActive ? activeStrokeVars : inactiveStrokeVars
        }`}
      >
        {isInteractive ? (
          <button
            type="button"
            tabIndex={tabIdx}
            data-no-liquid="true"
            onClick={card.onToggle}
            aria-pressed={Boolean(card.isActive)}
            title={card.title || card.label}
            className="relative z-10 w-full h-full flex flex-col justify-between gap-[var(--s3,12px)] text-start cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pri)] rounded-[8px]"
          >
            <div className="w-full flex flex-col gap-[var(--s2,8px)]">
              <div className="flex items-center justify-between gap-[var(--s2,8px)]">
                <span className="t-small text-[var(--text-2)] dark:text-[var(--text-dark-2)] truncate">
                  {card.label}
                </span>
                {card.isActive && (
                  <span className="inline-flex items-center gap-1 t-cap font-semibold text-[var(--ink)] whitespace-nowrap shrink-0">
                    <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                    <span>{filteredText}</span>
                  </span>
                )}
              </div>
              <span className="inline-flex self-start">
                <span
                  className={`inline-flex items-center gap-[var(--s1,4px)] h-[var(--badge-h,22px)] t-small px-[var(--s2,8px)] rounded-full tabular-nums transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 ${chipClass}`}
                >
                  {isEmerald ? (
                    card.badgeText
                  ) : (
                    <>
                      <span ref={chipCountRef}>
                        {formatMetricValue(card.count, card.formatValue)}
                      </span>
                      <span>{card.badgeText}</span>
                    </>
                  )}
                </span>
              </span>
            </div>

            <div className="mt-auto flex flex-col gap-0.5">
              <div className="t-kpi-m text-[var(--ink)] tabular-nums" ref={countRef}>
                {formatMetricValue(card.count, card.formatValue)}
              </div>
              {filterHint && (
                <span className="t-cap text-[var(--text-3)] truncate">{filterHint}</span>
              )}
            </div>
          </button>
        ) : (
          <div className="relative z-10 w-full h-full flex flex-col justify-between gap-[var(--s3,12px)] text-start">
            <div className="w-full flex flex-col gap-[var(--s2,8px)]">
              <span className="t-small text-[var(--text-2)] dark:text-[var(--text-dark-2)] truncate" title={card.title || card.label}>
                {card.label}
              </span>
              <span className="inline-flex self-start">
                <span
                  className={`inline-flex items-center gap-[var(--s1,4px)] h-[var(--badge-h,22px)] t-small px-[var(--s2,8px)] rounded-full tabular-nums ${chipClass}`}
                >
                  {isEmerald ? (
                    card.badgeText
                  ) : (
                    <>
                      <span ref={chipCountRef}>
                        {formatMetricValue(card.count, card.formatValue)}
                      </span>
                      <span>{card.badgeText}</span>
                    </>
                  )}
                </span>
              </span>
            </div>

            <div className="mt-auto t-kpi-m text-[var(--ink)] tabular-nums" ref={countRef}>
              {formatMetricValue(card.count, card.formatValue)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

WhiteKpiCard.displayName = 'WhiteKpiCard';

export const ScreenKpiBanner: React.FC<ScreenKpiBannerProps> = React.memo(({
  heading,
  language = 'fr',
  primaryCard,
  secondaryCard,
  darkCard,
  className = '',
}) => {
  const bannerId = useId();
  const focusCtx = useScreenFocus();
  const bannerRef = useRef<HTMLDivElement>(null);
  const isFocusExpanded = Boolean(focusCtx?.isExpanded);
  const lang = normalizeLang(language);

  const userScopeKey = useAtriumSelector(
    (s) => s.actingStaffSession?.staffId || s.currentUser?.id || s.account?.id || 'default'
  );
  const [drawerOpen, toggleExpanded] = useKpiBannerExpanded(userScopeKey);

  useLayoutEffect(() => {
    if (!focusCtx) return;
    focusCtx.registerUpperBanner(bannerId, isFocusExpanded ? null : bannerRef.current);
    return () => {
      focusCtx.registerUpperBanner(bannerId, null);
    };
  }, [focusCtx, bannerId, isFocusExpanded]);

  const darkChipCountRef = useSpringCountRef<HTMLSpanElement>(darkCard.badgeCount, {
    prefix: darkCard.badgePrefix ?? '+',
    formatValue: darkCard.formatBadgeValue,
  });
  const darkBigCountRef = useSpringCountRef<HTMLDivElement>(darkCard.valueCount, {
    prefix: darkCard.valuePrefix ?? '+',
    suffix: darkCard.valueSuffix ?? '',
    formatValue: darkCard.formatValue,
  });

  if (isFocusExpanded) {
    return null;
  }

  const detailsLabel = t(drawerOpen ? 'kpi_banner_collapse' : 'kpi_banner_details', lang);

  return (
    <div
      ref={bannerRef}
      data-sq="panel"
      data-sq-border="solid"
      data-kpi-accordion="true"
      data-open={drawerOpen ? 'true' : 'false'}
      className={`bg-[var(--pod)] rounded-[var(--r-panel,28px)] px-[var(--s4,16px)] py-[var(--s3,12px)] flex flex-col ${className}`}
    >
      {/* Simplified header row: heading + Details/Collapse toggle only */}
      <div className="flex items-center justify-between gap-[var(--s3,12px)] min-h-[36px]">
        <h2 className="t-pod text-[var(--ink)] truncate min-w-0">
          {heading}
        </h2>

        <button
          type="button"
          data-no-liquid="true"
          onClick={toggleExpanded}
          aria-expanded={drawerOpen}
          title={detailsLabel}
          className={`h-9 px-3 rounded-[10px] inline-flex items-center gap-1.5 t-small font-semibold cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pri)] ${
            drawerOpen
              ? 'bg-[var(--atr-hl)] text-[var(--brand-text)]'
              : 'bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--atr-ghost-hover,var(--hover))]'
          }`}
        >
          <span>{detailsLabel}</span>
          <ChevronDown
            size={15}
            strokeWidth={2}
            className={`kpi-acc-chevron shrink-0 ${drawerOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Smooth CSS grid-row accordion drawer — zero JS layout thrashing on sibling rows/filters */}
      <div
        className="kpi-acc-drawer"
        data-open={drawerOpen ? 'true' : 'false'}
        aria-hidden={!drawerOpen}
      >
        <div className="kpi-acc-drawer-inner">
          <div className="mt-3 pt-3 border-t border-[var(--line)] grid grid-cols-1 sm:grid-cols-3 gap-[var(--card-gap,12px)]">
            <WhiteKpiCard
              card={primaryCard}
              defaultTone="emerald"
              language={lang}
              drawerOpen={drawerOpen}
            />
            <WhiteKpiCard
              card={secondaryCard}
              defaultTone="terracotta"
              language={lang}
              drawerOpen={drawerOpen}
            />

            {/* 3rd Dark Hero Card */}
            <div className="group sq-elev-card sq-elev-card-hover h-full">
              <div
                data-surface="dark"
                data-sq="card"
                data-sq-border="solid"
                data-tone="dark"
                onPointerMove={applySpotlightCoords}
                className="kpi-acc-spot relative overflow-hidden p-[var(--card-pad,20px)] card-opt rounded-[var(--r-card,16px)] bg-[var(--hero)] [--sq-stroke:var(--hero-line)] text-[var(--hero-t)] flex flex-col justify-between gap-[var(--s3,12px)] min-h-[var(--kpi-min-h,168px)] h-full"
              >
                <div className="relative z-10 flex flex-col gap-[var(--s2,8px)]">
                  <span className="t-small text-[var(--hero-m)] truncate">
                    {darkCard.label}
                  </span>
                  <span className="inline-flex self-start items-center gap-[var(--s1,4px)] h-[var(--badge-h,22px)] px-[var(--s2,8px)] rounded-full t-small bg-[var(--hero-line)] text-[var(--logo)] tabular-nums shrink-0">
                    <span ref={darkChipCountRef}>
                      {darkCard.formatBadgeValue
                        ? darkCard.formatBadgeValue(darkCard.badgeCount)
                        : `${darkCard.badgePrefix ?? '+'}${darkCard.badgeCount}`}
                    </span>
                    {darkCard.badgeSuffix ? <span>{darkCard.badgeSuffix.trim()}</span> : null}
                  </span>
                </div>
                <div className="relative z-10 mt-auto flex flex-col gap-1">
                  <div className="t-kpi-m text-[var(--logo)] tabular-nums" ref={darkBigCountRef}>
                    {formatDarkValue(darkCard)}
                  </div>
                  <p className="t-cap text-[var(--hero-m)] truncate" title={formatDarkBadge(darkCard)}>
                    {darkCard.caption}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

ScreenKpiBanner.displayName = 'ScreenKpiBanner';
