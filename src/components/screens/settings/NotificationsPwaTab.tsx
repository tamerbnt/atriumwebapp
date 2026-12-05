import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Mail,
  ShieldAlert,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  selectCurrentBusinessFromState,
  showToast,
  useAtriumSelector,
  shallowEqualObjects,
} from '../../../services/store';
import {
  notificationsService,
  type DeadLetterAlertView,
} from '../../../lib/supabase/services/notificationsService';
import { shouldRedactExternalNotificationText } from '../../../utils/categoryContextRegistry';
import { AtriumButton } from '../../ui/AtriumButton';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { PWAInstallButton } from '../../pwa/PWAInstallButton';
import type {
  NotificationChannel,
  NotificationKind,
  NotificationPreferenceItem,
  NotificationPreset,
} from '../../../types/index';

const KIND_LABELS: Record<
  NotificationKind,
  { en: string; fr: string; ar: string }
> = {
  task_assigned: { en: 'Task Assigned', fr: 'Tâche assignée', ar: 'إسناد مهمة' },
  task_due_soon: { en: 'Task Due Soon', fr: 'Échéance proche', ar: 'اقتراب الأجل' },
  task_overdue: { en: 'Task Overdue', fr: 'Tâche en retard', ar: 'مهمة متأخرة' },
  task_comment_mention: { en: 'Comment Mention (@)', fr: 'Mention dans un commentaire', ar: 'إشارة في تعليق' },
  task_blocked_or_escalated: { en: 'Blocked / Escalated', fr: 'Tâche bloquée / escalade', ar: 'مهمة متوقفة أو مصعدة' },
  routine_checklist_due: { en: 'Daily Routine Checklist', fr: 'Routine quotidienne due', ar: 'قائمة الروتين اليومية' },
  site_new_submission: { en: 'New Website Inquiry / Booking', fr: 'Nouvelle demande site web', ar: 'طلب جديد من الموقع' },
  site_new_order: { en: 'New Website Order (COD)', fr: 'Nouvelle commande site web', ar: 'طلب شراء جديد من الموقع' },
  delivery_dead_letter_alert: { en: 'Notification Failure Alert', fr: 'Alerte échec de livraison', ar: 'تنبيه فشل الإرسال' },
};

