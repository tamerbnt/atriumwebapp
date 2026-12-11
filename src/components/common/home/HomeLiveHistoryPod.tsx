import React, { useEffect, useMemo, useState } from 'react';
import { History, RotateCcw, Search, ChevronDown } from 'lucide-react';
import { DashboardPod } from '../dashboard';
import { EmptyState } from '../../../atrium/components/EmptyState';
import { useTranslation } from '../../../utils/useTranslation';
import { AtriumButton } from '../../ui/AtriumButton';
import { HOME_POD_HISTORIQUE_CLASS, useHomeAccess } from './HomeShell';
import { HomeKineticEventRow } from './HomeKineticEventRow';
import { getHomeStrings } from './homeLocalization';
import type { HomeDailyEvent, HomeHistoriqueFilterOption } from './homeTypes';

export interface HomeLiveHistoryPodProps {
  title?: string;
  subtitle?: string;
  events: HomeDailyEvent[];
  filters?: HomeHistoriqueFilterOption[];
  initialLimit?: number;
  className?: string;
}

const INCREMENT_STEP = 12;

export const HomeLiveHistoryPod: React.FC<HomeLiveHistoryPodProps> = ({
  title,
  events,
  filters = [],
  initialLimit = 8,
  className = '',
}) => {
  const { language } = useTranslation();
  const strings = getHomeStrings(language);
  const { canAccessScreen } = useHomeAccess();
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(initialLimit);

  useEffect(() => {
    setVisibleCount(initialLimit);
  }, [initialLimit, activeFilter, searchQuery]);

  const accessibleEvents = useMemo(
    () =>
      events.filter((ev) =>
        ev.targetScreen ? canAccessScreen(ev.targetScreen) : true
      ),
    [events, canAccessScreen]
  );

  const filterChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of accessibleEvents) {
      counts.set(ev.categoryKey, (counts.get(ev.categoryKey) || 0) + 1);
    }
    const base: Array<{ id: string; label: string; count: number }> = [
      { id: 'all', label: strings.historiqueAllFilter, count: accessibleEvents.length },
    ];
    for (const f of filters) {
      const c = counts.get(f.id) || 0;
      if (c > 0 || f.id === activeFilter) {
        base.push({ id: f.id, label: f.label, count: c });
      }
    }
    return base;
  }, [accessibleEvents, filters, strings.historiqueAllFilter, activeFilter]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessibleEvents.filter((ev) => {
      if (activeFilter !== 'all' && ev.categoryKey !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.subtitle.toLowerCase().includes(q) ||
        ev.statusLabel.toLowerCase().includes(q) ||
        ev.categoryBadge.toLowerCase().includes(q) ||
        ev.actorOrBranch.toLowerCase().includes(q)
      );
    });
  }, [accessibleEvents, activeFilter, searchQuery]);

  const visibleEvents = useMemo(
    () => filteredEvents.slice(0, visibleCount),
    [filteredEvents, visibleCount]
  );
  const isShowingAll = visibleCount >= filteredEvents.length;

  const hasFilters = activeFilter !== 'all' || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setActiveFilter('all');
    setSearchQuery('');
  };

  return (
    <DashboardPod
      title={title || strings.historiqueTitle}
      icon={<History size={20} strokeWidth={1.8} aria-hidden="true" />}
      badge={
        <span className="inline-flex items-center h-[var(--pill-h,24px)] px-[var(--pill-px,10px)] rounded-full t-small font-semibold tabular-nums bg-[var(--atr-hl)] text-[var(--brand-text)]">
          {filteredEvents.length} {strings.historiqueEventsCount}
        </span>
      }
      rightControls={
        <div className="flex items-center gap-[var(--s2,8px)] flex-wrap">
          <div className="relative min-w-[200px] sm:min-w-[240px]">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--muted)]"><Search size={20} strokeWidth={1.8} aria-hidden="true" className="absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" /></span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={strings.historiqueSearchPlaceholder}
              aria-label={strings.historiqueSearchPlaceholder}
              data-testid="home-historique-search"
              className="w-full h-[36px] ps-8 pe-3 rounded-[var(--r-ctl,10px)] bg-[var(--chip)] border border-transparent t-small text-[var(--ink)] placeholder:text-[var(--muted)] focus:bg-[var(--card)] focus:outline-none focus:border-[var(--focus-ring)] focus:ring-2 focus:ring-[var(--atr-hl)] transition-colors"
            />
          </div>

          {hasFilters && (
            <AtriumButton
              variant="outline"
              size="sm"
              onClick={resetFilters}
              icon={<RotateCcw size={16} strokeWidth={2} aria-hidden="true" />}
              className="whitespace-nowrap shrink-0"
            >
              {strings.historiqueReset}
            </AtriumButton>
          )}
        </div>
      }
      className={`${HOME_POD_HISTORIQUE_CLASS} ${className}`}
    >
      <div data-testid="home-row-historique" className="flex flex-col gap-[var(--s3,12px)] min-w-0">
        {/* Context/Role-Derived Filter Strip */}
        {filterChips.length > 1 && (
          <div className="flex items-center gap-[var(--s2,8px)] flex-wrap" role="tablist">
            {filterChips.map((chip) => {
              const isSelected = activeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-no-liquid="true"
                  onClick={() => setActiveFilter(chip.id)}
                  className={`inline-flex items-center gap-[6px] h-[30px] px-3 rounded-full t-small font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[var(--pri)] text-[var(--on-pri)]'
                      : 'bg-[var(--card)] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      isSelected ? 'opacity-85' : 'opacity-65'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Live Kinetic Activity Rows */}
        {visibleEvents.length > 0 ? (
          <div role="list" className="flex flex-col gap-[var(--s2,8px)] min-w-0">
            {visibleEvents.map((event, idx) => (
              <HomeKineticEventRow
                key={event.id}
                event={event}
                index={idx}
                isExpanded={expandedId === event.id}
                onToggleExpand={(id) => setExpandedId((prev) => (prev === id ? null : id))}
                openLabel={strings.openModule}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            variant="compact"
            tone="neutral"
            icon={<History size={20} strokeWidth={1.8} aria-hidden="true" />}
            title={strings.historiqueEmptyTitle}
            secondaryAction={
              hasFilters
                ? {
                    label: strings.historiqueEmptyCta,
                    onClick: resetFilters,
                  }
                : undefined
            }
          />
        )}

        {filteredEvents.length > initialLimit && (
          <div className="flex justify-center pt-[var(--s1,4px)]">
            <AtriumButton
              variant="outline"
              size="sm"
              onClick={() =>
                setVisibleCount((prev) =>
                  prev >= filteredEvents.length
                    ? initialLimit
                    : Math.min(filteredEvents.length, prev + INCREMENT_STEP)
                )
              }
              icon={
                <ChevronDown
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${isShowingAll ? 'rotate-180' : ''}`}
                />
              }
              iconPosition="right"
              className="whitespace-nowrap"
            >
              {isShowingAll
                ? strings.historiqueShowLess
                : `${strings.historiqueShowAll} (${filteredEvents.length})`}
            </AtriumButton>
          </div>
        )}
      </div>
    </DashboardPod>
  );
};
