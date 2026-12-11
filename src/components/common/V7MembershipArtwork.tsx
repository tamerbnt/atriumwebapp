import React, { useId, useMemo } from 'react';
import type { AppMotionTier, BusinessCategory } from '../../types/index';
import {
  resolveEmblemSpec,
  V7_CORE_CREAM,
  V7_DARK_GROUND,
  V7_SPECTRUM_HUES,
  V7_WARM_IVORY,
} from '../../guide/emblems/v7NativeEmblems';
import {
  buildGeneratorBackdrop,
  buildHeroMotif,
  StarSpark,
} from '../../guide/emblems/V7NativeEmblem';
import type { MembershipTierKey, PaidTierKey } from '../../utils/membershipUpgradeContext';

const HERO_VB_W = 520;
const HERO_VB_H = 300;
const HERO_CX = 260;
const HERO_CY = 152;

/**
 * Combines a category's tailored 5-hue ramp with V7 spectrum counter-accents
 * so outer halos, instrument ticks, and satellites maintain multi-hue depth
 * without collapsing into monochrome.
 */
function buildRichSpectrumRamp(
  accentHex: string,
  haloPalette: [string, string, string, string, string]
): [string, string, string, string, string, string] {
  return [
    accentHex,
    haloPalette[1],
    V7_CORE_CREAM,
    V7_SPECTRUM_HUES[3], // Cerulean Blue counter-accent
    V7_SPECTRUM_HUES[2], // Meadow Green counter-accent
    haloPalette[4],
  ];
}

export interface V7ModalHaloArtworkProps {
  category: BusinessCategory;
  haloPalette: [string, string, string, string, string];
  accentHex: string;
  motionTier?: AppMotionTier;
  isRtl?: boolean;
  isAlertState?: boolean;
  isCelebration?: boolean;
  className?: string;
}

/**
 * Static, museum-grade V7 Variation 3 Obsidian Artwork for Modals:
 * - Zero motion / zero CSS keyframes / zero SVG animation elements
 * - Deep #100D0B obsidian ground with luminous dual-stop phosphor radial aura
 * - Authentic category generator backdrop (emit / tunnel / orbit / ripple)
 * - Precision degree-tick horizon, cardinal crosshairs & corner dot constellations
 * - High-clarity category-native V7 line-art hero with gentle edge vignette
 */
