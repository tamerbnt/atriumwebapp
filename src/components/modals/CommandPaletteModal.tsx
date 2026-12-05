import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Command, Search, X } from 'lucide-react';
import { KineticModalShell } from '../ui/kinetic/KineticModalShell';
import {
  getGlobalState,
  subscribeAtriumStore,
} from '../../services/store';
import type { SupportedLanguage } from '../../types/index';
import { t } from '../../utils/i18n';
import {
  bumpSearchStorageRevision,
  runEnterpriseSearch,
  subscribeSearchIndexProgress,
} from '../../utils/search/enterpriseSearchEngine';
import {
  executeSearchNavigationAction,
  type SearchExecutionCallbacks,
} from '../../utils/search/searchExecutor';
import type { SearchGroupKey, SearchMatch } from '../../utils/search/searchTypes';
import {
  getGroupHeaderMeta,
  getToneTileClasses,
  getTrailingActionTooltip,
  HighlightText,
  renderSearchEntityIcon,
  renderTrailingVerbIcon,
} from '../layout/SearchResultPrimitives';

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  onOpenVoucherModal?: () => void;
  onOpenMemberModal?: (memberId?: string) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  initialQuery = '',
  onOpenVoucherModal,
  onOpenMemberModal,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [revision, setRevision] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const busyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    return () => {
      if (busyTimerRef.current) clearTimeout(busyTimerRef.current);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setQuery(initialQuery || '');
    setSelectedIndex(0);
    setIsBusy(false);
    focusTimerRef.current = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    const bump = () => setRevision((r) => r + 1);
    const unsubStore = subscribeAtriumStore(bump);
    const unsubIndex = subscribeSearchIndexProgress(bump);
    const onStorageOrTasks = () => {
      bumpSearchStorageRevision();
      bump();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorageOrTasks);
      window.addEventListener('atrium:tasks-updated', onStorageOrTasks);
    }
    return () => {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      unsubStore();
      unsubIndex();
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', onStorageOrTasks);
        window.removeEventListener('atrium:tasks-updated', onStorageOrTasks);
      }
    };
  }, [isOpen, initialQuery]);

  const deferredQuery = useDeferredValue(query);
  const appState = getGlobalState();
  const language: SupportedLanguage = appState.language || 'fr';
  const isRtl = language === 'ar';

  const results = useMemo(() => {
    void revision;
    if (!isOpen) {
      return {
        query: '',
        totalMatches: 0,
        isPartialIndex: false,
        indexedCount: 0,
        totalSourceCount: 0,
        actions: [],
        screens: [],
        data: [],
        recents: [],
      };
    }
    return runEnterpriseSearch(getGlobalState(), deferredQuery, {
      maxPerGroup: { actions: 12, screens: 15, data: 30 },
    });
  }, [isOpen, deferredQuery, revision]);

  const sections = useMemo(() => {
    const out: Array<{ key: SearchGroupKey | 'recents'; items: SearchMatch[] }> = [];
    if (results.recents.length > 0 && !deferredQuery.trim()) {
      out.push({ key: 'recents', items: results.recents });
    }
    if (results.actions.length > 0) {
      out.push({ key: 'actions', items: results.actions });
    }
    if (results.screens.length > 0) {
      out.push({ key: 'screens', items: results.screens });
    }
    if (results.data.length > 0) {
      out.push({ key: 'data', items: results.data });
    }
    return out;
  }, [results, deferredQuery]);

  const flatMatches = useMemo(() => {
    const list: SearchMatch[] = [];
    for (const sec of sections) {
      for (const m of sec.items) list.push(m);
    }
    return list;
  }, [sections]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [deferredQuery, results.totalMatches]);

  useEffect(() => {
    const el = rowRefs.current[selectedIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  const executionCallbacks = useMemo<SearchExecutionCallbacks>(
    () => ({
      onOpenVoucherModal,
      onOpenMemberModal,
      onClose,
    }),
    [onOpenVoucherModal, onOpenMemberModal, onClose]
  );

  const handleSelectPrimary = useCallback(
    (match: SearchMatch) => {
      void executeSearchNavigationAction(
        match.doc.primaryAction,
        match.doc,
        executionCallbacks
      );
    },
    [executionCallbacks]
  );

  const handleSelectTrailing = useCallback(
    (match: SearchMatch) => {
      const trailing = match.doc.trailingAction;
      if (!trailing) {
        handleSelectPrimary(match);
        return;
      }
      void executeSearchNavigationAction(trailing.action, match.doc, executionCallbacks);
    },
    [executionCallbacks, handleSelectPrimary]
  );

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      if (e.key === 'ArrowDown') {
        if (flatMatches.length === 0) return;
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % flatMatches.length);
      } else if (e.key === 'ArrowUp') {
        if (flatMatches.length === 0) return;
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + flatMatches.length) % flatMatches.length);
      } else if (e.key === 'Enter') {
        const match = flatMatches[selectedIndex];
        if (!match) return;
        e.preventDefault();
        if (e.shiftKey && match.doc.trailingAction) {
          handleSelectTrailing(match);
        } else {
          handleSelectPrimary(match);
        }
      } else if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, flatMatches, selectedIndex, handleSelectPrimary, handleSelectTrailing, onClose]);

  let runningIdx = 0;

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      alignment="top"
      zIndexClass="z-[9995]"
      scrimClassName="bg-black/60"
      ariaLabel={
        language === 'ar'
          ? 'لوحة الأوامر'
          : language === 'fr'
          ? 'Palette de commandes'
          : 'Command Palette'
      }
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        data-sq="panel"
        className="w-full bg-white dark:bg-[#262422] [--sq-stroke:var(--sq-stroke-pop)] overflow-hidden flex flex-col max-h-[80vh]"
      >
        {/* Kinetic Search Input Bar */}
        <div
          className={`p-[var(--s4,16px)] border-b transition-colors flex items-center gap-[var(--s3,12px)] ${
            isFocused
              ? 'border-[#d4522f]/40 bg-[#FDF4F0]/40 dark:bg-[#2B2825]/60'
              : 'border-[var(--atr-divider)] bg-transparent'
          }`}
        >
          <div
            className={`w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] rounded-full flex items-center justify-center shrink-0 transition-transform ${
              isBusy
                ? 'scale-110 text-[var(--text-1,#17130F)] dark:text-white'
                : 'text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]'
            }`}
          >
            <Search size={16} strokeWidth={isBusy ? 2 : 1.5} />
          </div>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={true}
            aria-controls="command-palette-listbox"
            aria-activedescendant={
              flatMatches[selectedIndex] ? `cmd-opt-${selectedIndex}` : undefined
            }
            value={query}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              setSelectedIndex(0);
              setIsBusy(true);
              if (busyTimerRef.current) clearTimeout(busyTimerRef.current);
              busyTimerRef.current = setTimeout(() => setIsBusy(false), 240);
            }}
            placeholder={t('cmd_palette_placeholder', language)}
            className="w-full bg-transparent t-body text-[var(--text-1,#17130F)] dark:text-white placeholder:text-[var(--text-3,#766C62)] dark:placeholder:text-[var(--text-dark-2,#A99E92)] focus:outline-none"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-[var(--s1,4px)] rounded-full text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)] hover:text-[var(--text-1,#17130F)] dark:hover:text-white transition-colors cursor-pointer"
              title={
                language === 'ar'
                  ? 'مسح البحث'
                  : language === 'fr'
                  ? 'Effacer la recherche'
                  : 'Clear query'
              }
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-[var(--s1,4px)] rounded-full text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)] hover:text-[var(--text-1,#17130F)] dark:hover:text-white transition-colors cursor-pointer"
            title={
              language === 'ar'
                ? 'إغلاق (Esc)'
                : language === 'fr'
                ? 'Fermer (Esc)'
                : 'Close (Esc)'
            }
          >
            <span className="t-small h-[var(--badge-h,22px)] px-[var(--badge-px,6px)] inline-flex items-center rounded-[var(--r-check,6px)] bg-[#EFE9E2] dark:bg-[#2B2825] tabular-nums">
              Esc
            </span>
          </button>
        </div>

        {/* Grouped Results List */}
        <div
          id="command-palette-listbox"
          role="listbox"
          className="overflow-y-auto overscroll-contain p-[var(--s2,8px)] flex flex-col gap-[var(--s3,12px)]"
        >
          {flatMatches.length === 0 ? (
            <div className="py-[var(--s8,48px)] text-center t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)]">
              {t('cmd_palette_no_results', language)} {query && `"${query}"`}.
            </div>
          ) : (
            sections.map((section) => {
              const meta = getGroupHeaderMeta(section.key, language);
              return (
                <div key={section.key} className="flex flex-col gap-[2px]">
                  <div className="flex items-center justify-between px-[var(--s2,8px)] py-[var(--s1,4px)]">
                    <div className="flex items-center gap-[6px]">
                      <span className={`w-[7px] h-[7px] rounded-[2px] ${meta.dotClass}`} />
                      <span className={`t-small font-semibold uppercase tracking-wide ${meta.labelClass}`}>
                        {meta.label}
                      </span>
                    </div>
                    <span className={`t-cap px-[6px] py-[1px] rounded-[6px] tabular-nums ${meta.pillClass}`}>
                      {section.items.length}
                    </span>
                  </div>

                  {section.items.map((match) => {
                    const rowIndex = runningIdx++;
                    const isSelected = rowIndex === selectedIndex;
                    const tooltip = getTrailingActionTooltip(match, language);

                    return (
                      <div
                        key={`${section.key}-${match.doc.id}`}
                        ref={(el) => {
                          rowRefs.current[rowIndex] = el;
                        }}
                        id={`cmd-opt-${rowIndex}`}
                        role="option"
                        aria-selected={isSelected}
                        data-sq="row"
                        onMouseEnter={() => setSelectedIndex(rowIndex)}
                        onClick={() => handleSelectPrimary(match)}
                        className={`w-full flex items-center justify-between gap-[var(--s2,8px)] px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-row,12px)] text-start transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#FDF4F0] dark:bg-[#2B2825] text-[var(--text-1,#17130F)] dark:text-white'
                            : 'text-[var(--text-2,#5A5047)] dark:text-white/85 hover:bg-[#FAF7F4] dark:hover:bg-[#22201E]'
                        }`}
                      >
                        <div className="flex items-center gap-[var(--av-to-text,12px)] min-w-0 flex-1">
                          <div
                            data-sq="tile"
                            data-sq-border="none"
                            className={`w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] rounded-[8px] flex items-center justify-center shrink-0 transition-colors ${getToneTileClasses(
                              match.doc.tone,
                              isSelected
                            )}`}
                          >
                            {renderSearchEntityIcon(match.doc.icon, 16)}
                          </div>

                          <div className="min-w-0 flex-1 flex flex-col gap-[var(--name-sub-gap,2px)]">
                            <div className="flex items-center gap-[6px] min-w-0">
                              <span className="t-label font-semibold text-[var(--text-1,#17130F)] dark:text-white truncate">
                                <HighlightText
                                  text={match.doc.title}
                                  ranges={match.titleHighlights}
                                />
                              </span>
                              {match.doc.metaBadge && (
                                <span
                                  className={`shrink-0 text-[10px] font-medium px-[6px] py-[1px] rounded-[5px] tabular-nums ${
                                    match.doc.tone === 'amber'
                                      ? 'bg-amber-500/14 text-amber-700 dark:text-amber-300'
                                      : match.doc.tone === 'blue'
                                      ? 'bg-blue-500/12 text-blue-700 dark:text-blue-300'
                                      : match.doc.tone === 'brand'
                                      ? 'bg-[color-mix(in_srgb,var(--brand-fill)_12%,transparent)] text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]'
                                      : 'bg-[#EFE9E2] dark:bg-[#22201E] text-[var(--text-2,#5A5047)] dark:text-[var(--text-dark-2,#A99E92)]'
                                  }`}
                                >
                                  {match.doc.metaBadge}
                                </span>
                              )}
                            </div>

                            {match.doc.subtitle && (
                              <div className="t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)] truncate">
                                <HighlightText
                                  text={match.doc.subtitle}
                                  ranges={match.subtitleHighlights}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        {match.doc.trailingAction && (
                          <button
                            type="button"
                            data-sq="tile"
                            data-no-liquid="true"
                            aria-label={tooltip}
                            title={tooltip}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectTrailing(match);
                            }}
                            className={`w-[28px] h-[28px] rounded-[8px] flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-white dark:bg-[#1E1C1A] text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] shadow-2xs'
                                : 'bg-[#EFE9E2]/70 dark:bg-[#22201E] text-[var(--text-2,#5A5047)] dark:text-[var(--text-dark-2,#A99E92)] hover:text-[var(--brand-text,#BF431F)] dark:hover:text-[var(--brand-on-dark,#FF8F63)]'
                            }`}
                          >
                            {renderTrailingVerbIcon(match.doc.trailingAction.verb, 14)}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Hints & Partial Index Progress */}
        <div className="p-[var(--s3,12px)] bg-[#F5F1EC] dark:bg-[#22201E] border-t border-[var(--atr-divider)] flex items-center justify-between gap-[var(--s2,8px)] t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)]">
          <div className="flex items-center gap-[var(--s3,12px)] flex-wrap">
            <span className="flex items-center gap-[var(--s1,4px)]">
              <kbd className="h-[var(--badge-h,22px)] px-[var(--badge-px,6px)] inline-flex items-center bg-white dark:bg-[#2B2825] rounded-[var(--r-check,6px)] t-small tabular-nums text-[var(--text-1,#17130F)] dark:text-white shadow-2xs">
                ↑↓
              </kbd>
              {language === 'ar' ? 'تنقل' : language === 'fr' ? 'Naviguer' : 'Navigate'}
            </span>
            <span className="flex items-center gap-[var(--s1,4px)]">
              <kbd className="h-[var(--badge-h,22px)] px-[var(--badge-px,6px)] inline-flex items-center bg-white dark:bg-[#2B2825] rounded-[var(--r-check,6px)] t-small tabular-nums text-[var(--text-1,#17130F)] dark:text-white shadow-2xs">
                ↵
              </kbd>
              {language === 'ar' ? 'فتح' : language === 'fr' ? 'Ouvrir' : 'Open'}
            </span>
            <span className="hidden sm:flex items-center gap-[var(--s1,4px)]">
              <kbd className="h-[var(--badge-h,22px)] px-[var(--badge-px,6px)] inline-flex items-center bg-white dark:bg-[#2B2825] rounded-[var(--r-check,6px)] t-small tabular-nums text-[var(--text-1,#17130F)] dark:text-white shadow-2xs">
                ⇧↵
              </kbd>
              {language === 'ar' ? 'إجراء سريع' : language === 'fr' ? 'Action rapide' : 'Quick Action'}
            </span>
            {results.isPartialIndex && (
              <span className="tabular-nums text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]">
                {results.indexedCount.toLocaleString()} / {results.totalSourceCount.toLocaleString()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-[var(--s1,4px)] t-small text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] shrink-0">
            <Command size={16} strokeWidth={1.5} />
            <span className="tabular-nums">{results.totalMatches}</span>
          </div>
        </div>
      </div>
    </KineticModalShell>
  );
};
