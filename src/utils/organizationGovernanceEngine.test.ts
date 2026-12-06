import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORY_GOVERNANCE_BLUEPRINTS,
  CORE_DOCUMENT_TEMPLATE_CATALOG,
  CORE_NUMBERING_SERIES_BLUEPRINTS,
  allocateSeriesNumber,
  buildDefaultNumberingSeriesForBusiness,
  buildPlatformDefaultTemplates,
  computeFiscalYearForDate,
  computeSeriesPeriodKey,
  createDefaultFiscalCalendar,
  evaluateFiscalDatePolicy,
  formatDocumentNumberPattern,
  formatLegalIdsSummaryLines,
  getCategoryGovernanceBlueprint,
  isTaxRegimeExonere,
  isTaxRegimeIfu,
  resolveEffectivePrintTemplate,
  resolveEffectiveTaxRate,
  resolveNextSeriesPreview,
} from './organizationGovernanceEngine';
import type { BusinessCategory, FiscalProfile, PlatformPrintTemplate } from '../types/index';

const ALL_16_CATEGORIES: BusinessCategory[] = [
  'membership_session',
  'appointment_service',
  'pos_inventory',
  'project_milestone',
  'rental_booking',
  'education_cohort',
  'freelance_solo',
  'trading_commercial',
  'medical_clinic',
  'auto_garage',
  'real_estate',
  'manufacturing_production',
  'legal_accounting',
  'logistics_delivery',
  'construction_contractor',
  'agriculture_farming',
];

test('covers all 16 business categories with blueprints, 28 core series, and vertical seeds', () => {
  assert.equal(CORE_NUMBERING_SERIES_BLUEPRINTS.length, 28);
  assert.equal(CORE_DOCUMENT_TEMPLATE_CATALOG.length, 14);

  for (const cat of ALL_16_CATEGORIES) {
    const bp = getCategoryGovernanceBlueprint(cat);
    assert.equal(bp.category, cat);
    assert.ok(bp.recommendedLegalIds.length >= 3, `missing legal IDs for ${cat}`);
    assert.ok(bp.verticalSeries.length >= 2, `missing vertical series for ${cat}`);
    assert.ok(bp.verticalTemplates.length >= 1, `missing vertical templates for ${cat}`);
    assert.ok(bp.attachmentEntities.length >= 1, `missing attachment entities for ${cat}`);

    const series = buildDefaultNumberingSeriesForBusiness({
      businessId: `biz_${cat}`,
      category: cat,
    });
    assert.equal(
      series.length,
      28 + bp.verticalSeries.length,
      `expected 28 core + ${bp.verticalSeries.length} vertical series for ${cat}`
    );

    const templates = buildPlatformDefaultTemplates({
      accountId: 'acc_1',
      businessId: `biz_${cat}`,
      category: cat,
    });
    assert.equal(templates.length, 14 + bp.verticalTemplates.length);
  }
});

test('formats pattern tokens and enforces reset cadences (annual, fiscal_year, monthly, never)', () => {
  const fiscalCal = {
    ...createDefaultFiscalCalendar(),
    fiscalStartMonth: 4,
    fiscalStartDay: 1,
    fiscalYearNaming: 'opening_year' as const,
  };

  assert.equal(computeFiscalYearForDate('2026-03-31', fiscalCal), 2025);
  assert.equal(computeFiscalYearForDate('2026-04-01', fiscalCal), 2026);
  assert.equal(computeSeriesPeriodKey('fiscal_year', '2026-03-31', fiscalCal), 'FY-2025');
  assert.equal(computeSeriesPeriodKey('monthly', '2026-11-18', fiscalCal), '2026-11');
  assert.equal(computeSeriesPeriodKey('never', '2026-11-18', fiscalCal), 'ALL');

  const rendered = formatDocumentNumberPattern({
    pattern: '{prefix}-{branch}-{yy}{month}-{number:4}',
    prefix: 'fac',
    digits: 5,
    seqNumber: 42,
    docDate: '2026-11-05',
    branchCode: 'ALG-01',
  });
  assert.equal(rendered, 'FAC-ALG-01-2611-0042');

  const baseSeries = buildDefaultNumberingSeriesForBusiness({
    businessId: 'biz_num',
    category: 'trading_commercial',
  });
  const first = allocateSeriesNumber(baseSeries, 'facture', {
    businessId: 'biz_num',
    docDate: '2026-12-20',
  });
  assert.equal(first.seqNumber, 1);
  assert.equal(first.formattedNumber, 'F-2026-00001');

  const second = allocateSeriesNumber(first.updatedSeriesList, 'facture', {
    businessId: 'biz_num',
    docDate: '2026-12-28',
  });
  assert.equal(second.seqNumber, 2);
  assert.equal(second.formattedNumber, 'F-2026-00002');

  // Next year resets annual cadence back to 1
  const preview2027 = resolveNextSeriesPreview(
    second.updatedSeriesList.find((s) => s.docTypeKey === 'facture')!,
    '2027-01-03'
  );
  assert.equal(preview2027, 'F-2027-00001');

  const nextYear = allocateSeriesNumber(second.updatedSeriesList, 'facture', {
    businessId: 'biz_num',
    docDate: '2027-01-03',
  });
  assert.equal(nextYear.seqNumber, 1);
  assert.equal(nextYear.formattedNumber, 'F-2027-00001');
});