export const V7ModalHaloArtwork: React.FC<V7ModalHaloArtworkProps> = React.memo(
  ({
    category,
    haloPalette,
    accentHex,
    isRtl = false,
    isAlertState = false,
    isCelebration = false,
    className = '',
  }) => {
    const uid = useId().replace(/:/g, '');
    const coreGlowId = `v7-m-core-${uid}`;
    const secondaryGlowId = `v7-m-sec-${uid}`;
    const edgeFadeId = `v7-m-fade-${uid}`;

    const spec = useMemo(() => {
      const base = resolveEmblemSpec(`cat_${category}`, category);
      return {
        ...base,
        accentHex,
        palette: haloPalette,
      };
    }, [category, accentHex, haloPalette]);

    const generatorNodes = useMemo(
      () => buildGeneratorBackdrop(spec, false),
      [spec]
    );
    const heroNodes = useMemo(() => buildHeroMotif(spec, false), [spec]);
    const richSpectrum = useMemo(
      () => buildRichSpectrumRamp(accentHex, haloPalette),
      [accentHex, haloPalette]
    );

    const cornerDots = useMemo(() => {
      const dots: Array<{ x: number; y: number; o: number; r: number }> = [];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 5; col++) {
          const distFade = 1 - (row + col) / 8;
          if (distFade <= 0.14) continue;
          const o = Number((0.24 * distFade).toFixed(2));
          const r = row === 0 && col === 0 ? 1.4 : 1.05;
          dots.push({ x: 24 + col * 14, y: 20 + row * 14, o, r });
          dots.push({ x: HERO_VB_W - 24 - col * 14, y: 20 + row * 14, o, r });
        }
      }
      return dots;
    }, []);

    const haloRadii = [68, 92, 118, 146, 178, 214, 254];
    const spokeCount = 24;

    return (
      <div
        className={`relative w-full overflow-hidden select-none ${className}`}
        style={{ backgroundColor: V7_DARK_GROUND }}
        aria-hidden="true"
      >
        <svg
          viewBox={`0 0 ${HERO_VB_W} ${HERO_VB_H}`}
          preserveAspectRatio="xMidYMid slice"
          shapeRendering="geometricPrecision"
          className="w-full h-full block"
          style={{ backgroundColor: V7_DARK_GROUND }}
        >
          <defs>
            <radialGradient id={coreGlowId} cx="50%" cy="50%" r="54%">
              <stop
                offset="0%"
                stopColor={accentHex}
                stopOpacity={isAlertState ? '0.36' : '0.3'}
              />
              <stop offset="36%" stopColor={haloPalette[1]} stopOpacity="0.16" />
              <stop offset="72%" stopColor={richSpectrum[3]} stopOpacity="0.07" />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={secondaryGlowId} cx="50%" cy="50%" r="32%">
              <stop offset="0%" stopColor={V7_CORE_CREAM} stopOpacity="0.16" />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={edgeFadeId} cx="50%" cy="46%" r="58%">
              <stop offset="50%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
              <stop offset="80%" stopColor={V7_DARK_GROUND} stopOpacity="0.64" />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="1" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width={HERO_VB_W} height={HERO_VB_H} fill={V7_DARK_GROUND} />
          <rect x="0" y="0" width={HERO_VB_W} height={HERO_VB_H} fill={`url(#${coreGlowId})`} />
          <rect x="0" y="0" width={HERO_VB_W} height={HERO_VB_H} fill={`url(#${secondaryGlowId})`} />

          {/* Corner 1px dot matrix constellation */}
          <g>
            {cornerDots.map((d, i) => (
              <circle
                key={i}
                cx={d.x}
                cy={d.y}
                r={d.r}
                fill={V7_WARM_IVORY}
                fillOpacity={d.o}
              />
            ))}
          </g>

          {/* Category-native V7 generator backdrop (emit / tunnel / orbit / ripple) */}
          <g
            opacity={0.58}
            transform={`translate(${HERO_CX - 210 * 0.94} ${HERO_CY - 210 * 0.94}) scale(0.94)`}
          >
            {generatorNodes}
          </g>

          {/* Static precision cardinal crosshairs */}
          <g opacity={0.32}>
            <line
              x1={28}
              y1={HERO_CY}
              x2={HERO_VB_W - 28}
              y2={HERO_CY}
              stroke={V7_WARM_IVORY}
              strokeWidth={0.75}
              strokeDasharray="2 6"
            />
            <line
              x1={HERO_CX}
              y1={14}
              x2={HERO_CX}
              y2={HERO_VB_H - 14}
              stroke={accentHex}
              strokeWidth={0.75}
              strokeDasharray="2 6"
            />
          </g>

          {/* Static multi-ring spectrum halo & radial spokes */}
          <g>
            {haloRadii.map((r, idx) => (
              <circle
                key={`hr-${idx}`}
                cx={HERO_CX}
                cy={HERO_CY}
                r={r}
                fill="none"
                stroke={richSpectrum[idx % richSpectrum.length]}
                strokeWidth={idx === 1 ? 1.55 : 1.1}
                strokeOpacity={Math.max(0.11, 0.42 - idx * 0.04)}
                strokeDasharray={
                  idx === 2 ? '3 7' : idx === 5 ? '1 9' : undefined
                }
              />
            ))}
            {Array.from({ length: spokeCount }).map((_, idx) => {
              const a = (idx / spokeCount) * Math.PI * 2;
              const r1 = idx % 2 === 0 ? 74 : 90;
              const r2 = 200 + (idx % 3) * 26;
              return (
                <line
                  key={`hs-${idx}`}
                  x1={Number((HERO_CX + Math.cos(a) * r1).toFixed(2))}
                  y1={Number((HERO_CY + Math.sin(a) * r1).toFixed(2))}
                  x2={Number((HERO_CX + Math.cos(a) * r2).toFixed(2))}
                  y2={Number((HERO_CY + Math.sin(a) * r2).toFixed(2))}
                  stroke={richSpectrum[idx % richSpectrum.length]}
                  strokeWidth={idx % 4 === 0 ? 1.35 : 0.9}
                  strokeOpacity={idx % 2 === 0 ? 0.3 : 0.14}
                  strokeLinecap="round"
                />
              );
            })}
          </g>

          {/* Crisp static category hero vector + soft phosphor glow halo */}
          <g
            opacity={0.18}
            transform={`translate(${HERO_CX - 210 * 0.91} ${HERO_CY - 210 * 0.91}) scale(0.91)`}
          >
            {heroNodes}
          </g>
          <g transform={`translate(${HERO_CX - 210 * 0.88} ${HERO_CY - 210 * 0.88}) scale(0.88)`}>
            {heroNodes}
          </g>

          {/* Static StarSparks */}
          <StarSpark
            cx={isRtl ? 136 : 384}
            cy={54}
            size={isCelebration ? 15 : 11.5}
          />
          <StarSpark
            cx={isRtl ? 392 : 128}
            cy={218}
            size={isCelebration ? 10 : 6.5}
          />

          {/* Edge vignette fading cleanly into #100D0B modal background */}
          <rect x="0" y="0" width={HERO_VB_W} height={HERO_VB_H} fill={`url(#${edgeFadeId})`} />
        </svg>

        {/* Bottom seamless dissolve gradient into modal body */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14"
          style={{
            background: `linear-gradient(to bottom, rgba(16,13,11,0) 0%, ${V7_DARK_GROUND} 100%)`,
          }}
        />
      </div>
    );
  }
);
V7ModalHaloArtwork.displayName = 'V7ModalHaloArtwork';

