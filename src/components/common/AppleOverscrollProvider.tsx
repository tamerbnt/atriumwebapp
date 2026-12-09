import React, { useEffect, useRef } from 'react';
import {
  calculateRubberBandOffset,
  stepSpring1D,
  DEFAULT_APPLE_SPRING,
  APPLE_RESISTANCE_COEFFICIENT,
} from '../../utils/applePhysics';
import { getAppliedMotionTier, subscribeMotionTierChange } from '../../utils/motionCoordinator';

interface ActiveOverscroll {
  container: HTMLElement;
  target: HTMLElement;
  direction: 'y' | 'x';
  edgeSign: 1 | -1; // 1 = pulling from start edge (top/left, positive offset), -1 = pulling from end edge (bottom/right, negative offset)
  rawDelta: number;
  targetOffset: number;
  offset: number;
  velocity: number;
  isReleasing: boolean;
}

/**
 * Universal Apple Rubber-Band Overscroll Provider
 * Automatically detects any scrollable container across all current and future screens
 * and applies authentic iOS/macOS spring resistance and bounce physics.
 */
export const AppleOverscrollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const activeRef = useRef<ActiveOverscroll | null>(null);
  const animFrameId = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const wheelTimeoutRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; target: HTMLElement | null } | null>(null);

  useEffect(() => {
    const computeMotionDisabled = () => {
      const tier = getAppliedMotionTier();
      if (typeof document !== 'undefined' && document.documentElement.hasAttribute('data-atr-motion')) {
        return tier !== 'full';
      }
      return (
        tier !== 'full' ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      );
    };
    let motionDisabled = computeMotionDisabled();

    const styleCache = new WeakMap<
      HTMLElement,
      { overflowY: string; overflowX: string; obY: string; obX: string; ts: number }
    >();

    // Fast-path gesture cache: avoids walking DOM ancestors on every wheel/touch tick during native scrolling
    let lastWheelTarget: HTMLElement | null = null;
    let lastWheelContainer: HTMLElement | null = null;
    let lastWheelAxis: 'y' | 'x' = 'y';
    let lastWheelTimestamp = 0;
    let cachedTouchContainer: { y: HTMLElement | null; x: HTMLElement | null; resolvedY: boolean; resolvedX: boolean } | null = null;

    // Helper: Find the scrollable container that should either scroll natively or rubber-band
    // deltaSign: < 0 means scrolling toward start (top/left), > 0 means scrolling toward end (bottom/right)
    const resolveScrollContainer = (
      el: HTMLElement | null,
      axis: 'y' | 'x',
      deltaSign: number
    ): { container: HTMLElement; canScrollNatively: boolean; edgeSign: 1 | -1 } | null => {
      let current = el;
      let fallbackEdge: { container: HTMLElement; edgeSign: 1 | -1 } | null = null;
      const now = performance.now();

      while (current && current !== document.body && current !== document.documentElement) {
        if (current.hasAttribute('data-no-rubber-band')) {
          return null;
        }

        const isY = axis === 'y';
        const sizeDiff = isY
          ? current.scrollHeight - current.clientHeight
          : current.scrollWidth - current.clientWidth;

        if (sizeDiff > 2) {
          let cached = styleCache.get(current);
          if (!cached || now - cached.ts > 2000) {
            const style = window.getComputedStyle(current);
            cached = {
              overflowY: style.overflowY,
              overflowX: style.overflowX,
              obY: style.overscrollBehaviorY,
              obX: style.overscrollBehaviorX,
              ts: now,
            };
            styleCache.set(current, cached);
          }
          const overflowProp = isY ? cached.overflowY : cached.overflowX;

          if (overflowProp === 'auto' || overflowProp === 'scroll') {
            const pos = isY ? current.scrollTop : current.scrollLeft;
            const max = Math.max(0, sizeDiff);
            const atStart = pos <= 1;
            const atEnd = pos >= max - 1;
            const atEdgeInDirection = (deltaSign < 0 && atStart) || (deltaSign > 0 && atEnd);
            const edgeSign: 1 | -1 = deltaSign < 0 ? 1 : -1;

            if (!atEdgeInDirection) {
              return { container: current, canScrollNatively: true, edgeSign };
            }

            if (!fallbackEdge) {
              fallbackEdge = { container: current, edgeSign };
            }

            const overscrollBehavior = isY ? cached.obY : cached.obX;
            if (overscrollBehavior === 'contain' || overscrollBehavior === 'none') {
              return { container: current, canScrollNatively: false, edgeSign };
            }
            // Otherwise overscroll-behavior is 'auto': keep walking up to see if an ancestor can scroll natively
          }
        }

        current = current.parentElement;
      }

      if (fallbackEdge) {
        return { container: fallbackEdge.container, canScrollNatively: false, edgeSign: fallbackEdge.edgeSign };
      }
      return null;
    };

    const resolveTransformTarget = (container: HTMLElement): HTMLElement => {
      const explicit = container.querySelector(':scope > [data-list-pod-root]') as HTMLElement | null;
      if (explicit) return explicit;
      let child = container.firstElementChild as HTMLElement | null;
      while (child) {
        const pos = window.getComputedStyle(child).position;
        const isFixed = child.classList.contains('fixed') || pos === 'fixed';
        const isDecorativeOverlay = pos === 'absolute' && child.getAttribute('aria-hidden') === 'true';
        if (!isFixed && !isDecorativeOverlay) {
          return child;
        }
        child = child.nextElementSibling as HTMLElement | null;
      }
      return container;
    };

    const stopLoop = () => {
      if (animFrameId.current !== null) {
        cancelAnimationFrame(animFrameId.current);
        animFrameId.current = null;
      }
    };

    const applyTransform = (active: ActiveOverscroll) => {
      const { target, direction, offset } = active;
      if (Math.abs(offset) < 0.05) {
        target.style.transform = '';
        target.style.willChange = '';
      } else {
        const x = direction === 'x' ? offset.toFixed(2) : '0';
        const y = direction === 'y' ? offset.toFixed(2) : '0';
        target.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        target.style.willChange = 'transform';
      }
    };

    const clearActive = () => {
      stopLoop();
      if (wheelTimeoutRef.current !== null) {
        window.clearTimeout(wheelTimeoutRef.current);
        wheelTimeoutRef.current = null;
      }
      if (activeRef.current) {
        applyTransform({ ...activeRef.current, offset: 0 });
        activeRef.current = null;
      }
    };

    const startLoop = () => {
      if (animFrameId.current !== null) return;
      lastTimeRef.current = performance.now();

      const loop = (now: number) => {
        const currentActive = activeRef.current;
        if (!currentActive) {
          animFrameId.current = null;
          return;
        }

        const dt = Math.min(Math.max((now - lastTimeRef.current) / 1000, 0.001), 0.033);
        lastTimeRef.current = now;

        if (!currentActive.isReleasing) {
          // Smoothly chase targetOffset during active wheel input (eliminates harsh 1-frame jumps on stepped mouse wheels)
          const diff = currentActive.targetOffset - currentActive.offset;
          const chaseAlpha = 1 - Math.exp(-24 * dt);
          const nextOffset = currentActive.offset + diff * chaseAlpha;
          currentActive.velocity = (nextOffset - currentActive.offset) / dt;
          currentActive.offset = nextOffset;
          applyTransform(currentActive);

          if (Math.abs(diff) < 0.05 && Math.abs(currentActive.targetOffset) < 0.05) {
            currentActive.offset = 0;
            currentActive.velocity = 0;
            applyTransform(currentActive);
            activeRef.current = null;
            animFrameId.current = null;
            return;
          }

          animFrameId.current = requestAnimationFrame(loop);
          return;
        }

        const step = stepSpring1D(
          currentActive.offset,
          currentActive.velocity,
          0,
          dt,
          DEFAULT_APPLE_SPRING
        );

        currentActive.offset = step.pos;
        currentActive.velocity = step.vel;
        applyTransform(currentActive);

        if (step.settled) {
          clearActive();
        } else {
          animFrameId.current = requestAnimationFrame(loop);
        }
      };

      animFrameId.current = requestAnimationFrame(loop);
    };

    const triggerRelease = () => {
      const active = activeRef.current;
      if (!active) return;
      active.rawDelta = 0;
      active.targetOffset = 0;
      active.isReleasing = true;
      if (Math.abs(active.offset) < 0.05) {
        clearActive();
      } else {
        startLoop();
      }
    };

    // Global Wheel Listener (Trackpads and Mouse Wheels)
    const handleGlobalWheel = (e: WheelEvent) => {
      if (motionDisabled) return;
      const targetEl = e.target as HTMLElement | null;
      if (!targetEl || targetEl.closest?.('[data-no-rubber-band]')) return;

      const isVerticalDominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
      const axis: 'y' | 'x' = isVerticalDominant ? 'y' : 'x';
      const rawAxisDelta = axis === 'y' ? e.deltaY : e.deltaX;
      if (Math.abs(rawAxisDelta) < 0.1) return;

      const now = performance.now();
      const isAlreadyActive =
        Boolean(activeRef.current &&
        activeRef.current.direction === axis &&
        Math.abs(activeRef.current.offset) > 0.05);

      // On stepped mouse wheels (discrete wheel clicks), pass through directly to native scrolling.
      // Synthetic rubber-band overscroll should never hijack discrete mouse wheel clicks,
      // which causes stutter, lag, impulse clamp stalls, and 95ms bounce locks.
      const isSteppedWheel = e.deltaMode !== 0 || (Math.abs(rawAxisDelta) >= 40 && Number.isInteger(rawAxisDelta));
      if (!isAlreadyActive && isSteppedWheel) {
        return;
      }

      // Fast-path: if wheel is continuing on the same container during in-bounds scroll, bypass DOM traversal
      if (
        !isAlreadyActive &&
        lastWheelTarget &&
        lastWheelContainer &&
        lastWheelAxis === axis &&
        now - lastWheelTimestamp < 400 &&
        (targetEl === lastWheelTarget || lastWheelContainer.contains(targetEl))
      ) {
        const isY = axis === 'y';
        const pos = isY ? lastWheelContainer.scrollTop : lastWheelContainer.scrollLeft;
        const max = isY
          ? lastWheelContainer.scrollHeight - lastWheelContainer.clientHeight
          : lastWheelContainer.scrollWidth - lastWheelContainer.clientWidth;
        const deltaSign = rawAxisDelta > 0 ? 1 : -1;
        const atEdge = (deltaSign < 0 && pos <= 1) || (deltaSign > 0 && pos >= max - 1);
        if (!atEdge) {
          lastWheelTimestamp = now;
          return; // Native in-bounds scrolling with 0 DOM reads & 0 layout reflows
        }
      }

      const isReversingFromEdge =
        isAlreadyActive && activeRef.current!.edgeSign * rawAxisDelta > 0;

      const resolved =
        isAlreadyActive && !isReversingFromEdge
          ? { container: activeRef.current!.container, canScrollNatively: false, edgeSign: activeRef.current!.edgeSign }
          : resolveScrollContainer(targetEl, axis, rawAxisDelta);
      if (!resolved) {
        if (isReversingFromEdge) {
          clearActive();
        }
        return;
      }

      const { container, canScrollNatively, edgeSign } = resolved;

      if (canScrollNatively) {
        lastWheelTarget = targetEl;
        lastWheelContainer = container;
        lastWheelAxis = axis;
        lastWheelTimestamp = now;
      } else {
        lastWheelTarget = null;
        lastWheelContainer = null;
      }

      let delta = rawAxisDelta;
      if (e.deltaMode === 1) delta *= 18;
      else if (e.deltaMode === 2) delta *= axis === 'y' ? container.clientHeight : container.clientWidth;

      const isAlreadyOverscrolling =
        activeRef.current &&
        activeRef.current.container === container &&
        activeRef.current.direction === axis &&
        Math.abs(activeRef.current.offset) > 0.05;

      // If already rubber-banding but user scrolls AWAY from the active edge and
      // the container can scroll natively, drop rubber-band immediately with zero lockout.
      if (isReversingFromEdge && canScrollNatively) {
        clearActive();
        return;
      }

      if (canScrollNatively && !isAlreadyOverscrolling) {
        return; // Allow native in-bounds scrolling
      }

      if (
        !activeRef.current ||
        activeRef.current.container !== container ||
        activeRef.current.direction !== axis
      ) {
        if (activeRef.current) {
          clearActive();
        }
        const transformTarget = resolveTransformTarget(container);
        activeRef.current = {
          container,
          target: transformTarget,
          direction: axis,
          edgeSign,
          rawDelta: 0,
          targetOffset: 0,
          offset: 0,
          velocity: 0,
          isReleasing: false,
        };
      }

      const active = activeRef.current;
      active.isReleasing = false;

      // Soft wheel gain with per-event impulse clamp so discrete wheel clicks glide rather than jump
      const scaledImpulse = Math.max(-52, Math.min(52, -delta * 0.45));
      const nextRaw = active.rawDelta + scaledImpulse;

      // Never allow opposite-direction wheel input to flip rubber-band past zero into the wrong side
      if ((active.edgeSign > 0 && nextRaw <= 0) || (active.edgeSign < 0 && nextRaw >= 0)) {
        active.rawDelta = 0;
        active.targetOffset = 0;
        active.isReleasing = true;
      } else {
        active.rawDelta = nextRaw;
        const dimension = axis === 'y' ? container.clientHeight : container.clientWidth;
        active.targetOffset = calculateRubberBandOffset(
          active.rawDelta,
          dimension,
          APPLE_RESISTANCE_COEFFICIENT,
          DEFAULT_APPLE_SPRING.maxBounce
        );
      }

      startLoop();

      // Debounce spring back when wheel ticks pause
      if (wheelTimeoutRef.current !== null) {
        window.clearTimeout(wheelTimeoutRef.current);
      }
      wheelTimeoutRef.current = window.setTimeout(() => {
        triggerRelease();
      }, 95);
    };

    // Global Touch Listeners (Mobile & Touch Devices)
    const handleGlobalTouchStart = (e: TouchEvent) => {
      if (motionDisabled) return;
      if (e.touches.length !== 1) return;
      const targetEl = e.target as HTMLElement | null;
      if (!targetEl || targetEl.closest?.('[data-no-rubber-band]')) {
        touchStartRef.current = null;
        cachedTouchContainer = null;
        return;
      }

      if (wheelTimeoutRef.current !== null) {
        window.clearTimeout(wheelTimeoutRef.current);
        wheelTimeoutRef.current = null;
      }
      stopLoop();
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        target: targetEl,
      };
      cachedTouchContainer = { y: null, x: null, resolvedY: false, resolvedX: false };
    };

    const handleGlobalTouchMove = (e: TouchEvent) => {
      if (motionDisabled) return;
      if (!touchStartRef.current) return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      const deltaX = touch.clientX - touchStartRef.current.x;
      const deltaY = touch.clientY - touchStartRef.current.y;

      const isVertical = Math.abs(deltaY) >= Math.abs(deltaX);
      const axis: 'y' | 'x' = isVertical ? 'y' : 'x';
      const touchDelta = axis === 'y' ? deltaY : deltaX;
      if (Math.abs(touchDelta) < 0.5) return;

      // Positive touchDelta drags content down/right (toward scrollTop = 0, so scroll direction is negative)
      const scrollDeltaSign = -touchDelta;

      // Fast-path: check cached touch container before walking ancestors
      if (cachedTouchContainer) {
        const hasCached = axis === 'y' ? cachedTouchContainer.resolvedY : cachedTouchContainer.resolvedX;
        const cachedEl = axis === 'y' ? cachedTouchContainer.y : cachedTouchContainer.x;
        if (hasCached) {
          if (!cachedEl) return;
          const isY = axis === 'y';
          const pos = isY ? cachedEl.scrollTop : cachedEl.scrollLeft;
          const max = isY
            ? cachedEl.scrollHeight - cachedEl.clientHeight
            : cachedEl.scrollWidth - cachedEl.clientWidth;
          const atEdge = (scrollDeltaSign < 0 && pos <= 1) || (scrollDeltaSign > 0 && pos >= max - 1);
          if (!atEdge) {
            if (activeRef.current && activeRef.current.direction === axis && activeRef.current.edgeSign * scrollDeltaSign > 0) {
              clearActive();
            }
            return; // Native in-bounds touch scrolling with zero DOM ancestor walk
          }
        }
      }

      const resolved = resolveScrollContainer(touchStartRef.current.target, axis, scrollDeltaSign);
      if (cachedTouchContainer) {
        if (axis === 'y') {
          cachedTouchContainer.y = resolved?.container ?? null;
          cachedTouchContainer.resolvedY = true;
        } else {
          cachedTouchContainer.x = resolved?.container ?? null;
          cachedTouchContainer.resolvedX = true;
        }
      }
      if (!resolved || resolved.canScrollNatively) {
        if (activeRef.current && activeRef.current.direction === axis && activeRef.current.edgeSign * scrollDeltaSign > 0) {
          clearActive();
        }
        return;
      }

      const { container, edgeSign } = resolved;

      if (
        !activeRef.current ||
        activeRef.current.container !== container ||
        activeRef.current.direction !== axis
      ) {
        if (activeRef.current) {
          clearActive();
        }
        const transformTarget = resolveTransformTarget(container);
        activeRef.current = {
          container,
          target: transformTarget,
          direction: axis,
          edgeSign,
          rawDelta: 0,
          targetOffset: 0,
          offset: 0,
          velocity: 0,
          isReleasing: false,
        };
      }

      const active = activeRef.current;
      active.isReleasing = false;
      active.rawDelta = touchDelta;

      const dimension = axis === 'y' ? container.clientHeight : container.clientWidth;
      const nextOffset = calculateRubberBandOffset(
        active.rawDelta,
        dimension,
        APPLE_RESISTANCE_COEFFICIENT,
        DEFAULT_APPLE_SPRING.maxBounce
      );
      active.targetOffset = nextOffset;
      active.offset = nextOffset;
      active.velocity = 0;

      applyTransform(active);
    };

    const handleGlobalTouchEnd = () => {
      touchStartRef.current = null;
      cachedTouchContainer = null;
      if (motionDisabled) {
        clearActive();
        return;
      }
      if (activeRef.current && Math.abs(activeRef.current.offset) > 0.05) {
        triggerRelease();
      } else if (activeRef.current) {
        clearActive();
      }
    };

    const unsubMotion = subscribeMotionTierChange((tier) => {
      motionDisabled = tier !== 'full';
      if (motionDisabled) {
        touchStartRef.current = null;
        cachedTouchContainer = null;
        clearActive();
      }
    });

    window.addEventListener('wheel', handleGlobalWheel, { passive: true });
    window.addEventListener('touchstart', handleGlobalTouchStart, { passive: true });
    window.addEventListener('touchmove', handleGlobalTouchMove, { passive: true });
    window.addEventListener('touchend', handleGlobalTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleGlobalTouchEnd, { passive: true });

    return () => {
      unsubMotion();
      window.removeEventListener('wheel', handleGlobalWheel);
      window.removeEventListener('touchstart', handleGlobalTouchStart);
      window.removeEventListener('touchmove', handleGlobalTouchMove);
      window.removeEventListener('touchend', handleGlobalTouchEnd);
      window.removeEventListener('touchcancel', handleGlobalTouchEnd);
      if (wheelTimeoutRef.current !== null) {
        window.clearTimeout(wheelTimeoutRef.current);
      }
      clearActive();
    };
  }, []);

  return <>{children}</>;
};
