import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { applyUnifiedMotionTier } from '../../utils/motionCoordinator';
import {
  cancelActiveAppearanceTransition,
  isAppearanceTransitionBlocked,
  resolveTransitionOrigin,
  runAppearanceTransition,
} from '../../utils/themeTransition';
import {
  getGlobalState,
  setPaletteAction,
  setThemeAction,
  setThemeModeAction,
} from '../../services/store';

function installMockBrowserDom(opts?: { withViewTransition?: boolean }) {
  const attrs = new Map<string, string>();
  const animateMock = vi.fn(() => ({ cancel: vi.fn() }));
  const skipMock = vi.fn();
  let resolveReady!: () => void;
  let resolveFinished!: () => void;
  const startViewTransitionMock = vi.fn((cb: () => void) => {
    cb();
    const ready = new Promise<void>((res) => {
      resolveReady = res;
    });
    const finished = new Promise<void>((res) => {
      resolveFinished = res;
    });
    return {
      ready,
      finished,
      skipTransition: skipMock,
    };
  });

  const classes = new Set<string>();
  const documentElement = {
    setAttribute(name: string, val: string) {
      attrs.set(name, String(val));
    },
    getAttribute(name: string) {
      return attrs.has(name) ? attrs.get(name)! : null;
    },
    hasAttribute(name: string) {
      return attrs.has(name);
    },
    removeAttribute(name: string) {
      attrs.delete(name);
    },
    classList: {
      add(c: string) {
        classes.add(c);
      },
      remove(c: string) {
        classes.delete(c);
      },
      contains(c: string) {
        return classes.has(c);
      },
    },
    style: {
      setProperty: vi.fn(),
      removeProperty: vi.fn(),
    },
    animate: animateMock,
  };

  const doc: Record<string, unknown> = {
    documentElement,
    hidden: false,
    querySelector: () => null,
  };
  if (opts?.withViewTransition !== false) {
    doc.startViewTransition = startViewTransitionMock;
  }

  const win = {
    innerWidth: 1200,
    innerHeight: 800,
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  };

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);

  return {
    attrs,
    animateMock,
    skipMock,
    startViewTransitionMock,
    flushReady: async () => {
      resolveReady?.();
      await Promise.resolve();
      await Promise.resolve();
    },
    flushFinished: async () => {
      resolveFinished?.();
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

describe('Theme & Palette GPU View Transitions + Off Motion Integration', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    cancelActiveAppearanceTransition();
  });

  afterEach(() => {
    cancelActiveAppearanceTransition();
    vi.unstubAllGlobals();
  });

  it('animates a circular clip-path reveal from click origin at full tier (460ms)', async () => {
    const mock = installMockBrowserDom();
    applyUnifiedMotionTier('full');

    const applied = vi.fn();
    runAppearanceTransition(applied, { origin: { x: 100, y: 200 } });

    expect(applied).toHaveBeenCalledTimes(1);
    expect(mock.startViewTransitionMock).toHaveBeenCalledTimes(1);
    expect(mock.attrs.get('data-atr-theme-transitioning')).toBe('true');

    await mock.flushReady();

    expect(mock.attrs.has('data-atr-theme-transitioning')).toBe(false);
    expect(mock.animateMock).toHaveBeenCalledTimes(1);
    const [keyframes, timing] = mock.animateMock.mock.calls[0] as unknown as [
      { clipPath: string[] },
      { duration: number; pseudoElement: string; fill: string }
    ];
    const expectedR = Math.hypot(1100, 600);
    expect(keyframes.clipPath[0]).toBe('circle(0px at 100px 200px)');
    expect(keyframes.clipPath[1]).toBe(`circle(${expectedR}px at 100px 200px)`);
    expect(timing.duration).toBe(460);
    expect(timing.pseudoElement).toBe('::view-transition-new(root)');
    expect(timing.fill).toBe('both');

    await mock.flushFinished();
  });

  it('uses crisp 240ms reveal on lite motion tier', async () => {
    const mock = installMockBrowserDom();
    applyUnifiedMotionTier('lite');

    runAppearanceTransition(() => {}, { origin: { x: 600, y: 400 } });
    await mock.flushReady();

    expect(mock.animateMock).toHaveBeenCalledTimes(1);
    const [, timing] = mock.animateMock.mock.calls[0] as unknown as [
      unknown,
      { duration: number }
    ];
    expect(timing.duration).toBe(240);

    await mock.flushFinished();
  });

  it('blocks View Transition completely and runs synchronously when motion tier is off', () => {
    const mock = installMockBrowserDom();
    applyUnifiedMotionTier('off');

    expect(isAppearanceTransitionBlocked()).toBe(true);

    const applied = vi.fn();
    runAppearanceTransition(applied, { origin: { x: 120, y: 240 } });

    expect(applied).toHaveBeenCalledTimes(1);
    expect(mock.startViewTransitionMock).not.toHaveBeenCalled();
    expect(mock.animateMock).not.toHaveBeenCalled();
    expect(mock.attrs.has('data-atr-theme-transitioning')).toBe(false);
  });

  it('immediately cancels an active transition if user switches motion tier to off mid-animation', async () => {
    const mock = installMockBrowserDom();
    applyUnifiedMotionTier('full');

    runAppearanceTransition(() => {}, { origin: { x: 200, y: 200 } });
    await mock.flushReady();
    expect(mock.animateMock).toHaveBeenCalledTimes(1);

    applyUnifiedMotionTier('off');
    expect(mock.skipMock).toHaveBeenCalledTimes(1);
  });

  it('skips previous transition on rapid back-to-back palette clicks without queuing', () => {
    const mock = installMockBrowserDom();
    applyUnifiedMotionTier('full');

    runAppearanceTransition(() => {}, { origin: { x: 50, y: 50 } });
    runAppearanceTransition(() => {}, { origin: { x: 300, y: 300 } });

    expect(mock.skipMock).toHaveBeenCalledTimes(1);
    expect(mock.startViewTransitionMock).toHaveBeenCalledTimes(2);
  });

  it('resolves origin from click coordinates or falls back to element rect center for keyboard', () => {
    installMockBrowserDom();
    expect(resolveTransitionOrigin({ clientX: 42, clientY: 84 })).toEqual({ x: 42, y: 84 });

    const el = {
      getBoundingClientRect: () => ({ left: 100, top: 200, width: 80, height: 40 }),
    } as unknown as HTMLElement;
    expect(resolveTransitionOrigin({ clientX: 0, clientY: 0, currentTarget: el })).toEqual({
      x: 140,
      y: 220,
    });
  });

  it('store setPaletteAction / setThemeAction / setThemeModeAction trigger transition only on visual change and respect off tier', () => {
    const mock = installMockBrowserDom();
    applyUnifiedMotionTier('full');

    const startPal = getGlobalState().palette;
    const nextPal = startPal === 'calm' ? 'pro' : 'calm';
    setPaletteAction(nextPal, { origin: { x: 250, y: 300 } });
    expect(mock.startViewTransitionMock).toHaveBeenCalledTimes(1);
    expect(getGlobalState().palette).toBe(nextPal);

    // Clicking same palette does not trigger redundant transition
    setPaletteAction(nextPal, { origin: { x: 250, y: 300 } });
    expect(mock.startViewTransitionMock).toHaveBeenCalledTimes(1);

    // Switching motion tier to off blocks subsequent theme/palette view transitions
    applyUnifiedMotionTier('off');
    const prevTheme = getGlobalState().theme;
    const targetTheme = prevTheme === 'dark' ? 'light' : 'dark';
    setThemeAction(targetTheme, { origin: { x: 10, y: 10 } });
    expect(getGlobalState().theme).toBe(targetTheme);
    expect(mock.startViewTransitionMock).toHaveBeenCalledTimes(1);

    // Switching themeMode back when off stays blocked
    setThemeModeAction(prevTheme, { origin: { x: 20, y: 20 } });
    expect(getGlobalState().theme).toBe(prevTheme);
    expect(mock.startViewTransitionMock).toHaveBeenCalledTimes(1);
  });
});
