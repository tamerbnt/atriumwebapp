import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  atriumActions,
  getGlobalState,
  logoutAction,
  setLanguageAction,
  switchBusinessAction,
} from '../../services/store';
import { setLocalStorageItem } from '../../config/localStorageRegistry';
import {
  bumpSearchStorageRevision,
  clearEnterpriseSearchCache,
  ensureEnterpriseSearchIndex,
  getSearchCacheDebugInfo,
  recordRecentSearchSelection,
  runEnterpriseSearch,
} from '../../utils/search/enterpriseSearchEngine';
import {
  boundedDamerauLevenshtein,
  findHighlightRanges,
  normalizeCompactCode,
  normalizeSearchText,
  sanitizeLegacyMetadataText,
} from '../../utils/search/searchNormalizer';
import { expandSearchTokens } from '../../utils/search/searchDictionaries';
import { CommandPaletteModal } from '../../components/modals/CommandPaletteModal';
import { Seek } from '../../components/ui/Seek';
import { TopBar } from '../../components/layout/TopBar';
import { HighlightText } from '../../components/layout/SearchResultPrimitives';
import type { BusinessCategory, MedicalPatient, Product } from '../../types/index';

function switchToCategory(category: BusinessCategory) {
  const biz = getGlobalState().businesses.find((b) => b.category === category);
  if (biz) {
    switchBusinessAction(biz.id);
  }
  return biz;
}

const memoryStorageMap = new Map<string, string>();
const memoryStorageMock: Storage = {
  get length() {
    return memoryStorageMap.size;
  },
  clear: () => memoryStorageMap.clear(),
  getItem: (k: string) => (memoryStorageMap.has(k) ? memoryStorageMap.get(k)! : null),
  key: (idx: number) => Array.from(memoryStorageMap.keys())[idx] ?? null,
  removeItem: (k: string) => {
    memoryStorageMap.delete(k);
  },
  setItem: (k: string, v: string) => {
    memoryStorageMap.set(k, String(v));
  },
};

