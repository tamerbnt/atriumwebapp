import React, { useEffect, useMemo, useState } from 'react';
import { History, RotateCcw, ChevronDown } from 'lucide-react';
import { StatusDot } from '@/atrium/core';
import { EmptyState } from '../../../atrium/components/EmptyState';
import { useTranslation } from '../../../utils/useTranslation';
import { AtriumButton } from '../../ui/AtriumButton';
import { Seek } from '../../ui/Seek';
import { LiveSegmentedControl, type SegmentedOption } from '../../ui/live/LiveSegmentedControl';
import { useHomeAccess } from './HomeShell';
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

const INCREMENT_STEP = 16;

export const HomeLiveHistoryPod: React.FC<HomeLiveHistoryPodProps> = ({
  title,
  events,
  filters = [],
  initialLimit = 12,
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

  const segmentedOptions: SegmentedOption[] = useMemo(
    () =>
      filterChips.map((chip) => ({
        value: chip.id,
        label: chip.label,
        count: chip.count,
      })),
    [filterChips]
  );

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
    <section
      data-sq="panel"
      data-sq-border="solid"
      className={`relative sq-elev-card rounded-[var(--r-panel,28px)] bg-[var(--card)] [--sq-stroke:var(--sq-stroke-card)] p-[var(--card-pad,20px)] sm:p-[var(--s6,24px)] min-h-[420px] flex flex-col justify-between gap-[var(--s4,16px)] min-w-0 ${className}`}
    >
      {/* Card Header Matching Home Anchor / Preview Cards */}
      <div className="flex items-center justify-between gap-[var(--card-head-gap,12px)] flex-wrap shrink-0">
        <div className="flex items-center gap-[var(--card-head-gap,12px)] min-w-0 flex-1">
          <span
            data-sq="ctl-sm"
            data-sq-border="solid"
            className="relative w-[var(--tile-md,36px)] h-[var(--tile-md,36px)] flex items-center justify-center shrink-0 bg-[color-mix(in_srgb,var(--m1)_72%,var(--atr-hl))] [--sq-stroke:color-mix(in_srgb,var(--brand-text)_22%,transparent)] text-[var(--brand-text)]"
          >
            <History size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 flex items-center gap-[var(--s2,8px)] flex-wrap">
            <h2 className="t-dialog dark:font-medium text-[var(--ink)] truncate">
              {title || strings.historiqueTitle}
            </h2>
            <span className="inline-flex items-center gap-[6px] h-[var(--pill-h,24px)] px-[var(--pill-px,10px)] rounded-full t-small font-semibold tabular-nums bg-[var(--atr-hl)] text-[var(--brand-text)] shrink-0">
              <StatusDot className="w-[6px] h-[6px] shrink-0" />
              <span>
                {filteredEvents.length} {strings.historiqueEventsCount}
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-[var(--s2,8px)] flex-wrap shrink-0">
          {hasFilters && (
            <AtriumButton
              variant="outline"
              size="sm"
              morph={false}
              onClick={resetFilters}
              icon={<RotateCcw size={15} strokeWidth={2} aria-hidden="true" />}
              className="whitespace-nowrap shrink-0"
            >
              {strings.historiqueReset}
            </AtriumButton>
          )}
          <Seek
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={strings.historiqueSearchPlaceholder}
            shape="squircle"
            squircleSize="ctl"
            shutSize={40}
            openWidth={300}
            inputTestId="home-historique-search"
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div
        data-testid="home-row-historique"
        className="flex-1 flex flex-col gap-[var(--s4,16px)] min-w-0"
      >
        {/* Official Atrium Segmented Filter Control */}
        {segmentedOptions.length > 1 && (
          <div className="max-w-full overflow-x-auto pb-0.5 shrink-0">
            <LiveSegmentedControl
              size="md"
              aria-label={title || strings.historiqueTitle}
              options={segmentedOptions}
              value={activeFilter}
              onValueChange={setActiveFilter}
            />
          </div>
        )}

        {/* Live Kinetic Activity Rows */}
        {visibleEvents.length > 0 ? (
          <div role="list" className="flex-1 flex flex-col gap-[var(--s2,10px)] min-w-0">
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
          <div className="flex-1 flex flex-col justify-center py-[var(--s6,24px)]">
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
          </div>
        )}

        {/* Footer Expand/Collapse Bar */}
        {filteredEvents.length > initialLimit && (
          <div className="pt-[var(--s3,12px)] border-t border-[var(--atr-divider)] flex items-center justify-between gap-[var(--s3,12px)] shrink-0">
            <span className="t-cap text-[var(--muted)] tabular-nums">
              {visibleEvents.length} / {filteredEvents.length} {strings.historiqueEventsCount}
            </span>
            <AtriumButton
              variant="outline"
              size="md"
              morph={false}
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
    </section>
  );
};
