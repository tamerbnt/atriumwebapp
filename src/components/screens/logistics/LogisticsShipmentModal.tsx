import React, { useState, useEffect, useMemo } from 'react';
import { Package, X, AlertCircle } from 'lucide-react';
import {
  showToast,
  useAtriumSelector,
  useAtriumActions,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  selectCurrentBranchFromState,
  selectCurrentBusinessConfigFromState,
} from '../../../services/store';
import { useBusinessCurrency } from '../../../hooks/useIsReadOnlyAuditor';
import { FiscalDateWarningBanner } from '../../common/governance/FiscalDateWarningBanner';
import { t } from '../../../utils/i18n';
import { LogisticsShipment } from '../../../types';
import {
  computeShipmentTariff,
  validateAlgerianPhone,
  DEFAULT_TARIFF_RULES,
  TariffRule,
  WilayaZone,
} from '../../../utils/logisticsRules';
import {
  resolveWilayaCatalog,
  resolveWilayaZone,
  computeVolumetricBillingDetails,
} from '../../../utils/logisticsDepth';
import { isSupabaseConfigured, logisticsService, referenceDataService } from '../../../lib/supabase';
import type { WilayaReferenceRow } from '../../../lib/supabase/services/referenceDataService';
import { formatMoney } from '../../../utils/rules';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSegmentedControl } from '../../ui/live/LiveSegmentedControl';
import { AtriumButton } from '../../ui/AtriumButton';
import { KineticModalShell } from '../../ui/kinetic';

const extractStr = (v: unknown): string =>
  typeof v === 'string'
    ? v
    : typeof v === 'number'
    ? String(v)
    : (v as { target?: { value?: string } })?.target?.value ?? '';

function deriveDeterministicOtp(seedStr: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = (Math.abs(hash) % 9000) + 1000;
  return String(num);
}

interface LogisticsShipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (shipment: LogisticsShipment) => void;
  shipmentToEdit?: LogisticsShipment | null;
}

