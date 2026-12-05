import type { RectBox } from './guideTypes';

export const TARGET_WAIT_TIMEOUT_MS = 1200;

export function isElementVisibleInViewportLayout(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (!el.isConnected) return false;
  const style = typeof window !== 'undefined' ? window.getComputedStyle(el) : null;
  if (style && (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

export function queryGuideTargetElement(
  primarySelector: string | null | undefined,
  fallbackSelector?: string | null
): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  if (primarySelector) {
    const candidates = document.querySelectorAll(primarySelector);
    for (let i = 0; i < candidates.length; i++) {
      const node = candidates[i];
      if (isElementVisibleInViewportLayout(node)) {
        return node;
      }
    }
  }
  if (fallbackSelector) {
    const candidates = document.querySelectorAll(fallbackSelector);
    for (let i = 0; i < candidates.length; i++) {
      const node = candidates[i];
      if (isElementVisibleInViewportLayout(node)) {
        return node;
      }
    }
  }
  return null;
}

export function measureElementRectBox(el: HTMLElement): RectBox {
  const b = el.getBoundingClientRect();
  return {
    l: b.left,
    t: b.top,
    r: b.right,
    b: b.bottom,
  };
}

export function scrollTargetIntoViewIfNeeded(el: HTMLElement): void {
  const b = el.getBoundingClientRect();
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const outVert = b.top < 16 || b.bottom > vh - 16;
  const outHoriz = b.left < 8 || b.right > vw - 8;
  if (outVert || outHoriz) {
    try {
      el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
    } catch {
      // ignore unsupported scrollIntoView environments
    }
  }
}

export interface TargetWaitHandle {
  cancel: () => void;
}

/**
 * Resolves a DOM target immediately if present/visible, or waits up to 1200ms via
 * a single bounded MutationObserver before falling back cleanly (`onResolve(null)`).
 */
export function resolveGuideTargetBounded(
  primarySelector: string | null | undefined,
  fallbackSelector: string | null | undefined,
  onResolve: (el: HTMLElement | null) => void,
  timeoutMs = TARGET_WAIT_TIMEOUT_MS
): TargetWaitHandle {
  if (!primarySelector && !fallbackSelector) {
    onResolve(null);
    return { cancel: () => {} };
  }

  const immediate = queryGuideTargetElement(primarySelector, fallbackSelector);
  if (immediate) {
    scrollTargetIntoViewIfNeeded(immediate);
    onResolve(immediate);
    return { cancel: () => {} };
  }

  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    onResolve(null);
    return { cancel: () => {} };
  }

  let finished = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let rafCheck = 0;

  const cleanup = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (rafCheck) {
      cancelAnimationFrame(rafCheck);
      rafCheck = 0;
    }
    observer.disconnect();
  };

  const tryMatch = () => {
    if (finished) return;
    const found = queryGuideTargetElement(primarySelector, fallbackSelector);
    if (found) {
      finished = true;
      cleanup();
      scrollTargetIntoViewIfNeeded(found);
      onResolve(found);
    }
  };

  const observer = new MutationObserver(() => {
    if (finished || rafCheck) return;
    rafCheck = requestAnimationFrame(() => {
      rafCheck = 0;
      tryMatch();
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-guide-target', 'data-guide-nav', 'class', 'hidden', 'style'],
  });

  timer = setTimeout(() => {
    if (finished) return;
    finished = true;
    cleanup();
    onResolve(queryGuideTargetElement(primarySelector, fallbackSelector));
  }, timeoutMs);

  return {
    cancel: () => {
      finished = true;
      cleanup();
    },
  };
}
