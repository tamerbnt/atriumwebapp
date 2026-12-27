import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { Button, Toggle } from '@/atrium/core';
import { subscribeTabSyncEvents } from '../../../lib/supabase/tabLeader';
import type { SupportedLanguage } from '../../../types/index';
import {
  getBrowserNotificationPermission,
  readDesktopNotifPref,
  requestBrowserNotificationPermission,
  sendTestBrowserNotification,
  writeDesktopNotifPref,
  type BrowserNotificationPermissionState,
} from '../../../utils/browserNotifications';

interface DesktopNotificationsCardProps {
  language: SupportedLanguage;
}

export const DesktopNotificationsCard: React.FC<DesktopNotificationsCardProps> = ({
  language,
}) => {
  const [permission, setPermission] = useState<BrowserNotificationPermissionState>(() =>
    getBrowserNotificationPermission()
  );
  const [enabled, setEnabled] = useState<boolean>(() => readDesktopNotifPref().enabled);
  const [requesting, setRequesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<'sent' | 'error' | null>(null);

  useEffect(() => {
    const syncState = () => {
      setPermission(getBrowserNotificationPermission());
      setEnabled(readDesktopNotifPref().enabled);
    };
    const unsubscribe = subscribeTabSyncEvents((event) => {
      if (event.topic === 'desktop_notif_updated') {
        syncState();
      }
    });
    const onVisibility = () => {
      if (!document.hidden) {
        setPermission(getBrowserNotificationPermission());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const handleEnableClick = useCallback(async () => {
    setRequesting(true);
    setTestFeedback(null);
    try {
      const nextPerm = await requestBrowserNotificationPermission();
      setPermission(nextPerm);
      if (nextPerm === 'granted') {
        writeDesktopNotifPref(true);
        setEnabled(true);
      }
    } finally {
      setRequesting(false);
    }
  }, []);

  const handleToggleEnabled = useCallback((next: boolean) => {
    setTestFeedback(null);
    writeDesktopNotifPref(next);
    setEnabled(next);
  }, []);

  const handleSendTest = useCallback(() => {
    const res = sendTestBrowserNotification(language);
    setTestFeedback(res.shown ? 'sent' : 'error');
    window.setTimeout(() => setTestFeedback(null), 3000);
  }, [language]);

  const isGranted = permission === 'granted';
  const isActive = isGranted && enabled;

  const statusLabel =
    permission === 'unsupported'
      ? language === 'ar'
        ? 'غير مدعوم'
        : language === 'fr'
        ? 'Non pris en charge'
        : 'Unsupported'
      : permission === 'denied'
      ? language === 'ar'
        ? 'محظور في المتصفح'
        : language === 'fr'
        ? 'Bloqué par le navigateur'
        : 'Blocked in browser'
      : permission === 'default'
      ? language === 'ar'
        ? 'غير مفعّل'
        : language === 'fr'
        ? 'Désactivé'
        : 'Off'
      : enabled
      ? language === 'ar'
        ? 'مفعّل'
        : language === 'fr'
        ? 'Activé'
        : 'Active'
      : language === 'ar'
      ? 'موقوف مؤقتاً'
      : language === 'fr'
      ? 'En pause'
      : 'Paused';

  return (
    <div
      data-sq="card"
      data-testid="settings-desktop-notif-card"
      className="flex flex-col gap-[var(--s3,12px)] p-[var(--s4,16px)] bg-[var(--card)] card-opt"
    >
      <div className="flex items-center justify-between gap-[var(--s3,12px)]">
        <div className="flex items-center gap-[var(--card-head-gap,12px)] min-w-0">
          <div
            data-sq="ctl-sm"
            data-sq-border="none"
            className="w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0"
          >
            {isActive ? (
              <Bell size={20} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <BellOff size={20} strokeWidth={1.8} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="t-card text-[var(--ink)]">
              {language === 'ar'
                ? 'إشعارات سطح المكتب'
                : language === 'fr'
                ? 'Notifications bureau'
                : 'Desktop Notifications'}
            </div>
            <div className="t-cap text-[var(--muted)]">
              {language === 'ar'
                ? 'تنبيهات المتصفح عند وصول أحداث جديدة أثناء وجود Atrium في الخلفية.'
                : language === 'fr'
                ? 'Alertes du navigateur pour les nouveaux événements lorsque Atrium est en arrière-plan.'
                : 'Browser alerts for new events while Atrium is in the background.'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
          <span className="t-small font-medium text-[var(--muted)]">{statusLabel}</span>
          {isGranted && (
            <Toggle
              data-testid="settings-desktop-notif-toggle"
              aria-label={
                language === 'ar'
                  ? 'تفعيل إشعارات سطح المكتب على هذا الجهاز'
                  : language === 'fr'
                  ? 'Activer les notifications bureau sur cet appareil'
                  : 'Enable desktop notifications on this device'
              }
              checked={enabled}
              onCheckedChange={handleToggleEnabled}
            />
          )}
        </div>
      </div>

      {permission === 'default' && (
        <div className="flex flex-wrap items-center justify-between gap-[var(--s2,8px)] pt-[var(--s2,8px)] border-t border-[var(--line)]">
          <span className="t-cap text-[var(--muted)]">
            {language === 'ar'
              ? 'اسمح للمتصفح بإظهار إشعارات عندما يكون هذا التبويب غير نشط.'
              : language === 'fr'
              ? 'Autorisez le navigateur à afficher des alertes lorsque cet onglet est inactif.'
              : 'Allow your browser to show alerts when this tab is unfocused.'}
          </span>
          <Button
            type="button"
            tone="outline"
            size="sm"
            data-testid="settings-desktop-notif-enable-btn"
            disabled={requesting}
            onClick={handleEnableClick}
          >
            {language === 'ar'
              ? 'تفعيل الإشعارات'
              : language === 'fr'
              ? 'Activer'
              : 'Enable notifications'}
          </Button>
        </div>
      )}

      {permission === 'granted' && (
        <div className="flex flex-wrap items-center justify-between gap-[var(--s2,8px)] pt-[var(--s2,8px)] border-t border-[var(--line)]">
          <span className="t-cap text-[var(--muted)]">
            {testFeedback === 'sent'
              ? language === 'ar'
                ? 'تم إرسال إشعار تجريبي.'
                : language === 'fr'
                ? 'Notification de test envoyée.'
                : 'Test notification sent.'
              : testFeedback === 'error'
              ? language === 'ar'
                ? 'تعذّر عرض الإشعار التجريبي.'
                : language === 'fr'
                ? 'Impossible d’afficher la notification de test.'
                : 'Could not display test notification.'
              : language === 'ar'
              ? 'تحقق من وصول التنبيهات على هذا الجهاز (يعتمد على وضع عدم الإزعاج).'
              : language === 'fr'
              ? 'Vérifiez la réception sur cet appareil (selon le mode Ne pas déranger).'
              : 'Verify alerts appear on this device (respects OS Do Not Disturb).'}
          </span>
          <Button
            type="button"
            tone="ghost"
            size="sm"
            data-testid="settings-desktop-notif-test-btn"
            onClick={handleSendTest}
          >
            {language === 'ar'
              ? 'إرسال اختبار'
              : language === 'fr'
              ? 'Envoyer un test'
              : 'Send test'}
          </Button>
        </div>
      )}

      {permission === 'denied' && (
        <div className="pt-[var(--s2,8px)] border-t border-[var(--line)] t-cap text-[var(--muted)]">
          {language === 'ar'
            ? 'تم حظر الإشعارات من إعدادات المتصفح. انقر على أيقونة القفل بجانب شريط العنوان لإعادة تفعيلها.'
            : language === 'fr'
            ? 'Les notifications sont bloquées dans les paramètres du navigateur. Cliquez sur l’icône de verrou dans la barre d’adresse pour les réactiver.'
            : 'Notifications are blocked in your browser settings. Click the lock/settings icon in the address bar to re-enable them.'}
        </div>
      )}
    </div>
  );
};
