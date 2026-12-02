import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  CreditCard,
  Nfc,
  Printer,
  QrCode,
  Radio,
  ShieldCheck,
  X,
} from 'lucide-react';
import { KineticModalShell } from '../../ui/kinetic';
import { Button } from '@/atrium/core';
import { LabelInput } from '../../ui/LabelInput';
import { IsoQrSvg, StandardBarcodeSvg } from './AutoIdSvg';
import {
  buildClientQrPassPayload,
  generateAlgerianEan13,
  signAutoIdWithServer,
} from '../../../utils/autoIdEngine';
import {
  connectSerialRfidReader,
  isWebNfcSupported,
  isWebSerialSupported,
  startWebNfcSession,
  writeWebNfcTag,
} from '../../../services/scanBus';
import type { CrmCredential, CrmCredentialType } from '../../../types/index';

export interface ClientSmartPassSubject {
  id: string;
  vertical: string;
  businessId?: string;
  branchName?: string;
  fullName: string;
  roleLabel: string;
  subtitle?: string;
  phone?: string;
  codeNumber?: string;
  qrToken?: string;
  barcodeValue?: string;
  rfidUid?: string;
  nfcUid?: string;
  validUntil?: string;
  statusLabel?: string;
}

export interface ClientSmartPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: ClientSmartPassSubject;
  locale: 'en' | 'fr' | 'ar';
  credentials?: CrmCredential[];
  onBindCredential?: (params: {
    type: CrmCredentialType;
    value: string;
    label?: string;
  }) => Promise<void> | void;
  onRevokeCredential?: (credentialIdOrType: string) => Promise<void> | void;
  showToast: (msg: string) => void;
}

