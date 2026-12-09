import React, { useState } from 'react';
import { PackageCheck, Truck } from 'lucide-react';
import type { SiteModuleConfig } from '../../types';
import { FloatingField } from '../motion/FloatingField';
import { LoadingMorphButton } from '../motion/LoadingMorphButton';
import { MOTION_DURATIONS_MS } from '../resources/motionTokens';
import { getWebsiteStrings } from '../resources/i18n';
import { SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface TrackerSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const TrackerSection: React.FC<TrackerSectionProps> = ({
  ctx,
  module,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const [trackingCode, setTrackingCode] = useState('');
  const [shaking, setShaking] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [result, setResult] = useState<{
    searched: boolean;
    found: boolean;
    stageIndex: number;
    statusLabel?: string;
    destination?: string;
    updatedAt?: string;
  } | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackingCode.trim();
    if (!cleaned) {
      setShaking(true);
      window.setTimeout(() => setShaking(false), MOTION_DURATIONS_MS.shake);
      return;
    }

    setStatus('loading');
    const startedAt = Date.now();
    try {
      const res = ctx.onTrackParcel
        ? await ctx.onTrackParcel(cleaned)
        : { found: false, stageIndex: 0 };

      const elapsed = Date.now() - startedAt;
      const waitMore = Math.max(0, MOTION_DURATIONS_MS.loadingSpin - elapsed);
      if (waitMore > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, waitMore));
      }

      setResult({
        searched: true,
        found: res.found,
        stageIndex: res.stageIndex ?? 0,
        statusLabel: res.statusLabel,
        destination: res.destination,
        updatedAt: res.updatedAt,
      });
      setStatus('done');
      window.setTimeout(() => setStatus('idle'), MOTION_DURATIONS_MS.loadingResetDelay);
    } catch {
      setStatus('idle');
      setResult({ searched: true, found: false, stageIndex: 0 });
    }
  };

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="k4 space-y-6 text-start">
        <form
          onSubmit={handleTrack}
          className="atr-cq-row"
          style={{ gap: '12px' }}
        >
          <div className="flex-1">
            <FloatingField
              label={s.trackingInputLabel}
              value={trackingCode}
              onChange={setTrackingCode}
              shaking={shaking}
              required
            />
          </div>
          <LoadingMorphButton status={status} label={s.trackButton} />
        </form>

        <div className="atr-timeline-track" data-cols="4">
          {s.trackStatuses.map((stepLabel, idx) => {
            const active = Boolean(result?.found && idx <= result.stageIndex);
            return (
              <div
                key={stepLabel}
                className="relative z-10 flex flex-col gap-2 text-start"
              >
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors"
                  style={{
                    borderColor: active ? 'var(--a)' : 'var(--mod-line, #E4DCD5)',
                    backgroundColor: active
                      ? 'var(--a)'
                      : 'var(--mod-card-bg, #FFFFFF)',
                    color: active ? 'var(--a-fg, #FFFFFF)' : 'var(--mod-muted, #4A443E)',
                  }}
                >
                  {idx === s.trackStatuses.length - 1 ? (
                    <PackageCheck size={20} strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    <Truck size={20} strokeWidth={1.8} aria-hidden="true" />
                  )}
                </div>
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{
                    color: active ? 'var(--mod-fg, #14110F)' : 'var(--mod-muted, #4A443E)',
                  }}
                >
                  {stepLabel}
                </span>
              </div>
            );
          })}
        </div>

        {result?.searched && !result.found && (
          <p className="text-sm text-[#C23B3B] font-medium">{s.trackNotFound}</p>
        )}
        {result?.searched && result.found && (
          <div className="text-sm flex flex-wrap items-center gap-4 pt-1">
            <span className="font-semibold">
              {s.trackResultStatus}:{' '}
              <strong style={{ color: 'var(--a)' }}>
                {result.statusLabel || s.trackStatuses[result.stageIndex]}
              </strong>
            </span>
            {result.destination && <span>{result.destination}</span>}
            {result.updatedAt && (
              <span style={{ color: 'var(--mod-muted, #4A443E)' }}>
                {result.updatedAt}
              </span>
            )}
          </div>
        )}
      </div>
    </SectionShell>
  );
};
