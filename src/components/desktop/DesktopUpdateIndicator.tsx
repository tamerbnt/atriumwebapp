import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  desktopBridge,
  isDesktopRuntime,
  type DesktopUpdateState,
} from '../../desktop/bridge';

const IDLE_STATE: DesktopUpdateState = { phase: 'idle', percent: 0 };

/**
 * Desktop-only auto-update indicator rendered in the TopBar right after the Notification Bell.
 * Hidden when idle/offline or running on the web/PWA build.
 */
export const DesktopUpdateIndicator: React.FC = React.memo(() => {
  const isDesktop = isDesktopRuntime();
  const [updateState, setUpdateState] = useState<DesktopUpdateState>(IDLE_STATE);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    if (!isDesktop) return;
    let mounted = true;

    void desktopBridge.getUpdateState().then((state) => {
      if (mounted && state) {
        setUpdateState(state);
      }
    });

    const unsub = desktopBridge.on('update:state-changed', (next) => {
      if (next) {
        setUpdateState(next);
        if (next.phase !== 'ready') {
          setIsInstalling(false);
        }
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [isDesktop]);

  if (!isDesktop || updateState.phase === 'idle') {
    return null;
  }

  if (updateState.phase === 'ready') {
    const versionLabel = updateState.version ? `v${updateState.version}` : '';
    const tooltip = versionLabel
      ? `Install Atrium ${versionLabel} and reload`
      : 'Install update and reload Atrium';

    return (
      <button
        type="button"
        data-no-drag="true"
        data-sq="bar-ctl"
        disabled={isInstalling}
        onClick={() => {
          setIsInstalling(true);
          void desktopBridge.installUpdate().then((res) => {
            if (!res?.ok) setIsInstalling(false);
          });
        }}
        title={tooltip}
        aria-label={tooltip}
        className="h-[var(--top-ctl-h,40px)] px-[10px] rounded-[var(--atr-r-shell-inner,12px)] bg-[#CF5A2E] hover:bg-[#B94B22] active:bg-[#A3401B] disabled:opacity-70 text-white flex items-center gap-[6px] t-small font-semibold transition-colors duration-150 cursor-pointer shrink-0 select-none"
      >
        <Download size={14} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
        <span className="whitespace-nowrap">
          {isInstalling ? 'Installing…' : versionLabel ? `Install ${versionLabel}` : 'Install'}
        </span>
      </button>
    );
  }

  const isDownloading = updateState.phase === 'downloading';
  const showPercent = isDownloading && updateState.percent > 0;
  const label = isDownloading
    ? showPercent
      ? `Downloading update ${updateState.percent}%…`
      : 'Downloading update…'
    : 'Checking for updates…';

  return (
    <div
      data-no-drag="true"
      data-sq="bar-ctl"
      role="status"
      aria-live="polite"
      aria-label={label}
      title={label}
      className={`h-[var(--top-ctl-h,40px)] ${
        showPercent ? 'px-[10px] gap-[6px]' : 'w-[var(--top-ctl-h,40px)] justify-center'
      } rounded-[var(--atr-r-shell-inner,12px)] bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] dark:bg-white/10 flex items-center shrink-0 select-none`}
    >
      <span
        aria-hidden="true"
        className="w-[14px] h-[14px] rounded-full border-[2px] border-[color-mix(in_srgb,var(--ink)_18%,transparent)] dark:border-white/20 border-t-[#CF5A2E] animate-spin shrink-0"
      />
      {showPercent && (
        <span className="t-cap font-medium text-[var(--ink)] tabular-nums leading-none">
          {updateState.percent}%
        </span>
      )}
    </div>
  );
});

DesktopUpdateIndicator.displayName = 'DesktopUpdateIndicator';
