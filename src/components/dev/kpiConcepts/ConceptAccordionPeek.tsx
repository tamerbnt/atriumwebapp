import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Briefcase, ChevronDown, Eye, EyeOff, Plus, Check } from 'lucide-react';
import type { ConceptDataset, KpiFilterState, MaskStyle } from './conceptData';
import {
  MaskedValue,
  PreviewTable,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  SpotlightDarkHeroCard,
  SpotlightKpiCard,
} from './sharedPrimitives';

interface ConceptProps {
  dataset: ConceptDataset;
  maskStyle: MaskStyle;
  resetSignal: number;
}

export const ConceptAccordionPeek: React.FC<ConceptProps> = ({
  dataset,
  maskStyle,
  resetSignal,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<KpiFilterState>('all');
  const [revealed, setRevealed] = useState({ primary: false, secondary: false, dark: false });
  const [hoveredSlot, setHoveredSlot] = useState<'primary' | 'secondary' | 'dark' | null>(null);

  useEffect(() => {
    setExpanded(false);
    setFilter('all');
    setRevealed({ primary: false, secondary: false, dark: false });
    setHoveredSlot(null);
  }, [resetSignal, dataset.key]);

  const allRevealed = revealed.primary && revealed.secondary && revealed.dark;

  const toggleAll = () => {
    const next = !allRevealed;
    setRevealed({ primary: next, secondary: next, dark: next });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Screen Header */}
      <div className="flex items-center justify-between gap-3 px-1">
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

        <span className="h-9 px-3.5 rounded-[10px] bg-[var(--pri)] text-[var(--on-pri)] inline-flex items-center gap-1.5 t-small font-semibold whitespace-nowrap shrink-0">
          <Plus size={14} strokeWidth={2.4} aria-hidden="true" />
          <span className="hidden sm:inline">{dataset.primaryButtonLabel}</span>
        </span>
      </div>

      {/* Slim Redacted Accordion Pod */}
      <motion.div
        layout
        transition={SPRING_SMOOTH}
        className="rounded-[20px] bg-[var(--pod)] border border-[var(--line)] overflow-hidden"
      >
        {/* Always-Visible Slim Bar (~52px) with Hover-to-Peek on Each Metric */}
        <div className="p-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 flex-1 min-w-0">
            {/* Slot 1: Primary */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onMouseEnter={() => setHoveredSlot('primary')}
              onMouseLeave={() => setHoveredSlot(null)}
              onClick={() => setFilter((f) => (f === 'primary' ? 'all' : 'primary'))}
              className={`group relative h-10 px-3 rounded-[12px] border flex items-center justify-between gap-2 cursor-pointer transition-all duration-200 text-left ${
                filter === 'primary'
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-fg)]/60 text-[var(--ok-fg)]'
                  : 'bg-[var(--card)]/70 border-transparent hover:bg-[var(--card)] hover:border-[var(--ok-fg)]/35'
              }`}
              title="Survoler pour aperçu rapide · Cliquer pour filtrer"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                {filter === 'primary' && <Check size={12} strokeWidth={2.6} className="shrink-0" />}
                <span className="t-cap font-medium text-[var(--text-2)] group-hover:text-[var(--ink)] truncate">
                  {dataset.primary.label}
                </span>
              </span>
              <span className="t-small font-bold text-[var(--ok-fg)] tabular-nums shrink-0">
                <MaskedValue
                  value={dataset.primary.displayValue}
                  revealed={revealed.primary || hoveredSlot === 'primary'}
                  maskStyle={maskStyle}
                  dotsClassName="justify-end"
                />
              </span>
            </motion.button>

            {/* Slot 2: Secondary */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onMouseEnter={() => setHoveredSlot('secondary')}
              onMouseLeave={() => setHoveredSlot(null)}
              onClick={() => setFilter((f) => (f === 'secondary' ? 'all' : 'secondary'))}
              className={`group relative h-10 px-3 rounded-[12px] border flex items-center justify-between gap-2 cursor-pointer transition-all duration-200 text-left ${
                filter === 'secondary'
                  ? 'bg-[var(--atr-hl)] border-[var(--pri)]/70 text-[var(--brand-text)]'
                  : 'bg-[var(--card)]/70 border-transparent hover:bg-[var(--card)] hover:border-[var(--pri)]/40'
              }`}
              title="Survoler pour aperçu rapide · Cliquer pour filtrer"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                {filter === 'secondary' && <Check size={12} strokeWidth={2.6} className="shrink-0" />}
                <span className="t-cap font-medium text-[var(--text-2)] group-hover:text-[var(--ink)] truncate">
                  {dataset.secondary.label}
                </span>
              </span>
              <span className="t-small font-bold text-[var(--brand-text)] tabular-nums shrink-0">
                <MaskedValue
                  value={dataset.secondary.displayValue}
                  revealed={revealed.secondary || hoveredSlot === 'secondary'}
                  maskStyle={maskStyle}
                  dotsClassName="justify-end"
                />
              </span>
            </motion.button>

            {/* Slot 3: Dark Hero MRR */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onMouseEnter={() => setHoveredSlot('dark')}
              onMouseLeave={() => setHoveredSlot(null)}
              onClick={() => setRevealed((r) => ({ ...r, dark: !r.dark }))}
              className="group relative h-10 px-3 rounded-[12px] border border-[var(--hero-line)] bg-[var(--hero)] hover:border-[var(--logo)]/50 flex items-center justify-between gap-2 cursor-pointer transition-colors text-left"
              title="Survoler pour aperçu rapide · Cliquer pour verrouiller visible"
            >
              <span className="t-cap font-medium text-[var(--hero-m)] group-hover:text-[var(--hero-t)] truncate transition-colors">
                {dataset.dark.label}
              </span>
              <span className="t-small font-bold text-[var(--logo)] tabular-nums shrink-0">
                <MaskedValue
                  value={dataset.dark.displayValue}
                  revealed={revealed.dark || hoveredSlot === 'dark'}
                  maskStyle={maskStyle}
                  dotsClassName="justify-end"
                />
              </span>
            </motion.button>
          </div>

          {/* Right controls: Master Eye + Expand Chevron */}
          <div className="flex items-center gap-1.5 shrink-0 justify-end">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_SNAPPY}
              onClick={toggleAll}
              className={`h-10 px-2.5 rounded-[12px] border inline-flex items-center gap-1.5 t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                allRevealed
                  ? 'bg-[var(--card)] border-[var(--ok-fg)]/45 text-[var(--ok-fg)]'
                  : 'bg-[var(--card)]/70 border-transparent text-[var(--text-2)] hover:text-[var(--ink)] hover:bg-[var(--card)]'
              }`}
              title={allRevealed ? 'Masquer toutes les valeurs' : 'Afficher toutes les valeurs'}
            >
              {allRevealed ? <EyeOff size={14} strokeWidth={2} /> : <Eye size={14} strokeWidth={2} />}
              <span className="hidden xl:inline">{allRevealed ? 'Masquer' : 'Révéler'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className={`h-10 px-3 rounded-[12px] border inline-flex items-center gap-1.5 t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                expanded
                  ? 'bg-[var(--card)] border-[var(--pri)]/60 text-[var(--brand-text)]'
                  : 'bg-[var(--card)]/70 border-transparent text-[var(--ink)] hover:bg-[var(--card)] hover:border-[var(--muted)]/40'
              }`}
            >
              <span>{expanded ? 'Réduire' : 'Détails'}</span>
              <ChevronDown
                size={14}
                strokeWidth={2.2}
                className={`transition-transform duration-300 ${expanded ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </motion.button>
          </div>
        </div>

        {/* Smooth Unfolding Full 3-Card Grid */}
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              key="accordion-grid"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={SPRING_SMOOTH}
              className="overflow-hidden"
            >
              <div className="px-3 pb-3 pt-1 border-t border-[var(--line)]">
                <motion.div
                  initial="hidden"
                  animate="show"
                  exit="hidden"
                  variants={{
                    hidden: {},
                    show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
                  }}
                  className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2"
                >
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 12, scale: 0.97 },
                      show: { opacity: 1, y: 0, scale: 1 },
                    }}
                    transition={SPRING_SNAPPY}
                  >
                    <SpotlightKpiCard
                      metric={dataset.primary}
                      tone="emerald"
                      revealed={revealed.primary}
                      maskStyle={maskStyle}
                      isActive={filter === 'primary'}
                      onToggleReveal={() => setRevealed((r) => ({ ...r, primary: !r.primary }))}
                      onToggleFilter={() => setFilter((f) => (f === 'primary' ? 'all' : 'primary'))}
                    />
                  </motion.div>

                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 12, scale: 0.97 },
                      show: { opacity: 1, y: 0, scale: 1 },
                    }}
                    transition={SPRING_SNAPPY}
                  >
                    <SpotlightKpiCard
                      metric={dataset.secondary}
                      tone="terracotta"
                      revealed={revealed.secondary}
                      maskStyle={maskStyle}
                      isActive={filter === 'secondary'}
                      onToggleReveal={() => setRevealed((r) => ({ ...r, secondary: !r.secondary }))}
                      onToggleFilter={() => setFilter((f) => (f === 'secondary' ? 'all' : 'secondary'))}
                    />
                  </motion.div>

                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 12, scale: 0.97 },
                      show: { opacity: 1, y: 0, scale: 1 },
                    }}
                    transition={SPRING_SNAPPY}
                  >
                    <SpotlightDarkHeroCard
                      metric={dataset.dark}
                      revealed={revealed.dark}
                      maskStyle={maskStyle}
                      onToggleReveal={() => setRevealed((r) => ({ ...r, dark: !r.dark }))}
                    />
                  </motion.div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <PreviewTable dataset={dataset} filter={filter} onResetFilter={() => setFilter('all')} />
    </div>
  );
};
