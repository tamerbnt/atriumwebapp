import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Briefcase,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Pin,
  PinOff,
  Plus,
  Unlock,
} from 'lucide-react';
import type { ConceptDataset, KpiFilterState, MaskStyle } from './conceptData';
import {
  MaskedValue,
  MiniSparkline,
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

export const ConceptInlineFilterDeck: React.FC<ConceptProps> = ({
  dataset,
  maskStyle,
  resetSignal,
}) => {
  const [filter, setFilter] = useState<KpiFilterState>('all');
  const [deckOpen, setDeckOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [privacyLocked, setPrivacyLocked] = useState(true);
  const [hoveredChip, setHoveredChip] = useState<'primary' | 'secondary' | 'dark' | null>(null);
  const [revealed, setRevealed] = useState({ primary: false, secondary: false, dark: false });

  useEffect(() => {
    setFilter('all');
    setDeckOpen(false);
    setPinned(false);
    setPrivacyLocked(true);
    setHoveredChip(null);
    setRevealed({ primary: false, secondary: false, dark: false });
  }, [resetSignal, dataset.key]);

  // Keyboard shortcut Alt+K inside Concept 03 preview
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDeckOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const togglePrivacyLock = () => {
    const nextLocked = !privacyLocked;
    setPrivacyLocked(nextLocked);
    setRevealed({
      primary: !nextLocked,
      secondary: !nextLocked,
      dark: !nextLocked,
    });
  };

  const inlineKpiControls = (
    <div className="relative flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-[var(--app)] border border-[var(--line)]">
      {/* Segment: Primary */}
      <div
        className="relative"
        onMouseEnter={() => setHoveredChip('primary')}
        onMouseLeave={() => setHoveredChip(null)}
      >
        <button
          type="button"
          onClick={() => setFilter((f) => (f === 'primary' ? 'all' : 'primary'))}
          className={`relative z-10 h-7 px-2.5 rounded-[8px] inline-flex items-center gap-1.5 t-cap font-semibold cursor-pointer whitespace-nowrap transition-colors ${
            filter === 'primary' ? 'text-[var(--ok-fg)]' : 'text-[var(--text-2)] hover:text-[var(--ink)]'
          }`}
        >
          {filter === 'primary' && (
            <motion.span
              layoutId="concept3-active-seg"
              transition={SPRING_SNAPPY}
              className="absolute inset-0 -z-10 rounded-[8px] bg-[var(--ok-bg)] border border-[var(--ok-fg)]/45"
            />
          )}
          <span>Actifs</span>
          <span className="tabular-nums opacity-90">
            <MaskedValue
              value={dataset.primary.displayValue}
              revealed={!privacyLocked || revealed.primary}
              maskStyle={maskStyle}
            />
          </span>
        </button>

        {/* Hover Spotlight Floating Card */}
        <AnimatePresence>
          {hoveredChip === 'primary' && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="hidden sm:flex pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 z-40 w-[210px] rounded-[14px] bg-[var(--hero)] border border-[var(--hero-line)] shadow-[0_18px_36px_rgba(0,0,0,0.48)] p-3 flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="t-cap text-[var(--hero-m)] truncate">{dataset.primary.label}</span>
                <span className="t-cap font-semibold text-[var(--ok-fg)]">{dataset.primary.deltaText}</span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <span className="text-[22px] font-bold text-[var(--hero-t)] tabular-nums leading-none">
                  {dataset.primary.displayValue}
                </span>
                <MiniSparkline data={dataset.primary.sparkline} stroke="var(--ok-fg)" width={58} height={20} />
              </div>
              <span className="t-cap text-[var(--hero-m)]">Cliquer pour filtrer</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Segment: Secondary */}
      <div
        className="relative"
        onMouseEnter={() => setHoveredChip('secondary')}
        onMouseLeave={() => setHoveredChip(null)}
      >
        <button
          type="button"
          onClick={() => setFilter((f) => (f === 'secondary' ? 'all' : 'secondary'))}
          className={`relative z-10 h-7 px-2.5 rounded-[8px] inline-flex items-center gap-1.5 t-cap font-semibold cursor-pointer whitespace-nowrap transition-colors ${
            filter === 'secondary' ? 'text-[var(--brand-text)]' : 'text-[var(--text-2)] hover:text-[var(--ink)]'
          }`}
        >
          {filter === 'secondary' && (
            <motion.span
              layoutId="concept3-active-seg"
              transition={SPRING_SNAPPY}
              className="absolute inset-0 -z-10 rounded-[8px] bg-[var(--atr-hl)] border border-[var(--pri)]/50"
            />
          )}
          <span>Relances</span>
          <span className="tabular-nums opacity-90">
            <MaskedValue
              value={dataset.secondary.displayValue}
              revealed={!privacyLocked || revealed.secondary}
              maskStyle={maskStyle}
            />
          </span>
        </button>

        <AnimatePresence>
          {hoveredChip === 'secondary' && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="hidden sm:flex pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 z-40 w-[210px] rounded-[14px] bg-[var(--hero)] border border-[var(--hero-line)] shadow-[0_18px_36px_rgba(0,0,0,0.48)] p-3 flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="t-cap text-[var(--hero-m)] truncate">{dataset.secondary.label}</span>
                <span className="t-cap font-semibold text-[var(--logo)]">{dataset.secondary.deltaText}</span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <span className="text-[22px] font-bold text-[var(--hero-t)] tabular-nums leading-none">
                  {dataset.secondary.displayValue}
                </span>
                <MiniSparkline data={dataset.secondary.sparkline} stroke="var(--logo)" width={58} height={20} />
              </div>
              <span className="t-cap text-[var(--hero-m)]">Cliquer pour filtrer</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Segment: Hero Financial */}
      <div
        className="relative"
        onMouseEnter={() => setHoveredChip('dark')}
        onMouseLeave={() => setHoveredChip(null)}
      >
        <button
          type="button"
          onClick={() => setDeckOpen((v) => !v)}
          className="h-7 px-2.5 rounded-[8px] inline-flex items-center gap-1.5 t-cap font-semibold bg-[var(--hero)] text-[var(--logo)] border border-[var(--hero-line)] hover:border-[var(--logo)]/50 cursor-pointer whitespace-nowrap transition-colors"
        >
          <span>MRR</span>
          <MaskedValue
            value={dataset.dark.displayValue}
            revealed={!privacyLocked || revealed.dark}
            maskStyle={maskStyle}
            className="text-[var(--hero-t)]"
          />
        </button>

        <AnimatePresence>
          {hoveredChip === 'dark' && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="hidden sm:flex pointer-events-none absolute right-0 bottom-full mb-2.5 z-40 w-[240px] rounded-[14px] bg-[var(--hero)] border border-[var(--logo)]/40 shadow-[0_18px_36px_rgba(0,0,0,0.48)] p-3 flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="t-cap text-[var(--hero-m)] truncate">{dataset.dark.label}</span>
                <span className="t-cap font-semibold text-[var(--logo)]">{dataset.dark.deltaText}</span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <span className="text-[20px] font-bold text-[var(--logo)] tabular-nums leading-none">
                  <MaskedValue
                    value={dataset.dark.displayValue}
                    revealed={!privacyLocked || revealed.dark}
                    maskStyle={maskStyle}
                  />
                </span>
                <MiniSparkline
                  data={dataset.dark.sparkline}
                  stroke="var(--logo)"
                  width={58}
                  height={20}
                  className={!privacyLocked || revealed.dark ? '' : 'opacity-25 blur-[2px]'}
                />
              </div>
              <span className="t-cap text-[var(--hero-m)]">
                {privacyLocked ? 'Verrouillé · Ouvrir le deck pour révéler' : 'Cliquer pour ouvrir le deck'}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Expand Deck Trigger */}
      <button
        type="button"
        onClick={() => setDeckOpen((v) => !v)}
        aria-expanded={deckOpen || pinned}
        className={`h-7 px-2 rounded-[8px] inline-flex items-center gap-1 t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
          deckOpen || pinned
            ? 'bg-[var(--card)] text-[var(--brand-text)]'
            : 'text-[var(--text-3)] hover:text-[var(--ink)] hover:bg-[var(--card)]'
        }`}
        title="Ouvrir le deck KPI (Alt+K)"
      >
        <ChevronDown
          size={13}
          strokeWidth={2.2}
          className={`transition-transform duration-200 ${deckOpen || pinned ? 'rotate-180' : ''}`}
        />
        <span className="hidden xl:inline text-[10px] opacity-70">Alt+K</span>
      </button>
    </div>
  );

  const isDeckVisible = deckOpen || pinned;

  return (
    <div className="flex flex-col gap-3">
      {/* Screen Header — Zero KPI Banner clutter here! */}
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
              100% de la hauteur réservée à la table · raccourci Alt+K
            </span>
          </div>
        </div>

        <span className="h-9 px-3.5 rounded-[10px] bg-[var(--pri)] text-[var(--on-pri)] inline-flex items-center gap-1.5 t-small font-semibold whitespace-nowrap shrink-0">
          <Plus size={14} strokeWidth={2.4} aria-hidden="true" />
          <span className="hidden sm:inline">{dataset.primaryButtonLabel}</span>
        </span>
      </div>

      {/* Optional Slide-Down Command Deck with Pin & Presentation Lock */}
      <AnimatePresence initial={false}>
        {isDeckVisible && (
          <motion.div
            key="inline-deck"
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            transition={SPRING_SMOOTH}
            className="overflow-hidden"
          >
            <div className="rounded-[20px] bg-[var(--pod)] border border-[var(--line)] p-3 sm:p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="t-small font-semibold text-[var(--ink)]">
                  {dataset.bannerHeading}
                </span>

                <div className="flex items-center gap-2">
                  {/* Presentation Privacy Lock */}
                  <button
                    type="button"
                    onClick={togglePrivacyLock}
                    className={`h-8 px-2.5 rounded-[8px] border inline-flex items-center gap-1.5 t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      privacyLocked
                        ? 'bg-[var(--card)] border-[var(--line)] text-[var(--text-2)] hover:text-[var(--ink)]'
                        : 'bg-[var(--ok-bg)] border-[var(--ok-fg)]/45 text-[var(--ok-fg)]'
                    }`}
                  >
                    {privacyLocked ? <Lock size={12} strokeWidth={2.2} /> : <Unlock size={12} strokeWidth={2.2} />}
                    <span>{privacyLocked ? 'Mode présentation' : 'Montants visibles'}</span>
                  </button>

                  {/* Pin Toggle */}
                  <button
                    type="button"
                    onClick={() => setPinned((p) => !p)}
                    className={`h-8 px-2.5 rounded-[8px] border inline-flex items-center gap-1.5 t-cap font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      pinned
                        ? 'bg-[var(--atr-hl)] border-[var(--pri)]/55 text-[var(--brand-text)]'
                        : 'bg-[var(--card)] border-[var(--line)] text-[var(--text-2)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {pinned ? <PinOff size={12} strokeWidth={2.2} /> : <Pin size={12} strokeWidth={2.2} />}
                    <span>{pinned ? 'Épinglé' : 'Épingler'}</span>
                  </button>

                  {/* Master Reveal Shortcut */}
                  <button
                    type="button"
                    onClick={togglePrivacyLock}
                    className="w-8 h-8 rounded-[8px] border border-[var(--line)] bg-[var(--card)] flex items-center justify-center text-[var(--text-2)] hover:text-[var(--ink)] cursor-pointer transition-colors"
                    title={privacyLocked ? 'Révéler les 3 KPIs' : 'Masquer les 3 KPIs'}
                    aria-label="Basculer la visibilité des KPIs"
                  >
                    {privacyLocked ? <Eye size={13} strokeWidth={2} /> : <EyeOff size={13} strokeWidth={2} />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <SpotlightKpiCard
                  metric={dataset.primary}
                  tone="emerald"
                  revealed={!privacyLocked || revealed.primary}
                  maskStyle={maskStyle}
                  isActive={filter === 'primary'}
                  compact
                  onToggleReveal={() => setRevealed((r) => ({ ...r, primary: !r.primary }))}
                  onToggleFilter={() => setFilter((f) => (f === 'primary' ? 'all' : 'primary'))}
                />
                <SpotlightKpiCard
                  metric={dataset.secondary}
                  tone="terracotta"
                  revealed={!privacyLocked || revealed.secondary}
                  maskStyle={maskStyle}
                  isActive={filter === 'secondary'}
                  compact
                  onToggleReveal={() => setRevealed((r) => ({ ...r, secondary: !r.secondary }))}
                  onToggleFilter={() => setFilter((f) => (f === 'secondary' ? 'all' : 'secondary'))}
                />
                <SpotlightDarkHeroCard
                  metric={dataset.dark}
                  revealed={!privacyLocked || revealed.dark}
                  maskStyle={maskStyle}
                  compact
                  onToggleReveal={() => setRevealed((r) => ({ ...r, dark: !r.dark }))}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Table with KPI Controls Embedded Right Inside Toolbar */}
      <PreviewTable
        dataset={dataset}
        filter={filter}
        onResetFilter={() => setFilter('all')}
        toolbarExtra={inlineKpiControls}
      />
    </div>
  );
};