describe('Enterprise Contextual TopBar Search & Command Palette', () => {
  beforeAll(() => {
    if (typeof (globalThis as { localStorage?: Storage }).localStorage === 'undefined') {
      Object.defineProperty(globalThis, 'localStorage', {
        value: memoryStorageMock,
        configurable: true,
        writable: true,
      });
    }
  });

  beforeEach(() => {
    memoryStorageMap.clear();
    clearEnterpriseSearchCache();
    setLanguageAction('fr', false);
  });

  afterEach(() => {
    clearEnterpriseSearchCache();
    vi.restoreAllMocks();
  });

  it('normalizes Arabic diacritics, Alef/Taa-Marbuta/Alef-Maksura, Eastern digits, and strips legacy metadata prefixes', () => {
    expect(normalizeSearchText('أَحْمَدُ بْنُ عَلِيٍّ — ٥٤٣٢١')).toBe('احمد بن علي 54321');
    expect(normalizeSearchText('شهادة طبية ى ة')).toBe('شهاده طبيه ي ه');
    expect(normalizeCompactCode('16-AL-00452-24')).toBe('16al0045224');

    const cleaned = sanitizeLegacyMetadataText(
      '__atrium_agri__:{"parcelId":"p1","zone":"North"} Note: Normal irrigation check'
    );
    expect(cleaned).not.toContain('__atrium_agri__');
  });

  it('computes safe regex-free highlight ranges without throwing on special regex characters', () => {
    const ranges = findHighlightRanges('Ordonnance (Dr. Karim) [Urgent]+*', 'karim+*');
    expect(ranges.length).toBeGreaterThanOrEqual(1);
    const markup = renderToStaticMarkup(
      <HighlightText text="Ordonnance (Dr. Karim)" ranges={ranges} />
    );
    expect(markup).toContain('<mark');
    expect(markup).toContain('Karim');
  });

  it('expands cross-language AR/FR/EN synonyms, Algerian Arabizi, and bounded typo tolerance', () => {
    const { expandedTerms } = expandSearchTokens(['facture'], 'pos_inventory');
    const terms = expandedTerms.map((e) => e.term);
    expect(terms).toContain('invoice');
    expect(terms).toContain('فاتوره');

    const arabizi = expandSearchTokens(['3iyada'], 'medical_clinic');
    expect(arabizi.expandedTerms.some((e) => e.term === 'clinique' || e.term === 'عياده')).toBe(true);

    // Transposition & missing-char typos: "fcature" -> "facture" (1), "ordonance" -> "ordonnance" (1), "ordnance" -> "ordonnance" (2)
    expect(boundedDamerauLevenshtein('fcature', 'facture', 1)).toBe(1);
    expect(boundedDamerauLevenshtein('ordonance', 'ordonnance', 1)).toBe(1);
    expect(boundedDamerauLevenshtein('ordnance', 'ordonnance', 2)).toBe(2);
  });

  it('searches across languages inside POS category while isolating foreign category data', () => {
    const posBiz = switchToCategory('pos_inventory');
    expect(posBiz).toBeTruthy();

    // Seed foreign medical data in localStorage for a different domain check
    const foreignPatient: MedicalPatient = {
      id: 'pat_foreign_99',
      accountId: 'acc_other',
      businessId: 'other_biz',
      branchId: 'branch_other',
      staffId: 'stf_other',
      fullName: 'Docteur Zinedine Khalfi',
      phone: '0550998877',
      gender: 'Male',
      dateOfBirth: '1980-05-12',
      chifaCardNumber: '198816002211',
      chronicConditions: ['Diabète'],
      allergies: [],
      bloodGroup: 'O+',
      createdAt: new Date().toISOString(),
    };
    setLocalStorageItem('atrium_medical_patients_v2', JSON.stringify([foreignPatient]));
    bumpSearchStorageRevision();

    // UI is Arabic, user searches in French for POS screens & actions
    setLanguageAction('ar', false);
    const state = getGlobalState();

    const invoiceResults = runEnterpriseSearch(state, 'facture');
    expect(invoiceResults.screens.length + invoiceResults.actions.length).toBeGreaterThan(0);

    // Typo tolerance: "caisss" should still find POS Caisse screen/actions
    const typoResults = runEnterpriseSearch(state, 'caisss');
    expect(typoResults.screens.length + typoResults.actions.length).toBeGreaterThan(0);

    // Must NOT leak medical patient from medical_clinic while in pos_inventory
    const crossLeak = runEnterpriseSearch(state, 'Zinedine Khalfi');
    expect(crossLeak.data.some((m) => m.doc.id === 'med_pt:pat_foreign_99')).toBe(false);
  });

  it('enforces medical_clinic vertical search for Chifa / Ordonnance and respects branch + deletedAt filters', () => {
    const medBiz = switchToCategory('medical_clinic');
    expect(medBiz).toBeTruthy();
    const state = getGlobalState();
    const activeBranchId = state.currentBranchId;

    const pActive: MedicalPatient = {
      id: 'med_p1',
      accountId: state.account?.id || 'acc_test',
      businessId: state.currentBusinessId,
      branchId: activeBranchId,
      staffId: 'stf_test',
      fullName: 'Amira Benali',
      phone: '0661223344',
      gender: 'Female',
      dateOfBirth: '1992-03-14',
      chifaCardNumber: '991200334455',
      chronicConditions: ['Hypertension'],
      allergies: [],
      bloodGroup: 'A+',
      createdAt: new Date().toISOString(),
    };
    const pDeleted: MedicalPatient & { deletedAt?: string } = {
      id: 'med_p_del',
      accountId: state.account?.id || 'acc_test',
      businessId: state.currentBusinessId,
      branchId: activeBranchId,
      staffId: 'stf_test',
      fullName: 'Deleted Patient Secret',
      phone: '0661000000',
      gender: 'Male',
      dateOfBirth: '1985-08-20',
      chifaCardNumber: '000011112222',
      chronicConditions: [],
      allergies: [],
      bloodGroup: 'B+',
      createdAt: new Date().toISOString(),
      deletedAt: new Date().toISOString(),
    };
    const pOtherBranch: MedicalPatient = {
      id: 'med_p_branch',
      accountId: state.account?.id || 'acc_test',
      businessId: state.currentBusinessId,
      branchId: 'foreign_branch_xyz',
      staffId: 'stf_test',
      fullName: 'Oran Branch Patient',
      phone: '0770123456',
      gender: 'Male',
      dateOfBirth: '1979-11-02',
      chifaCardNumber: '777788889999',
      chronicConditions: [],
      allergies: [],
      bloodGroup: 'O+',
      createdAt: new Date().toISOString(),
    };

    setLocalStorageItem(
      'atrium_medical_patients_v2',
      JSON.stringify([pActive, pDeleted, pOtherBranch])
    );
    bumpSearchStorageRevision();

    const chifaRes = runEnterpriseSearch(getGlobalState(), '991200334455');
    expect(chifaRes.data.some((m) => m.doc.id === 'med_pt:med_p1')).toBe(true);
    expect(chifaRes.data.some((m) => m.doc.id === 'med_pt:med_p_del')).toBe(false);

    const branchRes = runEnterpriseSearch(getGlobalState(), 'Oran Branch Patient');
    expect(branchRes.data.some((m) => m.doc.id === 'med_pt:med_p_branch')).toBe(false);
  });

  it('never leaks staff PIN codes in search results and wipes cache on logout/lock', () => {
    switchToCategory('pos_inventory');
    const state = getGlobalState();
    const activeStaff = state.staff.find((s) => s.businessId === state.currentBusinessId && s.pinCode);
    if (activeStaff?.pinCode) {
      const pinRes = runEnterpriseSearch(state, activeStaff.pinCode);
      expect(pinRes.data.some((d) => d.doc.title.includes(activeStaff.pinCode!))).toBe(false);
    }

    ensureEnterpriseSearchIndex(state);
    expect(getSearchCacheDebugInfo().hasActiveIndex).toBe(true);

    logoutAction();
    expect(getSearchCacheDebugInfo().hasActiveIndex).toBe(false);

    ensureEnterpriseSearchIndex(getGlobalState());
    expect(getSearchCacheDebugInfo().hasActiveIndex).toBe(true);
    atriumActions.lockActiveSession('manual_lock');
    expect(getSearchCacheDebugInfo().hasActiveIndex).toBe(false);
  });

  it('restricts quick actions for read-only / auditor roles', () => {
    const legalBiz = switchToCategory('legal_accounting');
    expect(legalBiz).toBeTruthy();

    const baseState = getGlobalState();
    const auditorState = {
      ...baseState,
      currentUser: {
        ...baseState.currentUser,
        role: 'auditor' as const,
      },
    };
    const res = runEnterpriseSearch(auditorState, '');
    expect(res.actions.some((a) => a.doc.id === 'qa-new-record')).toBe(false);
  });

  it('tracks recent search selections capped at 6 entries per business', () => {
    const posBiz = switchToCategory('pos_inventory')!;
    const state = getGlobalState();
    const sample = runEnterpriseSearch(state, '').screens;
    sample.slice(0, 8).forEach((m, idx) => {
      recordRecentSearchSelection(posBiz.id, { ...m.doc, id: `screen:sample_${idx}` });
    });
    const emptyRes = runEnterpriseSearch(state, '');
    expect(emptyRes.recents.length).toBeLessThanOrEqual(6);
  });

  it('handles 10,000+ synthetic records cleanly with progressive indexing and fast warm queries', () => {
    switchToCategory('pos_inventory');
    const baseState = getGlobalState();
    const syntheticProducts: Product[] = Array.from({ length: 10000 }, (_, i) => ({
      id: `perf_prod_${i}`,
      tenantId: baseState.account?.id || 'acc_1',
      facilityId: baseState.currentBranchId,
      name: i === 9876 ? 'Café Espresso Moulu Or' : `Produit Stock Article ${i}`,
      description: `Catalogue item ${i}`,
      price: { amount: 250 + (i % 500), currency: 'DZD' },
      cost: { amount: 150, currency: 'DZD' },
      stockQuantity: i % 40,
      sku: `SKU-${String(i).padStart(5, '0')}`,
      barcode: `613000${String(i).padStart(6, '0')}`,
      category: 'Épicerie',
      reorderLevel: 5,
      isActive: true,
      isPinned: false,
    }));

    const bigState = {
      ...baseState,
      products: [...baseState.products, ...syntheticProducts],
    };

    const initialRes = runEnterpriseSearch(bigState, 'Espresso');
    // Above SYNC_THRESHOLD (1500), initial build returns immediately in partial mode without blocking UI
    expect(initialRes.totalSourceCount).toBeGreaterThan(10000);
    expect(initialRes.isPartialIndex).toBe(true);

    // Warm exact lookup within indexed slice (< 80ms)
    const t0 = performance.now();
    const warmRes = runEnterpriseSearch(bigState, 'SKU-00123');
    const elapsedMs = performance.now() - t0;
    expect(warmRes.data.some((d) => d.doc.id === 'product:perf_prod_123')).toBe(true);
    expect(elapsedMs).toBeLessThan(80);
  });

  it('renders TopBar, Seek (RTL), and upgraded CommandPaletteModal cleanly in SSR', () => {
    switchToCategory('pos_inventory');
    setLanguageAction('ar', false);

    const seekHtml = renderToStaticMarkup(
      <div dir="rtl">
        <Seek value="فاتورة" onChange={() => {}} ariaControls="topbar-search-listbox" ariaExpanded={true} />
      </div>
    );
    expect(seekHtml).toContain('combobox');
    expect(seekHtml).toContain('sek-clear');

    const topBarHtml = renderToStaticMarkup(
      <TopBar onOpenVoucherModal={() => {}} onOpenCommandPalette={() => {}} />
    );
    expect(topBarHtml).toContain('topbar-search-listbox');

    const cmdHtml = renderToStaticMarkup(
      <CommandPaletteModal isOpen={true} onClose={() => {}} initialQuery="caisse" />
    );
    expect(cmdHtml).toContain('command-palette-listbox');
  });
});
