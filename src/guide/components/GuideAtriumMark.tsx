import React from 'react';

export interface GuideAtriumMarkHandle {
  updateProgress: (progress: number) => void;
}

const CIRCUMFERENCE = 2 * Math.PI * 9.6;

export interface GuideAtriumMarkProps {
  /** Static initial or controlled progress (0..1). Live frames can also call handle.updateProgress */
  progress?: number;
  size?: number;
  className?: string;
  markRef?: React.Ref<GuideAtriumMarkHandle>;
}

const CORNER_POSITIONS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [33.6, 0],
  [0, 33.6],
  [33.6, 33.6],
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export const GuideAtriumMark: React.FC<GuideAtriumMarkProps> = React.memo(
  ({ progress = 0, size = 44, className = '', markRef }) => {
    const cornerRefs = React.useRef<Array<SVGRectElement | null>>([null, null, null, null]);
    const ringRef = React.useRef<SVGCircleElement | null>(null);

    const applyProgress = React.useCallback((p: number) => {
      const clamped = clamp01(p);
      const q = clamped * 4;
      for (let i = 0; i < 4; i++) {
        const rect = cornerRefs.current[i];
        if (rect) {
          rect.setAttribute('opacity', String(clamp01(q - i)));
        }
      }
      if (ringRef.current) {
        ringRef.current.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE * (1 - clamped)));
      }
    }, []);

    React.useImperativeHandle(
      markRef,
      () => ({
        updateProgress: applyProgress,
      }),
      [applyProgress]
    );

    React.useEffect(() => {
      applyProgress(progress);
    }, [progress, applyProgress]);

    const p0 = clamp01(progress);

    return (
      <svg
        viewBox="0 0 44 44"
        width={size}
        height={size}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        {/* Base neutral corners & ring */}
        <g fill="none" stroke="var(--gd-mark-base, #DDD3CA)" strokeWidth={2.2}>
          {CORNER_POSITIONS.map(([x, y], idx) => (
            <rect key={`base-${idx}`} x={x + 1.1} y={y + 1.1} width={8.2} height={8.2} rx={1.5} />
          ))}
        </g>
        <circle
          cx={22}
          cy={22}
          r={9.6}
          fill="none"
          stroke="var(--gd-mark-base, #DDD3CA)"
          strokeWidth={4}
        />

        {/* Progressive Atrium orange overlay */}
        <g fill="none" stroke="var(--brand-accent, #D5532F)" strokeWidth={2.2}>
          {CORNER_POSITIONS.map(([x, y], idx) => (
            <rect
              key={`active-${idx}`}
              ref={(el) => {
                cornerRefs.current[idx] = el;
              }}
              x={x + 1.1}
              y={y + 1.1}
              width={8.2}
              height={8.2}
              rx={1.5}
              opacity={clamp01(p0 * 4 - idx)}
            />
          ))}
        </g>
        <circle
          ref={ringRef}
          cx={22}
          cy={22}
          r={9.6}
          fill="none"
          stroke="var(--brand-accent, #D5532F)"
          strokeWidth={4}
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          strokeDashoffset={CIRCUMFERENCE * (1 - p0)}
          transform="rotate(-90 22 22)"
        />
      </svg>
    );
  }
);
GuideAtriumMark.displayName = 'GuideAtriumMark';
