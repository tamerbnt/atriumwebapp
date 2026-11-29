import test from 'node:test';
import assert from 'node:assert/strict';
import { setPhase2_5EnabledForTests } from '../config/featureFlags.ts';
import { FULL_16_VERTICAL_CATALOG } from './businessMapping.ts';
import {
  COMING_SOON_TRADE_IDS,
  getAllTradePresets,
  getTradePresetById,
  getTradePresetsForCategory,
  getDefaultTradeIdForCategory,
  isTradeComingSoon,
  resolveTradeTerminology,
  applyTradePresetToBusinessConfig,
  buildTradeStarterSeed,
} from './tradePresets.ts';
import {
  ALL_BUSINESS_CATEGORIES,
  createDefaultBusinessConfig,
  createStarterFormulesForCategory,
  computeHomeSetupProgress,
} from './businessConfig.ts';
import type { Business, SupportedLanguage } from '../types/index.ts';

test.beforeEach(() => {
  setPhase2_5EnabledForTests(true);
});

test.afterEach(() => {
  setPhase2_5EnabledForTests(null);
});

const EXPECTED_COMING_SOON_TRADES = [
  'trade_dental_clinic',
  'trade_ophthalmology',
  'trade_pediatric_clinic',
  'trade_gynecology',
  'trade_radiology_center',
  'trade_physiotherapy',
  'trade_speech_therapy',
];

const NON_PRINT_PROJECT_TRADES = [
  'trade_software_agency',
  'trade_digital_marketing',
  'trade_public_relations',
  'trade_brand_consulting',
  'trade_motion_3d',
  'trade_av_production',
];

const NON_CAFE_TRADES_CHECK = [
  'trade_clothing_boutique',
  'trade_optical_store',
  'trade_shoes_leather',
  'trade_software_agency',
  'trade_general_practitioner',
  'trade_mechanical_garage',
  'trade_law_firm',
  'trade_dairy_cattle',
  'trade_electronics_retail',
  'trade_car_parts',
];

test('all 160 trades in FULL_16_VERTICAL_CATALOG have complete presets and exact availability split', () => {
  assert.equal(FULL_16_VERTICAL_CATALOG.length, 160, 'Expected 160 catalog trades');
  const allPresets = getAllTradePresets();
  assert.equal(allPresets.length, 160, 'Expected 160 trade presets');

  const catalogIds = new Set(FULL_16_VERTICAL_CATALOG.map((t) => t.id));
  const presetIds = new Set(allPresets.map((p) => p.tradeId));
  assert.deepEqual(presetIds, catalogIds, 'Preset IDs must match catalog IDs 1:1');

  const comingSoon = allPresets.filter((p) => p.availability === 'coming_soon');
  const ready = allPresets.filter((p) => p.availability === 'ready');
  assert.equal(comingSoon.length, 7, 'Expected exactly 7 unshipped medical specialty trades marked coming_soon');
  assert.equal(ready.length, 153, 'Expected 153 ready trades across the 16 verticals');
  assert.deepEqual(
    comingSoon.map((p) => p.tradeId).sort(),
    [...EXPECTED_COMING_SOON_TRADES].sort()
  );

  for (const id of EXPECTED_COMING_SOON_TRADES) {
    assert.equal(isTradeComingSoon(id), true);
    assert.equal(COMING_SOON_TRADE_IDS.has(id), true);
    const preset = getTradePresetById(id);
    assert.ok(preset.comingSoonReason?.fr && preset.comingSoonReason?.en && preset.comingSoonReason?.ar);
    assert.ok((preset.pendingCapabilities?.length ?? 0) >= 2);
  }
});

