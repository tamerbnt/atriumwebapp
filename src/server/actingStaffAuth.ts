import crypto from 'node:crypto';

export interface ActingStaffClaims {
  v: 1;
  staffId: string;
  staffName: string;
  role: string;
  roleRank: number;
  businessId: string;
  branchId?: string;
  iat: number;
  exp: number;
}

export interface PinLockoutRecord {
  failedAttempts: number;
  lockedUntilMs: number | null;
  lastFailedAtMs: number | null;
}

export const ACTING_STAFF_IDLE_SECONDS = 20 * 60; // 20-minute sliding idle timeout
export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_SECONDS = 15 * 60; // 15-minute lockout after failed attempts

function normalizeMaxAttempts(maxAttempts?: number): number {
  const n = Number(maxAttempts);
  if (!Number.isFinite(n)) return MAX_PIN_ATTEMPTS;
  return Math.max(3, Math.min(20, Math.round(n)));
}

function normalizeLockoutSeconds(lockoutSeconds?: number): number {
  const n = Number(lockoutSeconds);
  if (!Number.isFinite(n)) return LOCKOUT_SECONDS;
  return Math.max(30, Math.min(3600, Math.round(n)));
}

const lockoutMap = new Map<string, PinLockoutRecord>();
const EPHEMERAL_ACTING_KEY = crypto.randomBytes(32).toString('hex');
let warnedMissingActingSecret = false;

function getActingStaffSecret(): string {
  const configured =
    process.env.ACTING_STAFF_SECRET?.trim() || process.env.AUTOID_SIGNING_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production' && !warnedMissingActingSecret) {
    warnedMissingActingSecret = true;
    console.warn(
      '[actingStaffAuth] ACTING_STAFF_SECRET or AUTOID_SIGNING_SECRET not set; using ephemeral in-memory secret.'
    );
  }
  return EPHEMERAL_ACTING_KEY;
}

function getLockKey(businessId: string, terminalId: string): string {
  return `${businessId}::${terminalId || 'default_terminal'}`;
}

export function getPinLockStatus(
  businessId: string,
  terminalId: string,
  nowMs = Date.now(),
  maxAttempts?: number
): {
  locked: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const effectiveMax = normalizeMaxAttempts(maxAttempts);
  const key = getLockKey(businessId, terminalId);
  const rec = lockoutMap.get(key);
  if (!rec) {
    return { locked: false, failedAttempts: 0, remainingAttempts: effectiveMax, retryAfterSeconds: 0 };
  }
  if (rec.lockedUntilMs && rec.lockedUntilMs > nowMs) {
    return {
      locked: true,
      failedAttempts: rec.failedAttempts,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil((rec.lockedUntilMs - nowMs) / 1000),
    };
  }
  if (rec.lockedUntilMs && rec.lockedUntilMs <= nowMs) {
    lockoutMap.delete(key);
    return { locked: false, failedAttempts: 0, remainingAttempts: effectiveMax, retryAfterSeconds: 0 };
  }
  return {
    locked: false,
    failedAttempts: rec.failedAttempts,
    remainingAttempts: Math.max(0, effectiveMax - rec.failedAttempts),
    retryAfterSeconds: 0,
  };
}

export function recordFailedPinAttempt(
  businessId: string,
  terminalId: string,
  nowMs = Date.now(),
  maxAttempts?: number,
  lockoutSeconds?: number
): {
  locked: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const effectiveMax = normalizeMaxAttempts(maxAttempts);
  const effectiveLockoutSec = normalizeLockoutSeconds(lockoutSeconds);
  const key = getLockKey(businessId, terminalId);
  const current = lockoutMap.get(key) || { failedAttempts: 0, lockedUntilMs: null, lastFailedAtMs: null };
  const nextFailures = current.failedAttempts + 1;
  const lockedUntilMs =
    nextFailures >= effectiveMax ? nowMs + effectiveLockoutSec * 1000 : null;
  lockoutMap.set(key, {
    failedAttempts: nextFailures,
    lockedUntilMs,
    lastFailedAtMs: nowMs,
  });
  return getPinLockStatus(businessId, terminalId, nowMs, effectiveMax);
}

export function clearPinLockout(businessId: string, terminalId: string): void {
  lockoutMap.delete(getLockKey(businessId, terminalId));
}

export function issueActingStaffToken(params: {
  staffId: string;
  staffName: string;
  role: string;
  roleRank: number;
  businessId: string;
  branchId?: string;
  ttlSeconds?: number;
  nowMs?: number;
}): { token: string; claims: ActingStaffClaims } {
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const ttl = Math.max(60, Math.min(params.ttlSeconds ?? ACTING_STAFF_IDLE_SECONDS, 3600));
  const claims: ActingStaffClaims = {
    v: 1,
    staffId: params.staffId,
    staffName: params.staffName,
    role: params.role,
    roleRank: params.roleRank,
    businessId: params.businessId,
    branchId: params.branchId,
    iat: nowSec,
    exp: nowSec + ttl,
  };
  const body = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getActingStaffSecret())
    .update(body)
    .digest('base64url')
    .slice(0, 24);
  return {
    token: `AST1.${body}.${sig}`,
    claims,
  };
}

export function verifyActingStaffToken(
  token: string,
  nowMs = Date.now()
): { valid: boolean; expired: boolean; claims: ActingStaffClaims | null; reason?: string } {
  const clean = (token || '').trim();
  const parts = clean.split('.');
  if (parts.length !== 3 || parts[0] !== 'AST1') {
    return { valid: false, expired: false, claims: null, reason: 'MALFORMED_TOKEN' };
  }
  const [, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getActingStaffSecret())
    .update(body)
    .digest('base64url')
    .slice(0, 24);

  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, expired: false, claims: null, reason: 'INVALID_SIGNATURE' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as ActingStaffClaims;
    if (!parsed || parsed.v !== 1 || !parsed.staffId || !parsed.businessId) {
      return { valid: false, expired: false, claims: null, reason: 'INVALID_CLAIMS' };
    }
    const nowSec = Math.floor(nowMs / 1000);
    if (parsed.exp < nowSec) {
      return { valid: false, expired: true, claims: parsed, reason: 'EXPIRED' };
    }
    return { valid: true, expired: false, claims: parsed };
  } catch {
    return { valid: false, expired: false, claims: null, reason: 'DECODE_ERROR' };
  }
}

export function clearPinLockoutsForTests(): void {
  lockoutMap.clear();
}
