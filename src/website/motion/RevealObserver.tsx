import React, { useEffect, useRef, useState } from 'react';
import {
  evalEaseOutQuart,
  MOTION_BEHAVIOR,
  MOTION_DURATIONS_MS,
} from '../resources/motionTokens';
import { useWebsiteMotion } from './MotionReducedProvider';

interface RevealItemProps {
  children: React.ReactNode;
  staggerIndex?: number;
  className?: string;
}

/**
 * One-shot IntersectionObserver reveal at threshold 0.2 from translateY(24px),
 * with 60ms stagger capped at 6 items (max delay 300ms).
 */
export const RevealItem: React.FC<RevealItemProps> = ({
  children,
  staggerIndex = 0,
  className = '',
}) => {
  const { reducedMotion, scrollContainerRef } = useWebsiteMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const rootEl = scrollContainerRef?.current ?? null;
    const rootHeight = rootEl ? rootEl.clientHeight : window.innerHeight || 720;
    const rect = el.getBoundingClientRect();
    const rootBottom = rootEl ? rootEl.getBoundingClientRect().bottom : window.innerHeight || 720;
    if (rect.top < rootBottom - 20) {
      setVisible(true);
      return;
    }

    const threshold = rect.height > rootHeight * 0.7 ? 0.05 : MOTION_BEHAVIOR.revealThreshold;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio >= threshold) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { root: rootEl, threshold }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion, scrollContainerRef]);

  const cappedIndex = Math.max(
    0,
    Math.min(MOTION_BEHAVIOR.revealMaxStaggerItems - 1, staggerIndex)
  );
  const delayMs = reducedMotion ? 0 : cappedIndex * MOTION_BEHAVIOR.revealStaggerMs;

  return (
    <div
      ref={ref}
      className={`rv ${visible ? 'in' : ''} ${className}`.trim()}
      style={{ transitionDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
};

interface CountUpStatProps {
  target: number;
  suffix?: string;
  label: string;
}

/**
 * 1200ms ease-out quartic one-shot counter triggered at threshold 0.2.
 */
export const CountUpStat: React.FC<CountUpStatProps> = ({
  target,
  suffix = '',
  label,
}) => {
  const { reducedMotion, scrollContainerRef } = useWebsiteMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [displayValue, setDisplayValue] = useState(reducedMotion ? target : 0);
  const startedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayValue(target);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const startCount = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      const t0 = performance.now();
      const step = (now: number) => {
        const elapsed = now - t0;
        const p = Math.min(1, elapsed / MOTION_DURATIONS_MS.countUp);
        const eased = evalEaseOutQuart(p);
        setDisplayValue(Math.round(target * eased));
        if (p < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(target);
        }
      };
      rafId = window.requestAnimationFrame(step);
    };

    const rootEl = scrollContainerRef?.current ?? null;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            startCount();
            observer.disconnect();
            break;
          }
        }
      },
      { root: rootEl, threshold: MOTION_BEHAVIOR.revealThreshold }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, reducedMotion, scrollContainerRef]);

  return (
    <div ref={ref} className="text-start">
      <b>
        {displayValue}
        {suffix}
      </b>
      <small>{label}</small>
    </div>
  );
};
