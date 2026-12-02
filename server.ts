import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral fallback avoids committing or leaking any static signing secret.
const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32).toString('hex');
function getSigningKey(): string {
  const configured = process.env.AUTOID_SIGNING_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SIGNING_KEY;
}

function getSupabaseAuthVerifier() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !key || !url.startsWith('http')) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getProviderConfiguration() {
  const whatsappToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const whatsappPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const smsUrl = process.env.SMS_GATEWAY_URL?.trim();
  const smsKey = process.env.SMS_GATEWAY_API_KEY?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();

  const whatsappConfigured = Boolean(whatsappToken && whatsappPhoneId);
  const smsConfigured = Boolean(smsUrl && smsKey && isSafeHttpsUrl(smsUrl));
  const emailConfigured = Boolean(resendKey);

  return {
    whatsappConfigured,
    smsConfigured,
    emailConfigured,
    anyConfigured: whatsappConfigured || smsConfigured || emailConfigured,
    channels: {
      whatsapp: {
        configured: whatsappConfigured,
        provider: whatsappConfigured ? 'meta_whatsapp_cloud' : 'wa_me_handoff',
      },
      sms: {
        configured: smsConfigured,
        provider: smsConfigured ? 'http_sms_gateway' : 'sms_uri_handoff',
      },
      email: {
        configured: emailConfigured,
        provider: emailConfigured ? 'resend_api' : 'mailto_handoff',
      },
    },
  };
}

async function requireValidUserIfConfigured(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const verifier = getSupabaseAuthVerifier();
  if (!verifier) {
    next();
    return;
  }
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    // Allow unauthenticated requests only if explicitly running local non-production demo mode without session
    if (!IS_PROD && process.env.VITE_ATRIUM_DEMO_MODE === 'true') {
      next();
      return;
    }
    res.status(401).json({ ok: false, error: 'Authentication required' });
    return;
  }
  try {
    const { data, error } = await verifier.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401).json({ ok: false, error: 'Invalid or expired session token' });
      return;
    }
    (req as Request & { authUserId?: string }).authUserId = data.user.id;
    next();
  } catch {
    res.status(401).json({ ok: false, error: 'Failed to validate session token' });
  }
}

export interface AutoIdPayload {
  v: 1;
  t: 'client' | 'product' | 'lot' | 'parcel' | 'rx' | 'cert' | 'inv' | 'asset' | 'staff';
  b: string;
  e: string;
  s?: string;
  n?: string;
  iat: number;
  exp?: number;
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const normalized = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  return Buffer.from(normalized, 'base64').toString('utf8');
}

function signAutoIdToken(payload: AutoIdPayload): { token: string; signature: string } {
  const body = encodeBase64Url(JSON.stringify(payload));
  const hmac = crypto.createHmac('sha256', getSigningKey()).update(body).digest('base64url');
  const signature = hmac.slice(0, 16);
  return {
    token: `ATR:V1:${body}:${signature}`,
    signature,
  };
}

function unwrapAutoIdToken(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/?') || trimmed.startsWith('?')) {
    try {
      const parsedUrl = new URL(trimmed, 'https://atrium.local');
      const qp = parsedUrl.searchParams.get('verify');
      if (qp && qp.trim()) return qp.trim();
    } catch {
      // fall back to trimmed raw string
    }
  }
  return trimmed;
}

