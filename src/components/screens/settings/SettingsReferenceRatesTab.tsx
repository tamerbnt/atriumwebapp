import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  showToast,
  useAtriumSelector,
} from '../../../services/store';
import { resolveCategoryCapabilities } from '../../../utils/categoryCapabilities';
import { t } from '../../../utils/i18n';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import {
  isSupabaseConfigured,
  logisticsService,
  referenceDataService,
  type PlatformAdminStatus,
  type StatutoryRateSet,
  type WilayaReferenceRow,
} from '../../../lib/supabase';
import {
  getLocalCodeBaselineStatutoryRate,
  getLocalFallbackWilayasRef,
  getMissingStatutoryParameters,
  selectEffectiveStatutoryRate,
} from '../../../lib/supabase/services/referenceDataService';
import { DEFAULT_TARIFF_RULES, type TariffRule, type WilayaZone } from '../../../utils/logisticsRules';
import { WilayaTariffModal } from '../logistics/WilayaTariffModal';
import { useIsReadOnlyAuditor, useScreenAccessMode } from '../../../hooks/useIsReadOnlyAuditor';
import { SettingsAccordionRow, useSettingsExpandGroup } from './SettingsAccordionRow';

interface SettingsReferenceRatesTabProps {
  isViewOnly?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

export const SettingsReferenceRatesTab: React.FC<SettingsReferenceRatesTabProps> = ({
  isViewOnly = false,
  focusSection,
  onClearFocus,
}) => {
  const { language, currentBranchId, currentBusiness, currentBusinessConfig } = useAtriumSelector(
    (s) => ({
      language: s.language,
      currentBranchId: s.currentBranchId,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
    }),
    shallowEqualObjects
  );
  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const settingsMode = useScreenAccessMode('settings');
  const readOnly = Boolean(isViewOnly) || isReadOnlyAuditor || settingsMode === 'view_only';
  const capabilities = useMemo(
    () => resolveCategoryCapabilities(currentBusiness?.category, 'owner', currentBusinessConfig),
    [currentBusiness?.category, currentBusinessConfig]
  );

  const expandGroup = useSettingsExpandGroup({
    defaultExpandedId: null,
    focusSection,
    onClearFocus,
    allowMultiple: true,
  });

  const [adminStatus, setAdminStatus] = useState<PlatformAdminStatus>({
    isAdmin: false,
    isSuperAdmin: false,
    role: null,
  });
  const [rates, setRates] = useState<StatutoryRateSet[]>(() => [getLocalCodeBaselineStatutoryRate()]);
  const [wilayas, setWilayas] = useState<WilayaReferenceRow[]>(() => getLocalFallbackWilayasRef());
  const [tariffRules, setTariffRules] = useState<Record<WilayaZone, TariffRule>>(() => {
    try {
      const saved = localStorage.getItem('atrium_logistics_tariffs_v1');
      return saved ? { ...DEFAULT_TARIFF_RULES, ...JSON.parse(saved) } : DEFAULT_TARIFF_RULES;
    } catch {
      return DEFAULT_TARIFF_RULES;
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isTariffModalOpen, setIsTariffModalOpen] = useState(false);
  const [wilayaSearch, setWilayaSearch] = useState('');

  // New version form state (always inserts a brand-new row; never mutates historical rates)
  const [showNewVersionForm, setShowNewVersionForm] = useState(false);
  const [newVersionCode, setNewVersionCode] = useState('DZ-STATUTORY-2026');
  const [newEffectiveFrom, setNewEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [newSnmgDzd, setNewSnmgDzd] = useState('');
  const [newCnasSalarialPct, setNewCnasSalarialPct] = useState('9');
  const [newCnasPatronalPct, setNewCnasPatronalPct] = useState('26');
  const [newIrgExemptionDzd, setNewIrgExemptionDzd] = useState('30000');
  const [newNotes, setNewNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const loadReferenceData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [adminRes, ratesRes, wilayasRes] = await Promise.all([
        referenceDataService.checkIsPlatformAdmin(),
        referenceDataService.fetchStatutoryRates(),
        referenceDataService.fetchWilayasRef(),
      ]);
      setAdminStatus(adminRes);
      setRates(ratesRes.rates);
      setWilayas(wilayasRes.wilayas);

      if (currentBranchId && isSupabaseConfigured()) {
        const remoteTariffs = await logisticsService.fetchWilayaTariffs(currentBranchId);
        if (Object.keys(remoteTariffs).length > 0) {
          setTariffRules((prev) => ({ ...DEFAULT_TARIFF_RULES, ...prev, ...remoteTariffs }));
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentBranchId]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  const activeRate = useMemo(
    () => selectEffectiveStatutoryRate(rates, todayIso) ?? getLocalCodeBaselineStatutoryRate(),
    [rates, todayIso]
  );

  const missingParams = useMemo(() => getMissingStatutoryParameters(activeRate), [activeRate]);

  const filteredWilayas = useMemo(() => {
    const q = wilayaSearch.trim().toLowerCase();
    if (!q) return wilayas;
    return wilayas.filter(
      (w) =>
        String(w.code) === q ||
        w.nameFr.toLowerCase().includes(q) ||
        w.nameEn.toLowerCase().includes(q) ||
        w.nameAr.includes(q) ||
        w.defaultZone.toLowerCase().includes(q)
    );
  }, [wilayas, wilayaSearch]);

  const handleVerifyRate = async (rateId: string, status: 'verified' | 'superseded') => {
    setIsSubmitting(true);
    try {
      const res = await referenceDataService.verifyStatutoryRateVersion(rateId, status);
      if (res.error) {
        showToast({ type: 'error', title: t('ref_statutory_title', language), message: res.error });
        return;
      }
      showToast({
        type: 'success',
        title: t('ref_statutory_title', language),
        message: status === 'verified' ? t('ref_status_verified', language) : t('ref_status_superseded', language),
      });
      await loadReferenceData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublishNewVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const parsedSnmg = newSnmgDzd.trim() === '' ? null : Number(newSnmgDzd);
      const cnasSal = Number(newCnasSalarialPct) / 100;
      const cnasPat = Number(newCnasPatronalPct) / 100;
      const irgEx = Number(newIrgExemptionDzd);

      const res = await referenceDataService.createStatutoryRateVersion({
        versionCode: newVersionCode.trim(),
        effectiveFrom: newEffectiveFrom.trim(),
        cnasSalarialRate: Number.isFinite(cnasSal) ? cnasSal : activeRate.cnasSalarialRate,
        cnasPatronalRate: Number.isFinite(cnasPat) ? cnasPat : activeRate.cnasPatronalRate,
        irgBrackets: activeRate.irgBrackets,
        irgAbatementRate: activeRate.irgAbatementRate,
        irgAbatementMinDzd: activeRate.irgAbatementMinDzd,
        irgAbatementMaxDzd: activeRate.irgAbatementMaxDzd,
        irgExemptionThresholdDzd: Number.isFinite(irgEx) ? irgEx : activeRate.irgExemptionThresholdDzd,
        irgTransitionalMaxDzd: activeRate.irgTransitionalMaxDzd,
        irgTransitionalConfig: activeRate.irgTransitionalConfig,
        snmgDzd: parsedSnmg != null && Number.isFinite(parsedSnmg) ? parsedSnmg : null,
        overtimeMultiplier50: activeRate.overtimeMultiplier50,
        overtimeMultiplier100: activeRate.overtimeMultiplier100,
        tvaRates: activeRate.tvaRates,
        timbreConfig: activeRate.timbreConfig,
        notes: newNotes.trim() || null,
      });

      if (res.error) {
        showToast({ type: 'error', title: t('ref_new_version_title', language), message: res.error });
        return;
      }

      showToast({
        type: 'success',
        title: t('ref_new_version_title', language),
        message: `${res.data?.versionCode || newVersionCode} (${t('ref_status_unverified', language)})`,
      });
      setShowNewVersionForm(false);
      await loadReferenceData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyWilaya = async (code: number) => {
    setIsSubmitting(true);
    try {
      const res = await referenceDataService.verifyWilayaRef(code);
      if (res.error) {
        showToast({ type: 'error', title: t('ref_wilayas_title', language), message: res.error });
        return;
      }
      await loadReferenceData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyAllWilayas = async () => {
    setIsSubmitting(true);
    try {
      const res = await referenceDataService.verifyAllLegacyWilayas();
      if (res.error) {
        showToast({ type: 'error', title: t('ref_wilayas_title', language), message: res.error });
        return;
      }
      showToast({
        type: 'success',
        title: t('ref_wilayas_title', language),
        message: `${res.updatedCount} ${t('ref_status_verified', language)}`,
      });
      await loadReferenceData();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-[var(--row-gap,10px)]">
      {/* 1. Tenant Per-Branch Wilaya Tariff Zones (Logistics or Shipping Add-On Only) */}
      {capabilities.showsWilayaTariffs && (
      <SettingsAccordionRow
        id="wilaya_tariffs"
        icon={<MapPin size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={t('ref_tenant_tariffs_title', language)}
        summary={
          <span className="tabular-nums">
            {Object.keys(tariffRules).length}{' '}
            {language === 'ar' ? 'مناطق توصيل' : language === 'en' ? 'delivery zones' : 'zones tarifaires'}
          </span>
        }
        isExpanded={expandGroup.isExpanded('wilaya_tariffs')}
        isHighlighted={expandGroup.highlightedId === 'wilaya_tariffs'}
        onToggle={expandGroup.toggle}
        keepMounted={true}
        inlineControl={
          <AtriumButton
            type="button"
            variant="primary"
            size="sm"
            disabled={readOnly}
            onClick={() => setIsTariffModalOpen(true)}
            icon={<MapPin size={16} strokeWidth={2} aria-hidden="true" />}
          >
            {t('ref_tenant_tariffs_edit_btn', language)}
          </AtriumButton>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[var(--card-gap,12px)]">
          {(Object.values(tariffRules) as TariffRule[]).map((rule) => (
            <div
              key={rule.zone}
              data-sq="card"
              className="p-[var(--card-pad,16px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="t-label font-semibold text-[var(--ink)]">
                  {rule.zone.replace('_', ' · ')}
                </span>
                <span className="t-small tabular-nums text-[var(--muted)]">
                  {rule.baseWeightKg} kg
                </span>
              </div>
              <div className="t-cap tabular-nums text-[var(--muted)]">
                {rule.homeBasePriceDzd} DZD / {rule.stopDeskBasePriceDzd} DZD (+{rule.overweightPerKgDzd}/kg)
              </div>
            </div>
          ))}
        </div>
      </SettingsAccordionRow>
      )}

      {/* 2. Global Statutory Rates (Effective-Dated + Platform Admin Verification) */}
      <SettingsAccordionRow
        id="statutory_rates"
        icon={<Scale size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={
          <span className="inline-flex items-center gap-2 flex-wrap">
            <span>{t('ref_statutory_title', language)}</span>
            {adminStatus.isAdmin && (
              <span className="inline-flex items-center gap-1 t-cap font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />
                {t('ref_admin_badge', language)}
              </span>
            )}
          </span>
        }
        summary={
          <span className="tabular-nums">
            {activeRate.versionCode} · CNAS{' '}
            {activeRate.cnasSalarialRate != null ? `${(activeRate.cnasSalarialRate * 100).toFixed(0)}%` : '—'}/
            {activeRate.cnasPatronalRate != null ? `${(activeRate.cnasPatronalRate * 100).toFixed(0)}%` : '—'} ·{' '}
            {activeRate.snmgDzd != null ? `SNMG ${activeRate.snmgDzd.toLocaleString()} DZD` : t('ref_snmg_not_set', language)}
          </span>
        }
        isExpanded={expandGroup.isExpanded('statutory_rates')}
        isHighlighted={expandGroup.highlightedId === 'statutory_rates'}
        onToggle={expandGroup.toggle}
        keepMounted={true}
        inlineControl={
          <div className="flex items-center gap-[var(--s2,8px)]">
            <AtriumButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadReferenceData()}
              disabled={isLoading}
              icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" className={isLoading ? 'animate-spin' : ''} />}
            >
              {t('ref_refresh_btn', language)}
            </AtriumButton>
            {adminStatus.isAdmin && (
              <AtriumButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  expandGroup.expand('statutory_rates');
                  setShowNewVersionForm((v) => !v);
                }}
                icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
              >
                {t('ref_new_version_title', language)}
              </AtriumButton>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-[var(--card-gap,12px)]">

          {!adminStatus.isAdmin && (
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-[var(--card)] text-[var(--muted)] t-cap flex items-center gap-[var(--s2,8px)]"
            >
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--warn-fg)]"><ShieldAlert size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
              <span>{t('ref_readonly_notice', language)}</span>
            </div>
          )}

          {activeRate.verificationStatus === 'unverified' && (
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 t-small flex items-center gap-[var(--s2,8px)]"
            >
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--warn-fg)]"><AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
              <span>{t('ref_unverified_banner', language, { date: todayIso })}</span>
            </div>
          )}

          {missingParams.includes('snmg_dzd') && (
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 t-small flex items-center gap-[var(--s2,8px)]"
            >
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--danger-fg)]"><AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
              <span>{t('ref_snmg_missing_banner', language)}</span>
            </div>
          )}

          <div
            data-sq="card"
            data-testid="ref-timbre-unverified-banner"
            className="p-[var(--s3,12px)] bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 t-small flex items-center gap-[var(--s2,8px)]"
          >
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--warn-fg)]"><AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            <span>{t('ref_timbre_unverified_banner', language)}</span>
          </div>

          {/* Active Snapshot Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-[var(--card-gap,12px)]">
            <div data-sq="card" className="p-[var(--card-pad,16px)] bg-[var(--card)]">
              <span className="t-cap text-[var(--muted)] block">{t('ref_version_code', language)}</span>
              <span className="t-label font-semibold text-[var(--ink)] block mt-1">
                {activeRate.versionCode}
              </span>
            </div>
            <div data-sq="card" className="p-[var(--card-pad,16px)] bg-[var(--card)]">
              <span className="t-cap text-[var(--muted)] block">{t('ref_effective_from', language)}</span>
              <span className="t-label font-semibold tabular-nums text-[var(--ink)] block mt-1">
                {activeRate.effectiveFrom ?? t('ref_date_unknown', language)}
              </span>
            </div>
            <div data-sq="card" className="p-[var(--card-pad,16px)] bg-[var(--card)]">
              <span className="t-cap text-[var(--muted)] block">{t('ref_cnas_rates', language)}</span>
              <span className="t-label font-semibold tabular-nums text-[var(--ink)] block mt-1">
                {activeRate.cnasSalarialRate != null ? `${(activeRate.cnasSalarialRate * 100).toFixed(0)}%` : 'NULL'} /{' '}
                {activeRate.cnasPatronalRate != null ? `${(activeRate.cnasPatronalRate * 100).toFixed(0)}%` : 'NULL'}
              </span>
            </div>
            <div data-sq="card" className="p-[var(--card-pad,16px)] bg-[var(--card)]">
              <span className="t-cap text-[var(--muted)] block">{t('ref_irg_exemption', language)}</span>
              <span className="t-label font-semibold tabular-nums text-[var(--ink)] block mt-1">
                {activeRate.irgExemptionThresholdDzd != null
                  ? `<= ${activeRate.irgExemptionThresholdDzd.toLocaleString()} DZD`
                  : 'NULL'}
              </span>
            </div>
            <div data-sq="card" className="p-[var(--card-pad,16px)] bg-[var(--card)]">
              <span className="t-cap text-[var(--muted)] block">{t('ref_snmg_label', language)}</span>
              <span
                className={`t-label font-semibold tabular-nums block mt-1 ${
                  activeRate.snmgDzd == null ? 'text-[var(--atr-danger)]' : 'text-[var(--ink)]'
                }`}
              >
                {activeRate.snmgDzd != null ? `${activeRate.snmgDzd.toLocaleString()} DZD` : t('ref_snmg_not_set', language)}
              </span>
            </div>
            <div data-sq="card" className="p-[var(--card-pad,16px)] bg-[var(--card)]">
              <span className="t-cap text-[var(--muted)] block">{t('ref_tva_rates', language)}</span>
              <span className="t-label font-semibold tabular-nums text-[var(--ink)] block mt-1">
                {activeRate.tvaRates ? activeRate.tvaRates.map((r) => `${r}%`).join(' / ') : 'NULL'}
              </span>
            </div>
          </div>

          {/* Admin-only Create New Version Form */}
          {adminStatus.isAdmin && showNewVersionForm && (
            <form
              onSubmit={(e) => void handlePublishNewVersion(e)}
              data-sq="card"
              className="p-[var(--card-pad,20px)] bg-[var(--card)] flex flex-col gap-[var(--s3,12px)]"
            >
              <h4 className="t-card text-[var(--ink)]">
                {t('ref_new_version_title', language)}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[var(--card-gap,12px)]">
                <LabelInput
                  label={t('ref_version_code', language)}
                  required
                  value={newVersionCode}
                  onChange={setNewVersionCode}
                />
                <LabelInput
                  label={t('ref_effective_from', language)}
                  type="date"
                  required
                  value={newEffectiveFrom}
                  onChange={setNewEffectiveFrom}
                />
                <LabelInput
                  label={t('ref_snmg_label', language)}
                  type="number"
                  value={newSnmgDzd}
                  placeholder={t('ref_snmg_not_set', language)}
                  onChange={setNewSnmgDzd}
                />
                <LabelInput
                  label="CNAS Employee (%)"
                  type="number"
                  value={newCnasSalarialPct}
                  onChange={setNewCnasSalarialPct}
                />
                <LabelInput
                  label="CNAS Employer (%)"
                  type="number"
                  value={newCnasPatronalPct}
                  onChange={setNewCnasPatronalPct}
                />
                <LabelInput
                  label={t('ref_irg_exemption', language)}
                  type="number"
                  value={newIrgExemptionDzd}
                  onChange={setNewIrgExemptionDzd}
                />
              </div>
              <LabelInput
                label={t('ref_notes_label', language)}
                value={newNotes}
                onChange={setNewNotes}
              />
              <div className="flex justify-end gap-2">
                <AtriumButton type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {t('ref_publish_version_btn', language)}
                </AtriumButton>
              </div>
            </form>
          )}

          {/* Version History Table */}
          <div className="flex flex-col gap-[var(--row-gap,8px)]">
            {rates.map((rate) => (
              <div
                key={rate.id}
                data-sq="card"
                className="p-[var(--card-pad,16px)] bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)]"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="t-card text-[var(--ink)]">{rate.versionCode}</span>
                    <span className="t-small tabular-nums text-[var(--muted)]">
                      {t('ref_effective_from', language)}: {rate.effectiveFrom ?? t('ref_date_unknown', language)}
                    </span>
                    <span
                      className={`px-[var(--pill-px,10px)] h-[var(--badge-h,22px)] inline-flex items-center rounded-full t-small font-semibold ${
                        rate.verificationStatus === 'verified'
                          ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                          : rate.verificationStatus === 'superseded'
                          ? 'bg-[var(--chip)] text-[var(--muted)]'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {rate.verificationStatus === 'verified'
                        ? t('ref_status_verified', language)
                        : rate.verificationStatus === 'superseded'
                        ? t('ref_status_superseded', language)
                        : t('ref_status_unverified', language)}
                    </span>
                  </div>
                  {rate.notes && <p className="t-cap text-[var(--muted)]">{rate.notes}</p>}
                </div>

                {adminStatus.isAdmin && rate.verificationStatus === 'unverified' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <AtriumButton
                      type="button"
                      variant="primary"
                      size="xs"
                      disabled={isSubmitting}
                      onClick={() => void handleVerifyRate(rate.id, 'verified')}
                      icon={<CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />}
                    >
                      {t('ref_verify_btn', language)}
                    </AtriumButton>
                    <AtriumButton
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={isSubmitting}
                      onClick={() => void handleVerifyRate(rate.id, 'superseded')}
                    >
                      {t('ref_supersede_btn', language)}
                    </AtriumButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </SettingsAccordionRow>

      {/* 3. Wilaya Reference List (collapsed by default to keep tab clean) */}
      <SettingsAccordionRow
        id="wilaya_directory"
        icon={<MapPin size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={t('ref_wilayas_title', language)}
        summary={
          <span className="tabular-nums">
            {wilayas.length} wilayas · {t('ref_wilayas_legacy_badge', language)}
          </span>
        }
        isExpanded={expandGroup.isExpanded('wilaya_directory')}
        isHighlighted={expandGroup.highlightedId === 'wilaya_directory'}
        onToggle={expandGroup.toggle}
        keepMounted={true}
      >
        <div className="flex flex-col gap-[var(--card-gap,12px)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="t-cap text-[var(--muted)]">{t('ref_wilayas_desc', language)}</p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative">
                <span className="inline-flex items-center justify-center shrink-0 text-[var(--muted)]"><Search size={20} strokeWidth={1.8} aria-hidden="true" className="absolute start-3 top-1/2 -translate-y-1/2" /></span>
                <input
                  type="text"
                  value={wilayaSearch}
                  onChange={(e) => setWilayaSearch(e.target.value)}
                  placeholder={t('ref_wilayas_search_ph', language)}
                  className="h-[34px] ps-8 pe-3 rounded-[var(--ctl-r,10px)] bg-[var(--card)] text-[var(--ink)] t-small border border-[var(--line)] focus:outline-none"
                />
              </div>
              {adminStatus.isAdmin && wilayas.some((w) => w.verificationStatus === 'unverified') && (
                <AtriumButton
                  type="button"
                  variant="primary"
                  size="xs"
                  disabled={isSubmitting}
                  onClick={() => void handleVerifyAllWilayas()}
                  icon={<CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />}
                >
                  {t('ref_wilayas_verify_all_btn', language)}
                </AtriumButton>
              )}
            </div>
          </div>

          <div data-sq="card" className="bg-[var(--card)] overflow-x-auto max-h-[380px]">
            <table className="w-full text-start border-collapse">
              <thead className="sticky top-0 bg-[var(--panel)] border-b border-[var(--atr-divider)]">
                <tr className="t-cap text-[var(--muted)]">
                  <th className="py-2.5 px-3 text-start">{t('ref_wilayas_col_code', language)}</th>
                  <th className="py-2.5 px-3 text-start">{t('ref_wilayas_col_name', language)}</th>
                  <th className="py-2.5 px-3 text-start">{t('ref_wilayas_col_zone', language)}</th>
                  <th className="py-2.5 px-3 text-start">{t('ref_wilayas_col_status', language)}</th>
                  {adminStatus.isAdmin && (
                    <th className="py-2.5 px-3 text-end">{t('ref_wilayas_col_action', language)}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--atr-divider)] t-small">
                {filteredWilayas.map((w) => (
                  <tr key={w.code} className="hover:bg-[var(--hover)]">
                    <td className="py-2 px-3 tabular-nums font-semibold text-[var(--ink)]">
                      {String(w.code).padStart(2, '0')}
                    </td>
                    <td className="py-2 px-3 text-[var(--ink)]">
                      {language === 'ar' ? w.nameAr : language === 'en' ? w.nameEn : w.nameFr}
                      <span className="text-[var(--muted)] ms-2 t-cap">
                        {language === 'ar' ? w.nameFr : w.nameAr}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-[var(--muted)]">{w.defaultZone}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full t-cap font-semibold ${
                          w.verificationStatus === 'verified'
                            ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {w.verificationStatus === 'verified'
                          ? t('ref_status_verified', language)
                          : t('ref_status_unverified', language)}
                      </span>
                    </td>
                    {adminStatus.isAdmin && (
                      <td className="py-2 px-3 text-end">
                        {w.verificationStatus === 'unverified' && (
                          <AtriumButton
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={isSubmitting}
                            onClick={() => void handleVerifyWilaya(w.code)}
                          >
                            {t('ref_verify_btn', language)}
                          </AtriumButton>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </SettingsAccordionRow>

      {capabilities.showsWilayaTariffs && (
        <WilayaTariffModal
          isOpen={isTariffModalOpen}
          onClose={() => {
            setIsTariffModalOpen(false);
            void loadReferenceData();
          }}
        />
      )}
    </div>
  );
};
