import QRCode from 'qrcode';

export type AutoBarcodeFormat = 'auto' | 'ean13' | 'code128';

export interface BarcodeBar {
  x: number;
  w: number;
}

export interface EncodedBarcode {
  format: 'ean13' | 'code128';
  normalizedValue: string;
  bars: BarcodeBar[];
  totalWidth: number;
  isValidCheckDigit: boolean;
}

export interface ScaleBarcodeData {
  raw: string;
  pluCode: string;
  mode: 'weight_kg' | 'price_centimes';
  weightKg?: number;
  priceCentimes?: number;
}

export interface ParsedAutoIdToken {
  raw: string;
  format: 'atrium_v1_signed' | 'atrium_legacy_mem' | 'atrium_client' | 'scale_ean13' | 'ean13' | 'rfid_hex' | 'code128';
  tokenType?: 'client' | 'product' | 'lot' | 'parcel' | 'rx' | 'cert' | 'inv' | 'asset' | 'staff';
  businessId?: string;
  entityId?: string;
  subjectId?: string;
  issuedAt?: number;
  expiresAt?: number;
  signature?: string;
  vertical?: string;
  scaleData?: ScaleBarcodeData;
}

// ============================================================================
// 1. ISO/IEC 18004 QR Code Matrix Generator (Synchronous via `qrcode`)
// ============================================================================
export function generateIsoQrMatrix(
  payload: string,
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H' = 'M'
): boolean[][] {
  const safePayload = (payload || 'ATRIUM').trim() || 'ATRIUM';
  const qr = QRCode.create(safePayload, { errorCorrectionLevel });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(data[r * size + c]));
    }
    matrix.push(row);
  }
  return matrix;
}

export async function renderQrPngDataUrl(
  payload: string,
  width = 320
): Promise<string> {
  const safePayload = (payload || 'ATRIUM').trim() || 'ATRIUM';
  return QRCode.toDataURL(safePayload, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#111111', light: '#FFFFFF' },
  });
}

// ============================================================================
// 2. GS1 EAN-13 Official Encoder + Mod-10 Check Digit + Scale 20–29 Parser
// ============================================================================
const EAN13_L_CODES = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
] as const;

const EAN13_G_CODES = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111',
] as const;

const EAN13_R_CODES = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100',
] as const;

const EAN13_FIRST_DIGIT_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
] as const;

