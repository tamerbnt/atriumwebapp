import React, { useMemo } from 'react';
import type { BusinessCategory } from '../../types/index';
import type { EmblemGenerator } from '../guideTypes';
import {
  resolveEmblemSpec,
  V7_CORE_CREAM,
  V7_DARK_GROUND,
  V7_SPECTRUM_HUES,
  V7_WARM_IVORY,
  type EmblemVisualSpec,
} from './v7NativeEmblems';

export interface V7NativeEmblemProps {
  emblemKey: string;
  category?: BusinessCategory;
  generatorOverride?: EmblemGenerator;
  /** Compact mode slightly thickens primary strokes for 40px–96px icons */
  compact?: boolean;
  className?: string;
}

const CX = 190;
const CY = 190;

function hueAt(idx: number): string {
  return V7_SPECTRUM_HUES[((idx % 5) + 5) % 5];
}

function f(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Generates pure, static SVG elements matching Atrium Illustration v7 (Native Emblems).
 * Zero CSS animations, zero SMIL animate tags, zero fills wider than central hub dots, strokeWidth 0.9..2.2.
 */
function buildGeneratorBackdrop(
  spec: EmblemVisualSpec,
  compact: boolean
): React.ReactNode {
  const swBase = compact ? 1.35 : 1.0;
  const nodes: React.ReactNode[] = [];

  if (spec.generator === 'emit') {
    const rayCount = 40;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      const rIn = i % 2 === 0 ? 52 : 66;
      const rOut = 158 + (i % 3) * 14;
      const x1 = f(CX + Math.cos(a) * rIn);
      const y1 = f(CY + Math.sin(a) * rIn);
      const x2 = f(CX + Math.cos(a) * rOut);
      const y2 = f(CY + Math.sin(a) * rOut);
      const hue = hueAt(spec.primaryHueIndex + i);
      nodes.push(
        <line
          key={`ray-${i}`}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={hue}
          strokeWidth={i % 4 === 0 ? f(swBase * 1.35) : swBase}
          strokeOpacity={0.28 + (i % 5) * 0.12}
          strokeLinecap="round"
        />
      );
    }
    // Outer harmonic hairline rings
    [98, 128, 156].forEach((rad, idx) => {
      nodes.push(
        <circle
          key={`emit-ring-${idx}`}
          cx={CX}
          cy={CY}
          r={rad}
          fill="none"
          stroke={hueAt(spec.primaryHueIndex + idx)}
          strokeWidth={0.95}
          strokeOpacity={0.32}
        />
      );
    });
    return nodes;
  }

  if (spec.generator === 'tunnel') {
    const steps = 18;
    const vx = CX + 22;
    const vy = CY - 20;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const scale = 0.24 + t * 0.78;
      const px = f(vx + (CX - vx) * t);
      const py = f(vy + (CY - vy) * t);
      const r = f(158 * scale);
      const hue = hueAt(spec.primaryHueIndex + i);
      nodes.push(
        <circle
          key={`tun-rim-${i}`}
          cx={px}
          cy={py}
          r={r}
          fill="none"
          stroke={hue}
          strokeWidth={0.95 + t * 0.45}
          strokeOpacity={0.18 + t * 0.56}
        />
      );
    }
    // Convergence edges toward vanishing point
    for (let j = 0; j < 24; j++) {
      const a = (j / 24) * Math.PI * 2;
      nodes.push(
        <line
          key={`tun-edge-${j}`}
          x1={f(vx + Math.cos(a) * 18)}
          y1={f(vy + Math.sin(a) * 18)}
          x2={f(CX + Math.cos(a) * 168)}
          y2={f(CY + Math.sin(a) * 168)}
          stroke={hueAt(spec.primaryHueIndex + j)}
          strokeWidth={0.9}
          strokeOpacity={0.24}
          strokeLinecap="round"
        />
      );
    }
    return nodes;
  }

  if (spec.generator === 'orbit') {
    // 14 concentric orbital tracks + 8 satellite mini-emblems
    for (let i = 0; i < 14; i++) {
      const r = 64 + i * 7.8;
      nodes.push(
        <circle
          key={`orb-track-${i}`}
          cx={CX}
          cy={CY}
          r={f(r)}
          fill="none"
          stroke={hueAt(spec.primaryHueIndex + i)}
          strokeWidth={0.9}
          strokeOpacity={0.22 + (i % 3) * 0.14}
        />
      );
    }
    const satCount = 8;
    for (let s = 0; s < satCount; s++) {
      const a = (s / satCount) * Math.PI * 2 - Math.PI / 4;
      const dist = s % 2 === 0 ? 118 : 144;
      const sx = f(CX + Math.cos(a) * dist);
      const sy = f(CY + Math.sin(a) * dist);
      const hue = hueAt(spec.primaryHueIndex + s);
      nodes.push(
        <g key={`sat-${s}`}>
          <circle
            cx={sx}
            cy={sy}
            r={9}
            fill="none"
            stroke={hue}
            strokeWidth={1.3}
            strokeOpacity={0.85}
          />
          <circle
            cx={sx}
            cy={sy}
            r={3.2}
            fill={V7_CORE_CREAM}
            fillOpacity={0.9}
          />
          <line
            x1={f(CX + Math.cos(a) * 62)}
            y1={f(CY + Math.sin(a) * 62)}
            x2={f(sx - Math.cos(a) * 11)}
            y2={f(sy - Math.sin(a) * 11)}
            stroke={hue}
            strokeWidth={0.9}
            strokeOpacity={0.35}
          />
        </g>
      );
    }
    return nodes;
  }

  // 'ripple': drifting outward concentric waves
  const waveCount = 26;
  for (let i = 0; i < waveCount; i++) {
    const t = i / (waveCount - 1);
    const driftX = f(Math.sin(t * Math.PI * 2) * 14);
    const driftY = f(Math.cos(t * Math.PI * 1.5) * 10);
    const rx = f(54 + t * 118);
    const ry = f(48 + t * 112);
    nodes.push(
      <ellipse
        key={`rip-${i}`}
        cx={f(CX + driftX)}
        cy={f(CY + driftY)}
        rx={rx}
        ry={ry}
        fill="none"
        stroke={hueAt(spec.primaryHueIndex + i)}
        strokeWidth={0.95}
        strokeOpacity={0.72 - t * 0.54}
      />
    );
  }
  return nodes;
}

