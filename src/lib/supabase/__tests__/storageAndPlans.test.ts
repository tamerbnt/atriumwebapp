import { describe, it, expect } from 'vitest';
import {
  validateFileForBucket,
  validateFileContentForBucket,
} from '../services/storageService';
import { mapMembershipPlanFromDb } from '../services/memberService';

describe('storageService.validateFileForBucket', () => {
  it('accepts valid expense receipts under 5 MB', () => {
    expect(
      validateFileForBucket('expense-receipts', {
        name: 'ticket.pdf',
        type: 'application/pdf',
        size: 1024 * 500,
      })
    ).toEqual({ valid: true });
  });

  it('rejects empty (0 byte) or oversized files', () => {
    const emptyRes = validateFileForBucket('expense-receipts', {
      name: 'empty.png',
      type: 'image/png',
      size: 0,
    });
    expect(emptyRes.valid).toBe(false);

    const hugeRes = validateFileForBucket('expense-receipts', {
      name: 'huge.pdf',
      type: 'application/pdf',
      size: 6 * 1024 * 1024,
    });
    expect(hugeRes.valid).toBe(false);
  });

  it('rejects disallowed executable/archive formats and spoofed MIME+extension mismatches', () => {
    const exeRes = validateFileForBucket('bat-deliverables', {
      name: 'payload.exe',
      type: 'application/octet-stream',
      size: 2048,
    });
    expect(exeRes.valid).toBe(false);

    // Spoofed executable disguised with allowed MIME must fail extension check
    const spoofedMimeRes = validateFileForBucket('expense-receipts', {
      name: 'trojan.exe',
      type: 'application/pdf',
      size: 2048,
    });
    expect(spoofedMimeRes.valid).toBe(false);

    // Allowed extension with disallowed MIME must fail MIME check
    const badMimeRes = validateFileForBucket('expense-receipts', {
      name: 'fake.pdf',
      type: 'application/x-msdownload',
      size: 2048,
    });
    expect(badMimeRes.valid).toBe(false);

    // Empty browser MIME is only permitted for .ai and .eps
    const aiRes = validateFileForBucket('bat-deliverables', {
      name: 'pack.ai',
      type: '',
      size: 2048,
    });
    expect(aiRes).toEqual({ valid: true });

    const emptyMimePdf = validateFileForBucket('expense-receipts', {
      name: 'receipt.pdf',
      type: '',
      size: 2048,
    });
    expect(emptyMimePdf.valid).toBe(false);
  });

  it('enforces binary magic-byte headers and blocks SVG XSS payloads', async () => {
    const validPdf = new File(['%PDF-1.7 test'], 'receipt.pdf', { type: 'application/pdf' });
    expect(await validateFileContentForBucket('expense-receipts', validPdf)).toEqual({ valid: true });

    const spoofedPdf = new File(['MZ\x90\x00not a pdf'], 'receipt.pdf', {
      type: 'application/pdf',
    });
    const spoofPdfRes = await validateFileContentForBucket('expense-receipts', spoofedPdf);
    expect(spoofPdfRes.valid).toBe(false);

    const validPng = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])],
      'proof.png',
      { type: 'image/png' }
    );
    expect(await validateFileContentForBucket('expense-receipts', validPng)).toEqual({ valid: true });

    const xssSvg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>fetch(1)</script></svg>'],
      'logo.svg',
      { type: 'image/svg+xml' }
    );
    const xssRes = await validateFileContentForBucket('bat-deliverables', xssSvg);
    expect(xssRes.valid).toBe(false);

    const cleanSvg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'],
      'logo.svg',
      { type: 'image/svg+xml' }
    );
    expect(await validateFileContentForBucket('bat-deliverables', cleanSvg)).toEqual({ valid: true });
  });
});

describe('memberService.mapMembershipPlanFromDb', () => {
  it('preserves null totalSessions and durationDays without name-substring heuristics', () => {
    const mapped = mapMembershipPlanFromDb({
      id: 'plan_carnet',
      account_id: 'acc_tenant_1',
      business_id: 'biz_1',
      branch_id: 'br_1',
      name: 'Carnet 10 Séances Libre',
      description: '',
      duration_days: null,
      total_sessions: null,
      price_dzd: 8500,
      currency: 'DZD',
      is_active: true,
      session_quota: 0,
      version: 2,
    });

    expect(mapped.durationDays).toBeNull();
    expect(mapped.totalSessions).toBeNull();
    expect(mapped.price).toEqual({ amount: 8500, currency: 'DZD' });
    expect(mapped.version).toBe(2);
  });

  it('parses explicit numeric durationDays and totalSessions accurately', () => {
    const mapped = mapMembershipPlanFromDb({
      id: 'plan_trim',
      account_id: 'acc_tenant_1',
      business_id: 'biz_1',
      branch_id: 'br_1',
      name: 'Abonnement Trimestriel',
      duration_days: 90,
      total_sessions: 36,
      price_dzd: 18000,
      currency: 'DZD',
      is_active: true,
      session_quota: 3,
    });

    expect(mapped.durationDays).toBe(90);
    expect(mapped.totalSessions).toBe(36);
    expect(mapped.sessionsPerWeek).toBe(3);
  });
});