export function computeEan13CheckDigit(digits12: string): number {
  const clean = digits12.replace(/\D/g, '').slice(0, 12).padStart(12, '0');
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(clean[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidEan13(code: string): boolean {
  const clean = code.trim();
  if (!/^\d{13}$/.test(clean)) return false;
  return computeEan13CheckDigit(clean.slice(0, 12)) === Number(clean[12]);
}

export function generateAlgerianEan13(seedNumeric: string | number): string {
  const digits = String(seedNumeric).replace(/\D/g, '').slice(-9).padStart(9, '0');
  const body12 = `613${digits}`; // 613 = GS1 Algeria country prefix
  return `${body12}${computeEan13CheckDigit(body12)}`;
}

function binaryPatternToBars(bitPattern: string, startOffset = 4): { bars: BarcodeBar[]; totalWidth: number } {
  const bars: BarcodeBar[] = [];
  let i = 0;
  while (i < bitPattern.length) {
    if (bitPattern[i] === '1') {
      let w = 0;
      while (i + w < bitPattern.length && bitPattern[i + w] === '1') {
        w++;
      }
      bars.push({ x: startOffset + i, w });
      i += w;
    } else {
      i++;
    }
  }
  return { bars, totalWidth: startOffset * 2 + bitPattern.length };
}

export function encodeEan13(code: string): EncodedBarcode | null {
  const digits = code.replace(/\D/g, '');
  let full13 = '';
  let valid = true;

  if (digits.length === 12) {
    full13 = `${digits}${computeEan13CheckDigit(digits)}`;
  } else if (digits.length === 13) {
    full13 = digits;
    valid = isValidEan13(digits);
  } else {
    return null;
  }

  const firstDigit = Number(full13[0]);
  const parityPattern = EAN13_FIRST_DIGIT_PARITY[firstDigit];
  let bits = '101'; // Left guard

  for (let i = 1; i <= 6; i++) {
    const d = Number(full13[i]);
    const p = parityPattern[i - 1];
    bits += p === 'L' ? EAN13_L_CODES[d] : EAN13_G_CODES[d];
  }

  bits += '01010'; // Center guard

  for (let i = 7; i <= 12; i++) {
    const d = Number(full13[i]);
    bits += EAN13_R_CODES[d];
  }

  bits += '101'; // Right guard
  const { bars, totalWidth } = binaryPatternToBars(bits, 6);
  return {
    format: 'ean13',
    normalizedValue: full13,
    bars,
    totalWidth,
    isValidCheckDigit: valid,
  };
}

/**
 * Parses GS1 in-store variable-measure EAN-13 scale barcodes:
 * - Prefix 20..24: PP CCCCC WWWWW C -> weight in grams (WWWWW / 1000 kg)
 * - Prefix 25..29: PP CCCCC PPPPP C -> embedded price in DZD (PPPPP / 100 or whole DA depending on terminal; defaults to DZD * 100 centimes)
 */
export function parseScaleBarcode(code: string): ScaleBarcodeData | null {
  const clean = code.trim();
  if (!/^\d{13}$/.test(clean)) return null;
  const prefix = Number(clean.slice(0, 2));
  if (prefix < 20 || prefix > 29) return null;
  if (!isValidEan13(clean)) return null;

  const pluCode = clean.slice(2, 7);
  const valueDigits = Number(clean.slice(7, 12));
  if (prefix <= 24) {
    const weightKg = Number((valueDigits / 1000).toFixed(3));
    return {
      raw: clean,
      pluCode,
      mode: 'weight_kg',
      weightKg,
    };
  }
  return {
    raw: clean,
    pluCode,
    mode: 'price_centimes',
    priceCentimes: valueDigits * 100,
  };
}

// ============================================================================
// 3. Code-128 Auto (Code Set B / Code Set C) Full ISO/IEC 15417 Encoder
// ============================================================================
const CODE128_PATTERNS: readonly string[] = [
  '11011001100', '11001101100', '11001100110', '10010011000', '10010001100',
  '10001001100', '10011001000', '10011000100', '10001100100', '11001001000',
  '11001000100', '11000100100', '10110011100', '10011011100', '10011001110',
  '10111001100', '10011101100', '10011100110', '11001110010', '11001011100',
  '11001001110', '11011100100', '11001110100', '11101101110', '11101001100',
  '11100101100', '11100100110', '11101100100', '11100110100', '11100110010',
  '11011011000', '11011000110', '11000110110', '10100011000', '10001011000',
  '10001000110', '10110001000', '10001101000', '10001100010', '11010001000',
  '11000101000', '11000100010', '10110111000', '10110001110', '10001101110',
  '10111011000', '10111000110', '10001110110', '11101110110', '11010001110',
  '11000101110', '11011101000', '11011100010', '11011101110', '11101011000',
  '11101000110', '11100010110', '11101101000', '11101100010', '11100011010',
  '11101111010', '11001000010', '11110001010', '10100110000', '10100001100',
  '10010110000', '10010000110', '10000101100', '10000100110', '10110010000',
  '10110000100', '10011010000', '10011000010', '10000110100', '10000110010',
  '11000010010', '11001010000', '11110111010', '11000010100', '10001111010',
  '10100111100', '10010111100', '10010011110', '10111100100', '10011110100',
  '10011110010', '11110100100', '11110010100', '11110010010', '11011011110',
  '11011110110', '11110110110', '10101111000', '10100011110', '10001011110',
  '10111101000', '10111100010', '11110101000', '11110100010', '10111011110',
  '10111101110', '11101011110', '11110101110', '11010000100', '11010010000',
  '11010011100', '1100011101011', // 106 = STOP
];

const CODE128_CODE_C = 99;
const CODE128_CODE_B = 100;
const CODE128_START_B = 104;
const CODE128_START_C = 105;
const CODE128_STOP = 106;

export function encodeCode128(input: string): EncodedBarcode {
  const sanitized = (input || '000000')
    .replace(/[^\x20-\x7E]/g, '')
    .trim() || '000000';

  const codes: number[] = [];
  let i = 0;

  const hasLeadingPairs = /^\d{4,}/.test(sanitized);
  let mode: 'B' | 'C' = hasLeadingPairs ? 'C' : 'B';
  codes.push(mode === 'C' ? CODE128_START_C : CODE128_START_B);

  while (i < sanitized.length) {
    if (mode === 'C') {
      if (i + 1 < sanitized.length && /^\d\d/.test(sanitized.slice(i, i + 2))) {
        codes.push(Number(sanitized.slice(i, i + 2)));
        i += 2;
      } else {
        codes.push(CODE128_CODE_B);
        mode = 'B';
      }
    } else {
      // Switch to Code C if >= 4 digits remain ahead
      const remainingDigitsMatch = sanitized.slice(i).match(/^\d+/);
      if (remainingDigitsMatch && remainingDigitsMatch[0].length >= 4) {
        codes.push(CODE128_CODE_C);
        mode = 'C';
      } else {
        const ch = sanitized.charCodeAt(i);
        const val = Math.max(0, Math.min(94, ch - 32));
        codes.push(val);
        i += 1;
      }
    }
  }

  let checksum = codes[0];
  for (let idx = 1; idx < codes.length; idx++) {
    checksum += codes[idx] * idx;
  }
  codes.push(checksum % 103);
  codes.push(CODE128_STOP);

  const bitPattern = codes.map((c) => CODE128_PATTERNS[c] || CODE128_PATTERNS[0]).join('');
  const { bars, totalWidth } = binaryPatternToBars(bitPattern, 8);
  return {
    format: 'code128',
    normalizedValue: sanitized,
    bars,
    totalWidth,
    isValidCheckDigit: true,
  };
}

export function encodeAutoBarcode(
  code: string,
  preferredFormat: AutoBarcodeFormat = 'auto'
): EncodedBarcode {
  const trimmed = (code || '').trim();
  if (preferredFormat === 'ean13') {
    const ean = encodeEan13(trimmed);
    if (ean) return ean;
  }
  if (preferredFormat === 'auto' && /^\d{13}$/.test(trimmed) && isValidEan13(trimmed)) {
    const ean = encodeEan13(trimmed);
    if (ean) return ean;
  }
  return encodeCode128(trimmed);
}

// ============================================================================
// 4. Token & UID Parsing + Server HMAC Signing/Verification Helpers
// ============================================================================
export function isRfidOrNfcHexUid(raw: string): boolean {
  const clean = raw.trim().replace(/[:\-\s]/g, '');
  return /^[0-9a-fA-F]{8,24}$/.test(clean) && !/^\d{8,14}$/.test(clean);
}

export function normalizeUid(raw: string): string {
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F:\-\s]{8,32}$/.test(trimmed) && /[a-fA-F]/.test(trimmed)) {
    return trimmed.replace(/[:\-\s]/g, '').toUpperCase();
  }
  if (trimmed.includes(':')) return trimmed;
  return trimmed;
}

export function parseAtriumToken(raw: string): ParsedAutoIdToken {
  const trimmed = (raw || '').trim();
  if (trimmed.startsWith('ATR:V1:')) {
    const parts = trimmed.split(':');
    const b64 = parts[2] || '';
    const sig = parts[3] || '';
    try {
      const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
      const mod = padded.length % 4;
      const norm = mod === 0 ? padded : padded + '='.repeat(4 - mod);
      const jsonStr =
        typeof atob === 'function'
          ? decodeURIComponent(escape(atob(norm)))
          : Buffer.from(norm, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonStr);
      return {
        raw: trimmed,
        format: 'atrium_v1_signed',
        tokenType: parsed.t,
        businessId: parsed.b,
        entityId: parsed.e,
        subjectId: parsed.s,
        issuedAt: parsed.iat,
        expiresAt: parsed.exp,
        signature: sig,
      };
    } catch {
      return { raw: trimmed, format: 'atrium_v1_signed', signature: sig };
    }
  }

  if (trimmed.startsWith('ATRIUM:MEM:')) {
    const parts = trimmed.split(':');
    return {
      raw: trimmed,
      format: 'atrium_legacy_mem',
      tokenType: 'client',
      businessId: parts[2] || undefined,
      entityId: parts[3] || undefined,
      subjectId: parts[4] || undefined,
    };
  }

  if (trimmed.startsWith('ATRIUM:CLI:')) {
    const parts = trimmed.split(':');
    return {
      raw: trimmed,
      format: 'atrium_client',
      tokenType: 'client',
      vertical: parts[2] || undefined,
      entityId: parts[3] || undefined,
      businessId: parts[4] || undefined,
    };
  }

  const scale = parseScaleBarcode(trimmed);
  if (scale) {
    return {
      raw: trimmed,
      format: 'scale_ean13',
      tokenType: 'product',
      entityId: scale.pluCode,
      scaleData: scale,
    };
  }

  if (isValidEan13(trimmed)) {
    return {
      raw: trimmed,
      format: 'ean13',
      tokenType: 'product',
      entityId: trimmed,
    };
  }

  if (isRfidOrNfcHexUid(trimmed)) {
    return {
      raw: normalizeUid(trimmed),
      format: 'rfid_hex',
      entityId: normalizeUid(trimmed),
    };
  }

  return {
    raw: trimmed,
    format: 'code128',
    entityId: trimmed,
  };
}

export function buildClientQrPassPayload(params: {
  vertical: string;
  clientId: string;
  businessId: string;
  existingToken?: string;
}): string {
  if (params.existingToken && params.existingToken.trim().length > 0) {
    return params.existingToken.trim();
  }
  return `ATRIUM:CLI:${params.vertical}:${params.clientId}:${params.businessId.slice(0, 8)}`;
}

export async function signAutoIdWithServer(params: {
  tokenType: 'client' | 'product' | 'lot' | 'parcel' | 'rx' | 'cert' | 'inv' | 'asset' | 'staff';
  businessId: string;
  entityId: string;
  subjectId?: string;
  ttlSeconds?: number;
  accessToken?: string;
}): Promise<{ ok: boolean; token?: string; signature?: string; error?: string }> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.accessToken) headers.Authorization = `Bearer ${params.accessToken}`;
    const res = await fetch('/api/autoid/sign', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tokenType: params.tokenType,
        businessId: params.businessId,
        entityId: params.entityId,
        subjectId: params.subjectId,
        ttlSeconds: params.ttlSeconds,
      }),
    });
    const data = await res.json();
    return data;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Sign failed' };
  }
}

export async function verifyAutoIdWithServer(token: string): Promise<{
  ok: boolean;
  valid: boolean;
  expired: boolean;
  reason?: string;
}> {
  try {
    const res = await fetch('/api/autoid/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    return await res.json();
  } catch {
    return { ok: false, valid: false, expired: false, reason: 'NETWORK_ERROR' };
  }
}
