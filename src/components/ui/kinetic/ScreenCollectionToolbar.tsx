import React, { useCallback, useContext, useLayoutEffect, useMemo, useRef } from 'react';
import {
  SlidersHorizontal,
  ChevronDown,
  List,
  LayoutGrid,
  Calendar,
  X,
  Rows2,
  Rows3,
  Rows4,
} from 'lucide-react';
import { Seek } from '../Seek';
import { LiveSegmentedControl, SegmentedOption } from '../live/LiveSegmentedControl';
import { LiquidButton } from '@/atrium/core';
import { ScreenPodBridgeContext } from './ScreenPod';
import { ListAdvancedMenuButton } from './ListAdvancedMenuButton';
import { setDensityAction, useAtriumSelector } from '../../../services/store';
import type { AppDensity } from '../../../types/index';

export interface ActiveFilterChip {
  key: string;
  label: string;
  title?: string;
  onRemove: () => void;
}

export interface ScreenCollectionToolbarProps {
  title: string;
  liveRegionText?: string;
  language?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchPlaceholder?: string;
  statusOptions?: SegmentedOption[];
  statusValue?: string;
  onStatusChange?: (val: string) => void;
  statusAriaLabel?: string;
  hasActiveAdvancedFilters?: boolean;
  activeFiltersCount?: number;
  isFilterModalOpen?: boolean;
  filterButtonRef?: React.Ref<HTMLButtonElement>;
  onToggleFilterModal?: () => void;
  viewMode: 'list' | 'grid' | 'calendar';
  onViewModeChange: (mode: 'list' | 'grid' | 'calendar') => void;
  showViewToggle?: boolean;
  showCalendarToggle?: boolean;
  showRowSizeToggle?: boolean;
  onExport?: () => void | Promise<void>;
  exportTooltip?: string;
  extraTrailingControls?: React.ReactNode;
  activeChips?: ActiveFilterChip[];
  onResetAllFilters?: () => void;
}

const EXPORT_BTN_STYLE: React.CSSProperties = {
  height: 'var(--btn-h, 40px)',
  maxHeight: 'var(--btn-h, 40px)',
  width: '148px',
};

