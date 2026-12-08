import React, { useMemo, useState } from 'react';
import type { SiteModuleConfig } from '../../types';
import { getWebsiteStrings } from '../resources/i18n';
import { SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface AvailabilityCalendarSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const AvailabilityCalendarSection: React.FC<
  AvailabilityCalendarSectionProps
> = ({ ctx, module }) => {
  const s = getWebsiteStrings(ctx.lang);
  const blocked = useMemo(
    () =>
      new Set<number>(
        Array.isArray(ctx.customSections.blockedDays)
          ? (ctx.customSections.blockedDays as number[])
          : [5, 12, 19]
      ),
    [ctx.customSections.blockedDays]
  );

  const [selectedIso, setSelectedIso] = useState<string>('');
  const yearMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="k4 flex flex-col gap-4">
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 28 }, (_, i) => {
            const dayNum = i + 1;
            const isAvail = !blocked.has(dayNum);
            const iso = `${yearMonth}-${String(dayNum).padStart(2, '0')}`;
            const isSelected = selectedIso === iso;
            return (
              <button
                key={iso}
                type="button"
                data-cal-day={iso}
                disabled={!isAvail}
                onClick={() => {
                  if (!isAvail) return;
                  setSelectedIso(iso);
                  ctx.onSelectForForm({ dateFrom: iso, targetStep: 2 });
                  const formId =
                    ctx.modules.find((m) => m.kind === 'form')?.id ||
                    'final_cta';
                  ctx.onScrollToSection(`#${formId}`);
                }}
                className="h-10 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                style={{
                  border: `1.5px solid ${
                    isSelected
                      ? ctx.accentHex
                      : isAvail
                        ? '#8FCB6B'
                        : 'var(--mod-line, #E4DCD5)'
                  }`,
                  background: isSelected
                    ? ctx.accentHex
                    : isAvail
                      ? '#8FCB6B24'
                      : 'transparent',
                  color: isSelected
                    ? '#FFFFFF'
                    : isAvail
                      ? 'var(--mod-fg, #14110F)'
                      : '#9C9187',
                  opacity: isAvail ? 1 : 0.45,
                }}
              >
                {dayNum}
              </button>
            );
          })}
        </div>
        <p className="text-xs opacity-75">{s.availableDaysNote}</p>
      </div>
    </SectionShell>
  );
};
