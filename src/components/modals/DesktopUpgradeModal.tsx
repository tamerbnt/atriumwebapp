import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileDown,
  KeyRound,
  Laptop,
  Sparkles,
  X,
} from 'lucide-react';
import { KineticModalShell } from '../ui/kinetic/KineticModalShell';
import { AtriumButton } from '../ui/AtriumButton';
import { notifyModalValidationError } from '@/atrium/core';
import {
  selectCurrentBranchFromState,
  selectCurrentBusinessFromState,
  selectCurrentFreelanceClientsFromState,
  selectCurrentFreelanceInvoicesFromState,
  selectCurrentMembersFromState,
  selectCurrentProductsFromState,
  selectCurrentSalesFromState,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../services/store';
import {
  resolveMembershipUpgradeContext,
  TIER_CATALOG_SPECS,
  type DesktopUpgradeReason,
  type PaidTierKey,
} from '../../utils/membershipUpgradeContext';
import { validateVoucherCode } from '../../utils/rules';
import { isDemoModeEnabled } from '../../lib/supabase/tenantContext';
import { V7ModalHaloArtwork } from '../common/V7MembershipArtwork';

export interface DesktopUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenVoucherModal?: () => void;
  reason?: DesktopUpgradeReason;
}

const PAID_TIER_ORDER: PaidTierKey[] = ['starter', 'pro', 'enterprise'];

