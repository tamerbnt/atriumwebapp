/**
 * Deezer-Inspired Orange Accent Overlay Scrollbar Controller
 *
 * Architecture:
 * 1. Native scrollbars are hidden cleanly (zero layout shift / zero gutter).
 * 2. Only the moving pill is visible — no static track background.
 * 3. Renders a single GPU-composited floating thumb per active scroll container
 *    using strictly `transform` and `opacity` (zero DOM subtree class thrashing).
 * 4. Lights up in luminous Atrium orange proportionally to scroll velocity / drag,
 *    then smoothly dims and fades out when scrolling stops.
 */

interface CachedContainerMeta {
  isRtl: boolean;
  borderRadius: number;
  ts: number;
}

interface ThumbRecord {
  el: HTMLElement;
  rail: HTMLDivElement;
  thumb: HTMLDivElement;
  glow: HTMLDivElement;
  lastScrollTop: number;
  lastTime: number;
  lastThumbH: number;
  trackTop: number;
  trackH: number;
  thumbH: number;
  energy: number;
  visible: boolean;
  hovering: boolean;
  dragging: boolean;
  dragStartY: number;
  dragStartScrollTop: number;
  idleTimer: ReturnType<typeof setTimeout> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

const SKIP_SELECTOR = '.no-scrollbar, .scrollbar-none, .atr-bead-scroll, .ax-head-actions, [data-no-scrollbar]';
const IDLE_HIDE_DELAY_MS = 720;
const CLEANUP_DETACH_DELAY_MS = 380;

let isInitialized = false;

export function initFluidScrollbar(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || isInitialized) {
    return () => {};
  }
  isInitialized = true;

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let hostEl: HTMLDivElement | null = null;
  const records = new Map<HTMLElement, ThumbRecord>();
  const metaCache = new WeakMap<HTMLElement, CachedContainerMeta>();
  const pendingTargets = new Set<HTMLElement>();
  let scrollRafId: number | null = null;
  let energyRafId: number | null = null;
  let lastEnergyTick = 0;

  const ensureHost = (): HTMLDivElement | null => {
    if (hostEl && hostEl.isConnected) return hostEl;
    if (!document.body) return null;
    hostEl = document.createElement('div');
    hostEl.id = 'atr-sb-host';
    hostEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(hostEl);
    return hostEl;
  };

  const getContainerMeta = (el: HTMLElement, now: number): CachedContainerMeta => {
    const cached = metaCache.get(el);
    if (cached && now - cached.ts < 2000) {
      return cached;
    }
    const cs = window.getComputedStyle(el);
    const isRtl = cs.direction === 'rtl';
    const rawRadius =
      parseFloat(cs.borderTopRightRadius) ||
      parseFloat(cs.borderTopLeftRadius) ||
      0;
    const next: CachedContainerMeta = {
      isRtl,
      borderRadius: Number.isFinite(rawRadius) ? rawRadius : 0,
      ts: now,
    };
    metaCache.set(el, next);
    return next;
  };

  const hideRecord = (rec: ThumbRecord) => {
    rec.visible = false;
    rec.rail.setAttribute('data-visible', 'false');
    if (rec.cleanupTimer) clearTimeout(rec.cleanupTimer);
    rec.cleanupTimer = setTimeout(() => {
      rec.cleanupTimer = null;
      if (!rec.visible && !rec.hovering && !rec.dragging) {
        rec.rail.remove();
        records.delete(rec.el);
      }
    }, CLEANUP_DETACH_DELAY_MS);
  };

  const scheduleIdleHide = (rec: ThumbRecord) => {
    if (rec.idleTimer) clearTimeout(rec.idleTimer);
    rec.idleTimer = setTimeout(() => {
      rec.idleTimer = null;
      if (!rec.hovering && !rec.dragging) {
        hideRecord(rec);
      }
    }, IDLE_HIDE_DELAY_MS);
  };

