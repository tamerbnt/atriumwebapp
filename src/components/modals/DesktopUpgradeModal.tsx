import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Globe,
  KeyRound,
  Laptop,
  ShieldCheck,
  Store,
  Users,
  X,
} from 'lucide-react';
import { KineticModalShell } from '../ui/kinetic/KineticModalShell';
import {
  shallowEqualObjects,
  useAtriumSelector,
  selectCurrentBusinessFromState,
} from '../../services/store';
import {
  formatLicensingAmount,
  LICENSING_CONFIG,
  resolveMembershipUpgradeContext,
  TIER_CATALOG_SPECS,
  type DesktopUpgradeReason,
  type PaidTierKey,
  type QuotaMetric,
} from '../../utils/membershipUpgradeContext';
import {
  CATEGORY_SHOWCASE_META,
  getCategoryShowcaseLqip,
  isCategoryPhotoDecoded,
} from '../auth/categoryShowcaseAssets';
import {
  BRAND_COLORS,
  LOCKUP_METRICS,
  MARK_DIAMOND,
  MARK_PETALS,
} from '../../atrium/components/Logo/atriumBrandData';
import type { BusinessCategory } from '../../types/index';

export interface DesktopUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenVoucherModal?: () => void;
  onLaunchPaywall?: (
    targetTier: PaidTierKey,
    reason: DesktopUpgradeReason,
    autoOpenKeyDropdown?: boolean
  ) => void;
  reason?: DesktopUpgradeReason;
  previewCategory?: BusinessCategory;
  previewTargetTier?: PaidTierKey | null;
}

/**
 * Exact focal points verified against the native 1376x768 (1.79:1) hero stills
 * so every subject stays cleanly centered in the inset split photo card.
 */
export const HERO_FOCAL_POSITION: Record<BusinessCategory, string> = {
  pos_inventory: '64% 32%',
  appointment_service: '56% 28%',
  medical_clinic: '44% 28%',
  construction_contractor: '52% 28%',
  freelance_solo: '58% 30%',
  membership_session: '52% 28%',
  auto_garage: '56% 28%',
  trading_commercial: '50% 24%',
  project_milestone: '58% 30%',
  education_cohort: '42% 28%',
  legal_accounting: '44% 26%',
  real_estate: '54% 28%',
  logistics_delivery: '50% 26%',
  manufacturing_production: '54% 26%',
  rental_booking: '58% 28%',
  agriculture_farming: '48% 26%',
};

function getQuotaIcon(key: QuotaMetric['key']) {
  switch (key) {
    case 'businesses':
      return Store;
    case 'branches':
      return Building2;
    case 'devices':
      return Laptop;
    case 'staff':
    default:
      return Users;
  }
}

function getNextLimitForMetric(key: QuotaMetric['key'], targetTier: PaidTierKey): number {
  const spec = TIER_CATALOG_SPECS[targetTier];
  switch (key) {
    case 'businesses':
      return spec.maxBusinesses;
    case 'branches':
      return spec.maxBranches;
    case 'devices':
      return spec.maxDevices;
    case 'staff':
    default:
      return spec.maxUsers;
  }
}

function getReasonQuotaKey(reason: DesktopUpgradeReason): QuotaMetric['key'] | null {
  switch (reason) {
    case 'business_limit':
      return 'businesses';
    case 'branch_limit':
      return 'branches';
    case 'device_limit':
      return 'devices';
    case 'staff_limit':
      return 'staff';
    default:
      return null;
  }
}

export const AtriumBrandMark: React.FC<{ size?: number }> = ({ size = 24 }) => {
  const spec = LOCKUP_METRICS.mark;
  const [cx, cy] = spec.center;
  return (
    <svg
      aria-hidden="true"
      viewBox={spec.viewBox}
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="block shrink-0 select-none"
    >
      <g transform={`translate(${cx} ${cy})`}>
        {MARK_PETALS.map((d, idx) => (
          <path key={idx} d={d} fill="#14110F" />
        ))}
        <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} />
      </g>
    </svg>
  );
};

