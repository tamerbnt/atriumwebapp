import React, { useEffect, useRef, useState } from 'react';
import { getAppliedMotionTier } from '../../utils/motionCoordinator';
import { setMotionGovernorPaused } from '../../atrium/motion';
import {
  BRAND_COLORS,
  LOCKUP_METRICS,
  MARK_DIAMOND,
  MARK_PETALS,
  WORDMARK_LETTERS,
  WORDMARK_ORDER,
} from '../../atrium/components/Logo/atriumBrandData';

declare global {
  interface Window {
    AtriumIntro?: {
      play: () => void;
      skip: () => void;
      seek: (t: number) => void;
    };
    ready?: boolean;
  }
}

interface AtriumIntroOverlayProps {
  onComplete?: () => void;
  /** Called near the end of the intro (or on Skip) to trigger a custom curtain over the intro */
  onStartTransition?: () => void;
  /** Called when the seamless cross-dissolve & logo flight begin so the host can reveal underlying content */
  onRevealStart?: () => void;
  forcePlay?: boolean;
}

const PETAL_VECTORS: ReadonlyArray<{
  dx: number;
  dy: number;
  radialDeg: number;
}> = [
  { dx: 1, dy: -1, radialDeg: -45 }, // top-right
  { dx: 1, dy: 1, radialDeg: 45 }, // bottom-right
  { dx: -1, dy: 1, radialDeg: 135 }, // bottom-left
  { dx: -1, dy: -1, radialDeg: -135 }, // top-left
];

const GLYPH_ANCHOR_X: Record<'a' | 't' | 'r' | 'i' | 'u' | 'm', number> = {
  a: 1106,
  t: 1496,
  r: 1779,
  i: 2023,
  u: 2336,
  m: 2929,
};

// Focused, architectural pacing: ~1.95s bloom + brief hold directly on Atrium's real palette,
// followed by a 680ms silky FLIP glide straight into the top-center auth logo anchor.
const PACE = 1.05;
const TRAVEL_TRIGGER_SEC = 1.95;
const FLIGHT_DURATION_MS = 680;
const BG_DISSOLVE_MS = 620;
const HANDOFF_SWAP_FADE_MS = 180;
const HANDOFF_CROSSFADE_LEAD_MS = 60;
const INTRO_ATTR = 'data-atrium-intro';
const INK_HEX = '#14110F';

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const silkEase = (u: number): number => {
  const x = clamp01(u);
  const smoother = x * x * x * (x * (x * 6 - 15) + 10);
  const quint = 1 - Math.pow(1 - x, 4.2);
  return lerp(smoother, quint, 0.52);
};

const organicSpring = (u: number, damping = 6.6, freq = 4.5): number => {
  const x = clamp01(u);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const raw =
    1 -
    Math.exp(-damping * x) *
      (Math.cos(freq * x) + (damping / freq) * 0.2 * Math.sin(freq * x));
  const endVal =
    1 -
    Math.exp(-damping) *
      (Math.cos(freq) + (damping / freq) * 0.2 * Math.sin(freq));
  return raw / endVal;
};

const bellPulse = (t: number, center: number, width: number): number => {
  const d = (t - center) / width;
  return Math.exp(-d * d);
};

const getSkipLabel = (): string => {
  if (typeof document === 'undefined') return 'Skip';
  const lang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
  if (lang.startsWith('ar') || document.documentElement.getAttribute('dir') === 'rtl') return 'تخطي';
  if (lang.startsWith('fr')) return 'Passer';
  return 'Skip';
};

/** Locate the currently visible Login / Sign-up / Returning top-center logo SVG for pixel-accurate FLIP flight */
const findVisibleAuthLogoSvg = (): SVGSVGElement | null => {
  if (typeof document === 'undefined') return null;
  const anchors = document.querySelectorAll<HTMLElement>('[data-auth-logo-anchor="true"]');
  for (let i = 0; i < anchors.length; i++) {
    const anchor = anchors[i];
    const cs = window.getComputedStyle(anchor);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const svg = anchor.querySelector('svg');
    if (!svg) continue;
    const rect = svg.getBoundingClientRect();
    if (rect.width >= 20 && rect.height >= 8) {
      return svg;
    }
  }
  return null;
};

