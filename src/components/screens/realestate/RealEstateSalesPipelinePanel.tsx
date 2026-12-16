import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  RealEstateAgentCommission,
  RealEstateMandate,
  RealEstateProperty,
  RealEstateSaleClosingChecklist,
  RealEstateSaleDeal,
  RealEstateSaleStage,
  StaffMember,
} from '../../../types/index';
import {
  SALE_STAGE_ORDER,
  buildRealEstateScfJournalDraft,
  computeAgentCommissionSplit,
  evaluateSaleClosingChecklist,
  formatRealEstateSequentialCode,
} from '../../../utils/realEstateDepth';
import { calculateMandateCommission } from '../../../utils/realEstateRules';
import { centimesToDzd, dzdToCentimes } from '../../../utils/money';
import { formatDisclosureSummary } from '../../../utils/modalDisclosure';
import { formatMoney } from '../../../utils/rules';
import { useBusinessCurrency, useIsReadOnlyAuditor } from '../../../hooks/useIsReadOnlyAuditor';
import {
  selectCurrentBranchFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  selectCurrentStaffFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import { ScreenPod } from '../../ui/kinetic/ScreenPod';
import { KineticModalShell } from '../../ui/kinetic/KineticModalShell';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { EmptyState } from '../../../atrium/components/EmptyState';

export interface RealEstateSalesPipelinePanelProps {
  saleDeals: RealEstateSaleDeal[];
  properties: RealEstateProperty[];
  mandates: RealEstateMandate[];
  onAddSaleDeal: (deal: RealEstateSaleDeal) => void;
  onUpdateSaleDeal: (deal: RealEstateSaleDeal) => void;
  onAdvanceStage: (
    dealId: string,
    nextStage: RealEstateSaleStage
  ) => { ok: boolean; errorCode?: string; updatedDeal?: RealEstateSaleDeal };
}

const DEFAULT_CHECKLIST: RealEstateSaleClosingChecklist = {
  livretFoncierVerified: false,
  certificatNegatifValid: false,
  quitusFiscalCleared: false,
  mainleveeBankCleared: false,
  notaryActSigned: false,
};

export const RealEstateSalesPipelinePanel: React.FC<RealEstateSalesPipelinePanelProps> = ({
  saleDeals,
  properties,
  mandates,
  onAddSaleDeal,
  onUpdateSaleDeal,
  onAdvanceStage,
}) => {
  const { account, currentBusiness, currentBranch, currentUser, language, businessConfig, staffList } = useAtriumSelector(
    (s) => ({
      account: s.account,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      currentUser: s.currentUser,
      language: s.language,
      businessConfig: selectCurrentBusinessConfigFromState(s),
      staffList: selectCurrentStaffFromState(s),
    }),
    shallowEqualObjects
  );
  const { ensurePartyForEntity, createUnifiedDocument, postManualJournalEntry, recordRealEstateAgentCommission } =
    useAtriumActions();

  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const businessCurrency = useBusinessCurrency();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const tvaRate = businessConfig.defaultTvaRate ?? 19;
  const [stageFilter, setStageFilter] = useState<'All' | RealEstateSaleStage>('All');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [showDealNegotiation, setShowDealNegotiation] = useState(false);

  const [propertyId, setPropertyId] = useState(() => properties[0]?.id || '');
  const [mandateId, setMandateId] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [notaryName, setNotaryName] = useState('');
  const [salePriceDzd, setSalePriceDzd] = useState(() =>
    properties[0]?.priceDzd ? String(properties[0].priceDzd) : ''
  );
  const [depositPaidDzd, setDepositPaidDzd] = useState('');
  const [primaryAgentStaffId, setPrimaryAgentStaffId] = useState(() => staffList[0]?.id || currentUser?.id || '');
  const [secondaryAgentStaffId, setSecondaryAgentStaffId] = useState('');
  const [primarySplitPct, setPrimarySplitPct] = useState('70');

  const stageLabel = (stage: RealEstateSaleStage): string => {
    switch (stage) {
      case 'Offer':
        return L('Offer', 'Offre', 'عرض شراء');
      case 'Promesse':
        return L('Promise', 'Promesse', 'وعد بالبيع');
      case 'Notaire':
        return L('Notary', 'Notaire', 'الموثق');
      case 'Enregistrement':
        return L('Registration', 'Enregistrement', 'التسجيل');
      case 'Acte':
        return L('Deed Signed', 'Acte', 'العقد الرسمي');
      case 'Finalisé':
        return L('Finalized', 'Finalisé', 'مكتمل');
    }
  };

  const filteredDeals = useMemo(
    () => (stageFilter === 'All' ? saleDeals : saleDeals.filter((d) => d.stage === stageFilter)),
    [saleDeals, stageFilter]
  );

  const totalVolumeDzd = useMemo(
    () => saleDeals.reduce((sum, d) => sum + Number(d.salePriceDzd || 0), 0),
    [saleDeals]
  );
  const totalFeeTtcDzd = useMemo(
    () => saleDeals.reduce((sum, d) => sum + Number(d.commissionTtcDzd || 0), 0),
    [saleDeals]
  );

  const previewPrice = Math.max(0, Number(salePriceDzd) || 0);
  const previewComm = useMemo(
    () => calculateMandateCommission(previewPrice, 'DecreeTranches', 0, 0, tvaRate),
    [previewPrice, tvaRate]
  );
  const hasSecondary = Boolean(secondaryAgentStaffId && secondaryAgentStaffId !== primaryAgentStaffId);
  const primaryBps = Math.max(0, Math.min(10000, Math.round((parseFloat(primarySplitPct) || 0) * 100)));
  const previewSplit = useMemo(
    () =>
      computeAgentCommissionSplit({
        grossCommissionDzd: previewComm.totalTtc,
        primarySplitBps: hasSecondary ? primaryBps : 10000,
        secondarySplitBps: hasSecondary ? 10000 - primaryBps : 0,
        hasSecondaryAgent: hasSecondary,
      }),
    [previewComm.totalTtc, hasSecondary, primaryBps]
  );

  const handleCreateDeal = (e: React.FormEvent) => {
    e.preventDefault();
    const prop = properties.find((p) => p.id === propertyId) || properties[0];
    if (!prop || !buyerName.trim()) {
      showToast(L('Select property and enter buyer name.', 'Sélectionnez le bien et le nom de l’acquéreur.', 'اختر العقار واسم المشتري.'), 'warning');
      return;
    }
    if (previewPrice <= 0) {
      showToast(L('Enter a valid sale price.', 'Saisissez un prix de vente valide.', 'أدخل سعر بيع صالح.'), 'warning');
      return;
    }
    if (!previewSplit.valid) {
      showToast(L('Agent commission splits must equal 100%.', 'Le partage des honoraires doit totaliser 100%.', 'يجب أن يساوي تقسيم العمولة 100%.'), 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const linkedMandate = mandates.find((m) => m.id === mandateId) || mandates.find((m) => m.propertyId === prop.id);
    const primaryAgent = staffList.find((s: StaffMember) => s.id === primaryAgentStaffId);
    const secondaryAgent = hasSecondary ? staffList.find((s: StaffMember) => s.id === secondaryAgentStaffId) : undefined;
    const dealNumber = formatRealEstateSequentialCode(
      'DEAL',
      saleDeals.map((d) => d.dealNumber)
    );

    const deal: RealEstateSaleDeal = {
      id: `deal_${Date.now()}`,
      accountId: prop.accountId || currentBranch?.accountId || account.id || '',
      businessId: currentBusiness?.id || prop.businessId || '',
      branchId: currentBranch?.id || prop.branchId || '',
      staffId: currentUser?.id || '',
      dealNumber,
      propertyId: prop.id,
      propertyTitle: prop.title,
      buyerName: buyerName.trim(),
      buyerPhone: buyerPhone.trim() || undefined,
      sellerName: prop.ownerName,
      sellerPhone: prop.ownerPhone,
      mandateId: linkedMandate?.id,
      mandateNumber: linkedMandate?.mandateNumber,
      primaryAgentStaffId: primaryAgent?.id || primaryAgentStaffId || undefined,
      primaryAgentName: primaryAgent?.fullName,
      secondaryAgentStaffId: secondaryAgent?.id,
      secondaryAgentName: secondaryAgent?.fullName,
      primarySplitBps: previewSplit.primarySplitBps,
      secondarySplitBps: previewSplit.secondarySplitBps,
      salePriceDzd: previewPrice,
      commissionHtDzd: previewComm.baseHt,
      commissionTvaDzd: previewComm.tva,
      commissionTtcDzd: previewComm.totalTtc,
      depositPaidDzd: Math.max(0, Number(depositPaidDzd) || 0),
      notaryName: notaryName.trim() || undefined,
      stage: 'Offer',
      closingChecklist: { ...DEFAULT_CHECKLIST },
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onAddSaleDeal(deal);
    setBuyerName('');
    setBuyerPhone('');
    setNotaryName('');
    setIsNewModalOpen(false);
    showToast(
      L(`Sale transaction ${dealNumber} created.`, `Dossier vente ${dealNumber} créé.`, `تم إنشاء ملف البيع ${dealNumber}.`),
      'success'
    );
  };

  const handleToggleChecklist = (deal: RealEstateSaleDeal, field: keyof RealEstateSaleClosingChecklist, checked: boolean) => {
    onUpdateSaleDeal({
      ...deal,
      closingChecklist: {
        ...deal.closingChecklist,
        [field]: checked,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAdvanceDeal = (deal: RealEstateSaleDeal) => {
    const idx = SALE_STAGE_ORDER.indexOf(deal.stage);
    if (idx < 0 || idx >= SALE_STAGE_ORDER.length - 1) return;
    const nextStage = SALE_STAGE_ORDER[idx + 1];
    const res = onAdvanceStage(deal.id, nextStage);
    if (!res.ok) {
      if (res.errorCode === 'RE_SALE_CLOSING_CHECKLIST_INCOMPLETE') {
        showToast(
          L(
            'Complete all 5 legal closing checks before finalizing the sale.',
            'Validez les 5 contrôles juridiques (Livret, Certificat négatif, Quitus, Mainlevée, Acte) avant de finaliser.',
            'أكمل جميع الضوابط القانونية الخمسة قبل إتمام البيع.'
          ),
          'warning'
        );
      }
      return;
    }

    const updated = res.updatedDeal!;
    if (nextStage === 'Finalisé') {
      const todayIso = new Date().toISOString().slice(0, 10);
      try {
        const buyerParty = ensurePartyForEntity({
          businessId: updated.businessId,
          branchId: updated.branchId,
          sourceVertical: 'real_estate',
          entityType: 'lead',
          entityId: updated.id,
          displayName: updated.buyerName,
          phone: updated.buyerPhone,
        });

        const doc = createUnifiedDocument({
          docType: 'facture',
          sourceVertical: 'real_estate',
          partyId: buyerParty.party.id,
          partyName: updated.buyerName,
          partyPhone: updated.buyerPhone,
          docDate: todayIso,
          paymentMethod: 'bank_transfer',
          sourceEntityType: 're_sale_deal',
          sourceEntityId: updated.id,
          items: [
            {
              description: `Honoraires transaction immobilière Décret 09-18 · ${updated.dealNumber} (${updated.propertyTitle})`,
              isService: true,
              quantity: 1,
              unit: 'dossier',
              unitPriceHt: updated.commissionHtDzd,
              tvaPercent: tvaRate,
            },
          ],
          issueImmediately: true,
        });

        const scfDraft = buildRealEstateScfJournalDraft({
          reference: updated.dealNumber,
          label: updated.propertyTitle,
          grossCollectedDzd: updated.commissionTtcDzd,
          agencyFeeHtDzd: updated.commissionHtDzd,
          agencyFeeTvaDzd: updated.commissionTvaDzd,
          paymentMethod: 'Virement',
        });

        let journalEntryId = updated.journalEntryId;
        if (scfDraft.balanced) {
          const entry = postManualJournalEntry({
            journalCode: scfDraft.journalCode,
            entryDate: todayIso,
            pieceRef: updated.dealNumber,
            libelle: `Honoraires vente ${updated.dealNumber} · ${updated.propertyTitle}`,
            lines: scfDraft.lines.map((l) => ({
              accountCode: l.accountCode,
              accountLabel: l.accountLabel,
              debitCentimes: l.debitCentimes,
              creditCentimes: l.creditCentimes,
              partyId: buyerParty.party.id,
              partyName: updated.buyerName,
            })),
            sourceVertical: 'real_estate',
            sourceEventType: 'sale_invoice',
            sourceDocId: doc.id,
            idempotencyKey: `re_sale_scf_${updated.id}`,
            silentSuccessToast: true,
          });
          if (entry && typeof entry === 'object' && 'id' in entry) {
            journalEntryId = (entry as { id: string }).id;
          }
        }

        onUpdateSaleDeal({
          ...updated,
          unifiedDocumentId: doc.id,
          journalEntryId,
          updatedAt: new Date().toISOString(),
        });
      } catch (err: any) {
        if (err?.message) {
          showToast(err.message, 'warning');
        }
      }

      const split = computeAgentCommissionSplit({
        grossCommissionDzd: updated.commissionHtDzd,
        primarySplitBps: updated.primarySplitBps || 10000,
        secondarySplitBps: updated.secondarySplitBps || 0,
        hasSecondaryAgent: Boolean(updated.secondaryAgentStaffId),
      });
      if (split.valid) {
        const nowIso = new Date().toISOString();
        const periodMonth = nowIso.slice(0, 7);
        const primaryStaff = staffList.find((s) => s.id === updated.primaryAgentStaffId);
        if (updated.primaryAgentStaffId || primaryStaff) {
          const rec1: RealEstateAgentCommission = {
            id: `recomm_${updated.id}_p`,
            accountId: updated.accountId,
            businessId: updated.businessId,
            branchId: updated.branchId,
            agentStaffId: updated.primaryAgentStaffId || primaryStaff!.id,
            agentName: updated.primaryAgentName || primaryStaff?.fullName || currentUser?.fullName || 'Négociateur Principal',
            roleType: 'primary',
            sourceType: 'SaleDeal',
            sourceId: updated.id,
            referenceNumber: updated.dealNumber,
            periodMonth,
            grossCommissionCentimes: dzdToCentimes(updated.commissionHtDzd),
            splitBps: split.primarySplitBps,
            agentShareCentimes: split.primaryShareCentimes,
            agentShareDzd: centimesToDzd(split.primaryShareCentimes),
            status: 'pending',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          recordRealEstateAgentCommission(rec1);
        }
        if (updated.secondaryAgentStaffId && split.secondaryShareCentimes > 0) {
          const secStaff = staffList.find((s) => s.id === updated.secondaryAgentStaffId);
          const rec2: RealEstateAgentCommission = {
            id: `recomm_${updated.id}_s`,
            accountId: updated.accountId,
            businessId: updated.businessId,
            branchId: updated.branchId,
            agentStaffId: updated.secondaryAgentStaffId,
            agentName: updated.secondaryAgentName || secStaff?.fullName || 'Co-Négociateur',
            roleType: 'secondary',
            sourceType: 'SaleDeal',
            sourceId: updated.id,
            referenceNumber: updated.dealNumber,
            periodMonth,
            grossCommissionCentimes: dzdToCentimes(updated.commissionHtDzd),
            splitBps: split.secondarySplitBps,
            agentShareCentimes: split.secondaryShareCentimes,
            agentShareDzd: centimesToDzd(split.secondaryShareCentimes),
            status: 'pending',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          recordRealEstateAgentCommission(rec2);
        }
      }
    }

    showToast(
      L(
        `${deal.dealNumber} moved to ${stageLabel(nextStage)}.`,
        `${deal.dealNumber} passé à l’étape ${stageLabel(nextStage)}.`,
        `تم نقل ${deal.dealNumber} إلى ${stageLabel(nextStage)}.`
      ),
      'success'
    );
  };

  const checklistLabels: Array<{ key: keyof RealEstateSaleClosingChecklist; label: string }> = [
    { key: 'livretFoncierVerified', label: L('Livret Foncier verified', 'Livret Foncier vérifié', 'التحقق من الدفتر العقاري') },
    { key: 'certificatNegatifValid', label: L('Negative certificate valid', 'Certificat négatif valide', 'الشهادة السلبية سارية') },
    { key: 'quitusFiscalCleared', label: L('Tax clearance (Quitus)', 'Quitus fiscal apuré', 'براءة الذمة الجبائية') },
    { key: 'mainleveeBankCleared', label: L('Bank release (Mainlevée)', 'Mainlevée bancaire levée', 'رفع اليد البنكي') },
    { key: 'notaryActSigned', label: L('Notary deed signed', 'Acte notarié signé', 'توقيع العقد التوثيقي') },
  ];

  return (
    <ScreenPod>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="t-pod font-semibold text-[var(--ink)] flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><Briefcase size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <span>{L('Sales Closing Pipeline (Notary 6 Stages)', 'Pipeline Ventes & Étapes Notariales', 'مسار صفقات البيع والتوثيق')}</span>
          </h2>
          {!isReadOnlyAuditor && (
            <AtriumButton variant="primary" size="sm" icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />} onClick={() => setIsNewModalOpen(true)}>
              {L('New Sale Deal', 'Nouveau Dossier Vente', 'صفقة بيع جديدة')}
            </AtriumButton>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          <div data-sq="card" data-sq-border="solid" className="p-3.5 bg-[var(--panel)] [--sq-stroke:var(--sq-stroke-card)]">
            <span className="t-cap text-[var(--muted)] block">{L('Active Sale Deals', 'Dossiers en Cours', 'ملفات البيع')}</span>
            <span className="t-card font-semibold text-[var(--ink)]">{saleDeals.length}</span>
          </div>
          <div data-sq="card" data-sq-border="solid" className="p-3.5 bg-[var(--panel)] [--sq-stroke:var(--sq-stroke-card)]">
            <span className="t-cap text-[var(--muted)] block">{L('Pipeline Volume', 'Volume Transactions', 'حجم المبيعات')}</span>
            <span className="t-card font-semibold text-[var(--ink)]">{formatMoney(totalVolumeDzd, businessCurrency)}</span>
          </div>
          <div data-sq="card" data-sq-border="solid" className="p-3.5 bg-[var(--panel)] [--sq-stroke:var(--sq-stroke-card)]">
            <span className="t-cap text-[var(--muted)] block">{L('Projected Fees TTC', 'Honoraires TTC Projetés', 'الأتعاب المتوقعة')}</span>
            <span className="t-card font-semibold text-emerald-700 dark:text-emerald-400">{formatMoney(totalFeeTtcDzd, businessCurrency)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStageFilter('All')}
            data-sq="ctl-sm"
            data-sq-border="solid"
            className={`px-3 py-1.5 t-small font-semibold cursor-pointer transition-colors ${
              stageFilter === 'All'
                ? 'bg-[var(--pri)] text-[var(--on-pri)] [--sq-stroke:var(--pri)]'
                : 'bg-[var(--panel)] text-[var(--atr-ink-2)] [--sq-stroke:var(--sq-stroke-card)]'
            }`}
          >
            {L('All', 'Tous', 'الكل')} ({saleDeals.length})
          </button>
          {SALE_STAGE_ORDER.map((stg) => {
            const count = saleDeals.filter((d) => d.stage === stg).length;
            return (
              <button
                key={stg}
                type="button"
                onClick={() => setStageFilter(stg)}
                data-sq="ctl-sm"
                data-sq-border="solid"
                className={`px-3 py-1.5 t-small font-semibold cursor-pointer transition-colors ${
                  stageFilter === stg
                    ? 'bg-[var(--pri)] text-[var(--on-pri)] [--sq-stroke:var(--pri)]'
                    : 'bg-[var(--panel)] text-[var(--atr-ink-2)] [--sq-stroke:var(--sq-stroke-card)]'
                }`}
              >
                {stageLabel(stg)} ({count})
              </button>
            );
          })}
        </div>

        {filteredDeals.length === 0 ? (
          <EmptyState
            variant="compact"
            icon={<Briefcase size={20} strokeWidth={1.8} aria-hidden="true" />}
            title={L('No sale deals in this stage', 'Aucun dossier de vente', 'لا توجد صفقات بيع')}
            description={L('Create a transaction dossier to track notary progression and fees.', 'Créez un dossier transaction pour suivre les étapes notariales.', 'أنشئ ملف بيع لمتابعة التوثيق والأتعاب.')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredDeals.map((deal) => {
              const chk = evaluateSaleClosingChecklist(deal.closingChecklist);
              const split = computeAgentCommissionSplit({
                grossCommissionDzd: deal.commissionTtcDzd,
                primarySplitBps: deal.primarySplitBps || 10000,
                secondarySplitBps: deal.secondarySplitBps || 0,
                hasSecondaryAgent: Boolean(deal.secondaryAgentStaffId),
              });
              const stageIdx = SALE_STAGE_ORDER.indexOf(deal.stage);
              const nextStage = stageIdx >= 0 && stageIdx < SALE_STAGE_ORDER.length - 1 ? SALE_STAGE_ORDER[stageIdx + 1] : null;
              const blockedNext = nextStage === 'Finalisé' && !chk.allCleared;

              return (
                <div
                  key={deal.id}
                  data-sq="card"
                  data-sq-border="solid"
                  className="p-4 bg-[var(--panel)] [--sq-stroke:var(--sq-stroke-card)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="t-small font-semibold text-[var(--brand-text)] tabular-nums">
                          {deal.dealNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full t-small font-semibold bg-black/5 dark:bg-white/10 text-[var(--ink)]">
                          {stageLabel(deal.stage)}
                        </span>
                      </div>
                      <h3 className="t-label font-semibold text-[var(--ink)] truncate mt-1">
                        {deal.propertyTitle}
                      </h3>
                      <p className="t-cap text-[var(--muted)] truncate">
                        {L('Buyer', 'Acquéreur', 'المشتري')}: {deal.buyerName} · {L('Seller', 'Vendeur', 'البائع')}: {deal.sellerName}
                      </p>
                      {deal.notaryName && (
                        <p className="t-cap text-[var(--muted)] truncate">
                          {L('Notary', 'Notaire', 'الموثق')}: {deal.notaryName}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="t-label font-semibold text-[var(--ink)]">
                        {formatMoney(deal.salePriceDzd, businessCurrency)}
                      </div>
                      <div className="t-cap text-emerald-700 dark:text-emerald-400 font-semibold">
                        Hon TTC: {formatMoney(deal.commissionTtcDzd, businessCurrency)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-1">
                    {SALE_STAGE_ORDER.map((s, i) => (
                      <div
                        key={s}
                        className={`h-1.5 rounded-full ${
                          i <= stageIdx ? 'bg-[var(--pri)]' : 'bg-black/10 dark:bg-white/10'
                        }`}
                        title={stageLabel(s)}
                      />
                    ))}
                  </div>

                  <div className="p-3 rounded-lg bg-[var(--card)] border border-[var(--atr-divider)] space-y-2">
                    <div className="flex items-center justify-between t-cap">
                      <span className="font-semibold text-[var(--ink)] flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><ClipboardCheck size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                        {L('Notarial Closing Checklist', 'Contrôle Pièces Notariales', 'قائمة ضوابط التوثيق')}
                      </span>
                      <span className={`font-semibold tabular-nums ${chk.allCleared ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                        {chk.completedCount}/{chk.totalCount}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 t-cap">
                      {checklistLabels.map((item) => (
                        <label
                          key={item.key}
                          className="flex items-center gap-2 text-[var(--ink)] cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(deal.closingChecklist[item.key])}
                            disabled={deal.stage === 'Finalisé' || isReadOnlyAuditor}
                            onChange={(ev) => !isReadOnlyAuditor && handleToggleChecklist(deal, item.key, ev.target.checked)}
                            className="accent-[var(--pri)] rounded"
                          />
                          <span className="truncate">{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 t-cap tabular-nums">
                    <div className="text-[var(--muted)]">
                      {deal.secondaryAgentStaffId
                        ? `${L('Split', 'Partage', 'تقسيم')}: ${(deal.primarySplitBps / 100).toFixed(0)}% (${formatMoney(split.primaryShareDzd, businessCurrency)}) / ${(deal.secondarySplitBps / 100).toFixed(0)}% (${formatMoney(split.secondaryShareDzd, businessCurrency)})`
                        : `${L('Agent Share', 'Part Agent', 'حصة الوكيل')}: 100% (${formatMoney(split.primaryShareDzd, businessCurrency)})`}
                    </div>
                    {nextStage ? (
                      !isReadOnlyAuditor ? (
                        <AtriumButton
                          variant={blockedNext ? 'outline' : 'primary'}
                          size="sm"
                          icon={blockedNext ? <ShieldAlert size={16} strokeWidth={2} aria-hidden="true" /> : <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />}
                          onClick={() => handleAdvanceDeal(deal)}
                        >
                          {L(`Advance -> ${stageLabel(nextStage)}`, `Passer -> ${stageLabel(nextStage)}`, `ترقية -> ${stageLabel(nextStage)}`)}
                        </AtriumButton>
                      ) : null
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <FileCheck2 size={20} strokeWidth={1.8} aria-hidden="true" />
                        {L('Finalized & Posted', 'Finalisé & Comptabilisé', 'مكتمل ومرحل')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <KineticModalShell
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        maxWidthClass="max-w-lg"
        zIndexClass="z-50"
        scrimClassName="bg-black/60"
        ariaLabel={L('New Sale Transaction', 'Nouveau Dossier de Vente', 'صفقة بيع عقارية جديدة')}
      >
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          data-sq="panel"
          data-sq-border="solid"
          className="relative w-full bg-[var(--atr-pop)] [--sq-stroke:var(--sq-stroke-pop)] max-h-[92dvh] overflow-hidden flex flex-col"
        >
          <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[var(--atr-divider)]">
            <h2 className="t-card font-semibold text-[var(--ink)]">{L('New Sale Transaction', 'Nouveau Dossier de Vente', 'صفقة بيع عقارية جديدة')}</h2>
            <button
              type="button"
              onClick={() => setIsNewModalOpen(false)}
              aria-label={L('Close', 'Fermer', 'إغلاق')}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] transition-colors cursor-pointer"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <form id="sale-dossier-form" onSubmit={handleCreateDeal} className="min-h-0 flex-1 overflow-y-auto px-6 py-5 space-y-4 t-cap">
            <LabelSelect
              label={L('Property *', 'Bien Immobilier *', 'العقار *')}
              value={propertyId}
              onChange={(pid) => {
                setPropertyId(pid);
                const p = properties.find((item) => item.id === pid);
                if (p) setSalePriceDzd(String(p.priceDzd));
              }}
              options={properties.map((p) => ({ value: p.id, label: `${p.title} (${formatMoney(p.priceDzd, businessCurrency)})` }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <LabelInput label={L('Buyer Full Name *', 'Acquéreur *', 'اسم المشتري *')} value={buyerName} onChange={setBuyerName} required />
              <LabelInput label={L('Buyer Phone', 'Téléphone Acquéreur', 'هاتف المشتري')} value={buyerPhone} onChange={setBuyerPhone} />
            </div>
            <div className="border-t border-[var(--atr-divider)] pt-4 grid grid-cols-2 gap-3">
              <LabelInput type="number" label={L(`Sale Price (${businessCurrency}) *`, `Prix de Vente (${businessCurrency}) *`, `سعر البيع (${businessCurrency}) *`)} value={salePriceDzd} onChange={setSalePriceDzd} required />
              <LabelInput type="number" label={L(`Deposit Paid (${businessCurrency})`, `Acompte / Séquestre (${businessCurrency})`, `العربون المدفوع (${businessCurrency})`)} value={depositPaidDzd} onChange={setDepositPaidDzd} />
            </div>

            <div className="border-t border-[var(--atr-divider)] pt-3">
              <button
                type="button"
                aria-expanded={showDealNegotiation}
                onClick={() => setShowDealNegotiation((prev) => !prev)}
                className="w-full flex items-center justify-between gap-3 py-1.5 text-start cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="t-small font-semibold text-[var(--ink)]">
                    {L('Mandate, Notary & Agent Split', 'Mandat, Notaire & Partage Honoraires', 'الوكالة والموثق وتقسيم العمولة')}
                  </div>
                  {!showDealNegotiation && (
                    <div className="t-cap text-[var(--muted)] truncate">
                      {formatDisclosureSummary(
                        [
                          { label: L('Mandate', 'Mandat', 'الوكالة'), value: mandates.find((m) => m.id === mandateId)?.mandateNumber },
                          { label: L('Notary', 'Notaire', 'الموثق'), value: notaryName },
                          { label: L('Negotiator', 'Négociateur', 'الوكيل'), value: staffList.find((s) => s.id === primaryAgentStaffId)?.fullName },
                        ],
                        L('Auto-match mandate · 100% single negotiator', 'Association auto · 100% négociateur principal', 'ربط تلقائي · 100% للوكيل الرئيسي')
                      )}
                    </div>
                  )}
                </div>
                <ChevronDown
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`shrink-0 text-[var(--muted)] transition-transform ${showDealNegotiation ? 'rotate-180' : ''}`}
                />
              </button>
              {showDealNegotiation && (
                <div className="space-y-3 pt-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <LabelSelect
                      label={L('Mandate (optional)', 'Mandat lié (optionnel)', 'الوكالة المرتبطة')}
                      value={mandateId}
                      onChange={setMandateId}
                      options={[
                        { value: '', label: L('-- Auto-match property mandate --', '-- Associer automatiquement --', '-- ربط تلقائي --') },
                        ...mandates.map((m) => ({ value: m.id, label: `${m.mandateNumber} · ${m.ownerFullName}` })),
                      ]}
                    />
                    <LabelInput label={L('Notary Study', 'Étude Notariale', 'مكتب التوثيق')} value={notaryName} onChange={setNotaryName} placeholder="Maître ..." />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <LabelSelect
                      label={L('Primary Negotiator', 'Négociateur Principal', 'الوكيل الرئيسي')}
                      value={primaryAgentStaffId}
                      onChange={setPrimaryAgentStaffId}
                      options={[
                        { value: '', label: L('-- Select agent --', '-- Sélectionner --', '-- اختر --') },
                        ...staffList.map((s) => ({ value: s.id, label: s.fullName })),
                      ]}
                    />
                    <LabelSelect
                      label={L('Co-Broker (optional)', 'Co-Négociateur (optionnel)', 'شريك العمولة (اختياري)')}
                      value={secondaryAgentStaffId}
                      onChange={setSecondaryAgentStaffId}
                      options={[
                        { value: '', label: L('-- Single agent (100%) --', '-- Seul (100%) --', '-- وكيل واحد (100%) --') },
                        ...staffList.filter((s) => s.id !== primaryAgentStaffId).map((s) => ({ value: s.id, label: s.fullName })),
                      ]}
                    />
                  </div>
                  {hasSecondary && (
                    <LabelInput
                      type="number"
                      label={L('Primary Agent Split (%)', 'Part Négociateur Principal (%)', 'نسبة الوكيل الرئيسي (%)')}
                      value={primarySplitPct}
                      onChange={setPrimarySplitPct}
                    />
                  )}
                </div>
              )}
            </div>
          </form>
          <div className="shrink-0 px-6 py-4 border-t border-[var(--atr-divider)] bg-[var(--atr-pop)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 tabular-nums">
              <div>
                <div className="t-cap text-[var(--muted)]">{L('Décret 09-18 Commission HT', 'Honoraires HT Décret 09-18', 'الأتعاب بدون رسم')}</div>
                <div className="t-small font-semibold text-[var(--ink)]">{formatMoney(previewComm.baseHt, businessCurrency)}</div>
              </div>
              <div className="text-end">
                <div className="t-cap text-[var(--muted)]">
                  {L(`Commission TTC (${tvaRate}%)`, `Honoraires TTC (${tvaRate}%)`, 'الأتعاب شاملة الرسم')}
                  {' · '}
                  {hasSecondary
                    ? `${previewSplit.primarySplitBps / 100}% / ${previewSplit.secondarySplitBps / 100}%`
                    : '100%'}
                </div>
                <div className="t-card font-semibold text-emerald-700 dark:text-emerald-400">
                  {formatMoney(previewComm.totalTtc, businessCurrency)}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--atr-divider)]">
              <AtriumButton type="button" variant="ghost" size="sm" onClick={() => setIsNewModalOpen(false)}>
                {L('Cancel', 'Annuler', 'إلغاء')}
              </AtriumButton>
              <AtriumButton type="submit" form="sale-dossier-form" variant="primary" size="sm">
                {L('Create Sale Dossier', 'Créer le Dossier', 'إنشاء الملف')}
              </AtriumButton>
            </div>
          </div>
        </div>
      </KineticModalShell>
    </ScreenPod>
  );
};
