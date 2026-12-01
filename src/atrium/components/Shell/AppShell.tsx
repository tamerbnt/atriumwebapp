'use client';

import { createContext, useCallback, useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { cx, useControllable, useIsoLayoutEffect } from '../../hooks';
import { initMotionEnv } from '../../motion/env';
import { isShellMotionActive, onShellMotionSettled } from '../../motion/shellGate';
import { BarBody, PushBody } from './shellBodies';
import s from './AppShell.module.css';

export interface ShellContextValue {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}
export const ShellContext = createContext<ShellContextValue | null>(null);

export interface AppShellProps {
  /** a <Sidebar />. It takes the rail's width; its expanded panel overlays or pushes the page. */
  sidebar: ReactNode;
  /** the content of the top bar (breadcrumbs, filters, icon buttons…) */
  topbar: ReactNode;
  /** the page. It is the shell's scroll container (a rounded card). */
  children: ReactNode;
  /** sidebar expanded? controlled */
  sidebarOpen?: boolean;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  /** top bar hidden? controlled */
  barHidden?: boolean;
  defaultBarHidden?: boolean;
  onBarHiddenChange?: (hidden: boolean) => void;
  /** hide on scroll down, show on scroll up (default true) */
  autoHide?: boolean;
  /** the page's scroll element, for apps that need to scroll it themselves */
  scrollRef?: RefObject<HTMLElement>;
  className?: string;
  style?: CSSProperties;
  /** accessible name for the page region */
  mainLabel?: string;
  /** DOM ID for the scrollable main container */
  mainId?: string;
  /** Optional floating overlay elements anchored to the content area (e.g. scroll jump pill) */
  floatingOverlay?: ReactNode;
}

const HIDE_AFTER = 48; // px scrolled down before the bar goes
const SHOW_AFTER = 24; // px scrolled up before it comes back
const COOLDOWN = 600; // ms after a move before the next one (the layout settles, no ping-pong)

/**
 * The app frame: sidebar rail, top bar, page card.
 *
 * The top bar can leave and return. Hiding it gives its space to the page: the layout changes once
 * and a spring-driven transform on the bar and the card carries the move, so there is no layout work
 * per frame.
 *
 * When the sidebar expands, the content area (top bar + main card) is pushed in lockstep with the
 * sidebar's spring using a single-commit FLIP compositor transform: zero reflow per frame.
 */
export function AppShell({
  sidebar, topbar, children,
  sidebarOpen: sidebarOpenProp, defaultSidebarOpen, onSidebarOpenChange,
  barHidden: hiddenProp, defaultBarHidden, onBarHiddenChange,
  autoHide = true, scrollRef, className, style, mainLabel = 'Page', mainId = 'main-content-scroll',
  floatingOverlay,
}: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useControllable<boolean>(sidebarOpenProp, defaultSidebarOpen ?? false, onSidebarOpenChange);
  const [hidden, setHidden] = useControllable<boolean>(hiddenProp, defaultBarHidden ?? false, onBarHiddenChange);
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const barBg = useRef<HTMLDivElement>(null);
  const mainFrame = useRef<HTMLDivElement>(null);
  const mainBg = useRef<HTMLDivElement>(null);
  const mainViewport = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const body = useRef<BarBody | null>(null);
  const pushBody = useRef<PushBody | null>(null);
  const hiddenRef = useRef(hidden);
  const sidebarOpenRef = useRef(sidebarOpen);
  const queued = useRef<boolean | null>(null);
  const queueTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastMove = useRef(0);
  const rootTopRef = useRef(0);

  const scheduleQueueFlush = useCallback(() => {
    if (queueTimer.current !== undefined) return;
    queueTimer.current = setTimeout(() => {
      queueTimer.current = undefined;
      if (queued.current === null) return;
      const b = body.current;
      if (b && b.moving) {
        scheduleQueueFlush();
        return;
      }
      const v = queued.current;
      queued.current = null;
      if (v !== hiddenRef.current) {
        lastMove.current = performance.now();
        setHidden(v);
      }
    }, 90);
  }, [setHidden]);

  // request a change; if the bar is still travelling, apply it when it lands
  const request = useCallback(
    (v: boolean) => {
      if (v === hiddenRef.current) {
        queued.current = null;
        return;
      }
      const b = body.current;
      if (b && b.moving) {
        queued.current = v;
        scheduleQueueFlush();
        return;
      }
      queued.current = null;
      lastMove.current = performance.now();
      setHidden(v);
    },
    [setHidden, scheduleQueueFlush],
  );

  useEffect(() => {
    return () => {
      if (queueTimer.current !== undefined) {
        clearTimeout(queueTimer.current);
        queueTimer.current = undefined;
      }
    };
  }, []);

  useIsoLayoutEffect(() => {
    if (!root.current || !bar.current || !mainFrame.current || !main.current || !content.current) return;
    initMotionEnv();
    if (scrollRef) (scrollRef as { current: HTMLElement | null }).current = main.current;
    const b = new BarBody(bar.current, mainFrame.current, root.current, hiddenRef.current);
    body.current = b;
    const pb = new PushBody(content.current, root.current, sidebarOpenRef.current, {
      bar: bar.current,
      barBg: barBg.current,
      mainFrame: mainFrame.current,
      mainBg: mainBg.current,
      mainViewport: mainViewport.current,
      mainInner: main.current,
    });
    pushBody.current = pb;

    const measure = (forceSnap = false) => {
      if (!root.current || !bar.current || !content.current) return;
      rootTopRef.current = root.current.getBoundingClientRect().top;
      const gap = parseFloat(getComputedStyle(root.current as Element).columnGap) || 12;
      b.H = (bar.current as HTMLElement).offsetHeight + gap;
      pb.measure();
      if (forceSnap || !b.moving) {
        b.snap();
        b.render();
        b.onSleep();
      }
      if (forceSnap || !pb.moving) {
        pb.snap();
        pb.render();
        pb.onSleep();
      }
    };
    measure(true);

    let ro: ResizeObserver | undefined;
    let measureRaf: number | null = null;
    let pendingMeasure = false;
    const scheduleMeasure = () => {
      if (isShellMotionActive()) {
        pendingMeasure = true;
        return;
      }
      if (measureRaf !== null) return;
      measureRaf = requestAnimationFrame(() => {
        measureRaf = null;
        if (isShellMotionActive()) {
          pendingMeasure = true;
          return;
        }
        measure(false);
      });
    };
    const unsubSettled = onShellMotionSettled(() => {
      if (!pendingMeasure) return;
      pendingMeasure = false;
      measure(false);
    });
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleMeasure);
      ro.observe(bar.current);
      ro.observe(root.current);
    }
    return () => {
      if (measureRaf !== null) cancelAnimationFrame(measureRaf);
      unsubSettled();
      ro?.disconnect();
      b.dispose();
      pb.dispose();
      body.current = null;
      pushBody.current = null;
    };
  }, []);

  // The bar layout flips in this commit; the body starts its transform in the same layout phase,
  // before paint, so the card never shows the jump.
  useIsoLayoutEffect(() => {
    if (hiddenRef.current === hidden) return;
    hiddenRef.current = hidden;
    const b = body.current;
    if (!b) return;
    // keep the card where it was for this frame, then let the spring carry it
    b.setHidden(hidden);
    b.render();
  }, [hidden]);

  // The push layout flips in this commit; PushBody cancels the visual jump before paint and glides smoothly.
  useIsoLayoutEffect(() => {
    if (sidebarOpenRef.current === sidebarOpen) return;
    sidebarOpenRef.current = sidebarOpen;
    const pb = pushBody.current;
    if (!pb) return;
    pb.setOpen(sidebarOpen);
    pb.render();
  }, [sidebarOpen]);

  // scroll direction → hide / show
  useEffect(() => {
    const el = main.current;
    if (!el || !autoHide) return;
    let last = el.scrollTop;
    let acc = 0;
    const onScroll = () => {
      const top = el.scrollTop;
      const d = top - last;
      last = top;
      if (performance.now() - lastMove.current < COOLDOWN) {
        acc = 0;
        return;
      }
      if (top < 8) {
        acc = 0;
        request(false);
        return;
      }
      acc = Math.sign(d) === Math.sign(acc) ? acc + d : d;
      if (acc > HIDE_AFTER) {
        acc = 0;
        request(true);
      } else if (acc < -SHOW_AFTER) {
        acc = 0;
        request(false);
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [autoHide, request]);

  // a mouse resting on the top edge brings the bar back (only listening while hidden)
  useEffect(() => {
    const el = root.current;
    if (!el || !hidden) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !hiddenRef.current) return;
      const edge = e.clientY - rootTopRef.current < 6;
      if (edge && !t) t = setTimeout(() => { t = undefined; request(false); }, 140);
      else if (!edge && t) { clearTimeout(t); t = undefined; }
    };
    el.addEventListener('pointermove', move, { passive: true });
    return () => { el.removeEventListener('pointermove', move); clearTimeout(t); };
  }, [hidden, request]);

  // keyboard focus inside the bar always shows it
  const onBarFocus = () => request(false);

  const shellCtxValue = useMemo(
    () => ({ sidebarOpen, setSidebarOpen }),
    [sidebarOpen, setSidebarOpen],
  );

  return (
    <ShellContext.Provider value={shellCtxValue}>
      <div
        ref={root}
        className={cx(s.root, className)}
        style={style}
        data-bar={hidden ? 'hidden' : 'shown'}
        data-expanded={sidebarOpen ? '' : undefined}
      >
        <div className={s.side}>{sidebar}</div>
        <div ref={content} className={s.content}>
          <div className={s.slot}>
            <div ref={bar} className={s.bar} onFocusCapture={onBarFocus}>
              <div ref={barBg} className={s.barBg} aria-hidden="true" />
              {topbar}
            </div>
          </div>
          <div ref={mainFrame} className={s.mainFrame} data-sq="app" data-sq-border="solid">
            <div ref={mainBg} className={s.mainBg} aria-hidden="true" />
            <div ref={mainViewport} className={s.mainViewport}>
              <main ref={main} id={mainId} className={s.mainInner} aria-label={mainLabel} tabIndex={-1}>
                {children}
              </main>
            </div>
          </div>
          {floatingOverlay && (
            <div className={s.floatingOverlay}>
              {floatingOverlay}
            </div>
          )}
        </div>
      </div>
    </ShellContext.Provider>
  );
}
