import React, { useCallback, useEffect, useRef } from 'react';

export interface TabUnderlineItem {
  id: string;
  label: string;
  count?: number;
}

interface TabUnderlineBarProps {
  items: TabUnderlineItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
}

/**
 * `.k10` tab strip with animated `.atr-tab-line` underline (480ms --out).
 */
export const TabUnderlineBar: React.FC<TabUnderlineBarProps> = ({
  items,
  activeId,
  onSelect,
  ariaLabel = 'Tabs',
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const lineRef = useRef<HTMLElement | null>(null);

  const moveUnderline = useCallback(() => {
    const bar = barRef.current;
    const line = lineRef.current;
    if (!bar || !line) return;
    const btn = Array.from(bar.querySelectorAll<HTMLElement>('[data-tab-id]')).find(
      (el) => el.dataset.tabId === activeId
    );
    if (!btn) return;
    const barRect = bar.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const width = btnRect.width || btn.offsetWidth;
    const offsetX =
      barRect.width > 0 ? btnRect.left - barRect.left + bar.scrollLeft : btn.offsetLeft;
    line.style.width = `${width}px`;
    line.style.transform = `translate3d(${offsetX}px, 0, 0)`;
  }, [activeId]);

  useEffect(() => {
    moveUnderline();
    const rafId = window.requestAnimationFrame(() => moveUnderline());
    return () => window.cancelAnimationFrame(rafId);
  }, [moveUnderline, items]);

  useEffect(() => {
    window.addEventListener('resize', moveUnderline);
    const bar = barRef.current;
    let ro: ResizeObserver | null = null;
    if (bar && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(moveUnderline);
      ro.observe(bar);
    }
    return () => {
      window.removeEventListener('resize', moveUnderline);
      ro?.disconnect();
    };
  }, [moveUnderline]);

  return (
    <div ref={barRef} className="k10" role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            data-tab-id={item.id}
            aria-selected={selected}
            onClick={() => onSelect(item.id)}
          >
            {item.label}
            {typeof item.count === 'number' ? ` (${item.count})` : ''}
          </button>
        );
      })}
      <i ref={lineRef} className="atr-tab-line" aria-hidden="true" />
    </div>
  );
};
