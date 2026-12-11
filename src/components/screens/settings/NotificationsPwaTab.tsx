import React, { useEffect, useMemo, useState } from 'react';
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
import { useIsReadOnlyAuditor, useScreenAccessMode } from '../../../hooks/useIsReadOnlyAuditor';
import { AtriumButton } from '../../ui/AtriumButton';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { PWAInstallButton } from '../../pwa/PWAInstallButton';
import {
  SettingsAccordionRow,
  useSettingsExpandGroup,
} from './SettingsAccordionRow';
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
  reward_expiry_notice: { en: 'Reward Expiry Notice', fr: 'Rappel expiration fidélité', ar: 'تنبيه انتهاء صلاحية المكافآت' },
};

export interface NotificationsPwaTabProps {
  isViewOnly?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

export const NotificationsPwaTab: React.FC<NotificationsPwaTabProps> = ({
  isViewOnly = false,
  focusSection,
  onClearFocus,
}) => {
  const { currentBusiness, currentUser, language } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );
  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const settingsAccessMode = useScreenAccessMode('settings');
  const effectiveViewOnly =
    Boolean(isViewOnly) || isReadOnlyAuditor || settingsAccessMode !== 'full';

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

  const { highlightedId, isExpanded, toggle } = useSettingsExpandGroup({
    defaultExpandedId: 'pwa_push',
    focusSection,
    onClearFocus,
    allowMultiple: true,
  });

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

  const enabledChannelsCount = useMemo(
    () =>
      prefs.reduce(
        (acc, p) =>
          acc +
          (p.inAppEnabled ? 1 : 0) +
          (p.emailEnabled ? 1 : 0) +
          (p.webPushEnabled ? 1 : 0),
        0
      ),
    [prefs]
  );

