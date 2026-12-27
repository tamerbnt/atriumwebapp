import {
  getLocalStorageItem,
  setLocalStorageItem,
} from '../config/localStorageRegistry';
import {
  getCurrentTabId,
  publishTabSyncEvent,
  subscribeTabSyncEvents,
} from '../lib/supabase/tabLeader';
import type {
  AppNotification,
  NotificationPreferenceItem,
  ReminderQuietHoursConfig,
  SupportedLanguage,
} from '../types/index';
import {
  NOTIFICATION_SOUND_COOLDOWN_MS,
  resolveServerNotificationId,
} from './notificationCenter';

export const DESKTOP_NOTIF_PREFS_KEY = 'atrium_desktop_notif_prefs_v1';
export const DESKTOP_NOTIF_CLAIMS_KEY = 'atrium_desktop_notif_claims_v1';
export const DESKTOP_NOTIF_ICON_PATH = '/icons/icon-192.png';
export const DESKTOP_NOTIF_COOLDOWN_MS = NOTIFICATION_SOUND_COOLDOWN_MS;
export const DESKTOP_NOTIF_CLAIM_TTL_MS = 30_000;
export const DESKTOP_NOTIF_MAX_TITLE_LEN = 120;
export const DESKTOP_NOTIF_MAX_BODY_LEN = 220;

export type BrowserNotificationPermissionState = NotificationPermission | 'unsupported';

export interface DesktopNotifPrefState {
  /** Per-device master switch controlled by the user in Settings. */
  enabled: boolean;
  /** Timestamp of the latest preference update. */
  updatedAt: number;
}

export interface BrowserNotificationGateContext {
  /** Current workspace business ID; notifications from other workspaces are ignored. */
  activeBusinessId?: string;
  /** Optional per-kind preferences for the active staff member. */
  kindPrefs?: NotificationPreferenceItem[];
  /** Optional workspace quiet-hours configuration. */
  quietHours?: Pick<ReminderQuietHoursConfig, 'enabled' | 'startTime' | 'endTime'> & {
    allowInAppDuringQuiet?: boolean;
  };
  /** True when the notification comes from initial load or history backfill. */
  isBackfill?: boolean;
  /** True when Atrium already plays an audio chime for this event (avoids double sound). */
  silent?: boolean;
  /** Current wall-clock time in ms (injectable for tests). */
  nowMs?: number;
  /** Override visibility check (injectable for tests). */
  isDocumentHidden?: boolean;
  /** Override focus check (injectable for tests). */
  isDocumentFocused?: boolean;
  /** Override permission lookup (injectable for tests). */
  permissionOverride?: BrowserNotificationPermissionState;
  /** Override per-device master toggle (injectable for tests). */
  deviceEnabledOverride?: boolean;
  /** Override session watermark (injectable for tests). */
  sessionWatermarkMsOverride?: number;
  /** Optional callback triggered when the user clicks the OS notification. */
  onClick?: (notif: AppNotification) => void;
  /** Optional custom Notification constructor (injectable for tests). */
  notificationCtorOverride?: typeof Notification;
}

export type BrowserNotificationGateReason =
  | 'allowed'
  | 'unsupported'
  | 'permission_not_granted'
  | 'device_disabled'
  | 'kind_disabled'
  | 'quiet_hours'
  | 'already_read'
  | 'archived'
  | 'backfill'
  | 'before_watermark'
  | 'wrong_workspace'
  | 'tab_visible_and_focused'
  | 'cooldown_active'
  | 'claimed_by_other_tab';

export interface BrowserNotificationGateResult {
  allow: boolean;
  reason: BrowserNotificationGateReason;
}

export interface DispatchBrowserNotificationResult {
  shown: boolean;
  reason: BrowserNotificationGateReason | 'constructor_error';
  notification?: Notification;
}

interface ClaimRecord {
  tabId: string;
  expiresAt: number;
}

type ClaimMap = Record<string, ClaimRecord>;

let sessionWatermarkMs = Date.now();
let lastShownAtMs = 0;
let lastShownByGroup = new Map<string, number>();
let tabSyncUnsubscribe: (() => void) | null = null;
const activeHandles = new Map<string, Notification>();
const localClaims = new Map<string, ClaimRecord>();

/**
 * Strips simple markup, collapses whitespace, and caps length for OS notification banners.
 */
