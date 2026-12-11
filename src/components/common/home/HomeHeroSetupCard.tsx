import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { Spring, ZETA } from '../../../atrium/motion/spring';
import { motion } from '../../../atrium/motion/env';
import {
  CATEGORY_ACCENT_HEX,
  V7_DARK_GROUND,
} from '../../../guide/emblems/v7NativeEmblems';
import {
  atriumActions,
  openSettingsTabAction,
  shallowEqualObjects,
  useAtriumSelector,
} from '../../../services/store';
import type { BusinessCategory, HomeSetupProgress, HomeSetupStep } from '../../../types/index';
import { useTranslation } from '../../../utils/useTranslation';
import { checkReducedMotion } from '../../ui/kinetic/kineticMotion';
import { V7HeroSetupArtwork } from '../V7MembershipArtwork';
import { getHomeStrings } from './homeLocalization';

export type SetupCardMode = 'setup_steps' | 'celebration' | 'priority_fallback';

export interface HomeHeroSetupCardProps {
  category: BusinessCategory;
  progress: HomeSetupProgress;
  onStepAction?: (stepId: string) => boolean | void;
  className?: string;
}

const AUTO_SWIPE_INTERVAL_MS = 6000;
const SWIPE_COMMIT_PX = 42;
const SLIDE_DISTANCE_PX = 44;

function splitAccentHeadline(title: string): { prefix: string; accent: string } {
  const cleaned = title.trim();
  if (!cleaned) return { prefix: '', accent: '' };
  const parts = cleaned.split(/\s+/);
  if (parts.length <= 1) {
    return { prefix: '', accent: cleaned };
  }
  return {
    prefix: parts.slice(0, -1).join(' '),
    accent: parts[parts.length - 1],
  };
}

function resolveInitialStepIndex(steps: HomeSetupStep[]): number {
  if (!steps.length) return 0;
  const firstPending = steps.findIndex((s) => !s.completed);
  return firstPending >= 0 ? firstPending : 0;
}

