import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import type { SiteCatalogItem, SiteModuleConfig } from '../../types';
import { generateCardMotifSvg } from '../illustrations/generator';
import { MagneticButton } from '../motion/MagneticButton';
import { RevealItem } from '../motion/RevealObserver';
import { SwapContainer } from '../motion/SwapContainer';
import { TabUnderlineBar } from '../motion/TabUnderlineBar';
import { formatMoney, getWebsiteStrings } from '../resources/i18n';
import { renderEmptyNotice, SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface ListingsSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
}

const PAGE_SIZE_LARGE = 20;
const INITIAL_WINDOW_MEDIUM = 12;

export const ListingsSection: React.FC<ListingsSectionProps> = ({
  ctx,
  module,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBadge, setSelectedBadge] = useState<string>('ALL');
  const [showAllMedium, setShowAllMedium] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const visibleItems = useMemo(
    () =>
      ctx.catalogItems
        .filter((item) => item.isVisible)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [ctx.catalogItems]
  );

  const categories = useMemo(() => {
    const badges = new Set<string>();
    for (const item of visibleItems) {
      const b =
        (ctx.lang === 'ar' ? item.badgeAr || item.badgeFr : item.badgeFr) ||
        '';
      if (b.trim()) badges.add(b.trim());
    }
    return Array.from(badges);
  }, [visibleItems, ctx.lang]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleItems.filter((item) => {
      const title =
        (ctx.lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr) || '';
      const desc =
        (ctx.lang === 'ar' ? item.descAr || item.descFr : item.descFr) || '';
      const badge =
        (ctx.lang === 'ar' ? item.badgeAr || item.badgeFr : item.badgeFr) || '';

      if (selectedBadge !== 'ALL' && badge.trim() !== selectedBadge) {
        return false;
      }
      if (!q) return true;
      return (
        title.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q) ||
        badge.toLowerCase().includes(q)
      );
    });
  }, [visibleItems, searchQuery, selectedBadge, ctx.lang]);

  const totalCount = visibleItems.length;

  // Data-volume rules (Section 3.4)
  if (totalCount === 0) {
    return (
      <SectionShell ctx={ctx} module={module}>
        {renderEmptyNotice(ctx.lang, s.emptySection)}
      </SectionShell>
    );
  }

  const isMediumCatalog = totalCount >= 9 && totalCount <= 24;
  const isLargeCatalog = totalCount >= 25;
  const totalPages = isLargeCatalog
    ? Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE_LARGE))
    : 1;
  const safePage = Math.min(currentPage, totalPages);

  const displayedItems: SiteCatalogItem[] = isLargeCatalog
    ? filteredItems.slice(
        (safePage - 1) * PAGE_SIZE_LARGE,
        safePage * PAGE_SIZE_LARGE
      )
    : isMediumCatalog && !showAllMedium
      ? filteredItems.slice(0, INITIAL_WINDOW_MEDIUM)
      : filteredItems;

  const isRestaurantVariant =
    ctx.category === 'pos_inventory' &&
    ctx.site.tradeVariant === 'restaurant_menu';

  const canAddCart =
    ctx.blueprint.supportsCartDrawer &&
    ctx.site.draftContent.showPrices &&
    ctx.site.tradeVariant !== 'price_on_request';

  const handleAction = (item: SiteCatalogItem) => {
    const title = ctx.lang === 'ar' ? item.titleAr || item.titleFr : item.titleFr;
    if (canAddCart && !item.priceOnRequest && item.available) {
      ctx.onAddToCart(item);
      return;
    }
    ctx.onSelectForForm({ itemId: item.id, itemTitle: title });
    const formId = ctx.modules.find((m) => m.kind === 'form')?.id || 'final_cta';
    ctx.onScrollToSection(`#${formId}`);
  };

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="space-y-6">
        {(totalCount >= 4 || categories.length > 1) && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {categories.length > 1 && (
              <div className="overflow-x-auto pb-1">
                <TabUnderlineBar
                  items={[
                    { id: 'ALL', label: s.filterAll, count: totalCount },
                    ...categories.map((cat) => ({
                      id: cat,
                      label: cat,
                    })),
                  ]}
                  activeId={selectedBadge}
                  onSelect={(id) => {
                    setSelectedBadge(id);
                    setCurrentPage(1);
                  }}
                />
              </div>
            )}

            {totalCount >= 9 && (
              <div className="relative w-full md:w-72 shrink-0">
                <Search
                  size={15}
                  className="absolute start-3 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={s.searchPlaceholder}
                  className="w-full h-10 ps-9 pe-3 rounded-[10px] border border-[var(--mod-line,#E4DCD5)] bg-[var(--mod-card-bg,#fff)] text-sm"
                />
              </div>
            )}
          </div>
        )}

        <SwapContainer swapKey={`${selectedBadge}-${safePage}-${searchQuery}`}>
          {filteredItems.length === 0 ? (
            renderEmptyNotice(ctx.lang, s.emptySection)
          ) : (
            <div
              data-listings-mode={
                isLargeCatalog
                  ? 'paginated'
                  : isMediumCatalog
                    ? 'expandable'
                    : 'standard'
              }
              className={`grid gap-5 ${
                displayedItems.length === 1
                  ? 'grid-cols-1 max-w-xl'
                  : displayedItems.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : isRestaurantVariant
                      ? 'grid-cols-1 md:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {displayedItems.map((item, idx) => {
                const title =
                  ctx.lang === 'ar'
                    ? item.titleAr || item.titleFr
                    : item.titleFr;
                const desc =
                  ctx.lang === 'ar' ? item.descAr || item.descFr : item.descFr;
                const badge =
                  ctx.lang === 'ar'
                    ? item.badgeAr || item.badgeFr
                    : item.badgeFr;

                const hidePrice =
                  !ctx.site.draftContent.showPrices ||
                  item.priceOnRequest ||
                  (ctx.category === 'trading_commercial' &&
                    ctx.site.tradeVariant === 'price_on_request');

                const priceLabel = hidePrice
                  ? s.requestQuote
                  : formatMoney(
                      Math.round(item.priceCentimes / 100),
                      item.currency || 'DZD',
                      ctx.lang
                    );

                const fallbackMotif = generateCardMotifSvg(idx % 6, ctx.accentHex);

                return (
                  <RevealItem key={item.id} staggerIndex={idx}>
                    <article className="k4 h-full flex flex-col justify-between gap-4 text-start">
                      <div className="space-y-3">
                        <div className="relative h-40 w-full rounded-[10px] overflow-hidden bg-[#0E0B0A]">
                          {item.photoUrl ? (
                            <picture className="w-full h-full block">
                              <img
                                src={item.photoUrl}
                                alt={title}
                                className="w-full h-full object-cover"
                              />
                            </picture>
                          ) : (
                            <div
                              className="art w-full h-full flex items-center justify-center"
                              dangerouslySetInnerHTML={{ __html: fallbackMotif }}
                            />
                          )}
                          {badge && (
                            <span
                              className="absolute top-2.5 start-2.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide text-white"
                              style={{ backgroundColor: ctx.accentHex }}
                            >
                              {badge}
                            </span>
                          )}
                        </div>

                        <div className="space-y-1">
                          <h3
                            className="text-xl font-bold uppercase tracking-wide"
                            style={{
                              fontFamily: ctx.isRtl
                                ? "'Cairo', sans-serif"
                                : "'Barlow Condensed', sans-serif",
                            }}
                          >
                            {title}
                          </h3>
                          {desc && (
                            <p
                              className="text-sm line-clamp-2 leading-relaxed"
                              style={{ color: 'var(--mod-muted, #5A534C)' }}
                            >
                              {desc}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--mod-line,#E4DCD5)]">
                        <span
                          className="text-base font-bold tabular-nums"
                          style={{ color: ctx.accentHex }}
                        >
                          {priceLabel}
                        </span>
                        <MagneticButton
                          size="sm"
                          variant={canAddCart && !item.priceOnRequest ? 'accent' : 'ghost'}
                          disabled={!item.available}
                          onClick={() => handleAction(item)}
                        >
                          {canAddCart && !item.priceOnRequest ? (
                            <>
                              <Plus size={14} />
                              <span>{s.addToCart}</span>
                            </>
                          ) : (
                            <span>{s.choose}</span>
                          )}
                        </MagneticButton>
                      </div>
                    </article>
                  </RevealItem>
                );
              })}
            </div>
          )}
        </SwapContainer>

        {isMediumCatalog && filteredItems.length > INITIAL_WINDOW_MEDIUM && !showAllMedium && (
          <div className="flex justify-center pt-2">
            <MagneticButton
              variant="ghost"
              size="sm"
              onClick={() => setShowAllMedium(true)}
            >
              {s.showMore} ({filteredItems.length - INITIAL_WINDOW_MEDIUM})
            </MagneticButton>
          </div>
        )}

        {isLargeCatalog && totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--mod-line,#E4DCD5)] text-sm">
            <span className="opacity-75 tabular-nums">
              {s.showingCount}: {(safePage - 1) * PAGE_SIZE_LARGE + 1}–
              {Math.min(safePage * PAGE_SIZE_LARGE, filteredItems.length)} /{' '}
              {filteredItems.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="btn sm gh disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                <span>{s.previous}</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="btn sm gh disabled:opacity-40"
              >
                <span>{s.next}</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </SectionShell>
  );
};