test('every one of the 160 trades provisions valid config, starter formules, products, members, and 5 setup steps across en/fr/ar', () => {
  const langs: SupportedLanguage[] = ['en', 'fr', 'ar'];

  for (const catalogTrade of FULL_16_VERTICAL_CATALOG) {
    const preset = getTradePresetById(catalogTrade.id, catalogTrade.category);
    assert.equal(preset.tradeId, catalogTrade.id);
    assert.equal(preset.category, catalogTrade.category);
    assert.ok(preset.enabledModules.length > 0, `${catalogTrade.id} should enable modules`);
    assert.ok(preset.defaultServicesOrProducts.length >= 3, `${catalogTrade.id} should define >= 3 default items`);
    assert.equal(preset.onboardingChecklist.length, 5, `${catalogTrade.id} should have 5 onboarding checklist steps`);
    assert.ok(preset.defaultDocumentTemplates.prefix.length >= 2, `${catalogTrade.id} document prefix missing`);

    const business: Business = {
      id: `biz_${catalogTrade.id}`,
      accountId: 'acc_test_160',
      name: catalogTrade.name.fr,
      displayName: catalogTrade.name.fr,
      category: catalogTrade.category,
      address: 'Alger Centre',
      phone: '+213 550 11 22 33',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
    };

    const baseConfig = createDefaultBusinessConfig(business, {
      wilayaCode: '16',
      teamScale: 'small',
      settlementStyle: 'b2b_tva',
      selectedTradeId: catalogTrade.id,
    });
    const appliedConfig = applyTradePresetToBusinessConfig(baseConfig, preset, 'fr');
    assert.equal(appliedConfig.tradePresetId, catalogTrade.id);
    assert.ok((appliedConfig.enabledModules?.length ?? 0) > 0);

    for (const lang of langs) {
      const terms = resolveTradeTerminology(catalogTrade.category, lang, catalogTrade.id);
      assert.ok(terms.members && terms.memberSingle && terms.facility && terms.plan && terms.shop);

      const seeded = buildTradeStarterSeed({
        businessId: business.id,
        accountId: business.accountId,
        branchId: 'br_main',
        category: catalogTrade.category,
        tradeId: catalogTrade.id,
        language: lang,
        nowTs: 1700000000000,
      });

      assert.ok(seeded.starterFormules.length >= 3, `${catalogTrade.id}/${lang} starterFormules missing`);
      assert.ok(seeded.starterPlans.length >= 1, `${catalogTrade.id}/${lang} starterPlans missing`);
      assert.ok(seeded.starterMembers.length >= 2, `${catalogTrade.id}/${lang} starterMembers missing`);
      for (const frm of seeded.starterFormules) {
        assert.ok(frm.name.trim().length > 0 && !frm.name.includes('undefined'), `${catalogTrade.id}/${lang} invalid formule name`);
        assert.ok((frm.code || '').trim().length > 0, `${catalogTrade.id}/${lang} missing formule code`);
        assert.ok(Number.isFinite(frm.priceAmount), `${catalogTrade.id}/${lang} invalid formule price`);
      }

      const setupProgress = computeHomeSetupProgress({
        business,
        config: appliedConfig,
        staff: [],
        plans: seeded.starterPlans,
        schedule: [],
        servicesCatalog: [],
        salonWorkstations: [],
        products: seeded.starterProducts,
        receiptConfig: {
          headerTitle: business.name,
          address: business.address,
          phone: business.phone,
          footerMessage: 'Merci',
          showTaxBreakdown: true,
          showCashier: true,
          showBarcode: false,
        },
        categoryFormules: seeded.starterFormules,
        pmCollateralCatalog: [],
        rentableUnits: [],
        eduCourses: [],
        eduClassrooms: [],
        freelanceServices: [],
        freelanceClients: [],
        warehouses: [],
        medicalConsultations: [],
        garageOrders: [],
        reProperties: [],
        mfgWorkstations: [],
        mfgBomRecipes: [],
        legalMatters: [],
        logisticsTariffs: [],
        btpProjects: [],
        agriParcels: [],
        language: lang,
      });
      assert.equal(setupProgress.totalCount, 5);
      for (const step of setupProgress.steps) {
        assert.ok(step.title && !step.title.includes('undefined'));
      }
    }
  }
});

test('prevents cross-trade vocabulary and capability leakage across unrelated verticals', () => {
  for (const tradeId of NON_CAFE_TRADES_CHECK) {
    for (const lang of ['en', 'fr', 'ar'] as const) {
      const seeded = buildTradeStarterSeed({
        businessId: `biz_${tradeId}`,
        accountId: 'acc_leak',
        branchId: 'br_1',
        category: getTradePresetById(tradeId).category,
        tradeId,
        language: lang,
        nowTs: 1700000000000,
      });
      const serialized = JSON.stringify(seeded).toLowerCase();
      assert.equal(serialized.includes('espresso'), false, `${tradeId}/${lang} leaked "espresso"`);
      assert.equal(serialized.includes('croissant'), false, `${tradeId}/${lang} leaked "croissant"`);
      assert.equal(serialized.includes('pâtisserie'), false, `${tradeId}/${lang} leaked "pâtisserie"`);
    }
  }

  for (const tradeId of NON_PRINT_PROJECT_TRADES) {
    const preset = getTradePresetById(tradeId, 'project_milestone');
    assert.equal(preset.enabledModules.includes('posm_print'), false, `${tradeId} must not enable posm_print`);
    assert.equal(preset.enabledModules.includes('bat_proofing'), false, `${tradeId} must not enable bat_proofing`);
    assert.equal(preset.disabledModules.includes('posm_print'), true, `${tradeId} should explicitly disable posm_print`);
  }

  for (const tradeId of ['trade_electrical_contractor', 'trade_plumbing_hvac']) {
    const preset = getTradePresetById(tradeId, 'construction_contractor');
    assert.equal(preset.enabledModules.includes('full_boq_tenders'), false, `${tradeId} must not enable full_boq_tenders`);
  }

  for (const tradeId of ['trade_poultry_farm', 'trade_olive_grove', 'trade_beekeeping']) {
    const preset = getTradePresetById(tradeId, 'agriculture_farming');
    assert.equal(preset.enabledModules.includes('onil_dairy_milk_tank'), false, `${tradeId} must not enable ONIL dairy tank`);
  }
});

test('all 16 categories have a ready default trade ID and scoped preset queries', () => {
  for (const cat of ALL_BUSINESS_CATEGORIES) {
    const defaultTradeId = getDefaultTradeIdForCategory(cat);
    assert.equal(isTradeComingSoon(defaultTradeId), false, `Default trade for ${cat} must be ready`);
    const categoryPresets = getTradePresetsForCategory(cat);
    assert.equal(categoryPresets.length, 10, `Category ${cat} should expose 10 catalog trades`);
    const formules = createStarterFormulesForCategory(cat, 'biz_x', 'acc_x', 'br_x', 'DZD', 19, defaultTradeId);
    assert.ok(formules.length >= 3);
  }
});
