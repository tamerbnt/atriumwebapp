import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Briefcase,
  ChevronDown,
  Eye,
  EyeOff,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { ConceptDataset, KpiFilterState, MaskStyle } from './conceptData';
import {
  PreviewTable,
  SPRING_SNAPPY,
  SpotlightDarkHeroCard,
  SpotlightKpiCard,
} from './sharedPrimitives';

interface ConceptProps {
  dataset: ConceptDataset;
  maskStyle: MaskStyle;
  resetSignal: number;
}

export const ConceptDropdownPopover: React.FC<ConceptProps> = ({
  dataset,
  maskStyle,
  resetSignal,
}) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<KpiFilterState>('all');
  const [revealed, setRevealed] = useState({ primary: false, secondary: false, dark: false });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpen(false);
    setFilter('all');
    setRevealed({ primary: false, secondary: false, dark: false });
  }, [resetSignal, dataset.key]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const anyRevealed = revealed.primary || revealed.secondary || revealed.dark;
  const allRevealed = revealed.primary && revealed.secondary && revealed.dark;

  const toggleAllReveal = () => {
    const next = !allRevealed;
    setRevealed({ primary: next, secondary: next, dark: next });
  };

  const activeFilterLabel =
    filter === 'primary'
      ? dataset.primary.label
      : filter === 'secondary'
      ? dataset.secondary.label
      : null;

  return (
    <div ref={containerRef} className="relative flex flex-col gap-3">
      {/* Simulated Screen Header with integrated KPI Dropdown Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[12px] bg-[var(--pod)] border border-[var(--line)] flex items-center justify-center text-[var(--text-2)] shrink-0">
            <Briefcase size={18} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-[family-name:var(--font-display)] text-[26px] font-bold tracking-wide text-[var(--ink)] leading-none uppercase">
              {dataset.screenTitle}
            </h3>
            <span className="t-cap text-[var(--text-3)] block mt-0.5 truncate">
              {dataset.bannerHeading}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Active filter pill when popover is collapsed */}
          <AnimatePresence>
            {activeFilterLabel && (
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.88, x: 8 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.88, x: 8 }}
                transition={SPRING_SNAPPY}
                onClick={() => setFilter('all')}
                className={`h-9 px-3 rounded-[10px] inline-flex items-center gap-1.5 t-cap font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                  filter === 'primary'
                    ? 'bg-[var(--ok-bg)] border-[var(--ok-fg)]/40 text-[var(--ok-fg)] hover:border-[var(--ok-fg)]'
                    : 'bg-[var(--atr-hl)] border-[var(--pri)]/45 text-[var(--brand-text)] hover:border-[var(--pri)]'
                }`}
                title="Retirer le filtre KPI"
              >
                <span>Filtre : {activeFilterLabel}</span>
                <X size={12} strokeWidth={2.5} aria-hidden="true" />
              </motion.button>
            )}
          </AnimatePresence>

          {/* The Compact Dropdown Trigger */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={`group relative h-9 px-3.5 rounded-[10px] border inline-flex items-center gap-2.5 t-small font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
              open
                ? 'bg-[var(--card)] border-[var(--pri)] text-[var(--ink)] shadow-[0_0_0_1px_var(--pri),0_8px_24px_rgba(232,106,66,0.18)]'
                : 'bg-[var(--pod)] border-[var(--line)] text-[var(--ink)] hover:bg-[var(--card)] hover:border-[var(--muted)]/50'
            }`}
          >
            <SlidersHorizontal
              size={14}
              strokeWidth={2}
              className={open ? 'text-[var(--brand-text)]' : 'text-[var(--text-2)] group-hover:text-[var(--brand-text)] transition-colors'}
              aria-hidden="true"
            />
            <span>Indicateurs</span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-[var(--app)]/80 text-[var(--text-3)] t-cap font-medium">
              {anyRevealed ? (
                <Eye size={11} strokeWidth={2} className="text-[var(--ok-fg)]" aria-hidden="true" />
              ) : (
                <EyeOff size={11} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{anyRevealed ? 'Actif' : 'Masqué'}</span>
            </span>
            <ChevronDown
              size={14}
              strokeWidth={2.2}
              className={`text-[var(--text-3)] transition-transform duration-200 ${open ? 'rotate-180 text-[var(--brand-text)]' : 'group-hover:translate-y-0.5'}`}
              aria-hidden="true"
            />
          </motion.button>

          {/* Primary Screen CTA */}
          <span className="h-9 px-3.5 rounded-[10px] bg-[var(--pri)] text-[var(--on-pri)] inline-flex items-center gap-1.5 t-small font-semibold whitespace-nowrap shrink-0">
            <Plus size={14} strokeWidth={2.4} aria-hidden="true" />
            <span className="hidden sm:inline">{dataset.primaryButtonLabel}</span>
          </span>
        </div>
      </div>

      {/* Relative stage: Popover FLOATS over the table with zero layout jump */}
      <div className="relative">
        <AnimatePresence>
          {open && (
            <motion.div
              key="kpi-popover"
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={SPRING_SNAPPY}
              style={{ transformOrigin: 'top right' }}
              className="absolute inset-x-0 top-0 z-30 rounded-[22px] bg-[var(--panel)]/95 backdrop-blur-xl border border-[var(--line)] shadow-[0_24px_64px_rgba(0,0,0,0.42)] p-4 flex flex-col gap-3"
              role="region"
              aria-label="Indicateurs KPI masqués"
            >
              {/* Popover Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={15} strokeWidth={2} className="text-[var(--brand-text)] shrink-0" aria-hidden="true" />
                  <span className="t-small font-semibold text-[var(--ink)] truncate">
                    Vue confidentielle · 3 indicateurs
                  </span>
                  <span className="t-cap text-[var(--text-3)] hidden sm:inline">
                    — cliquez une carte pour filtrer la table
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={toggleAllReveal}
                    className="h-8 px-3 rounded-[8px] bg-[var(--card)] border border-[var(--line)] hover:border-[var(--muted)]/50 inline-flex items-center gap-1.5 t-cap font-semibold text-[var(--ink)] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {allRevealed ? <EyeOff size={13} strokeWidth={2} /> : <Eye size={13} strokeWidth={2} />}
                    <span>{allRevealed ? 'Tout masquer' : 'Tout révéler'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--text-3)] hover:text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                    aria-label="Fermer le panneau KPI"
                  >
                    <X size={15} strokeWidth={2} />
                  </button>
                </div>
              </div>

              {/* 3 KPI Cards inside Popover */}
              <motion.div
                initial="hidden"
                animate="show"
                variants={{
                  hidden: {},
                  show: { transition: { staggerChildren: 0.05 } },
                }}
                className="grid grid-cols-1 md:grid-cols-3 gap-3"
              >
                <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
                  <SpotlightKpiCard
                    metric={dataset.primary}
                    tone="emerald"
                    revealed={revealed.primary}
                    maskStyle={maskStyle}
                    isActive={filter === 'primary'}
                    compact
                    onToggleReveal={() => setRevealed((r) => ({ ...r, primary: !r.primary }))}
                    onToggleFilter={() => setFilter((f) => (f === 'primary' ? 'all' : 'primary'))}
                  />
                </motion.div>

                <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
                  <SpotlightKpiCard
                    metric={dataset.secondary}
                    tone="terracotta"
                    revealed={revealed.secondary}
                    maskStyle={maskStyle}
                    isActive={filter === 'secondary'}
                    compact
                    onToggleReveal={() => setRevealed((r) => ({ ...r, secondary: !r.secondary }))}
                    onToggleFilter={() => setFilter((f) => (f === 'secondary' ? 'all' : 'secondary'))}
                  />
                </motion.div>

                <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
                  <SpotlightDarkHeroCard
                    metric={dataset.dark}
                    revealed={revealed.dark}
                    maskStyle={maskStyle}
                    compact
                    onToggleReveal={() => setRevealed((r) => ({ ...r, dark: !r.dark }))}
                  />
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle dim scrim when popover floats over table */}
        <motion.div
          animate={{ opacity: open ? 0.45 : 1, filter: open ? 'blur(1.5px)' : 'blur(0px)' }}
          transition={{ duration: 0.2 }}
        >
          <PreviewTable dataset={dataset} filter={filter} onResetFilter={() => setFilter('all')} />
        </motion.div>
      </div>
    </div>
  );
};
