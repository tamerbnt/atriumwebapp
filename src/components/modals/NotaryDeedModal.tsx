import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  Scale,
  Landmark,
  FileCheck,
  Building2,
  AlertCircle,
  Coins,
} from 'lucide-react';
import { shallowEqualObjects, useAtriumSelector, useAtriumActions, resolveActiveScopeOrFail, showToast } from '../../services/store';
import { requireActorStaffId } from '../../lib/supabase/tenantContext';
import { FiscalDateWarningBanner } from '../common/governance/FiscalDateWarningBanner';
import { useBusinessNumberingSeries } from '../../hooks/useOrganizationGovernance';
import { Modal } from '../ui/Modal';
import { AtriumButton } from '../ui/AtriumButton';
import { LabelInput } from '../ui/LabelInput';
import { LabelSelect } from '../ui/LabelSelect';
import { calculateNotaryDecret08243 } from '../../utils/legalRules';
import { formatMoney } from '../../utils/rules';
import { NotaryDeed } from '../../types';

interface NotaryDeedModalProps {
  isOpen: boolean;
  onClose: () => void;
  nextIndex: number;
  onSaveDeed: (deed: NotaryDeed) => void;
}

export const NotaryDeedModal: React.FC<NotaryDeedModalProps> = ({
  isOpen,
  onClose,
  nextIndex,
  onSaveDeed,
}) => {
  const { language, networkMode } = useAtriumSelector(
    (s) => ({ language: s.language, networkMode: s.networkMode || 'online' }),
    shallowEqualObjects
  );
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const { allocateDocumentNumber } = useAtriumActions();
  const { previewFor } = useBusinessNumberingSeries();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [actType, setActType] = useState<NotaryDeed['actType']>('vente_immobiliere');
  const [titleFr, setTitleFr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [transactionValueDzd, setTransactionValueDzd] = useState<number>(0);

  // Parties
  const [vendorName, setVendorName] = useState('');
  const [vendorNin, setVendorNin] = useState('');
  const [purchaserName, setPurchaserName] = useState('');
  const [purchaserNin, setPurchaserNin] = useState('');

  // Cadastre
  const [wilaya, setWilaya] = useState('');
  const [commune, setCommune] = useState('');
  const [section, setSection] = useState('');
  const [ilot, setIlot] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [livretFoncierNumber, setLivretFoncierNumber] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActType('vente_immobiliere');
    setTitleFr('');
    setTitleAr('');
    setTransactionValueDzd(0);
    setVendorName('');
    setVendorNin('');
    setPurchaserName('');
    setPurchaserNin('');
    setWilaya('');
    setCommune('');
    setSection('');
    setIlot('');
    setLotNumber('');
    setLivretFoncierNumber('');
  }, [isOpen]);

  // Tariff calculation
  const tariff = useMemo(() => {
    return calculateNotaryDecret08243(actType, transactionValueDzd);
  }, [actType, transactionValueDzd]);

  const repertoireNumber = previewFor('legal_deed', todayIso) || `2026/${String(nextIndex).padStart(5, '0')}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const scope = resolveActiveScopeOrFail();
    if (!scope) return;
    if (!scope.staffId) {
      showToast({
        type: 'error',
        title: isAr ? 'سياق الموظف مفقود' : isEn ? 'Actor Context Missing' : 'Acteur requis',
        message: isAr ? 'يجب تحديد الموظف النشط لحفظ العقد التوثيقي' : isEn ? 'Active staff actor required to record notary deed.' : 'Acteur personnel actif requis pour enregistrer l’acte notarié.',
      });
      return;
    }
    const actorStaffId = requireActorStaffId(scope.staffId);
    const allocatedDeedNumber = allocateDocumentNumber('legal_deed', todayIso, 'ACT').formattedNumber;

    const deed: NotaryDeed = {
      id: `deed_${Date.now()}`,
      accountId: scope.accountId,
      businessId: scope.businessId || 'biz_legal',
      branchId: scope.branchId,
      staffId: actorStaffId,
      repertoireNumber: allocatedDeedNumber,
      repertoireIndex: nextIndex,
      actType,
      title: titleFr,
      titleAr: titleAr,
      transactionValueDzd,
      parties: {
        vendorName,
        vendorNin,
        purchaserName,
        purchaserNin,
      },
      cadastralReference: {
        wilaya,
        commune,
        section,
        ilot,
        lotNumber,
        livretFoncierNumber,
      },
      financials: {
        honorairesHtDzd: tariff.honorairesHtDzd,
        tvaAmountDzd: tariff.tvaAmountDzd,
        droitsEnregistrementDzd: tariff.droitsEnregistrementDzd,
        droitsPubliciteDzd: tariff.droitsPubliciteDzd,
        totalProvisionClientDzd: tariff.totalProvisionClientDzd,
      },
      status: 'minute_signed',
      signedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    onSaveDeed(deed);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      isLoading={networkMode === 'force_skeleton'}
      title={isAr ? `عقد جديد (${repertoireNumber})` : isEn ? `New Deed (${repertoireNumber})` : `Nouvel Acte (${repertoireNumber})`}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--s4,16px)]">
        <FiscalDateWarningBanner dateIso={todayIso} compact />
        {/* Repertoire Badge & Notice */}
        <div
          data-sq="card"
          style={{ '--sq-stroke': 'rgba(212,82,47,0.2)' } as React.CSSProperties}
          className="p-[var(--s3,12px)] bg-[#d4522f]/10 flex items-center justify-between"
        >
          <div className="flex items-center gap-[var(--icon-text-gap,8px)]">
            <BookOpen size={16} strokeWidth={1.5} className="text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]" />
            <span className="t-small font-semibold text-[var(--text-1,#17130F)] dark:text-white">
              {isAr ? 'رقم الفهرس' : isEn ? 'Registry No.' : 'N° Répertoire'}
            </span>
          </div>
          <span className="t-label font-semibold text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] tabular-nums">
            {repertoireNumber}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--s3,12px)]">
          <LabelSelect
            label={isAr ? 'نوع العقد' : isEn ? 'Deed Type' : 'Type Acte'}
            value={actType}
            onChange={(v) => setActType(v as NotaryDeed['actType'])}
            options={[
              { value: 'vente_immobiliere', label: isAr ? 'بيع عقاري' : isEn ? 'Property Sale' : 'Vente Immobilière' },
              { value: 'donation', label: isAr ? 'هبة عقارية' : isEn ? 'Property Gift' : 'Donation' },
              { value: 'bail_commercial', label: isAr ? 'إيجار تجاري' : isEn ? 'Commercial Lease' : 'Bail Commercial' },
              { value: 'fredha', label: isAr ? 'فريضة شرعية' : isEn ? 'Inheritance' : 'Frédha' },
              { value: 'statuts_societe', label: isAr ? 'قانون أساسي' : isEn ? 'Company Charter' : 'Statuts Société' },
              { value: 'procuration', label: isAr ? 'وكالة توثيقية' : isEn ? 'Power Attorney' : 'Procuration' },
            ]}
          />

          <LabelInput
            label={isAr ? 'قيمة المعاملة' : isEn ? 'Deal Value' : 'Montant (DZD)'}
            type="number"
            value={String(transactionValueDzd)}
            onChange={(val) => setTransactionValueDzd(Number(val) || 0)}
            height={40}
            required
          />

          <div className="flex flex-col justify-end">
            <div data-sq="ctl" data-sq-border="none" className="p-[var(--s3,12px)] bg-[#F5F1EC] dark:bg-[#22201E] flex flex-col gap-[var(--s1,4px)]">
              <span className="t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)]">{isAr ? 'بالسنتيم' : isEn ? 'In Centimes' : 'En Centimes'}</span>
              <span className="t-small font-semibold text-[var(--text-1,#17130F)] dark:text-white truncate tabular-nums">
                {tariff.colloquialCentimesLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Bilingual Titles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--s3,12px)]">
          <LabelInput
            label={isAr ? 'العنوان (فرنسية)' : isEn ? 'Title (French)' : 'Titre (FR)'}
            value={titleFr}
            onChange={setTitleFr}
            height={40}
            required
          />
          <LabelInput
            label={isAr ? 'العنوان (عربية)' : isEn ? 'Title (Arabic)' : 'Titre (AR)'}
            value={titleAr}
            onChange={setTitleAr}
            height={40}
            required
          />
        </div>

        {/* Parties */}
        <div data-sq="card" data-sq-border="none" className="p-[var(--s4,16px)] bg-[#F5F1EC] dark:bg-[#22201E] flex flex-col gap-[var(--s3,12px)]">
          <span className="t-small font-semibold text-[var(--text-1,#17130F)] dark:text-white">
            {isAr ? 'الأطراف والهوية' : isEn ? 'Contracting Parties' : 'Parties & Identité'}
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--s3,12px)]">
            <LabelInput
              label={isAr ? 'البائع / المانح' : isEn ? 'Seller / Donor' : 'Vendeur'}
              value={vendorName}
              onChange={setVendorName}
              height={40}
              required
            />
            <LabelInput
              label={isAr ? 'الهوية الوطنية' : isEn ? 'National ID' : 'ID National'}
              value={vendorNin}
              onChange={setVendorNin}
              height={40}
              required
            />
            <LabelInput
              label={isAr ? 'المشتري / المستفيد' : isEn ? 'Buyer / Recipient' : 'Acquéreur'}
              value={purchaserName}
              onChange={setPurchaserName}
              height={40}
              required
            />
            <LabelInput
              label={isAr ? 'الهوية الوطنية' : isEn ? 'National ID' : 'ID National'}
              value={purchaserNin}
              onChange={setPurchaserNin}
              height={40}
              required
            />
          </div>
        </div>

        {/* Cadastre References */}
        {(actType === 'vente_immobiliere' || actType === 'donation') && (
          <div data-sq="card" data-sq-border="none" className="p-[var(--s4,16px)] bg-[#F5F1EC] dark:bg-[#22201E] flex flex-col gap-[var(--s3,12px)]">
            <span className="t-small font-semibold text-[var(--text-1,#17130F)] dark:text-white">
              {isAr ? 'المراجع العقارية' : isEn ? 'Land Registry' : 'Cadastre'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-[var(--s3,12px)]">
              <LabelInput label={isAr ? 'الولاية' : isEn ? 'Province' : 'Wilaya'} value={wilaya} onChange={setWilaya} height={40} />
              <LabelInput label={isAr ? 'البلدية' : isEn ? 'District' : 'Commune'} value={commune} onChange={setCommune} height={40} />
              <LabelInput label={isAr ? 'القسم' : isEn ? 'Section' : 'Section'} value={section} onChange={setSection} height={40} />
              <LabelInput label={isAr ? 'الجزيرة' : isEn ? 'Block' : 'Îlot'} value={ilot} onChange={setIlot} height={40} />
              <LabelInput label={isAr ? 'الحصة' : isEn ? 'Lot No.' : 'N° Lot'} value={lotNumber} onChange={setLotNumber} height={40} />
              <LabelInput label={isAr ? 'الدفتر العقاري' : isEn ? 'Title Book' : 'Livret Foncier'} value={livretFoncierNumber} onChange={setLivretFoncierNumber} height={40} />
            </div>
          </div>
        )}

        {/* Fee Breakdown */}
        <div className="sq-elev-card">
          <div data-sq="panel" className="p-[var(--pod-pad,12px)] bg-[#F3EDE7] dark:bg-[#191716] flex flex-col gap-[var(--card-gap,12px)]">
            <div className="flex items-center justify-between pb-[var(--s2,8px)] border-b border-[var(--atr-divider)]">
              <div className="flex items-center gap-[var(--icon-text-gap,8px)]">
                <Scale size={16} strokeWidth={1.5} className="text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]" />
                <span className="t-small font-semibold text-[var(--text-1,#17130F)] dark:text-white">
                  {isAr ? 'التعريفة والرسوم' : isEn ? 'Fees & Taxes' : 'Tarifs & Taxes'}
                </span>
              </div>
              <span className="t-small font-semibold tabular-nums text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]">
                {isAr ? 'الإجمالي' : isEn ? 'Total' : 'Total'}: {formatMoney(tariff.totalProvisionClientDzd, language)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-[var(--card-gap,12px)]">
              <div data-sq="card" className="p-[var(--s3,12px)] bg-white dark:bg-[#22201E] flex flex-col gap-[var(--s1,4px)]">
                <span className="t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)]">{isAr ? 'أتعاب الموثق' : isEn ? 'Notary Fee' : 'Honoraires'}</span>
                <span className="t-label font-semibold text-[var(--text-1,#17130F)] dark:text-white tabular-nums">{formatMoney(tariff.honorairesHtDzd, language)}</span>
              </div>
              <div data-sq="card" className="p-[var(--s3,12px)] bg-white dark:bg-[#22201E] flex flex-col gap-[var(--s1,4px)]">
                <span className="t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)]">{isAr ? 'الضريبة' : isEn ? 'VAT' : 'TVA'}</span>
                <span className="t-label font-semibold text-[var(--text-1,#17130F)] dark:text-white tabular-nums">{formatMoney(tariff.tvaAmountDzd, language)}</span>
              </div>
              <div data-sq="card" className="p-[var(--s3,12px)] bg-white dark:bg-[#22201E] flex flex-col gap-[var(--s1,4px)]">
                <span className="t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)]">{isAr ? 'التسجيل' : isEn ? 'Registration' : 'Enregistrement'}</span>
                <span className="t-label font-semibold text-[var(--text-1,#17130F)] dark:text-white tabular-nums">{formatMoney(tariff.droitsEnregistrementDzd, language)}</span>
              </div>
              <div data-sq="card" className="p-[var(--s3,12px)] bg-white dark:bg-[#22201E] flex flex-col gap-[var(--s1,4px)]">
                <span className="t-cap text-[var(--text-3,#766C62)] dark:text-[var(--text-dark-2,#A99E92)]">{isAr ? 'الشهر العقاري' : isEn ? 'Filing Fee' : 'Publicité'}</span>
                <span className="t-label font-semibold text-[var(--text-1,#17130F)] dark:text-white tabular-nums">{formatMoney(tariff.droitsPubliciteDzd, language)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-[var(--s2,8px)] pt-[var(--s2,8px)] border-t border-[var(--atr-divider)]">
          <AtriumButton variant="secondary" onClick={onClose} type="button">
            {isAr ? 'إلغاء' : isEn ? 'Cancel' : 'Annuler'}
          </AtriumButton>
          <AtriumButton variant="primary" type="submit" icon={<FileCheck size={16} strokeWidth={1.5} />}>
            {isAr ? 'تسجيل العقد' : isEn ? 'Save Deed' : 'Signer Acte'}
          </AtriumButton>
        </div>
      </form>
    </Modal>
  );
};
