import React, { useState } from 'react';
import { PackageCheck, Truck } from 'lucide-react';
import type { SiteModuleConfig } from '../../types';
import { FloatingField } from '../motion/FloatingField';
import { LoadingMorphButton } from '../motion/LoadingMorphButton';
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
      window.setTimeout(() => setShaking(false), 380);
      return;
    }

    setStatus('loading');
    try {
      if (ctx.onTrackParcel) {
        const res = await ctx.onTrackParcel(cleaned);
        setResult({
          searched: true,
          found: res.found,
          stageIndex: res.stageIndex ?? 0,
          statusLabel: res.statusLabel,
          destination: res.destination,
          updatedAt: res.updatedAt,
        });
      } else {
        setResult({
          searched: true,
          found: false,
          stageIndex: 0,
        });
      }
      setStatus('done');
      window.setTimeout(() => setStatus('idle'), 900);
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
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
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

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {s.trackStatuses.map((stepLabel, idx) => {
            const active = Boolean(result?.found && idx <= result.stageIndex);
            return (
              <div
                key={stepLabel}
                className="p-3.5 rounded-[10px] border flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider transition-colors"
                style={{
                  borderColor: active ? ctx.accentHex : 'var(--mod-line, #E4DCD5)',
                  backgroundColor: active ? `${ctx.accentHex}15` : 'transparent',
                  color: active ? ctx.accentHex : 'var(--mod-muted, #5A534C)',
                }}
              >
                {idx === s.trackStatuses.length - 1 ? (
                  <PackageCheck size={16} />
                ) : (
                  <Truck size={16} />
                )}
                <span>{stepLabel}</span>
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
              <strong style={{ color: ctx.accentHex }}>
                {result.statusLabel || s.trackStatuses[result.stageIndex]}
              </strong>
            </span>
            {result.destination && <span>{result.destination}</span>}
            {result.updatedAt && <span className="opacity-70">{result.updatedAt}</span>}
          </div>
        )}
      </div>
    </SectionShell>
  );
};