  const handleApplyPreset = (preset: 'recommended' | 'minimal') => {
    if (effectiveViewOnly) return;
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
    if (effectiveViewOnly) return;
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
    if (effectiveViewOnly) return;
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
    <div
      data-guide-target="settings-notifications"
      className="flex flex-col gap-[var(--card-gap,12px)]"
    >
      {isRegulatedRedaction && (
        <div
          data-sq="card"
          style={{ '--sq-stroke': 'rgba(13,148,136,0.35)' } as React.CSSProperties}
          className="p-[var(--s3,12px)] bg-teal-50/70 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200 t-cap flex items-center gap-[var(--s2,8px)]"
        >
          <ShieldAlert size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          <span>
            {L(
              'Confidentiality Guard: External emails & Web Push payloads are automatically redacted.',
              'Protection confidentialité : le contenu externe (e-mails & push) est automatiquement anonymisé.',
              'حماية السرية: يتم إخفاء التفاصيل الحساسة تلقائياً في الإشعارات الخارجية.'
            )}
          </span>
        </div>
      )}

      {/* Row 1: PWA Install & Web Push Activation */}
      <SettingsAccordionRow
        id="pwa_push"
        icon={<Smartphone size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={L(
          'Mobile App (PWA) & Web Push',
          'Application (PWA) & Push Web',
          'تثبيت التطبيق وإشعارات المتصفح'
        )}
        summary={
          pushStatus === 'subscribed'
            ? L('Push alerts active on this device', 'Alertes Push actives sur cet appareil', 'الإشعارات مفعلة على هذا الجهاز')
            : L('Desktop, Android & iOS home-screen install', 'Installation bureau, Android & iOS', 'تثبيت التطبيق على الحاسوب والهاتف')
        }
        inlineControl={
          <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
            <PWAInstallButton language={language} />
            <AtriumButton
              type="button"
              size="sm"
              disabled={effectiveViewOnly}
              icon={<Bell size={16} strokeWidth={2} aria-hidden="true" />}
              onClick={() => void handleEnableWebPush()}
            >
              {pushStatus === 'subscribed'
                ? L('Push Active', 'Push actif', 'مفعل')
                : L('Enable Web Push', 'Activer Push', 'تفعيل الدفع')}
            </AtriumButton>
          </div>
        }
        isExpanded={isExpanded('pwa_push')}
        onToggle={toggle}
        isHighlighted={highlightedId === 'pwa_push'}
        keepMounted
      >
        <div className="flex flex-col gap-[var(--s3,12px)]">
          <p className="t-small text-[var(--muted)]">
            {L(
              'Install Atrium on desktop or Android/iOS home screen and receive background Web Push alerts.',
              'Installez Atrium sur bureau, Android ou iOS et activez les alertes Push en arrière-plan.',
              'ثبّت Atrium على الهاتف أو الحاسوب واستقبل تنبيهات الدفع الفورية.'
            )}
          </p>
          {pushMessage && (
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-[var(--card)] t-cap text-[var(--muted)] truncate"
            >
              {pushMessage}
            </div>
          )}
        </div>
      </SettingsAccordionRow>

      {/* Row 2: Alert Presets & Channel Matrix */}
      <SettingsAccordionRow
        id="notif_matrix"
        icon={<Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={L(
          'Alert Presets & Channel Matrix',
          'Préréglages & Canaux par événement',
          'تفضيلات وقنوات الإشعارات'
        )}
        summary={`${L('Active profile:', 'Profil actif :', 'الوضع الحالي:')} ${activePreset}`}
        meta={`${enabledChannelsCount} ${L('channels on', 'canaux actifs', 'قنوات مفعلة')}`}
        inlineControl={
          <div className="flex items-center gap-[var(--s2,6px)]">
            <AtriumButton
              type="button"
              size="sm"
              disabled={effectiveViewOnly}
              variant={activePreset === 'recommended' ? 'primary' : 'secondary'}
              onClick={() => handleApplyPreset('recommended')}
            >
              {L('Recommended', 'Recommandé', 'موصى به')}
            </AtriumButton>
            <AtriumButton
              type="button"
              size="sm"
              disabled={effectiveViewOnly}
              variant={activePreset === 'minimal' ? 'primary' : 'secondary'}
              onClick={() => handleApplyPreset('minimal')}
            >
              {L('Minimal', 'Minimal', 'الحد الأدنى')}
            </AtriumButton>
          </div>
        }
        isExpanded={isExpanded('notif_matrix')}
        onToggle={toggle}
        isHighlighted={highlightedId === 'notif_matrix'}
        keepMounted
      >
        <div data-sq="card" className="bg-[var(--card)] overflow-x-auto">
          <table className="w-full text-left rtl:text-right border-collapse">
            <thead>
              <tr className="border-b border-[var(--atr-divider)] t-cap text-[var(--muted)]">
                <th className="py-3 px-4 font-semibold">{L('Notification Type', 'Événement', 'نوع التنبيه')}</th>
                <th className="py-3 px-4 font-semibold text-center">{L('In-App', 'Interne', 'داخل التطبيق')}</th>
                <th className="py-3 px-4 font-semibold text-center">
                  <span className="inline-flex items-center gap-1"><Mail size={20} strokeWidth={1.8} aria-hidden="true" /> Email</span>
                </th>
                <th className="py-3 px-4 font-semibold text-center">
                  <span className="inline-flex items-center gap-1"><Bell size={20} strokeWidth={1.8} aria-hidden="true" /> Web Push</span>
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
                    <td className="py-2.5 px-4 font-medium text-[var(--ink)]">
                      {isAr ? meta.ar : isFr ? meta.fr : meta.en}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <LiveSwitch
                        disabled={effectiveViewOnly}
                        checked={row.inAppEnabled}
                        onCheckedChange={(v) => handleToggleChannel(row.kind, 'in_app', v)}
                        aria-label={`${meta.en} in-app`}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <LiveSwitch
                        disabled={effectiveViewOnly}
                        checked={row.emailEnabled}
                        onCheckedChange={(v) => handleToggleChannel(row.kind, 'email', v)}
                        aria-label={`${meta.en} email`}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <LiveSwitch
                        disabled={effectiveViewOnly}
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
      </SettingsAccordionRow>

      {/* Row 3: Dead-Letter Delivery Failure Queue (collapsible) */}
      {deadLetters.length > 0 && (
        <SettingsAccordionRow
          id="dead_letters"
          tone="danger"
          icon={<AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" />}
          title={L(
            'Failed External Deliveries (Dead Letters)',
            'Échecs de livraison externes',
            'تنبيهات فشل الإرسال'
          )}
          summary={L(
            'External email or Web Push attempts that could not be delivered',
            'Tentatives e-mail ou push en échec',
            'محاولات الإرسال الفاشلة'
          )}
          meta={`${deadLetters.length}`}
          isExpanded={isExpanded('dead_letters')}
          onToggle={toggle}
          isHighlighted={highlightedId === 'dead_letters'}
          keepMounted
        >
          <div data-sq="card" className="bg-[var(--card)] divide-y divide-[var(--atr-divider)]">
            {deadLetters.map((dl) => (
              <div key={dl.id} className="p-3 flex items-center justify-between gap-3 t-cap">
                <div>
                  <span className="font-semibold text-[var(--ink)]">{dl.channel}</span>
                  <span className="mx-1.5 text-[var(--muted)]">·</span>
                  <span className="text-[var(--atr-danger)]">{dl.error}</span>
                </div>
                <time className="text-[var(--muted)] tabular-nums">
                  {new Date(dl.createdAt).toLocaleString()}
                </time>
              </div>
            ))}
          </div>
        </SettingsAccordionRow>
      )}
    </div>
  );
};