export const DesktopUpgradeModal: React.FC<DesktopUpgradeModalProps> = ({
  isOpen,
  onClose,
  onOpenVoucherModal,
  reason = 'general',
}) => {
  const titleId = useId();
  const { redeemVoucher } = useAtriumActions();
  const {
    subscription,
    businesses,
    branches,
    devices,
    staff,
    currentBusiness,
    currentBranch,
    currentUser,
    members,
    products,
    freelanceClients,
    freelanceInvoices,
    sales,
    language,
    motionTier,
    networkMode,
  } = useAtriumSelector(
    (s) => ({
      subscription: s.subscription,
      businesses: s.businesses,
      branches: s.branches,
      devices: s.devices,
      staff: s.staff,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      currentUser: s.currentUser,
      members: selectCurrentMembersFromState(s),
      products: selectCurrentProductsFromState(s),
      freelanceClients: selectCurrentFreelanceClientsFromState(s),
      freelanceInvoices: selectCurrentFreelanceInvoicesFromState(s),
      sales: selectCurrentSalesFromState(s),
      language: s.language,
      motionTier: s.motionTier,
      networkMode: s.networkMode || 'online',
    }),
    shallowEqualObjects
  );

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<PaidTierKey | null>(null);
  const [showDesktopTools, setShowDesktopTools] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherStatus, setVoucherStatus] = useState<{
    success: boolean;
    text: string;
  } | null>(null);
  const [justRedeemed, setJustRedeemed] = useState(false);
  const [downloadingPlatform, setDownloadingPlatform] = useState<string | null>(null);
  const [exportedStatus, setExportedStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setIsDrawerOpen(false);
      setSelectedTier(null);
      setShowDesktopTools(false);
      setVoucherStatus(null);
      setJustRedeemed(false);
    }
  }, [isOpen]);

  const ctx = useMemo(
    () =>
      resolveMembershipUpgradeContext({
        subscription,
        businesses,
        branches,
        devices,
        staff,
        category: currentBusiness?.category || 'membership_session',
        reason,
        language,
        targetTierOverride: selectedTier,
      }),
    [
      subscription,
      businesses,
      branches,
      devices,
      staff,
      currentBusiness?.category,
      reason,
      language,
      selectedTier,
    ]
  );

  const isRtl = language === 'ar';
  const activeTierSpec = TIER_CATALOG_SPECS[ctx.activeDisplayTier];
  const isCelebration = justRedeemed || (ctx.isAlreadyUpgraded && reason === 'general' && !selectedTier);

  const handlePrimaryCtaClick = () => {
    setIsDrawerOpen(true);
    if (ctx.isPerpetualTopTier && !selectedTier) {
      setShowDesktopTools(true);
    }
  };

  const handleRedeemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherStatus(null);
    const trimmed = voucherCode.trim().toUpperCase();
    const precheck = validateVoucherCode(trimmed);
    if (!precheck.isValid) {
      notifyModalValidationError();
      setVoucherStatus({
        success: false,
        text:
          language === 'ar'
            ? 'صيغة الرمز غير صالحة. الصيغة المطلوبة: ATR-[STARTER|PRO|ENTERPRISE]-LIFE-XXXX-XXXX'
            : language === 'fr'
            ? 'Format invalide. Attendu : ATR-[STARTER|PRO|ENTERPRISE]-LIFE-XXXX-XXXX'
            : precheck.error || 'Invalid voucher format.',
      });
      return;
    }

    const res = redeemVoucher(trimmed);
    if (res.success) {
      setVoucherStatus({
        success: true,
        text:
          language === 'ar'
            ? `تم تفعيل باقة ${res.plan?.name || ''} مدى الحياة بنجاح!`
            : language === 'fr'
            ? `Licence perpétuelle ${res.plan?.name || ''} activée avec succès !`
            : res.message,
      });
      setVoucherCode('');
      setSelectedTier(null);
      setJustRedeemed(true);
    } else {
      notifyModalValidationError();
      setVoucherStatus({
        success: false,
        text: res.message,
      });
    }
  };

  const handleDownload = (platform: 'windows' | 'mac') => {
    if (!isDemoModeEnabled()) {
      setExportedStatus(
        language === 'ar'
          ? 'النسخة المكتبية غير متوفرة للتنزيل المباشر حالياً — يمكنك المتابعة عبر تطبيق الويب السحابي PWA.'
          : language === 'fr'
          ? 'Installateur natif indisponible au téléchargement — utilisez l’application Web / PWA synchronisée.'
          : 'Native desktop binary is unavailable for direct download — continue using the synced Web / PWA workspace.'
      );
      return;
    }
    setDownloadingPlatform(platform);
    setTimeout(() => {
      setDownloadingPlatform(null);
      const manifest = {
        app: 'Atrium Desktop ERP & CRM',
        version: '2026.4.1-pro',
        targetPlatform: platform,
        userEmail: currentUser.email,
        businessId: currentBusiness.id,
        plan: ctx.currentPlanName,
        supabaseCloudSync: 'enabled',
        instructions: [
          '1. Install Atrium Desktop on your Windows / macOS workstation.',
          '2. Sign in with the SAME Google account: ' + currentUser.email,
          '3. Your business data will automatically pull down from Supabase Cloud in seconds.',
          '4. Activate your multi-branch lifetime license voucher in Settings -> License.',
        ],
      };
      const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `atrium-desktop-installer-${platform}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 900);
  };

  const handleExportDataBackup = () => {
    try {
      const backupPayload = {
        exportedAt: new Date().toISOString(),
        user: currentUser,
        business: currentBusiness,
        branch: currentBranch,
        statistics: {
          membersCount: members.length,
          productsCount: products.length,
          freelanceClientsCount: freelanceClients.length,
          invoicesCount: freelanceInvoices.length,
          salesCount: sales.length,
        },
        data: {
          members,
          products,
          freelanceClients,
          freelanceInvoices,
          sales,
        },
      };

      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `atrium-${currentBusiness.name.toLowerCase().replace(/\s+/g, '_')}-cloud-backup.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportedStatus(
        language === 'ar'
          ? 'تم تحميل النسخة الاحتياطية بنجاح.'
          : language === 'fr'
          ? 'Sauvegarde JSON téléchargée avec succès.'
          : 'JSON backup downloaded successfully.'
      );
      setTimeout(() => setExportedStatus(null), 4000);
    } catch (err) {
      void err;
    }
  };

  const closeLabel =
    language === 'ar' ? 'إغلاق' : language === 'fr' ? 'Fermer' : 'Close';

  const currentTierBadgeText =
    ctx.isExpiredOrGrace
      ? language === 'ar'
        ? 'منتهية الصلاحية'
        : language === 'fr'
        ? 'Expiré'
        : 'Expired'
      : ctx.currentTier === 'trial'
      ? language === 'ar'
        ? `فترة تجريبية · ${ctx.trialDaysRemaining ?? 14} يوم`
        : language === 'fr'
        ? `Essai · ${ctx.trialDaysRemaining ?? 14} j`
        : `Trial · ${ctx.trialDaysRemaining ?? 14}d left`
      : ctx.isLifetime
      ? `${ctx.currentPlanName} · ${language === 'ar' ? 'مدى الحياة' : language === 'fr' ? 'Perpétuel' : 'Lifetime'}`
      : ctx.currentPlanName;

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass={isDrawerOpen ? 'max-w-[560px]' : 'max-w-[460px]'}
      zIndexClass="z-[9990]"
      ariaLabelledBy={titleId}
      dir={isRtl ? 'rtl' : 'ltr'}
      scrimClassName="bg-black/72 backdrop-blur-[3px]"
    >
      <div
        data-sq="panel"
        data-sq-border="solid"
        data-upgrade-modal="true"
        data-current-tier={ctx.currentTier}
        data-target-tier={ctx.activeDisplayTier}
        style={
          {
            backgroundColor: '#100D0B',
            '--sq-stroke': 'rgba(251, 248, 245, 0.12)',
          } as React.CSSProperties
        }
        className="relative w-full max-h-[90vh] overflow-hidden rounded-[24px] text-[#FBF8F5] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
      >
        {/* Top-corner close control (>= 40px touch target) */}
        <button
          type="button"
          data-no-liquid="true"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute top-3.5 right-3.5 rtl:right-auto rtl:left-3.5 z-20 w-10 h-10 rounded-full flex items-center justify-center text-[#CFC6BC] hover:text-[#FBF8F5] bg-[#100D0B]/70 hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="max-h-[90vh] overflow-y-auto overflow-x-hidden flex flex-col">
        {networkMode === 'force_skeleton' ? (
          <div className="p-8 relative z-10 flex flex-col items-center gap-5 animate-pulse">
            <div className="w-full h-[220px] rounded-[16px] bg-white/5" />
            <div className="w-48 h-8 rounded bg-white/10" />
            <div className="w-72 h-4 rounded bg-white/5" />
            <div className="w-44 h-11 rounded-full bg-white/15 mt-2" />
          </div>
        ) : (
          <div className="flex flex-col">
            {/* 02 · Picture Fades Out — Variation 3 (Single Halo & Motion) */}
            <V7ModalHaloArtwork
              category={ctx.category}
              haloPalette={ctx.haloPalette}
              accentHex={ctx.accentHex}
              motionTier={motionTier}
              isRtl={isRtl}
              isAlertState={ctx.isAlertState}
              isCelebration={isCelebration}
              className="h-[228px] sm:h-[256px] relative z-[3]"
            />

            {/* 01 · Centered Stack */}
            <div className="px-6 sm:px-8 pb-7 -mt-3 relative z-10 flex flex-col items-center text-center">
              {/* 03 · One Accent Word Headline */}
              <h2
                id={titleId}
                style={{
                  fontFamily: isRtl
                    ? "'Cairo', 'Barlow Condensed', sans-serif"
                    : "'Barlow Condensed', 'Inter', sans-serif",
                  textWrap: 'balance',
                }}
                className="text-[34px] sm:text-[42px] font-bold leading-[1.04] tracking-[0.025em] uppercase text-[#FBF8F5]"
              >
                <span>{ctx.headlinePrefix} </span>
                <span style={{ color: ctx.accentHex }}>{ctx.headlineAccentWord}</span>
              </h2>

              {/* One crisp contextual sentence */}
              <p className="mt-3 text-[15px] leading-[1.55] text-[#B9AFA4] max-w-[38ch]">
                {ctx.sentence}
              </p>

              {/* 04 · Soft Glow Button */}
              <div className="mt-6 flex flex-col items-center gap-2.5 w-full">
                <button
                  type="button"
                  data-no-liquid="true"
                  data-sound="select"
                  onClick={handlePrimaryCtaClick}
                  style={{
                    backgroundColor: '#FBF8F5',
                    color: '#100D0B',
                    boxShadow: `0 0 34px -4px ${ctx.accentHex}85, 0 12px 26px -10px rgba(0, 0, 0, 0.85)`,
                  }}
                  className="min-h-[44px] px-7 py-2.5 rounded-full text-[14.5px] font-semibold tracking-[0.01em] inline-flex items-center justify-center gap-2 cursor-pointer transition-transform duration-150 hover:scale-[1.02] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
                >
                  <Sparkles style={{ color: '#100D0B' }} size={16} strokeWidth={2} aria-hidden="true" />
                  <span>{ctx.primaryCtaLabel}</span>
                </button>

                {/* Quiet secondary text link */}
                <button
                  type="button"
                  data-no-liquid="true"
                  onClick={() => setIsDrawerOpen((prev) => !prev)}
                  className="min-h-[40px] px-3 inline-flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#B9AFA4] hover:text-[#FBF8F5] transition-colors cursor-pointer"
                >
                  <span>{ctx.secondaryLinkLabel}</span>
                  <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className={`transition-transform duration-150 ${isDrawerOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Inline Plan Comparison & License Voucher Drawer */}
              {isDrawerOpen && (
                <div
                  data-upgrade-drawer="true"
                  className="mt-4 pt-5 border-t border-white/10 w-full text-start flex flex-col gap-5"
                >
                  {/* Live Membership & Quota Strip (unboxed typographic · separators, tabular-nums) */}
                  <div className="flex flex-col gap-1.5 px-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="font-semibold text-[#FBF8F5]">{currentTierBadgeText}</span>
                      <span className="text-[#9B9085] truncate">{currentBusiness?.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#B9AFA4] tabular-nums">
                      {ctx.quotas.map((q, idx) => (
                        <React.Fragment key={q.key}>
                          {idx > 0 && <span aria-hidden="true" className="text-white/25">·</span>}
                          <span
                            style={
                              q.isAtLimit
                                ? { color: '#FF8A82' }
                                : q.isNearLimit
                                ? { color: '#F2B632' }
                                : undefined
                            }
                          >
                            {q.label}{' '}
                            <strong className="font-semibold text-[#FBF8F5]">
                              {q.unlimited ? `${q.used}/∞` : `${q.used}/${q.max}`}
                            </strong>
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Plan Tier Selector (Starter · Pro · Enterprise) */}
                  <div className="flex flex-col gap-3">
                    <div
                      role="tablist"
                      aria-label={
                        language === 'ar'
                          ? 'اختر الباقة'
                          : language === 'fr'
                          ? 'Comparer les formules'
                          : 'Compare plans'
                      }
                      className="grid grid-cols-3 gap-2 p-1 rounded-[14px] bg-white/[0.04] border border-white/10"
                    >
                      {PAID_TIER_ORDER.map((tierKey) => {
                        const spec = TIER_CATALOG_SPECS[tierKey];
                        const isSelected = ctx.activeDisplayTier === tierKey;
                        const isOwned = !ctx.isExpiredOrGrace && ctx.currentTierRank >= spec.rank;
                        const isCurrentExact = !ctx.isExpiredOrGrace && ctx.currentTierRank === spec.rank;
                        return (
                          <button
                            key={tierKey}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setSelectedTier(tierKey)}
                            style={
                              isSelected
                                ? {
                                    backgroundColor: 'rgba(251, 248, 245, 0.1)',
                                    borderColor: `${spec.hex}88`,
                                  }
                                : undefined
                            }
                            className="min-h-[44px] px-2.5 py-2 rounded-[10px] border border-transparent flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer hover:bg-white/[0.06]"
                          >
                            <span
                              className="text-[12.5px] font-bold tracking-[0.04em] uppercase"
                              style={{ color: isSelected ? spec.hex : '#FBF8F5' }}
                            >
                              {spec.name}
                            </span>
                            <span className="text-[10.5px] text-[#B9AFA4]">
                              {isCurrentExact
                                ? language === 'ar'
                                  ? 'الحالية'
                                  : language === 'fr'
                                  ? 'Actuel'
                                  : 'Current'
                                : isOwned
                                ? language === 'ar'
                                  ? 'مشمول'
                                  : language === 'fr'
                                  ? 'Inclus'
                                  : 'Included'
                                : language === 'ar'
                                ? 'مدى الحياة'
                                : language === 'fr'
                                ? 'Perpétuel'
                                : 'Lifetime'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Tier Unlock Summary */}
                    <div className="px-3.5 py-3 rounded-[14px] bg-white/[0.03] border border-white/10 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[12px] font-semibold tracking-[0.04em] uppercase"
                          style={{ color: activeTierSpec.hex }}
                        >
                          {activeTierSpec.name}
                        </span>
                        <span className="text-[11.5px] text-[#B9AFA4] tabular-nums">
                          {activeTierSpec.tagLine[language] || activeTierSpec.tagLine.en}
                        </span>
                      </div>
                      <ul className="flex flex-col gap-1.5 text-[12.5px] text-[#E6DFD7]">
                        {(activeTierSpec.unlockBullets[language] || activeTierSpec.unlockBullets.en).map(
                          (item) => (
                            <li key={item} className="flex items-center gap-2">
                              <Check style={{ color: activeTierSpec.hex }} size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
                              <span>{item}</span>
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>

                  {/* Real 20-Character Voucher Redemption Form */}
                  <form onSubmit={handleRedeemSubmit} className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="atrium-upgrade-voucher-input"
                        className="text-[12px] font-medium text-[#CFC6BC] flex items-center gap-1.5"
                      >
                        <KeyRound style={{ color: ctx.tierHex }} size={20} strokeWidth={1.8} aria-hidden="true" />
                        <span>
                          {language === 'ar'
                            ? 'تفعيل قسيمة الترخيص (20 خانة)'
                            : language === 'fr'
                            ? 'Activer une clé de licence perpétuelle'
                            : 'Redeem 20-char Lifetime License Key'}
                        </span>
                      </label>
                      {onOpenVoucherModal && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenVoucherModal();
                          }}
                          className="text-[11.5px] text-[#9B9085] hover:text-[#FBF8F5] underline underline-offset-2 cursor-pointer"
                        >
                          {language === 'ar'
                            ? 'النافذة الكاملة'
                            : language === 'fr'
                            ? 'Vue dédiée'
                            : 'Full window'}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="atrium-upgrade-voucher-input"
                        type="text"
                        value={voucherCode}
                        onChange={(e) => {
                          setVoucherCode(e.target.value.toUpperCase());
                          if (voucherStatus) setVoucherStatus(null);
                        }}
                        placeholder={activeTierSpec.sampleVoucher}
                        dir="ltr"
                        spellCheck={false}
                        autoComplete="off"
                        className="flex-1 min-h-[42px] px-3.5 rounded-[12px] bg-[#1A1512] border border-white/15 focus:border-white/40 focus:outline-none text-[13px] font-mono tracking-wider text-[#FBF8F5] placeholder:text-[#6E655D] uppercase tabular-nums"
                      />
                      <AtriumButton
                        type="submit"
                        variant="primary"
                        size="md"
                        morph="stay"
                        disabled={!voucherCode.trim()}
                        style={
                          {
                            '--b': activeTierSpec.hex,
                            '--ob': '#100D0B',
                            '--q': activeTierSpec.hex,
                            backgroundColor: activeTierSpec.hex,
                            color: '#100D0B',
                          } as React.CSSProperties
                        }
                        className="min-h-[42px] px-4 text-[13px] font-semibold shrink-0"
                      >
                        {language === 'ar'
                          ? 'تفعيل'
                          : language === 'fr'
                          ? 'Activer'
                          : 'Activate'}
                      </AtriumButton>
                    </div>

                    {/* Quick sample key helper (Demo Mode Only) */}
                    {isDemoModeEnabled() && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#9B9085]">
                        <span>
                          {language === 'ar'
                            ? 'تجربة سريعة:'
                            : language === 'fr'
                            ? 'Clé exemple :'
                            : 'Try key:'}
                        </span>
                        {PAID_TIER_ORDER.map((tierKey, idx) => {
                          const spec = TIER_CATALOG_SPECS[tierKey];
                          return (
                            <React.Fragment key={tierKey}>
                              {idx > 0 && <span aria-hidden="true">·</span>}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTier(tierKey);
                                  setVoucherCode(spec.sampleVoucher);
                                  setVoucherStatus(null);
                                }}
                                className="hover:text-[#FBF8F5] underline underline-offset-2 cursor-pointer"
                              >
                                {spec.name}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    )}

                    {voucherStatus && (
                      <div
                        role="status"
                        className={`p-3 rounded-[12px] text-[12.5px] flex items-start gap-2 border ${
                          voucherStatus.success
                            ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                            : 'bg-rose-950/50 border-rose-500/35 text-rose-200'
                        }`}
                      >
                        {voucherStatus.success ? (
                          <span className="inline-flex items-center justify-center shrink-0 mt-0.5 text-[var(--ok-fg)]"><CheckCircle2 size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" className="shrink-0 mt-0.5" /></span>
                        ) : (
                          <span className="inline-flex items-center justify-center shrink-0 mt-0.5 text-[var(--danger-fg)]"><AlertCircle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 mt-0.5" /></span>
                        )}
                        <span>{voucherStatus.text}</span>
                      </div>
                    )}
                  </form>

                  {/* Collapsible Desktop App & Cloud Sync Utilities */}
                  <div className="pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setShowDesktopTools((prev) => !prev)}
                      aria-expanded={showDesktopTools}
                      className="w-full min-h-[40px] flex items-center justify-between gap-2 text-[12.5px] font-medium text-[#CFC6BC] hover:text-[#FBF8F5] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Laptop style={{ color: ctx.tierHex }} size={16} strokeWidth={2} aria-hidden="true" />
                        <span>
                          {language === 'ar'
                            ? 'تطبيق سطح المكتب والنسخ الاحتياطي السحابي'
                            : language === 'fr'
                            ? 'Application Bureau & sauvegarde Cloud'
                            : 'Desktop App & Cloud Sync'}
                        </span>
                      </span>
                      <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className={`transition-transform duration-150 ${showDesktopTools ? 'rotate-180' : ''}`} />
                    </button>

                    {showDesktopTools && (
                      <div className="mt-3 flex flex-col gap-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownload('windows')}
                            disabled={downloadingPlatform !== null}
                            className="min-h-[42px] px-3.5 rounded-[12px] bg-white/10 hover:bg-white/15 border border-white/10 text-[12.5px] font-medium text-[#FBF8F5] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                          >
                            <Download size={16} strokeWidth={2} aria-hidden="true" />
                            <span>
                              {downloadingPlatform === 'windows'
                                ? language === 'ar'
                                  ? 'جاري التجهيز...'
                                  : language === 'fr'
                                  ? 'Préparation...'
                                  : 'Preparing...'
                                : 'Windows (.exe)'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownload('mac')}
                            disabled={downloadingPlatform !== null}
                            className="min-h-[42px] px-3.5 rounded-[12px] bg-white/[0.05] hover:bg-white/10 border border-white/10 text-[12.5px] font-medium text-[#E6DFD7] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                          >
                            <Download size={16} strokeWidth={2} aria-hidden="true" />
                            <span>
                              {downloadingPlatform === 'mac'
                                ? language === 'ar'
                                  ? 'جاري التجهيز...'
                                  : language === 'fr'
                                  ? 'Préparation...'
                                  : 'Preparing...'
                                : 'macOS (.dmg)'}
                            </span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-1">
                          <span className="text-[11.5px] text-[#9B9085]">
                            {language === 'ar'
                              ? 'حفظ نسخة احتياطية فورية لبياناتك'
                              : language === 'fr'
                              ? 'Exporter une sauvegarde JSON locale'
                              : 'Export an instant local JSON backup'}
                          </span>
                          <button
                            type="button"
                            onClick={handleExportDataBackup}
                            className="min-h-[36px] px-2.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:underline"
                            style={{ color: ctx.tierHex }}
                          >
                            <FileDown size={16} strokeWidth={2} aria-hidden="true" />
                            <span>JSON</span>
                          </button>
                        </div>

                        {exportedStatus && (
                          <div className="px-3 py-2 rounded-[10px] bg-emerald-950/50 border border-emerald-500/30 text-[12px] text-emerald-200 flex items-center gap-2">
                            <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><CheckCircle2 size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" className="shrink-0" /></span>
                            <span>{exportedStatus}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </KineticModalShell>
  );
};
