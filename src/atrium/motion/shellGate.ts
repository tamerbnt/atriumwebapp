/**
 * Ref-counted coordination gate for shell layout transitions (sidebar expand/collapse
 * and topbar show/hide).
 *
 * Allows heavy DOM observers (squircle geometry recalculations, collection resize
 * measurements) and expensive card shadow transitions to pause cleanly while the shell's
 * GPU transforms glide, then flush once in a single coalesced pass at rest.
 *
 * Strictly scoped to post-layout observers & visual decorators — never gates React
 * transitions, lazy chunk loading, or data fetching.
 */

const activeTokens = new Set<object>();
const settledListeners = new Set<() => void>();
let safetyTimer: ReturnType<typeof setTimeout> | null = null;

const SAFETY_TIMEOUT_MS = 1200;

function setMovingAttr(active: boolean): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  if (active) {
    document.documentElement.setAttribute?.('data-shell-moving', '');
  } else {
    document.documentElement.removeAttribute?.('data-shell-moving');
  }
}

function flushSettled(): void {
  // Run listeners (e.g., squircle clip-path flush) BEFORE removing data-shell-moving
  // so fresh pixel clip-paths and SVG strokes land in the exact same paint frame.
  const snapshot = Array.from(settledListeners);
  for (let i = 0; i < snapshot.length; i++) {
    try {
      snapshot[i]();
    } catch {
      // Never allow an observer callback to break shell gate cleanup
    }
  }
  setMovingAttr(false);
}

export function isShellMotionActive(): boolean {
  return activeTokens.size > 0;
}

export function beginShellMotion(token: object): void {
  activeTokens.add(token);
  setMovingAttr(true);

  if (safetyTimer !== null) {
    clearTimeout(safetyTimer);
    safetyTimer = null;
  }
  if (typeof setTimeout !== 'undefined') {
    safetyTimer = setTimeout(() => {
      safetyTimer = null;
      if (activeTokens.size > 0) {
        activeTokens.clear();
        flushSettled();
      }
    }, SAFETY_TIMEOUT_MS);
  }
}

export function endShellMotion(token: object): void {
  if (!activeTokens.delete(token)) return;
  if (activeTokens.size === 0) {
    if (safetyTimer !== null) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    flushSettled();
  }
}

export function onShellMotionSettled(cb: () => void): () => void {
  settledListeners.add(cb);
  return () => {
    settledListeners.delete(cb);
  };
}

export function __resetShellGateForTests(): void {
  if (safetyTimer !== null) {
    clearTimeout(safetyTimer);
    safetyTimer = null;
  }
  activeTokens.clear();
  settledListeners.clear();
  setMovingAttr(false);
}