export const DesktopUpgradeModal: React.FC<DesktopUpgradeModalProps> = ({
  isOpen,
  onClose,
  onOpenVoucherModal,
  onLaunchPaywall,
  reason = 'general',
  previewCategory,
  previewTargetTier,
}) => {
  const titleId = useId();
  const {
    subscription,
    businesses,
    branches,
    devices,
    staff,
    currentBusiness,
    currentBusinessCurrency,
    language,
    networkMode,
  } = useAtriumSelector(
    (s) => ({
      subscription: s.subscription,
      businesses: s.businesses,
      branches: s.branches,
      devices: s.devices,
      staff: s.staff,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessCurrency: s.currentBusinessId
        ? s.businessConfigs?.[s.currentBusinessId]?.currency
        : undefined,
      language: s.language,
      networkMode: s.networkMode || 'online',
    }),
    shallowEqualObjects
  );

  const activeCurrency = (currentBusinessCurrency || LICENSING_CONFIG.defaultCurrency).toUpperCase();

  const effectiveCategory =
    previewCategory || currentBusiness?.category || 'membership_session';

  const ctx = useMemo(
    () =>
      resolveMembershipUpgradeContext({
        subscription,
        businesses,
        branches,
        devices,
        staff,
        category: effectiveCategory,
        reason,
        language,
        targetTierOverride: previewTargetTier ?? undefined,
      }),
    [
      subscription,
      businesses,
      branches,
      devices,
      staff,
      effectiveCategory,
      reason,
      language,
      previewTargetTier,
    ]
  );

  const isRtl = language === 'ar';
  const isFr = language === 'fr';
  const isCelebration = ctx.isAlreadyUpgraded && reason === 'general';
  const limitQuotaKey = getReasonQuotaKey(reason);
  const isLimitReason = limitQuotaKey !== null;
  const targetSpec = TIER_CATALOG_SPECS[ctx.activeDisplayTier];
  const unlockBullets = targetSpec.unlockBullets[language] || targetSpec.unlockBullets.en;
  const secondaryBullets = unlockBullets.slice(1);

  const photoMeta =
    CATEGORY_SHOWCASE_META[ctx.category] || CATEGORY_SHOWCASE_META.membership_session;
  const photoFocalPosition =
    HERO_FOCAL_POSITION[ctx.category] || photoMeta?.objectPosition || '50% 28%';
  const lqip = getCategoryShowcaseLqip(ctx.category);
  const [photoLoaded, setPhotoLoaded] = useState(() => isCategoryPhotoDecoded(ctx.category));
  const [displayedPhotoUrl, setDisplayedPhotoUrl] = useState<string | null>(
    photoMeta?.imageUrl || null
  );
  const [displayedFocal, setDisplayedFocal] = useState<string>(photoFocalPosition);

  useEffect(() => {
    const nextUrl = photoMeta?.imageUrl || null;
    if (!nextUrl) return;
    if (isCategoryPhotoDecoded(ctx.category)) {
      setDisplayedPhotoUrl(nextUrl);
      setDisplayedFocal(photoFocalPosition);
      setPhotoLoaded(true);
      return;
    }
    setPhotoLoaded(false);
    const img = new Image();
    img.src = nextUrl;
    let cancelled = false;
    const commit = () => {
      if (cancelled) return;
      setDisplayedPhotoUrl(nextUrl);
      setDisplayedFocal(photoFocalPosition);
      setPhotoLoaded(true);
    };
    if (img.complete) {
      commit();
    } else {
      img.onload = commit;
      img.onerror = commit;
    }
    return () => {
      cancelled = true;
    };
  }, [ctx.category, photoMeta?.imageUrl, photoFocalPosition]);

  const showPriceAnchor = !isCelebration || Boolean(previewTargetTier);
  const startingPriceText = useMemo(() => {
    const price = formatLicensingAmount(targetSpec.monthlyDzd, language, activeCurrency);
    const days = LICENSING_CONFIG.refundGuaranteeDays;
    if (isRtl) {
      return `ابتداءً من ${price}/شهر · ضمان ${days} يوماً`;
    }
    if (isFr) {
      return `Dès ${price}/mois · Garantie ${days} j`;
    }
    return `From ${price}/mo · ${days}-day refund`;
  }, [targetSpec.monthlyDzd, language, activeCurrency, isRtl, isFr]);

  const closeLabel = isRtl ? 'إغلاق' : isFr ? 'Fermer' : 'Close';

  const statusLabel = useMemo(() => {
    if (ctx.isExpiredOrGrace) {
      return isRtl
        ? 'انتهت صلاحية الترخيص'
        : isFr
        ? 'Licence expirée'
        : 'License expired';
    }
    if (limitQuotaKey) {
      if (limitQuotaKey === 'businesses') {
        return isRtl
          ? 'تم بلوغ حد المنشآت'
          : isFr
          ? 'Limite de commerces atteinte'
          : 'Business limit reached';
      }
      if (limitQuotaKey === 'branches') {
        return isRtl
          ? 'تم بلوغ حد الفروع'
          : isFr
          ? 'Limite de succursales atteinte'
          : 'Branch limit reached';
      }
      if (limitQuotaKey === 'staff') {
        return isRtl
          ? 'تم بلوغ حد المستخدمين'
          : isFr
          ? 'Limite d’utilisateurs atteinte'
          : 'User limit reached';
      }
      return isRtl
        ? 'تم بلوغ حد الأجهزة'
        : isFr
        ? 'Limite d’appareils atteinte'
        : 'Device limit reached';
    }
    if (ctx.currentTier === 'trial') {
      const days = ctx.trialDaysRemaining ?? 14;
      return isRtl
        ? `تجربة · متبقٍ ${days} يوم`
        : isFr
        ? `Essai · ${days} j restants`
        : `Trial · ${days}d left`;
    }
    if (isCelebration) {
      return ctx.isLifetime
        ? isRtl
          ? 'ترخيص دائم نشط'
          : isFr
          ? 'Licence perpétuelle active'
          : 'Lifetime license active'
        : isRtl
        ? 'خطة نشطة'
        : isFr
        ? 'Offre active'
        : 'Active plan';
    }
    return isRtl
      ? `الانتقال إلى ${targetSpec.name}`
      : isFr
      ? `Évoluer vers ${targetSpec.name}`
      : `Upgrade to ${targetSpec.name}`;
  }, [
    ctx.isExpiredOrGrace,
    ctx.currentTier,
    ctx.trialDaysRemaining,
    ctx.isLifetime,
    limitQuotaKey,
    isCelebration,
    isRtl,
    isFr,
    targetSpec.name,
  ]);

  const compactCtaLabel = useMemo(() => {
    if (ctx.currentTier === 'scale' && !ctx.isExpiredOrGrace && !previewTargetTier) {
      return isRtl ? 'إدارة الترخيص والخطط' : isFr ? 'Voir les formules' : 'View Plans';
    }
    if (ctx.isExpiredOrGrace) {
      return isRtl ? 'إعادة تفعيل الباقة' : isFr ? 'Réactiver ma licence' : 'Reactivate Plan';
    }
    return isRtl
      ? `استكشف ${targetSpec.name}`
      : isFr
      ? `Découvrir ${targetSpec.name}`
      : `Explore ${targetSpec.name}`;
  }, [ctx.currentTier, ctx.isExpiredOrGrace, previewTargetTier, isRtl, isFr, targetSpec.name]);

  const capacityStats = useMemo(
    () => [
      {
        value: targetSpec.maxBusinesses,
        label: isRtl
          ? targetSpec.maxBusinesses > 1
            ? 'منشآت'
            : 'منشأة'
          : isFr
          ? targetSpec.maxBusinesses > 1
            ? 'Commerces'
            : 'Commerce'
          : targetSpec.maxBusinesses > 1
          ? 'Businesses'
          : 'Business',
      },
      {
        value: targetSpec.maxBranches,
        label: isRtl
          ? targetSpec.maxBranches > 1
            ? 'فروع'
            : 'فرع'
          : isFr
          ? targetSpec.maxBranches > 1
            ? 'Succursales'
            : 'Succursale'
          : targetSpec.maxBranches > 1
          ? 'Branches'
          : 'Branch',
      },
      {
        value: targetSpec.maxUsers,
        label: isRtl
          ? 'مستخدمين'
          : isFr
          ? 'Utilisateurs'
          : 'Users',
      },
    ],
    [targetSpec.maxBusinesses, targetSpec.maxBranches, targetSpec.maxUsers, isRtl, isFr]
  );

  const focusedQuota = useMemo(
    () => (limitQuotaKey ? ctx.quotas.find((q) => q.key === limitQuotaKey) || null : null),
    [ctx.quotas, limitQuotaKey]
  );

  const handlePrimaryLaunch = () => {
    if (onLaunchPaywall) {
      onLaunchPaywall(ctx.activeDisplayTier, reason, false);
      return;
    }
    if (onOpenVoucherModal) {
      onClose();
      onOpenVoucherModal();
      return;
    }
    onClose();
  };

  const handleLicenseKeyJump = () => {
    if (onLaunchPaywall) {
      onLaunchPaywall(ctx.activeDisplayTier, reason, true);
      return;
    }
    if (onOpenVoucherModal) {
      onClose();
      onOpenVoucherModal();
      return;
    }
    onClose();
  };

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-[940px]"
      zIndexClass="z-[9990]"
      ariaLabelledBy={titleId}
      dir={isRtl ? 'rtl' : 'ltr'}
      scrimClassName="bg-[#14110F]/30 backdrop-blur-[8px]"
    >
      <div
        data-pal="default"
        data-theme="light"
        data-mode="light"
        data-upgrade-modal="true"
        data-current-tier={ctx.currentTier}
        data-target-tier={ctx.activeDisplayTier}
        data-upgrade-category={ctx.category}
        style={{ backgroundColor: '#FFFFFF' }}
        className="relative w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-[28px] border border-[rgba(20,17,15,0.08)] text-[#14110F] shadow-[0_36px_90px_-20px_rgba(20,17,15,0.22),0_6px_20px_-6px_rgba(20,17,15,0.07)]"
      >
        {networkMode === 'force_skeleton' ? (
          <div className="flex flex-col-reverse md:flex-row items-stretch animate-pulse">
            <div className="md:w-[41%] px-6 sm:px-8 py-7 flex flex-col items-center justify-center gap-4">
              <div className="w-6 h-6 rounded-full bg-[rgba(20,17,15,0.08)]" />
              <div className="w-40 h-3.5 rounded bg-[rgba(20,17,15,0.06)]" />
              <div className="w-48 h-8 rounded bg-[rgba(20,17,15,0.09)]" />
              <div className="w-full h-16 rounded-[14px] bg-[#FAF9F7] mt-1" />
              <div className="w-full h-12 rounded-[13px] bg-[rgba(20,17,15,0.12)] mt-1" />
            </div>
            <div className="md:w-[59%] shrink-0 p-2.5 md:p-3">
              <div className="w-full aspect-[16/9] md:aspect-[16/10] rounded-[18px] bg-[#ECE9E4]" />
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse md:flex-row items-stretch">
            {/* LEFT COLUMN: Full white editorial surface (mirrored to right in RTL) */}
            <div className="min-w-0 md:w-[41%] shrink-0 px-6 sm:px-7 md:px-8 py-6 sm:py-7 flex flex-col justify-between gap-5">
              {/* Centered Brand Mark + Motivation / Status + Plan Name (no subtitle) */}
              <div className="flex flex-col items-center text-center gap-2 pt-1 md:pt-2">
                <div className="mb-1">
                  <AtriumBrandMark size={24} />
                </div>

                <div className="inline-flex items-center justify-center gap-2 max-w-[34ch]">
                  {ctx.isAlertState && (
                    <span
                      aria-hidden="true"
                      className="w-[7px] h-[7px] rounded-full shrink-0"
                      style={{ backgroundColor: ctx.accentHex }}
                    />
                  )}
                  <span
                    data-upgrade-motivation="true"
                    className="text-[13px] leading-[18px] font-medium tracking-[-0.005em] rtl:tracking-normal"
                    style={{
                      color: ctx.isAlertState ? ctx.accentHex : '#6E6A65',
                    }}
                  >
                    {ctx.isAlertState ? statusLabel : ctx.motivationalTagline}
                  </span>
                </div>

                <h2
                  id={titleId}
                  style={{
                    fontFamily: isRtl ? "'Cairo', var(--font-sans)" : 'var(--font-sans)',
                    textWrap: 'balance',
                  }}
                  className="text-[26px] sm:text-[28px] font-semibold leading-[1.14] tracking-[-0.03em] rtl:tracking-normal text-[#14110F]"
                >
                  <span>{isRtl ? 'أتريوم' : 'Atrium'} </span>
                  <span>{targetSpec.name}</span>
                </h2>
              </div>

              {/* Scannable Capacity Strip / Expansion Meter / Active Grid */}
              <div className="flex flex-col gap-4">
                {ctx.isExpiredOrGrace && (
                  <div
                    role="status"
                    className="rounded-[12px] bg-[#FDF7F5] px-3.5 py-2.5 text-center"
                  >
                    <span className="text-[12.5px] leading-[18px] font-medium text-[#9E2610]">
                      {isRtl
                        ? 'فعّل مفتاحاً جديداً لاستعادة كامل الصلاحيات دون فقدان بياناتك.'
                        : isFr
                        ? 'Réactivez votre licence pour reprendre sans perte de données.'
                        : 'Reactivate your license to resume with all data intact.'}
                    </span>
                  </div>
                )}

                {isLimitReason && focusedQuota ? (
                  <div className="flex flex-col gap-3">
                    {/* Expansion meter on soft warm tray */}
                    <div className="rounded-[14px] bg-[#FAF9F7] px-4 py-3.5 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {(() => {
                            const QuotaIcon = getQuotaIcon(focusedQuota.key);
                            return (
                              <QuotaIcon
                                size={15}
                                strokeWidth={1.85}
                                aria-hidden="true"
                                className="text-[#14110F] shrink-0"
                              />
                            );
                          })()}
                          <span className="text-[13.5px] font-medium text-[#14110F] truncate">
                            {focusedQuota.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[13px] tabular-nums shrink-0">
                          <span className="font-semibold text-[#14110F]">
                            {focusedQuota.used}/{focusedQuota.unlimited ? '∞' : focusedQuota.max}
                          </span>
                          <ArrowRight
                            size={12}
                            strokeWidth={2}
                            aria-hidden="true"
                            className="text-[#6E6A65] rtl:rotate-180"
                          />
                          <span className="font-semibold text-[#14110F]">
                            {getNextLimitForMetric(focusedQuota.key, ctx.activeDisplayTier)}
                          </span>
                        </div>
                      </div>

                      {/* Filled current bar inside full target-cap expansion track */}
                      {(() => {
                        const nextMax = getNextLimitForMetric(
                          focusedQuota.key,
                          ctx.activeDisplayTier
                        );
                        const currentShare =
                          nextMax > 0 ? Math.min(100, (focusedQuota.max / nextMax) * 100) : 100;
                        const usedShare =
                          nextMax > 0
                            ? Math.min(currentShare, (focusedQuota.used / nextMax) * 100)
                            : focusedQuota.percentageUsed;
                        return (
                          <div className="relative w-full h-[6px] rounded-full bg-[rgba(20,17,15,0.06)] overflow-hidden">
                            <div
                              className="absolute inset-y-0 start-0 rounded-full bg-[rgba(20,17,15,0.12)]"
                              style={{ width: `${Math.max(12, currentShare)}%` }}
                            />
                            <div
                              className="absolute inset-y-0 start-0 rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max(focusedQuota.used > 0 ? 8 : 0, usedShare)}%`,
                                backgroundColor: focusedQuota.isAtLimit
                                  ? ctx.accentHex
                                  : '#14110F',
                              }}
                            />
                          </div>
                        );
                      })()}
                    </div>

                    {/* 3-column target capacity strip */}
                    <div className="rounded-[14px] bg-[#FAF9F7] px-2 py-3 grid grid-cols-3 divide-x divide-[rgba(20,17,15,0.08)] rtl:divide-x-reverse text-center">
                      {capacityStats.map((stat) => (
                        <div key={stat.label} className="flex flex-col items-center gap-0.5 px-1">
                          <span className="text-[19px] leading-[1.1] font-semibold tracking-[-0.025em] tabular-nums text-[#14110F]">
                            {stat.value}
                          </span>
                          <span className="text-[11.5px] leading-[15px] text-[#6E6A65] truncate max-w-full">
                            {stat.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : isCelebration ? (
                  <div
                    role="list"
                    className="rounded-[14px] bg-[#FAF9F7] p-1.5 grid grid-cols-2 gap-1"
                  >
                    {ctx.quotas.slice(0, 4).map((q) => {
                      const QuotaIcon = getQuotaIcon(q.key);
                      return (
                        <div
                          key={q.key}
                          role="listitem"
                          className="rounded-[10px] bg-[#FFFFFF] px-3 py-2.5 flex flex-col items-center text-center gap-1"
                        >
                          <div className="inline-flex items-center gap-1.5 text-[#6E6A65]">
                            <QuotaIcon size={13} strokeWidth={1.8} aria-hidden="true" />
                            <span className="text-[11.5px] truncate">{q.label}</span>
                          </div>
                          <span className="text-[16px] font-semibold tabular-nums text-[#14110F]">
                            {q.used} / {q.unlimited ? '∞' : q.max}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {/* 3-column horizontal capacity strip */}
                    <div className="rounded-[14px] bg-[#FAF9F7] px-2 py-3.5 grid grid-cols-3 divide-x divide-[rgba(20,17,15,0.08)] rtl:divide-x-reverse text-center">
                      {capacityStats.map((stat) => (
                        <div key={stat.label} className="flex flex-col items-center gap-0.5 px-1">
                          <span className="text-[20px] leading-[1.1] font-semibold tracking-[-0.025em] tabular-nums text-[#14110F]">
                            {stat.value}
                          </span>
                          <span className="text-[12px] leading-[16px] text-[#6E6A65] truncate max-w-full">
                            {stat.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Bare monochrome icon differentiators */}
                    <div role="list" className="flex flex-col gap-2.5 px-1">
                      {secondaryBullets.map((bullet, idx) => {
                        const Icon = idx === 0 ? Globe : ShieldCheck;
                        return (
                          <div
                            key={idx}
                            role="listitem"
                            className="flex items-start gap-2.5 text-start"
                          >
                            <Icon
                              size={15}
                              strokeWidth={1.8}
                              aria-hidden="true"
                              className="text-[#14110F] shrink-0 mt-[2px]"
                            />
                            <span className="text-[13px] leading-[18.5px] text-[#4E4A46]">
                              {bullet}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Tactile Actions */}
              <div className="flex flex-col items-center gap-1.5 w-full">
                <button
                  type="button"
                  data-no-liquid="true"
                  data-sound="select"
                  data-upgrade-launch-paywall="true"
                  onClick={handlePrimaryLaunch}
                  className="group w-full min-h-[48px] px-5 py-3 rounded-[13px] bg-[#14110F] hover:bg-[#26221F] active:scale-[0.99] text-[#FFFFFF] text-[14.5px] font-semibold tracking-[-0.01em] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-8px_rgba(20,17,15,0.42)] inline-flex items-center justify-center gap-2 cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2"
                >
                  <span>{compactCtaLabel}</span>
                  <ArrowRight
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  />
                </button>

                <button
                  type="button"
                  data-no-liquid="true"
                  data-upgrade-license-shortcut="true"
                  onClick={handleLicenseKeyJump}
                  className="w-full min-h-[36px] px-3 inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-[#6E6A65] hover:text-[#14110F] hover:bg-[rgba(20,17,15,0.035)] transition-colors cursor-pointer rounded-[10px] focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2"
                >
                  <KeyRound size={13.5} strokeWidth={1.85} aria-hidden="true" />
                  <span>{ctx.secondaryLinkLabel}</span>
                </button>

                {showPriceAnchor && (
                  <p className="pt-0.5 text-[11.5px] leading-[16px] text-[#8A857F] text-center tabular-nums">
                    {startingPriceText}
                  </p>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Framed inset landscape photo card preserving native 16:9 composition */}
            <div className="md:w-[59%] min-w-0 p-2.5 pb-0 md:p-3 flex">
              <div
                className="relative w-full aspect-[16/9] md:aspect-auto md:min-h-[380px] rounded-[18px] overflow-hidden ring-1 ring-inset ring-black/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] select-none bg-[#100D0B]"
                style={{
                  backgroundImage: lqip ? `url(${lqip})` : undefined,
                  backgroundSize: 'cover',
                  backgroundPosition: photoFocalPosition,
                }}
              >
                {displayedPhotoUrl && (
                  <img
                    src={displayedPhotoUrl}
                    alt=""
                    decoding="async"
                    style={{
                      objectPosition: displayedFocal,
                    }}
                    className={`w-full h-full object-cover transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
                      photoLoaded ? 'opacity-100 scale-100' : 'opacity-70 scale-[1.015]'
                    }`}
                  />
                )}

                {/* Whisper-thin corner scrim only behind the close control */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: isRtl
                      ? 'radial-gradient(circle at 0% 0%, rgba(20,17,15,0.22) 0%, rgba(20,17,15,0) 36%)'
                      : 'radial-gradient(circle at 100% 0%, rgba(20,17,15,0.22) 0%, rgba(20,17,15,0) 36%)',
                  }}
                />

                {/* Close button nestled neatly inside top-end corner of photo card */}
                <button
                  type="button"
                  data-no-liquid="true"
                  onClick={onClose}
                  aria-label={closeLabel}
                  className="absolute top-3 end-3 z-20 w-8 h-8 rounded-full grid place-items-center bg-[#FFFFFF]/88 hover:bg-[#FFFFFF] text-[#14110F] border border-black/[0.06] shadow-[0_2px_12px_rgba(20,17,15,0.16)] backdrop-blur-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2"
                >
                  <X size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </KineticModalShell>
  );
};