export const ScreenCollectionToolbar: React.FC<ScreenCollectionToolbarProps> = React.memo(({
  title,
  liveRegionText,
  language = 'fr',
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  statusOptions,
  statusValue,
  onStatusChange,
  statusAriaLabel,
  hasActiveAdvancedFilters = false,
  activeFiltersCount = 0,
  isFilterModalOpen = false,
  filterButtonRef,
  onToggleFilterModal,
  viewMode,
  onViewModeChange,
  showViewToggle = true,
  showCalendarToggle = false,
  showRowSizeToggle = true,
  onExport,
  exportTooltip,
  extraTrailingControls,
  activeChips = [],
  onResetAllFilters,
}) => {
  const density = useAtriumSelector((s) => s.density || 'default');

  const densityOptions = useMemo<SegmentedOption[]>(() => {
    const compactLabel = language === 'ar' ? 'صفوف مكثفة' : language === 'fr' ? 'Lignes compactes' : 'Compact rows';
    const defaultLabel = language === 'ar' ? 'صفوف قياسية' : language === 'fr' ? 'Lignes standard' : 'Default rows';
    const comfortableLabel = language === 'ar' ? 'صفوف مريحة' : language === 'fr' ? 'Lignes confortables' : 'Comfortable rows';
    return [
      {
        value: 'compact',
        icon: <Rows4 className="w-4 h-4" strokeWidth={1.6} />,
        tooltip: compactLabel,
        'aria-label': compactLabel,
      },
      {
        value: 'default',
        icon: <Rows3 className="w-4 h-4" strokeWidth={1.6} />,
        tooltip: defaultLabel,
        'aria-label': defaultLabel,
      },
      {
        value: 'comfortable',
        icon: <Rows2 className="w-4 h-4" strokeWidth={1.6} />,
        tooltip: comfortableLabel,
        'aria-label': comfortableLabel,
      },
    ];
  }, [language]);

  const densityAriaLabel =
    language === 'ar' ? 'حجم الصفوف' : language === 'fr' ? 'Taille des lignes' : 'Row size';

  const handleDensityChange = useCallback((val: string) => {
    if (val === 'compact' || val === 'default' || val === 'comfortable') {
      setDensityAction(val as AppDensity);
    }
  }, []);

  const viewSwitcherOptions = useMemo(() => {
    const opts: SegmentedOption[] = [
      { value: 'list', icon: <List className="w-4 h-4" />, 'aria-label': 'List View' },
      { value: 'grid', icon: <LayoutGrid className="w-4 h-4" />, 'aria-label': 'Grid View' },
    ];
    if (showCalendarToggle) {
      opts.push({
        value: 'calendar',
        icon: <Calendar className="w-4 h-4" />,
        'aria-label': 'Calendar View',
      });
    }
    return opts;
  }, [showCalendarToggle]);

  const exportLabels = useMemo(
    () => ({
      idle: language === 'ar' ? 'تصدير' : language === 'fr' ? 'Exporter' : 'Export',
      busy:
        language === 'ar'
          ? 'جاري التصدير'
          : language === 'fr'
          ? 'Exportation...'
          : 'Exporting...',
      done: language === 'ar' ? 'تم التصدير' : language === 'fr' ? 'Exporté' : 'Exported',
      error: language === 'ar' ? 'فشل' : language === 'fr' ? 'Échec' : 'Failed',
    }),
    [language]
  );

  const handleExportPress = useMemo(() => {
    if (!onExport) return undefined;
    return async () => {
      await new Promise((resolve) => setTimeout(resolve, 450));
      await onExport();
    };
  }, [onExport]);

  const podBridge = useContext(ScreenPodBridgeContext);
  const ownerIdRef = useRef<symbol | null>(null);
  if (ownerIdRef.current === null) {
    ownerIdRef.current = Symbol('ScreenCollectionToolbar');
  }

  const inferredTotalCount = useMemo(() => {
    const firstOpt = statusOptions?.[0];
    if (
      firstOpt &&
      typeof firstOpt.count === 'number' &&
      /^(all|tous|tout|everything|overview)$/i.test(String(firstOpt.value))
    ) {
      return firstOpt.count;
    }
    return undefined;
  }, [statusOptions]);

  const activeFilterLabels = useMemo(
    () => activeChips.map((c) => c.label).filter(Boolean),
    [activeChips]
  );
  const chipKey = activeFilterLabels.join('\u0001');

  useLayoutEffect(() => {
    if (!podBridge) return;
    const ownerId = ownerIdRef.current!;
    podBridge.syncToolbar(
      ownerId,
      {
        searchQuery,
        hasSearchSetter: Boolean(onSearchChange),
        statusValue,
        hasActiveAdvancedFilters,
        activeFilterLabels,
        chipKey,
        hasReset: Boolean(onResetAllFilters),
        totalCount: inferredTotalCount,
      },
      {
        onSearchChange,
        onResetAllFilters,
      }
    );
  }, [
    podBridge,
    searchQuery,
    onSearchChange,
    statusValue,
    hasActiveAdvancedFilters,
    activeFilterLabels,
    chipKey,
    onResetAllFilters,
    inferredTotalCount,
  ]);

  useLayoutEffect(() => {
    if (!podBridge) return;
    const ownerId = ownerIdRef.current!;
    return () => {
      podBridge.clearToolbar(ownerId);
    };
  }, [podBridge]);

  const defaultStatusValue =
    statusOptions && statusOptions.length > 0 && statusOptions[0].value !== undefined
      ? String(statusOptions[0].value)
      : undefined;

  const isStatusFiltered = Boolean(
    statusValue !== undefined &&
      defaultStatusValue !== undefined &&
      statusValue !== defaultStatusValue
  );

  const canResetFilters =
    Boolean(searchQuery?.trim()) ||
    isStatusFiltered ||
    hasActiveAdvancedFilters ||
    activeChips.length > 0;

  const handleResetAllFilters = useCallback(() => {
    onSearchChange?.('');
    if (defaultStatusValue !== undefined && onStatusChange) {
      onStatusChange(defaultStatusValue);
    }
    onResetAllFilters?.();
  }, [onSearchChange, defaultStatusValue, onStatusChange, onResetAllFilters]);

  const defaultSearchPlaceholder =
    searchPlaceholder ||
    (language === 'ar' ? 'بحث...' : language === 'fr' ? 'Rechercher...' : 'Search...');

  return (
    <div className="flex flex-col gap-[var(--s3,12px)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--s3,12px)] w-full pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s1,4px)]">
        {/* Left: Inter SemiBold 17px/22px Pod Title + Polite aria-live count */}
        <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
          <h2 className="t-pod text-[var(--text-1)] dark:text-white">
            {title}
          </h2>
          {liveRegionText && (
            <div aria-live="polite" className="sr-only">
              {liveRegionText}
            </div>
          )}
        </div>

        {/* Right: Exact Control Order & 40px Height */}
        <div className="flex flex-wrap items-center justify-end gap-[var(--s2,8px)] min-w-0 ms-auto">
          {/* 1. Seek Expanding Search */}
          <Seek
            value={searchQuery}
            onChange={onSearchChange}
            placeholder={defaultSearchPlaceholder}
            shutSize={40}
            openWidth={260}
            shape="squircle"
            className="shrink-0"
          />

          {/* 2. Quick Status Segmented Control */}
          {statusOptions && statusOptions.length > 0 && onStatusChange && (
            <div className="shrink-0">
              <LiveSegmentedControl
                size="md"
                className="seg-surface-white"
                options={statusOptions}
                value={statusValue ?? String(statusOptions[0]?.value ?? '')}
                onValueChange={onStatusChange}
                aria-label={statusAriaLabel || title}
              />
            </div>
          )}

          {/* 3. Advanced Filters Trigger Button */}
          {onToggleFilterModal && (
            <div className="relative shrink-0 sq-elev-card">
              <button
                ref={filterButtonRef}
                type="button"
                data-no-liquid="true"
                data-sq="ctl"
                data-sq-border="solid"
                onClick={onToggleFilterModal}
                className={`relative h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] flex items-center gap-[var(--btn-icon-gap,8px)] t-btn cursor-pointer transition-colors select-none ${
                  hasActiveAdvancedFilters || isFilterModalOpen
                    ? 'bg-[#d4522f]/12 dark:bg-[#d4522f]/15 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] [--sq-stroke:rgba(201,70,31,0.5)]'
                    : 'bg-white dark:bg-[#22201E] text-[var(--text-1)] dark:text-white hover:bg-[#FBF8F5] dark:hover:bg-[#2B2825]'
                }`}
                title={
                  language === 'ar'
                    ? 'مرشحات متقدمة'
                    : language === 'fr'
                    ? 'Filtres avancés'
                    : 'Advanced Filters'
                }
                aria-expanded={isFilterModalOpen}
              >
                <SlidersHorizontal
                  size={16}
                  strokeWidth={1.5}
                  className={
                    hasActiveAdvancedFilters
                      ? 'text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]'
                      : 'text-[var(--text-2)] dark:text-[var(--text-dark-2)]'
                  }
                />
                <span>
                  {language === 'ar' ? 'مرشحات' : language === 'fr' ? 'Filtres' : 'Filters'}
                </span>
                {activeFiltersCount > 0 && (
                  <span className="min-w-[var(--badge-h,22px)] h-[var(--badge-h,22px)] px-[var(--badge-px,6px)] rounded-full t-small flex items-center justify-center bg-[var(--brand-fill)] text-white tabular-nums">
                    {activeFiltersCount}
                  </span>
                )}
                <ChevronDown
                  size={16}
                  strokeWidth={1.5}
                  className={`transition-transform duration-200 text-[var(--text-2)] dark:text-[var(--text-dark-2)] ${
                    isFilterModalOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          )}

          {/* 4 & 5. Row Size Switcher + View Switcher + Liquid Export Button */}
          <div className="flex items-center gap-2 shrink-0">
            {showRowSizeToggle && viewMode === 'list' && (
              <LiveSegmentedControl
                size="md"
                className="seg-surface-white"
                options={densityOptions}
                value={density}
                onValueChange={handleDensityChange}
                aria-label={densityAriaLabel}
              />
            )}
            {showViewToggle && (
              <LiveSegmentedControl
                size="md"
                className="seg-surface-white"
                options={viewSwitcherOptions}
                value={viewMode}
                onValueChange={(val) => onViewModeChange(val as 'list' | 'grid' | 'calendar')}
                aria-label="View Switcher"
              />
            )}
            {extraTrailingControls}
            {handleExportPress && (
              <LiquidButton
                kind="export"
                size={40}
                tone="accent"
                labels={exportLabels}
                onPress={handleExportPress}
                title={exportTooltip || exportLabels.idle}
                aria-label={exportTooltip || exportLabels.idle}
                className="shrink-0 !h-10 !max-h-10"
                style={EXPORT_BTN_STYLE}
              />
            )}
            <ListAdvancedMenuButton
              language={language}
              podId={podBridge?.podId ?? null}
              canResetFilters={canResetFilters}
              onResetAllFilters={handleResetAllFilters}
            />
          </div>
        </div>
      </div>

      {/* Removable Active Filter Chips Row */}
      {activeChips.length > 0 && (
        <div className="flex items-center gap-[var(--s2,8px)] flex-wrap px-[var(--s3,12px)] t-small">
          <span className="text-[var(--text-2)] dark:text-[var(--text-dark-2)] t-small">
            {language === 'ar'
              ? 'المرشحات النشطة:'
              : language === 'fr'
              ? 'Filtres actifs :'
              : 'Active filters:'}
          </span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              title={chip.title || chip.label}
              className="inline-flex items-center gap-[var(--pill-gap,6px)] h-[var(--pill-h,24px)] px-[var(--pill-px,10px)] rounded-full bg-[#d4522f]/12 dark:bg-[#d4522f]/20 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] t-small"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                data-no-liquid="true"
                onClick={chip.onRemove}
                className="hover:text-[var(--text-1)] dark:hover:text-white transition-colors cursor-pointer"
                title={
                  language === 'ar'
                    ? 'إزالة المرشح'
                    : language === 'fr'
                    ? 'Supprimer filtre'
                    : 'Remove filter'
                }
                aria-label={`Remove ${chip.label} filter`}
              >
                <X size={12} strokeWidth={1.75} />
              </button>
            </span>
          ))}
          {onResetAllFilters && (
            <button
              type="button"
              data-no-liquid="true"
              onClick={onResetAllFilters}
              title={
                language === 'ar'
                  ? 'إعادة تعيين كافة المرشحات'
                  : language === 'fr'
                  ? 'Réinitialiser tous les filtres'
                  : 'Reset all filters'
              }
              className="t-small text-[var(--text-2)] dark:text-[var(--text-dark-2)] hover:text-[var(--text-1)] dark:hover:text-white underline cursor-pointer px-[var(--s1,4px)]"
            >
              {language === 'ar' ? 'إعادة' : language === 'fr' ? 'Effacer' : 'Reset'}
            </button>
          )}
        </div>
      )}
    </div>
  );
});

ScreenCollectionToolbar.displayName = 'ScreenCollectionToolbar';
