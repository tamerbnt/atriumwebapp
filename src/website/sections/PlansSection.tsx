import React, { useState } from 'react';
import { Check } from 'lucide-react';
import type { SiteModuleConfig } from '../../types';
import { generateCardMotifSvg } from '../illustrations/generator';
import { MagneticButton } from '../motion/MagneticButton';
import { RevealItem } from '../motion/RevealObserver';
import { SwapContainer } from '../motion/SwapContainer';
import { formatMoney, getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface CustomPlanItem {
  id?: string;
  title: string;
  price: number;
  yearlyPrice?: number;
  currency?: string;
  perks?: string[];
  highlighted?: boolean;
}

interface PlansSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

export const PlansSection: React.FC<PlansSectionProps> = ({ ctx, module }) => {
  const s = getWebsiteStrings(ctx.lang);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const customPlans = Array.isArray(ctx.customSections.plans)
    ? (ctx.customSections.plans as CustomPlanItem[]).slice(0, 4)
    : [];

  const visibleCatalog = ctx.catalogItems.filter((item) => item.isVisible);
  const directPlanItems = visibleCatalog.filter(
    (item) =>
      item.itemKind === 'plan' ||
      item.itemKind === 'pack' ||
      item.itemKind === 'course' ||
      ctx.category === 'membership_session' ||
      ctx.category === 'freelance_solo'
  );
  const allowCatalogFallbackForPlans =
    ctx.category === 'logistics_delivery' ||
    ctx.category === 'agriculture_farming' ||
    !ctx.modules.some((m) => m.kind === 'listings');
  const fallbackCatalogItems =
    directPlanItems.length > 0
      ? directPlanItems
      : allowCatalogFallbackForPlans
        ? visibleCatalog
        : [];

  const catalogPlans: CustomPlanItem[] =
    customPlans.length > 0
      ? customPlans
      : fallbackCatalogItems
          .slice(0, 4)
          .map((item, idx) => ({
            id: item.id,
            title: ctx.lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr,
            price: item.priceOnRequest ? 0 : Math.round(item.priceCentimes / 100),
            currency: item.currency || 'DZD',
            perks: (ctx.lang === 'ar' ? item.descAr || item.descFr : item.descFr)
              ?.split(/·|\n|,/)
              .map((x) => x.trim())
              .filter(Boolean) || [],
            highlighted: idx === 1,
          }));

  if (catalogPlans.length === 0) {
    return (
      <SectionShell ctx={ctx} module={module}>
        {renderEmptyNotice(
          ctx.lang,
          s.emptySection,
          ctx.isEditorPreview
            ? {
                onAddFirst: () => ctx.onJumpToCatalog?.(module.kind, module.id),
                onFillSample: ctx.onFillSectionSample
                  ? () => ctx.onFillSectionSample?.(module.kind, module.id)
                  : undefined,
                category: ctx.category,
                accentHex: ctx.accentHex,
              }
            : undefined
        )}
      </SectionShell>
    );
  }

  const hasNumericPrices =
    ctx.site.draftContent.showPrices && catalogPlans.some((p) => p.price > 0);

  const colsCls =
    catalogPlans.length === 1
      ? 'grid grid-cols-1 max-w-md gap-6'
      : catalogPlans.length === 2
        ? 'atr-cq-g2'
        : catalogPlans.length === 4
          ? 'atr-cq-g4'
          : 'atr-cq-g3';

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="space-y-6">
        {hasNumericPrices && (
          <div className="flex items-center justify-start">
            <div
              role="tablist"
              aria-label="Billing cycle"
              data-plan-billing-toggle="true"
              className="inline-flex items-center gap-1 p-1 rounded-[10px] border border-[var(--mod-line,#E4DCD5)] bg-[var(--mod-card-bg,#fff)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={billingCycle === 'monthly'}
                onClick={() => setBillingCycle('monthly')}
                className="px-3.5 py-1.5 rounded-[8px] text-xs font-bold uppercase tracking-wider transition-colors"
                style={{
                  backgroundColor:
                    billingCycle === 'monthly' ? ctx.accentHex : 'transparent',
                  color:
                    billingCycle === 'monthly'
                      ? 'var(--a-fg, #FFFFFF)'
                      : 'var(--mod-fg, #14110F)',
                }}
              >
                {s.monthlyLabel}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={billingCycle === 'yearly'}
                onClick={() => setBillingCycle('yearly')}
                className="px-3.5 py-1.5 rounded-[8px] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor:
                    billingCycle === 'yearly' ? ctx.accentHex : 'transparent',
                  color:
                    billingCycle === 'yearly'
                      ? 'var(--a-fg, #FFFFFF)'
                      : 'var(--mod-fg, #14110F)',
                }}
              >
                <span>{s.yearlyLabel}</span>
                <span className="text-[10px] opacity-80 font-mono">
                  {s.yearlySaveLabel}
                </span>
              </button>
            </div>
          </div>
        )}

        <SwapContainer swapKey={billingCycle}>
          <div className={colsCls}>
            {catalogPlans.map((plan, idx) => {
              const isFeatured = Boolean(plan.highlighted ?? idx === 1);
              const effectivePrice =
                billingCycle === 'yearly'
                  ? plan.yearlyPrice ?? Math.round(plan.price * 0.8)
                  : plan.price;
              const displayPrice =
                !ctx.site.draftContent.showPrices || effectivePrice <= 0
                  ? null
                  : formatMoney(effectivePrice, plan.currency || 'DZD', ctx.lang);
              const cycleLabel = billingCycle === 'yearly' ? s.yearlyLabel : s.monthlyLabel;

              const openDetail = () => {
                ctx.onOpenItemDetail({
                  kind: 'plan',
                  id: plan.id || plan.title,
                  title: plan.title,
                  priceLabel: displayPrice,
                  billingCycleLabel: cycleLabel,
                  perks: plan.perks || [],
                  featured: isFeatured,
                  svgHtml: generateCardMotifSvg(idx % 6, ctx.accentHex),
                });
              };

              return (
                <RevealItem key={plan.id || `${plan.title}-${idx}`} staggerIndex={idx}>
                  <article
                    onClick={openDetail}
                    className="k4 h-full flex flex-col justify-between gap-6 text-start cursor-pointer"
                    style={{
                      borderColor: isFeatured
                        ? ctx.accentHex
                        : 'var(--mod-line, #E4DCD5)',
                      borderWidth: isFeatured ? '2px' : '1.5px',
                    }}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className="text-2xl font-bold uppercase tracking-wide"
                          style={{
                            fontFamily: ctx.isRtl
                              ? "'Cairo', sans-serif"
                              : "'Barlow Condensed', sans-serif",
                          }}
                        >
                          {plan.title}
                        </h3>
                        {isFeatured && (
                          <span
                            className="px-2 py-0.5 rounded-[6px] text-[11px] font-bold uppercase"
                            style={{
                              backgroundColor: ctx.accentHex,
                              color: 'var(--a-fg, #FFFFFF)',
                            }}
                          >
                            ★
                          </span>
                        )}
                      </div>

                      {displayPrice && (
                        <div className="flex items-baseline gap-2">
                          <div
                            className="text-4xl font-bold tabular-nums"
                            style={{
                              fontFamily: ctx.isRtl
                                ? "'Cairo', sans-serif"
                                : "'Barlow Condensed', sans-serif",
                              color: ctx.accentHex,
                            }}
                          >
                            {displayPrice}
                          </div>
                          {billingCycle === 'yearly' && (
                            <span className="text-xs opacity-70">{s.yearlyLabel}</span>
                          )}
                        </div>
                      )}

                      {plan.perks && plan.perks.length > 0 && (
                        <ul className="space-y-2 pt-2 border-t border-[var(--mod-line,#E4DCD5)]">
                          {plan.perks.map((perk, pIdx) => (
                            <li
                              key={pIdx}
                              className="flex items-start gap-2.5 text-sm"
                              style={{ color: 'var(--mod-muted, #5A534C)' }}
                            >
                              <Check
                                size={16}
                                className="shrink-0 mt-0.5"
                                style={{ color: ctx.accentHex }}
                              />
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <MagneticButton
                      variant={isFeatured ? 'accent' : 'ghost'}
                      className="w-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        ctx.onSelectForForm({
                          itemId: plan.id || plan.title,
                          itemTitle: `${plan.title} (${cycleLabel})`,
                          targetStep: 1,
                        });
                        const formId =
                          ctx.modules.find((m) => m.kind === 'form')?.id || 'final_cta';
                        ctx.onScrollToSection(`#${formId}`);
                      }}
                    >
                      {s.choose}
                    </MagneticButton>
                  </article>
                </RevealItem>
              );
            })}
          </div>
        </SwapContainer>
      </div>
    </SectionShell>
  );
};