  const startEnergyLoop = () => {
    if (energyRafId !== null || prefersReducedMotion) return;
    lastEnergyTick = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - lastEnergyTick) / 1000, 0.001), 0.05);
      lastEnergyTick = now;

      let anyActive = false;
      records.forEach((rec) => {
        if (rec.dragging || rec.hovering) {
          const target = rec.dragging ? 1 : 0.85;
          if (Math.abs(rec.energy - target) > 0.01) {
            rec.energy += (target - rec.energy) * Math.min(1, 14 * dt);
            rec.glow.style.opacity = rec.energy.toFixed(3);
            anyActive = true;
          } else {
            rec.energy = target;
            rec.glow.style.opacity = target.toFixed(3);
          }
          return;
        }

        if (rec.energy > 0.015) {
          rec.energy *= Math.exp(-7.5 * dt);
          if (rec.energy <= 0.015) {
            rec.energy = 0;
          } else {
            anyActive = true;
          }
          rec.glow.style.opacity = rec.energy.toFixed(3);
        }
      });

      if (anyActive) {
        energyRafId = requestAnimationFrame(tick);
      } else {
        energyRafId = null;
      }
    };

    energyRafId = requestAnimationFrame(tick);
  };

  const createRecord = (el: HTMLElement): ThumbRecord | null => {
    const host = ensureHost();
    if (!host) return null;

    const rail = document.createElement('div');
    rail.className = 'atr-sb-rail';
    rail.setAttribute('data-visible', 'false');
    rail.setAttribute('data-dragging', 'false');

    const thumb = document.createElement('div');
    thumb.className = 'atr-sb-thumb';

    const glow = document.createElement('div');
    glow.className = 'atr-sb-glow';
    glow.style.opacity = '0';

    thumb.appendChild(glow);
    rail.appendChild(thumb);
    host.appendChild(rail);

    const rec: ThumbRecord = {
      el,
      rail,
      thumb,
      glow,
      lastScrollTop: el.scrollTop || 0,
      lastTime: performance.now(),
      lastThumbH: -1,
      trackTop: 0,
      trackH: 0,
      thumbH: 36,
      energy: 0,
      visible: false,
      hovering: false,
      dragging: false,
      dragStartY: 0,
      dragStartScrollTop: 0,
      idleTimer: null,
      cleanupTimer: null,
    };

    rail.addEventListener('pointerenter', () => {
      rec.hovering = true;
      if (rec.cleanupTimer) {
        clearTimeout(rec.cleanupTimer);
        rec.cleanupTimer = null;
      }
      if (rec.idleTimer) {
        clearTimeout(rec.idleTimer);
        rec.idleTimer = null;
      }
      rec.rail.setAttribute('data-hover', 'true');
      rec.energy = Math.max(rec.energy, 0.85);
      rec.glow.style.opacity = rec.energy.toFixed(3);
      startEnergyLoop();
    });

    rail.addEventListener('pointerleave', () => {
      rec.hovering = false;
      rec.rail.removeAttribute('data-hover');
      if (!rec.dragging) {
        scheduleIdleHide(rec);
        startEnergyLoop();
      }
    });

    rail.addEventListener('pointerdown', (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      rec.dragging = true;
      rec.dragStartY = ev.clientY;
      rec.dragStartScrollTop = rec.el.scrollTop || 0;
      rec.rail.setAttribute('data-dragging', 'true');
      rec.energy = 1;
      rec.glow.style.opacity = '1';
      if (rec.idleTimer) {
        clearTimeout(rec.idleTimer);
        rec.idleTimer = null;
      }
      try {
        rail.setPointerCapture(ev.pointerId);
      } catch {
        // ignore pointer capture failures in synthetic tests
      }

      const onPointerMove = (moveEv: PointerEvent) => {
        if (!rec.dragging) return;
        const isDoc = rec.el === document.documentElement || rec.el === document.body;
        const clientH = isDoc ? window.innerHeight : rec.el.clientHeight;
        const maxScroll = Math.max(0, rec.el.scrollHeight - clientH);
        const travel = Math.max(1, rec.trackH - rec.thumbH);
        const dy = moveEv.clientY - rec.dragStartY;
        const nextTop = Math.min(maxScroll, Math.max(0, rec.dragStartScrollTop + (dy / travel) * maxScroll));
        if (isDoc) {
          window.scrollTo(window.scrollX, nextTop);
        } else {
          rec.el.scrollTop = nextTop;
        }
      };

      const onPointerUp = (upEv: PointerEvent) => {
        rec.dragging = false;
        rec.rail.setAttribute('data-dragging', 'false');
        try {
          rail.releasePointerCapture(upEv.pointerId);
        } catch {
          // ignore
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        scheduleIdleHide(rec);
        startEnergyLoop();
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    });

    records.set(el, rec);
    return rec;
  };

  const updateThumbPosition = (el: HTMLElement, now: number) => {
    if (!el.isConnected) {
      const stale = records.get(el);
      if (stale) {
        stale.rail.remove();
        records.delete(el);
      }
      return;
    }

    const isDocScroller = el === document.documentElement || el === document.body;
    const scrollTop = isDocScroller ? window.scrollY : el.scrollTop;
    const clientHeight = isDocScroller ? window.innerHeight : el.clientHeight;
    const scrollHeight = isDocScroller ? el.scrollHeight : el.scrollHeight;
    const maxScroll = scrollHeight - clientHeight;

    if (maxScroll <= 2 || clientHeight <= 24) {
      const existing = records.get(el);
      if (existing && existing.visible) hideRecord(existing);
      return;
    }

    const rect = isDocScroller
      ? {
          top: 0,
          left: 0,
          right: window.innerWidth,
          bottom: window.innerHeight,
          width: window.innerWidth,
          height: window.innerHeight,
        }
      : el.getBoundingClientRect();

    if (rect.height <= 24 || rect.width <= 24) {
      return;
    }

    const rec = records.get(el) || createRecord(el);
    if (!rec) return;

    if (rec.cleanupTimer) {
      clearTimeout(rec.cleanupTimer);
      rec.cleanupTimer = null;
    }

    const meta = getContainerMeta(el, now);
    const cornerInset = Math.max(8, Math.min(22, Math.round(meta.borderRadius * 0.42)));
    const trackTop = rect.top + cornerInset;
    const trackH = Math.max(24, rect.height - cornerInset * 2);
    const thumbH = Math.max(32, Math.min(trackH * 0.65, (clientHeight / scrollHeight) * trackH));
    const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
    const thumbY = progress * Math.max(0, trackH - thumbH);
    const railX = meta.isRtl ? rect.left + 2 : rect.right - 16;

    rec.trackTop = trackTop;
    rec.trackH = trackH;
    rec.thumbH = thumbH;

    rec.rail.style.transform = `translate3d(${railX.toFixed(1)}px, ${trackTop.toFixed(1)}px, 0)`;
    rec.rail.style.height = `${trackH.toFixed(1)}px`;

    if (Math.abs(thumbH - rec.lastThumbH) >= 0.5) {
      rec.lastThumbH = thumbH;
      rec.thumb.style.height = `${thumbH.toFixed(1)}px`;
    }
    rec.thumb.style.transform = `translate3d(0, ${thumbY.toFixed(1)}px, 0)`;

    const dtMs = Math.max(4, now - rec.lastTime);
    const delta = Math.abs(scrollTop - rec.lastScrollTop);
    const velocity = delta / dtMs; // px/ms

    rec.lastScrollTop = scrollTop;
    rec.lastTime = now;

    if (delta > 0.2) {
      const nextEnergy = prefersReducedMotion
        ? 0.65
        : Math.min(1, Math.max(rec.energy, 0.22 + velocity * 0.44));
      rec.energy = nextEnergy;
      rec.glow.style.opacity = nextEnergy.toFixed(3);
      if (!prefersReducedMotion) {
        startEnergyLoop();
      }
    }

    if (!rec.visible) {
      rec.visible = true;
      rec.rail.setAttribute('data-visible', 'true');
    }
    scheduleIdleHide(rec);
  };

  const flushPendingScrolls = () => {
    scrollRafId = null;
    const now = performance.now();
    pendingTargets.forEach((el) => {
      updateThumbPosition(el, now);
    });
    pendingTargets.clear();
  };

  const onScrollActivity = (e: Event) => {
    const rawTarget = e.target;
    let el: HTMLElement | null = null;

    if (rawTarget === document || rawTarget === document.documentElement || rawTarget === document.body) {
      el = (document.scrollingElement as HTMLElement | null) || document.documentElement;
    } else if (rawTarget instanceof HTMLElement) {
      el = rawTarget;
    }

    if (!el) return;
    if (el.matches?.(SKIP_SELECTOR)) return;

    pendingTargets.add(el);
    if (scrollRafId === null) {
      scrollRafId = requestAnimationFrame(flushPendingScrolls);
    }
  };

  const onShellLayoutChange = () => {
    records.forEach((rec) => {
      if (rec.idleTimer) {
        clearTimeout(rec.idleTimer);
        rec.idleTimer = null;
      }
      if (!rec.dragging) {
        hideRecord(rec);
      }
    });
  };

  // Capture scroll events across containers (passive; zero forced reflow)
  window.addEventListener('scroll', onScrollActivity, { capture: true, passive: true });
  window.addEventListener('atrium:shell-layout-change', onShellLayoutChange);

  return () => {
    window.removeEventListener('scroll', onScrollActivity, { capture: true });
    window.removeEventListener('atrium:shell-layout-change', onShellLayoutChange);
    if (scrollRafId !== null) {
      cancelAnimationFrame(scrollRafId);
      scrollRafId = null;
    }
    if (energyRafId !== null) {
      cancelAnimationFrame(energyRafId);
      energyRafId = null;
    }
    records.forEach((rec) => {
      if (rec.idleTimer) clearTimeout(rec.idleTimer);
      if (rec.cleanupTimer) clearTimeout(rec.cleanupTimer);
      rec.rail.remove();
    });
    records.clear();
    pendingTargets.clear();
    hostEl?.remove();
    hostEl = null;
    isInitialized = false;
  };
}
