import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, X } from 'lucide-react';
import type { BusinessCategory, SupportedLanguage } from '../../types/index';
import { CATEGORY_METADATA } from '../../utils/businessMapping';
import type { DesktopUpgradeReason, PaidTierKey } from '../../utils/membershipUpgradeContext';
import {
  CATEGORY_SHOWCASE_META,
  preloadAllCategoryShowcasePhotos,
} from '../auth/categoryShowcaseAssets';
import { DesktopUpgradeModal } from './DesktopUpgradeModal';
import { PaywallScreen } from '../screens/PaywallScreen';

const ALL_CATEGORIES = Object.keys(CATEGORY_SHOWCASE_META) as BusinessCategory[];

const REASON_OPTIONS: ReadonlyArray<{ value: DesktopUpgradeReason; label: string }> = [
  { value: 'app_open', label: 'App open' },
  { value: 'branch_limit', label: 'Branch limit' },
  { value: 'business_limit', label: 'Business limit' },
  { value: 'staff_limit', label: 'Staff limit' },
  { value: 'device_limit', label: 'Device limit' },
  { value: 'general', label: 'General' },
];

const TIER_OPTIONS: ReadonlyArray<{ value: PaidTierKey; label: string }> = [
  { value: 'essential', label: 'Essential' },
  { value: 'growth', label: 'Growth' },
  { value: 'business', label: 'Business' },
  { value: 'scale', label: 'Scale' },
];

type PreviewView = 'modal' | 'paywall';

export interface DevUpgradeModalPreviewProps {
  language: SupportedLanguage;
  initialCategory?: BusinessCategory;
}

