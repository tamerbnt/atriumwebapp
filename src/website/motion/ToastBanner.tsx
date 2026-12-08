import React, { useEffect } from 'react';
import { MOTION_DURATIONS_MS } from '../resources/motionTokens';

export interface SiteToastItem {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
  exiting?: boolean;
}

interface ToastBannerProps {
  toasts: SiteToastItem[];
  onDismiss: (id: string) => void;
}

/**
 * `.tsts` + `.ts` toast stack matching exact 3200ms auto-dismiss + .out slide-out + bottom progress bar.
 */
export const ToastBanner: React.FC<ToastBannerProps> = ({ toasts, onDismiss }) => {
  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts
      .filter((t) => !t.exiting)
      .map((toast) =>
        window.setTimeout(() => {
          onDismiss(toast.id);
        }, MOTION_DURATIONS_MS.toastDuration)
      );
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [toasts, onDismiss]);

  if (toasts.length === 0) return null;

  return (
    <div id="tsts" className="tsts" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`ts ${toast.exiting ? 'out' : ''}`}>
          <span>{toast.message}</span>
          {toast.onUndo && toast.undoLabel && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss(toast.id);
              }}
            >
              {toast.undoLabel}
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
