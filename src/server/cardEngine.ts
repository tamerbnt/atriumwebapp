import crypto from 'node:crypto';
import {
  buildCardShortUrl,
  CARD_TEMPLATE_REGISTRY,
  DEFAULT_ATRIUM_BRAND_HEX,
  generateCardBarcodeSvg,
  generateCardQrSvg,
  getCardTemplateByKey,
  normalizeCardNumber,
  renderCard,
  resolveBrandColorForTemplate,
  type CardEventRecord,
  type CardEventType,
  type CardLocale,
  type CardLogoStyle,
  type CardRecord,
  type CardStatus,
  type CardTypographyPreset,
} from '../lib/cards';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const EPHEMERAL_CARD_SECRET = crypto.randomBytes(32).toString('hex');

function getCardTokenSecret(): string {
  const configured =
    process.env.CARD_TOKEN_SECRET?.trim() ||
    process.env.AUTOID_SIGNING_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_CARD_SECRET;
}

export function encodeBase32Bytes(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

/**
 * Derives a compact 26-character Base32 token (128 bits entropy via HMAC-SHA256)
 * from (cardId, rotation). Never persisted directly in DB; only `sha256(token)` is stored.
 */
export function deriveCardPlainToken(cardId: string, rotation: number): string {
  const mac = crypto
    .createHmac('sha256', getCardTokenSecret())
    .update(`atrium:card:v1:${cardId}:${rotation}`)
    .digest()
    .subarray(0, 16);
  return encodeBase32Bytes(mac).slice(0, 26);
}

export function hashCardPlainToken(plainToken: string): string {
  return crypto
    .createHash('sha256')
    .update((plainToken || '').trim().toUpperCase(), 'utf8')
    .digest('hex');
}

// In-memory server registry (backed by Supabase when service role is configured,
// and cleanly synced from authenticated API requests in demo/local runtimes)
const cardStore = new Map<string, CardRecord>();
const cardTokenIndex = new Map<string, string>(); // tokenHash -> cardId
const idempotencyCardIndex = new Map<string, string>(); // tenant:business:client:tpl:reqKey -> cardId
const cardEventsStore: CardEventRecord[] = [];
const scanRateBucket = new Map<string, { count: number; resetAt: number }>();

export function checkCardScanRateLimit(key: string, maxPerMinute = 60): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const existing = scanRateBucket.get(key);
  if (!existing || existing.resetAt <= now) {
    scanRateBucket.set(key, { count: 1, resetAt: now + 60_000 });
    return { allowed: true, retryAfterSec: 0 };
  }
  existing.count += 1;
  if (existing.count > maxPerMinute) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function appendServerCardEvent(
  cardId: string,
  tenantId: string,
  type: CardEventType,
  actorId?: string | null,
  meta: Record<string, unknown> = {}
): CardEventRecord {
  const ev: CardEventRecord = {
    id: crypto.randomUUID(),
    cardId,
    tenantId,
    type,
    actorId: actorId || null,
    meta,
    at: new Date().toISOString(),
  };
  cardEventsStore.unshift(ev);
  if (cardEventsStore.length > 5000) {
    cardEventsStore.length = 5000;
  }
  return ev;
}

export interface IssueCardParams {
  tenantId: string;
  businessId: string;
  clientId: string;
  clientName: string;
  vertical?: string;
  templateKey?: string;
  brandHex?: string;
  logoAssetId?: string | null;
  logoUrl?: string | null;
  logoHasTransparency?: boolean;
  logoEngraved?: boolean;
  displayName?: string;
  kindLabel?: string;
  cardNumber?: string;
  nfcUid?: string | null;
  nfcFitted?: boolean;
  validUntil?: string | null;
  requestKey?: string;
  actorId?: string | null;
  origin?: string;
  baseLogoStyle?: CardLogoStyle;
  baseTypography?: CardTypographyPreset;
  baseUppercase?: boolean;
}

export function issueOrGetServerCard(params: IssueCardParams): {
  card: CardRecord;
  plainToken: string;
  shortUrl: string;
  deduplicated: boolean;
} {
  const tpl = getCardTemplateByKey(params.templateKey);
  const idemKey = params.requestKey
    ? `${params.businessId}:${params.clientId}:${tpl.key}:${params.requestKey}`
    : '';
  if (idemKey && idempotencyCardIndex.has(idemKey)) {
    const existing = cardStore.get(idempotencyCardIndex.get(idemKey)!);
    if (existing) {
      const plainToken = deriveCardPlainToken(existing.id, existing.rotation);
      return {
        card: existing,
        plainToken,
        shortUrl: buildCardShortUrl(plainToken, params.origin),
        deduplicated: true,
      };
    }
  }

  const cardId = crypto.randomUUID();
  const rotation = 1;
  const plainToken = deriveCardPlainToken(cardId, rotation);
  const tokenHash = hashCardPlainToken(plainToken);
  const contrast = resolveBrandColorForTemplate(
    params.brandHex || DEFAULT_ATRIUM_BRAND_HEX,
    tpl
  );
  const cardNumber = normalizeCardNumber(params.cardNumber, `${params.businessId}:${params.clientId}:${Date.now()}`);
  const nowIso = new Date().toISOString();

  const card: CardRecord = {
    id: cardId,
    tenantId: params.tenantId,
    businessId: params.businessId,
    clientId: params.clientId,
    clientName: params.clientName.trim() || 'Client Atrium',
    vertical: params.vertical || 'membership_session',
    templateKey: tpl.key,
    templateVersion: tpl.version,
    brandHex: contrast.brandHex,
    brandEffectiveHex: contrast.brandEffectiveHex,
    logoAssetId: params.logoAssetId || null,
    logoUrl: params.logoUrl || null,
    logoHasTransparency: Boolean(params.logoHasTransparency),
    logoEngraved: Boolean(params.logoEngraved),
    displayName: (params.displayName || tpl.defaultSampleBusinessName).trim().slice(0, 40),
    kindLabel: params.kindLabel || tpl.defaultSampleKind,
    cardNumber,
    tokenHash,
    rotation,
    nfcUid: params.nfcUid ? params.nfcUid.trim().toUpperCase() : null,
    nfcFitted: Boolean(params.nfcFitted || params.nfcUid),
    nfcNdefWrittenAt: null,
    status: 'active',
    validUntil: params.validUntil || null,
    printBatchId: null,
    createdAt: nowIso,
    activatedAt: nowIso,
    revokedAt: null,
    qrShortUrl: buildCardShortUrl(plainToken, params.origin),
    baseLogoStyle: params.baseLogoStyle || 'square_mono',
    baseTypography: params.baseTypography || 'atrium',
    baseUppercase: params.baseUppercase !== false,
  };

  cardStore.set(card.id, card);
  cardTokenIndex.set(card.tokenHash, card.id);
  if (idemKey) {
    idempotencyCardIndex.set(idemKey, card.id);
  }
  appendServerCardEvent(card.id, card.tenantId, 'issued', params.actorId, {
    templateKey: card.templateKey,
    rotation: card.rotation,
    cardNumber: card.cardNumber,
  });

  return {
    card,
    plainToken,
    shortUrl: buildCardShortUrl(plainToken, params.origin),
    deduplicated: false,
  };
}

export function getServerCardById(cardId: string): CardRecord | null {
  return cardStore.get(cardId) || null;
}

export function syncServerCardRecord(record: CardRecord): CardRecord {
  cardStore.set(record.id, record);
  if (record.tokenHash) {
    cardTokenIndex.set(record.tokenHash, record.id);
  }
  return record;
}

export function updateServerCard(
  cardId: string,
  patch: Partial<{
    templateKey: string;
    brandHex: string;
    logoUrl: string | null;
    logoAssetId: string | null;
    logoHasTransparency: boolean;
    logoEngraved: boolean;
    displayName: string;
    kindLabel: string;
    nfcUid: string | null;
    nfcFitted: boolean;
    nfcNdefWrittenAt: string | null;
    validUntil: string | null;
    printBatchId: string | null;
    status: CardStatus;
    baseLogoStyle: CardLogoStyle;
    baseTypography: CardTypographyPreset;
    baseUppercase: boolean;
  }>
): CardRecord | null {
  const existing = cardStore.get(cardId);
  if (!existing) return null;

  const tpl = getCardTemplateByKey(patch.templateKey || existing.templateKey);
  const contrast = resolveBrandColorForTemplate(
    patch.brandHex || existing.brandHex,
    tpl
  );

  const updated: CardRecord = {
    ...existing,
    templateKey: tpl.key,
    templateVersion: tpl.version,
    brandHex: contrast.brandHex,
    brandEffectiveHex: contrast.brandEffectiveHex,
    logoUrl: patch.logoUrl !== undefined ? patch.logoUrl : existing.logoUrl,
    logoAssetId: patch.logoAssetId !== undefined ? patch.logoAssetId : existing.logoAssetId,
    logoHasTransparency:
      patch.logoHasTransparency !== undefined
        ? patch.logoHasTransparency
        : existing.logoHasTransparency,
    logoEngraved: patch.logoEngraved !== undefined ? patch.logoEngraved : existing.logoEngraved,
    displayName:
      patch.displayName !== undefined
        ? patch.displayName.trim().slice(0, 40)
        : existing.displayName,
    kindLabel: patch.kindLabel !== undefined ? patch.kindLabel : existing.kindLabel,
    nfcUid:
      patch.nfcUid !== undefined
        ? patch.nfcUid
          ? patch.nfcUid.trim().toUpperCase()
          : null
        : existing.nfcUid,
    nfcFitted: patch.nfcFitted !== undefined ? patch.nfcFitted : existing.nfcFitted,
    nfcNdefWrittenAt:
      patch.nfcNdefWrittenAt !== undefined ? patch.nfcNdefWrittenAt : existing.nfcNdefWrittenAt,
    validUntil: patch.validUntil !== undefined ? patch.validUntil : existing.validUntil,
    printBatchId: patch.printBatchId !== undefined ? patch.printBatchId : existing.printBatchId,
    status: patch.status !== undefined ? patch.status : existing.status,
    baseLogoStyle: patch.baseLogoStyle !== undefined ? patch.baseLogoStyle : existing.baseLogoStyle,
    baseTypography: patch.baseTypography !== undefined ? patch.baseTypography : existing.baseTypography,
    baseUppercase: patch.baseUppercase !== undefined ? patch.baseUppercase : existing.baseUppercase,
  };

  cardStore.set(updated.id, updated);
  return updated;
}

export function revokeServerCard(
  cardId: string,
  reason?: string,
  actorId?: string | null
): CardRecord | null {
  const existing = cardStore.get(cardId);
  if (!existing) return null;
  const nowIso = new Date().toISOString();
  const updated: CardRecord = {
    ...existing,
    status: 'revoked',
    revokedAt: nowIso,
  };
  cardStore.set(updated.id, updated);
  appendServerCardEvent(updated.id, updated.tenantId, 'revoked', actorId, {
    reason: reason || 'manual_revoke',
  });
  return updated;
}

export function reissueServerCard(
  cardId: string,
  actorId?: string | null,
  origin?: string
): { card: CardRecord; plainToken: string; shortUrl: string } | null {
  const existing = cardStore.get(cardId);
  if (!existing) return null;

  const nextRotation = (existing.rotation || 1) + 1;
  const plainToken = deriveCardPlainToken(existing.id, nextRotation);
  const nextTokenHash = hashCardPlainToken(plainToken);
  const nowIso = new Date().toISOString();

  // Immediately detach old token hash from index so previous QR returns invalid/revoked
  if (existing.tokenHash) {
    cardTokenIndex.delete(existing.tokenHash);
  }

  const updated: CardRecord = {
    ...existing,
    rotation: nextRotation,
    tokenHash: nextTokenHash,
    status: 'active',
    revokedAt: null,
    activatedAt: nowIso,
    qrShortUrl: buildCardShortUrl(plainToken, origin),
  };

  cardStore.set(updated.id, updated);
  cardTokenIndex.set(updated.tokenHash, updated.id);
  appendServerCardEvent(updated.id, updated.tenantId, 'reissued', actorId, {
    rotation: nextRotation,
  });

  return {
    card: updated,
    plainToken,
    shortUrl: buildCardShortUrl(plainToken, origin),
  };
}

export type CardScanChannel = 'qr' | 'barcode' | 'nfc_uid' | 'nfc_ndef';

export interface ResolvedScanResult {
  found: boolean;
  valid: boolean;
  status: CardStatus | 'unknown' | 'revoked';
  reason?: string;
  card?: Omit<CardRecord, 'tokenHash'>;
  events: CardEventRecord[];
}

export function resolveCardScanOnServer(params: {
  channel: CardScanChannel;
  value: string;
  businessId?: string;
  actorId?: string | null;
}): ResolvedScanResult {
  const raw = (params.value || '').trim();
  if (!raw) {
    return { found: false, valid: false, status: 'unknown', reason: 'EMPTY_VALUE', events: [] };
  }

  let matchedCard: CardRecord | undefined;

  if (params.channel === 'qr' || params.channel === 'nfc_ndef') {
    // Extract token if full URL like https://domain/c/TOKEN or /c/TOKEN was passed
    let token = raw;
    const match = raw.match(/\/c\/([A-Za-z0-9_-]+)/);
    if (match) token = match[1];
    const tokenHash = hashCardPlainToken(token);
    const id = cardTokenIndex.get(tokenHash);
    if (id) {
      matchedCard = cardStore.get(id);
    }
  } else if (params.channel === 'barcode') {
    const digits = raw.replace(/\D/g, '');
    for (const c of cardStore.values()) {
      if (params.businessId && c.businessId !== params.businessId) continue;
      if (c.cardNumber === digits) {
        matchedCard = c;
        break;
      }
    }
  } else if (params.channel === 'nfc_uid') {
    const uid = raw.replace(/[:\-\s]/g, '').toUpperCase();
    for (const c of cardStore.values()) {
      if (params.businessId && c.businessId !== params.businessId) continue;
      if (c.nfcUid && c.nfcUid.replace(/[:\-\s]/g, '').toUpperCase() === uid) {
        matchedCard = c;
        break;
      }
    }
  }

  if (!matchedCard) {
    return {
      found: false,
      valid: false,
      status: 'unknown',
      reason: 'CARD_NOT_FOUND_OR_ROTATED',
      events: [],
    };
  }

  if (params.businessId && matchedCard.businessId !== params.businessId) {
    return {
      found: false,
      valid: false,
      status: 'unknown',
      reason: 'CROSS_TENANT_CARD_REJECTED',
      events: [],
    };
  }

  const eventType: CardEventType =
    params.channel === 'barcode'
      ? 'scanned_barcode'
      : params.channel === 'nfc_uid' || params.channel === 'nfc_ndef'
      ? 'scanned_nfc'
      : 'scanned_qr';

  appendServerCardEvent(matchedCard.id, matchedCard.tenantId, eventType, params.actorId, {
    channel: params.channel,
    cardStatusAtScan: matchedCard.status,
  });

  const isExpired = Boolean(
    matchedCard.validUntil && new Date(matchedCard.validUntil).getTime() < Date.now()
  );
  const effectiveStatus: CardStatus = isExpired && matchedCard.status === 'active'
    ? 'expired'
    : matchedCard.status;

  const { tokenHash: _omitHash, ...safeCard } = matchedCard;
  const recentEvents = cardEventsStore
    .filter((e) => e.cardId === matchedCard!.id)
    .slice(0, 12);

  return {
    found: true,
    valid: effectiveStatus === 'active',
    status: effectiveStatus,
    reason: effectiveStatus === 'active' ? undefined : `CARD_${effectiveStatus.toUpperCase()}`,
    card: safeCard,
    events: recentEvents,
  };
}

export function renderCardFragmentOnServer(params: {
  card: CardRecord;
  side: 'front' | 'back';
  locale: CardLocale;
  origin?: string;
}): string {
  const plainToken = deriveCardPlainToken(params.card.id, params.card.rotation);
  const shortUrl = buildCardShortUrl(plainToken, params.origin);
  const qrSvg = params.side === 'front' ? generateCardQrSvg(shortUrl) : '';
  const barcodeSvg = params.side === 'back' ? generateCardBarcodeSvg(params.card.cardNumber) : undefined;

  const result = renderCard({
    templateKey: params.card.templateKey,
    side: params.side,
    brandHex: params.card.brandHex,
    brandEffectiveHex: params.card.brandEffectiveHex,
    logo: params.card.logoUrl
      ? {
          url: params.card.logoUrl,
          hasTransparency: params.card.logoHasTransparency,
          engraved: params.card.logoEngraved,
        }
      : null,
    businessName: params.card.displayName,
    clientName: params.card.clientName,
    clientNumber: params.card.cardNumber,
    kindLabel: params.card.kindLabel || 'CARTE CLIENT',
    validUntil: params.card.validUntil || undefined,
    qrSvg,
    barcodeSvg,
    nfc: { fitted: params.card.nfcFitted },
    locale: params.locale,
    baseLogoStyle: params.card.baseLogoStyle,
    baseTypography: params.card.baseTypography,
    baseUppercase: params.card.baseUppercase,
  });

  return result.html;
}

/**
 * Renders the public `/c/:token` verification page.
 * Contains ZERO sensitive client PII (shows business name, pass validity badge, and card template art only).
 */
export function renderPublicCardTokenLandingHtml(token: string, origin?: string): {
  statusCode: number;
  html: string;
} {
  const tokenHash = hashCardPlainToken(token);
  const cardId = cardTokenIndex.get(tokenHash);
  const card = cardId ? cardStore.get(cardId) : null;

  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  if (!card) {
    return {
      statusCode: 404,
      html: `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Atrium Card · Introuvable</title><style>body{font-family:Inter,system-ui,sans-serif;background:#F5F1EC;color:#1E1B18;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px}.box{max-width:420px;width:100%;background:#fff;border:1px solid #E5DDD5;border-radius:16px;padding:24px;text-align:center}h1{font-size:18px;margin:0 0 8px}p{font-size:14px;color:#5C564F;margin:0}</style></head><body><main class="box"><h1>Carte introuvable ou révoquée</h1><p>Ce jeton n’est plus actif. Demandez une nouvelle carte auprès de votre établissement.</p></main></body></html>`,
    };
  }

  const isExpired = Boolean(card.validUntil && new Date(card.validUntil).getTime() < Date.now());
  const effectiveStatus = isExpired && card.status === 'active' ? 'expired' : card.status;
  const statusBadge =
    effectiveStatus === 'active'
      ? { label: 'CARTE VALIDE / ACTIVE', bg: '#DCFCE7', fg: '#166534' }
      : effectiveStatus === 'revoked' || effectiveStatus === 'lost'
      ? { label: 'CARTE RÉVOQUÉE', bg: '#FEE2E2', fg: '#991B1B' }
      : { label: 'CARTE INACTIVE', bg: '#FEF3C7', fg: '#92400E' };

  const tpl = getCardTemplateByKey(card.templateKey);
  const staffDeepLink = `${(origin || '').replace(/\/+$/, '')}/?verify=${encodeURIComponent(
    `/c/${token}`
  )}`;

  return {
    statusCode: effectiveStatus === 'active' ? 200 : 410,
    html: `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(
      card.displayName
    )} · Carte Client Atrium</title><style>body{font-family:Inter,system-ui,sans-serif;background:#F5F1EC;color:#1E1B18;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px}.panel{max-width:420px;width:100%;background:#fff;border:1px solid #E5DDD5;border-radius:18px;padding:24px;box-shadow:0 12px 30px rgba(0,0,0,.07)}.badge{display:inline-block;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;background:${statusBadge.bg};color:${statusBadge.fg};margin-bottom:14px}.brand{font-size:20px;font-weight:700;margin:0 0 4px}.meta{font-size:13px;color:#5C564F;margin:0 0 18px}.num{font-family:monospace;font-size:14px;padding:10px 12px;background:#F7F3EE;border-radius:10px;border:1px solid #E7DFD7;margin-bottom:16px}.btn{display:inline-block;padding:10px 16px;border-radius:10px;background:#E8643F;color:#fff;text-decoration:none;font-size:13px;font-weight:600}</style></head><body><main class="panel"><div class="badge">${esc(
      statusBadge.label
    )}</div><h1 class="brand">${esc(card.displayName)}</h1><p class="meta">Modèle ${esc(
      tpl.nameFr
    )} · Rotation #${card.rotation}</p><div class="num">N° Carte : ${esc(
      card.cardNumber.slice(0, 4) + ' •••• ' + card.cardNumber.slice(-4)
    )}</div><a class="btn" href="${esc(staffDeepLink)}">Vérification terminal Atrium</a></main></body></html>`,
  };
}

export function listAllServerCardTemplates() {
  return CARD_TEMPLATE_REGISTRY;
}