export const DevUpgradeModalPreview: React.FC<DevUpgradeModalPreviewProps> = ({
  language,
  initialCategory,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<PreviewView>('modal');
  const [autoOpenKey, setAutoOpenKey] = useState(false);
  const [categoryIdx, setCategoryIdx] = useState(() => {
    const found = initialCategory ? ALL_CATEGORIES.indexOf(initialCategory) : 0;
    return found >= 0 ? found : 0;
  });
  const [reason, setReason] = useState<DesktopUpgradeReason>('app_open');
  const [tier, setTier] = useState<PaidTierKey>('growth');

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const activeCategory = ALL_CATEGORIES[categoryIdx] || ALL_CATEGORIES[0];

  const handleOpen = useCallback(() => {
    if (initialCategory) {
      const idx = ALL_CATEGORIES.indexOf(initialCategory);
      if (idx >= 0) setCategoryIdx(idx);
    }
    preloadAllCategoryShowcasePhotos(initialCategory || activeCategory);
    setView('modal');
    setAutoOpenKey(false);
    setIsOpen(true);
  }, [initialCategory, activeCategory]);

  const handleCloseAll = useCallback(() => {
    setIsOpen(false);
    setView('modal');
    setAutoOpenKey(false);
  }, []);

  const handleLaunchPaywall = useCallback(
    (
      targetTier: PaidTierKey,
      nextReason: DesktopUpgradeReason,
      autoOpenKeyDropdown?: boolean
    ) => {
      setTier(targetTier);
      setReason(nextReason);
      setAutoOpenKey(Boolean(autoOpenKeyDropdown));
      setView('paywall');
    },
    []
  );

  const handleStep = useCallback((delta: number) => {
    setCategoryIdx((prev) => (prev + delta + ALL_CATEGORIES.length) % ALL_CATEGORIES.length);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'SELECT' || target.tagName === 'INPUT')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStep(isAr ? -1 : 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStep(isAr ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleStep, isAr]);

  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <>
      {/* Subtle floating trigger button (dev builds only) */}
      {!isOpen && (
        <button
          type="button"
          data-no-liquid="true"
          data-testid="dev-upgrade-preview-trigger"
          onClick={handleOpen}
          className="fixed bottom-4 start-4 z-[90] h-9 px-3.5 rounded-full bg-[#FFFFFF]/90 hover:bg-[#FFFFFF] text-[#14110F] border border-[rgba(20,17,15,0.12)] shadow-[0_6px_20px_-6px_rgba(20,17,15,0.16)] backdrop-blur-md inline-flex items-center gap-2 text-[12px] font-medium tracking-[-0.005em] transition-colors cursor-pointer"
        >
          <Eye size={14} strokeWidth={1.9} aria-hidden="true" className="shrink-0 text-[#6E6A65]" />
          <span>
            {isAr
              ? 'معاينة الترقية (DEV)'
              : isFr
              ? 'Aperçu MAJ & Paywall (DEV)'
              : 'Upgrade & Paywall preview (DEV)'}
          </span>
        </button>
      )}

      <DesktopUpgradeModal
        isOpen={isOpen && view === 'modal'}
        onClose={handleCloseAll}
        onLaunchPaywall={handleLaunchPaywall}
        reason={reason}
        previewCategory={activeCategory}
        previewTargetTier={tier}
      />

      {isOpen && view === 'paywall' && (
        <PaywallScreen
          key={`${tier}-${autoOpenKey ? 'key' : 'std'}`}
          mode="standalone"
          initialTier={tier}
          reason={reason}
          autoOpenKeyDropdown={autoOpenKey}
          previewCategory={activeCategory}
          onClose={() => {
            setAutoOpenKey(false);
            setView('modal');
          }}
        />
      )}

      {/* Floating 16-category, view & state switcher pinned above modal and paywall */}
      {isOpen && (
        <div
          dir="ltr"
          onMouseDown={stopBubble}
          onPointerDown={stopBubble}
          onClick={stopBubble}
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[9995] max-w-[calc(100vw-24px)] rounded-full bg-[#14110F]/94 text-[#FAF9F7] border border-white/12 shadow-[0_14px_36px_-8px_rgba(0,0,0,0.45)] backdrop-blur-md px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto"
        >
          {/* Modal / Paywall segmented view switcher */}
          <div className="inline-flex items-center p-0.5 rounded-full bg-white/10 shrink-0">
            <button
              type="button"
              data-no-liquid="true"
              onClick={() => {
                setAutoOpenKey(false);
                setView('modal');
              }}
              className={`h-6 px-2.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${
                view === 'modal'
                  ? 'bg-[#FAF9F7] text-[#14110F]'
                  : 'text-[#C8BFB6] hover:text-[#FAF9F7]'
              }`}
            >
              Modal
            </button>
            <button
              type="button"
              data-no-liquid="true"
              onClick={() => {
                setAutoOpenKey(false);
                setView('paywall');
              }}
              className={`h-6 px-2.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${
                view === 'paywall'
                  ? 'bg-[#FAF9F7] text-[#14110F]'
                  : 'text-[#C8BFB6] hover:text-[#FAF9F7]'
              }`}
            >
              Paywall
            </button>
          </div>

          <span className="w-px h-4 bg-white/15 shrink-0" aria-hidden="true" />

          <span className="px-1.5 text-[11px] font-semibold tabular-nums text-[#B9AFA4] shrink-0">
            {categoryIdx + 1}/{ALL_CATEGORIES.length}
          </span>

          <button
            type="button"
            data-no-liquid="true"
            onClick={() => handleStep(-1)}
            aria-label="Previous category"
            className="w-7 h-7 rounded-full grid place-items-center hover:bg-white/12 text-[#FAF9F7] shrink-0 cursor-pointer transition-colors"
          >
            <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
          </button>

          <select
            aria-label="Preview category"
            value={activeCategory}
            onChange={(e) => {
              const idx = ALL_CATEGORIES.indexOf(e.target.value as BusinessCategory);
              if (idx >= 0) setCategoryIdx(idx);
            }}
            className="h-7 rounded-full bg-white/10 hover:bg-white/16 border-0 text-[#FAF9F7] text-[12px] font-medium px-2.5 outline-none cursor-pointer max-w-[160px]"
          >
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat} className="bg-[#14110F] text-[#FAF9F7]">
                {CATEGORY_METADATA[cat]?.title || cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-no-liquid="true"
            onClick={() => handleStep(1)}
            aria-label="Next category"
            className="w-7 h-7 rounded-full grid place-items-center hover:bg-white/12 text-[#FAF9F7] shrink-0 cursor-pointer transition-colors"
          >
            <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
          </button>

          <span className="w-px h-4 bg-white/15 shrink-0" aria-hidden="true" />

          <select
            aria-label="Preview reason"
            value={reason}
            onChange={(e) => setReason(e.target.value as DesktopUpgradeReason)}
            className="h-7 rounded-full bg-white/10 hover:bg-white/16 border-0 text-[#FAF9F7] text-[12px] font-medium px-2.5 outline-none cursor-pointer"
          >
            {REASON_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#14110F] text-[#FAF9F7]">
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Preview target tier"
            value={tier}
            onChange={(e) => setTier(e.target.value as PaidTierKey)}
            className="h-7 rounded-full bg-white/10 hover:bg-white/16 border-0 text-[#FAF9F7] text-[12px] font-medium px-2.5 outline-none cursor-pointer"
          >
            {TIER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#14110F] text-[#FAF9F7]">
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-no-liquid="true"
            onClick={handleCloseAll}
            aria-label="Close preview"
            className="w-7 h-7 rounded-full grid place-items-center hover:bg-white/14 text-[#B9AFA4] hover:text-[#FAF9F7] shrink-0 cursor-pointer transition-colors"
          >
            <X size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
};
