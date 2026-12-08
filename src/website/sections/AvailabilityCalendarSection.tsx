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

  const yearMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [dateFrom, setDateFrom] = useState<string>(`${yearMonth}-06`);
  const [dateTo, setDateTo] = useState<string>(`${yearMonth}-09`);
  const [selectedItemTitle, setSelectedItemTitle] = useState<string>('');
  const [selectedIso, setSelectedIso] = useState<string>('');

  const itemOptions = useMemo(() => {
    return ctx.catalogItems
      .filter((i) => i.isVisible)
      .map((i) => ({
        id: i.id,
        title: ctx.lang === 'ar' ? i.titleAr || i.titleFr : i.titleFr,
      }));
  }, [ctx.catalogItems, ctx.lang]);

  const handleVerify = () => {
    const picked = itemOptions.find((o) => o.title === selectedItemTitle) || itemOptions[0];
    ctx.onTriggerConversion({
      itemId: picked?.id,
      itemTitle: picked?.title || selectedItemTitle || undefined,
      dateFrom: dateFrom || selectedIso || undefined,
      dateTo: dateTo || undefined,
      showDates: true,
      modalTitle: s.modalRentalTitle,
    });
  };

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="k4 flex flex-col gap-5 text-start">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <label className="flex flex-col gap-1 text-xs font-semibold">
            <span style={{ color: 'var(--mod-muted, #524B45)' }}>{s.fromDate}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-10 px-3 rounded-[10px] border border-[var(--mod-line,#E4DCD5)] bg-[#FFFFFF] text-[#14110F] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            <span style={{ color: 'var(--mod-muted, #524B45)' }}>{s.toDate}</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-10 px-3 rounded-[10px] border border-[var(--mod-line,#E4DCD5)] bg-[#FFFFFF] text-[#14110F] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            <span style={{ color: 'var(--mod-muted, #524B45)' }}>{s.categoryLabel}</span>
            <select
              value={selectedItemTitle}
              onChange={(e) => setSelectedItemTitle(e.target.value)}
              className="h-10 px-3 rounded-[10px] border border-[var(--mod-line,#E4DCD5)] bg-[#FFFFFF] text-[#14110F] text-sm"
            >
              <option value="">{s.filterAll}</option>
              {itemOptions.map((opt) => (
                <option key={opt.id} value={opt.title}>
                  {opt.title}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleVerify}
            className="btn b1 sm h-10 w-full"
          >
            {s.verifyAvailabilityBtn}
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 28 }, (_, i) => {
            const dayNum = i + 1;
            const isAvail = !blocked.has(dayNum);
            const iso = `${yearMonth}-${String(dayNum).padStart(2, '0')}`;
            const isSelected = selectedIso === iso || dateFrom === iso;
            return (
              <button
                key={iso}
                type="button"
                data-cal-day={iso}
                disabled={!isAvail}
                onClick={() => {
                  if (!isAvail) return;
                  setSelectedIso(iso);
                  setDateFrom(iso);
                  ctx.onTriggerConversion({
                    itemTitle: selectedItemTitle || itemOptions[0]?.title,
                    dateFrom: iso,
                    dateTo,
                    showDates: true,
                    modalTitle: s.modalRentalTitle,
                  });
                }}
                className={`h-11 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                  isAvail ? 'cursor-pointer' : 'atr-cal-hatch'
                }`}
                style={
                  isAvail
                    ? {
                        border: `1.5px solid ${
                          isSelected ? ctx.accentHex : 'var(--mod-line, #D6CCC2)'
                        }`,
                        background: isSelected ? ctx.accentHex : '#FFFFFF',
                        color: isSelected ? 'var(--a-fg, #FFFFFF)' : '#14110F',
                      }
                    : undefined
                }
              >
                {dayNum}
              </button>
            );
          })}
        </div>
        <p className="text-xs" style={{ color: 'var(--mod-muted, #524B45)' }}>
          {s.availableDaysNote}
        </p>
      </div>
    </SectionShell>
  );
};
