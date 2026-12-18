import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUpDown, Eye, EyeOff, Filter, Search, Check } from 'lucide-react';
import type {
  ConceptDataset,
  DarkHeroMetric,
  KpiCardMetric,
  KpiFilterState,
  MaskStyle,
} from './conceptData';

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.7 };
export const SPRING_SMOOTH = { type: 'spring' as const, stiffness: 300, damping: 30, mass: 0.85 };

export const MaskedValue: React.FC<{
  value: string;
  revealed: boolean;
  maskStyle: MaskStyle;
  className?: string;
  dotsClassName?: string;
}> = ({ value, revealed, maskStyle, className = '', dotsClassName = '' }) => {
  return (
    <span className={`relative inline-flex items-center align-middle ${className}`}>
      <motion.span
        initial={false}
        animate={{
          opacity: revealed ? 1 : maskStyle === 'blur' ? 0.88 : 0,
          filter: revealed ? 'blur(0px)' : maskStyle === 'blur' ? 'blur(9px)' : 'blur(4px)',
          scale: revealed ? 1 : 0.96,
        }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="tabular-nums will-change-[transform,opacity,filter] select-none"
        aria-hidden={!revealed}
      >
        {value}
      </motion.span>
      <AnimatePresence>
        {!revealed && maskStyle === 'dots' && (
          <motion.span
            key="dots-mask"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            className={`absolute inset-0 flex items-center gap-[5px] pointer-events-none ${dotsClassName}`}
            aria-label="Valeur masquée"
          >
            <span className="h-[6px] w-[6px] rounded-full bg-current opacity-65" />
            <span className="h-[6px] w-[6px] rounded-full bg-current opacity-50" />
            <span className="h-[6px] w-[6px] rounded-full bg-current opacity-65" />
            <span className="h-[6px] w-[6px] rounded-full bg-current opacity-40" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

export const MiniSparkline: React.FC<{
  data: number[];
  stroke: string;
  width?: number;
  height?: number;
  className?: string;
}> = ({ data, stroke, width = 76, height = 24, className = '' }) => {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const span = Math.max(1, max - min);
  const pts = data.map((v, i) => {
    const x = (i / Math.max(1, data.length - 1)) * (width - 4) + 2;
    const y = height - 3 - ((v - min) / span) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const lastPt = pts[pts.length - 1].split(',');
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible shrink-0 ${className}`}
      aria-hidden="true"
    >
      <motion.polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(' ')}
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      />
      <circle cx={lastPt[0]} cy={lastPt[1]} r="2.4" fill={stroke} />
    </svg>
  );
};

export const SpotlightKpiCard: React.FC<{
  metric: KpiCardMetric;
  tone: 'emerald' | 'terracotta';
  revealed: boolean;
  maskStyle: MaskStyle;
  isActive: boolean;
  onToggleFilter: () => void;
  onToggleReveal: () => void;
  compact?: boolean;
}> = ({
  metric,
  tone,
  revealed,
  maskStyle,
  isActive,
  onToggleFilter,
  onToggleReveal,
  compact = false,
}) => {
  const isEmerald = tone === 'emerald';
  const [pointer, setPointer] = useState({ x: 80, y: 20, inside: false });

  const accentHex = isEmerald ? 'var(--ok-fg)' : 'var(--pri)';
  const chipBg = isEmerald
    ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
    : 'bg-[var(--atr-hl)] text-[var(--brand-text)]';
  const activeBorder = isEmerald
    ? 'border-[var(--ok-fg)]/70 shadow-[0_0_0_1px_var(--ok-fg)]'
    : 'border-[var(--pri)]/80 shadow-[0_0_0_1px_var(--pri)]';

  return (
    <motion.div
      layout
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985 }}
      transition={SPRING_SNAPPY}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPointer({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
          inside: true,
        });
      }}
      onMouseLeave={() => setPointer((p) => ({ ...p, inside: false }))}
      className={`group relative overflow-hidden rounded-[16px] border bg-[var(--card)] transition-colors duration-200 flex flex-col justify-between text-left ${
        compact ? 'p-3.5 min-h-[116px]' : 'p-4 sm:p-5 min-h-[144px]'
      } ${isActive ? activeBorder : 'border-[var(--line)] hover:border-[var(--muted)]/35'}`}
    >
      {/* Dynamic cursor-tracked radial glow */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pointer.inside || isActive ? 1 : 0,
          background: isEmerald
            ? `radial-gradient(220px circle at ${pointer.x}% ${pointer.y}%, color-mix(in srgb, var(--ok-fg) 15%, transparent), transparent 72%)`
            : `radial-gradient(220px circle at ${pointer.x}% ${pointer.y}%, color-mix(in srgb, var(--pri) 16%, transparent), transparent 72%)`,
        }}
      />

      {/* Top row: Label + Eye reveal toggle */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={onToggleFilter}
          className="text-left min-w-0 flex-1 cursor-pointer focus:outline-none"
        >
          <span className="t-small text-[var(--text-2)] block truncate">{metric.label}</span>
          <span className="mt-1.5 inline-flex items-center gap-1.5 t-cap font-medium">
            <span className={`px-2 py-0.5 rounded-full whitespace-nowrap ${chipBg}`}>
              <MaskedValue
                value={metric.badgeText}
                revealed={revealed}
                maskStyle={maskStyle}
                dotsClassName="justify-center"
              />
            </span>
            {isActive && (
              <span className="inline-flex items-center gap-1 text-[var(--ink)] t-cap font-semibold whitespace-nowrap">
                <Check size={11} strokeWidth={2.6} />
                Filtré
              </span>
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleReveal();
          }}
          className="w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--text-3)] hover:text-[var(--ink)] hover:bg-[var(--hover)] transition-colors cursor-pointer shrink-0"
          aria-label={revealed ? `Masquer ${metric.label}` : `Afficher ${metric.label}`}
          title={revealed ? 'Masquer la valeur' : 'Révéler la valeur'}
        >
          {revealed ? <EyeOff size={14} strokeWidth={2} /> : <Eye size={14} strokeWidth={2} />}
        </button>
      </div>

      {/* Bottom row: Big number + sparkline + filter affordance */}
      <button
        type="button"
        onClick={onToggleFilter}
        className="relative z-10 mt-4 flex items-end justify-between gap-3 w-full cursor-pointer text-left focus:outline-none"
      >
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className={`${compact ? 'text-[28px] leading-none' : 't-kpi-m'} font-bold text-[var(--ink)] tabular-nums`}>
            <MaskedValue value={metric.displayValue} revealed={revealed} maskStyle={maskStyle} />
          </div>
          <span className="t-cap text-[var(--text-3)] truncate">
            {isActive ? 'Cliquer pour retirer le filtre' : 'Cliquer pour filtrer la liste'}
          </span>
        </div>

        <div
          className={`transition-opacity duration-200 ${
            revealed ? 'opacity-90 group-hover:opacity-100' : 'opacity-20 blur-[2px]'
          }`}
        >
          <MiniSparkline
            data={metric.sparkline}
            stroke={accentHex}
            width={compact ? 60 : 74}
            height={compact ? 20 : 24}
          />
        </div>
      </button>
    </motion.div>
  );
};

export const SpotlightDarkHeroCard: React.FC<{
  metric: DarkHeroMetric;
  revealed: boolean;
  maskStyle: MaskStyle;
  onToggleReveal: () => void;
  compact?: boolean;
}> = ({ metric, revealed, maskStyle, onToggleReveal, compact = false }) => {
  const [pointer, setPointer] = useState({ x: 80, y: 20, inside: false });

  return (
    <motion.div
      layout
      whileHover={{ y: -2 }}
      transition={SPRING_SNAPPY}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPointer({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
          inside: true,
        });
      }}
      onMouseLeave={() => setPointer((p) => ({ ...p, inside: false }))}
      className={`group relative overflow-hidden rounded-[16px] border border-[var(--hero-line)] bg-[var(--hero)] text-[var(--hero-t)] flex flex-col justify-between text-left ${
        compact ? 'p-3.5 min-h-[116px]' : 'p-4 sm:p-5 min-h-[144px]'
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pointer.inside ? 1 : 0.35,
          background: `radial-gradient(240px circle at ${pointer.x}% ${pointer.y}%, color-mix(in srgb, var(--logo) 22%, transparent), transparent 72%)`,
        }}
      />

      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="t-small text-[var(--hero-m)] block truncate">{metric.label}</span>
          <span className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded-full t-cap bg-[var(--hero-line)] text-[var(--logo)] whitespace-nowrap">
            <MaskedValue
              value={metric.badgeText}
              revealed={revealed}
              maskStyle={maskStyle}
              dotsClassName="justify-center"
            />
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleReveal}
          className="w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--hero-m)] hover:text-[var(--hero-t)] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          aria-label={revealed ? `Masquer ${metric.label}` : `Afficher ${metric.label}`}
          title={revealed ? 'Masquer le montant' : 'Révéler le montant'}
        >
          {revealed ? <EyeOff size={14} strokeWidth={2} /> : <Eye size={14} strokeWidth={2} />}
        </button>
      </div>

      <div className="relative z-10 mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className={`${compact ? 'text-[24px] leading-none' : 't-kpi-m'} font-bold text-[var(--logo)] tabular-nums truncate`}>
            <MaskedValue value={metric.displayValue} revealed={revealed} maskStyle={maskStyle} />
          </div>
          <p className="t-cap text-[var(--hero-m)] truncate mt-1">{metric.caption}</p>
        </div>

        <div
          className={`transition-opacity duration-200 hidden sm:block ${
            revealed ? 'opacity-90 group-hover:opacity-100' : 'opacity-20 blur-[2px]'
          }`}
        >
          <MiniSparkline
            data={metric.sparkline}
            stroke="var(--logo)"
            width={compact ? 56 : 70}
            height={compact ? 20 : 24}
          />
        </div>
      </div>
    </motion.div>
  );
};

export const PreviewTable: React.FC<{
  dataset: ConceptDataset;
  filter: KpiFilterState;
  onResetFilter: () => void;
  toolbarExtra?: React.ReactNode;
}> = ({ dataset, filter, onResetFilter, toolbarExtra }) => {
  const rows =
    filter === 'all'
      ? dataset.rows
      : dataset.rows.filter((r) => r.statusKind === filter);

  return (
    <div className="rounded-[20px] bg-[var(--pod)] border border-[var(--line)] p-3 sm:p-4 flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <h4 className="t-card font-semibold text-[var(--ink)] whitespace-nowrap">
            {dataset.collectionTitle}
          </h4>
          <span className="t-cap text-[var(--text-3)] tabular-nums whitespace-nowrap">
            {rows.length} / {dataset.rows.length}
          </span>
          {filter !== 'all' && (
            <button
              type="button"
              onClick={onResetFilter}
              className="t-cap font-medium text-[var(--brand-text)] hover:underline cursor-pointer whitespace-nowrap"
            >
              Réinitialiser le filtre
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toolbarExtra}
          <div className="w-8 h-8 rounded-[10px] bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--text-3)]">
            <Search size={14} strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="w-8 h-8 rounded-[10px] bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--text-3)]">
            <Filter size={14} strokeWidth={2} aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Column Headers */}
      <div className="hidden md:grid grid-cols-[minmax(190px,1.5fr)_1fr_1fr_1fr_0.9fr] gap-3 px-3 py-2 rounded-[10px] bg-[var(--card)]/55 text-[var(--text-3)] t-cap font-medium">
        {dataset.columns.map((col) => (
          <div key={col} className="flex items-center gap-1 min-w-0 truncate">
            <span className="truncate">{col}</span>
            <ArrowUpDown size={11} strokeWidth={1.8} className="shrink-0 opacity-60" aria-hidden="true" />
          </div>
        ))}
      </div>

      {/* Animated Rows */}
      <div className="flex flex-col gap-1.5 min-h-[156px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {rows.map((row) => (
            <motion.div
              key={row.id}
              layout
              initial={{ opacity: 0, y: 8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={SPRING_SNAPPY}
              className="grid grid-cols-1 md:grid-cols-[minmax(190px,1.5fr)_1fr_1fr_1fr_0.9fr] gap-2 md:gap-3 items-center px-3 py-2.5 rounded-[12px] bg-[var(--card)] border border-[var(--line)] hover:border-[var(--muted)]/35 hover:bg-[var(--hover)] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-8 h-8 rounded-full text-white flex items-center justify-center t-cap font-bold shrink-0"
                  style={{ backgroundColor: row.avatarColor }}
                >
                  {row.initials}
                </span>
                <div className="min-w-0">
                  <div className="t-small font-semibold text-[var(--ink)] truncate">
                    {row.name}
                  </div>
                  <div className="t-cap text-[var(--text-3)] truncate tabular-nums">
                    {row.sub}
                  </div>
                </div>
              </div>

              <div className="t-cap text-[var(--text-2)] truncate">{row.formula}</div>

              <div
                className={`t-cap font-medium truncate ${
                  row.statusKind === 'primary' ? 'text-[var(--ok-fg)]' : 'text-[var(--brand-text)]'
                }`}
              >
                {row.statusLabel}
              </div>

              <div className="min-w-0">
                <div className="t-small font-medium text-[var(--ink)] tabular-nums truncate">
                  {row.metricPrimary}
                </div>
                <div className="t-cap text-[var(--text-3)] truncate">{row.metricSecondary}</div>
              </div>

              <div className="t-cap text-[var(--text-2)] truncate">{row.pole}</div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
