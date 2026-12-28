import React, { useEffect, useState } from 'react';
import {
  desktopBridge,
  isDesktopRuntime,
  type DesktopWindowState,
} from '../../desktop/bridge';

interface DesktopWindowControlsProps {
  /**
   * 'inline' renders inside the TopBar (with optional centered hairline separator before the controls).
   * 'floating' renders as a minimal pill overlay when TopBar is hidden/absent (Login, Focus Mode, Collapsed).
   */
  variant?: 'inline' | 'floating';
  /** Shows the short centered vertical separator line on the left side of the cluster (inline mode). */
  showSeparator?: boolean;
  /** Optional class override for positioning (e.g. fixed top-right on floating variant). */
  className?: string;
}

/**
 * Returns true if the event target is an empty/non-interactive region suitable for window dragging.
 */
export function isWindowDragTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return !target.closest(
    'button, a, input, textarea, select, [role="button"], [role="menuitem"], [role="combobox"], [role="listbox"], [data-no-drag="true"]'
  );
}

/**
 * Shared handler for empty bar areas: initiates native Win32 drag on left-button pointer down.
 */
export function handleDesktopBarMouseDown(e: React.MouseEvent<HTMLElement>): void {
  if (!isDesktopRuntime()) return;
  if (e.button !== 0 || e.detail >= 2) return;
  if (!isWindowDragTarget(e.target)) return;
  void desktopBridge.startWindowDrag();
}

/**
 * Shared handler for empty bar areas: toggles maximize/restore on double-click.
 */
export function handleDesktopBarDoubleClick(e: React.MouseEvent<HTMLElement>): void {
  if (!isDesktopRuntime()) return;
  if (e.button !== 0) return;
  if (!isWindowDragTarget(e.target)) return;
  void desktopBridge.maximizeWindow();
}

export const DesktopWindowControls: React.FC<DesktopWindowControlsProps> = React.memo(
  ({ variant = 'inline', showSeparator = variant === 'inline', className = '' }) => {
    const isDesktop = isDesktopRuntime();
    const [windowState, setWindowState] = useState<DesktopWindowState>('normal');

    useEffect(() => {
      if (!isDesktop) return;
      let mounted = true;
      void desktopBridge.getWindowState().then((res) => {
        if (mounted && res?.state) {
          setWindowState(res.state);
        }
      });
      const unsub = desktopBridge.on('window:state-changed', (payload) => {
        if (payload?.state) {
          setWindowState(payload.state);
        }
      });
      return () => {
        mounted = false;
        unsub();
      };
    }, [isDesktop]);

    if (!isDesktop) return null;

    const isMaximized = windowState === 'maximized';
    const isFloating = variant === 'floating';

    const btnBase = isFloating
      ? 'w-[34px] h-[30px] rounded-[9px] flex items-center justify-center transition-colors duration-150 cursor-pointer text-[var(--ink,#17130F)]/75 hover:text-[var(--ink,#17130F)] hover:bg-black/8 dark:text-white/75 dark:hover:text-white dark:hover:bg-white/12'
      : 'w-[34px] h-[34px] rounded-[10px] flex items-center justify-center transition-colors duration-150 cursor-pointer text-[var(--text-2)] dark:text-[var(--text-dark-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)] active:scale-[0.96]';

    const closeBtnClass = isFloating
      ? 'w-[34px] h-[30px] rounded-[9px] flex items-center justify-center transition-colors duration-150 cursor-pointer text-[var(--ink,#17130F)]/75 hover:bg-[#C0283D] hover:text-white dark:text-white/75 dark:hover:bg-[#C0283D] dark:hover:text-white'
      : 'w-[34px] h-[34px] rounded-[10px] flex items-center justify-center transition-colors duration-150 cursor-pointer text-[var(--text-2)] dark:text-[var(--text-dark-2)] hover:bg-[#C0283D] hover:text-white active:scale-[0.96]';

    const cluster = (
      <div
        dir="ltr"
        data-no-drag="true"
        className={`flex items-center shrink-0 select-none ${
          isFloating
            ? 'gap-[2px] p-[3px] rounded-[12px] bg-[var(--atr-pop,rgba(255,255,255,0.82))]/85 backdrop-blur-md shadow-[0_4px_16px_rgba(23,19,15,0.10)] border border-[var(--line,rgba(23,19,15,0.08))] dark:bg-[#1A1A1A]/85 dark:border-white/12 dark:shadow-[0_8px_22px_rgba(0,0,0,0.48)]'
            : 'gap-[2px]'
        } ${className}`}
      >
        <button
          type="button"
          onClick={() => void desktopBridge.minimizeWindow()}
          className={btnBase}
          aria-label="Minimize window"
          title="Minimize"
        >
          <svg width="11" height="11" viewBox="0 0 10 10" aria-hidden="true">
            <rect x="0.5" y="4.5" width="9" height="1.2" rx="0.6" fill="currentColor" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => void desktopBridge.maximizeWindow()}
          className={btnBase}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
          title={isMaximized ? 'Restore' : 'Maximize'}
        >
          {isMaximized ? (
            <svg width="11" height="11" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path
                d="M2.8 2.8V1.8C2.8 1.36 3.16 1 3.6 1H8.2C8.64 1 9 1.36 9 1.8V6.4C9 6.84 8.64 7.2 8.2 7.2H7.2"
                stroke="currentColor"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <rect
                x="1"
                y="2.8"
                width="6.2"
                height="6.2"
                rx="1.1"
                stroke="currentColor"
                strokeWidth="1.15"
              />
            </svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <rect
                x="1"
                y="1"
                width="8"
                height="8"
                rx="1.4"
                stroke="currentColor"
                strokeWidth="1.2"
              />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={() => void desktopBridge.closeWindow()}
          className={closeBtnClass}
          aria-label="Close window"
          title="Close"
        >
          <svg width="11" height="11" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path
              d="M1.2 1.2L8.8 8.8M8.8 1.2L1.2 8.8"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    );

    if (!showSeparator || isFloating) {
      return cluster;
    }

    return (
      <div className="flex items-center shrink-0" data-no-drag="true">
        {/* Centered short hairline separator that never touches the top/bottom borders */}
        <span
          aria-hidden="true"
          className="self-center w-[1px] h-[20px] rounded-full bg-[color-mix(in_srgb,var(--ink)_14%,transparent)] dark:bg-white/15 ms-[4px] me-[8px] shrink-0"
        />
        {cluster}
      </div>
    );
  }
);

DesktopWindowControls.displayName = 'DesktopWindowControls';
