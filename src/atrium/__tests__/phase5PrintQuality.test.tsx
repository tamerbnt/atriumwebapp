import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  return {
    ...actual,
    createPortal: (node: React.ReactNode) => node,
  };
});

import { setLanguageAction } from '../../services/store';
import { PrintSheetModal } from '../../components/modals/PrintSheetModal';
import { UnifiedInvoicePrintModal } from '../../components/common/invoicing/UnifiedInvoicePrintModal';
import { PayslipPrintModal } from '../../components/common/staff/PayslipPrintModal';
import { buildBiReportPrintHtml } from '../../utils/biKpiRegistry';
import { downloadCsvSafe } from '../../components/ui/kinetic/branchUtils';
import { evaluateLicenseEntitlement } from '../../lib/supabase/services/licenseService';
import type { StaffPayrollSlipRecord, UnifiedDocument } from '../../types/index';

describe('Phase 5 Section 10 & 11 — Security, Entitlements & Print Quality', () => {
  beforeEach(() => {
    setLanguageAction('fr');
  });

  it('renders PrintSheetModal cleanly in A4 and 80mm formats with RTL Arabic & watermark', () => {
    const a4Html = renderToStaticMarkup(
      <PrintSheetModal
        isOpen={true}
        onClose={() => {}}
        language="ar"
        format="a4"
        title="كشف مالي"
        pages={[
          {
            id: 'page_1',
            title: 'تقرير المبيعات',
            watermarkText: 'DUPLICATA',
            tableHeaders: ['البند', 'المبلغ'],
            tableRows: [
              ['خدمة 1', '12 000 دج'],
              ['خدمة 2', '8 500 دج'],
            ],
            footerNote: 'وثيقة رسمية',
          },
        ]}
      />
    );

    expect(a4Html).toContain('dir="rtl"');
    expect(a4Html).toContain('max-w-[820px]');
    expect(a4Html).toContain('print-format-a4');
    expect(a4Html).toContain('DUPLICATA');
    expect(a4Html).toContain('12 000 دج');

    const thermalHtml = renderToStaticMarkup(
      <PrintSheetModal
        isOpen={true}
        onClose={() => {}}
        language="fr"
        format="80mm"
        title="Ticket 80mm"
        pages={[
          {
            id: 'page_80',
            title: 'Reçu Caisse',
            sections: [{ rows: [{ label: 'Total', value: '1 500 DA' }] }],
          },
        ]}
      />
    );

    expect(thermalHtml).toContain('dir="ltr"');
    expect(thermalHtml).toContain('max-w-[380px]');
    expect(thermalHtml).toContain('print-format-80mm');
    expect(thermalHtml).not.toContain('print:max-w-none');
    expect(thermalHtml).toContain('1 500 DA');
  });

  it('renders UnifiedInvoicePrintModal with missing fiscal headers as dash, FR+AR totals in words, and 80mm mode', () => {
    setLanguageAction('ar');
    const doc: UnifiedDocument = {
      id: 'udoc_print_p5',
      accountId: 'acc_test',
      businessId: 'biz_1',
      branchId: 'br_1',
      sourceVertical: 'pos_inventory',
      docType: 'facture',
      draftNumber: 'DRAFT-FAC-99',
      docNumber: 'FAC-2026-0099',
      fiscalYear: 2026,
      status: 'Issued',
      partyName: 'SARL Atlas Distribution',
      docDate: '2026-11-28',
      paymentMethod: 'cash',
      paymentTerms: 'Comptant',
      currency: 'DZD',
      fxRate: 1,
      fxRateDate: '2026-11-28',
      timbreBasis: 'exempt',
      items: [
        {
          id: 'item_1',
          description: 'Scanner Thermique',
          isService: false,
          quantity: 2,
          unit: 'u',
          unitPriceHt: 10000,
          tvaPercent: 19,
          discountPercent: 0,
          totalHtCentimes: 2000000,
          totalTvaCentimes: 380000,
          totalTtcCentimes: 2380000,
        },
      ],
      tvaBreakdown: [{ ratePercent: 19, baseHtCentimes: 2000000, tvaCentimes: 380000 }],
      totalHtRawCentimes: 2000000,
      generalDiscountPercent: 0,
      totalHtFinalCentimes: 2000000,
      totalTvaCentimes: 380000,
      timbreFiscalCentimes: 23800,
      totalTtcCentimes: 2380000,
      guaranteeRetentionPercent: 0,
      guaranteeRetentionCentimes: 0,
      netToPayCentimes: 2403800,
      paidCentimes: 0,
      balanceDueCentimes: 2403800,
      fiscalHeaderSnapshot: { companyName: '' },
      totalsInWordsFr: 'Vingt-quatre mille trente-huit dinars',
      totalsInWordsAr: 'أربعة وعشرون ألفاً وثمانية وثلاثون ديناراً',
      includeStampSignature: true,
      printedCount: 0,
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    };

    const a4Html = renderToStaticMarkup(
      <UnifiedInvoicePrintModal isOpen={true} onClose={() => {}} document={doc} defaultFormat="a4" />
    );
    expect(a4Html).toContain('dir="rtl"');
    expect(a4Html).toContain('FAC-2026-0099');
    expect(a4Html).toContain('Vingt-quatre mille trente-huit dinars');
    expect(a4Html).toContain('أربعة وعشرون ألفاً وثمانية وثلاثون ديناراً');
    expect(a4Html).toContain('—');

    const receipt80Html = renderToStaticMarkup(
      <UnifiedInvoicePrintModal isOpen={true} onClose={() => {}} document={doc} defaultFormat="80mm" />
    );
    expect(receipt80Html).toContain('max-w-[320px]');
    expect(receipt80Html).toContain('NET A PAYER');
  });

  it('renders PayslipPrintModal safely with fallback dashes when NIF/RC/NSS are absent', () => {
    const slip: StaffPayrollSlipRecord = {
      id: 'slip_p5_1',
      payrollRunId: 'run_p5_1',
      staffId: 'stf_1',
      staffFullName: 'Karim Mansouri',
      matricule: 'MAT-042',
      role: 'Technicien',
      periodMonth: 11,
      periodYear: 2026,
      periodLabel: 'Novembre 2026',
      baseSalary: 60000,
      standardDays: 22,
      workedDays: 22,
      actualBaseSalary: 60000,
      primesCotisables: [],
      salaireBrutCotisable: 60000,
      cnasSalarial: 5400,
      cnasPatronal: 15600,
      salaireBrutImposable: 54600,
      irgTax: 8200,
      primesNonImposables: [],
      acomptesDeduits: 0,
      autresRetenues: 0,
      netAPayer: 46400,
      paymentMethod: 'cash',
      isPaid: true,
      receiptNumber: 'BP-2026-11-042',
    };

    const html = renderToStaticMarkup(
      <PayslipPrintModal
        isOpen={true}
        onClose={() => {}}
        slip={slip}
        businessName=""
        businessAddress=""
        language="fr"
      />
    );

    const plainHtml = html.replace(/<\/?bdi>/g, '');
    expect(plainHtml).toContain('NIF : —');
    expect(plainHtml).toContain('RC : —');
    expect(html).toContain('BP-2026-11-042');
    expect(html).toContain('Karim Mansouri');
    expect(html).toContain('Barèmes non vérifiés');
    expect(html).toContain('Base héritée');

    // Bilingual EN + AR RTL + dynamic rateSnapshot percentages
    const customRateSlip: StaffPayrollSlipRecord = {
      ...slip,
      paymentMethod: 'ccp',
      rateBasis: 'versioned',
      rateSnapshot: {
        id: 'rate_test',
        versionCode: 'TEST-2026',
        cnasSalarialRate: 0.085,
        cnasPatronalRate: 0.255,
        verificationStatus: 'unverified',
        roundingMode: 'half_away_from_zero',
        roundingModeVerified: false,
      } as any,
    };

    const enHtml = renderToStaticMarkup(
      <PayslipPrintModal
        isOpen={true}
        onClose={() => {}}
        slip={customRateSlip}
        businessName="Atlas Gym"
        businessAddress="Alger"
        language="en"
      />
    );
    expect(enHtml).toContain('dir="ltr"');
    expect(enHtml).toContain('Payslip');
    expect(enHtml).toContain('CCP Postal Transfer');
    expect(enHtml).toContain('8.5 %');
    expect(enHtml).toContain('25.5%');
    expect(enHtml).toContain('Rates not verified');
    expect(enHtml).toContain('Algerian dinars');

    const arHtml = renderToStaticMarkup(
      <PayslipPrintModal
        isOpen={true}
        onClose={() => {}}
        slip={customRateSlip}
        businessName="Atlas Gym"
        businessAddress="الجزائر"
        language="ar"
      />
    );
    expect(arHtml).toContain('dir="rtl"');
    expect(arHtml).toContain('كشف الراتب');
    expect(arHtml).toContain('تحويل بريدي CCP');
    expect(arHtml).toContain('8.5 %');
    expect(arHtml).toContain('25.5%');
    expect(arHtml).toContain('المعدلات غير موثقة');
    expect(arHtml).toContain('دينار جزائري');
  });

  it('escapes HTML/script XSS payloads and applies lang/dir in buildBiReportPrintHtml', () => {
    const html = buildBiReportPrintHtml({
      businessName: 'Atrium <script>alert(1)</script>',
      reportTitle: 'Monthly "BI" & <Report>',
      bounds: {
        periodStart: '2026-11-01',
        periodEnd: '2026-11-30',
        previousPeriodStart: '2026-10-01',
        previousPeriodEnd: '2026-10-31',
        startMs: Date.parse('2026-11-01T00:00:00Z'),
        endMs: Date.parse('2026-11-30T23:59:59Z'),
        prevStartMs: Date.parse('2026-10-01T00:00:00Z'),
        prevEndMs: Date.parse('2026-10-31T23:59:59Z'),
      },
      evaluations: [],
      agingBuckets: [],
      branchComparison: [],
      language: 'ar',
    });

    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Monthly &quot;BI&quot; &amp; &lt;Report&gt;');
  });

  it('enforces multi-page table pagination and physical Auto-ID label/card rules in src/index.css @media print', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('@media print');
    expect(css).toContain('display: table-header-group !important;');
    expect(css).toContain('display: table-footer-group !important;');
    expect(css).toContain('break-inside: avoid !important;');
    expect(css).toContain('@page a4');
    expect(css).toContain('.print-format-80mm');
    expect(css).toContain('.print-format-cr80');
    expect(css).toContain('.print-format-40x25');
    expect(css).toContain('.print-format-50x30');
    expect(css).toContain('.print-format-100x150');
  });

  it('renders PrintSheetModal Auto-ID QR, Code-128 barcode, and PNG/SVG/Share toolbar when verification metadata is supplied', () => {
    const html = renderToStaticMarkup(
      <PrintSheetModal
        isOpen={true}
        onClose={() => {}}
        language="fr"
        format="a4"
        title="Quittance Certifiée"
        pages={[
          {
            id: 'page_autoid',
            title: 'Quittance N° QT-2026-01',
            qrValue: 'https://erp.atrium.dz/?verify=ATRIUM%3AINV%3AQT-2026-01',
            verifyUrl: 'https://erp.atrium.dz/?verify=ATRIUM%3AINV%3AQT-2026-01',
            barcodeValue: 'QT-2026-01',
            barcodeFormat: 'code128',
            sections: [{ rows: [{ label: 'Total', value: '25 000 DA' }] }],
          },
        ]}
      />
    );
    expect(html).toContain('[CODE128]');
    expect(html).toContain('QT-2026-01');
    expect(html).toContain('PNG');
    expect(html).toContain('SVG');
    expect(html).toContain('Partager');
  });

  it('neutralizes CSV formula-injection payloads in downloadCsvSafe and enforces license limits cleanly', () => {
    let capturedCsv = '';
    const origBlob = globalThis.Blob;
    const origUrl = globalThis.URL;
    const origDoc = globalThis.document;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).Blob = class MockBlob {
        constructor(parts: BlobPart[]) {
          capturedCsv = String(parts[0] || '');
        }
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).URL = {
        createObjectURL: () => 'blob:mock',
        revokeObjectURL: () => {},
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).document = {
        body: {
          appendChild: () => {},
          removeChild: () => {},
        },
        createElement: () => ({
          setAttribute: () => {},
          style: { display: '' },
          click: () => {},
        }),
      };

      downloadCsvSafe('test.csv', ['Name', 'Formula'], [['=CMD|"/C calc"!A0', '+1+1']]);
    } finally {
      globalThis.Blob = origBlob;
      globalThis.URL = origUrl;
      globalThis.document = origDoc;
    }

    expect(capturedCsv).toContain("'=CMD|");
    expect(capturedCsv).toContain("'+1+1");

    const allowed = evaluateLicenseEntitlement(
      {
        status: 'active',
        is_lifetime: true,
        subscription_plans: {
          name: 'Starter',
          tier_rank: 1,
          max_businesses: 1,
          max_branches: 2,
          max_devices: 2,
          max_staff: 10,
          cross_branch_reports: false,
          shared_members: false,
        },
      },
      'branches',
      1
    );
    expect(allowed.allowed).toBe(true);
    expect(allowed.reason).toBe('OK');

    const blocked = evaluateLicenseEntitlement(
      {
        status: 'active',
        is_lifetime: true,
        subscription_plans: {
          name: 'Starter',
          tier_rank: 1,
          max_businesses: 1,
          max_branches: 2,
          max_devices: 2,
          max_staff: 10,
          cross_branch_reports: false,
          shared_members: false,
        },
      },
      'branches',
      2
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe('LIMIT_REACHED');

    const expired = evaluateLicenseEntitlement(
      {
        status: 'trial',
        is_lifetime: false,
        trial_ends_at: '2020-01-01T00:00:00Z',
        subscription_plans: {
          name: 'Free Trial',
          tier_rank: 0,
          max_businesses: 1,
          max_branches: 1,
          max_devices: 1,
          max_staff: 3,
        },
      },
      'businesses',
      0,
      Date.parse('2026-11-28T00:00:00Z')
    );
    expect(expired.allowed).toBe(false);
    expect(expired.reason).toBe('TRIAL_EXPIRED');
  });
});