function verifyAutoIdToken(token: string): {
  valid: boolean;
  expired: boolean;
  payload: AutoIdPayload | null;
  reason?: string;
  persistentKeyConfigured?: boolean;
} {
  const cleanToken = unwrapAutoIdToken(token);
  if (!cleanToken) {
    return { valid: false, expired: false, payload: null, reason: 'EMPTY_TOKEN' };
  }
  const parts = cleanToken.split(':');
  if (parts.length !== 4 || parts[0] !== 'ATR' || parts[1] !== 'V1') {
    return { valid: false, expired: false, payload: null, reason: 'MALFORMED_PREFIX' };
  }
  const [, , body, sig] = parts;
  if (!body || !sig || sig.length < 8) {
    return { valid: false, expired: false, payload: null, reason: 'MALFORMED_SIGNATURE' };
  }

  const expectedFull = crypto
    .createHmac('sha256', getSigningKey())
    .update(body)
    .digest('base64url');
  const expectedSig = expectedFull.slice(0, 16);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, expired: false, payload: null, reason: 'SIGNATURE_MISMATCH' };
  }

  try {
    const parsed = JSON.parse(decodeBase64Url(body)) as AutoIdPayload;
    if (!parsed || parsed.v !== 1 || !parsed.b || !parsed.e || !parsed.t) {
      return { valid: false, expired: false, payload: null, reason: 'INVALID_PAYLOAD' };
    }
    const nowEpoch = Math.floor(Date.now() / 1000);
    if (parsed.exp && parsed.exp < nowEpoch) {
      return { valid: false, expired: true, payload: parsed, reason: 'TOKEN_EXPIRED' };
    }
    return { valid: true, expired: false, payload: parsed };
  } catch {
    return { valid: false, expired: false, payload: null, reason: 'DECODE_ERROR' };
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/crm/providers/status', (_req, res) => {
    const status = getProviderConfiguration();
    res.json({ ok: true, ...status });
  });

  app.post('/api/crm/dispatch', requireValidUserIfConfigured, async (req, res) => {
    const {
      businessId,
      partyId,
      channel,
      recipientAddress,
      subject,
      body,
      language,
    } = (req.body || {}) as Record<string, unknown>;

    if (
      typeof businessId !== 'string' ||
      !businessId.trim() ||
      typeof partyId !== 'string' ||
      !partyId.trim() ||
      typeof recipientAddress !== 'string' ||
      !recipientAddress.trim() ||
      typeof body !== 'string' ||
      !body.trim()
    ) {
      res.status(400).json({ ok: false, error: 'Missing required dispatch parameters' });
      return;
    }

    if (channel !== 'whatsapp' && channel !== 'sms' && channel !== 'email') {
      res.status(400).json({ ok: false, error: 'Unsupported dispatch channel' });
      return;
    }

    const cleanRecipient = recipientAddress.trim();
    const cleanBody = body.trim().slice(0, 4000);
    const cleanSubject = typeof subject === 'string' ? subject.trim().slice(0, 240) : '';
    const cleanLang = language === 'ar' || language === 'en' ? language : 'fr';

    try {
      if (channel === 'whatsapp') {
        const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
        const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
        if (!token || !phoneId) {
          res.json({
            ok: false,
            configured: false,
            status: 'handoff_required',
            providerName: 'wa_me_handoff',
            errorCode: 'PROVIDER_NOT_CONFIGURED',
            errorMessage: 'WhatsApp Cloud gateway not configured on server',
          });
          return;
        }
        const waPhone = cleanRecipient.replace(/[^\d]/g, '');
        if (!waPhone || waPhone.length < 8) {
          res.status(400).json({ ok: false, error: 'Invalid WhatsApp phone number' });
          return;
        }
        const upstream = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: waPhone,
              type: 'text',
              text: { body: cleanBody },
            }),
          }
        );
        const data = (await upstream.json().catch(() => ({}))) as {
          messages?: Array<{ id?: string }>;
          error?: { message?: string; code?: number };
        };
        if (!upstream.ok) {
          res.status(502).json({
            ok: false,
            configured: true,
            status: 'failed',
            providerName: 'meta_whatsapp_cloud',
            errorCode: String(data?.error?.code || upstream.status),
            errorMessage: data?.error?.message || 'WhatsApp Cloud API error',
          });
          return;
        }
        res.json({
          ok: true,
          configured: true,
          status: 'sent',
          providerName: 'meta_whatsapp_cloud',
          providerMessageId: data?.messages?.[0]?.id || `wa_${Date.now()}`,
        });
        return;
      }

      if (channel === 'email') {
        const resendKey = process.env.RESEND_API_KEY?.trim();
        const fromAddress = process.env.EMAIL_FROM?.trim() || 'Atrium CRM <no-reply@atrium-erp.local>';
        if (!resendKey) {
          res.json({
            ok: false,
            configured: false,
            status: 'handoff_required',
            providerName: 'mailto_handoff',
            errorCode: 'PROVIDER_NOT_CONFIGURED',
            errorMessage: 'Email gateway not configured on server',
          });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanRecipient)) {
          res.status(400).json({ ok: false, error: 'Invalid recipient email address' });
          return;
        }
        const upstream = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [cleanRecipient],
            subject: cleanSubject || 'Notification Atrium',
            text: cleanBody,
          }),
        });
        const data = (await upstream.json().catch(() => ({}))) as { id?: string; message?: string };
        if (!upstream.ok) {
          res.status(502).json({
            ok: false,
            configured: true,
            status: 'failed',
            providerName: 'resend_api',
            errorCode: String(upstream.status),
            errorMessage: data?.message || 'Email provider rejected dispatch',
          });
          return;
        }
        res.json({
          ok: true,
          configured: true,
          status: 'sent',
          providerName: 'resend_api',
          providerMessageId: data?.id || `em_${Date.now()}`,
        });
        return;
      }

      // SMS channel
      const smsUrl = process.env.SMS_GATEWAY_URL?.trim();
      const smsKey = process.env.SMS_GATEWAY_API_KEY?.trim();
      if (!smsUrl || !smsKey || !isSafeHttpsUrl(smsUrl)) {
        res.json({
          ok: false,
          configured: false,
          status: 'handoff_required',
          providerName: 'sms_uri_handoff',
          errorCode: 'PROVIDER_NOT_CONFIGURED',
          errorMessage: 'SMS gateway not configured on server',
        });
        return;
      }
      const upstream = await fetch(smsUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${smsKey}`,
          'X-API-Key': smsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: cleanRecipient,
          message: cleanBody,
          language: cleanLang,
          metadata: { businessId, partyId },
        }),
      });
      const data = (await upstream.json().catch(() => ({}))) as {
        id?: string;
        messageId?: string;
        error?: string;
      };
      if (!upstream.ok) {
        res.status(502).json({
          ok: false,
          configured: true,
          status: 'failed',
          providerName: 'http_sms_gateway',
          errorCode: String(upstream.status),
          errorMessage: data?.error || 'SMS gateway rejected request',
        });
        return;
      }
      res.json({
        ok: true,
        configured: true,
        status: 'sent',
        providerName: 'http_sms_gateway',
        providerMessageId: data?.messageId || data?.id || `sms_${Date.now()}`,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        configured: true,
        status: 'failed',
        providerName: 'server_dispatch',
        errorCode: 'DISPATCH_EXCEPTION',
        errorMessage: err instanceof Error ? err.message : 'Unexpected dispatch error',
      });
    }
  });

  app.get('/api/crm/webhook', (req, res) => {
    const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
    const verifyToken =
      typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : '';
    const challenge =
      typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : '';
    const expectedToken = process.env.CRM_WEBHOOK_VERIFY_TOKEN?.trim();

    if (mode === 'subscribe' && challenge) {
      if (expectedToken && verifyToken !== expectedToken) {
        res.status(403).json({ ok: false, error: 'Webhook verification token mismatch' });
        return;
      }
      res.status(200).type('text/plain').send(challenge);
      return;
    }

    res.json({ ok: true, status: 'crm_webhook_ready' });
  });

  app.post('/api/crm/webhook', (req, res) => {
    const sharedSecret = process.env.CRM_WEBHOOK_SECRET?.trim();
    if (sharedSecret) {
      const incomingSecret =
        (req.headers['x-crm-webhook-secret'] as string | undefined)?.trim() || '';
      const hubSig = (req.headers['x-hub-signature-256'] as string | undefined)?.trim() || '';
      let authorized = false;

      if (incomingSecret && incomingSecret.length === sharedSecret.length) {
        authorized = crypto.timingSafeEqual(
          Buffer.from(incomingSecret, 'utf8'),
          Buffer.from(sharedSecret, 'utf8')
        );
      } else if (hubSig.startsWith('sha256=')) {
        const expected =
          'sha256=' +
          crypto
            .createHmac('sha256', sharedSecret)
            .update(JSON.stringify(req.body || {}))
            .digest('hex');
        if (hubSig.length === expected.length) {
          authorized = crypto.timingSafeEqual(
            Buffer.from(hubSig, 'utf8'),
            Buffer.from(expected, 'utf8')
          );
        }
      }

      if (!authorized) {
        res.status(401).json({ ok: false, error: 'Invalid webhook signature' });
        return;
      }
    }

    const payload = (req.body || {}) as Record<string, unknown>;
    const normalizedEvents: Array<{
      provider: string;
      messageId?: string;
      status: 'delivered' | 'read' | 'failed' | 'sent';
      recipient?: string;
      timestamp: string;
    }> = [];

    // Meta WhatsApp Cloud webhook shape
    const entry = Array.isArray(payload.entry) ? payload.entry : [];
    for (const item of entry) {
      const changes = Array.isArray((item as Record<string, unknown>)?.changes)
        ? ((item as Record<string, unknown>).changes as Array<Record<string, unknown>>)
        : [];
      for (const ch of changes) {
        const value = (ch.value || {}) as Record<string, unknown>;
        const statuses = Array.isArray(value.statuses)
          ? (value.statuses as Array<Record<string, unknown>>)
          : [];
        for (const st of statuses) {
          const rawStatus = String(st.status || 'sent').toLowerCase();
          normalizedEvents.push({
            provider: 'meta_whatsapp_cloud',
            messageId: typeof st.id === 'string' ? st.id : undefined,
            status:
              rawStatus === 'delivered' || rawStatus === 'read' || rawStatus === 'failed'
                ? rawStatus
                : 'sent',
            recipient: typeof st.recipient_id === 'string' ? st.recipient_id : undefined,
            timestamp: new Date().toISOString(),
          });
        }
      }
    }

    // Resend / generic SMS HTTP webhook shape
    if (normalizedEvents.length === 0 && typeof payload.type === 'string') {
      const dataObj = (payload.data || {}) as Record<string, unknown>;
      const rawType = payload.type.toLowerCase();
      normalizedEvents.push({
        provider: rawType.startsWith('email.') ? 'resend_api' : 'http_sms_gateway',
        messageId:
          typeof dataObj.email_id === 'string'
            ? dataObj.email_id
            : typeof dataObj.messageId === 'string'
            ? dataObj.messageId
            : undefined,
        status: rawType.includes('delivered')
          ? 'delivered'
          : rawType.includes('bounced') || rawType.includes('failed')
          ? 'failed'
          : 'sent',
        timestamp: new Date().toISOString(),
      });
    } else if (normalizedEvents.length === 0 && typeof payload.messageId === 'string') {
      const st = String(payload.status || 'delivered').toLowerCase();
      normalizedEvents.push({
        provider: typeof payload.provider === 'string' ? payload.provider : 'http_sms_gateway',
        messageId: payload.messageId,
        status: st === 'failed' || st === 'read' || st === 'sent' ? st : 'delivered',
        recipient: typeof payload.recipient === 'string' ? payload.recipient : undefined,
        timestamp: new Date().toISOString(),
      });
    }

    res.json({
      ok: true,
      received: normalizedEvents.length,
      events: normalizedEvents,
    });
  });

  app.post('/api/autoid/sign', requireValidUserIfConfigured, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const allowedTypes = new Set([
      'client',
      'product',
      'lot',
      'parcel',
      'rx',
      'cert',
      'inv',
      'asset',
      'staff',
    ]);
    const tokenType = typeof body.tokenType === 'string' ? body.tokenType : '';
    const businessId = typeof body.businessId === 'string' ? body.businessId.trim() : '';
    const entityId = typeof body.entityId === 'string' ? body.entityId.trim() : '';
    const subjectId = typeof body.subjectId === 'string' ? body.subjectId.trim() : undefined;
    const issuerName = typeof body.issuerName === 'string' ? body.issuerName.trim() : undefined;
    const ttlSeconds =
      typeof body.ttlSeconds === 'number' && Number.isFinite(body.ttlSeconds) && body.ttlSeconds > 0
        ? Math.round(body.ttlSeconds)
        : undefined;

    if (!allowedTypes.has(tokenType) || !businessId || !entityId) {
      res.status(400).json({ ok: false, error: 'Invalid Auto-ID signing payload' });
      return;
    }

    const iat = Math.floor(Date.now() / 1000);
    const payload: AutoIdPayload = {
      v: 1,
      t: tokenType as AutoIdPayload['t'],
      b: businessId.slice(0, 64),
      e: entityId.slice(0, 96),
      ...(subjectId ? { s: subjectId.slice(0, 64) } : {}),
      ...(issuerName ? { n: issuerName.slice(0, 80) } : {}),
      iat,
      ...(ttlSeconds ? { exp: iat + ttlSeconds } : {}),
    };
    const { token, signature } = signAutoIdToken(payload);
    const persistentKeyConfigured = Boolean(
      process.env.AUTOID_SIGNING_SECRET?.trim() && process.env.AUTOID_SIGNING_SECRET.trim().length >= 16
    );
    res.json({ ok: true, token, signature, payload, persistentKeyConfigured });
  });

  app.post('/api/autoid/verify', (req, res) => {
    const { token } = (req.body || {}) as { token?: string };
    const result = verifyAutoIdToken(typeof token === 'string' ? token : '');
    const persistentKeyConfigured = Boolean(
      process.env.AUTOID_SIGNING_SECRET?.trim() && process.env.AUTOID_SIGNING_SECRET.trim().length >= 16
    );
    res.json({ ok: true, ...result, persistentKeyConfigured });
  });

  app.get('/api/autoid/verify', (req, res) => {
    const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
    const result = verifyAutoIdToken(rawToken);
    const persistentKeyConfigured = Boolean(
      process.env.AUTOID_SIGNING_SECRET?.trim() && process.env.AUTOID_SIGNING_SECRET.trim().length >= 16
    );
    res.json({ ok: true, ...result, persistentKeyConfigured });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`[Atrium Server] Listening on http://${HOST}:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

createApp().catch((err) => {
  console.error('[Atrium Server] Failed to start:', err);
  process.exit(1);
});