export const NotificationsPwaTab: React.FC = () => {
  const { currentBusiness, currentUser, language } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const staffId = currentUser?.id || 'staff_owner';
  const isRegulatedRedaction = shouldRedactExternalNotificationText(
    currentBusiness.category
  );

  const [prefs, setPrefs] = useState<NotificationPreferenceItem[]>(() =>
    notificationsService.loadPrefsForStaff(currentBusiness.id, staffId)
  );
  const [pushStatus, setPushStatus] = useState<'idle' | 'subscribed' | 'error'>('idle');
  const [pushMessage, setPushMessage] = useState<string>('');
  const [deadLetters, setDeadLetters] = useState<DeadLetterAlertView[]>([]);

  useEffect(() => {
    setPrefs(notificationsService.loadPrefsForStaff(currentBusiness.id, staffId));
    void notificationsService
      .fetchDeadLetterAlerts(currentBusiness.id)
      .then(setDeadLetters);
  }, [currentBusiness.id, staffId]);

  const activePreset: NotificationPreset =
    prefs[0]?.preset === 'minimal' || prefs[0]?.preset === 'recommended'
      ? prefs[0].preset
      : 'custom';

  const handleApplyPreset = (preset: 'recommended' | 'minimal') => {
    const next = notificationsService.applyPreset(
      currentBusiness.id,
      staffId,
      preset
    );
    setPrefs(next);
    showToast({
      type: 'success',
      title: L('Notification preset applied', 'Préréglage appliqué', 'تم تطبيق الإعداد'),
      message:
        preset === 'recommended'
          ? L('Recommended balanced channels active.', 'Canaux recommandés activés.', 'تم تفعيل القنوات الموصى بها.')
          : L('Minimal quiet alerts active.', 'Mode minimal discret activé.', 'تم تفعيل التنبيهات الضرورية فقط.'),
    });
  };

  const handleToggleChannel = (
    kind: NotificationKind,
    channel: NotificationChannel,
    enabled: boolean
  ) => {
    const next = notificationsService.updateKindChannelPref({
      businessId: currentBusiness.id,
      staffId,
      kind,
      channel,
      enabled,
    });
    setPrefs(next);
  };

  const handleEnableWebPush = async () => {
    const res = await notificationsService.subscribeBrowserWebPush({
      staffId,
      businessId: currentBusiness.id,
    });
    if (res.ok) {
      setPushStatus('subscribed');
      setPushMessage(res.endpoint || 'Push endpoint active');
      showToast({
        type: 'success',
        title: L('Web Push Enabled', 'Notifications Push activées', 'تم تفعيل إشعارات الدفع'),
        message: L('This device will receive urgent task & website alerts.', 'Cet appareil recevra les alertes urgentes.', 'سيتلقى هذا الجهاز التنبيهات العاجلة.'),
      });
    } else {
      setPushStatus('error');
      setPushMessage(res.error || 'Unable to enable Web Push');
      showToast({
        type: 'warning',
        title: L('Push Not Active', 'Push non activé', 'تعذر تفعيل الدفع'),
        message: res.error || L('Check browser permission.', 'Vérifiez la permission navigateur.', 'تحقق من إذن المتصفح.'),
      });
    }
  };

  return (
    <div className="flex flex-col gap-[var(--pod-gap,16px)]">
      {isRegulatedRedaction && (
        <div
          data-sq="card"
          style={{ '--sq-stroke': 'rgba(13,148,136,0.35)' } as React.CSSProperties}
          className="p-[var(--s3,12px)] bg-teal-50/70 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200 t-small flex items-start gap-[var(--s2,8px)]"
        >
          <ShieldAlert size={18} strokeWidth={1.5} className="shrink-0 mt-0.5" />
          <span>
            {L(
              'Confidentiality Guard: For medical clinics and legal/accounting cabinets, external emails and Web Push payloads are automatically redacted to generic prompts.',
              'Protection confidentialité : pour les cabinets médicaux et juridiques/comptables, le contenu des e-mails et notifications push externes est automatiquement anonymisé.',
              'حماية السرية: بالنسبة للعيادات والمكاتب القانونية والمحاسبية، يتم إخفاء التفاصيل الحساسة تلقائياً في رسائل البريد وإشعارات المتصفح.'
            )}
          </span>
        </div>
      )}

      {/* PWA Install & Web Push Activation Card */}
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
        >
          <div
            data-guide-target="settings-notifications"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s2,8px)]"
          >
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
                className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
              >
                <Smartphone size={20} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <h3 className="t-pod text-[var(--text-1)] dark:text-white">
                  {L('Mobile App (PWA) & Web Push Notifications', 'Application Installable (PWA) & Push Web', 'تثبيت التطبيق وإشعارات المتصفح')}
                </h3>
                <p className="t-cap text-[var(--text-2)]">
                  {L(
                    'Install Atrium on desktop or Android/iOS home screen and receive background Web Push alerts.',
                    'Installez Atrium sur bureau, Android ou iOS et activez les alertes Push en arrière-plan.',
                    'ثبّت Atrium على الهاتف أو الحاسوب واستقبل تنبيهات الدفع الفورية.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
              <PWAInstallButton language={language} />
              <AtriumButton
                type="button"
                size="sm"
                icon={<Bell size={15} strokeWidth={1.5} />}
                onClick={() => void handleEnableWebPush()}
              >
                {pushStatus === 'subscribed'
                  ? L('Push Active', 'Push actif', 'الإشعارات مفعلة')
                  : L('Enable Web Push', 'Activer Push Web', 'تفعيل إشعارات الدفع')}
              </AtriumButton>
            </div>
          </div>

          {pushMessage && (
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-white dark:bg-[#22201E] t-cap text-[var(--text-2)] truncate"
            >
              {pushMessage}
            </div>
          )}
        </div>
      </div>

      {/* Presets & Per-Kind Notification Matrix */}
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s2,8px)]">
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
                className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
              >
                <Sparkles size={20} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <h3 className="t-pod text-[var(--text-1)] dark:text-white">
                  {L('Alert Presets & Channel Matrix', 'Préréglages & Canaux par événement', 'تفضيلات وقنوات الإشعارات')}
                </h3>
                <p className="t-cap text-[var(--text-2)]">
                  {L('Active profile:', 'Profil actif :', 'الوضع الحالي:')}{' '}
                  <strong className="font-semibold text-[var(--text-1)] dark:text-white">{activePreset}</strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-[var(--s2,8px)]">
              <AtriumButton
                type="button"
                size="sm"
                variant={activePreset === 'recommended' ? 'primary' : 'secondary'}
                onClick={() => handleApplyPreset('recommended')}
              >
                {L('Recommended', 'Recommandé', 'موصى به')}
              </AtriumButton>
              <AtriumButton
                type="button"
                size="sm"
                variant={activePreset === 'minimal' ? 'primary' : 'secondary'}
                onClick={() => handleApplyPreset('minimal')}
              >
                {L('Minimal', 'Minimal', 'الحد الأدنى')}
              </AtriumButton>
            </div>
          </div>

          <div data-sq="card" className="bg-white dark:bg-[#22201E] overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse">
              <thead>
                <tr className="border-b border-[var(--atr-divider)] t-cap text-[var(--text-2)]">
                  <th className="py-3 px-4 font-semibold">{L('Notification Type', 'Événement', 'نوع التنبيه')}</th>
                  <th className="py-3 px-4 font-semibold text-center">{L('In-App', 'Interne', 'داخل التطبيق')}</th>
                  <th className="py-3 px-4 font-semibold text-center">
                    <span className="inline-flex items-center gap-1"><Mail size={13} /> Email</span>
                  </th>
                  <th className="py-3 px-4 font-semibold text-center">
                    <span className="inline-flex items-center gap-1"><Bell size={13} /> Web Push</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {prefs.map((row) => {
                  const meta = KIND_LABELS[row.kind];
                  return (
                    <tr
                      key={row.kind}
                      className="border-b last:border-b-0 border-[var(--atr-divider)] t-small"
                    >
                      <td className="py-3 px-4 font-medium text-[var(--text-1)] dark:text-white">
                        {isAr ? meta.ar : isFr ? meta.fr : meta.en}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <LiveSwitch
                          checked={row.inAppEnabled}
                          onCheckedChange={(v) => handleToggleChannel(row.kind, 'in_app', v)}
                          aria-label={`${meta.en} in-app`}
                        />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <LiveSwitch
                          checked={row.emailEnabled}
                          onCheckedChange={(v) => handleToggleChannel(row.kind, 'email', v)}
                          aria-label={`${meta.en} email`}
                        />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <LiveSwitch
                          checked={row.webPushEnabled}
                          onCheckedChange={(v) => handleToggleChannel(row.kind, 'web_push', v)}
                          aria-label={`${meta.en} web push`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Dead-Letter Delivery Failure Queue */}
      {deadLetters.length > 0 && (
        <div className="sq-elev-card">
          <div
            data-sq="panel"
            className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
          >
            <div className="flex items-center gap-2 px-[var(--s2,8px)] text-rose-700 dark:text-rose-400">
              <AlertTriangle size={18} strokeWidth={1.5} />
              <h3 className="t-pod">
                {L('Failed External Deliveries (Dead Letters)', 'Échecs de livraison externes', 'تنبيهات فشل الإرسال')}
              </h3>
            </div>
            <div data-sq="card" className="bg-white dark:bg-[#22201E] divide-y divide-[var(--atr-divider)]">
              {deadLetters.map((dl) => (
                <div key={dl.id} className="p-3 flex items-center justify-between gap-3 t-cap">
                  <div>
                    <span className="font-semibold text-[var(--text-1)] dark:text-white">{dl.channel}</span>
                    <span className="mx-1.5 text-[var(--text-3)]">·</span>
                    <span className="text-rose-600">{dl.error}</span>
                  </div>
                  <time className="text-[var(--text-3)] tabular-nums">
                    {new Date(dl.createdAt).toLocaleString()}
                  </time>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
