import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  useTabTransition,
  useDeferredTabHydration,
  preloadTabModule,
  COLLECTION_MORPH_MODES,
} from '../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../components/ui/skeleton/TabTransitionPanel';
import {
  BinderTabSkeleton,
  SettingsTabSkeleton,
  BiAnalyticsTabSkeleton,
  ScfAccountingTabSkeleton,
  WmsTabSkeleton,
  SecurityRbacTabSkeleton,
  PlatformGovernanceTabSkeleton,
  TasksTabSkeleton,
  WebsiteStudioTabSkeleton,
  VerticalTabSkeleton,
  type VerticalTabSkeletonPreset,
} from '../../components/ui/skeleton/TabSkeletons';
import { ScreenSuspenseFallback } from '../../components/ui/skeleton/ScreenSuspenseFallback';
import { Motion } from '../../utils/atriumSprings';

// Minimal deterministic React hook harness for React 19 in Node Vitest
// without needing jsdom, keeping real React + renderToStaticMarkup untouched.
type ReactSharedInternalsShape = { H: any };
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

function mountHook<TProps, TResult>(
  hookFn: (props: TProps) => TResult,
  initialProps: TProps
) {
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
  let isRendering = false;
  let needsRerender = false;

  const render = () => {
    let stateIdx = 0;
    let refIdx = 0;
    let cbIdx = 0;
    let effIdx = 0;
    pendingEffects = [];

    const prevDispatcher = ReactInternals.H;
    isRendering = true;
    needsRerender = false;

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
            if (isRendering) {
              needsRerender = true;
            } else {
              render();
            }
          }
        };
        return [states[idx] as S, setState];
      },
      useRef<V>(initial: V) {
        const idx = refIdx++;
        if (refs.length <= idx) {
          refs[idx] = { current: initial };
        }
        return refs[idx] as { current: V };
      },
      useCallback<F extends Function>(fn: F, deps: unknown[]) {
        const idx = cbIdx++;
        const prev = callbacks[idx];
        if (!prev || !depsEqual(prev.deps, deps)) {
          callbacks[idx] = { fn, deps };
        }
        return callbacks[idx].fn as F;
      },
      useMemo<M>(factory: () => M, deps: unknown[]) {
        const idx = cbIdx++;
        const prev = callbacks[idx];
        if (!prev || !depsEqual(prev.deps, deps)) {
          callbacks[idx] = { fn: factory(), deps };
        }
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
      // Guard against synchronous setState-during-render patterns (e.g. resetKey snap)
      for (let pass = 0; pass < 4; pass++) {
        stateIdx = 0;
        refIdx = 0;
        cbIdx = 0;
        effIdx = 0;
        pendingEffects = [];
        needsRerender = false;
        currentResult = hookFn(currentProps);
        if (!needsRerender) break;
      }
    } finally {
      isRendering = false;
      ReactInternals.H = prevDispatcher;
    }

    const toRun = [...pendingEffects];
    for (const idx of toRun) {
      const eff = effects[idx];
      if (typeof eff.cleanup === 'function') {
        eff.cleanup();
      }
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

describe('Synchronized Tab Transitions, Skeletons & Non-Blocking Performance', () => {
  const prevWindow = (globalThis as any).window;
  const prevRaf = (globalThis as any).requestAnimationFrame;
  const prevCancelRaf = (globalThis as any).cancelAnimationFrame;
  const prevTier = Motion.tier;
  const prevReduced = Motion.reduced;
  const prevRespectReduced = Motion.respectReduced;

  let rafQueue: Array<{ id: number; cb: FrameRequestCallback }> = [];
  let nextRafId = 1;

  const flushRafFrames = (count = 1) => {
    for (let f = 0; f < count; f++) {
      const batch = rafQueue.splice(0, rafQueue.length);
      for (const item of batch) {
        item.cb(performance.now());
      }
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    rafQueue = [];
    nextRafId = 1;
    Motion.tier = 'full';
    Motion.reduced = false;
    Motion.respectReduced = true;

    if (typeof (globalThis as any).window === 'undefined') {
      (globalThis as any).window = {};
    }
    (globalThis as any).requestAnimationFrame = (cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafQueue.push({ id, cb });
      return id;
    };
    (globalThis as any).cancelAnimationFrame = (id: number) => {
      rafQueue = rafQueue.filter((item) => item.id !== id);
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    Motion.tier = prevTier;
    Motion.reduced = prevReduced;
    Motion.respectReduced = prevRespectReduced;
    if (prevWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = prevWindow;
    }
    if (prevRaf === undefined) {
      delete (globalThis as any).requestAnimationFrame;
    } else {
      (globalThis as any).requestAnimationFrame = prevRaf;
    }
    if (prevCancelRaf === undefined) {
      delete (globalThis as any).cancelAnimationFrame;
    } else {
      (globalThis as any).cancelAnimationFrame = prevCancelRaf;
    }
  });

  it('activates Frame-0 skeleton on switch, enforces minHoldMs on notifySettled, and falls back to maxWaitMs', () => {
    const hook = mountHook(
      (p: { tab: string }) =>
        useTabTransition(p.tab, { kind: 'bead', minHoldMs: 100, maxWaitMs: 200 }),
      { tab: 'overview' }
    );

    expect(hook.result.activeTab).toBe('overview');
    expect(hook.result.settledTab).toBe('overview');
    expect(hook.result.isSwitching).toBe(false);

    // Frame 0 click -> immediately enters skeleton phase while keeping settledTab on previous
    hook.rerender({ tab: 'branches' });
    expect(hook.result.activeTab).toBe('branches');
    expect(hook.result.settledTab).toBe('overview');
    expect(hook.result.isSwitching).toBe(true);

    // Stale settle notification for outgoing tab is ignored
    hook.result.notifySettled('overview');
    expect(hook.result.isSwitching).toBe(true);
    expect(hook.result.settledTab).toBe('overview');

    // Physics settle arrives early at 40ms -> holds until remaining minHoldMs (60ms)
    vi.advanceTimersByTime(40);
    hook.result.notifySettled('branches');
    expect(hook.result.isSwitching).toBe(true);

    vi.advanceTimersByTime(59);
    expect(hook.result.isSwitching).toBe(true);

    vi.advanceTimersByTime(2);
    expect(hook.result.isSwitching).toBe(false);
    expect(hook.result.settledTab).toBe('branches');

    // Next switch without notifySettled -> maxWaitMs fallback commits cleanly
    hook.rerender({ tab: 'registry' });
    expect(hook.result.isSwitching).toBe(true);
    expect(hook.result.settledTab).toBe('branches');

    vi.advanceTimersByTime(199);
    expect(hook.result.isSwitching).toBe(true);
    vi.advanceTimersByTime(2);
    expect(hook.result.isSwitching).toBe(false);
    expect(hook.result.settledTab).toBe('registry');

    hook.unmount();
  });

  it('cancels pending intermediate tab commits during rapid multi-clicks and snaps directly to latest tab', () => {
    const committed: string[] = [];
    const hook = mountHook(
      (p: { tab: string }) => {
        const state = useTabTransition(p.tab, { kind: 'binder', minHoldMs: 110, maxWaitMs: 200 });
        if (committed[committed.length - 1] !== state.settledTab) {
          committed.push(state.settledTab);
        }
        return state;
      },
      { tab: 'overview' }
    );

    hook.rerender({ tab: 'access' });
    expect(hook.result.isSwitching).toBe(true);
    vi.advanceTimersByTime(50);

    // Rapid second click interrupts 'access' before it commits
    hook.rerender({ tab: 'billing' });
    expect(hook.result.activeTab).toBe('billing');
    expect(hook.result.settledTab).toBe('overview');
    expect(hook.result.isSwitching).toBe(true);

    // Rapid third click interrupts 'billing' before it commits
    vi.advanceTimersByTime(40);
    hook.rerender({ tab: 'crm360' });
    expect(hook.result.activeTab).toBe('crm360');
    expect(hook.result.settledTab).toBe('overview');
    expect(hook.result.isSwitching).toBe(true);

    // Advance past hold window and notify settle on final tab
    vi.advanceTimersByTime(120);
    hook.result.notifySettled('crm360');

    expect(hook.result.isSwitching).toBe(false);
    expect(hook.result.settledTab).toBe('crm360');
    expect(committed).toEqual(['overview', 'crm360']);
    expect(committed).not.toContain('access');
    expect(committed).not.toContain('billing');

    hook.unmount();
  });

  it('bypasses skeleton delay in reduced/instant motion, disabled mode, and resetKey context changes', () => {
    // 1. Reduced motion bypass
    Motion.reduced = true;
    const reducedHook = mountHook(
      (p: { tab: string; resetKey?: string }) =>
        useTabTransition(p.tab, { kind: 'bead', resetKey: p.resetKey }),
      { tab: 'a', resetKey: 'rec_1' }
    );
    reducedHook.rerender({ tab: 'b', resetKey: 'rec_1' });
    expect(reducedHook.result.settledTab).toBe('b');
    expect(reducedHook.result.isSwitching).toBe(false);
    reducedHook.unmount();

    // 2. Instant motion tier ('off') bypass
    Motion.reduced = false;
    Motion.tier = 'off';
    const instantHook = mountHook(
      (p: { tab: string }) => useTabTransition(p.tab, { kind: 'segmented' }),
      { tab: 'list' }
    );
    instantHook.rerender({ tab: 'grid' });
    expect(instantHook.result.settledTab).toBe('grid');
    expect(instantHook.result.isSwitching).toBe(false);
    instantHook.unmount();

    // 3. resetKey snaps without skeleton even under full motion
    Motion.tier = 'full';
    const resetHook = mountHook(
      (p: { tab: string; resetKey: string }) =>
        useTabTransition(p.tab, { kind: 'binder', resetKey: p.resetKey }),
      { tab: 'overview', resetKey: 'member_1' }
    );
    resetHook.rerender({ tab: 'billing', resetKey: 'member_1' });
    expect(resetHook.result.isSwitching).toBe(true);
    expect(resetHook.result.settledTab).toBe('overview');

    resetHook.rerender({ tab: 'overview', resetKey: 'member_2' });
    expect(resetHook.result.isSwitching).toBe(false);
    expect(resetHook.result.settledTab).toBe('overview');
    resetHook.unmount();

    // 4. enabled={false} stays instantaneous
    const disabledHook = mountHook(
      (p: { tab: string }) => useTabTransition(p.tab, { enabled: false }),
      { tab: 'x' }
    );
    disabledHook.rerender({ tab: 'y' });
    expect(disabledHook.result.isSwitching).toBe(false);
    expect(disabledHook.result.settledTab).toBe('y');
    disabledHook.unmount();
  });

  it('preserves mounted stage without skeleton across list <-> grid while keeping skeleton transitions for calendar', () => {
    Motion.tier = 'full';
    Motion.reduced = false;

    const viewHook = mountHook(
      (p: { mode: 'list' | 'grid' | 'calendar'; enabled?: boolean }) =>
        useTabTransition(p.mode, {
          kind: 'segmented',
          enabled: p.enabled,
          preserveLayoutBetween: COLLECTION_MORPH_MODES,
        }),
      { mode: 'list', enabled: true }
    );

    expect(viewHook.result.settledTab).toBe('list');
    expect(viewHook.result.isSwitching).toBe(false);
    expect(viewHook.result.revealKey).toBe('list|grid');

    // Switching list -> grid commits immediately with isSwitching=false and unchanged revealKey
    viewHook.rerender({ mode: 'grid', enabled: true });
    expect(viewHook.result.activeTab).toBe('grid');
    expect(viewHook.result.settledTab).toBe('grid');
    expect(viewHook.result.isSwitching).toBe(false);
    expect(viewHook.result.revealKey).toBe('list|grid');

    // Switching back grid -> list also stays mounted in place
    viewHook.rerender({ mode: 'list', enabled: true });
    expect(viewHook.result.activeTab).toBe('list');
    expect(viewHook.result.settledTab).toBe('list');
    expect(viewHook.result.isSwitching).toBe(false);
    expect(viewHook.result.revealKey).toBe('list|grid');

    // Switching list -> calendar runs normal segmented skeleton transition
    viewHook.rerender({ mode: 'calendar', enabled: true });
    expect(viewHook.result.activeTab).toBe('calendar');
    expect(viewHook.result.settledTab).toBe('list');
    expect(viewHook.result.isSwitching).toBe(true);
    expect(viewHook.result.revealKey).toBe('list|grid');

    vi.advanceTimersByTime(150);
    expect(viewHook.result.isSwitching).toBe(false);
    expect(viewHook.result.settledTab).toBe('calendar');
    expect(viewHook.result.revealKey).toBe('calendar');

    // Switching calendar -> grid also runs normal segmented skeleton transition before settling on shared morph revealKey
    viewHook.rerender({ mode: 'grid', enabled: true });
    expect(viewHook.result.activeTab).toBe('grid');
    expect(viewHook.result.settledTab).toBe('calendar');
    expect(viewHook.result.isSwitching).toBe(true);
    expect(viewHook.result.revealKey).toBe('calendar');

    vi.advanceTimersByTime(150);
    expect(viewHook.result.isSwitching).toBe(false);
    expect(viewHook.result.settledTab).toBe('grid');
    expect(viewHook.result.revealKey).toBe('list|grid');

    // Even with enabled={false} (e.g. UniversalDataCollection hideToolbar), revealKey stays stable across list/grid
    viewHook.rerender({ mode: 'list', enabled: false });
    expect(viewHook.result.settledTab).toBe('list');
    expect(viewHook.result.isSwitching).toBe(false);
    expect(viewHook.result.revealKey).toBe('list|grid');

    viewHook.unmount();
  });

  it('deduplicates preloadTabModule calls and allows retry after rejection', async () => {
    let calls = 0;
    const okLoader = () => {
      calls += 1;
      return Promise.resolve({ default: 'ok' });
    };

    preloadTabModule(okLoader);
    preloadTabModule(okLoader);
    preloadTabModule(okLoader);
    expect(calls).toBe(1);

    // Rejected promise clears WeakSet entry so hover/focus can retry cleanly
    let failCalls = 0;
    let shouldFail = true;
    const flakyLoader = () => {
      failCalls += 1;
      return shouldFail ? Promise.reject(new Error('network')) : Promise.resolve({ ok: true });
    };

    preloadTabModule(flakyLoader);
    expect(failCalls).toBe(1);
    await Promise.resolve();
    await Promise.resolve();

    shouldFail = false;
    preloadTabModule(flakyLoader);
    expect(failCalls).toBe(2);
    preloadTabModule(flakyLoader);
    expect(failCalls).toBe(2);
  });

  it('defers secondary pod hydration via double-rAF and hydrates synchronously when disabled or instant', () => {
    const hook = mountHook(
      (p: { key: string; enabled?: boolean }) => useDeferredTabHydration(p.key, p.enabled ?? true),
      { key: 'overview', enabled: true }
    );

    expect(hook.result).toBe(true);

    // Switching settledKey defers hydration until 2 rAF frames complete
    hook.rerender({ key: 'branches', enabled: true });
    expect(hook.result).toBe(false);
    flushRafFrames(1);
    expect(hook.result).toBe(false);
    flushRafFrames(1);
    expect(hook.result).toBe(true);

    // Instant motion hydrates immediately without waiting for rAF
    Motion.tier = 'off';
    hook.rerender({ key: 'registry', enabled: true });
    expect(hook.result).toBe(true);
    Motion.tier = 'full';

    // Disabled always returns true
    hook.rerender({ key: 'schedules', enabled: false });
    expect(hook.result).toBe(true);

    hook.unmount();
  });

  it('renders TabTransitionPanel switching vs revealed states and all Tier A & Tier B skeletons cleanly', () => {
    const switchingHtml = renderToStaticMarkup(
      <TabTransitionPanel
        isSwitching={true}
        revealKey="overview"
        surface="binder"
        skeleton={<BinderTabSkeleton kind="billing" />}
      >
        <div>LIVE_CONTENT_SHOULD_STAY_UNMOUNTED</div>
      </TabTransitionPanel>
    );
    expect(switchingHtml).toContain('atr-tab-panel');
    expect(switchingHtml).toContain('data-tab-switching="true"');
    expect(switchingHtml).toContain('role="status"');
    expect(switchingHtml).toContain('w-full');
    expect(switchingHtml).not.toContain('LIVE_CONTENT_SHOULD_STAY_UNMOUNTED');

    const revealedHtml = renderToStaticMarkup(
      <TabTransitionPanel
        isSwitching={false}
        revealKey="billing"
        skeleton={<BinderTabSkeleton kind="billing" />}
      >
        <div>LIVE_CONTENT_REVEALED</div>
      </TabTransitionPanel>
    );
    expect(revealedHtml).toContain('atr-tab-panel atr-tab-reveal');
    expect(revealedHtml).toContain('LIVE_CONTENT_REVEALED');
    expect(revealedHtml).not.toContain('data-tab-switching="true"');

    // Binder dark skeletons
    for (const kind of ['overview', 'access', 'billing', 'crm360', 'default']) {
      const html = renderToStaticMarkup(<BinderTabSkeleton kind={kind} />);
      expect(html).toContain('role="status"');
      expect(html).not.toContain('NaN');
    }

    // All 12 Settings skeletons
    for (const tab of [
      'preferences',
      'business_fiscal',
      'formules',
      'reference_rates',
      'reminders',
      'notifications_pwa',
      'data_import',
      'security_rbac',
      'platform_governance',
      'branches_devices',
      'license',
      'cloud_backup',
    ]) {
      const html = renderToStaticMarkup(<SettingsTabSkeleton tab={tab} />);
      expect(html).toContain('role="status"');
      expect(html).not.toContain('undefined');
    }

    // Tier A3 enterprise & common workspace skeletons
    for (const el of [
      <BiAnalyticsTabSkeleton key="bi-o" subTab="overview" />,
      <BiAnalyticsTabSkeleton key="bi-b" subTab="branches" />,
      <BiAnalyticsTabSkeleton key="bi-r" subTab="registry" />,
      <BiAnalyticsTabSkeleton key="bi-s" subTab="schedules" />,
      <ScfAccountingTabSkeleton key="scf-l" subTab="ledger" />,
      <ScfAccountingTabSkeleton key="scf-g" subTab="g50_aid" />,
      <ScfAccountingTabSkeleton key="scf-r" subTab="reconciliation" />,
      <WmsTabSkeleton key="wms-l" subTab="lots" />,
      <WmsTabSkeleton key="wms-r" subTab="rules_landed" />,
      <SecurityRbacTabSkeleton key="sec-r" subTab="roles" />,
      <SecurityRbacTabSkeleton key="sec-a" subTab="audit" />,
      <PlatformGovernanceTabSkeleton key="plat-a" subTab="approvals" />,
      <PlatformGovernanceTabSkeleton key="plat-f" subTab="attachments" />,
      <TasksTabSkeleton key="t-list" tab="my_day" viewMode="list" />,
      <TasksTabSkeleton key="t-grid" tab="my_day" viewMode="grid" />,
      <TasksTabSkeleton key="t-cal" tab="team_board" viewMode="calendar" />,
      <TasksTabSkeleton key="t-auto" tab="automations" />,
      <WebsiteStudioTabSkeleton key="ws-o" tab="overview" />,
      <WebsiteStudioTabSkeleton key="ws-d" tab="design" />,
      <WebsiteStudioTabSkeleton key="ws-c" tab="catalog" />,
      <WebsiteStudioTabSkeleton key="ws-i" tab="inbox" />,
      <WebsiteStudioTabSkeleton key="ws-a" tab="analytics" />,
    ]) {
      const html = renderToStaticMarkup(el);
      expect(html).toContain('role="status"');
      expect(html).not.toContain('NaN');
    }

    // All 12 Tier B vertical presets
    const presets: VerticalTabSkeletonPreset[] = [
      'collection_table',
      'collection_grid',
      'kanban',
      'scheduler',
      'timeline',
      'kiosk',
      'split_workspace',
      'checklist_audit',
      'form_cards',
      'analytics_charts',
      'finance_ledger',
      'scanner_intake',
    ];
    for (const preset of presets) {
      const html = renderToStaticMarkup(<VerticalTabSkeleton preset={preset} />);
      expect(html).toContain('role="status"');
      expect(html).not.toContain('NaN');
    }

    // ScreenSuspenseFallback sanity
    expect(renderToStaticMarkup(<ScreenSuspenseFallback category="medical_clinic" screen="dashboard" />)).toContain('role="status"');
    expect(renderToStaticMarkup(<ScreenSuspenseFallback category="pos_inventory" screen="register" />)).toContain('role="status"');
  });

  it('enforces architecture & CSS containment contracts across controls and heavy workspaces', () => {
    const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

    const indexCss = readSrc('src/index.css');
    expect(indexCss).toContain('.atr-tab-panel');
    expect(indexCss).toContain('contain: layout style');
    expect(indexCss).toContain('.atr-cv-auto');
    expect(indexCss).toContain('content-visibility: auto');

    for (const controlPath of [
      'src/components/ui/live/BeadTabs.tsx',
      'src/components/ui/live/BinderTabs.tsx',
      'src/components/ui/live/LiveSegmentedControl.tsx',
    ]) {
      const src = readSrc(controlPath);
      expect(src).toContain('onTransitionSettle');
      expect(src).toContain('onTabHover');
    }

    for (const workspacePath of [
      'src/components/common/workspace/WorkspaceScreen.tsx',
      'src/components/common/accounting/ScfAccountingWorkspace.tsx',
      'src/components/common/wms/WmsWorkspace.tsx',
      'src/components/common/security/SecurityRbacWorkspace.tsx',
      'src/components/common/platform/PlatformGovernanceWorkspace.tsx',
      'src/components/common/crm/Customer360Panel.tsx',
      'src/components/screens/tasks/TasksWorkspace.tsx',
      'src/components/screens/SettingsScreen.tsx',
    ]) {
      const src = readSrc(workspacePath);
      expect(src).toContain('useTabTransition');
      expect(src).toContain('preloadTabModule');
      expect(src).toContain('onTabHover');
      expect(src).toContain('React.lazy');
    }

    for (const secondaryPath of [
      'src/components/common/bi/BiAnalyticsSecondaryTabs.tsx',
      'src/components/common/accounting/ScfSecondaryTabs.tsx',
      'src/components/common/wms/WmsSecondaryTabs.tsx',
      'src/components/common/security/SecuritySecondaryTabs.tsx',
      'src/components/common/platform/PlatformGovernanceSecondaryTabs.tsx',
      'src/components/common/crm/Customer360SecondaryTabs.tsx',
    ]) {
      const src = readSrc(secondaryPath);
      expect(src).toContain('useDeferredTabHydration');
      expect(src).toContain('atr-cv-auto');
    }

    expect(readSrc('src/components/ui/collection/UniversalDataCollection.tsx')).toContain(
      'preserveLayoutBetween: COLLECTION_MORPH_MODES'
    );
    expect(readSrc('src/components/screens/membership/MembershipMembersView.tsx')).toContain(
      'preserveLayoutBetween: COLLECTION_MORPH_MODES'
    );
    expect(readSrc('src/components/screens/tasks/TasksWorkspace.tsx')).toContain(
      'preserveLayoutBetween: COLLECTION_MORPH_MODES'
    );
    expect(readSrc('src/components/ui/kinetic/useKineticCollectionLayout.ts')).toContain(
      'place(rowHeightChanged);'
    );
  });
});
