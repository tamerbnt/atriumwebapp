import React, { useState, useEffect } from 'react';
import { X, Sprout, Calendar, Layers, ShieldCheck, Check } from 'lucide-react';
import { Button } from '@/atrium/core';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { AgriCropCycle, AgriParcel, AgriCyclePhase } from '../../../types';
import {
  useAtriumSelector,
  useAtriumActions,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  selectCurrentBranchFromState,
  showToast,
} from '../../../services/store';
import { FiscalDateWarningBanner } from '../../common/governance/FiscalDateWarningBanner';
import { t } from '../../../utils/i18n';
import { KineticModalShell } from '../../ui/kinetic/KineticModalShell';

interface AgriCropCycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (cycle: AgriCropCycle) => void;
  cycleToEdit: AgriCropCycle | null;
  parcels: AgriParcel[];
}

export const AgriCropCycleModal: React.FC<AgriCropCycleModalProps> = ({
  isOpen,
  onClose,
  onSave,
  cycleToEdit,
  parcels,
}) => {
  const { account, language, currentBusiness, currentBranch, currentUser } = useAtriumSelector(
    (s) => ({
      account: s.account,
      language: s.language,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      currentUser: s.currentUser,
    }),
    shallowEqualObjects
  );
  const { allocateDocumentNumber } = useAtriumActions();
  const isAr = language === 'ar';

  const [parcelId, setParcelId] = useState(parcels[0]?.id || '');
  const [cropName, setCropName] = useState('');
  const [variety, setVariety] = useState('');
  const [campaignYear, setCampaignYear] = useState(() => String(new Date().getFullYear()));
  const [surfaceAllocatedHa, setSurfaceAllocatedHa] = useState('');
  const [seedLotNumber, setSeedLotNumber] = useState('');
  const [seedQuantityKg, setSeedQuantityKg] = useState('');
  const [sowingDate, setSowingDate] = useState('');
  const [projectedHarvestDate, setProjectedHarvestDate] = useState('');
  const [projectedYieldQtx, setProjectedYieldQtx] = useState('');
  const [actualYieldQtx, setActualYieldQtx] = useState('');
  const [currentPhase, setCurrentPhase] = useState<AgriCyclePhase>('planned');
  const [inputCost, setInputCost] = useState('');
  const [laborCost, setLaborCost] = useState('');
  const [machineryCost, setMachineryCost] = useState('');

  useEffect(() => {
    if (cycleToEdit) {
      setParcelId(cycleToEdit.parcelId);
      setCropName(cycleToEdit.cropName);
      setVariety(cycleToEdit.variety);
      setCampaignYear(String(cycleToEdit.campaignYear));
      setSurfaceAllocatedHa(String(cycleToEdit.surfaceAllocatedHa));
      setSeedLotNumber(cycleToEdit.seedLotNumber || '');
      setSeedQuantityKg(cycleToEdit.seedQuantityKg ? String(cycleToEdit.seedQuantityKg) : '');
      setSowingDate(cycleToEdit.sowingDate);
      setProjectedHarvestDate(cycleToEdit.projectedHarvestDate);
      setProjectedYieldQtx(String(cycleToEdit.projectedYieldQtx));
      setActualYieldQtx(cycleToEdit.actualYieldQtx ? String(cycleToEdit.actualYieldQtx) : '');
      setCurrentPhase(cycleToEdit.currentPhase);
      setInputCost(String(cycleToEdit.totalInputCostDzd || 0));
      setLaborCost(String(cycleToEdit.totalLaborCostDzd || 0));
      setMachineryCost(String(cycleToEdit.totalMachineryCostDzd || 0));
    } else {
      setParcelId(parcels[0]?.id || '');
      setCropName('');
      setVariety('');
      setCampaignYear(String(new Date().getFullYear()));
      setSurfaceAllocatedHa('');
      setSeedLotNumber('');
      setSeedQuantityKg('');
      setSowingDate('');
      setProjectedHarvestDate('');
      setProjectedYieldQtx('');
      setActualYieldQtx('');
      setCurrentPhase('planned');
      setInputCost('');
      setLaborCost('');
      setMachineryCost('');
    }
  }, [cycleToEdit, parcels, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const surfaceVal = parseFloat(surfaceAllocatedHa);
    const projectedVal = parseFloat(projectedYieldQtx);
    if (
      !parcelId ||
      !cropName.trim() ||
      !variety.trim() ||
      isNaN(surfaceVal) ||
      surfaceVal <= 0 ||
      !sowingDate ||
      !projectedHarvestDate ||
      isNaN(projectedVal) ||
      projectedVal <= 0
    ) {
      showToast({
        type: 'error',
        title: isAr ? 'بيانات ناقصة' : 'Champs requis',
        message: isAr
          ? 'يرجى إدخال كافة بيانات المحصول والمساحة والمردود المتوقع'
          : 'Veuillez renseigner la parcelle, la culture, la surface, les dates et le rendement prévu',
      });
      return;
    }
    const activeAccountId = (cycleToEdit?.accountId || currentBranch?.accountId || account?.id || '').trim();
    const activeBranchId = (cycleToEdit?.branchId || currentBranch?.id || '').trim();
    if (!activeAccountId || !activeBranchId) {
      showToast({
        type: 'error',
        title: t('tenant_context_missing_title', language),
        message: t('tenant_context_missing_msg', language),
      });
      return;
    }
    const payload: AgriCropCycle = {
      id: cycleToEdit?.id || `cycle_${Date.now()}`,
      accountId: activeAccountId,
      businessId: currentBusiness?.id || currentBranch?.businessId || '',
      branchId: activeBranchId,
      staffId: currentUser?.id || '',
      parcelId,
      cropName: cropName.trim(),
      variety: variety.trim(),
      campaignYear: parseInt(campaignYear, 10) || new Date().getFullYear(),
      surfaceAllocatedHa: surfaceVal,
      seedLotNumber:
        seedLotNumber.trim() ||
        (!cycleToEdit ? allocateDocumentNumber('agri_cycle', sowingDate, 'CYC').formattedNumber : undefined),
      seedQuantityKg: seedQuantityKg ? parseFloat(seedQuantityKg) : undefined,
      sowingDate,
      projectedHarvestDate,
      projectedYieldQtx: projectedVal,
      actualYieldQtx: actualYieldQtx ? parseFloat(actualYieldQtx) : undefined,
      currentPhase,
      activeDarLockoutUntil: cycleToEdit?.activeDarLockoutUntil,
      activePestWarning: cycleToEdit?.activePestWarning,
      totalInputCostDzd: parseFloat(inputCost) || 0,
      totalLaborCostDzd: parseFloat(laborCost) || 0,
      totalMachineryCostDzd: parseFloat(machineryCost) || 0,
      createdAt: cycleToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onSave(payload);
  };

  const parcelOptions = parcels.map((p) => ({
    value: p.id,
    label: `${p.code} - ${p.name} (${p.surfaceHectares} ha)`,
  }));

  const phaseOptions: { value: AgriCyclePhase; label: string }[] = [
    { value: 'planned', label: isAr ? 'مخطط له (Planifié)' : 'Planifié (Budget)' },
    { value: 'sowing', label: isAr ? 'البذر والشتل (Semis)' : 'Semis / Plantation' },
    { value: 'vegetative', label: isAr ? 'نمو وعناية (Croissance)' : 'Croissance & Végétation' },
    { value: 'treatment_locked', label: isAr ? 'معالجة مغلقة (DAR Actif)' : 'Traitement Phyto (Verrouillé DAR)' },
    { value: 'ready_harvest', label: isAr ? 'جاهز للحصاد (Prêt Récolte)' : 'Prêt pour Récolte' },
    { value: 'closed', label: isAr ? 'مكتمل ومغلق (Clôturé)' : 'Clôturé (Bilan Final)' },
  ];

  return (
    <KineticModalShell isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-2xl" zIndexClass="z-[9990]">
      <div
        data-sq="panel"
        data-sq-border="solid"
        className="bg-white dark:bg-[#262422] [--sq-stroke:var(--sq-stroke-pop)] w-full max-h-[90vh] overflow-y-auto p-6"
      >
          <div className="flex items-center justify-between pb-4 border-b border-[var(--atr-divider)]">
            <div className="flex items-center gap-3">
              <div
                data-sq="tile"
                data-sq-border="none"
                className="w-10 h-10 bg-[#d4522f]/15 text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] flex items-center justify-center font-semibold shrink-0"
              >
                <Sprout size={20} />
              </div>
              <div>
                <h2 className="t-card font-semibold text-black dark:text-white">
                  {cycleToEdit
                    ? (isAr ? 'تعديل دورة المحصول الفلاحي' : 'Modifier le Cycle de Culture')
                    : (isAr ? 'فتح دورة محصول وموسم فلاحي جديد' : 'Nouveau Cycle de Culture & Assolement')}
                </h2>
              </div>
            </div>
            <button
              type="button"
              aria-label={isAr ? 'إغلاق' : 'Fermer'}
              onClick={onClose}
              className="p-2 rounded-full text-black/55 dark:text-white/55 hover:text-black/80 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            >
              <X size={18} />
            </button>
          </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <LabelSelect
              field="Parcel"
              label={isAr ? 'القطعة الفلاحية المخصصة *' : 'Parcelle Cadastrale *'}
              value={parcelId}
              onChange={(val) => setParcelId(val)}
              options={parcelOptions}
              width="100%"
              height={40}
              corner={12}
            />

            <LabelSelect
              field="CurrentPhase"
              label={isAr ? 'مرحلة الدورة الحالية *' : 'Phase Actuelle du Cycle *'}
              value={currentPhase}
              onChange={(val) => setCurrentPhase(val as AgriCyclePhase)}
              options={phaseOptions}
              width="100%"
              height={40}
              corner={12}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <LabelInput
              field="CropName"
              label={isAr ? 'المحصول الفلاحي *' : 'Désignation de la Culture *'}
              placeholder="Ex: Tomates Maraîchères, Blé Dur, Pommes de Terre"
              value={cropName}
              onChange={setCropName}
              width="100%"
              height={40}
              corner={12}
              required
            />
            <LabelInput
              field="Variety"
              label={isAr ? 'الصنف / السلالة *' : 'Variété / Cultivar *'}
              placeholder="Ex: Marmande F1, Spunta, Simeto"
              value={variety}
              onChange={setVariety}
              width="100%"
              height={40}
              corner={12}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <LabelInput
              field="CampaignYear"
              label={isAr ? 'السنة / الحملة' : 'Campagne Agricole'}
              type="number"
              value={campaignYear}
              onChange={setCampaignYear}
              width="100%"
              height={40}
              corner={12}
              required
            />
            <LabelInput
              field="SurfaceAllocatedHa"
              label={isAr ? 'المساحة المخصصة (هكتار) *' : 'Surface Allouée (ha) *'}
              type="number"
              step="0.1"
              placeholder="3.5"
              value={surfaceAllocatedHa}
              onChange={setSurfaceAllocatedHa}
              width="100%"
              height={40}
              corner={12}
              required
            />
            <LabelInput
              field="SeedLotNumber"
              label={isAr ? 'رقم حصة البذور' : 'N° Lot Semence Certifiée'}
              placeholder="Ex: CCLS-2026-88"
              value={seedLotNumber}
              onChange={setSeedLotNumber}
              width="100%"
              height={40}
              corner={12}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <LabelInput
              field="SeedQuantityKg"
              label={isAr ? 'كمية البذور (كغ)' : 'Semence Utilisée (Kg)'}
              type="number"
              placeholder="40"
              value={seedQuantityKg}
              onChange={setSeedQuantityKg}
              width="100%"
              height={40}
              corner={12}
            />
            <LabelInput
              field="SowingDate"
              label={isAr ? 'تاريخ البذر / الشتل *' : 'Date de Semis / Plantation *'}
              type="date"
              value={sowingDate}
              onChange={setSowingDate}
              width="100%"
              height={40}
              corner={12}
              required
            />
            <LabelInput
              field="ProjectedHarvestDate"
              label={isAr ? 'تاريخ الجني المتوقع *' : 'Date Récolte Prévue *'}
              type="date"
              value={projectedHarvestDate}
              onChange={setProjectedHarvestDate}
              width="100%"
              height={40}
              corner={12}
              required
            />
          </div>

          <div
            data-sq="card"
            data-sq-border="solid"
            className="p-4 bg-neutral-50 dark:bg-[#22201E] space-y-3"
          >
            <span className="t-small font-semibold text-black dark:text-white">
              {isAr ? 'أهداف الإنتاج والتكاليف التقديرية' : 'Objectifs de Rendement & Budget'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <LabelInput
                field="ProjectedYieldQtx"
                label={isAr ? 'المحصول المتوقع (قنطار) *' : 'Rendement Prévu (Quintaux) *'}
                type="number"
                placeholder="1400"
                value={projectedYieldQtx}
                onChange={setProjectedYieldQtx}
                width="100%"
                height={40}
                corner={12}
                required
              />
              <LabelInput
                field="ActualYieldQtx"
                label={isAr ? 'المحصول المحقق فعلياً (قنطار)' : 'Rendement Réalisé (Quintaux)'}
                type="number"
                placeholder="Ex: 1150"
                value={actualYieldQtx}
                onChange={setActualYieldQtx}
                width="100%"
                height={40}
                corner={12}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <LabelInput
                field="InputCost"
                label={isAr ? 'تكلفة الأسمدة والبذور (دج)' : 'Intrants & Semences (DZD)'}
                type="number"
                placeholder="0"
                value={inputCost}
                onChange={setInputCost}
                width="100%"
                height={40}
                corner={12}
              />
              <LabelInput
                field="LaborCost"
                label={isAr ? 'أجور العمال والتجميع (دج)' : 'Main d’Œuvre Tâcherons (DZD)'}
                type="number"
                placeholder="0"
                value={laborCost}
                onChange={setLaborCost}
                width="100%"
                height={40}
                corner={12}
              />
              <LabelInput
                field="MachineryCost"
                label={isAr ? 'الوقود والعتاد (دج)' : 'Carburant & Matériel (DZD)'}
                type="number"
                placeholder="0"
                value={machineryCost}
                onChange={setMachineryCost}
                width="100%"
                height={40}
                corner={12}
              />
            </div>
          </div>

          <FiscalDateWarningBanner dateIso={sowingDate} compact />

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--atr-divider)]">
            <Button tone="soft" size={40} onClick={onClose} type="button">
              {isAr ? 'إلغاء' : 'Annuler'}
            </Button>
            <Button tone="accent" size={40} type="submit" leading={<Check size={14} />}>
              {cycleToEdit
                ? (isAr ? 'حفظ التعديلات' : 'Enregistrer Modifications')
                : (isAr ? 'تأكيد فتح الدورة' : 'Valider le Cycle de Culture')}
            </Button>
          </div>
        </form>
      </div>
    </KineticModalShell>
  );
};
