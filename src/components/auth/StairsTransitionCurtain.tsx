import React from 'react';
import { motion } from 'motion/react';

export interface StairsTransitionCurtainProps {
  direction: 'forward' | 'reverse';
  columnCount: number;
  isAr: boolean;
}

const COLUMN_DURATION_SEC = 0.78;
const STAGGER_SPREAD_SEC = 0.14;

/**
 * Exact midpoint (ms) when all columns simultaneously occupy the opaque
 * [+2%, -2%] sweet spot of the 112dvh columns while still in continuous motion.
 */
export const STAIRS_SWAP_DELAY_MS = 435;

/**
 * Total lifecycle (ms) until the final column rockets clear past -106%.
 */
export const STAIRS_TOTAL_DURATION_MS = Math.round(
  (COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC) * 1000 + 30
);

function getWaveDelaySec(index: number, count: number, isAr: boolean): number {
  if (count <= 1) return 0;
  const orderedIdx = isAr ? count - 1 - index : index;
  const normalized = orderedIdx / (count - 1);
  return Number((STAGGER_SPREAD_SEC * Math.pow(normalized, 0.88)).toFixed(4));
}

function getCenterProximity(index: number, count: number): number {
  if (count <= 1) return 1;
  const mid = (count - 1) / 2;
  return Number((1 - Math.abs(index - mid) / mid).toFixed(3));
}

const KEYFRAME_TIMES = [0, 0.36, 0.56, 1] as const;
const SEGMENT_EASES = [
  [0.65, 0, 0.72, 0.92] as const, // Smooth entry gliding gently into center drift
  'linear' as const,              // Zero-freeze continuous drift across opaque zone
  [0.32, 0.08, 0.75, 0.55] as const, // Accelerating momentum off top edge (zero bunching)
];

export const StairsTransitionCurtain: React.FC<StairsTransitionCurtainProps> = ({
  direction,
  columnCount,
  isAr,
}) => {
  const isForward = direction === 'forward';
  const keyframesY = isForward
    ? ['106%', '2.5%', '-2.5%', '-106%']
    : ['-106%', '-2.5%', '2.5%', '106%'];

  return (
    <div
      className="stairs-curtain-root"
      aria-hidden="true"
      data-direction={direction}
    >
      {/* Synchronized warm obsidian-mahogany scrim behind columns */}
      <motion.div
        className="stairs-curtain-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{
          duration: COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC,
          times: [0, 0.28, 0.58, 0.96],
          ease: 'easeInOut',
        }}
      />

      {/* Continuous single-pass vertical monoliths (7 desktop / 5 mobile) */}
      <div className="stairs-curtain-grid">
        {Array.from({ length: columnCount }, (_, idx) => {
          const delay = getWaveDelaySec(idx, columnCount, isAr);
          const centerHeat = getCenterProximity(idx, columnCount);
          const toneTier = centerHeat >= 0.66 ? 'core' : centerHeat >= 0.33 ? 'mid' : 'edge';

          return (
            <motion.div
              key={idx}
              className="stairs-curtain-col"
              data-direction={direction}
              data-tier={toneTier}
              initial={{ y: keyframesY[0] }}
              animate={{ y: keyframesY }}
              transition={{
                duration: COLUMN_DURATION_SEC,
                delay,
                times: [...KEYFRAME_TIMES],
                ease: SEGMENT_EASES,
              }}
              style={{ willChange: 'transform' }}
            />
          );
        })}
      </div>
    </div>
  );
};
