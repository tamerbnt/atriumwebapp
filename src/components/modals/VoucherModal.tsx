import React, { useEffect, useState } from 'react';
import { Shield, Sparkles, CheckCircle2, AlertCircle, KeyRound, Copy } from 'lucide-react';
import { shallowEqualObjects, useAtriumActions, useAtriumSelector, showToast } from '../../services/store';
import { Modal } from '../ui/Modal';
import { LabelInput } from '../ui/LabelInput';
import { AtriumButton } from '../ui/AtriumButton';
import { validateVoucherCode } from '../../utils/rules';
import { isDemoModeEnabled } from '../../lib/supabase/tenantContext';
import { t } from '../../utils/i18n';

interface VoucherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VoucherModal: React.FC<VoucherModalProps> = ({ isOpen, onClose }) => {
  const { redeemVoucherVerified } = useAtriumActions();
  const { subscription, language, networkMode } = useAtriumSelector(
    (s) => ({
      subscription: s.subscription,
      language: s.language,
      networkMode: s.networkMode || 'online',
    }),
    shallowEqualObjects
  );
  const [code, setCode] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [resultMessage, setResultMessage] = useState<{
    success: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCode('');
    setIsRedeeming(false);
    setResultMessage(null);
  }, [isOpen]);

  const sampleVouchers = [
    {
      label: language === 'ar' ? 'باقة Essential مدى الحياة' : language === 'fr' ? 'Essential Perpétuel' : 'Essential Lifetime',
      code: 'ATR-ESSENTIAL-LIFE-A1B2-C3D4',
    },
    {
      label: language === 'ar' ? 'باقة Growth مدى الحياة (موصى به)' : language === 'fr' ? 'Growth Perpétuel (Recommandé)' : 'Growth Lifetime (Recommended)',
      code: 'ATR-GROWTH-LIFE-E5F6-G7H8',
    },
    {
      label: language === 'ar' ? 'باقة Business مدى الحياة' : language === 'fr' ? 'Business Perpétuel' : 'Business Lifetime',
      code: 'ATR-BUSINESS-LIFE-9988-7766',
    },
    {
      label: language === 'ar' ? 'باقة Scale السنوية (+ موقع مخصّص)' : language === 'fr' ? 'Scale Annuel (+ Site sur mesure)' : 'Scale Yearly (+ Custom Website)',
      code: 'ATR-SCALE-YR-5544-3322',
    },
  ];

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRedeeming) return;
    setResultMessage(null);
    setIsRedeeming(true);

    try {
      const res = await redeemVoucherVerified(code);
      if (res.success) {
        setResultMessage({ success: true, text: res.message });
        setCode('');
      } else {
        setResultMessage({ success: false, text: res.message });
        showToast({
          type: 'error',
          title: t('voucher_invalid_title', language),
          message: res.message || t('voucher_invalid_msg', language),
        });
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  const handleApplyPreset = (presetCode: string) => {
    setCode(presetCode);
    setResultMessage(null);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      isLoading={networkMode === 'force_skeleton'}
      title={t('voucher_title', language)}
      maxWidth="md"
    >
      <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="flex flex-col gap-[var(--s5)]">
        {/* Active Entitlement Status */}
        <div className="sq-elev-card">
          <div data-sq="card" className="p-[var(--s4)] bg-[var(--pod)] flex items-center justify-between gap-[var(--s3)]">
            <div className="flex flex-col gap-[var(--s1)]">
              <span className="t-cap font-medium text-[var(--muted)]">
                {t('settings_license_entitlement', language)}
              </span>
              <div className="t-label font-semibold text-[var(--ink)] tabular-nums">
                {subscription.plan.name} {language === 'ar' ? `الرتبة #${subscription.plan.tierRank}` : language === 'fr' ? `Niveau #${subscription.plan.tierRank}` : `Tier Rank #${subscription.plan.tierRank}`}
              </div>
              <span className="t-cap font-semibold text-[var(--brand-text)]">
                {subscription.plan.tierRank === 0 || subscription.plan.isFreeTier
                  ? language === 'ar'
                    ? 'نسخة الويب المجانية'
                    : language === 'fr'
                    ? 'WEB GRATUIT'
                    : 'FREE WEB'
                  : subscription.status === 'trial'
                  ? t('settings_trial_badge', language)
                  : subscription.isLifetime || subscription.billingCycle === 'lifetime'
                  ? t('settings_lifetime_badge', language)
                  : subscription.billingCycle === 'yearly'
                  ? language === 'ar'
                    ? 'سنوي'
                    : language === 'fr'
                    ? 'ANNUEL'
                    : 'YEARLY'
                  : language === 'ar'
                  ? 'شهري'
                  : language === 'fr'
                  ? 'MENSUEL'
                  : 'MONTHLY'}
              </span>
            </div>
            <div data-sq="tile" data-sq-border="none" className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--atr-hl)] text-[var(--brand-text)] flex items-center justify-center shrink-0">
              <Shield size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Form input */}
        <form onSubmit={handleRedeem} className="flex flex-col gap-[var(--s4)]">
          <div className="flex flex-col gap-[var(--s2)]">
            <LabelInput
              field="Voucher Code"
              label={language === 'ar' ? 'أدخل رمز القسيمة (20 خانة)' : language === 'fr' ? 'Saisissez le code voucher à 20 chiffres' : 'Enter 20-digit Voucher Code'}
              value={code}
              onChange={(val) => setCode(val.toUpperCase())}
              width="100%"
              height={40}
              corner={12}
              required
            />
            <span className="t-cap text-[var(--text-2)] px-[var(--s1)]">
              Format: ATR-[ESSENTIAL|GROWTH|BUSINESS|SCALE]-[MO|YR|LIFE]-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX (or legacy XXXX-XXXX)
            </span>
          </div>

          <AtriumButton
            type="submit"
            variant="primary"
            size="md"
            disabled={isRedeeming}
            icon={<Sparkles size={16} strokeWidth={2} aria-hidden="true" />}
            className="w-full"
          >
            {t('voucher_redeem_btn', language)}
          </AtriumButton>
        </form>

        {/* Feedback Alert */}
        {resultMessage && (
          <div
            role={resultMessage.success ? 'status' : 'alert'}
            data-sq="card"
            style={{
              '--sq-stroke': resultMessage.success ? 'rgba(16,185,129,0.4)' : 'rgba(244,63,94,0.4)',
            } as React.CSSProperties}
            className={`p-[var(--s4)] t-cap font-semibold flex items-start gap-[var(--s3)] ${
              resultMessage.success
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
            }`}
          >
            {resultMessage.success ? (
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><CheckCircle2 size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            ) : (
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--danger-fg)]"><AlertCircle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            )}
            <span>{resultMessage.text}</span>
          </div>
        )}

        {/* Preset Sample Vouchers (Demo Mode Only) */}
        {isDemoModeEnabled() && (
          <div className="pt-[var(--s3)] border-t border-[var(--line)] flex flex-col gap-[var(--s2)]">
            <span className="t-small font-medium text-[var(--muted)]">
              {t('voucher_preset_title', language)}
            </span>
            <div className="flex flex-col gap-[var(--s2)]">
              {sampleVouchers.map((v) => (
                <div key={v.code} className="sq-elev-card">
                  <button
                    type="button"
                    data-sq="card"
                    onClick={() => handleApplyPreset(v.code)}
                    className="w-full text-start p-[var(--s3)] bg-[var(--card)] hover:bg-[var(--hover)] flex items-center justify-between gap-[var(--s3)] group cursor-pointer transition-colors"
                  >
                    <div className="flex flex-col gap-[var(--s1)]">
                      <div className="t-small font-semibold text-[var(--ink)]">
                        {v.label}
                      </div>
                      <span className="t-cap tabular-nums text-[var(--brand-text)] font-semibold">
                        {v.code}
                      </span>
                    </div>
                    <span className="t-cap font-semibold text-[var(--muted)] group-hover:text-[var(--brand-text)] shrink-0">
                      {t('voucher_fill_code', language)}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
