import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { motion, __resetMotionEnvForTests } from '../motion/env';
import { Motion } from '../../utils/atriumSprings';
import {
  checkInstantMotion,
  checkReducedMotion,
  setInstantMotionOverride,
  setReducedMotionOverride,
} from '../../components/ui/kinetic/kineticMotion';
import {
  MOTION_FAST_BOOT_KEY,
  USER_MOTION_PREFS_KEY,
  WORKSPACE_MOTION_DEFAULTS_KEY,
  applyUnifiedMotionTier,
  clearUserMotionOverride,
  getAppliedMotionTier,
  getNextMotionTier,
  initUnifiedMotionFromStorage,
  resolveEffectiveMotionTier,
  subscribeMotionTierChange,
  writeCachedWorkspaceMotionDefault,
  writeUserMotionOverride,
} from '../../utils/motionCoordinator';
import { LOCAL_STORAGE_REGISTRY } from '../../config/localStorageRegistry';
import { isInstantMotion, prefersReducedMotion } from '../charts/hooks';
import { RollingDigits } from '../charts/primitives/RollingDigits';
import { buildCategoryQuickActionDocuments } from '../../utils/search/categoryScreenCatalog';
import { executeSearchNavigationAction } from '../../utils/search/searchExecutor';
import { buildPermissionStateFromAppState } from '../../utils/search/enterpriseSearchEngine';
import { resetTabSyncBridgeForTests, subscribeTabSyncEvents } from '../../lib/supabase/tabLeader';
import {
  atriumActions,
  clearPersonalMotionOverrideAction,
  getGlobalState,
  logoutAction,
  setActingStaffSessionAction,
  setMotionTierAction,
} from '../../services/store';
import { useSkeletonLoading } from '../../hooks/useSkeletonLoading';
import { SettingsScreen } from '../../components/screens/SettingsScreen';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function createMockDom() {
  const attrs = new Map<string, string>();
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const documentElement = {
    setAttribute(name: string, value: string) {
      attrs.set(name, String(value));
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
  };
  const win = {
    location: { search: '' },
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
    addEventListener(type: string, fn: EventListenerOrEventListenerObject) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: EventListenerOrEventListenerObject) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev: { type: string; [k: string]: unknown }) {
      const set = listeners.get(ev.type);
      if (!set) return true;
      set.forEach((fn) => {
        if (typeof fn === 'function') fn(ev as unknown as Event);
        else fn.handleEvent(ev as unknown as Event);
      });
      return true;
    },
  };
  const doc = {
    documentElement,
    fonts: { status: 'loaded', ready: Promise.resolve() },
    dispatchEvent: () => true,
  };
  return { attrs, win, doc };
}

type ReactSharedInternalsShape = { H: unknown };
const ReactInternals = (
  React as unknown as {
    __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: ReactSharedInternalsShape;
  }
).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