test('IFU and Exonere tax regimes force 0% TVA and filter TVA column on defaults', () => {
  const ifuProfile: FiscalProfile = { taxRegime: 'ifu', ifu: '198816001122334' };
  const reelProfile: FiscalProfile = { taxRegime: 'reel', rc: '16/00-123456B20', nif: '002016001234567' };
  const exoProfile: FiscalProfile = { taxRegime: 'exonere', licenseNumber: 'CNOM-16-4410' };

  assert.equal(isTaxRegimeIfu(ifuProfile), true);
  assert.equal(isTaxRegimeExonere(exoProfile), true);
  assert.equal(resolveEffectiveTaxRate(19, ifuProfile), 0);
  assert.equal(resolveEffectiveTaxRate(9, exoProfile), 0);
  assert.equal(resolveEffectiveTaxRate(19, reelProfile), 19);

  const ifuTemplates = buildPlatformDefaultTemplates({
    accountId: 'acc_1',
    businessId: 'biz_ifu',
    category: 'freelance_solo',
    fiscalProfile: ifuProfile,
    language: 'fr',
  });
  const invoiceTpl = ifuTemplates.find((t) => t.docTypeKey === 'facture')!;
  assert.ok(!invoiceTpl.visibleColumns?.includes('tva'));
  assert.equal(invoiceTpl.showTimbreFiscal, true);
  assert.match(invoiceTpl.footerNote || '', /IFU/);
});

test('evaluateFiscalDatePolicy returns non-blocking warnings for soft_closed, hard_closed, and future_limit', () => {
  const config = {
    fiscalCalendar: {
      fiscalStartMonth: 1,
      fiscalStartDay: 1,
      fiscalYearNaming: 'opening_year' as const,
      softClosedUntil: '2026-06-30',
      hardClosedUntil: '2025-12-31',
      maxFutureDays: 30,
    },
    accountingPeriodClosedMonths: ['2026-07'],
  };

  const hard = evaluateFiscalDatePolicy('2025-11-15', config, 'en', '2026-10-01');
  assert.equal(hard.severity, 'hard_closed');
  assert.equal(hard.code, 'HARD_CLOSED_WARNING');
  assert.ok(hard.message.length > 0);

  const soft = evaluateFiscalDatePolicy('2026-05-10', config, 'fr', '2026-10-01');
  assert.equal(soft.severity, 'soft_closed');
  assert.equal(soft.code, 'SOFT_CLOSED_WARNING');

  const closedMonth = evaluateFiscalDatePolicy('2026-07-12', config, 'fr', '2026-10-01');
  assert.equal(closedMonth.severity, 'soft_closed');

  const future = evaluateFiscalDatePolicy('2026-12-15', config, 'en', '2026-10-01');
  assert.equal(future.severity, 'future_limit');
  assert.equal(future.code, 'FUTURE_DATE_WARNING');

  const ok = evaluateFiscalDatePolicy('2026-10-05', config, 'fr', '2026-10-01');
  assert.equal(ok.severity, 'ok');
  assert.equal(ok.code, 'OK');
});

test('resolves custom default templates and formats legal IDs cleanly by category', () => {
  const customTpl: PlatformPrintTemplate = {
    id: 'tpl_custom_btp_dgp',
    accountId: 'acc_1',
    businessId: 'biz_btp',
    docType: 'vertical_doc',
    docTypeKey: 'btp_dgp',
    name: 'Décompte Marché Public',
    categoryScope: 'construction_contractor',
    paperFormat: 'a4',
    isPlatformDefault: false,
    isDefault: true,
    headerNote: 'Travaux BTP',
    footerNote: 'Décret 15-247',
    accentColor: '#BF431F',
    showQr: true,
    showStamp: true,
    showSignature: true,
    rtlMirrorLayout: true,
    showRetenueGarantie: true,
    showAmountInWords: true,
    visibleLegalIds: ['rc', 'nif', 'license'],
    version: 1,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const resolved = resolveEffectivePrintTemplate({
    docTypeKey: 'btp_dgp',
    docType: 'vertical_doc',
    templates: [customTpl],
    defaultTemplateIds: { btp_dgp: 'tpl_custom_btp_dgp' },
    accountId: 'acc_1',
    businessId: 'biz_btp',
    category: 'construction_contractor',
  });
  assert.equal(resolved.id, 'tpl_custom_btp_dgp');
  assert.equal(resolved.showRetenueGarantie, true);

  const legalLines = formatLegalIdsSummaryLines(
    {
      rc: '16/00-991122B22',
      nif: '002216009911223',
      licenseNumber: 'CAC-16-8801',
    },
    resolved.visibleLegalIds,
    'construction_contractor',
    'fr'
  );
  assert.deepEqual(
    legalLines.map((l) => `${l.label}:${l.value}`),
    ['RC:16/00-991122B22', 'NIF:002216009911223', 'CACOBATPH:CAC-16-8801']
  );

  // Blueprint record sanity check
  assert.ok(CATEGORY_GOVERNANCE_BLUEPRINTS.medical_clinic.recommendedLegalIds.includes('license'));
});