export interface V7SidebarBackdropArtworkProps {
  tier: MembershipTierKey;
  displayTier: PaidTierKey;
  category: BusinessCategory;
  accentHex: string;
  haloPalette: [string, string, string, string, string];
  isExpired?: boolean;
  isRtl?: boolean;
}

/**
 * Full-bleed V7 Variation 3 orbital halo + crisp scaled category hero artwork
 * for the expanded SidebarMembershipCard, dissolving smoothly downward into #100D0B.
 */
export const V7SidebarBackdropArtwork: React.FC<V7SidebarBackdropArtworkProps> = React.memo(
  ({
    tier,
    category,
    accentHex,
    haloPalette,
    isExpired = false,
    isRtl = false,
  }) => {
    const uid = useId().replace(/:/g, '');
    const bgGlowId = `v7-sb-g-${uid}`;
    const dissolveId = `v7-sb-d-${uid}`;
    const spec = useMemo(() => {
      const base = resolveEmblemSpec(`cat_${category}`, category);
      return { ...base, accentHex, palette: haloPalette };
    }, [category, accentHex, haloPalette]);
    const motif = useMemo(() => buildHeroMotif(spec, true), [spec]);

    const fx = 108;
    const fy = 42;
    const ringCount = tier === 'enterprise' ? 5 : tier === 'pro' ? 4 : 3;

    return (
      <svg
        viewBox="0 0 216 128"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
        className="w-full h-full block"
      >
        <defs>
          <radialGradient id={bgGlowId} cx="50%" cy="33%" r="62%">
            <stop offset="0%" stopColor={accentHex} stopOpacity={isExpired ? '0.32' : '0.26'} />
            <stop offset="48%" stopColor={haloPalette[1]} stopOpacity="0.12" />
            <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={dissolveId} x1="0%" y1="38%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
            <stop offset="56%" stopColor={V7_DARK_GROUND} stopOpacity="0.82" />
            <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="1" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="216" height="128" fill={V7_DARK_GROUND} />
        <rect x="0" y="0" width="216" height="128" fill={`url(#${bgGlowId})`} />

        {/* Subtle corner dot constellation */}
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => (
            <React.Fragment key={`dot-${r}-${c}`}>
              <circle cx={14 + c * 9} cy={12 + r * 9} r={0.85} fill={V7_WARM_IVORY} fillOpacity={0.12} />
              <circle cx={202 - c * 9} cy={12 + r * 9} r={0.85} fill={V7_WARM_IVORY} fillOpacity={0.12} />
            </React.Fragment>
          ))
        )}

        {/* Radiating spectrum halo rings */}
        {Array.from({ length: ringCount }).map((_, i) => (
          <circle
            key={`sbr-${i}`}
            cx={fx}
            cy={fy}
            r={31 + i * 13}
            fill="none"
            stroke={haloPalette[i % haloPalette.length]}
            strokeWidth={i === 0 ? 1.35 : 1}
            strokeOpacity={0.36 - i * 0.05}
            strokeDasharray={tier === 'free' || tier === 'trial' ? (i >= 1 ? '3 5' : undefined) : undefined}
          />
        ))}

        {/* Enterprise sovereign diamond frame */}
        {tier === 'enterprise' && (
          <polygon
            points={`${fx},${fy - 40} ${fx + 40},${fy} ${fx},${fy + 40} ${fx - 40},${fy}`}
            fill="none"
            stroke={V7_WARM_IVORY}
            strokeWidth={0.95}
            strokeOpacity={0.28}
          />
        )}

        {/* Crisp, well-scaled centered category hero glyph */}
        <g opacity={0.92} transform={`translate(${fx - 210 * 0.36} ${fy - 210 * 0.36}) scale(0.36)`}>
          {motif}
        </g>

        <StarSpark cx={isRtl ? 32 : 184} cy={18} size={8} />

        {/* Smooth bottom dissolve into solid #100D0B typography zone */}
        <rect x="0" y="0" width="216" height="128" fill={`url(#${dissolveId})`} />
      </svg>
    );
  }
);
V7SidebarBackdropArtwork.displayName = 'V7SidebarBackdropArtwork';

