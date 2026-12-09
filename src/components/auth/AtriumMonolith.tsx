import React from 'react';
import { AtriumIntroOverlay } from '../ui/AtriumIntroOverlay';

export interface AtriumMonolithProps {
  isIntroActive: boolean;
  targetRect?: { left: number; top: number; width: number; height: number } | null;
  anchorCoords?: { left: number; top: number } | null;
  onCardArrivalStart?: () => void;
  onIntroComplete?: () => void;
  onSkip?: () => void;
  replayKey?: number;
}

/**
 * Authentic 5-Cubes Architectural Logo (Quincunx layout: 4 Corner Cubes + 1 Central Cube)
 * - Corner cubes are bigger and positioned closer to the central cube.
 * - The central cube is larger and blank from the inside (hollow open frame).
 */
export const FiveCubesLogo: React.FC<{
  size?: number;
  cubeColor?: string;
  className?: string;
}> = ({ size = 26, cubeColor = 'var(--logo, var(--ink))', className = '' }) => {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ color: cubeColor }}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-icon-role="logo"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Atrium 5 Cubes Logo"
      >
        <rect x="6" y="6" width="18" height="18" rx="4.5" vectorEffect="non-scaling-stroke" />
        <rect x="76" y="6" width="18" height="18" rx="4.5" vectorEffect="non-scaling-stroke" />
        <rect x="31" y="31" width="38" height="38" rx="8" vectorEffect="non-scaling-stroke" />
        <rect x="6" y="76" width="18" height="18" rx="4.5" vectorEffect="non-scaling-stroke" />
        <rect x="76" y="76" width="18" height="18" rx="4.5" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
};

/**
 * Replaced with the official Atrium Confluence Intro Animation.
 * Mounts above all content and dispatches 'atrium:introcomplete'.
 */
export const AtriumMonolith: React.FC<AtriumMonolithProps> = ({
  isIntroActive,
  onIntroComplete,
  onSkip,
  replayKey,
}) => {
  if (!isIntroActive) return null;

  return (
    <AtriumIntroOverlay
      key={replayKey}
      forcePlay={true}
      onComplete={() => {
        onIntroComplete?.();
        onSkip?.();
      }}
    />
  );
};