export const ClientSmartPassModal: React.FC<ClientSmartPassModalProps> = ({
  isOpen,
  onClose,
  subject,
  locale,
  credentials = [],
  onBindCredential,
  onRevokeCredential,
  showToast,
}) => {
  const L = useCallback(
    (en: string, fr: string, ar: string) =>
      locale === 'ar' ? ar : locale === 'en' ? en : fr,
    [locale]
  );

  const [printLayout, setPrintLayout] = useState<'cr80' | 'thermal80' | 'a4_8up'>('cr80');
  const [cardSide, setCardSide] = useState<'front' | 'back' | 'both'>('both');
  const [signedQrToken, setSignedQrToken] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [rfidInput, setRfidInput] = useState(subject.rfidUid || '');
  const [nfcListening, setNfcListening] = useState(false);
  const [serialListening, setSerialListening] = useState(false);
  const [nfcWriting, setNfcWriting] = useState(false);

  const fallbackQrPayload = useMemo(
    () =>
      buildClientQrPassPayload({
        vertical: subject.vertical,
        clientId: subject.id,
        businessId: subject.businessId || 'default',
        existingToken: subject.qrToken,
      }),
    [subject]
  );

  const activeQrPayload = signedQrToken || fallbackQrPayload;
  const activeBarcode = useMemo(() => {
    if (subject.barcodeValue && subject.barcodeValue.trim()) {
      return subject.barcodeValue.trim();
    }
    if (subject.codeNumber && subject.codeNumber.trim()) {
      return subject.codeNumber.trim();
    }
    const numericSeed = subject.id.replace(/\D/g, '').slice(-9) || String(Date.now()).slice(-9);
    return generateAlgerianEan13(numericSeed);
  }, [subject.barcodeValue, subject.codeNumber, subject.id]);

  const activeRfid = useMemo(() => {
    const cred = credentials.find((c) => c.credentialType === 'rfid_uid' && c.status === 'active');
    return cred?.credentialValue || subject.rfidUid || '';
  }, [credentials, subject.rfidUid]);

  const activeNfc = useMemo(() => {
    const cred = credentials.find((c) => c.credentialType === 'nfc_uid' && c.status === 'active');
    return cred?.credentialValue || subject.nfcUid || '';
  }, [credentials, subject.nfcUid]);

  useEffect(() => {
    setRfidInput(activeRfid || activeNfc || '');
  }, [activeRfid, activeNfc]);

  useEffect(() => {
    if (!isOpen || subject.qrToken?.startsWith('ATR:V1:')) return;
    let cancelled = false;
    void signAutoIdWithServer({
      tokenType: 'client',
      businessId: subject.businessId || 'default',
      entityId: subject.id,
      subjectId: subject.vertical,
    }).then((res) => {
      if (!cancelled && res.ok && res.token) {
        setSignedQrToken(res.token);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, subject.businessId, subject.id, subject.qrToken, subject.vertical]);

  const handleCopyToken = () => {
    try {
      void navigator.clipboard?.writeText(activeQrPayload);
    } catch (err) {
      void err;
    }
    setCopied(true);
    showToast(`${L('QR Token copied', 'Jeton QR copié', 'تم نسخ الرمز')}: ${activeQrPayload}`);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleBindRfidManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = rfidInput.trim().toUpperCase();
    if (!clean) return;
    if (onBindCredential) {
      await onBindCredential({
        type: 'rfid_uid',
        value: clean,
        label: `${subject.fullName} RFID`,
      });
    }
    showToast(`${L('RFID UID bound', 'UID RFID lié', 'تم ربط بطاقة RFID')}: ${clean}`);
  };

  const handleTapNfcBind = async () => {
    setNfcListening(true);
    const stop = await startWebNfcSession({
      onTagRead: async ({ uid }) => {
        setNfcListening(false);
        stop();
        await onBindCredential?.({
          type: 'nfc_uid',
          value: uid,
          label: `${subject.fullName} NFC`,
        });
        showToast(`${L('NFC UID bound', 'UID NFC lié', 'تم ربط بطاقة NFC')}: ${uid}`);
      },
      onError: (msg) => {
        setNfcListening(false);
        showToast(msg);
      },
    });
  };

  const handleWriteNfc = async () => {
    setNfcWriting(true);
    const res = await writeWebNfcTag(activeQrPayload);
    setNfcWriting(false);
    if (res.ok) {
      showToast(L('Smart Pass written to NFC card', 'Carte NFC encodée avec succès', 'تمت كتابة البطاقة على NFC'));
    } else {
      showToast(res.error || L('NFC write failed', 'Échec écriture NFC', 'فشلت الكتابة على NFC'));
    }
  };

  const handleTapSerialRfid = async () => {
    setSerialListening(true);
    const stop = await connectSerialRfidReader({
      onUidRead: async (uid) => {
        setRfidInput(uid);
        setSerialListening(false);
        await stop();
        await onBindCredential?.({
          type: 'rfid_uid',
          value: uid,
          label: `${subject.fullName} RFID`,
        });
        showToast(`${L('RFID badge bound', 'Badge RFID lié', 'تم ربط شارة RFID')}: ${uid}`);
      },
      onError: (msg) => {
        setSerialListening(false);
        showToast(msg);
      },
    });
  };

  const cardCount = printLayout === 'a4_8up' ? 8 : 1;

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl print:max-w-none"
      zIndexClass="z-[75]"
      scrimClassName="bg-[#1F1D1B]/55 print:p-0 print:bg-white print:static"
      ariaLabel={L('Client Smart Pass Studio', 'Studio Carte Client Smart Pass', 'استوديو بطاقة العميل الذكية')}
    >
      <div
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        data-sq="panel"
        data-sq-border="solid"
        className="bg-white dark:bg-[#262422] w-full flex flex-col max-h-[92vh] overflow-hidden print:max-h-none print:border-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-stone-900 text-white shrink-0 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <CreditCard size={18} className="text-[var(--atr-acc,#d4522f)]" />
            <h3 className="t-small font-semibold truncate">
              {L('Smart Client Pass · QR / Barcode / NFC / RFID', 'Carte Smart Pass · QR / Code-barres / NFC / RFID', 'بطاقة العميل الذكية · QR / باركود / NFC / RFID')}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" tone="accent" size={34} onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              {L('Print Pass', 'Imprimer', 'طباعة')}
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label={L('Close', 'Fermer', 'إغلاق')}
              className="p-1.5 text-white/75 hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Print Options Toolbar */}
        <div className="px-5 py-2.5 border-b border-[var(--atr-divider)] bg-[#F7F4F0] dark:bg-[#1E1C1A] flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-1.5">
            {(['cr80', 'thermal80', 'a4_8up'] as const).map((fmt) => (
              <Button
                key={fmt}
                type="button"
                tone={printLayout === fmt ? 'accent' : 'soft'}
                size={30}
                onClick={() => setPrintLayout(fmt)}
              >
                {fmt === 'cr80'
                  ? 'CR80 PVC'
                  : fmt === 'thermal80'
                    ? L('Thermal 80mm', 'Thermique 80mm', 'حراري 80 مم')
                    : L('A4 8-Up Sheet', 'Planche A4 (8 cartes)', 'ورقة A4 (8 بطاقات)')}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {(['both', 'front', 'back'] as const).map((side) => (
              <Button
                key={side}
                type="button"
                tone={cardSide === side ? 'accent' : 'soft'}
                size={30}
                onClick={() => setCardSide(side)}
              >
                {side === 'both'
                  ? L('Front + Back', 'Recto + Verso', 'الوجهان')
                  : side === 'front'
                    ? L('Front', 'Recto', 'الأمام')
                    : L('Back', 'Verso', 'الخلف')}
              </Button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 p-5 space-y-5 print:p-0 print:overflow-visible">
          <div
            className={
              printLayout === 'a4_8up'
                ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                : printLayout === 'thermal80'
                  ? 'mx-auto max-w-[300px] space-y-4'
                  : 'grid grid-cols-1 md:grid-cols-2 gap-4 items-start'
            }
          >
            {Array.from({ length: cardCount }, (_, idx) => (
              <React.Fragment key={idx}>
                {(cardSide === 'front' || cardSide === 'both') && (
                  <div className="rounded-xl border border-stone-300 bg-white text-black p-4 shadow-sm flex flex-col justify-between min-h-[210px] break-inside-avoid">
                    <div className="flex items-start justify-between gap-2 border-b border-stone-200 pb-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--atr-acc-text,#ab391a)]">
                          {subject.roleLabel} {subject.branchName ? `· ${subject.branchName}` : ''}
                        </div>
                        <div className="text-base font-bold text-stone-900 truncate mt-0.5">
                          {subject.fullName}
                        </div>
                        {subject.subtitle && (
                          <div className="text-xs text-stone-600 truncate">{subject.subtitle}</div>
                        )}
                      </div>
                      {signedQrToken && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold shrink-0">
                          <ShieldCheck size={11} />
                          HMAC
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3">
                      <div className="space-y-1 text-xs text-stone-700 min-w-0">
                        <div className="font-mono text-[11px] font-semibold text-stone-900">
                          ID: {subject.codeNumber || subject.id.slice(0, 12)}
                        </div>
                        {subject.phone && <div>{subject.phone}</div>}
                        {subject.validUntil && (
                          <div className="text-[11px] text-stone-500">
                            {L('Valid until', 'Valide jusqu’au', 'صالح حتى')}: {subject.validUntil}
                          </div>
                        )}
                        {subject.statusLabel && (
                          <div className="text-[11px] font-semibold text-stone-800">
                            {subject.statusLabel}
                          </div>
                        )}
                      </div>
                      <div className="p-1.5 rounded-lg border border-stone-200 bg-white shrink-0">
                        <IsoQrSvg value={activeQrPayload} className="w-24 h-24" />
                      </div>
                    </div>
                  </div>
                )}

                {(cardSide === 'back' || (cardSide === 'both' && printLayout !== 'a4_8up')) && (
                  <div className="rounded-xl border border-stone-300 bg-stone-50 text-black p-4 shadow-sm flex flex-col justify-between min-h-[210px] break-inside-avoid">
                    <div className="flex items-center justify-between text-[11px] text-stone-600 border-b border-stone-200 pb-1.5">
                      <span className="font-semibold uppercase tracking-wider">
                        ATRIUM AUTO-ID PASS
                      </span>
                      <span className="font-mono">
                        {activeNfc ? `NFC: ${activeNfc}` : activeRfid ? `RFID: ${activeRfid}` : L('No RF Bound', 'Sans carte RF', 'بدون بطاقة RF')}
                      </span>
                    </div>

                    <div className="py-3 bg-white rounded-lg border border-stone-200 px-3 my-2">
                      <StandardBarcodeSvg value={activeBarcode} height={44} className="w-full h-11" />
                    </div>

                    <div className="text-[10px] font-mono text-stone-500 break-all leading-tight">
                      {activeQrPayload}
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Hardware Enrollment & Revocation Section */}
          <div className="border-t border-[var(--atr-divider)] pt-4 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode size={16} className="text-[var(--atr-acc,#d4522f)]" />
                <span className="t-small font-semibold">
                  {L('RFID / NFC Card Enrollment & Binding', 'Association Carte RFID / NFC', 'ربط بطاقة RFID / NFC')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" tone="soft" size={32} onClick={handleCopyToken}>
                  {copied ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                  {L('Copy QR Token', 'Copier Jeton QR', 'نسخ الرمز')}
                </Button>
                <Button
                  type="button"
                  tone="soft"
                  size={32}
                  disabled={!isWebNfcSupported() || nfcListening}
                  onClick={() => void handleTapNfcBind()}
                >
                  <Nfc className="w-3.5 h-3.5 mr-1" />
                  {nfcListening
                    ? L('Hold NFC Tag...', 'Approchez le tag...', 'قرّب البطاقة...')
                    : L('Tap NFC to Bind', 'Lier par NFC', 'ربط عبر NFC')}
                </Button>
                <Button
                  type="button"
                  tone="soft"
                  size={32}
                  disabled={!isWebNfcSupported() || nfcWriting}
                  onClick={() => void handleWriteNfc()}
                >
                  <Nfc className="w-3.5 h-3.5 mr-1" />
                  {nfcWriting
                    ? L('Writing NFC...', 'Écriture...', 'جارٍ الكتابة...')
                    : L('Write Pass to NFC', 'Écrire sur NFC', 'كتابة على NFC')}
                </Button>
                <Button
                  type="button"
                  tone="soft"
                  size={32}
                  disabled={!isWebSerialSupported() || serialListening}
                  onClick={() => void handleTapSerialRfid()}
                >
                  <Radio className="w-3.5 h-3.5 mr-1" />
                  {serialListening
                    ? L('Waiting RFID...', 'Attente RFID...', 'بانتظار RFID...')
                    : L('Read USB RFID', 'Lire RFID USB', 'قراءة RFID USB')}
                </Button>
              </div>
            </div>

            <form onSubmit={(e) => void handleBindRfidManual(e)} className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[220px]">
                <LabelInput
                  field="rfidUidBind"
                  label={L(
                    'RFID / NFC Card UID (Tap USB HID reader or type HEX UID)',
                    'UID Carte RFID / NFC (Scanner douchette USB ou saisir UID)',
                    'معرّف بطاقة RFID / NFC'
                  )}
                  value={rfidInput}
                  onChange={setRfidInput}
                  placeholder="04A1B2C3D4"
                />
              </div>
              <Button type="submit" tone="accent" size={38}>
                {L('Bind Card UID', 'Associer UID', 'ربط البطاقة')}
              </Button>
              {(activeRfid || activeNfc) && onRevokeCredential && (
                <Button
                  type="button"
                  tone="soft"
                  size={38}
                  onClick={() => {
                    const targetCred = credentials.find(
                      (c) => (c.credentialType === 'rfid_uid' || c.credentialType === 'nfc_uid') && c.status === 'active'
                    );
                    void onRevokeCredential(targetCred?.id || 'rfid_uid');
                    setRfidInput('');
                    showToast(L('Card UID revoked', 'Carte révoquée', 'تم إلغاء البطاقة'));
                  }}
                >
                  <Ban className="w-3.5 h-3.5 mr-1" />
                  {L('Revoke Lost Card', 'Révoquer carte', 'إلغاء البطاقة')}
                </Button>
              )}
            </form>
          </div>
        </div>
      </div>
    </KineticModalShell>
  );
};
