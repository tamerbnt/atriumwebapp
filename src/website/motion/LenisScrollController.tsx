import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { MOTION_BEHAVIOR } from '../resources/motionTokens';
import { useWebsiteMotion } from './MotionReducedProvider';

export interface LenisScrollState {
  scrollY: number;
  progress: number;
  isCompactHeader: boolean;
}

interface LenisScrollControllerProps {
  /** Optional scroll container element for embedded Studio Preview scrolling; uses window scroll if omitted */
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  /** Optional content wrapper element inside scrollContainerRef */
  scrollContentRef?: React.RefObject<HTMLElement | null>;
  /** Callback when scroll state updates (header compaction > 40px, progress 0..1) */
  onScrollState?: (state: LenisScrollState) => void;
  /** Optional parallax target element inside hero */
  parallaxTargetRef?: React.RefObject<HTMLElement | null>;
  /** Optional scroll progress bar element (#pbar) */
  progressBarRef?: React.RefObject<HTMLElement | null>;
  /** Optional header element (.sh2) toggled with `.cp` after 40px */
  headerRef?: React.RefObject<HTMLElement | null>;
  /** Exposed scrollTo helper ref for anchor links */
  scrollToRef?: React.MutableRefObject<((target: string | number) => void) | null>;
}

/**
 * Attaches a Lenis smooth-scroll instance configured to match Interaction-library lerp (0.1),
 * compacting the header past 40px, updating #pbar scaleX, and driving 25% hero parallax.
 * Cleans up RAF & Lenis cleanly on unmount (zero leaks).
 */
export const LenisScrollController: React.FC<LenisScrollControllerProps> = ({
  scrollContainerRef,
  scrollContentRef,
  onScrollState,
  parallaxTargetRef,
  progressBarRef,
  headerRef,
  scrollToRef,
}) => {
  const { reducedMotion } = useWebsiteMotion();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const wrapper = scrollContainerRef?.current ?? undefined;
    const content = scrollContentRef?.current ?? undefined;

    const applyVisualScroll = (y: number, maxScroll: number) => {
      const progress = maxScroll > 0 ? Math.max(0, Math.min(1, y / maxScroll)) : 0;
      const isCompactHeader = y > MOTION_BEHAVIOR.headerCompactScrollPx;

      if (progressBarRef?.current) {
        progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
      if (headerRef?.current) {
        headerRef.current.classList.toggle('cp', isCompactHeader);
      }
      if (parallaxTargetRef?.current && !reducedMotion) {
        const pxY = Math.round(y * MOTION_BEHAVIOR.parallaxFactor * 10) / 10;
        parallaxTargetRef.current.style.transform = `translate3d(0, ${pxY}px, 0)`;
      } else if (parallaxTargetRef?.current && reducedMotion) {
        parallaxTargetRef.current.style.transform = 'none';
      }

      onScrollState?.({ scrollY: y, progress, isCompactHeader });
    };

    if (reducedMotion || typeof window === 'undefined') {
      const onPlainScroll = () => {
        const y = wrapper ? wrapper.scrollTop : window.scrollY;
        const max = wrapper
          ? Math.max(1, wrapper.scrollHeight - wrapper.clientHeight)
          : Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        applyVisualScroll(y, max);
      };
      onPlainScroll();
      const target: EventTarget = wrapper || window;
      target.addEventListener('scroll', onPlainScroll, { passive: true });

      if (scrollToRef) {
        scrollToRef.current = (t: string | number) => {
          if (typeof t === 'number') {
            if (wrapper) wrapper.scrollTop = t;
            else window.scrollTo({ top: t });
          } else {
            const el = (wrapper || document).querySelector(t);
            if (el instanceof HTMLElement) {
              el.scrollIntoView({ behavior: 'auto', block: 'start' });
            }
          }
        };
      }

      return () => {
        target.removeEventListener('scroll', onPlainScroll);
        if (scrollToRef) scrollToRef.current = null;
      };
    }

    const lenis = new Lenis({
      wrapper: wrapper ?? window,
      content: content ?? (wrapper ? (wrapper.firstElementChild as HTMLElement) : undefined),
      lerp: MOTION_BEHAVIOR.lenisLerp,
      smoothWheel: true,
      autoRaf: false,
    });
    lenisRef.current = lenis;

    const unsubscribe = lenis.on('scroll', (instance: Lenis) => {
      const limit = instance.limit || 1;
      applyVisualScroll(instance.scroll || 0, limit);
    });

    if (scrollToRef) {
      scrollToRef.current = (target: string | number) => {
        if (typeof target === 'string') {
          const el = (wrapper || document).querySelector(target);
          if (el instanceof HTMLElement) {
            lenis.scrollTo(el, { offset: -60 });
          }
        } else {
          lenis.scrollTo(target);
        }
      };
    }

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      unsubscribe();
      lenis.destroy();
      lenisRef.current = null;
      if (scrollToRef) scrollToRef.current = null;
    };
  }, [
    reducedMotion,
    scrollContainerRef,
    scrollContentRef,
    parallaxTargetRef,
    progressBarRef,
    headerRef,
    onScrollState,
    scrollToRef,
  ]);

  return null;
};
