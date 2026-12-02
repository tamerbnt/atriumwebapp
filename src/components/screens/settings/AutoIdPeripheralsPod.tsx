import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Nfc,
  Printer,
  Radio,
  ScanBarcode,
  Send,
  Volume2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/atrium/core';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import {
  connectSerialRfidReader,
  getAutoIdHardwareProfile,
  isWebNfcSupported,
  isWebSerialSupported,
  saveAutoIdHardwareProfile,
  startWebNfcSession,
  type AutoIdHardwareProfile,
} from '../../../services/scanBus';
import { showToast } from '../../../services/store';

interface AutoIdPeripheralsPodProps {
  language: 'en' | 'fr' | 'ar';
}

export const AutoIdPeripheralsPod: React.FC<AutoIdPeripheralsPodProps> = ({ language }) => {
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const [profile, setProfile] = useState<AutoIdHardwareProfile>(() => getAutoIdHardwareProfile());
  const [lastTestRead, setLastTestRead] = useState<string>('');
  const [nfcActive, setNfcActive] = useState(false);
  const [serialActive, setSerialActive] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<{
    whatsapp: boolean;
    sms: boolean;
    email: boolean;
  }>({ whatsapp: false, sms: false, email: false });

  useEffect(() => {
    if (typeof fetch !== 'function') return;
    let active = true;
    fetch('/api/crm/providers/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setGatewayStatus({
          whatsapp: Boolean(d.whatsapp?.configured),
          sms: Boolean(d.sms?.configured),
          email: Boolean(d.email?.configured),
        });
      })
      .catch((err) => {
        void err;
      });
    return () => {
      active = false;
    };
  }, []);

  const updateProfile = (patch: Partial<AutoIdHardwareProfile>) => {
    const next = saveAutoIdHardwareProfile(patch);
    setProfile(next);
  };

  const handleTestNfc = async () => {
    setNfcActive(true);
    const stop = await startWebNfcSession({
      onTagRead: ({ uid, ndefText }) => {
        setNfcActive(false);
        stop();
        const summary = `${uid}${ndefText ? ` (${ndefText})` : ''}`;
        setLastTestRead(`NFC: ${summary}`);
        showToast({
          type: 'success',
          title: L('NFC tag detected', 'Tag NFC détecté', 'تمت قراءة NFC'),
          message: summary,
        });
      },
      onError: (msg) => {
        setNfcActive(false);
        setLastTestRead(msg);
      },
    });
  };

  const handleConnectSerialRfid = async () => {
    setSerialActive(true);
    const stop = await connectSerialRfidReader({
      baudRate: profile.webSerialBaudRate,
      onUidRead: (uid) => {
        setLastTestRead(`RFID Serial: ${uid}`);
        showToast({
          type: 'success',
          title: L('RFID reader data', 'Lecture RFID série', 'قراءة RFID'),
          message: uid,
        });
      },
      onError: (msg) => {
        setSerialActive(false);
        setLastTestRead(msg);
      },
    });
    void stop;
  };

  return (
    <div className="flex flex-col gap-[var(--card-gap,12px)]">
      {/* Live Auto-ID Hardware Peripherals Card */}
      <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[#FBF8F5] dark:bg-[#22201E] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-[var(--card-head-gap,12px)]">
            <ScanBarcode size={20} strokeWidth={1.5} className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] shrink-0" />
            <div>
              <div className="t-label font-semibold text-[var(--text-1)]">
                {L('Auto-ID Hardware & Peripherals (QR · Barcode · NFC · RFID)', 'Périphériques Auto-ID (QR · Code-barres · NFC · RFID)', 'أجهزة المسح والبطاقات (QR · الباركود · NFC · RFID)')}
              </div>
              <p className="t-cap text-[var(--text-2)] m-0">
                {L(
                  'Configure USB HID scanners, mobile WebNFC readers, serial UHF/LF RFID bridges, and print defaults.',
                  'Configurez lecteurs USB HID, lecteurs NFC WebNFC, ponts RFID série et formats d’étiquettes.',
                  'ضبط قارئ USB والهاتف NFC وقارئ RFID ومقاسات الطباعة.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              tone="soft"
              size={32}
              leading={<Nfc className="w-3.5 h-3.5" />}
              disabled={!isWebNfcSupported() || nfcActive}
              onClick={() => void handleTestNfc()}
            >
              {nfcActive ? L('Listening NFC…', 'Écoute NFC…', 'جاري الاستماع NFC…') : L('Test NFC', 'Tester NFC', 'تجربة NFC')}
            </Button>
            <Button
              type="button"
              tone="soft"
              size={32}
              leading={<Radio className="w-3.5 h-3.5" />}
              disabled={!isWebSerialSupported() || serialActive}
              onClick={() => void handleConnectSerialRfid()}
            >
              {serialActive ? L('RFID Connected', 'RFID connecté', 'RFID متصل') : L('Pair Serial RFID', 'Associer RFID Série', 'ربط قارئ RFID')}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#2B2825]">
            <span className="t-small font-medium">{L('USB HID Wedge Scanner', 'Douchette USB HID', 'قارئ الباركود USB')}</span>
            <LiveSwitch
              checked={profile.hidWedgeEnabled}
              onCheckedChange={(v) => updateProfile({ hidWedgeEnabled: v })}
            />
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#2B2825]">
            <span className="t-small font-medium inline-flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5" />
              {L('Scan Beep Tone', 'Bip sonore scan', 'صوت عند المسح')}
            </span>
            <LiveSwitch
              checked={profile.audioFeedbackEnabled}
              onCheckedChange={(v) => updateProfile({ audioFeedbackEnabled: v })}
            />
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#2B2825]">
            <span className="t-small font-medium">{L('Auto WebNFC Listener', 'Écoute WebNFC', 'تشغيل NFC التلقائي')}</span>
            <LiveSwitch
              checked={profile.webNfcEnabled}
              onCheckedChange={(v) => updateProfile({ webNfcEnabled: v })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <LabelInput
            field="hidMaxMs"
            type="number"
            label={L('HID Max Keystroke (ms)', 'Délai touche HID (ms)', 'زمن المفتاح (مللي ثانية)')}
            value={String(profile.maxInterKeyMs)}
            onChange={(v) => updateProfile({ maxInterKeyMs: Math.max(15, Math.min(120, Number(v) || 45)) })}
          />
          <LabelInput
            field="hidPrefixStrip"
            label={L('Prefix Strip', 'Préfixe à ignorer', 'إزالة البادئة')}
            value={profile.stripPrefix}
            onChange={(v) => updateProfile({ stripPrefix: v })}
            placeholder="e.g. ]C1"
          />
          <LabelSelect
            field="serialBaudRate"
            label={L('Serial RFID Baud', 'Vitesse RFID Série', 'سرعة قارئ RFID')}
            value={String(profile.webSerialBaudRate)}
            onChange={(v) => updateProfile({ webSerialBaudRate: Number(v) || 9600 })}
            options={[
              { value: '9600', label: '9600 bps (LF/HF)' },
              { value: '38400', label: '38400 bps' },
              { value: '115200', label: '115200 bps (UHF)' },
            ]}
          />
          <LabelSelect
            field="defaultLabelFormat"
            label={L('Default Print Format', 'Format impression', 'مقاس الطباعة الافتراضي')}
            value={profile.defaultLabelSize}
            onChange={(v) =>
              updateProfile({ defaultLabelSize: v as AutoIdHardwareProfile['defaultLabelSize'] })
            }
            options={[
              { value: '40x25', label: 'Thermal 40 × 25 mm' },
              { value: '50x30', label: 'Thermal 50 × 30 mm' },
              { value: '80mm', label: 'Thermal Receipt 80 mm' },
              { value: '100x150', label: 'AWB Parcel 100 × 150 mm' },
              { value: 'a4_24up', label: 'A4 Sheet (24-up)' },
              { value: 'cr80', label: 'PVC Card CR80' },
            ]}
          />
        </div>

        {lastTestRead && (
          <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#2B2825] t-small font-mono text-[var(--text-1)]">
            {lastTestRead}
          </div>
        )}
      </div>

      {/* Live CRM Messaging Gateway Status Card */}
      <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[#FBF8F5] dark:bg-[#22201E] space-y-3">
        <div className="flex items-center gap-[var(--card-head-gap,12px)]">
          <Send size={20} strokeWidth={1.5} className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] shrink-0" />
          <div>
            <div className="t-label font-semibold text-[var(--text-1)]">
              {L('CRM Outbound Messaging Gateways', 'Passerelles d’envoi CRM (WhatsApp · SMS · Email)', 'بوابات الإرسال (واتساب · SMS · البريد)')}
            </div>
            <p className="t-cap text-[var(--text-2)] m-0">
              {L(
                'Status of server-configured channels. Unconfigured channels automatically open pre-filled WhatsApp Web / Mail handoff.',
                'État des passerelles configurées côté serveur. En l’absence de clé, un relai WhatsApp Web / Email est proposé.',
                'حالة قنوات الإرسال المفعلة في الخادم.'
              )}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              { key: 'whatsapp', label: 'WhatsApp Cloud API', ok: gatewayStatus.whatsapp },
              { key: 'sms', label: 'SMS Gateway HTTPS', ok: gatewayStatus.sms },
              { key: 'email', label: 'Resend Email API', ok: gatewayStatus.email },
            ] as const
          ).map((ch) => (
            <div
              key={ch.key}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#2B2825]"
            >
              <span className="t-small font-medium">{ch.label}</span>
              <span
                className={`inline-flex items-center gap-1 t-cap font-semibold ${
                  ch.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-black/55 dark:text-white/55'
                }`}
              >
                {ch.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                {ch.ok
                  ? L('Configured', 'Connecté', 'متصل')
                  : L('Handoff', 'Relai local', 'تحويل محلي')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
