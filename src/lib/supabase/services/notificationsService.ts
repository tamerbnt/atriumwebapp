import { getLocalStorageItem, setLocalStorageItem } from '../../../config/localStorageRegistry';
import {
  buildNotificationDefaultsForPreset,
  formatNotificationForExternalChannel,
} from '../../../utils/categoryContextRegistry';
import type {
  BusinessCategory,
  NotificationChannel,
  NotificationKind,
  NotificationPreferenceItem,
  NotificationPreset,
  ReminderQuietHoursConfig,
  SupportedLanguage,
} from '../../../types/index';

export interface DeadLetterAlertView {
  id: string;
  businessId: string;
  notificationId: string;
  channel: string;
  error: string;
  createdAt: string;
}

function readAllPrefs(): NotificationPreferenceItem[] {
  const raw = getLocalStorageItem('atrium_notification_prefs_v1');
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NotificationPreferenceItem[]) : [];
  } catch {
    return [];
  }
}

function writeAllPrefs(items: NotificationPreferenceItem[]): void {
  try {
    setLocalStorageItem('atrium_notification_prefs_v1', JSON.stringify(items));
  } catch {
    // ignore quota error
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const notificationsService = {
  loadPrefsForStaff(
    businessId: string,
    staffId: string,
    defaultPreset: Exclude<NotificationPreset, 'custom'> = 'recommended'
  ): NotificationPreferenceItem[] {
    const all = readAllPrefs();
    const existing = all.filter(
      (p) => p.businessId === businessId && p.staffId === staffId
    );
    if (existing.length > 0) return existing;

    const defaults = buildNotificationDefaultsForPreset(
      businessId,
      staffId,
      defaultPreset
    );
    writeAllPrefs([...all, ...defaults]);
    return defaults;
  },

  applyPreset(
    businessId: string,
    staffId: string,
    preset: Exclude<NotificationPreset, 'custom'>
  ): NotificationPreferenceItem[] {
    const nextForStaff = buildNotificationDefaultsForPreset(
      businessId,
      staffId,
      preset
    );
    const others = readAllPrefs().filter(
      (p) => !(p.businessId === businessId && p.staffId === staffId)
    );
    writeAllPrefs([...others, ...nextForStaff]);
    return nextForStaff;
  },

  updateKindChannelPref(params: {
    businessId: string;
    staffId: string;
    kind: NotificationKind;
    channel: NotificationChannel;
    enabled: boolean;
  }): NotificationPreferenceItem[] {
    const current = notificationsService.loadPrefsForStaff(
      params.businessId,
      params.staffId
    );
    const updated = current.map((item) => {
      if (item.kind !== params.kind) return item;
      return {
        ...item,
        preset: 'custom' as const,
        inAppEnabled:
          params.channel === 'in_app' ? params.enabled : item.inAppEnabled,
        emailEnabled:
          params.channel === 'email' ? params.enabled : item.emailEnabled,
        webPushEnabled:
          params.channel === 'web_push' ? params.enabled : item.webPushEnabled,
      };
    });
    const others = readAllPrefs().filter(
      (p) => !(p.businessId === params.businessId && p.staffId === params.staffId)
    );
    writeAllPrefs([...others, ...updated]);
    return updated;
  },

  async dispatchUnifiedNotification(params: {
    notificationId: string;
    accountId: string;
    businessId: string;
    category: BusinessCategory | string;
    staffId: string;
    kind: NotificationKind;
    title: string;
    body: string;
    recipientEmail?: string;
    language: SupportedLanguage;
    linkUrl?: string;
    quietHours?: Pick<
      ReminderQuietHoursConfig,
      'enabled' | 'startTime' | 'endTime' | 'allowInAppDuringQuiet'
    >;
    emitInApp?: (payload: { title: string; body: string }) => void;
  }): Promise<{ ok: boolean; channelsEnqueued: NotificationChannel[] }> {
    const prefs = notificationsService.loadPrefsForStaff(
      params.businessId,
      params.staffId
    );
    const pref = prefs.find((p) => p.kind === params.kind);
    const channels: NotificationChannel[] = [];
    if (!pref || pref.inAppEnabled) channels.push('in_app');
    if (pref?.emailEnabled && params.recipientEmail) channels.push('email');
    if (pref?.webPushEnabled) channels.push('web_push');

    if (channels.includes('in_app') && params.emitInApp) {
      params.emitInApp({ title: params.title, body: params.body });
    }

    const externalRedacted = formatNotificationForExternalChannel({
      category: params.category,
      kind: params.kind,
      title: params.title,
      body: params.body,
      lang: params.language,
      channel: 'email',
    });

    if (typeof fetch !== 'undefined') {
      try {
        await fetch('/api/notifications/enqueue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            notificationId: params.notificationId,
            accountId: params.accountId,
            businessId: params.businessId,
            category: params.category,
            staffId: params.staffId,
            kind: params.kind,
            title: externalRedacted.title,
            body: externalRedacted.body,
            linkUrl: params.linkUrl,
            recipientEmail: params.recipientEmail,
            language: params.language,
            channels,
            quietHours: params.quietHours,
          }),
        });
      } catch (err) {
        console.warn('[notificationsService] /api/notifications/enqueue failed:', err);
      }
    }

    return { ok: true, channelsEnqueued: channels };
  },

  async subscribeBrowserWebPush(params: {
    staffId: string;
    businessId: string;
  }): Promise<{ ok: boolean; endpoint?: string; error?: string }> {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return {
        ok: false,
        error: 'Web Push notifications are not supported by this browser context.',
      };
    }

    const perm = await window.Notification.requestPermission();
    if (perm !== 'granted') {
      return { ok: false, error: 'Notification permission was denied by user.' };
    }

    try {
      const keyResp = await fetch('/api/notifications/vapid-public-key');
      const keyData = (await keyResp.json()) as { ok?: boolean; publicKey?: string };
      if (!keyData?.publicKey) {
        return { ok: false, error: 'Missing server VAPID public key.' };
      }

      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey) as BufferSource,
      });

      const jsonSub = subscription.toJSON();
      const saveResp = await fetch('/api/notifications/push-subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId: params.staffId,
          businessId: params.businessId,
          subscription: jsonSub,
          platform: navigator.userAgent.includes('Mobile') ? 'mobile_web' : 'desktop_web',
        }),
      });
      const saveData = (await saveResp.json()) as {
        ok?: boolean;
        endpoint?: string;
        error?: string;
      };
      if (!saveResp.ok || !saveData.ok) {
        return { ok: false, error: saveData.error || 'Failed to save push subscription.' };
      }
      return { ok: true, endpoint: saveData.endpoint };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Push subscription failed.',
      };
    }
  },

  async fetchDeadLetterAlerts(businessId: string): Promise<DeadLetterAlertView[]> {
    if (typeof fetch === 'undefined') return [];
    try {
      const resp = await fetch(
        `/api/notifications/dead-letters?businessId=${encodeURIComponent(businessId)}`
      );
      if (!resp.ok) return [];
      const data = (await resp.json()) as { ok?: boolean; alerts?: DeadLetterAlertView[] };
      return Array.isArray(data.alerts) ? data.alerts : [];
    } catch {
      return [];
    }
  },
};