function buildForegroundFamily(
  spec: EmblemVisualSpec,
  compact: boolean
): React.ReactNode {
  const swMain = compact ? 2.1 : 1.7;
  const swFine = compact ? 1.4 : 1.1;
  const items: React.ReactNode[] = [];

  if (spec.family === 'radial') {
    const spokeTotal = spec.motif === 'wheel_spokes' ? 16 : spec.motif === 'dial_clock' ? 12 : 8;
    const outerR = spec.motif === 'compass_hub' ? 78 : 72;

    for (let i = 0; i < 6; i++) {
      const r = 18 + i * 9.5;
      items.push(
        <circle
          key={`rad-ring-${i}`}
          cx={CX}
          cy={CY}
          r={f(r)}
          fill="none"
          stroke={i === 5 ? V7_WARM_IVORY : hueAt(spec.primaryHueIndex + i)}
          strokeWidth={i === 5 ? swMain : swFine}
          strokeOpacity={0.92}
        />
      );
    }
    for (let k = 0; k < spokeTotal; k++) {
      const a = (k / spokeTotal) * Math.PI * 2 - Math.PI / 2;
      const inner = spec.motif === 'dial_clock' && k % 3 !== 0 ? 52 : 20;
      const out = spec.motif === 'compass_hub' && k % 2 === 0 ? outerR + 12 : outerR;
      items.push(
        <line
          key={`spoke-${k}`}
          x1={f(CX + Math.cos(a) * inner)}
          y1={f(CY + Math.sin(a) * inner)}
          x2={f(CX + Math.cos(a) * out)}
          y2={f(CY + Math.sin(a) * out)}
          stroke={k % 2 === 0 ? V7_WARM_IVORY : hueAt(spec.primaryHueIndex + k)}
          strokeWidth={k % 2 === 0 ? swMain : swFine}
          strokeLinecap="round"
        />
      );
    }
    if (spec.motif === 'gyro_rings') {
      items.push(
        <ellipse
          key="gyro-1"
          cx={CX}
          cy={CY}
          rx={84}
          ry={34}
          transform={`rotate(28 ${CX} ${CY})`}
          fill="none"
          stroke={V7_CORE_CREAM}
          strokeWidth={swMain}
        />,
        <ellipse
          key="gyro-2"
          cx={CX}
          cy={CY}
          rx={84}
          ry={34}
          transform={`rotate(-28 ${CX} ${CY})`}
          fill="none"
          stroke={hueAt(spec.primaryHueIndex + 2)}
          strokeWidth={swMain}
        />
      );
    }
    items.push(<circle key="rad-hub" cx={CX} cy={CY} r={3.5} fill={V7_CORE_CREAM} />);
    return items;
  }

  if (spec.family === 'petals') {
    if (spec.motif === 'wheat_ear') {
      // Exact wheat ear botanical motif: central stem + 10 paired leaf petals
      items.push(
        <line
          key="stem"
          x1={CX}
          y1={CY + 78}
          x2={CX}
          y2={CY - 78}
          stroke={V7_WARM_IVORY}
          strokeWidth={swMain}
          strokeLinecap="round"
        />
      );
      for (let i = 0; i < 5; i++) {
        const yBase = CY + 42 - i * 24;
        const hue = hueAt(spec.primaryHueIndex + i);
        // Left & right symmetric wheat petals
        items.push(
          <path
            key={`wh-l-${i}`}
            d={`M ${CX} ${yBase} C ${CX - 34} ${yBase - 4}, ${CX - 42} ${yBase - 24}, ${CX - 14} ${yBase - 34} C ${CX - 2} ${yBase - 22}, ${CX} ${yBase - 10}, ${CX} ${yBase}`}
            fill="none"
            stroke={hue}
            strokeWidth={swMain}
            strokeLinejoin="round"
          />,
          <path
            key={`wh-r-${i}`}
            d={`M ${CX} ${yBase} C ${CX + 34} ${yBase - 4}, ${CX + 42} ${yBase - 24}, ${CX + 14} ${yBase - 34} C ${CX + 2} ${yBase - 22}, ${CX} ${yBase - 10}, ${CX} ${yBase}`}
            fill="none"
            stroke={hue}
            strokeWidth={swMain}
            strokeLinejoin="round"
          />
        );
      }
      items.push(<circle key="wh-tip" cx={CX} cy={CY - 82} r={3.2} fill={V7_CORE_CREAM} />);
      return items;
    }

    const petalCount = spec.motif === 'lotus_bloom' ? 8 : spec.motif === 'vital_flower' ? 6 : 10;
    const radius = spec.motif === 'crown_leaf' ? 76 : 70;
    for (let p = 0; p < petalCount; p++) {
      const aDeg = (p / petalCount) * 360;
      const hue = hueAt(spec.primaryHueIndex + p);
      items.push(
        <path
          key={`pet-${p}`}
          d={`M ${CX} ${CY} Q ${CX + 22} ${CY - radius * 0.55} ${CX} ${CY - radius} Q ${CX - 22} ${CY - radius * 0.55} ${CX} ${CY}`}
          transform={`rotate(${aDeg} ${CX} ${CY})`}
          fill="none"
          stroke={p % 2 === 0 ? V7_WARM_IVORY : hue}
          strokeWidth={swMain}
          strokeLinejoin="round"
        />,
        <path
          key={`pet-in-${p}`}
          d={`M ${CX} ${CY} Q ${CX + 10} ${CY - radius * 0.42} ${CX} ${CY - radius * 0.72} Q ${CX - 10} ${CY - radius * 0.42} ${CX} ${CY}`}
          transform={`rotate(${aDeg} ${CX} ${CY})`}
          fill="none"
          stroke={hue}
          strokeWidth={swFine}
          strokeOpacity={0.85}
        />
      );
    }
    items.push(<circle key="pet-hub" cx={CX} cy={CY} r={3.5} fill={V7_CORE_CREAM} />);
    return items;
  }

  if (spec.family === 'nested_contours') {
    const layers = 12;
    for (let i = 0; i < layers; i++) {
      const s = 0.24 + (i / (layers - 1)) * 0.76;
      const hue = i === layers - 1 ? V7_WARM_IVORY : hueAt(spec.primaryHueIndex + i);
      const sw = i === layers - 1 ? swMain : swFine;

      if (spec.motif === 'diamond_portal') {
        const w = f(76 * s);
        const h = f(76 * s);
        items.push(
          <polygon
            key={`nc-d-${i}`}
            points={`${CX},${CY - h} ${CX + w},${CY} ${CX},${CY + h} ${CX - w},${CY}`}
            fill="none"
            stroke={hue}
            strokeWidth={sw}
            strokeOpacity={0.35 + s * 0.65}
          />
        );
      } else if (spec.motif === 'arch_frame') {
        const w = f(62 * s);
        const h = f(72 * s);
        items.push(
          <path
            key={`nc-a-${i}`}
            d={`M ${CX - w} ${CY + h} V ${CY - h * 0.15} A ${w} ${w} 0 0 1 ${CX + w} ${CY - h * 0.15} V ${CY + h} Z`}
            fill="none"
            stroke={hue}
            strokeWidth={sw}
            strokeOpacity={0.35 + s * 0.65}
          />
        );
      } else if (spec.motif === 'ribbon_loop') {
        const rx = f(76 * s);
        const ry = f(36 * s);
        items.push(
          <ellipse
            key={`nc-r1-${i}`}
            cx={CX}
            cy={CY}
            rx={rx}
            ry={ry}
            transform={`rotate(45 ${CX} ${CY})`}
            fill="none"
            stroke={hue}
            strokeWidth={sw}
            strokeOpacity={0.35 + s * 0.65}
          />,
          <ellipse
            key={`nc-r2-${i}`}
            cx={CX}
            cy={CY}
            rx={rx}
            ry={ry}
            transform={`rotate(-45 ${CX} ${CY})`}
            fill="none"
            stroke={hueAt(spec.primaryHueIndex + i + 2)}
            strokeWidth={sw}
            strokeOpacity={0.32 + s * 0.58}
          />
        );
      } else {
        // 'balance_shield': rounded octagon/crest contours
        const rx = f(64 * s);
        const ry = f(72 * s);
        items.push(
          <rect
            key={`nc-s-${i}`}
            x={f(CX - rx)}
            y={f(CY - ry)}
            width={f(rx * 2)}
            height={f(ry * 2)}
            rx={f(18 * s)}
            fill="none"
            stroke={hue}
            strokeWidth={sw}
            strokeOpacity={0.35 + s * 0.65}
          />
        );
      }
    }
    items.push(<circle key="nc-hub" cx={CX} cy={CY} r={3.4} fill={V7_CORE_CREAM} />);
    return items;
  }

  // 'stacks': stacked ellipses / isometric shelves / strata beams
  const stackCount = spec.motif === 'beam_strata' ? 8 : 9;
  for (let i = 0; i < stackCount; i++) {
    const t = i / (stackCount - 1);
    const y = f(CY - 58 + t * 116);
    const hue = i === 0 || i === stackCount - 1 ? V7_WARM_IVORY : hueAt(spec.primaryHueIndex + i);
    const rx =
      spec.motif === 'crate_tiers'
        ? 68
        : spec.motif === 'beam_strata'
        ? 78 - Math.abs(t - 0.5) * 28
        : 44 + Math.sin(t * Math.PI) * 32;

    if (spec.motif === 'beam_strata' || spec.motif === 'press_layers') {
      items.push(
        <rect
          key={`st-r-${i}`}
          x={f(CX - rx)}
          y={f(y - 5)}
          width={f(rx * 2)}
          height={10}
          rx={4}
          fill="none"
          stroke={hue}
          strokeWidth={swMain}
          strokeOpacity={0.9}
        />
      );
    } else {
      items.push(
        <ellipse
          key={`st-e-${i}`}
          cx={CX}
          cy={y}
          rx={f(rx)}
          ry={16}
          fill="none"
          stroke={hue}
          strokeWidth={swMain}
          strokeOpacity={0.92}
        />
      );
    }
  }
  items.push(
    <line
      key="st-axis"
      x1={CX}
      y1={CY - 74}
      x2={CX}
      y2={CY + 74}
      stroke={V7_CORE_CREAM}
      strokeWidth={1.1}
      strokeOpacity={0.55}
    />,
    <circle key="st-hub" cx={CX} cy={CY} r={3.2} fill={V7_CORE_CREAM} />
  );
  return items;
}

export const V7NativeEmblem: React.FC<V7NativeEmblemProps> = React.memo(
  ({ emblemKey, category, generatorOverride, compact = false, className = '' }) => {
    const spec = useMemo(() => {
      const resolved = resolveEmblemSpec(emblemKey, category);
      return generatorOverride ? { ...resolved, generator: generatorOverride } : resolved;
    }, [emblemKey, category, generatorOverride]);

    const { backdrop, foreground } = useMemo(
      () => ({
        backdrop: buildGeneratorBackdrop(spec, compact),
        foreground: buildForegroundFamily(spec, compact),
      }),
      [spec, compact]
    );

    return (
      <svg
        viewBox="0 0 380 380"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        data-v7-emblem={spec.key}
        data-v7-family={spec.family}
        data-v7-generator={spec.generator}
        className={`w-full h-full block select-none ${className}`}
        style={{ backgroundColor: V7_DARK_GROUND }}
      >
        <rect x="0" y="0" width="380" height="380" fill={V7_DARK_GROUND} />
        <g>{backdrop}</g>
        <g>{foreground}</g>
      </svg>
    );
  }
);
V7NativeEmblem.displayName = 'V7NativeEmblem';