export interface V7SidebarMiniEmblemProps {
  category: BusinessCategory;
  accentHex: string;
  haloPalette: [string, string, string, string, string];
}

/**
 * Compact V7 miniature emblem helper (available for compact indicators).
 */
export const V7SidebarMiniEmblem: React.FC<V7SidebarMiniEmblemProps> = React.memo(
  ({ category, accentHex, haloPalette }) => {
    const uid = useId().replace(/:/g, '');
    const miniGlowId = `v7-mini-${uid}`;
    const spec = useMemo(() => {
      const base = resolveEmblemSpec(`cat_${category}`, category);
      return { ...base, accentHex, palette: haloPalette };
    }, [category, accentHex, haloPalette]);
    const hero = useMemo(() => buildHeroMotif(spec, true), [spec]);

    return (
      <svg
        viewBox="0 0 420 420"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
        className="w-full h-full block"
      >
        <defs>
          <radialGradient id={miniGlowId} cx="50%" cy="50%" r="54%">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.34" />
            <stop offset="65%" stopColor={haloPalette[2]} stopOpacity="0.10" />
            <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="420" height="420" fill={V7_DARK_GROUND} />
        <rect x="0" y="0" width="420" height="420" fill={`url(#${miniGlowId})`} />
        <circle
          cx="210"
          cy="210"
          r="158"
          fill="none"
          stroke={accentHex}
          strokeWidth="6"
          strokeOpacity="0.45"
        />
        <g>{hero}</g>
      </svg>
    );
  }
);
V7SidebarMiniEmblem.displayName = 'V7SidebarMiniEmblem';