export const LogisticsShipmentModal: React.FC<LogisticsShipmentModalProps> = ({
  isOpen,
  onClose,
  onSave,
  shipmentToEdit,
}) => {
  const { account, language, currentBusiness, currentBranch, currentBusinessConfig, currentUser } = useAtriumSelector(
    (s) => ({
      account: s.account,
      language: s.language,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      currentUser: s.currentUser,
    }),
    shallowEqualObjects
  );
  const businessCurrency = useBusinessCurrency();
  const baseWeightThresholdKg = currentBusinessConfig?.categorySettings?.baseWeightThresholdKg ?? 5;
  const parcelTrackingPrefix = (currentBusinessConfig?.categorySettings?.parcelTrackingPrefix || 'ATR-').trim() || 'ATR-';
  const cleanTrackingPrefix = parcelTrackingPrefix.replace(/-+$/, '').toUpperCase() || 'ATR';
  const isAr = language === 'ar';
  const { allocateDocumentNumber } = useAtriumActions();

  const [merchantName, setMerchantName] = useState(shipmentToEdit?.merchantName || '');
  const [recipientName, setRecipientName] = useState(shipmentToEdit?.recipientName || '');
  const [recipientPhone, setRecipientPhone] = useState(shipmentToEdit?.recipientPhone || '');
  const [destinationWilaya, setDestinationWilaya] = useState(shipmentToEdit?.destinationWilaya || '16 - Alger');
  const [address, setAddress] = useState(shipmentToEdit?.destinationAddress || '');
  const [deliveryMode, setDeliveryMode] = useState<'HomeDelivery' | 'StopDesk'>(shipmentToEdit?.deliveryMode || 'HomeDelivery');
  const [codAmount, setCodAmount] = useState(shipmentToEdit ? String(shipmentToEdit.codAmountDzd) : '');
  const [weightKg, setWeightKg] = useState(shipmentToEdit ? String(shipmentToEdit.weightKg) : String(baseWeightThresholdKg));
  const [lengthCm, setLengthCm] = useState('25');
  const [widthCm, setWidthCm] = useState('20');
  const [heightCm, setHeightCm] = useState('10');
  const [isFragile, setIsFragile] = useState(false);

  const [wilayasRef, setWilayasRef] = useState<WilayaReferenceRow[] | null>(null);
  const [savedTariffs, setSavedTariffs] = useState<Record<WilayaZone, TariffRule>>(() => {
    try {
      const saved = localStorage.getItem('atrium_logistics_tariffs_v1');
      return saved ? { ...DEFAULT_TARIFF_RULES, ...JSON.parse(saved) } : DEFAULT_TARIFF_RULES;
    } catch {
      return DEFAULT_TARIFF_RULES;
    }
  });

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void referenceDataService.fetchWilayasRef().then(({ wilayas }) => {
      if (!cancelled) setWilayasRef(wilayas);
    }).catch((err) => {
      console.warn('[LogisticsShipmentModal] Failed to load wilayas reference:', err);
    });
    try {
      const saved = localStorage.getItem('atrium_logistics_tariffs_v1');
      if (saved) {
        setSavedTariffs({ ...DEFAULT_TARIFF_RULES, ...JSON.parse(saved) });
      }
    } catch (err) {
      console.warn('[LogisticsShipmentModal] Failed to parse local tariffs cache:', err);
    }
    if (isSupabaseConfigured() && currentBranch?.id) {
      void logisticsService.fetchWilayaTariffs(currentBranch.id).then((remote) => {
        if (!cancelled && Object.keys(remote).length > 0) {
          setSavedTariffs((prev) => ({ ...prev, ...remote }));
        }
      }).catch((err) => {
        console.warn('[LogisticsShipmentModal] Failed to fetch remote tariffs:', err);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentBranch?.id]);

  useEffect(() => {
    if (shipmentToEdit) {
      setMerchantName(shipmentToEdit.merchantName);
      setRecipientName(shipmentToEdit.recipientName);
      setRecipientPhone(shipmentToEdit.recipientPhone);
      setDestinationWilaya(shipmentToEdit.destinationWilaya);
      setAddress(shipmentToEdit.destinationAddress);
      setDeliveryMode(shipmentToEdit.deliveryMode || 'HomeDelivery');
      setCodAmount(String(shipmentToEdit.codAmountDzd));
      setWeightKg(String(shipmentToEdit.weightKg));
      if (shipmentToEdit.dimensionsCm) {
        setLengthCm(String(shipmentToEdit.dimensionsCm.length));
        setWidthCm(String(shipmentToEdit.dimensionsCm.width));
        setHeightCm(String(shipmentToEdit.dimensionsCm.height));
      }
    } else {
      setMerchantName('');
      setRecipientName('');
      setRecipientPhone('');
      setDestinationWilaya('16 - Alger');
      setAddress('');
      setDeliveryMode('HomeDelivery');
      setCodAmount('');
      setWeightKg(String(baseWeightThresholdKg));
      setLengthCm('25');
      setWidthCm('20');
      setHeightCm('10');
      setIsFragile(false);
    }
  }, [shipmentToEdit, baseWeightThresholdKg]);

  // Phone Validation & Operator Detection
  const phoneValidation = validateAlgerianPhone(recipientPhone);

  // Runtime wilaya catalog & zone resolution from wilayas_ref
  const wilayaCatalog = useMemo(() => resolveWilayaCatalog(wilayasRef), [wilayasRef]);
  const zoneResolution = useMemo(
    () => resolveWilayaZone(destinationWilaya, wilayasRef),
    [destinationWilaya, wilayasRef]
  );
  const currentZone = zoneResolution.zone;
  const activeRule = savedTariffs[currentZone] || DEFAULT_TARIFF_RULES[currentZone];
  const effectiveRule: TariffRule = {
    ...activeRule,
    baseWeightKg: baseWeightThresholdKg,
  };

  const parsedDims = {
    length: parseFloat(lengthCm) || 0,
    width: parseFloat(widthCm) || 0,
    height: parseFloat(heightCm) || 0,
  };
  const parsedWeight = parseFloat(weightKg) || 1.0;

  const volumetricDetails = computeVolumetricBillingDetails({
    actualWeightKg: parsedWeight,
    dimensionsCm: parsedDims,
    rule: effectiveRule,
  });

  // Dynamic Tariff Calculation using tenant saved tariff rules
  const tariffCalc = computeShipmentTariff({
    actualWeightKg: parsedWeight,
    dimensionsCm: parsedDims,
    zone: currentZone,
    deliveryType: deliveryMode,
    codAmountDzd: parseFloat(codAmount) || 0,
    isFragile,
    customRules: effectiveRule,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim() || !recipientPhone.trim() || !address.trim()) {
      showToast(
        isAr ? 'يرجى إدخال اسم المستلم، الهاتف والعنوان' : 'Veuillez renseigner le destinataire, téléphone et adresse',
        'error'
      );
      return;
    }

    const activeAccountId = (shipmentToEdit?.accountId || currentBranch?.accountId || account?.id || '').trim();
    const activeBranchId = (shipmentToEdit?.branchId || currentBranch?.id || '').trim();
    if (!activeAccountId || !activeBranchId) {
      showToast({
        type: 'error',
        title: t('tenant_context_missing_title', language),
        message: t('tenant_context_missing_msg', language),
      });
      return;
    }

    const rawAllocated = allocateDocumentNumber('log_parcel', new Date().toISOString().slice(0, 10), cleanTrackingPrefix).formattedNumber;
    const trackingCode = shipmentToEdit
      ? shipmentToEdit.trackingCode
      : cleanTrackingPrefix !== 'ATR' && rawAllocated.startsWith('ATR-')
        ? `${cleanTrackingPrefix}-${rawAllocated.slice(4)}`
        : rawAllocated;
    const seqDigits = parseInt(trackingCode.replace(/\D/g, '').slice(-4) || '1', 10) || 1;
    const rackLetter = String.fromCharCode(65 + (seqDigits % 4));
    const rackSlot = String((seqDigits % 20) + 1).padStart(2, '0');
    const deterministicShelf = `RACK-${rackLetter}-${rackSlot}`;
    const deterministicOtp = deriveDeterministicOtp(`${trackingCode}:${recipientPhone.trim()}:${activeBranchId}`);

    const saved: LogisticsShipment = {
      id: shipmentToEdit ? shipmentToEdit.id : `ship_${Date.now()}`,
      accountId: activeAccountId,
      businessId: currentBusiness?.id || currentBranch?.businessId || '',
      branchId: activeBranchId,
      staffId: currentUser?.id || '',
      trackingCode,
      merchantName: merchantName.trim() || 'Client Expéditeur Comptoir',
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      destinationWilaya,
      destinationAddress: address.trim(),
      deliveryMode,
      dimensionsCm: {
        length: parseFloat(lengthCm) || 25,
        width: parseFloat(widthCm) || 20,
        height: parseFloat(heightCm) || 10,
      },
      codAmountDzd: parseFloat(codAmount) || 0,
      shippingFeeDzd: tariffCalc.totalDeliveryFeeDzd,
      stampDutyDzd: tariffCalc.stampDutyDzd,
      weightKg: tariffCalc.billableWeightKg,
      volumetricWeightKg: volumetricDetails.volumetricWeightKg,
      isFragile,
      stopDeskShelfCode: deliveryMode === 'StopDesk' ? (shipmentToEdit?.stopDeskShelfCode || deterministicShelf) : undefined,
      pickupOtpCode: deliveryMode === 'StopDesk' ? (shipmentToEdit?.pickupOtpCode || deterministicOtp) : undefined,
      status: shipmentToEdit?.status || 'ReceivedAtHub',
      assignedDriverName: shipmentToEdit?.assignedDriverName,
      createdAt: shipmentToEdit?.createdAt || new Date().toISOString(),
    };

    onSave(saved);
    onClose();
  };

  const wilayaOptions = useMemo(() => {
    const base = wilayaCatalog.options.map((w) => ({
      value: w.value,
      label: `${w.codeStr} - ${isAr ? w.nameAr : w.nameFr} (${w.zone.replace('Zone', 'Z').replace('_', ' ')})`,
    }));
    if (destinationWilaya && !base.some((o) => o.value === destinationWilaya)) {
      base.unshift({
        value: destinationWilaya,
        label: `${destinationWilaya} (${currentZone})`,
      });
    }
    return base;
  }, [wilayaCatalog.options, isAr, destinationWilaya, currentZone]);

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      scrimClassName="bg-black/60"
      ariaLabel={isAr ? 'تسجيل طرد وشحنة جديدة (AWB)' : 'Nouvelle Expédition (AWB)'}
    >
      <div
        data-sq="panel"
        data-sq-border="solid"
        className="bg-[var(--atr-pop)] w-full p-6 [--sq-stroke:var(--sq-stroke-pop)] space-y-4 max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--atr-divider)] pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <div
              data-sq="tile"
              data-sq-border="none"
              className="w-10 h-10 bg-[var(--atr-hl)] text-[var(--brand-text)] flex items-center justify-center font-semibold"
            >
              <Package size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold t-card text-[var(--ink)]">
                {isAr ? 'تسجيل طرد وشحنة جديدة (AWB)' : 'Nouvelle Expédition (AWB)'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] transition-colors cursor-pointer"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 space-y-4 pr-1">
          <FiscalDateWarningBanner dateIso={new Date().toISOString().slice(0, 10)} compact />
          {/* Shipper & Delivery Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <LabelInput
              label={isAr ? 'التاجر / المتجر المرسل' : 'Marchand / Expéditeur'}
              value={merchantName}
              onChange={setMerchantName}
              placeholder="Ex: Boutique E-commerce..."
            />

            <div>
              <label className="block t-cap font-semibold text-[var(--muted)] mb-1">
                {isAr ? 'طريقة الاستلام' : 'Mode de Livraison'}
              </label>
              <LiveSegmentedControl
                size="md"
                fullWidth
                value={deliveryMode}
                onValueChange={(v) => setDeliveryMode(v as 'HomeDelivery' | 'StopDesk')}
                aria-label={isAr ? 'طريقة الاستلام' : 'Mode de Livraison'}
                options={[
                  { value: 'HomeDelivery', label: isAr ? 'توصيل للمنزل' : 'À Domicile' },
                  { value: 'StopDesk', label: isAr ? 'استلام Stop-Desk' : 'Stop-Desk' },
                ]}
              />
            </div>
          </div>

          {/* Recipient Information with Operator Badge */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <LabelInput
              label={isAr ? 'اسم المستلم' : 'Destinataire (Nom & Prénom)'}
              value={recipientName}
              onChange={setRecipientName}
              placeholder="Ex: Abdelkader Meziani"
              required
            />

            <div>
              <LabelInput
                label={isAr ? 'هاتف المستلم' : 'Téléphone'}
                value={recipientPhone}
                onChange={setRecipientPhone}
                placeholder="0555 41 22 33"
                required
                suffix={
                  recipientPhone.trim() ? (
                    <span
                      className={`t-cap font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
                        phoneValidation.operator === 'Mobilis'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : phoneValidation.operator === 'Djezzy'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : phoneValidation.operator === 'Ooredoo'
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                          : phoneValidation.operator === 'Fixe'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {phoneValidation.valid ? phoneValidation.operator : 'Format Invalide'}
                    </span>
                  ) : undefined
                }
              />
            </div>
          </div>

          {/* Address & Wilaya */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <LabelSelect
              label={isAr ? 'ولاية الوجهة' : 'Wilaya de Destination'}
              value={destinationWilaya}
              onChange={(v) => setDestinationWilaya(extractStr(v))}
              options={wilayaOptions}
            />
            <LabelInput
              label={isAr ? 'العنوان والبلدية' : 'Adresse & Commune'}
              value={address}
              onChange={setAddress}
              placeholder="Cité, Bâtiment..."
              required
            />
          </div>

          {zoneResolution.isUnknownWilaya && (
            <div
              data-sq="ctl"
              data-sq-border="solid"
              className="flex items-start gap-2.5 p-3 bg-amber-50 dark:bg-amber-950/30 border-0 [--sq-stroke:#FDE68A] dark:[--sq-stroke:rgba(146,64,14,0.6)] text-amber-800 dark:text-amber-300 t-cap"
            >
              <AlertCircle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 mt-0.5" />
              <span>
                {isAr
                  ? `رمز الولاية "${destinationWilaya}" غير مدرج في المرجع — تم تطبيق تعريفة المنطقة الاحتياطية (${currentZone}).`
                  : `Code wilaya "${destinationWilaya}" absent du référentiel — tarif de repli appliqué (${currentZone}).`}
              </span>
            </div>
          )}

          {/* Weight & Volumetric Dimensions */}
          <div
            data-sq="card"
            data-sq-border="none"
            className="p-4 bg-[var(--panel)] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="t-small font-semibold text-[var(--ink)]">
                {isAr ? 'الوزن والقياسات الحجمية (Diviseur 5000)' : 'Poids & Encombrement Volumétrique'}
              </span>
              <div className="flex items-center gap-2">
                <span className="t-cap text-[var(--muted)] tabular-nums">
                  Vol: {volumetricDetails.volumetricWeightKg} kg vs Réel: {volumetricDetails.actualWeightKg} kg
                  {volumetricDetails.usedVolumetric
                    ? isAr
                      ? ' (حجمي)'
                      : ' (Volumétrique retenu)'
                    : ''}
                </span>
                <span className="t-small tabular-nums text-[var(--brand-text)] font-semibold">
                  Facturé: {tariffCalc.billableWeightKg} kg
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 t-cap">
              <LabelInput
                label="Poids Réel (kg)"
                type="number"
                step="0.1"
                min="0.1"
                value={weightKg}
                onChange={setWeightKg}
              />
              <LabelInput
                label="Longueur (cm)"
                type="number"
                value={lengthCm}
                onChange={setLengthCm}
              />
              <LabelInput
                label="Largeur (cm)"
                type="number"
                value={widthCm}
                onChange={setWidthCm}
              />
              <LabelInput
                label="Hauteur (cm)"
                type="number"
                value={heightCm}
                onChange={setHeightCm}
              />
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--atr-divider)] cursor-pointer select-none">
              <span className="t-cap font-medium text-[var(--ink)]">
                {isAr
                  ? `معاملة خاصة (طرد قابل للكسر / هش +${formatMoney(effectiveRule.fragileHandlingSurchargeDzd, businessCurrency)})`
                  : `Manutention Fragile (+${formatMoney(effectiveRule.fragileHandlingSurchargeDzd, businessCurrency)})`}
              </span>
              <input
                type="checkbox"
                checked={isFragile}
                onChange={(e) => setIsFragile(e.target.checked)}
                className="w-4 h-4 accent-[var(--pri)] cursor-pointer"
              />
            </label>
          </div>

          {/* Pricing & Fiscal Stamp Breakdown Card */}
          <div data-sq="card" data-sq-border="none" data-surface="dark" className="p-4 bg-[var(--hero)] text-[var(--hero-t)] space-y-2">
            <div className="flex items-center justify-between gap-3 t-cap border-b border-white/[0.12] pb-2">
              <span className="text-white/80">
                {isAr ? 'مبلغ السلعة COD' : 'Montant à Encaisser (COD)'}
              </span>
              <div className="flex items-center gap-2 w-40">
                <LabelInput
                  label={`COD (${businessCurrency})`}
                  type="number"
                  placeholder="5000"
                  value={codAmount}
                  onChange={setCodAmount}
                  suffix={<span className="t-cap text-white/65">{businessCurrency}</span>}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 t-cap text-white/80 pt-1">
              <div>
                <span className="text-white/75 block">Frais Livraison (Franchise {effectiveRule.baseWeightKg} kg):</span>
                <span className="tabular-nums font-semibold text-white">{formatMoney(tariffCalc.totalDeliveryFeeDzd, businessCurrency)}</span>
              </div>
              <div>
                <span className="text-white/75 block">Timbre Art. 317:</span>
                <span className="tabular-nums font-semibold text-amber-400">+{formatMoney(tariffCalc.stampDutyDzd, businessCurrency)}</span>
              </div>
              <div>
                <span className="text-white/75 block">Net Client au pas de porte:</span>
                <span className="tabular-nums font-semibold text-emerald-400">{formatMoney(tariffCalc.totalRecipientPayableDzd, businessCurrency)}</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--atr-divider)] shrink-0">
            <AtriumButton variant="ghost" size="sm" type="button" onClick={onClose}>
              {isAr ? 'إلغاء' : 'Annuler'}
            </AtriumButton>
            <AtriumButton variant="primary" size="sm" type="submit">
              {isAr ? 'حفظ وإصدار الباركود' : 'Enregistrer & Éditer AWB'}
            </AtriumButton>
          </div>
        </form>
      </div>
    </KineticModalShell>
  );
};