function depsEqual(a: unknown[] | undefined, b: unknown[] | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

function mountHook<TProps, TResult>(hookFn: (props: TProps) => TResult, initialProps: TProps) {
  let currentProps = initialProps;
  let currentResult!: TResult;
  const states: unknown[] = [];
  const refs: Array<{ current: unknown }> = [];
  const callbacks: Array<{ fn: unknown; deps: unknown[] | undefined }> = [];
  const effects: Array<{
    create: () => void | (() => void);
    deps: unknown[] | undefined;
    cleanup?: void | (() => void);
  }> = [];
  let pendingEffects: number[] = [];

  const render = () => {
    let stateIdx = 0;
    let refIdx = 0;
    let cbIdx = 0;
    let effIdx = 0;
    pendingEffects = [];
    const prevDispatcher = ReactInternals.H;
    const dispatcher = {
      useState<S>(initial: S | (() => S)): [S, (next: S | ((prev: S) => S)) => void] {
        const idx = stateIdx++;
        if (states.length <= idx) {
          states[idx] = typeof initial === 'function' ? (initial as () => S)() : initial;
        }
        const setState = (next: S | ((prev: S) => S)) => {
          const prevVal = states[idx] as S;
          const nextVal = typeof next === 'function' ? (next as (p: S) => S)(prevVal) : next;
          if (!Object.is(prevVal, nextVal)) {
            states[idx] = nextVal;
            render();
          }
        };
        return [states[idx] as S, setState];
      },
      useRef<V>(initial: V) {
        const idx = refIdx++;
        if (refs.length <= idx) refs[idx] = { current: initial };
        return refs[idx] as { current: V };
      },
      useCallback<F extends Function>(fn: F, deps: unknown[]) {
        const idx = cbIdx++;
        const prev = callbacks[idx];
        if (!prev || !depsEqual(prev.deps, deps)) callbacks[idx] = { fn, deps };
        return callbacks[idx].fn as F;
      },
      useMemo<M>(factory: () => M, deps: unknown[]) {
        const idx = cbIdx++;
        const prev = callbacks[idx];
        if (!prev || !depsEqual(prev.deps, deps)) callbacks[idx] = { fn: factory(), deps };
        return callbacks[idx].fn as M;
      },
      useEffect(create: () => void | (() => void), deps?: unknown[]) {
        const idx = effIdx++;
        const prev = effects[idx];
        if (!prev || !deps || !depsEqual(prev.deps, deps)) {
          effects[idx] = { create, deps, cleanup: prev?.cleanup };
          pendingEffects.push(idx);
        }
      },
    };
    try {
      ReactInternals.H = dispatcher;
      currentResult = hookFn(currentProps);
    } finally {
      ReactInternals.H = prevDispatcher;
    }
    const toRun = [...pendingEffects];
    for (const idx of toRun) {
      const eff = effects[idx];
      if (typeof eff.cleanup === 'function') eff.cleanup();
      eff.cleanup = eff.create();
    }
  };
  render();
  return {
    get result() {
      return currentResult;
    },
    rerender(nextProps: TProps) {
      currentProps = nextProps;
      render();
    },
    unmount() {
      for (const eff of effects) {
        if (typeof eff.cleanup === 'function') {
          eff.cleanup();
          eff.cleanup = undefined;
        }
      }
    },
  };
}

describe('Unified End-to-End Motion & Instant Mode System', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  const prevLocalStorage = (globalThis as { localStorage?: unknown }).localStorage;

  let storage: Storage;
  let mockDom: ReturnType<typeof createMockDom>;

  beforeEach(() => {
    vi.useFakeTimers();
    __resetMotionEnvForTests();
    storage = createMemoryStorage();
    mockDom = createMockDom();
    (globalThis as { localStorage?: unknown }).localStorage = storage;
    (globalThis as { document?: unknown }).document = mockDom.doc;
    (globalThis as { window?: unknown }).window = mockDom.win;
    vi.stubGlobal('navigator', { onLine: true });
    resetTabSyncBridgeForTests();
    applyUnifiedMotionTier('full');
  });

  afterEach(() => {
    vi.useRealTimers();
    resetTabSyncBridgeForTests();
    setReducedMotionOverride(null);
    setInstantMotionOverride(null);
    Motion.tier = 'full';
    Motion.reduced = false;
    Motion.respectReduced = true;
    __resetMotionEnvForTests();

    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;

    if (prevDocument === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = prevDocument;

    if (prevLocalStorage === undefined) delete (globalThis as { localStorage?: unknown }).localStorage;
    else (globalThis as { localStorage?: unknown }).localStorage = prevLocalStorage;

    vi.unstubAllGlobals();
  });

  it('registers all unified motion keys in LOCAL_STORAGE_REGISTRY with preserveOnCacheReset', () => {
    for (const key of [MOTION_FAST_BOOT_KEY, USER_MOTION_PREFS_KEY, WORKSPACE_MOTION_DEFAULTS_KEY]) {
      const entry = LOCAL_STORAGE_REGISTRY.find((item) => item.key === key);
      expect(entry).toBeDefined();
      expect(entry?.scope).toBe('ui_preference');
      expect(entry?.preserveOnCacheReset).toBe(true);
    }
  });

  it('synchronizes all motion subsystems and DOM attribute in lockstep across Full, Lite, and Instant', () => {
    const events: string[] = [];
    const unsub = subscribeMotionTierChange((tier) => events.push(tier));

    applyUnifiedMotionTier('full');
    expect(mockDom.doc.documentElement.getAttribute('data-atr-motion')).toBe('full');
    expect(motion.tier).toBe('full');
    expect(motion.instant).toBe(false);
    expect(Motion.tier).toBe('full');
    expect(Motion.isReduced).toBe(false);
    expect(Motion.isInstant).toBe(false);
    expect(checkReducedMotion()).toBe(false);
    expect(checkInstantMotion()).toBe(false);
    expect(prefersReducedMotion()).toBe(false);
    expect(isInstantMotion()).toBe(false);

    applyUnifiedMotionTier('lite');
    expect(mockDom.doc.documentElement.getAttribute('data-atr-motion')).toBe('lite');
    expect(motion.tier).toBe('lite');
    expect(motion.instant).toBe(false);
    expect(Motion.tier).toBe('lite');
    expect(Motion.isReduced).toBe(false);
    expect(Motion.isInstant).toBe(false);
    expect(checkReducedMotion()).toBe(true);
    expect(checkInstantMotion()).toBe(false);
    expect(prefersReducedMotion()).toBe(true);
    expect(isInstantMotion()).toBe(false);

    applyUnifiedMotionTier('off');
    expect(mockDom.doc.documentElement.getAttribute('data-atr-motion')).toBe('off');
    expect(motion.tier).toBe('off');
    expect(motion.instant).toBe(true);
    expect(Motion.tier).toBe('off');
    expect(Motion.isReduced).toBe(false);
    expect(Motion.isInstant).toBe(true);
    expect(checkReducedMotion()).toBe(true);
    expect(checkInstantMotion()).toBe(true);
    expect(prefersReducedMotion()).toBe(true);
    expect(isInstantMotion()).toBe(true);
    expect(getAppliedMotionTier()).toBe('off');

    expect(events).toEqual(['full', 'lite', 'off']);
    expect(getNextMotionTier('full')).toBe('lite');
    expect(getNextMotionTier('lite')).toBe('off');
    expect(getNextMotionTier('off')).toBe('full');

    unsub();
  });

  it('restores fast-boot and acting-staff preferences on cold boot before first mount', () => {
    storage.setItem(MOTION_FAST_BOOT_KEY, 'off');
    expect(initUnifiedMotionFromStorage()).toBe('off');
    expect(mockDom.doc.documentElement.getAttribute('data-atr-motion')).toBe('off');

    // Acting staff session override takes precedence on cold boot
    storage.setItem(
      'atrium_erp_desktop_v2',
      JSON.stringify({
        currentBusinessId: 'biz_1',
        currentUser: { id: 'owner_1' },
        actingStaffSession: { staffId: 'staff_cashier_1' },
        businessConfigs: { biz_1: { defaultMotionTier: 'full' } },
      })
    );
    writeUserMotionOverride('lite', { staffId: 'staff_cashier_1', updatedAt: 2000 });
    expect(initUnifiedMotionFromStorage()).toBe('lite');
    expect(mockDom.doc.documentElement.getAttribute('data-atr-motion')).toBe('lite');
  });

  it('persists motion preference across logout and demo reset and supports workspace default inheritance', () => {
    setMotionTierAction('off', { syncCloud: false });
    expect(getGlobalState().motionTier).toBe('off');
    expect(storage.getItem(MOTION_FAST_BOOT_KEY)).toBe('off');

    logoutAction();
    expect(getGlobalState().isAuthenticated).toBe(false);
    expect(getGlobalState().motionTier).toBe('off');
    expect(storage.getItem(MOTION_FAST_BOOT_KEY)).toBe('off');

    atriumActions.resetAllData();
    expect(getGlobalState().motionTier).toBe('off');
    expect(mockDom.doc.documentElement.getAttribute('data-atr-motion')).toBe('off');

    // Configure workspace default to 'lite', verify clearing personal override inherits 'lite'
    atriumActions.setWorkspaceDefaultMotionTier('lite');
    expect(getGlobalState().motionTier).toBe('off'); // personal override still wins

    clearPersonalMotionOverrideAction();
    expect(getGlobalState().motionTier).toBe('lite');
    expect(mockDom.doc.documentElement.getAttribute('data-atr-motion')).toBe('lite');

    // Staff session override isolates from owner workspace default cleanly
    setActingStaffSessionAction({
      staffId: 'staff_99',
      staffName: 'Cashier',
      role: 'Cashier',
      roleRank: 2,
      businessId: getGlobalState().currentBusinessId,
      branchId: getGlobalState().currentBranchId,
      token: 'tok',
      issuedAt: Date.now(),
      lastActivityAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    });
    expect(getGlobalState().motionTier).toBe('lite');
    setMotionTierAction('off', { syncCloud: false });
    expect(getGlobalState().motionTier).toBe('off');

    // Clean up test state
    clearUserMotionOverride({ staffId: 'staff_99' });
    setActingStaffSessionAction(null);
    atriumActions.setWorkspaceDefaultMotionTier(null);
    setMotionTierAction('full', { syncCloud: false });
  });

  it('resolves cloud user metadata freshness vs local override and handles cross-tab storage sync', () => {
    writeUserMotionOverride('lite', { userId: 'user_cloud_1', updatedAt: 1000 });
    writeCachedWorkspaceMotionDefault('biz_cloud', 'full');

    // Newer cloud preference overrides stale local
    expect(
      resolveEffectiveMotionTier({
        userId: 'user_cloud_1',
        businessId: 'biz_cloud',
        cloudMetadataTier: 'off',
        cloudUpdatedAt: 2000,
      })
    ).toBe('off');

    // Newer local preference beats older cloud metadata
    expect(
      resolveEffectiveMotionTier({
        userId: 'user_cloud_1',
        businessId: 'biz_cloud',
        cloudMetadataTier: 'full',
        cloudUpdatedAt: 500,
      })
    ).toBe('lite');

    // Cross-tab storage event on motion prefs emits motion_updated
    const seenTopics: string[] = [];
    const unsub = subscribeTabSyncEvents((ev) => seenTopics.push(ev.topic));
    mockDom.win.dispatchEvent({ type: 'storage', key: USER_MOTION_PREFS_KEY });
    expect(seenTopics).toContain('motion_updated');
    unsub();
  });

  it('bypasses skeleton delay & minDisplay hold timers in Instant mode and freezes RollingDigits', () => {
    // Full mode enforces delayMs + minDisplayMs
    applyUnifiedMotionTier('full');
    const fullHook = mountHook(
      (p: { loading: boolean }) =>
        useSkeletonLoading({ isLoading: p.loading, delayMs: 180, minDisplayMs: 300, timeoutMs: 0 }),
      { loading: true }
    );
    expect(fullHook.result.showSkeleton).toBe(false);
    vi.advanceTimersByTime(185);
    expect(fullHook.result.showSkeleton).toBe(true);
    fullHook.rerender({ loading: false });
    expect(fullHook.result.showSkeleton).toBe(true);
    vi.advanceTimersByTime(310);
    expect(fullHook.result.showSkeleton).toBe(false);
    fullHook.unmount();

    // Instant mode shows and hides synchronously (0ms)
    applyUnifiedMotionTier('off');
    const instantHook = mountHook(
      (p: { loading: boolean }) =>
        useSkeletonLoading({ isLoading: p.loading, delayMs: 180, minDisplayMs: 300, timeoutMs: 0 }),
      { loading: true }
    );
    expect(instantHook.result.showSkeleton).toBe(true);
    instantHook.rerender({ loading: false });
    expect(instantHook.result.showSkeleton).toBe(false);
    instantHook.unmount();

    // RollingDigits skips animated .ax-roll-in span in Instant mode
    const digitsHtml = renderToStaticMarkup(<RollingDigits value={42} />);
    expect(digitsHtml).toContain('ax-roll');
    expect(digitsHtml).not.toContain('ax-roll-in');
  });

  it('exposes Command Palette Cycle Motion Mode action and Settings Motion & Animations card', async () => {
    setMotionTierAction('full', { syncCloud: false });
    const state = getGlobalState();
    const permState = buildPermissionStateFromAppState(state);
    const docs = buildCategoryQuickActionDocuments({
      category: 'membership_session',
      permState,
      language: 'en',
      theme: 'light',
      isFocusMode: false,
      motionTier: 'full',
      terminology: {
        members: 'Members',
        memberSingle: 'Member',
        scheduler: 'Schedule',
        shop: 'Shop',
        registration: 'Registration',
        plan: 'Plan',
      },
    });
    const cycleDoc = docs.find((d) => d.id === 'qa-cycle-motion');
    expect(cycleDoc).toBeDefined();
    expect(cycleDoc?.primaryAction).toEqual({ type: 'ui_action', command: 'cycle_motion' });

    await executeSearchNavigationAction(cycleDoc!.primaryAction, cycleDoc!);
    expect(getGlobalState().motionTier).toBe('lite');
    await executeSearchNavigationAction(cycleDoc!.primaryAction, cycleDoc!);
    expect(getGlobalState().motionTier).toBe('off');
    await executeSearchNavigationAction(cycleDoc!.primaryAction, cycleDoc!);
    expect(getGlobalState().motionTier).toBe('full');

    const settingsHtml = renderToStaticMarkup(<SettingsScreen onOpenVoucherModal={() => {}} />);
    expect(settingsHtml).toContain('data-testid="settings-motion-card"');
    expect(settingsHtml).toContain('Apply to Workspace Default');
    expect(settingsHtml).toContain('Instant');

    // Global CSS contract + LiquidLoader pulse exemption check
    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(indexCss).toContain("html[data-atr-motion='off'] *:not(.animate-spin):not([data-atr-loader='true'])");
    const loaderCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/atrium/components/LiquidLoader/LiquidLoader.module.css'),
      'utf8'
    );
    expect(loaderCss).toContain(":global(html[data-atr-motion='off']) .pulse { animation: atr-breathe 2.4s ease-in-out infinite !important; }");
  });
});