export interface V7HeroSetupArtworkProps {
  category: BusinessCategory;
  completedCount: number;
  totalCount: number;
  motionTier?: AppMotionTier;
  isRtl?: boolean;
  isCelebration?: boolean;
  isPaused?: boolean;
  className?: string;
}

const SETUP_VB_W = 640;
const SETUP_VB_H = 340;
const SETUP_CX = 320;
const SETUP_CY = 166;

/**
 * Full-bleed Static Obsidian V7 Artwork for the Home Hero Setup Showcase:
 * - Completely motionless (zero CSS keyframes, zero SVG animation primitives, 0% idle GPU draw)
 * - Authentic category generator backdrop (emit / tunnel / orbit / ripple) across 16 verticals
 * - Multi-hue V7 spectrum instrumentation, cardinal crosshairs & 4-corner dot constellations
 * - Progress-reactive static orbital rings & milestone constellation nodes
 * - Focused text-band contrast cushion keeping foreground #FBF8F5 crisp while outer rings shine
 */
export const V7HeroSetupArtwork: React.FC<V7HeroSetupArtworkProps> = React.memo(
  ({
    category,
    completedCount,
    totalCount,
    isRtl = false,
    isCelebration = false,
    className = '',
  }) => {
    const uid = useId().replace(/:/g, '');
    const coreGlowId = `v7-hs-core-${uid}`;
    const secondaryGlowId = `v7-hs-sec-${uid}`;
    const edgeFadeId = `v7-hs-fade-${uid}`;

    const spec = useMemo(
      () => resolveEmblemSpec(`cat_${category}`, category),
      [category]
    );

    const generatorNodes = useMemo(
      () => buildGeneratorBackdrop(spec, false),
      [spec]
    );
    const heroNodes = useMemo(() => buildHeroMotif(spec, false), [spec]);
    const richSpectrum = useMemo(
      () => buildRichSpectrumRamp(spec.accentHex, spec.palette),
      [spec.accentHex, spec.palette]
    );

    // 4-corner graduated constellation fields framing the wide obsidian card
    const cornerDots = useMemo(() => {
      const dots: Array<{ x: number; y: number; o: number; r: number }> = [];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 6; col++) {
          const distFade = 1 - (row + col) / 8.5;
          if (distFade <= 0.14) continue;
          const o = Number((0.25 * distFade).toFixed(2));
          const r = row === 0 && col === 0 ? 1.45 : 1.05;
          // Top corners
          dots.push({ x: 24 + col * 16, y: 20 + row * 15, o, r });
          dots.push({ x: SETUP_VB_W - 24 - col * 16, y: 20 + row * 15, o, r });
          // Bottom subtle constellation (lighter)
          if (row < 3 && col < 4) {
            const bo = Number((0.15 * distFade).toFixed(2));
            dots.push({ x: 24 + col * 16, y: SETUP_VB_H - 20 - row * 15, o: bo, r: 0.95 });
            dots.push({ x: SETUP_VB_W - 24 - col * 16, y: SETUP_VB_H - 20 - row * 15, o: bo, r: 0.95 });
          }
        }
      }
      return dots;
    }, []);

    const safeTotal = Math.max(1, totalCount);
    const completionRatio = Math.min(1, Math.max(0, completedCount / safeTotal));
    const haloRadii = [82, 110, 140, 174, 210, 248, 290];
    const spokeCount = 24;

    // Static orbital milestone nodes reflecting completion progress cleanly along ring 3
    const milestoneNodes = useMemo(() => {
      const count = Math.min(8, Math.max(1, safeTotal));
      const nodes: Array<{ cx: number; cy: number; active: boolean; hue: string }> = [];
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * 0.72 + (i / Math.max(1, count - 1)) * Math.PI * 1.44;
        const radius = i % 2 === 0 ? 140 : 174;
        nodes.push({
          cx: Number((SETUP_CX + Math.cos(angle) * radius).toFixed(2)),
          cy: Number((SETUP_CY + Math.sin(angle) * radius).toFixed(2)),
          active: isCelebration || i < completedCount,
          hue: richSpectrum[i % richSpectrum.length],
        });
      }
      return nodes;
    }, [safeTotal, completedCount, isCelebration, richSpectrum]);

    return (
      <div
        className={`pointer-events-none select-none overflow-hidden ${className}`}
        style={{ backgroundColor: V7_DARK_GROUND }}
        aria-hidden="true"
      >
        <svg
          viewBox={`0 0 ${SETUP_VB_W} ${SETUP_VB_H}`}
          preserveAspectRatio="xMidYMid slice"
          shapeRendering="geometricPrecision"
          className="w-full h-full block"
          style={{ backgroundColor: V7_DARK_GROUND }}
        >
          <defs>
            <radialGradient id={coreGlowId} cx="50%" cy="48%" r="58%">
              <stop
                offset="0%"
                stopColor={spec.accentHex}
                stopOpacity={isCelebration ? '0.42' : String((0.28 + completionRatio * 0.1).toFixed(2))}
              />
              <stop offset="38%" stopColor={spec.palette[1]} stopOpacity="0.18" />
              <stop offset="72%" stopColor={richSpectrum[3]} stopOpacity="0.08" />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={secondaryGlowId} cx="50%" cy="48%" r="34%">
              <stop offset="0%" stopColor={V7_CORE_CREAM} stopOpacity={isCelebration ? '0.2' : '0.14'} />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={edgeFadeId} cx="50%" cy="48%" r="64%">
              <stop offset="48%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
              <stop offset="82%" stopColor={V7_DARK_GROUND} stopOpacity="0.54" />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0.92" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width={SETUP_VB_W} height={SETUP_VB_H} fill={V7_DARK_GROUND} />
          <rect x="0" y="0" width={SETUP_VB_W} height={SETUP_VB_H} fill={`url(#${coreGlowId})`} />
          <rect x="0" y="0" width={SETUP_VB_W} height={SETUP_VB_H} fill={`url(#${secondaryGlowId})`} />

          {/* 4-corner graduated dot-matrix constellations */}
          <g>
            {cornerDots.map((d, i) => (
              <circle
                key={i}
                cx={d.x}
                cy={d.y}
                r={d.r}
                fill={V7_WARM_IVORY}
                fillOpacity={d.o}
              />
            ))}
          </g>

          {/* Category-native V7 generator backdrop (emit / tunnel / orbit / ripple) */}
          <g
            opacity={isCelebration ? 0.68 : 0.56}
            transform={`translate(${SETUP_CX - 210 * 1.18} ${SETUP_CY - 210 * 1.18}) scale(1.18)`}
          >
            {generatorNodes}
          </g>

          {/* Precision celestial horizon crosshairs & wide side brackets */}
          <g opacity={0.34}>
            <line
              x1={24}
              y1={SETUP_CY}
              x2={SETUP_VB_W - 24}
              y2={SETUP_CY}
              stroke={V7_WARM_IVORY}
              strokeWidth={0.8}
              strokeDasharray="2 7"
            />
            <line
              x1={SETUP_CX}
              y1={14}
              x2={SETUP_CX}
              y2={SETUP_VB_H - 14}
              stroke={spec.accentHex}
              strokeWidth={0.8}
              strokeDasharray="2 7"
            />
          </g>

          {/* Progress-reactive static spectrum halo rings & spokes */}
          <g>
            {haloRadii.map((r, idx) => {
              const isIlluminated = isCelebration || idx < Math.max(2, completedCount + 1);
              return (
                <circle
                  key={`hs-r-${idx}`}
                  cx={SETUP_CX}
                  cy={SETUP_CY}
                  r={r}
                  fill="none"
                  stroke={richSpectrum[idx % richSpectrum.length]}
                  strokeWidth={isIlluminated ? (idx === 1 ? 1.6 : 1.2) : 0.95}
                  strokeOpacity={
                    isIlluminated
                      ? Math.max(0.16, (isCelebration ? 0.48 : 0.4) - idx * 0.032)
                      : 0.16
                  }
                  strokeDasharray={
                    isIlluminated ? (idx === 5 ? '1 9' : undefined) : '4 7'
                  }
                />
              );
            })}
            {Array.from({ length: spokeCount }).map((_, idx) => {
              const a = (idx / spokeCount) * Math.PI * 2;
              const r1 = idx % 2 === 0 ? 86 : 106;
              const r2 = 236 + (idx % 3) * 32;
              return (
                <line
                  key={`hs-sp-${idx}`}
                  x1={Number((SETUP_CX + Math.cos(a) * r1).toFixed(2))}
                  y1={Number((SETUP_CY + Math.sin(a) * r1).toFixed(2))}
                  x2={Number((SETUP_CX + Math.cos(a) * r2).toFixed(2))}
                  y2={Number((SETUP_CY + Math.sin(a) * r2).toFixed(2))}
                  stroke={richSpectrum[idx % richSpectrum.length]}
                  strokeWidth={idx % 4 === 0 ? 1.35 : 0.9}
                  strokeOpacity={isCelebration ? 0.34 : idx % 2 === 0 ? 0.28 : 0.14}
                  strokeLinecap="round"
                />
              );
            })}
          </g>

          {/* Luminous static category-native V7 line-art hero + wide-stroke phosphor under-halo */}
          <g
            opacity={0.18}
            transform={`translate(${SETUP_CX - 210 * 1.07} ${SETUP_CY - 210 * 1.07}) scale(1.07)`}
          >
            {heroNodes}
          </g>
          <g
            opacity={isCelebration ? 0.98 : 0.9}
            transform={`translate(${SETUP_CX - 210 * 1.04} ${SETUP_CY - 210 * 1.04}) scale(1.04)`}
          >
            {heroNodes}
          </g>

          {/* Static orbital step milestone nodes */}
          <g>
            {milestoneNodes.map((n, i) => (
              <g key={`mn-${i}`}>
                <circle
                  cx={n.cx}
                  cy={n.cy}
                  r={n.active ? 7 : 5}
                  fill={V7_DARK_GROUND}
                  stroke={n.active ? n.hue : V7_WARM_IVORY}
                  strokeWidth={n.active ? 1.4 : 0.9}
                  strokeOpacity={n.active ? 0.92 : 0.28}
                />
                <circle
                  cx={n.cx}
                  cy={n.cy}
                  r={n.active ? 2.4 : 1.4}
                  fill={n.active ? V7_CORE_CREAM : V7_WARM_IVORY}
                  fillOpacity={n.active ? 0.95 : 0.35}
                />
              </g>
            ))}
          </g>

          {/* Balanced multi-point StarSparks */}
          <StarSpark cx={isRtl ? 142 : 498} cy={56} size={isCelebration ? 16 : 12.5} />
          <StarSpark cx={isRtl ? 492 : 148} cy={262} size={isCelebration ? 11 : 7} />
          {isCelebration && (
            <StarSpark cx={isRtl ? 204 : 436} cy={274} size={7.5} />
          )}

          {/* Edge vignette */}
          <rect x="0" y="0" width={SETUP_VB_W} height={SETUP_VB_H} fill={`url(#${edgeFadeId})`} />
        </svg>

        {/* Focused central text-band cushion keeping headline & CTA crisp while perimeter rings shine */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 58% 52% at 50% 54%, rgba(16,13,11,0.68) 0%, rgba(16,13,11,0.3) 56%, rgba(16,13,11,0) 100%)',
          }}
        />
      </div>
    );
  }
);
V7HeroSetupArtwork.displayName = 'V7HeroSetupArtwork';
