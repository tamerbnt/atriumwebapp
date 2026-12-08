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

    let revealed = false;
    let observer: IntersectionObserver | null = null;
    let ro: ResizeObserver | null = null;
    let rafId = 0;
    let t1 = 0;
    let t2 = 0;

    const getRootBounds = () => {
      const rootEl = scrollContainerRef?.current ?? null;
      if (rootEl) {
        const rb = rootEl.getBoundingClientRect();
        return {
          rootEl,
          rootHeight: rootEl.clientHeight || window.innerHeight || 720,
          rootBottom: rb.bottom || window.innerHeight || 720,
        };
      }
      const vh = window.innerHeight || 720;
      return { rootEl: null as HTMLElement | null, rootHeight: vh, rootBottom: vh };
    };

    const cleanup = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (t1) {
        window.clearTimeout(t1);
        t1 = 0;
      }
      if (t2) {
        window.clearTimeout(t2);
        t2 = 0;
      }
      observer?.disconnect();
      observer = null;
      ro?.disconnect();
      ro = null;
      window.removeEventListener('scroll', onCheck, true);
      window.removeEventListener('resize', onCheck);
    };

    const reveal = () => {
      if (revealed) return;
      revealed = true;
      setVisible(true);
      cleanup();
    };

    const checkVisible = (): boolean => {
      if (revealed) return true;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;
      const { rootBottom } = getRootBounds();
      if (rootBottom <= 0) return false;
      if (rect.top < rootBottom - 10 && rect.bottom > 0) {
        reveal();
        return true;
      }
      return false;
    };

    function onCheck() {
      checkVisible();
    }

    if (checkVisible()) return;

    const { rootEl, rootHeight } = getRootBounds();
    const rect = el.getBoundingClientRect();
    const threshold =
      rect.height > rootHeight * 0.5 ? 0.05 : MOTION_BEHAVIOR.revealThreshold;

    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio >= threshold) {
            reveal();
            break;
          }
        }
      },
      { root: rootEl, threshold }
    );
    observer.observe(el);

    window.addEventListener('scroll', onCheck, { passive: true, capture: true });
    window.addEventListener('resize', onCheck, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onCheck);
      ro.observe(rootEl || document.documentElement);
    }
    rafId = window.requestAnimationFrame(() => {
      checkVisible();
    });
    t1 = window.setTimeout(onCheck, 180);
    t2 = window.setTimeout(onCheck, 450);

    return cleanup;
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
    let checkRafId = 0;
    let t1 = 0;
    let observer: IntersectionObserver | null = null;

    const startCount = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      observer?.disconnect();
      window.removeEventListener('scroll', checkVisible, true);
      window.removeEventListener('resize', checkVisible);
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

    const checkVisible = () => {
      if (startedRef.current) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      const rootEl = scrollContainerRef?.current ?? null;
      const rootBottom = rootEl
        ? rootEl.getBoundingClientRect().bottom || window.innerHeight || 720
        : window.innerHeight || 720;
      if (rootBottom > 0 && rect.top < rootBottom - 10 && rect.bottom > 0) {
        startCount();
      }
    };

    const rootEl = scrollContainerRef?.current ?? null;
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            startCount();
            break;
          }
        }
      },
      { root: rootEl, threshold: MOTION_BEHAVIOR.revealThreshold }
    );

    observer.observe(el);
    window.addEventListener('scroll', checkVisible, { passive: true, capture: true });
    window.addEventListener('resize', checkVisible, { passive: true });
    checkRafId = window.requestAnimationFrame(checkVisible);
    t1 = window.setTimeout(checkVisible, 220);

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', checkVisible, true);
      window.removeEventListener('resize', checkVisible);
      if (t1) window.clearTimeout(t1);
      if (checkRafId) window.cancelAnimationFrame(checkRafId);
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
