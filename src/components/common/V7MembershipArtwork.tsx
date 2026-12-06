import React, { useId, useMemo } from 'react';
import type { AppMotionTier, BusinessCategory } from '../../types/index';
import {
  resolveEmblemSpec,
  V7_CORE_CREAM,
  V7_DARK_GROUND,
  V7_WARM_IVORY,
} from '../../guide/emblems/v7NativeEmblems';
import { buildHeroMotif, StarSpark } from '../../guide/emblems/V7NativeEmblem';
import type { MembershipTierKey, PaidTierKey } from '../../utils/membershipUpgradeContext';

const HERO_VB_W = 520;
const HERO_VB_H = 300;
const HERO_CX = 260;
const HERO_CY = 152;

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
 * Variation 3 (Single Halo & Motion):
 * - Deep #100D0B obsidian ground
 * - Single radiating multi-ring spectrum halo bleeding cleanly to top & sides
 * - Smooth radial dissolve into the modal surface (zero hard box edge)
 * - Subtle 1px dot-matrix corner constellation texture
 * - Center-gliding category-native V7 line-art hero synced to motionTier & RTL
 */
export const V7ModalHaloArtwork: React.FC<V7ModalHaloArtworkProps> = React.memo(
  ({
    category,
    haloPalette,
    accentHex,
    motionTier = 'full',
    isRtl = false,
    isAlertState = false,
    isCelebration = false,
    className = '',
  }) => {
    const uid = useId().replace(/:/g, '');
    const coreGlowId = `v7-m-core-${uid}`;
    const edgeFadeId = `v7-m-fade-${uid}`;

    const spec = useMemo(() => {
      const base = resolveEmblemSpec(`cat_${category}`, category);
      return {
        ...base,
        accentHex,
        palette: haloPalette,
      };
    }, [category, accentHex, haloPalette]);

    const heroNodes = useMemo(() => buildHeroMotif(spec, false), [spec]);

    // Subtle 1px corner dot matrix matching reference Variation 3
    const cornerDots = useMemo(() => {
      const dots: Array<{ x: number; y: number; o: number }> = [];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 5; col++) {
          const distFade = 1 - (row + col) / 8;
          if (distFade <= 0.15) continue;
          const o = Number((0.18 * distFade).toFixed(2));
          dots.push({ x: 24 + col * 14, y: 20 + row * 14, o });
          dots.push({ x: HERO_VB_W - 24 - col * 14, y: 20 + row * 14, o });
        }
      }
      return dots;
    }, []);

    const isStaticMotion = motionTier === 'off';
    const isLiteMotion = motionTier === 'lite';

    // Radiating halo rings centered behind the hero motif
    const haloRadii = [68, 92, 118, 146, 178, 214, 254];
    const spokeCount = 24;

    return (
      <div
        className={`relative w-full overflow-hidden select-none ${className}`}
        style={{ backgroundColor: V7_DARK_GROUND }}
        aria-hidden="true"
      >
        <style>{`
          @keyframes v7-hero-glide-ltr {
            0%, 100% { transform: translate3d(0px, 0px, 0px) scale(1); }
            50% { transform: translate3d(4px, -5px, 0px) scale(1.018); }
          }
          @keyframes v7-hero-glide-rtl {
            0%, 100% { transform: translate3d(0px, 0px, 0px) scale(1); }
            50% { transform: translate3d(-4px, -5px, 0px) scale(1.018); }
          }
          @keyframes v7-halo-pulse {
            0%, 100% { opacity: 0.88; transform: scale(1); }
            50% { opacity: 1; transform: scale(1.022); }
          }
          @media (prefers-reduced-motion: reduce) {
            .v7-hero-glide-anim, .v7-halo-pulse-anim {
              animation: none !important;
              transform: none !important;
            }
          }
        `}</style>
        <svg
          viewBox={`0 0 ${HERO_VB_W} ${HERO_VB_H}`}
          preserveAspectRatio="xMidYMid slice"
          shapeRendering="geometricPrecision"
          className="w-full h-full block"
          style={{ backgroundColor: V7_DARK_GROUND }}
        >
          <defs>
            <radialGradient id={coreGlowId} cx="50%" cy="50%" r="54%">
              <stop offset="0%" stopColor={accentHex} stopOpacity={isAlertState ? '0.32' : '0.26'} />
              <stop offset="38%" stopColor={haloPalette[1]} stopOpacity="0.14" />
              <stop offset="72%" stopColor={haloPalette[4]} stopOpacity="0.06" />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={edgeFadeId} cx="50%" cy="46%" r="56%">
              <stop offset="46%" stopColor={V7_DARK_GROUND} stopOpacity="0" />
              <stop offset="78%" stopColor={V7_DARK_GROUND} stopOpacity="0.68" />
              <stop offset="100%" stopColor={V7_DARK_GROUND} stopOpacity="1" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width={HERO_VB_W} height={HERO_VB_H} fill={V7_DARK_GROUND} />
          <rect x="0" y="0" width={HERO_VB_W} height={HERO_VB_H} fill={`url(#${coreGlowId})`} />

          {/* Corner 1px dot matrix texture */}
          <g>
            {cornerDots.map((d, i) => (
              <circle
                key={i}
                cx={d.x}
                cy={d.y}
                r={1.1}
                fill={V7_WARM_IVORY}
                fillOpacity={d.o}
              />
            ))}
          </g>

          {/* Single radiating multi-ring spectrum halo */}
          <g
            className={!isStaticMotion && !isLiteMotion ? 'v7-halo-pulse-anim' : undefined}
            style={
              !isStaticMotion && !isLiteMotion
                ? {
                    transformOrigin: `${HERO_CX}px ${HERO_CY}px`,
                    animation: 'v7-halo-pulse 6.4s ease-in-out infinite',
                  }
                : undefined
            }
          >
            {haloRadii.map((r, idx) => (
              <circle
                key={`hr-${idx}`}
                cx={HERO_CX}
                cy={HERO_CY}
                r={r}
                fill="none"
                stroke={haloPalette[idx % haloPalette.length]}
                strokeWidth={idx === 1 ? 1.45 : 1.05}
                strokeOpacity={Math.max(0.09, 0.36 - idx * 0.04)}
                strokeDasharray={idx % 3 === 2 ? '3 7' : undefined}
              />
            ))}
            {Array.from({ length: spokeCount }).map((_, idx) => {
              const a = (idx / spokeCount) * Math.PI * 2;
              const r1 = idx % 2 === 0 ? 74 : 88;
              const r2 = 198 + (idx % 3) * 26;
              return (
                <line
                  key={`hs-${idx}`}
                  x1={Number((HERO_CX + Math.cos(a) * r1).toFixed(2))}
                  y1={Number((HERO_CY + Math.sin(a) * r1).toFixed(2))}
                  x2={Number((HERO_CX + Math.cos(a) * r2).toFixed(2))}
                  y2={Number((HERO_CY + Math.sin(a) * r2).toFixed(2))}
                  stroke={haloPalette[idx % haloPalette.length]}
                  strokeWidth={idx % 4 === 0 ? 1.35 : 0.95}
                  strokeOpacity={idx % 2 === 0 ? 0.32 : 0.16}
                  strokeLinecap="round"
                />
              );
            })}
          </g>

          {/* Gliding category hero vector (V7NativeEmblem coordinate space 420 -> centered at 260, 152) */}
          <g
            className={!isStaticMotion ? 'v7-hero-glide-anim' : undefined}
            style={
              !isStaticMotion
                ? {
                    transformOrigin: `${HERO_CX}px ${HERO_CY}px`,
                    animation: isLiteMotion
                      ? undefined
                      : `${isRtl ? 'v7-hero-glide-rtl' : 'v7-hero-glide-ltr'} 5.6s ease-in-out infinite`,
                  }
                : undefined
            }
          >
            <g transform={`translate(${HERO_CX - 210 * 0.88} ${HERO_CY - 210 * 0.88}) scale(0.88)`}>
              {heroNodes}
            </g>
          </g>

          {/* Celebration or tier spark */}
          <StarSpark
            cx={isRtl ? 140 : 380}
            cy={58}
            size={isCelebration ? 15 : 11}
          />
          {isCelebration && (
            <StarSpark cx={isRtl ? 372 : 148} cy={224} size={9} />
          )}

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
