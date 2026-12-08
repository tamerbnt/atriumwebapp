import React, { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import type { SiteModuleConfig } from '../../types';
import { generateCardMotifSvg } from '../illustrations/generator';
import { TabUnderlineBar } from '../motion/TabUnderlineBar';
import { RevealItem } from '../motion/RevealObserver';
import { SwapContainer } from '../motion/SwapContainer';
import { getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface ScheduleSlotItem {
  day: string;
  time: string;
  activity: string;
  coach?: string;
}

interface ScheduleSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  ctx,
  module,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const rawSlots = Array.isArray(ctx.customSections.scheduleSlots)
    ? (ctx.customSections.scheduleSlots as ScheduleSlotItem[])
    : [];

  const days = useMemo(() => {
    const uniq = Array.from(new Set(rawSlots.map((slot) => slot.day)));
    return uniq;
  }, [rawSlots]);

  const [activeDay, setActiveDay] = useState<string>('ALL');

  if (rawSlots.length === 0) {
    return (
      <SectionShell ctx={ctx} module={module}>
        {renderEmptyNotice(
          ctx.lang,
          s.emptySection,
          ctx.isEditorPreview
            ? {
                category: ctx.category,
                accentHex: ctx.accentHex,
                onAddFirst: () => ctx.onJumpToCatalog?.(module.kind, module.id),
                onFillSample: ctx.onFillSectionSample
                  ? () => ctx.onFillSectionSample?.(module.kind, module.id)
                  : undefined,
              }
            : undefined
        )}
      </SectionShell>
    );
  }

  const visibleSlots =
    activeDay === 'ALL'
      ? rawSlots
      : rawSlots.filter((slot) => slot.day === activeDay);

  const tabItems = [
    { id: 'ALL', label: s.filterAll, count: rawSlots.length },
    ...days.map((d) => ({
      id: d,
      label: d,
      count: rawSlots.filter((x) => x.day === d).length,
    })),
  ];

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabUnderlineBar
            items={tabItems}
            activeId={activeDay}
            onSelect={setActiveDay}
            ariaLabel={s.stepDate}
          />
        </div>

        <SwapContainer swapKey={activeDay}>
          <div className="atr-cq-g4" style={{ gap: '14px' }}>
            {visibleSlots.map((slot, idx) => (
              <RevealItem
                key={`${slot.day}-${slot.time}-${slot.activity}-${idx}`}
                staggerIndex={idx}
              >
                <button
                  type="button"
                  onClick={() => {
                    ctx.onOpenItemDetail({
                      kind: 'slot',
                      day: slot.day,
                      time: slot.time,
                      activity: slot.activity,
                      coach: slot.coach,
                      svgHtml: generateCardMotifSvg(idx % 6, ctx.accentHex),
                    });
                  }}
                  className="k4 w-full text-start flex flex-col gap-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                    <span style={{ color: ctx.accentHex }}>{slot.day}</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums opacity-75">
                      <Clock size={12} />
                      {slot.time}
                    </span>
                  </div>
                  <div
                    className="text-lg font-bold"
                    style={{
                      fontFamily: ctx.isRtl
                        ? "'Cairo', sans-serif"
                        : "'Barlow Condensed', sans-serif",
                    }}
                  >
                    {slot.activity}
                  </div>
                  {slot.coach && (
                    <div className="text-xs" style={{ color: 'var(--mod-muted, #5A534C)' }}>
                      {slot.coach}
                    </div>
                  )}
                </button>
              </RevealItem>
            ))}
          </div>
        </SwapContainer>
      </div>
    </SectionShell>
  );
};