export const HomeHeroSetupCard: React.FC<HomeHeroSetupCardProps> = ({
  category,
  progress,
  onStepAction,
  className = '',
}) => {
  const { language, isRtl } = useTranslation();
  const strings = getHomeStrings(language);

  const {
    businessId,
    branchId,
    motionTier,
    networkMode,
  } = useAtriumSelector(
    (s) => ({
      businessId: s.currentBusinessId || '',
      branchId: s.currentBranchId || '',
      motionTier: s.motionTier || 'full',
      networkMode: s.networkMode || 'online',
    }),
    shallowEqualObjects
  );

  const steps = progress.steps || [];
  const accentHex = CATEGORY_ACCENT_HEX[category] || '#F26B43';

  const mode: SetupCardMode =
    progress.isComplete && progress.isDismissed
      ? 'priority_fallback'
      : progress.isComplete || steps.length === 0
      ? 'celebration'
      : 'setup_steps';

  const scopeKey = `${businessId}:${branchId}:${category}:${steps.length}`;
  const prevScopeRef = useRef<string>(scopeKey);

  const [activeIndex, setActiveIndex] = useState<number>(() =>
    resolveInitialStepIndex(steps)
  );
  const [exitingState, setExitingState] = useState<{
    step: HomeSetupStep;
    index: number;
    dir: -1 | 1;
    key: number;
  } | null>(null);
  const [resetEpoch, setResetEpoch] = useState(0);

  // Auto-advance & idle states
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedInside, setIsFocusedInside] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isInViewport, setIsInViewport] = useState(true);
  const [isDocumentHidden, setIsDocumentHidden] = useState(
    () => typeof document !== 'undefined' && Boolean(document.hidden)
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const incomingRef = useRef<HTMLDivElement | null>(null);
  const exitingRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const transitionSeqRef = useRef(0);
  const activeSlideDirRef = useRef<-1 | 1>(1);
  const prevActiveCompletedRef = useRef<boolean | null>(null);

  const safeIndex = steps.length > 0 ? Math.min(activeIndex, steps.length - 1) : 0;
  const activeStep = steps[safeIndex];

  const isReducedMotion = useCallback(() => {
    return motionTier === 'off' || motion.reduced || checkReducedMotion();
  }, [motionTier]);

  const cancelSlideRaf = useCallback(() => {
    if (rafRef.current !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // Reset active step to first incomplete when business/branch/category/step-count changes
  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      cancelSlideRaf();
      setExitingState(null);
      setActiveIndex(resolveInitialStepIndex(steps));
      setResetEpoch((n) => n + 1);
      prevActiveCompletedRef.current = null;
    }
  }, [scopeKey, steps, cancelSlideRaf]);

  const goToStep = useCallback(
    (targetIdx: number, visualDir: -1 | 1, manual = true) => {
      if (steps.length <= 1 || mode !== 'setup_steps') return;
      const normalized = ((targetIdx % steps.length) + steps.length) % steps.length;
      if (normalized === safeIndex) return;

      const currentStep = steps[safeIndex];
      activeSlideDirRef.current = visualDir;
      if (currentStep && !isReducedMotion()) {
        transitionSeqRef.current += 1;
        setExitingState({
          step: currentStep,
          index: safeIndex,
          dir: visualDir,
          key: transitionSeqRef.current,
        });
      } else {
        setExitingState(null);
      }

      setActiveIndex(normalized);
      if (manual) {
        setResetEpoch((n) => n + 1);
      }
    },
    [steps, mode, safeIndex, isReducedMotion]
  );

  // If currently focused step transitions from incomplete -> complete live, advance smoothly
  useEffect(() => {
    if (mode !== 'setup_steps' || !activeStep) {
      prevActiveCompletedRef.current = null;
      return;
    }
    const wasCompleted = prevActiveCompletedRef.current;
    prevActiveCompletedRef.current = activeStep.completed;
    if (wasCompleted === false && activeStep.completed && steps.length > 1) {
      const nextPending = steps.findIndex((s, i) => i !== safeIndex && !s.completed);
      if (nextPending >= 0) {
        goToStep(nextPending, isRtl ? -1 : 1, false);
      }
    }
  }, [activeStep, mode, steps, safeIndex, goToStep, isRtl]);

  // Run GPU-composited Atrium Spring cross-slide when step changes
  useEffect(() => {
    const incomingEl = incomingRef.current;
    if (!incomingEl) return;

    if (!exitingState || isReducedMotion()) {
      incomingEl.style.transform = 'translate3d(0px, 0px, 0px)';
      incomingEl.style.opacity = '1';
      if (exitingState) {
        setExitingState(null);
      }
      return;
    }

    cancelSlideRaf();
    const spring = new Spring(0, 260, ZETA);
    spring.t = 1;
    const dir = activeSlideDirRef.current;
    let lastTime = performance.now();

    const applyProgress = (val: number) => {
      const p = Math.max(0, Math.min(1.08, val));
      const pOp = Math.max(0, Math.min(1, val));
      const inX = (1 - p) * SLIDE_DISTANCE_PX * dir;
      incomingEl.style.transform = `translate3d(${inX.toFixed(2)}px, 0px, 0px)`;
      incomingEl.style.opacity = String(pOp.toFixed(3));

      const exitEl = exitingRef.current;
      if (exitEl) {
        const outX = -p * SLIDE_DISTANCE_PX * dir;
        const outOp = Math.max(0, 1 - pOp * 1.2);
        exitEl.style.transform = `translate3d(${outX.toFixed(2)}px, 0px, 0px)`;
        exitEl.style.opacity = String(outOp.toFixed(3));
      }
    };

    applyProgress(0);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      spring.step(dt);
      applyProgress(spring.x);

      if (spring.calm(0.004, 0.02)) {
        incomingEl.style.transform = 'translate3d(0px, 0px, 0px)';
        incomingEl.style.opacity = '1';
        rafRef.current = null;
        setExitingState(null);
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return cancelSlideRaf;
  }, [safeIndex, exitingState, isReducedMotion, cancelSlideRaf]);

  // Viewport & tab visibility tracking to pause background work cleanly
  useEffect(() => {
    const node = rootRef.current;
    let observer: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setIsInViewport(entry.isIntersecting);
          }
        },
        { threshold: 0.1 }
      );
      observer.observe(node);
    }

    const handleVisibility = () => {
      setIsDocumentHidden(Boolean(document.hidden));
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      observer?.disconnect();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, []);

  const isAutoPaused =
    isHovered ||
    isFocusedInside ||
    isDragging ||
    !isInViewport ||
    isDocumentHidden ||
    isReducedMotion();

  // 6-second auto-swipe interval
  useEffect(() => {
    if (mode !== 'setup_steps' || steps.length <= 1 || isAutoPaused) {
      return;
    }
    const timer = window.setInterval(() => {
      goToStep(safeIndex + 1, isRtl ? -1 : 1, false);
    }, AUTO_SWIPE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [mode, steps.length, isAutoPaused, safeIndex, goToStep, isRtl, resetEpoch]);

  // Pointer/touch swipe gesture on the stage
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastDx: number;
  }>({
    active: false,
    moved: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastDx: 0,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'setup_steps' || steps.length <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, [data-no-drag]')) return;

    dragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      d.moved = true;
      setIsDragging(true);
    }
    if (d.moved) {
      d.lastDx = dx;
      if (incomingRef.current && !isReducedMotion()) {
        incomingRef.current.style.transition = 'none';
        incomingRef.current.style.transform = `translate3d(${(dx * 0.35).toFixed(1)}px, 0px, 0px)`;
      }
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const dx = d.moved ? d.lastDx : 0;
    const wasMoved = d.moved;
    d.active = false;
    d.moved = false;
    setIsDragging(false);

    if (!wasMoved) return;

    if (Math.abs(dx) >= SWIPE_COMMIT_PX) {
      const draggedLeft = dx < 0;
      const stepDelta = isRtl ? (draggedLeft ? -1 : 1) : draggedLeft ? 1 : -1;
      const visualDir: -1 | 1 = draggedLeft ? 1 : -1;
      goToStep(safeIndex + stepDelta, visualDir, true);
    } else if (incomingRef.current) {
      incomingRef.current.style.transition = isReducedMotion()
        ? 'none'
        : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)';
      incomingRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  };

  const handleStepClick = (step: HomeSetupStep) => {
    if (onStepAction && onStepAction(step.id) === true) {
      return;
    }
    openSettingsTabAction(step.targetTab, step.targetSection ?? null);
  };

  const handleEdgeNav = (edge: 'left' | 'right') => {
    if (steps.length <= 1) return;
    if (edge === 'left') {
      goToStep(isRtl ? safeIndex + 1 : safeIndex - 1, -1, true);
    } else {
      goToStep(isRtl ? safeIndex - 1 : safeIndex + 1, 1, true);
    }
  };

  if (mode === 'priority_fallback') {
    return null;
  }

  const rootTestProps =
    mode === 'celebration'
      ? { 'data-testid': 'home-setup-banner-complete' }
      : { 'data-testid': 'home-row-setup' };

  const leftButtonIsNext = isRtl;
  const leftLabel = leftButtonIsNext ? strings.setupNextStep : strings.setupPrevStep;
  const rightLabel = leftButtonIsNext ? strings.setupPrevStep : strings.setupNextStep;
  const leftAria = leftButtonIsNext ? strings.setupNextStepAria : strings.setupPrevStepAria;
  const rightAria = leftButtonIsNext ? strings.setupPrevStepAria : strings.setupNextStepAria;

  const celebrationParts = splitAccentHeadline(strings.setupCelebrationHeadline);

  const renderStepSlide = (
    step: HomeSetupStep,
    stepIdx: number,
    isInteractiveSlide: boolean
  ) => {
    const parts = splitAccentHeadline(step.title);
    return (
      <div className="flex flex-col items-center text-center w-full max-w-[44ch] mx-auto">
        <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.08em] uppercase text-[#CFC6BC] mb-2">
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: step.completed ? '#5CC279' : accentHex }}
          />
          <span>
            {step.completed ? strings.setupConfiguredBadge : strings.setupActionNeededBadge}
          </span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span className="tabular-nums text-[#9B9085]">
            {stepIdx + 1}/{steps.length}
          </span>
        </div>

        <h3
          style={{
            fontFamily: isRtl
              ? "'Cairo', 'Barlow Condensed', sans-serif"
              : "'Barlow Condensed', 'Inter', sans-serif",
            textWrap: 'balance',
          }}
          className="text-[22px] sm:text-[34px] font-bold leading-[1.04] rtl:leading-[1.22] tracking-[0.02em] ltr:uppercase text-[#FBF8F5]"
        >
          {parts.prefix ? <span>{parts.prefix} </span> : null}
          <span style={{ color: accentHex }}>{parts.accent}</span>
        </h3>

        <p className="mt-2 text-[13.5px] leading-[1.45] text-[#CFC6BC] max-w-[38ch] line-clamp-1">
          {step.description}
        </p>

        <div className="mt-5 flex items-center justify-center">
          <button
            type="button"
            data-no-liquid="true"
            data-no-drag="true"
            data-sound="select"
            tabIndex={isInteractiveSlide ? 0 : -1}
            aria-hidden={!isInteractiveSlide}
            data-testid={isInteractiveSlide ? `home-setup-step-${step.id}` : undefined}
            onClick={isInteractiveSlide ? () => handleStepClick(step) : undefined}
            style={{
              backgroundColor: '#FBF8F5',
              color: V7_DARK_GROUND,
              boxShadow: `0 0 32px -4px ${accentHex}85, 0 12px 26px -10px rgba(0, 0, 0, 0.85)`,
            }}
            className="min-h-[44px] px-7 py-2.5 rounded-full text-[14px] font-semibold tracking-[0.01em] inline-flex items-center justify-center gap-2 cursor-pointer transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
          >
            <span>{step.actionLabel}</span>
            <ArrowUpRight
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="rtl:-scale-x-100 shrink-0"
              style={{ color: V7_DARK_GROUND }}
            />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label={strings.setupCarouselAria}
      data-guide-target="home-setup-pod"
      data-no-edge-nav="true"
      data-surface="dark"
      data-sq="panel"
      data-sq-border="solid"
      {...rootTestProps}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocusedInside(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusedInside(false);
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerDrag}
      onPointerCancel={finishPointerDrag}
      style={
        {
          backgroundColor: V7_DARK_GROUND,
          '--sq-stroke': 'rgba(251, 248, 245, 0.14)',
          '--app': V7_DARK_GROUND,
        } as React.CSSProperties
      }
      className={`relative h-full min-h-[300px] sm:min-h-[310px] rounded-[var(--r-panel,28px)] sq-elev-card overflow-hidden flex flex-col justify-between text-[#FBF8F5] select-none touch-pan-y shadow-[0_18px_42px_-24px_rgba(0,0,0,0.65)] ${className}`}
    >
      {/* Single Memoized Static Full-Bleed V7 Obsidian Backdrop */}
      <V7HeroSetupArtwork
        category={category}
        completedCount={progress.completedCount}
        totalCount={progress.totalCount}
        isRtl={isRtl}
        isCelebration={mode === 'celebration'}
        className="absolute inset-0 w-full h-full z-0"
      />

      {networkMode === 'force_skeleton' ? (
        <div className="relative z-10 flex-1 p-6 flex flex-col justify-between animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-24 rounded bg-white/10" />
            <div className="flex items-center gap-1.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-1.5 w-6 rounded-full bg-white/10" />
              ))}
            </div>
            <div className="w-10 h-10 rounded-full bg-white/10" />
          </div>
          <div className="my-auto flex flex-col items-center gap-3">
            <div className="h-8 w-52 rounded bg-white/12" />
            <div className="h-4 w-64 rounded bg-white/8" />
            <div className="mt-3 h-11 w-40 rounded-full bg-white/18" />
          </div>
          <div className="h-2" />
        </div>
      ) : (
        <>
          {/* Top HUD: Progress Fraction · Interactive Step Segments · Settings Action */}
          <div className="relative z-20 px-4 sm:px-6 pt-4 sm:pt-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-1">
            <div className="flex items-center gap-2 shrink-0 whitespace-nowrap text-[12px] font-semibold tracking-[0.04em] text-[#CFC6BC] tabular-nums">
              {mode === 'celebration' ? (
                <CheckCircle2
                  size={16}
                  strokeWidth={2.2}
                  data-icon-role="status-check"
                  aria-hidden="true"
                  style={{ color: '#5CC279' }}
                />
              ) : (
                <Sparkles
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  style={{ color: accentHex }}
                />
              )}
              <span className="text-[#FBF8F5]">
                {progress.completedCount}/{progress.totalCount}
              </span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span>{progress.percent}%</span>
            </div>

            {mode === 'setup_steps' && steps.length > 0 && (
              <div
                role="tablist"
                aria-label={strings.setupPodTitle}
                className="order-3 basis-full sm:order-none sm:basis-auto flex items-center justify-center"
              >
                {steps.map((step, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`${idx + 1}. ${step.title}`}
                      data-no-liquid="true"
                      data-no-drag="true"
                      onClick={() => {
                        const dir: -1 | 1 =
                          idx > safeIndex
                            ? isRtl
                              ? -1
                              : 1
                            : isRtl
                            ? 1
                            : -1;
                        goToStep(idx, dir, true);
                      }}
                      className="min-h-[40px] px-1 flex items-center justify-center cursor-pointer group/seg focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2 rounded"
                    >
                      <span
                        className="block h-[4px] rounded-full transition-all duration-200"
                        style={{
                          width: isCurrent ? '26px' : '16px',
                          backgroundColor: isCurrent
                            ? '#FBF8F5'
                            : step.completed
                            ? accentHex
                            : 'rgba(251, 248, 245, 0.24)',
                          opacity: isCurrent ? 1 : step.completed ? 0.85 : 0.7,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              data-no-liquid="true"
              data-no-drag="true"
              aria-label={strings.setupSettingsAria}
              title={strings.setupEditInSettings}
              onClick={() => openSettingsTabAction('business_fiscal')}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.14] text-[#CFC6BC] hover:text-[#FBF8F5] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
            >
              <Settings size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {/* Center Stage: Single-Step Carousel or 5/5 Celebration */}
          {mode === 'celebration' ? (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 sm:px-10 py-5">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.08em] uppercase text-[#5CC279] mb-2">
                <CheckCircle2
                  size={16}
                  strokeWidth={2.2}
                  data-icon-role="status-check"
                  aria-hidden="true"
                />
                <span className="tabular-nums">
                  {progress.completedCount}/{progress.totalCount} · 100%
                </span>
              </div>

              <h3
                style={{
                  fontFamily: isRtl
                    ? "'Cairo', 'Barlow Condensed', sans-serif"
                    : "'Barlow Condensed', 'Inter', sans-serif",
                  textWrap: 'balance',
                }}
                className="text-[30px] sm:text-[36px] font-bold leading-[1.02] rtl:leading-[1.2] tracking-[0.02em] ltr:uppercase text-[#FBF8F5]"
              >
                {celebrationParts.prefix ? (
                  <span>{celebrationParts.prefix} </span>
                ) : null}
                <span style={{ color: accentHex }}>{celebrationParts.accent}</span>
              </h3>

              <p className="mt-2 text-[13.5px] leading-[1.45] text-[#CFC6BC] max-w-[38ch] line-clamp-1">
                {strings.setupCelebrationSubtitle}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-no-liquid="true"
                  data-no-drag="true"
                  data-sound="select"
                  onClick={() => openSettingsTabAction('business_fiscal')}
                  style={{
                    backgroundColor: '#FBF8F5',
                    color: V7_DARK_GROUND,
                    boxShadow: `0 0 32px -4px ${accentHex}85, 0 12px 26px -10px rgba(0, 0, 0, 0.85)`,
                  }}
                  className="min-h-[44px] px-6 py-2.5 rounded-full text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
                >
                  <Settings
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    style={{ color: V7_DARK_GROUND }}
                  />
                  <span>{strings.setupEditInSettings}</span>
                </button>

                <button
                  type="button"
                  data-no-liquid="true"
                  data-no-drag="true"
                  data-testid="home-setup-dismiss-btn"
                  onClick={() => atriumActions.dismissSetupBanner()}
                  className="min-h-[40px] px-4 py-2 rounded-full text-[13px] font-medium text-[#CFC6BC] hover:text-[#FBF8F5] bg-white/[0.06] hover:bg-white/[0.12] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                  <span>{strings.setupDismiss}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative z-10 flex-1 flex items-center justify-center px-12 sm:px-14 pb-6 pt-2 overflow-hidden">
              {exitingState && (
                <div
                  key={`exit-${exitingState.key}`}
                  ref={exitingRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-12 sm:inset-x-14 flex items-center justify-center will-change-transform"
                >
                  {renderStepSlide(exitingState.step, exitingState.index, false)}
                </div>
              )}

              {activeStep && (
                <div
                  ref={incomingRef}
                  className="w-full flex items-center justify-center will-change-transform"
                >
                  {renderStepSlide(activeStep, safeIndex, true)}
                </div>
              )}
            </div>
          )}

          {/* Branded Horizontal Edge Scroll Buttons (.atr-edge-fab) */}
          {mode === 'setup_steps' && steps.length > 1 && (
            <>
              <div dir="ltr" className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex items-center justify-start">
                <button
                  type="button"
                  className="atr-edge-fab"
                  data-edge-nav="left"
                  data-visible="true"
                  data-no-liquid="true"
                  data-no-drag="true"
                  aria-label={leftAria}
                  title={leftAria}
                  onClick={() => handleEdgeNav('left')}
                >
                  <span className="atr-edge-fab-ico" aria-hidden="true">
                    <ChevronLeft size={16} strokeWidth={2} />
                  </span>
                  <span className="atr-edge-fab-lab" dir="auto">
                    {leftLabel}
                  </span>
                </button>
              </div>

              <div dir="ltr" className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex items-center justify-end">
                <button
                  type="button"
                  className="atr-edge-fab"
                  data-edge-nav="right"
                  data-visible="true"
                  data-no-liquid="true"
                  data-no-drag="true"
                  aria-label={rightAria}
                  title={rightAria}
                  onClick={() => handleEdgeNav('right')}
                >
                  <span className="atr-edge-fab-ico" aria-hidden="true">
                    <ChevronRight size={16} strokeWidth={2} />
                  </span>
                  <span className="atr-edge-fab-lab" dir="auto">
                    {rightLabel}
                  </span>
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
