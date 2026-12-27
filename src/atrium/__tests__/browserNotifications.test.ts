import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOCAL_STORAGE_REGISTRY,
  REGISTERED_LOCAL_STORAGE_KEYS,
} from '../../config/localStorageRegistry';
import type { AppNotification } from '../../types/index';
import {
  __resetBrowserNotificationsForTests,
  closeAllDesktopNotifications,
  closeDesktopNotificationById,
  DESKTOP_NOTIF_CLAIMS_KEY,
  DESKTOP_NOTIF_COOLDOWN_MS,
  DESKTOP_NOTIF_PREFS_KEY,
  dispatchBrowserNotification,
  evaluateBrowserNotificationGate,
  isWithinQuietHoursAt,
  readDesktopNotifPref,
  sanitizeNotificationText,
  writeDesktopNotifPref,
} from '../../utils/browserNotifications';

function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: overrides.id ?? 'notif-1',
    businessId: overrides.businessId ?? 'biz-1',
    branchId: overrides.branchId ?? 'br-1',
    title: overrides.title ?? 'New website order',
    message: overrides.message ?? 'Order #482 is ready for review.',
    type: overrides.type ?? 'info',
    category: overrides.category ?? 'activity',
    kind: overrides.kind ?? 'site_new_order',
    groupKey: overrides.groupKey ?? 'grp-order-482',
    read: overrides.read ?? false,
    createdAt: overrides.createdAt ?? 10_000,
    lastOccurredAt: overrides.lastOccurredAt ?? 10_000,
    archivedAt: overrides.archivedAt ?? null,
    ...overrides,
  };
}

class MockNotification {
  static permission: NotificationPermission = 'granted';
  static instances: MockNotification[] = [];
  title: string;
  options: NotificationOptions;
  onclick: ((ev: Event) => unknown) | null = null;
  onclose: ((ev: Event) => unknown) | null = null;
  closed = false;

  constructor(title: string, options?: NotificationOptions) {
    this.title = title;
    this.options = options ?? {};
    MockNotification.instances.push(this);
  }

