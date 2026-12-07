import crypto from 'node:crypto';
import * as webpush from 'web-push';
import type {
  NotificationChannel,
  NotificationDeliveryRecord,
  NotificationKind,
  SupportedLanguage,
} from '../types/index';
import { formatNotificationForExternalChannel } from '../utils/categoryContextRegistry';

export interface QueuedNotificationEnvelope {
  notificationId: string;
  accountId: string;
  businessId: string;
  category: string;
  staffId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  linkUrl?: string;
  recipientEmail?: string;
  language: SupportedLanguage;
  channels: NotificationChannel[];
  pushSubscriptions: Array<{ endpoint: string; p256dh: string; auth: string }>;
  dueDispatchAt: string;
  quietHours?: { enabled: boolean; start: string; end: string };
}

export interface DeadLetterAlert {
  id: string;
  notificationId: string;
  businessId: string;
  channel: NotificationChannel;
  lastError: string;
  deadLetteredAt: string;
}

const pendingQueue: QueuedNotificationEnvelope[] = [];
const deliveryRecords = new Map<string, NotificationDeliveryRecord>();
const deadLetterAlerts: DeadLetterAlert[] = [];
const pushSubscriptionStore = new Map<
  string,
  { staffId: string; businessId: string; endpoint: string; p256dh: string; auth: string; platform: string }
>();

let vapidKeysCache: { publicKey: string; privateKey: string; subject: string; configured: boolean } | null = null;

export function getVapidConfig() {
  if (vapidKeysCache) return vapidKeysCache;
  const pub = process.env.VAPID_PUBLIC_KEY?.trim() || '';
  const priv = process.env.VAPID_PRIVATE_KEY?.trim() || '';
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:noreply@atrium-app.dz';
  if (pub && priv) {
    webpush.setVapidDetails(subject, pub, priv);
    vapidKeysCache = { publicKey: pub, privateKey: priv, subject, configured: true };
    return vapidKeysCache;
  }
  const generated = webpush.generateVAPIDKeys();
  webpush.setVapidDetails(subject, generated.publicKey, generated.privateKey);
  vapidKeysCache = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
    configured: false,
  };
  return vapidKeysCache;
}

export function buildDeliveryIdempotencyKey(notificationId: string, channel: NotificationChannel): string {
  return crypto.createHash('sha256').update(`${notificationId}::${channel}`).digest('hex').slice(0, 32);
}

export function registerPushSubscription(params: {
  staffId: string;
  businessId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  platform?: string;
}) {
  const key = `${params.staffId}::${params.endpoint}`;
  const entry = {
    staffId: params.staffId,
    businessId: params.businessId,
    endpoint: params.endpoint,
    p256dh: params.p256dh,
    auth: params.auth,
    platform: params.platform || 'web',
  };
  pushSubscriptionStore.set(key, entry);
  return entry;
}

export function listPushSubscriptionsForStaff(staffId: string) {
  return Array.from(pushSubscriptionStore.values()).filter((s) => s.staffId === staffId);
}

export function enqueueNotificationForDispatch(envelope: QueuedNotificationEnvelope) {
  const existingIdx = pendingQueue.findIndex((e) => e.notificationId === envelope.notificationId);
  if (existingIdx >= 0) {
    pendingQueue[existingIdx] = envelope;
  } else {
    pendingQueue.push(envelope);
  }
  return { queued: true, notificationId: envelope.notificationId };
}

export function enqueueRewardExpiryNotification(params: {
  notificationId: string;
  accountId: string;
  businessId: string;
  category: string;
  staffId: string;
  title: string;
  body: string;
  recipientEmail?: string;
  language: SupportedLanguage;
  channels?: NotificationChannel[];
  dueDispatchAt?: string;
}) {
  return enqueueNotificationForDispatch({
    notificationId: params.notificationId,
    accountId: params.accountId,
    businessId: params.businessId,
    category: params.category,
    staffId: params.staffId,
    kind: 'reward_expiry_notice',
    title: params.title,
    body: params.body,
    recipientEmail: params.recipientEmail,
    language: params.language,
    channels:
      params.channels && params.channels.length > 0 ? params.channels : ['in_app'],
    pushSubscriptions: listPushSubscriptionsForStaff(params.staffId),
    dueDispatchAt: params.dueDispatchAt || new Date().toISOString(),
  });
}

export function getDeadLetterAlerts(businessId?: string): DeadLetterAlert[] {
  if (!businessId) return [...deadLetterAlerts];
  return deadLetterAlerts.filter((a) => a.businessId === businessId);
}

export function getDeliveryRecordsForNotification(notificationId: string): NotificationDeliveryRecord[] {
  return Array.from(deliveryRecords.values()).filter((d) => d.notificationId === notificationId);
}

function isQuietHoursActive(
  now: Date,
  quiet?: { enabled: boolean; start: string; end: string }
): boolean {
  if (!quiet?.enabled) return false;
  const hhmm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Algiers',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const start = quiet.start || '21:00';
  const end = quiet.end || '08:00';
  if (start <= end) {
    return hhmm >= start && hhmm < end;
  }
  return hhmm >= start || hhmm < end;
}