export const AtriumIntroOverlay: React.FC<AtriumIntroOverlayProps> = ({
  onComplete,
  onStartTransition,
  onRevealStart,
  forcePlay = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const silkMeshRef = useRef<HTMLDivElement>(null);
  const warmBreathRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const lockupRef = useRef<SVGGElement>(null);
  const effectsGroupRef = useRef<SVGGElement>(null);
  const markGroupRef = useRef<SVGGElement>(null);
  const markAuraRef = useRef<SVGCircleElement>(null);
  const igniteRingRef = useRef<SVGCircleElement>(null);
  const petalRefs = useRef<Array<SVGGElement | null>>([null, null, null, null]);
  const centerDiamondRef = useRef<SVGGElement>(null);
  const letterRefs = useRef<Array<SVGGElement | null>>([null, null, null, null, null, null]);
  const iDotRef = useRef<SVGGElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onStartTransitionRef = useRef(onStartTransition);
  onStartTransitionRef.current = onStartTransition;
  const onRevealStartRef = useRef(onRevealStart);
  onRevealStartRef.current = onRevealStart;

  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [skipLabel] = useState<string>(() => getSkipLabel());

  useEffect(() => {
    const clearIntroAttr = () => {
      try {
        document.documentElement.removeAttribute(INTRO_ATTR);
      } catch {
        // ignore
      }
    };

    if (!forcePlay) {
      let skipOnce = false;
      try {
        const isOnceParam = /[?&]once=1/.test(window.location.search);
        const isAlreadySeen = sessionStorage.getItem('atrium-intro-seen') === '1';
        skipOnce = isOnceParam && isAlreadySeen;
      } catch {
        skipOnce = false;
      }

      if (skipOnce) {
        clearIntroAttr();
        setIsVisible(false);
        try {
          document.dispatchEvent(new CustomEvent('atrium:introcomplete'));
        } catch (err) {
          console.warn('[AtriumIntroOverlay] Failed to dispatch introcomplete event:', err);
        }
        onCompleteRef.current?.();
        return;
      }
    }

    const intro = containerRef.current;
    const backdrop = backdropRef.current;
    const stage = stageRef.current;
    const svg = svgRef.current;
    const skipBtn = skipRef.current;

    if (!intro) {
      clearIntroAttr();
      try {
        sessionStorage.setItem('atrium-intro-seen', '1');
      } catch (err) {
        console.warn('[AtriumIntroOverlay] Failed to store intro marker:', err);
      }
      document.dispatchEvent(new CustomEvent('atrium:introcomplete'));
      onCompleteRef.current?.();
      return;
    }

    // Hold underlying auth elements poised slightly below resting position until handoff
    try {
      document.documentElement.setAttribute(INTRO_ATTR, 'playing');
    } catch {
      // ignore
    }

    setMotionGovernorPaused(true);

    const { markCenter } = LOCKUP_METRICS.horizontal;
    const VIEWBOX_CENTER_X = 61 + 3212 / 2; // 1667
    const CENTER_OFFSET_X = VIEWBOX_CENTER_X - markCenter[0]; // 1293.5

    let phase: 'idle' | 'run' | 'handing_off' | 'travel' | 'done' = 'idle';
    let t0 = 0;
    let raf = 0;
    let flightAnim: Animation | null = null;
    const timeouts: number[] = [];
    let transitionTriggered = false;

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timeouts.push(id);
      return id;
    };

    /**
     * Single cohesive brand world from frame 0:
     * Gallery white #FFFFFF + warm cream/vermilion ignition -> Atrium oxblood/vermilion silk corner drapes.
     * Beat 1: Core vermilion diamond ignites with one whisper-thin ring.
     * Beat 2: Four architectural ink petals unfold smoothly outward.
     * Beat 3: Mark glides left while lowercase 'atrium' rises vertically into lockup.
     * Beat 4: Sympathetic vermilion 'i' diamond lands, brief serene hold.
     */
    function render(rawT: number) {
      const clampedT = Math.min(TRAVEL_TRIGGER_SEC, Math.max(0, rawT));
      const t = clampedT / PACE;

      const silkInU = silkEase((t - 0.14) / 1.38);
      const breathEnv = Math.sin(Math.PI * clamp01(t / 1.35));

      if (silkMeshRef.current) {
        const silkScale = lerp(1.06, 1.0, silkInU);
        silkMeshRef.current.style.opacity = clamp01(silkInU).toFixed(3);
        silkMeshRef.current.style.transform = `scale3d(${silkScale.toFixed(4)}, ${silkScale.toFixed(4)}, 1)`;
      }

      if (warmBreathRef.current) {
        const scale = lerp(0.84, 1.18, silkEase(t / 1.25));
        const op = clamp01(breathEnv * 0.42 * (1 - silkEase((t - 0.9) / 0.6)));
        warmBreathRef.current.style.opacity = op.toFixed(3);
        warmBreathRef.current.style.transform = `scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1)`;
      }

      if (skipBtn) {
        const ctlFade = clamp01(1 - silkEase((t - 1.56) / 0.28));
        skipBtn.style.opacity = ctlFade.toFixed(3);
      }

      // Beat 3 overlap: Mark glides cleanly from viewport center to lockup left
      const glideU = silkEase((t - 0.56) / 0.58);
      const markTx = CENTER_OFFSET_X * (1 - glideU);
      const markScale = lerp(1.34, 1.0, glideU);
      const currentMarkX = markCenter[0] + markTx;
      const currentMarkY = markCenter[1];

      if (markGroupRef.current) {
        markGroupRef.current.setAttribute(
          'transform',
          `translate(${currentMarkX.toFixed(2)} ${currentMarkY.toFixed(2)}) scale(${markScale.toFixed(4)})`
        );
      }

      if (markAuraRef.current) {
        const coreGlow =
          0.32 * bellPulse(t, 0.22, 0.24) * (1 - silkEase((t - 0.85) / 0.55));
        markAuraRef.current.setAttribute('opacity', clamp01(coreGlow).toFixed(3));
      }

      if (igniteRingRef.current) {
        const uR = clamp01((t - 0.04) / 0.96);
        const eR = silkEase(uR);
        const scale = lerp(1, 1280 / 70, eR);
        const op = uR > 0 && uR < 1 ? Math.sin(Math.PI * Math.pow(uR, 0.72)) * 0.22 : 0;
        igniteRingRef.current.style.transform = `translate3d(${markTx.toFixed(2)}px, 0px, 0px) scale(${scale.toFixed(4)})`;
        igniteRingRef.current.style.opacity = op.toFixed(3);
      }

      // Beat 1: Center vermilion diamond
      const diamondAppear = organicSpring(t / 0.36, 6.2, 5.0);
      const diamondAlpha = clamp01(t / 0.11);
      const diamondScale =
        lerp(0.28, 1.0, diamondAppear) * (1 + 0.045 * bellPulse(t, 1.24, 0.12));
      const diamondRot = -22 * (1 - silkEase(t / 0.34));

      if (centerDiamondRef.current) {
        centerDiamondRef.current.setAttribute('opacity', diamondAlpha.toFixed(3));
        centerDiamondRef.current.setAttribute(
          'transform',
          `rotate(${diamondRot.toFixed(2)}) scale(${Math.max(0.01, diamondScale).toFixed(4)})`
        );
      }

      // Beat 2: 4 petals unfold outward along quiet orbital arcs
      for (let i = 0; i < 4; i++) {
        const el = petalRefs.current[i];
        if (!el) continue;
        const vec = PETAL_VECTORS[i];
        const startT = 0.14 + i * 0.032;
        const uRaw = clamp01((t - startT) / 0.5);
        const uSpring = organicSpring(uRaw, 6.8, 4.8);
        const uArc = silkEase(uRaw);
        const petalAlpha = clamp01((t - startT) / 0.15);

        const radialDist = -104 * (1 - uSpring);
        const swirlMag = 20 * Math.sin(Math.PI * uArc) * (1 - uArc);
        const tx = vec.dx * radialDist - vec.dy * swirlMag;
        const ty = vec.dy * radialDist + vec.dx * swirlMag;
        const pScale = lerp(0.42, 1.0, uSpring);
        const pRot = -10 * (1 - uArc);

        el.setAttribute('opacity', petalAlpha.toFixed(3));
        el.setAttribute(
          'transform',
          `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${pRot.toFixed(2)}) scale(${pScale.toFixed(4)})`
        );
      }

      // Beat 3: Wordmark rises purely vertically like machined typography (no diagonal drift)
      WORDMARK_ORDER.forEach((ch, idx) => {
        const el = letterRefs.current[idx];
        if (!el) return;
        const startT = 0.68 + idx * 0.032;
        const uRaw = clamp01((t - startT) / 0.44);
        const uEase = silkEase(uRaw);
        const alpha = clamp01((t - startT) / 0.18);

        const dy = 20 * (1 - uEase);
        const scaleY = lerp(0.94, 1.0, uEase);
        const ax = GLYPH_ANCHOR_X[ch];
        const ay = 581;

        el.setAttribute('opacity', alpha.toFixed(3));
        el.setAttribute(
          'transform',
          `translate(${ax.toFixed(2)} ${(dy + ay).toFixed(2)}) scale(1 ${scaleY.toFixed(4)}) translate(${(-ax).toFixed(2)} ${(-ay).toFixed(2)})`
        );
      });

      // Beat 4: Sympathetic vermilion 'i' diamond dot settles cleanly
      if (iDotRef.current) {
        const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;
        const startT = 0.84;
        const uRaw = clamp01((t - startT) / 0.42);
        const uSpring = organicSpring(uRaw, 6.2, 5.0);
        const alpha = clamp01((t - startT) / 0.14);

        const arcLift = -32 * (1 - uSpring);
        const dotRot = -22 * (1 - silkEase(uRaw));
        const dotScale =
          iDotScale * lerp(0.32, 1.0, uSpring) * (1 + 0.05 * bellPulse(t, 1.24, 0.12));

        iDotRef.current.setAttribute('opacity', alpha.toFixed(3));
        iDotRef.current.setAttribute(
          'transform',
          `translate(${iDotCenter[0]} ${(iDotCenter[1] + arcLift).toFixed(2)}) rotate(${dotRot.toFixed(2)}) scale(${Math.max(0.01, dotScale).toFixed(4)})`
        );
      }

      if (lockupRef.current) {
        const settleZoom = lerp(0.988, 1.0, silkEase(t / 1.2));
        lockupRef.current.setAttribute(
          'transform',
          `translate(${VIEWBOX_CENTER_X} 381.5) scale(${settleZoom.toFixed(4)}) translate(${-VIEWBOX_CENTER_X} -381.5)`
        );
      }
    }

    const safetyTimeout = schedule(() => {
      if (phase === 'run') {
        triggerHandoffOrFinish();
      } else if (phase === 'handing_off' || phase === 'travel') {
        completeIntroNow();
      }
    }, 5400);

    const isInstantMode = () => {
      if (typeof document !== 'undefined') {
        const attr = document.documentElement.getAttribute('data-atr-motion');
        if (attr) return attr === 'off';
      }
      return getAppliedMotionTier() === 'off';
    };

    const isReducedOrLite = () => {
      if (typeof document !== 'undefined') {
        const attr = document.documentElement.getAttribute('data-atr-motion');
        if (attr === 'lite' || attr === 'off') return true;
        if (attr === 'full') return false;
      }
      return (
        getAppliedMotionTier() !== 'full' ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      );
    };

    function completeIntroNow() {
      if (phase === 'done') return;
      phase = 'done';
      if (intro) intro.style.display = 'none';
      const instant = isInstantMode();
      try {
        if (instant) {
          document.documentElement.removeAttribute(INTRO_ATTR);
        } else {
          document.documentElement.setAttribute(INTRO_ATTR, 'settled');
        }
      } catch {
        // ignore
      }
      try {
        sessionStorage.setItem('atrium-intro-seen', '1');
      } catch (err) {
        console.warn('[AtriumIntroOverlay] Failed to store intro marker:', err);
      }
      try {
        document.dispatchEvent(new CustomEvent('atrium:introcomplete'));
      } catch (err) {
        console.warn('[AtriumIntroOverlay] Failed to dispatch introcomplete event:', err);
      }
      setIsVisible(false);
      onCompleteRef.current?.();
    }

    function triggerHandoffOrFinish() {
      if (onStartTransitionRef.current) {
        if (transitionTriggered) return;
        transitionTriggered = true;
        phase = 'handing_off';
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        onStartTransitionRef.current();
        return;
      }
      startLogoFlightReveal();
    }

    /**
     * Act 2: Shared-element FLIP flight of the centered Atrium lockup directly into
     * the top-center auth logo anchor while the intro backdrop dissolves onto the live
     * ThermalGradientCanvas and the auth stage lifts gently into rest.
     */
    function startLogoFlightReveal() {
      if (phase !== 'run' && phase !== 'idle') return;
      phase = 'travel';
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }

      render(TRAVEL_TRIGGER_SEC);

      if (isInstantMode()) {
        onRevealStartRef.current?.();
        completeIntroNow();
        return;
      }

      if (effectsGroupRef.current) {
        effectsGroupRef.current.style.transition = 'opacity 180ms cubic-bezier(0.22, 1, 0.36, 1)';
        effectsGroupRef.current.style.opacity = '0';
      }
      if (skipBtn) {
        skipBtn.style.opacity = '0';
        skipBtn.style.pointerEvents = 'none';
      }

      onRevealStartRef.current?.();

      try {
        document.documentElement.setAttribute(INTRO_ATTR, 'revealing');
        document.dispatchEvent(new CustomEvent('atrium:introhandoff'));
      } catch {
        // ignore
      }

      let anchorWaitAttempts = 0;
      const MAX_ANCHOR_WAIT_ATTEMPTS = 14;

      const launchFlight = () => {
        if (phase !== 'travel') return;

        const targetSvg = findVisibleAuthLogoSvg();
        if (!targetSvg && anchorWaitAttempts < MAX_ANCHOR_WAIT_ATTEMPTS) {
          anchorWaitAttempts++;
          raf = requestAnimationFrame(launchFlight);
          return;
        }

        if (backdrop) {
          backdrop.style.transformOrigin = '50% 50%';
          backdrop.style.transition = `opacity ${BG_DISSOLVE_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`;
          void backdrop.getBoundingClientRect();
          backdrop.style.opacity = '0';
        }
        if (intro) {
          intro.style.pointerEvents = 'none';
        }

        const reducedMotionOs =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (stage && svg && targetSvg && !reducedMotionOs) {
          const stageRect = stage.getBoundingClientRect();
          const srcRect = svg.getBoundingClientRect();
          const dstRect = targetSvg.getBoundingClientRect();

          const srcCx = srcRect.left + srcRect.width / 2;
          const srcCy = srcRect.top + srcRect.height / 2;
          const dstCx = dstRect.left + dstRect.width / 2;
          const dstCy = dstRect.top + dstRect.height / 2;

          const dx = dstCx - srcCx;
          const dy = dstCy - srcCy;
          const scale = srcRect.width > 0 ? dstRect.width / srcRect.width : 0.3;

          const originX = srcCx - stageRect.left;
          const originY = srcCy - stageRect.top;
          stage.style.transformOrigin = `${originX.toFixed(2)}px ${originY.toFixed(2)}px`;
          stage.style.transition = 'none';

          const endTransform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;

          if (flightAnim) {
            flightAnim.cancel();
            flightAnim = null;
          }

          if (typeof stage.animate === 'function') {
            flightAnim = stage.animate(
              [
                { transform: 'translate3d(0px, 0px, 0) scale(1)' },
                { transform: endTransform },
              ],
              {
                duration: FLIGHT_DURATION_MS,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                fill: 'forwards',
              }
            );
          } else {
            stage.style.transition = `transform ${FLIGHT_DURATION_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`;
            void stage.getBoundingClientRect();
            stage.style.transform = endTransform;
          }

          const swapAtMs = Math.max(0, FLIGHT_DURATION_MS - HANDOFF_CROSSFADE_LEAD_MS);
          schedule(() => {
            if (phase !== 'travel') return;
            try {
              document.documentElement.setAttribute(INTRO_ATTR, 'settled');
            } catch {
              // ignore
            }
            if (svg) {
              svg.style.transition = `opacity ${HANDOFF_SWAP_FADE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
              svg.style.opacity = '0';
            }
            schedule(() => {
              if (phase === 'travel') {
                completeIntroNow();
              }
            }, HANDOFF_SWAP_FADE_MS + 24);
          }, swapAtMs);
          return;
        }

        // Pure compositor fallback when no auth logo anchor is visible
        if (stage && !reducedMotionOs) {
          stage.style.transition = `transform ${BG_DISSOLVE_MS}ms cubic-bezier(0.16, 1, 0.3, 1), opacity ${Math.round(BG_DISSOLVE_MS * 0.78)}ms cubic-bezier(0.16, 1, 0.3, 1)`;
          stage.style.transform = 'translate3d(0, -20px, 0) scale(0.97)';
          stage.style.opacity = '0';
        }
        schedule(() => {
          if (phase === 'travel') {
            completeIntroNow();
          }
        }, BG_DISSOLVE_MS + 32);
      };

      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(launchFlight);
      });
    }

    function loop(now: number) {
      if (phase !== 'run' && phase !== 'handing_off') return;
      if (t0 === 0) {
        t0 = now;
      }
      const t = Math.max(0, (now - t0) / 1000);
      render(Math.min(t, TRAVEL_TRIGGER_SEC));

      if (t >= TRAVEL_TRIGGER_SEC) {
        triggerHandoffOrFinish();
        return;
      }
      raf = requestAnimationFrame(loop);
    }

    function play() {
      cancelAnimationFrame(raf);
      transitionTriggered = false;
      if (!intro) return;
      try {
        document.documentElement.setAttribute(INTRO_ATTR, 'playing');
      } catch {
        // ignore
      }
      intro.style.display = 'flex';
      intro.style.pointerEvents = '';
      if (backdrop) {
        backdrop.style.transition = 'none';
        backdrop.style.opacity = '1';
      }
      if (flightAnim) {
        flightAnim.cancel();
        flightAnim = null;
      }
      if (stage) {
        stage.style.transition = 'none';
        stage.style.transform = 'translate3d(0, 0, 0) scale(1)';
        stage.style.opacity = '1';
      }
      if (svg) {
        svg.style.transition = 'none';
        svg.style.opacity = '1';
      }
      if (effectsGroupRef.current) {
        effectsGroupRef.current.style.transition = 'none';
        effectsGroupRef.current.style.opacity = '1';
      }
      if (skipBtn) {
        skipBtn.style.opacity = '1';
        skipBtn.style.pointerEvents = '';
      }
      phase = 'run';

      if (isInstantMode()) {
        render(TRAVEL_TRIGGER_SEC);
        triggerHandoffOrFinish();
        return;
      }
      if (isReducedOrLite()) {
        render(TRAVEL_TRIGGER_SEC);
        schedule(() => {
          triggerHandoffOrFinish();
        }, 320);
        return;
      }
      render(0);
      t0 = 0;
      raf = requestAnimationFrame(loop);
    }

    const handleSkipClick = () => {
      triggerHandoffOrFinish();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleSkipClick();
    };

    if (skipBtn) skipBtn.addEventListener('click', handleSkipClick);
    window.addEventListener('keydown', handleKeyDown);

    window.AtriumIntro = {
      play,
      skip: handleSkipClick,
      seek: (t: number) => {
        render(t);
      },
    };
    window.ready = true;

    play();

    return () => {
      cancelAnimationFrame(raf);
      if (flightAnim) {
        flightAnim.cancel();
        flightAnim = null;
      }
      setMotionGovernorPaused(false);
      clearTimeout(safetyTimeout);
      timeouts.forEach((id) => clearTimeout(id));
      if (skipBtn) skipBtn.removeEventListener('click', handleSkipClick);
      window.removeEventListener('keydown', handleKeyDown);
      delete window.AtriumIntro;
    };
  }, [forcePlay]);

  if (!isVisible) {
    return null;
  }

  return (
    <>
      <style>{`
        @keyframes atriumOrganicIntroIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes atriumSkipAppear {
          from { opacity: 0; transform: translate3d(0, 6px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        #intro.atr-organic-intro {
          position: fixed;
          inset: 0;
          z-index: 9990;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          background: transparent;
          touch-action: manipulation;
          animation: atriumOrganicIntroIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .atr-intro-backdrop {
          position: absolute;
          inset: 0;
          background: #FFFFFF;
          will-change: opacity;
          pointer-events: none;
        }
        .atr-warm-breath {
          position: absolute;
          width: min(76vw, 680px);
          height: min(76vw, 680px);
          left: 50%;
          top: 50%;
          margin-left: calc(min(76vw, 680px) / -2);
          margin-top: calc(min(76vw, 680px) / -2);
          border-radius: 999px;
          pointer-events: none;
          opacity: 0;
          background: radial-gradient(
            circle,
            rgba(255, 210, 190, 0.56) 0%,
            rgba(255, 144, 107, 0.22) 38%,
            rgba(255, 241, 232, 0.08) 62%,
            rgba(255, 255, 255, 0) 78%
          );
          will-change: transform, opacity;
        }
        .atr-silk-mesh {
          position: absolute;
          inset: 0;
          pointer-events: none;
          opacity: 0;
          background:
            radial-gradient(ellipse 72% 70% at -8% 108%, #3A0000 0%, #8E0600 18%, #E61300 35%, #FF3E08 50%, #FF906B 64%, #FFD2BE 76%, #FFF1E8 86%, rgba(255, 255, 255, 0) 96%),
            radial-gradient(ellipse 62% 60% at 106% -8%, #5E0000 0%, #C60000 22%, #FF3E08 42%, #FF906B 60%, #FFD2BE 74%, #FFF1E8 84%, rgba(255, 255, 255, 0) 96%),
            #FFFFFF;
          will-change: opacity, transform;
        }
        .atr-organic-stage {
          position: relative;
          z-index: 2;
          width: min(82vw, 620px);
          max-height: 54vh;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          will-change: transform, opacity;
        }
        .atr-organic-svg {
          width: 100%;
          height: auto;
          overflow: visible;
          display: block;
        }
        .atr-intro-skip {
          position: absolute;
          bottom: calc(20px + env(safe-area-inset-bottom, 0px));
          inset-inline-end: calc(20px + env(safe-area-inset-right, 0px));
          min-height: 36px;
          padding: 0 16px;
          border-radius: 999px;
          border: 1px solid rgba(20, 17, 15, 0.12);
          background: rgba(255, 255, 255, 0.78);
          -webkit-backdrop-filter: blur(10px);
          backdrop-filter: blur(10px);
          color: ${INK_HEX};
          font-family: var(--font-sans, system-ui, sans-serif);
          font-size: 13px;
          font-weight: 500;
          letter-spacing: -0.01em;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          z-index: 10;
          animation: atriumSkipAppear 320ms cubic-bezier(0.22, 1, 0.36, 1) 180ms both;
          transition: background-color 180ms ease, border-color 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
        }
        .atr-intro-skip:hover {
          background: rgba(255, 255, 255, 0.94);
          border-color: rgba(20, 17, 15, 0.24);
        }
        .atr-intro-skip:active {
          transform: scale(0.96);
        }
        .atr-intro-skip:focus-visible {
          outline: 2px solid ${INK_HEX};
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          #intro.atr-organic-intro,
          .atr-intro-skip {
            animation: none;
          }
        }
        html[data-atr-motion="off"] #intro.atr-organic-intro,
        html[data-atr-motion="off"] .atr-intro-skip {
          animation: none;
        }
      `}</style>
      <div
        id="intro"
        ref={containerRef}
        className="atr-organic-intro"
        role="img"
        aria-label="Atrium"
      >
        <div ref={backdropRef} className="atr-intro-backdrop" aria-hidden="true">
          <div ref={warmBreathRef} className="atr-warm-breath" aria-hidden="true" />
          <div ref={silkMeshRef} className="atr-silk-mesh" aria-hidden="true" />
        </div>

        <div ref={stageRef} className="atr-organic-stage" aria-hidden="true">
          <svg
            ref={svgRef}
            viewBox={LOCKUP_METRICS.horizontal.viewBox}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="atr-organic-svg"
          >
            <defs>
              <radialGradient id="atr-organic-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FF8F63" stopOpacity="0.42" />
                <stop offset="58%" stopColor={BRAND_COLORS.orange} stopOpacity="0.14" />
                <stop offset="100%" stopColor={BRAND_COLORS.orange} stopOpacity="0" />
              </radialGradient>
            </defs>

            <g ref={effectsGroupRef}>
              <circle
                ref={igniteRingRef}
                cx={LOCKUP_METRICS.horizontal.markCenter[0]}
                cy={LOCKUP_METRICS.horizontal.markCenter[1]}
                r="70"
                stroke={BRAND_COLORS.orange}
                strokeWidth="2.6"
                vectorEffect="non-scaling-stroke"
                fill="none"
                opacity="0"
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  willChange: 'transform, opacity',
                }}
              />
            </g>

            <g ref={lockupRef}>
              <g
                ref={markGroupRef}
                transform={`translate(${LOCKUP_METRICS.horizontal.markCenter[0]} ${LOCKUP_METRICS.horizontal.markCenter[1]})`}
              >
                <circle
                  ref={markAuraRef}
                  cx="0"
                  cy="0"
                  r="310"
                  fill="url(#atr-organic-core-glow)"
                  opacity="0"
                />
                {MARK_PETALS.map((d, idx) => (
                  <g
                    key={`organic-petal-${idx}`}
                    ref={(el) => {
                      petalRefs.current[idx] = el;
                    }}
                    opacity="0"
                  >
                    <path d={d} fill={INK_HEX} />
                  </g>
                ))}
                <g ref={centerDiamondRef} opacity="0">
                  <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} />
                </g>
              </g>

              <g>
                {WORDMARK_ORDER.map((ch, idx) => (
                  <g
                    key={`organic-letter-${ch}`}
                    ref={(el) => {
                      letterRefs.current[idx] = el;
                    }}
                    opacity="0"
                  >
                    <path d={WORDMARK_LETTERS[ch]} fill={INK_HEX} />
                  </g>
                ))}
                <g
                  ref={iDotRef}
                  opacity="0"
                  transform={`translate(${LOCKUP_METRICS.horizontal.iDotCenter[0]} ${LOCKUP_METRICS.horizontal.iDotCenter[1]}) scale(${LOCKUP_METRICS.horizontal.iDotScale})`}
                >
                  <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} />
                </g>
              </g>
            </g>
          </svg>
        </div>

        <button
          ref={skipRef}
          type="button"
          data-testid="atrium-intro-skip"
          aria-label={skipLabel}
          className="atr-intro-skip"
        >
          {skipLabel}
        </button>
      </div>
    </>
  );
};