  close() {
    this.closed = true;
    this.onclose?.(new Event('close'));
  }
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('browserNotifications (Level 1 SaaS gatekeeper)', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = createMemoryStorage();
    (globalThis as { localStorage?: Storage }).localStorage = memoryStorage;
    MockNotification.instances = [];
    MockNotification.permission = 'granted';
    __resetBrowserNotificationsForTests(1_000);
  });

  it('registers its localStorage keys in LOCAL_STORAGE_REGISTRY', () => {
    expect(REGISTERED_LOCAL_STORAGE_KEYS.has(DESKTOP_NOTIF_PREFS_KEY)).toBe(true);
    expect(REGISTERED_LOCAL_STORAGE_KEYS.has(DESKTOP_NOTIF_CLAIMS_KEY)).toBe(true);
    const prefsEntry = LOCAL_STORAGE_REGISTRY.find((e) => e.key === DESKTOP_NOTIF_PREFS_KEY);
    expect(prefsEntry?.preserveOnCacheReset).toBe(true);
  });

  it('persists and reads per-device preference toggle', () => {
    expect(readDesktopNotifPref().enabled).toBe(true);
    writeDesktopNotifPref(false);
    expect(readDesktopNotifPref().enabled).toBe(false);
    writeDesktopNotifPref(true);
    expect(readDesktopNotifPref().enabled).toBe(true);
  });

  it('sanitizes HTML tags and truncates long text safely', () => {
    const clean = sanitizeNotificationText('  <b>Order</b>   ready\nnow  ', 50);
    expect(clean).toBe('Order ready now');
    const truncated = sanitizeNotificationText('a'.repeat(40), 12);
    expect(truncated.length).toBe(12);
    expect(truncated.endsWith('…')).toBe(true);
  });

  it('evaluates overnight and daytime quiet hours accurately', () => {
    const overnight = { enabled: true, startTime: '22:00', endTime: '07:00' };
    const at23 = new Date(2026, 0, 1, 23, 30).getTime();
    const at06 = new Date(2026, 0, 1, 6, 15).getTime();
    const at12 = new Date(2026, 0, 1, 12, 0).getTime();
    expect(isWithinQuietHoursAt(overnight, at23)).toBe(true);
    expect(isWithinQuietHoursAt(overnight, at06)).toBe(true);
    expect(isWithinQuietHoursAt(overnight, at12)).toBe(false);

    const daytime = { enabled: true, startTime: '13:00', endTime: '15:00' };
    expect(isWithinQuietHoursAt(daytime, new Date(2026, 0, 1, 14, 0).getTime())).toBe(true);
    expect(isWithinQuietHoursAt(daytime, new Date(2026, 0, 1, 16, 0).getTime())).toBe(false);
  });

  it('blocks notifications when any production gate fails', () => {
    const baseCtx = {
      permissionOverride: 'granted' as const,
      deviceEnabledOverride: true,
      activeBusinessId: 'biz-1',
      isDocumentHidden: true,
      isDocumentFocused: false,
      nowMs: 10_000,
      sessionWatermarkMsOverride: 5_000,
    };

    expect(
      evaluateBrowserNotificationGate(makeNotification(), {
        ...baseCtx,
        permissionOverride: 'unsupported',
      }).reason
    ).toBe('unsupported');

    expect(
      evaluateBrowserNotificationGate(makeNotification(), {
        ...baseCtx,
        permissionOverride: 'denied',
      }).reason
    ).toBe('permission_not_granted');

    expect(
      evaluateBrowserNotificationGate(makeNotification(), {
        ...baseCtx,
        deviceEnabledOverride: false,
      }).reason
    ).toBe('device_disabled');

    expect(
      evaluateBrowserNotificationGate(makeNotification(), {
        ...baseCtx,
        isBackfill: true,
      }).reason
    ).toBe('backfill');

    expect(
      evaluateBrowserNotificationGate(makeNotification({ read: true }), baseCtx).reason
    ).toBe('already_read');

    expect(
      evaluateBrowserNotificationGate(makeNotification({ archivedAt: 9_000 }), baseCtx).reason
    ).toBe('archived');

    expect(
      evaluateBrowserNotificationGate(makeNotification({ businessId: 'biz-other' }), baseCtx).reason
    ).toBe('wrong_workspace');

    expect(
      evaluateBrowserNotificationGate(makeNotification({ kind: 'task_assigned' }), {
        ...baseCtx,
        kindPrefs: [
          {
            id: 'p1',
            businessId: 'biz-1',
            staffId: 'st-1',
            kind: 'task_assigned',
            inAppEnabled: true,
            emailEnabled: false,
            webPushEnabled: false,
            preset: 'recommended',
          },
        ],
      }).reason
    ).toBe('kind_disabled');

    expect(
      evaluateBrowserNotificationGate(makeNotification({ lastOccurredAt: 2_000 }), baseCtx).reason
    ).toBe('before_watermark');

    expect(
      evaluateBrowserNotificationGate(makeNotification(), {
        ...baseCtx,
        isDocumentHidden: false,
        isDocumentFocused: true,
      }).reason
    ).toBe('tab_visible_and_focused');

    expect(
      evaluateBrowserNotificationGate(makeNotification(), baseCtx)
    ).toEqual({ allow: true, reason: 'allowed' });
  });

  it('dispatches notification, enforces cooldown, deduplicates across tabs, and routes click', () => {
    const onClick = vi.fn();
    const baseCtx = {
      permissionOverride: 'granted' as const,
      deviceEnabledOverride: true,
      activeBusinessId: 'biz-1',
      isDocumentHidden: true,
      isDocumentFocused: false,
      sessionWatermarkMsOverride: 1_000,
      notificationCtorOverride: MockNotification as unknown as typeof Notification,
      onClick,
    };

    const first = dispatchBrowserNotification(
      makeNotification({ id: 'notif-a', groupKey: 'grp-a', lastOccurredAt: 10_000 }),
      { ...baseCtx, nowMs: 10_000 }
    );
    expect(first.shown).toBe(true);
    expect(MockNotification.instances).toHaveLength(1);
    expect(MockNotification.instances[0].options.tag).toBe('grp-a');

    // Routine notification within cooldown is suppressed
    const tooSoon = dispatchBrowserNotification(
      makeNotification({ id: 'notif-b', groupKey: 'grp-b', lastOccurredAt: 10_500 }),
      { ...baseCtx, nowMs: 10_500 }
    );
    expect(tooSoon.shown).toBe(false);
    expect(tooSoon.reason).toBe('cooldown_active');

    // High-severity error bypasses cooldown
    const urgent = dispatchBrowserNotification(
      makeNotification({ id: 'notif-err', type: 'error', groupKey: 'grp-err', lastOccurredAt: 10_500 }),
      { ...baseCtx, nowMs: 10_500 }
    );
    expect(urgent.shown).toBe(true);

    // Clicking closes popup and calls onClick
    MockNotification.instances[0].onclick?.(new Event('click'));
    expect(MockNotification.instances[0].closed).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);

    // Another notification after cooldown works
    const afterCooldown = dispatchBrowserNotification(
      makeNotification({
        id: 'notif-c',
        groupKey: 'grp-c',
        lastOccurredAt: 10_500 + DESKTOP_NOTIF_COOLDOWN_MS + 10,
      }),
      { ...baseCtx, nowMs: 10_500 + DESKTOP_NOTIF_COOLDOWN_MS + 10 }
    );
    expect(afterCooldown.shown).toBe(true);

    // Closing by id & closeAll clear tracked handles cleanly
    closeDesktopNotificationById('notif-err');
    expect(MockNotification.instances[1].closed).toBe(true);
    closeAllDesktopNotifications();
    expect(MockNotification.instances[2].closed).toBe(true);
  });

  it('prevents duplicate display when another tab already claimed the notification', () => {
    const futureExpiry = Date.now() + 30_000;
    memoryStorage.setItem(
      DESKTOP_NOTIF_CLAIMS_KEY,
      JSON.stringify({
        'id:notif-claimed': { tabId: 'tab_other_999', expiresAt: futureExpiry },
      })
    );

    const res = dispatchBrowserNotification(
      makeNotification({ id: 'notif-claimed', lastOccurredAt: 20_000 }),
      {
        permissionOverride: 'granted',
        deviceEnabledOverride: true,
        activeBusinessId: 'biz-1',
        isDocumentHidden: true,
        isDocumentFocused: false,
        sessionWatermarkMsOverride: 1_000,
        nowMs: 20_000,
        notificationCtorOverride: MockNotification as unknown as typeof Notification,
      }
    );

    expect(res.shown).toBe(false);
    expect(res.reason).toBe('claimed_by_other_tab');
    expect(MockNotification.instances).toHaveLength(0);
  });
});