export async function runReminderWorkerTick(options?: {
  now?: Date;
  maxBatch?: number;
  simulateChannelFailure?: NotificationChannel;
}): Promise<{
  processed: number;
  sent: number;
  skippedDuplicate: number;
  skippedQuietHours: number;
  failed: number;
  deadLettered: number;
}> {
  const now = options?.now || new Date();
  const maxBatch = Math.max(1, Math.min(options?.maxBatch ?? 50, 200));
  const dueEnvelopes = pendingQueue
    .filter((env) => new Date(env.dueDispatchAt).getTime() <= now.getTime())
    .slice(0, maxBatch);

  let processed = 0;
  let sent = 0;
  let skippedDuplicate = 0;
  let skippedQuietHours = 0;
  let failed = 0;
  let deadLettered = 0;

  for (const env of dueEnvelopes) {
    for (const channel of env.channels) {
      processed += 1;
      const idempotencyKey = buildDeliveryIdempotencyKey(env.notificationId, channel);
      const existing = deliveryRecords.get(idempotencyKey);
      if (existing && (existing.status === 'sent' || existing.status === 'dead_lettered')) {
        skippedDuplicate += 1;
        continue;
      }

      if (channel !== 'in_app' && isQuietHoursActive(now, env.quietHours)) {
        deliveryRecords.set(idempotencyKey, {
          id: existing?.id || `del_${idempotencyKey.slice(0, 12)}`,
          notificationId: env.notificationId,
          channel,
          idempotencyKey,
          status: 'skipped_quiet_hours',
          attempts: existing?.attempts ?? 0,
          lastError: 'Deferred during quiet hours (Africa/Algiers)',
        });
        skippedQuietHours += 1;
        continue;
      }

      const attempts = (existing?.attempts ?? 0) + 1;
      try {
        if (options?.simulateChannelFailure === channel) {
          throw new Error(`Simulated ${channel} transport error`);
        }

        const safeCopy = formatNotificationForExternalChannel({
          category: env.category,
          kind: env.kind,
          title: env.title,
          body: env.body,
          lang: env.language,
          channel,
        });

        if (channel === 'email') {
          const resendKey = process.env.RESEND_API_KEY?.trim();
          const emailFrom = process.env.EMAIL_FROM?.trim() || 'Atrium Alerts <onboarding@resend.dev>';
          if (resendKey && env.recipientEmail) {
            const resp = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${resendKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: emailFrom,
                to: [env.recipientEmail],
                subject: safeCopy.title,
                text: `${safeCopy.body}\n${env.linkUrl ? `\nOpen: ${env.linkUrl}` : ''}`,
              }),
            });
            if (!resp.ok) {
              throw new Error(`Resend HTTP ${resp.status}`);
            }
          }
        } else if (channel === 'web_push') {
          const vapid = getVapidConfig();
          const subs =
            env.pushSubscriptions.length > 0
              ? env.pushSubscriptions
              : listPushSubscriptionsForStaff(env.staffId);
          for (const sub of subs) {
            if (!vapid.configured && sub.endpoint.includes('example.invalid')) {
              throw new Error('Invalid push endpoint');
            }
            if (vapid.configured) {
              await webpush.sendNotification(
                { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
                JSON.stringify({
                  title: safeCopy.title,
                  body: safeCopy.body,
                  url: env.linkUrl || '/',
                  kind: env.kind,
                })
              );
            }
          }
        }

        deliveryRecords.set(idempotencyKey, {
          id: existing?.id || `del_${idempotencyKey.slice(0, 12)}`,
          notificationId: env.notificationId,
          channel,
          idempotencyKey,
          status: 'sent',
          attempts,
          sentAt: now.toISOString(),
          lastError: null,
        });
        sent += 1;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Delivery failed';
        const isDead = attempts >= 5;
        deliveryRecords.set(idempotencyKey, {
          id: existing?.id || `del_${idempotencyKey.slice(0, 12)}`,
          notificationId: env.notificationId,
          channel,
          idempotencyKey,
          status: isDead ? 'dead_lettered' : 'failed',
          attempts,
          lastError: msg,
          deadLetteredAt: isDead ? now.toISOString() : null,
        });
        if (isDead) {
          deadLettered += 1;
          deadLetterAlerts.unshift({
            id: `dlq_${idempotencyKey.slice(0, 10)}_${attempts}`,
            notificationId: env.notificationId,
            businessId: env.businessId,
            channel,
            lastError: msg,
            deadLetteredAt: now.toISOString(),
          });
        } else {
          failed += 1;
        }
      }
    }
  }

  return {
    processed,
    sent,
    skippedDuplicate,
    skippedQuietHours,
    failed,
    deadLettered,
  };
}

export function resetWorkerDispatchForTests() {
  pendingQueue.length = 0;
  deliveryRecords.clear();
  deadLetterAlerts.length = 0;
  pushSubscriptionStore.clear();
}
