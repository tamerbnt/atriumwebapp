import { getLocalStorageItem, setLocalStorageItem } from '../../../config/localStorageRegistry';
import {
  buildNotificationDefaultsForPreset,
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
    if (channels.includes('in_app') && params.emitInApp) {
      params.emitInApp({ title: params.title, body: params.body });
    }

    return { ok: true, channelsEnqueued: channels };
  },
};