export function sanitizeNotificationText(raw: string | undefined | null, maxLen: number): string {
  if (!raw) return '';
  const stripped = String(raw)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length <= maxLen) return stripped;
  return `${stripped.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function isBrowserNotificationSupported(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.Notification === 'function';
  } catch {
    return false;
  }
}

export function getBrowserNotificationPermission(): BrowserNotificationPermissionState {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return window.Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermissionState> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return getBrowserNotificationPermission();
  }
}

export function readDesktopNotifPref(): DesktopNotifPrefState {
  const raw = getLocalStorageItem(DESKTOP_NOTIF_PREFS_KEY);
  if (!raw) {
    return { enabled: true, updatedAt: 0 };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<DesktopNotifPrefState>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return { enabled: true, updatedAt: 0 };
  }
}

export function writeDesktopNotifPref(enabled: boolean): DesktopNotifPrefState {
  const next: DesktopNotifPrefState = {
    enabled: Boolean(enabled),
    updatedAt: Date.now(),
  };
  setLocalStorageItem(DESKTOP_NOTIF_PREFS_KEY, JSON.stringify(next));
  try {
    publishTabSyncEvent('desktop_notif_updated', DESKTOP_NOTIF_PREFS_KEY, {
      enabled: next.enabled,
      updatedAt: next.updatedAt,
    });
  } catch {
    // ignore broadcast error in non-browser contexts
  }
  return next;
}

export function isWithinQuietHoursAt(
  quietHours:
    | (Pick<ReminderQuietHoursConfig, 'enabled' | 'startTime' | 'endTime'> & {
        allowInAppDuringQuiet?: boolean;
      })
    | undefined,
  nowMs: number
): boolean {
  if (!quietHours?.enabled) return false;
  const now = new Date(nowMs);
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const start = quietHours.startTime || '21:00';
  const end = quietHours.endTime || '08:00';
  if (start <= end) {
    return hhmm >= start && hhmm < end;
  }
  return hhmm >= start || hhmm < end;
}

export function getDesktopNotifWatermarkMs(): number {
  return sessionWatermarkMs;
}

export function advanceDesktopNotifWatermark(timestampMs = Date.now()): void {
  if (Number.isFinite(timestampMs) && timestampMs > sessionWatermarkMs) {
    sessionWatermarkMs = timestampMs;
  }
}

function readClaimsFromStorage(nowMs: number): ClaimMap {
  const raw = getLocalStorageItem(DESKTOP_NOTIF_CLAIMS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as ClaimMap;
    if (!parsed || typeof parsed !== 'object') return {};
    const pruned: ClaimMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.tabId === 'string' && typeof v.expiresAt === 'number' && v.expiresAt > nowMs) {
        pruned[k] = v;
      }
    }
    return pruned;
  } catch {
    return {};
  }
}

function writeClaimsToStorage(claims: ClaimMap): void {
  setLocalStorageItem(DESKTOP_NOTIF_CLAIMS_KEY, JSON.stringify(claims));
}

function ensureTabSyncListener(): void {
  if (tabSyncUnsubscribe) return;
  try {
    tabSyncUnsubscribe = subscribeTabSyncEvents((event) => {
      if (event.topic !== 'desktop_notif_claimed') return;
      const claimKey = typeof event.detail?.claimKey === 'string' ? event.detail.claimKey : '';
      const expiresAt = typeof event.detail?.expiresAt === 'number' ? event.detail.expiresAt : 0;
      if (!claimKey || !expiresAt) return;
      localClaims.set(claimKey, { tabId: event.senderTabId, expiresAt });
    });
  } catch {
    // ignore outside browser
  }
}

function buildDedupeKey(notif: AppNotification): string {
  const serverId = resolveServerNotificationId(notif);
  if (serverId) return `srv:${serverId}`;
  if (notif.id) return `id:${notif.id}`;
  return `grp:${notif.groupKey || notif.title}`;
}

/**
 * Attempts to claim a notification for display in the current tab so multiple
 * open Atrium tabs do not fire duplicate OS popups for the same event.
 */
export function claimDesktopNotificationForTab(
  claimKey: string,
  nowMs = Date.now(),
  ttlMs = DESKTOP_NOTIF_CLAIM_TTL_MS
): boolean {
  ensureTabSyncListener();
  const currentTabId = getCurrentTabId();

  // Check in-memory peer claims received via BroadcastChannel first
  const memExisting = localClaims.get(claimKey);
  if (memExisting && memExisting.expiresAt > nowMs && memExisting.tabId !== currentTabId) {
    return false;
  }

  // Check localStorage claim map for cross-tab durability
  const stored = readClaimsFromStorage(nowMs);
  const storedExisting = stored[claimKey];
  if (storedExisting && storedExisting.tabId !== currentTabId) {
    localClaims.set(claimKey, storedExisting);
    return false;
  }

  const record: ClaimRecord = {
    tabId: currentTabId,
    expiresAt: nowMs + ttlMs,
  };
  localClaims.set(claimKey, record);
  stored[claimKey] = record;

  // Keep claim map compact
  const keys = Object.keys(stored);
  if (keys.length > 60) {
    keys
      .sort((a, b) => (stored[a]?.expiresAt || 0) - (stored[b]?.expiresAt || 0))
      .slice(0, keys.length - 60)
      .forEach((k) => delete stored[k]);
  }
  writeClaimsToStorage(stored);

  try {
    publishTabSyncEvent('desktop_notif_claimed', DESKTOP_NOTIF_CLAIMS_KEY, {
      claimKey,
      expiresAt: record.expiresAt,
    });
  } catch {
    // ignore broadcast errors
  }
  return true;
}

function resolveDocumentHidden(): boolean {
  try {
    return typeof document !== 'undefined' ? Boolean(document.hidden) : false;
  } catch {
    return false;
  }
}

function resolveDocumentFocused(): boolean {
  try {
    return typeof document !== 'undefined' && typeof document.hasFocus === 'function'
      ? document.hasFocus()
      : true;
  } catch {
    return true;
  }
}

/**
 * Pure gatekeeper evaluating every Level-1 SaaS rule before popping an OS notification.
 */
export function evaluateBrowserNotificationGate(
  notif: AppNotification,
  ctx: BrowserNotificationGateContext = {}
): BrowserNotificationGateResult {
  const permission = ctx.permissionOverride ?? getBrowserNotificationPermission();
  if (permission === 'unsupported') {
    return { allow: false, reason: 'unsupported' };
  }
  if (permission !== 'granted') {
    return { allow: false, reason: 'permission_not_granted' };
  }

  const deviceEnabled = ctx.deviceEnabledOverride ?? readDesktopNotifPref().enabled;
  if (!deviceEnabled) {
    return { allow: false, reason: 'device_disabled' };
  }

  if (ctx.isBackfill) {
    return { allow: false, reason: 'backfill' };
  }

  if (notif.read) {
    return { allow: false, reason: 'already_read' };
  }

  if (notif.archivedAt) {
    return { allow: false, reason: 'archived' };
  }

  if (ctx.activeBusinessId && notif.businessId && notif.businessId !== ctx.activeBusinessId) {
    return { allow: false, reason: 'wrong_workspace' };
  }

  if (ctx.kindPrefs && notif.kind) {
    const pref = ctx.kindPrefs.find((p) => p.kind === notif.kind);
    if (pref && pref.webPushEnabled === false) {
      return { allow: false, reason: 'kind_disabled' };
    }
  }

  const nowMs = ctx.nowMs ?? Date.now();
  if (isWithinQuietHoursAt(ctx.quietHours, nowMs)) {
    return { allow: false, reason: 'quiet_hours' };
  }

  const watermark = ctx.sessionWatermarkMsOverride ?? sessionWatermarkMs;
  const eventTs = notif.lastOccurredAt ?? notif.createdAt ?? nowMs;
  if (eventTs < watermark) {
    return { allow: false, reason: 'before_watermark' };
  }

  const isHidden = ctx.isDocumentHidden ?? resolveDocumentHidden();
  const isFocused = ctx.isDocumentFocused ?? resolveDocumentFocused();
  if (!isHidden && isFocused) {
    return { allow: false, reason: 'tab_visible_and_focused' };
  }

  const isHighSeverity = notif.type === 'error' || notif.type === 'warning';
  if (!isHighSeverity && lastShownAtMs > 0 && nowMs - lastShownAtMs < DESKTOP_NOTIF_COOLDOWN_MS) {
    return { allow: false, reason: 'cooldown_active' };
  }

  const groupTag = notif.groupKey || notif.id;
  if (groupTag) {
    const prevGroupMs = lastShownByGroup.get(groupTag) ?? 0;
    if (!isHighSeverity && prevGroupMs > 0 && nowMs - prevGroupMs < DESKTOP_NOTIF_COOLDOWN_MS) {
      return { allow: false, reason: 'cooldown_active' };
    }
  }

  return { allow: true, reason: 'allowed' };
}

/**
 * Evaluates all production gates, claims multi-tab ownership, and shows a native
 * browser Notification with safe click-to-focus routing.
 */
export function dispatchBrowserNotification(
  notif: AppNotification,
  ctx: BrowserNotificationGateContext = {}
): DispatchBrowserNotificationResult {
  const gate = evaluateBrowserNotificationGate(notif, ctx);
  if (!gate.allow) {
    return { shown: false, reason: gate.reason };
  }

  const nowMs = ctx.nowMs ?? Date.now();
  const claimKey = buildDedupeKey(notif);
  if (!claimDesktopNotificationForTab(claimKey, nowMs)) {
    return { shown: false, reason: 'claimed_by_other_tab' };
  }

  const NotifCtor =
    ctx.notificationCtorOverride ??
    (isBrowserNotificationSupported() ? window.Notification : undefined);
  if (!NotifCtor) {
    return { shown: false, reason: 'unsupported' };
  }

  const title = sanitizeNotificationText(notif.title, DESKTOP_NOTIF_MAX_TITLE_LEN) || 'Atrium';
  const body = sanitizeNotificationText(notif.message, DESKTOP_NOTIF_MAX_BODY_LEN);
  const tag = notif.groupKey || notif.id || claimKey;
  const isHighSeverity = notif.type === 'error' || notif.type === 'warning' || notif.category === 'alert';

  const options: NotificationOptions & { renotify?: boolean } = {
    body: body || undefined,
    icon: DESKTOP_NOTIF_ICON_PATH,
    badge: DESKTOP_NOTIF_ICON_PATH,
    tag,
    silent: ctx.silent ?? true,
    requireInteraction: false,
    renotify: isHighSeverity,
    data: {
      notificationId: notif.id,
      businessId: notif.businessId,
      targetScreen: notif.targetScreen || notif.navTarget?.targetScreen,
    },
  };

  try {
    const instance = new NotifCtor(title, options);
    lastShownAtMs = nowMs;
    if (tag) {
      lastShownByGroup.set(tag, nowMs);
      if (lastShownByGroup.size > 100) {
        const firstKey = lastShownByGroup.keys().next().value;
        if (firstKey) lastShownByGroup.delete(firstKey);
      }
    }

    activeHandles.set(notif.id, instance);

    instance.onclick = () => {
      try {
        instance.close();
      } catch {
        // ignore close errors
      }
      activeHandles.delete(notif.id);
      try {
        if (typeof window !== 'undefined' && typeof window.focus === 'function') {
          window.focus();
        }
      } catch {
        // ignore focus errors
      }
      try {
        ctx.onClick?.(notif);
      } catch (err) {
        console.warn('[browserNotifications] onclick handler failed:', err);
      }
    };

    instance.onclose = () => {
      activeHandles.delete(notif.id);
    };

    return { shown: true, reason: 'allowed', notification: instance };
  } catch (err) {
    console.warn('[browserNotifications] failed to create Notification:', err);
    return { shown: false, reason: 'constructor_error' };
  }
}

/**
 * Triggers an immediate test notification from Settings, bypassing only
 * visibility/watermark/cooldown gates so users can verify OS Do Not Disturb.
 */
export function sendTestBrowserNotification(
  language: SupportedLanguage
): DispatchBrowserNotificationResult {
  const permission = getBrowserNotificationPermission();
  if (permission === 'unsupported') {
    return { shown: false, reason: 'unsupported' };
  }
  if (permission !== 'granted') {
    return { shown: false, reason: 'permission_not_granted' };
  }

  const title =
    language === 'ar'
      ? 'إشعارات سطح المكتب مفعّلة'
      : language === 'fr'
      ? 'Notifications bureau activées'
      : 'Desktop notifications are active';
  const body =
    language === 'ar'
      ? 'ستظهر التنبيهات المهمة هنا عندما تكون Atrium في الخلفية.'
      : language === 'fr'
      ? 'Les alertes importantes s’afficheront ici lorsque Atrium est en arrière-plan.'
      : 'Important alerts will appear here when Atrium is in the background.';

  try {
    const instance = new window.Notification(title, {
      body,
      icon: DESKTOP_NOTIF_ICON_PATH,
      badge: DESKTOP_NOTIF_ICON_PATH,
      tag: 'atrium-desktop-notif-test',
      silent: false,
    });
    instance.onclick = () => {
      try {
        instance.close();
        window.focus();
      } catch {
        // ignore
      }
    };
    return { shown: true, reason: 'allowed', notification: instance };
  } catch {
    return { shown: false, reason: 'constructor_error' };
  }
}

export function closeDesktopNotificationById(id: string): void {
  const handle = activeHandles.get(id);
  if (!handle) return;
  try {
    handle.close();
  } catch {
    // ignore
  }
  activeHandles.delete(id);
}

export function closeAllDesktopNotifications(): void {
  activeHandles.forEach((handle) => {
    try {
      handle.close();
    } catch {
      // ignore
    }
  });
  activeHandles.clear();
}

export function __resetBrowserNotificationsForTests(watermarkMs = 0): void {
  sessionWatermarkMs = watermarkMs;
  lastShownAtMs = 0;
  lastShownByGroup.clear();
  activeHandles.clear();
  localClaims.clear();
  if (tabSyncUnsubscribe) {
    tabSyncUnsubscribe();
    tabSyncUnsubscribe = null;
  }
}
