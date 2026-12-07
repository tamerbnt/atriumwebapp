import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, afterEach, vi } from "vitest";
import { clearOfflineQueue, clearQuarantinedMutations } from "../../lib/supabase/offlineQueue";
import { atriumActions, getGlobalState, loginWithPinAction, selectCurrentB2bClientsFromState, selectCurrentCommercialDocsFromState, selectCurrentJournalEntriesFromState, selectCurrentProductsFromState, selectCurrentStaffFromState, selectCurrentTradingDeliveryRoundsFromState, selectCurrentTradingPriceListsFromState, selectCurrentTradingRepCommissionsFromState, selectCurrentWarehousesFromState, setLanguageAction, switchBusinessAction, useAtriumActions, selectCurrentBranchFromState, selectCurrentGarageTechCommissionsFromState, selectCurrentUnifiedDocumentsFromState, selectCurrentUnifiedPaymentsFromState, selectCurrentRealEstateAgentCommissionsFromState, selectCurrentMfgPieceRateEntriesFromState, useAtriumStore } from "../../services/store";
import { getProductStockInDepot, resolveClientTierPrice } from "../../utils/tradingDepth";
import type { CommercialDocument, CPCADeadline, EscrowAccount, LegalArbitrationTimeline, LegalBailiffAct, LegalClientEntity, LegalClientLedgerBook, LegalDocTemplate, LegalFeeInvoice, LegalHolidayEntry, LegalMatter, LegalTimeEntry, LogisticsShipment, LogisticsManifest, CourierCashDischarge, MerchantRemittanceBatch, AgriCropCycle, AgriDairyCow, AgriHerdHealthEvent, AgriParcel, AgriStockItem, AgriStockMovement, AgriTradeBatch, AgriTreatmentLog, AgriWeighbridgeTicket } from "../../types";
import { TradingDashboardView } from "../../components/screens/trading/TradingDashboardView";
import { TradingDirectoryView } from "../../components/screens/trading/TradingDirectoryView";
import { TradingCatalogView } from "../../components/screens/trading/TradingCatalogView";
import { TradingInventoryView } from "../../components/screens/trading/TradingInventoryView";
import { TradingSalesView } from "../../components/screens/trading/TradingSalesView";
import { TradingPurchasesView } from "../../components/screens/trading/TradingPurchasesView";
import { TradingFinanceView } from "../../components/screens/trading/TradingFinanceView";
import { TradingStaffView } from "../../components/screens/trading/TradingStaffView";
import { TradingHistoryView } from "../../components/screens/trading/TradingHistoryView";
import { aggregateGaragePayrollCommissions, buildGarageInvoiceScfDraft, captureQuoteUnitPricesSnapshot, computeFlatRateLaborLine, computeGarageInvoiceTotalsCentimes, createSupplierPurchaseOrder, DEFAULT_INSPECTION_CHECKLIST, detectQuoteToInvoicePriceDrift, evaluateBayAssignment, evaluateBodyShopClaim, evaluateInspectionPv, evaluatePartWarrantyStatus, evaluateTireStorageAlert, evaluateVehicleServiceReminders, formatGarageSequentialCode, prepareWorkOrderReopenWithCreditNote, receivePurchaseOrderGoods, startTechTimeLog, stopTechTimeLog, transferVehicleOwnership, validateIntakeOdometer, validateVehiclePlateAndVin } from "../../utils/garageDepth";
import type { VehicleOwnershipHistoryEntry } from "../../utils/garageDepth";
import { isDateInClosedPeriod } from "../../utils/invoicingEngine";
import { AutoGarageDashboardView } from "../../components/screens/garage/AutoGarageDashboardView";
import { AutoGarageVehiclesView } from "../../components/screens/garage/AutoGarageVehiclesView";
import { AutoGarageOrdersView } from "../../components/screens/garage/AutoGarageOrdersView";
import { AutoGaragePartsView } from "../../components/screens/garage/AutoGaragePartsView";
import { AutoGarageBillingView } from "../../components/screens/garage/AutoGarageBillingView";
import { AutoGarageStaffView } from "../../components/screens/garage/AutoGarageStaffView";
import { getAllowedRoutesForCategoryRole, canAccessRoute } from "../../utils/routePermissions";
import { aggregateRealEstatePayrollCommissions, allocatePartialRentPayment, allocateSyndicFundCallByTantiemes, applyLeaseIndexation, buildBuyerMatchAlerts, buildRealEstateScfJournalDraft, checkExclusiveMandateOverlap, checkVacationStayOverlap, computeAgentCommissionSplit, createMaintenanceOwnerDebitEntry, evaluateMandateExpiryStatus, evaluatePortalReadiness, evaluateSyndicAssemblyQuorum, formatRealEstateSequentialCode, formatVisitGpsLabel, normalizeVisitGpsState, renewLeaseContract, transitionSaleDealStage, validateVefaMilestones } from "../../utils/realEstateDepth";
import type { BuyerDemandProfile, RealEstateAgentCommission, RealEstateLease, RealEstateMaintenanceTicket, RealEstateMandate, RealEstateProperty, RealEstateSaleDeal, VacationRentalStay, ManufacturingOrder, MfgFinishedGoodsLot, MfgMachineAsset, MfgMachineMaintenanceLog, MfgPieceRateEntry, RawMaterialStockItem } from "../../types/index";
import { BonDeVisiteModal } from "../../components/screens/realestate/BonDeVisiteModal";
import { RealEstatePropertiesView } from "../../components/screens/realestate/RealEstatePropertiesView";
import { RealEstateMandatesView } from "../../components/screens/realestate/RealEstateMandatesView";
import { RealEstateLeasesView } from "../../components/screens/realestate/RealEstateLeasesView";
import { RealEstateFinanceView } from "../../components/screens/realestate/RealEstateFinanceView";
import { RealEstateInspectionsView } from "../../components/screens/realestate/RealEstateInspectionsView";
import { RealEstateStaffView } from "../../components/screens/realestate/RealEstateStaffView";
import { RealEstateBuyerMatchPanel } from "../../components/screens/realestate/RealEstateBuyerMatchPanel";
import { RealEstateSalesPipelinePanel } from "../../components/screens/realestate/RealEstateSalesPipelinePanel";
import { RealEstateMaintenancePanel } from "../../components/screens/realestate/RealEstateMaintenancePanel";
import { RealEstateTradeModesPanel } from "../../components/screens/realestate/RealEstateTradeModesPanel";
import { INITIAL_PROPERTIES, INITIAL_MANDATES, INITIAL_LEASES, INITIAL_BUYERS, INITIAL_SALE_DEALS, INITIAL_MAINTENANCE_TICKETS, INITIAL_OWNER_LEDGER } from "../../components/screens/realestate/realEstateData";
import { aggregateMfgPieceRatePayroll, applySessionToMachineRuntime, buildDimensionQuoteLineItems, buildLotTraceabilityGraph, captureBomSnapshot, computeLateReceiptCmupAdjustment, computeMultiOfPurchaseSuggestions, computeOrderActualVsStandardCosting, computePieceRateEarnings, evaluateMachineMaintenanceStatus, evaluateScrapToleranceAlert, forkBomNewVersion, formatMfgSequentialCode, isBomLockedByOrders, optimizeLinearBarCutting1D, optimizeSheetSlabCutting2D, validateWorkstationStartPrerequisites } from "../../utils/manufacturingDepth";
import { buildScrapNcrArtifacts } from "../../utils/step5Actions";
import { ManufacturingDashboardView } from "../../components/screens/manufacturing/ManufacturingDashboardView";
import { ManufacturingOrdersView } from "../../components/screens/manufacturing/ManufacturingOrdersView";
import { ManufacturingBomView } from "../../components/screens/manufacturing/ManufacturingBomView";
import { ManufacturingMaterialsView } from "../../components/screens/manufacturing/ManufacturingMaterialsView";
import { ManufacturingWorkstationView } from "../../components/screens/manufacturing/ManufacturingWorkstationView";
import { ManufacturingQcView } from "../../components/screens/manufacturing/ManufacturingQcView";
import { ManufacturingStaffView } from "../../components/screens/manufacturing/ManufacturingStaffView";
import { ManufacturingPieceRatePanel } from "../../components/screens/manufacturing/ManufacturingPieceRatePanel";
import { INITIAL_BOMS, INITIAL_FINISHED_GOODS, INITIAL_MFG_MACHINES, INITIAL_MFG_MAINTENANCE, INITIAL_ORDERS, INITIAL_QC_RECORDS, INITIAL_RAW_MATERIALS, INITIAL_SESSION_LOGS, INITIAL_VOUCHERS } from "../../components/screens/manufacturing/manufacturingData";
import { DEFAULT_ALGERIAN_HOLIDAY_CALENDAR, DEFAULT_LEGAL_DOC_TEMPLATES, filterMattersByRole, detectLegalConflictOfInterest } from "../../utils/legalDepth";
import { LegalTimeBillingPanel } from "../../components/screens/legal/LegalTimeBillingPanel";
import { LegalTemplatesAndSignModal } from "../../components/screens/legal/LegalTemplatesAndSignModal";
import { LegalTradeSpecialtyPanel } from "../../components/screens/legal/LegalTradeSpecialtyPanel";
import { LegalMatterModal } from "../../components/screens/legal/LegalMatterModal";
import { LegalDashboardView } from "../../components/screens/legal/LegalDashboardView";
import { LegalMattersView } from "../../components/screens/legal/LegalMattersView";
import { LegalHearingsView } from "../../components/screens/legal/LegalHearingsView";
import { LegalVaultView } from "../../components/screens/legal/LegalVaultView";
import { LegalTrustView } from "../../components/screens/legal/LegalTrustView";
import { evaluateOtpAttemptLockout, validateRemittanceCcpBatch, detectDuplicateParcelScan, optimizeManifestRouteStops, aggregateDriverPayrollSummaries, computeVolumetricBillingDetails, resolveWilayaZone } from "../../utils/logisticsDepth";
import { calculateCcpKey } from "../../utils/logisticsRules";
import { StopDeskHandoverModal } from "../../components/screens/logistics/StopDeskHandoverModal";
import { AlgeriePosteSfp01Modal } from "../../components/screens/logistics/AlgeriePosteSfp01Modal";
import { TransportManifestPrintModal } from "../../components/screens/logistics/TransportManifestPrintModal";
import { LogisticsShipmentModal } from "../../components/screens/logistics/LogisticsShipmentModal";
import { LogisticsTrackingDrawer } from "../../components/screens/logistics/LogisticsTrackingDrawer";
import { LogisticsDriverPodModal } from "../../components/screens/logistics/LogisticsDriverPodModal";
import { LogisticsOperationsPanel } from "../../components/screens/logistics/LogisticsOperationsPanel";
import { LogisticsShipmentsView } from "../../components/screens/logistics/LogisticsShipmentsView";
import { LogisticsScannerView } from "../../components/screens/logistics/LogisticsScannerView";
import { LogisticsManifestsView } from "../../components/screens/logistics/LogisticsManifestsView";
import { LogisticsCodView } from "../../components/screens/logistics/LogisticsCodView";
import { computeSiteJobCosting, validateBoqQuantityRevision, validateCumulativeBillingCap, computeRetentionReleaseEligibility, detectOverlappingWeatherClaimDates, evaluateConcrete28DaySignoff, computeBankGuaranteeExposure, computeSubcontractorStatement, computeDailyWorkerPayrollLine, computeTenderPriceStudy } from "../../utils/contractorDepth";
import { ContractorSitesView } from "../../components/screens/contractor/ContractorSitesView";
import { ContractorBoqView } from "../../components/screens/contractor/ContractorBoqView";
import { ContractorBillingView } from "../../components/screens/contractor/ContractorBillingView";
import { ContractorDailyLogsView } from "../../components/screens/contractor/ContractorDailyLogsView";
import { CacobatphDossierModal } from "../../components/screens/contractor/CacobatphDossierModal";
import { assertHarvestAllowedForParcel, computeBeekeepingYieldMetrics, computeCropCycleProfitability, computeNurseryBatchMetrics, computeOlivePressingMetrics, computePackingStationLotMetrics, computeParcelProfitability, computePoultryBatchMetrics, computeSheepGoatHerdMetrics, computeStockConsumption, evaluateAnrhIrrigationRequest, evaluateColdStorageChamber, evaluateDarTreatmentOnCycle, evaluateHerdHealthCalendar, evaluateMilkingBatchCompliance, recalculateWeighbridgeTicket, summarizeTradeBatchKpi, validateWorkerPointageAdvance } from "../../utils/agricultureDepth";
import { AgricultureParcelsView } from "../../components/screens/agriculture/AgricultureParcelsView";
import { AgricultureCyclesView } from "../../components/screens/agriculture/AgricultureCyclesView";
import { AgricultureLivestockView } from "../../components/screens/agriculture/AgricultureLivestockView";
import { AgricultureHarvestView } from "../../components/screens/agriculture/AgricultureHarvestView";
import { AgricultureWholesaleView } from "../../components/screens/agriculture/AgricultureWholesaleView";
import { AgricultureDashboardView } from "../../components/screens/agriculture/AgricultureDashboardView";

// --- Source: phase3TradingDepth.test.tsx ---
describe("phase3TradingDepth.test.tsx", () => {
function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

describe('Phase 3 Step 8 (7.8 trading_commercial) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const tradingBiz = getGlobalState().businesses.find((b) => b.category === 'trading_commercial');
    expect(tradingBiz).toBeTruthy();
    if (tradingBiz) {
      switchBusinessAction(tradingBiz.id);
    }
  });

  function seedTradingScenario(actions: ReturnType<typeof useAtriumActions>) {
    const state = getGlobalState();
    const tenantId = state.account.id;
    const branchId = state.currentBranchId;
    const businessId = state.currentBusinessId;

    const existingStaff = selectCurrentStaffFromState(state);
    const rep =
      existingStaff.find((s) => !s.status || s.status === 'active') ||
      actions.createStaffMember({
        fullName: 'Karim Benali',
        role: 'manager',
        roleRank: 2,
        phoneNumber: '0550112233',
        email: 'karim@trading.dz',
        hireDate: '2025-01-01',
        salary: 75000,
        paymentDay: 28,
        isActive: true,
        allowedModules: ['all'],
        status: 'active',
        pinCode: '5678',
      });

    const depotMain =
      selectCurrentWarehousesFromState(getGlobalState())[0] ||
      actions.createWarehouseDepot({
        accountId: tenantId,
        tenantId,
        businessId,
        branchId,
        facilityId: branchId,
        code: 'DEP-01',
        name: 'Dépôt Central Alger',
        address: 'Zone Industrielle Oued Smar',
        city: 'Alger',
        isMain: true,
        totalSkusCount: 0,
        totalValuationDzd: 0,
      });

    const depotAnnex = actions.createWarehouseDepot({
      accountId: tenantId,
      tenantId,
      businessId,
      branchId,
      facilityId: branchId,
      code: 'DEP-02',
      name: 'Annexe Blida',
      address: 'Zone Logistique Blida',
      city: 'Blida',
      isMain: false,
      totalSkusCount: 0,
      totalValuationDzd: 0,
    });

    const product =
      selectCurrentProductsFromState(getGlobalState())[0] ||
      actions.addProduct({
        name: 'Palette Huile Végétale 5L',
        description: 'Huile alimentaire 5L',
        sku: 'HUILE-5L-PAL',
        category: 'Alimentaire',
        price: { amount: 12000, currency: 'DZD' },
        cost: { amount: 9500, currency: 'DZD' },
        taxRate: 19,
        stockQuantity: 40,
        depotStockMap: { [depotMain.id]: 30, [depotAnnex.id]: 10 },
        reorderLevel: 5,
        unit: 'palette',
        isActive: true,
        isPinned: false,
      });

    const client = actions.createB2bClient({
      tenantId,
      facilityId: branchId,
      companyName: 'SARL Atlas Distribution',
      email: 'achats@atlas-dist.dz',
      phone: '0550445566',
      address: 'Rue Didouche Mourad',
      city: 'Alger',
      country: 'Algérie',
      rc: '16/00-9911223B19',
      nif: '001916099112234',
      nis: '099116000012345',
      ai: '16012345678',
      contactName: 'Sofiane Mansouri',
      priceTier: 'vip',
      creditLimit: 100000,
      outstandingBalance: 40000,
      paymentTermsDays: 30,
    });

    return { tenantId, branchId, businessId, rep, depotMain, depotAnnex, product, client };
  }

  function buildBaseDocPayload(params: {
    tenantId: string;
    businessId: string;
    branchId: string;
    depotId: string;
    clientId: string;
    clientName: string;
    type: CommercialDocument['type'];
    docNumber: string;
    totalHt: number;
    tvaPercent?: number;
    retentionPercent?: number;
    linkedDocId?: string;
    linkedDocNumber?: string;
    itemId?: string;
    productId?: string;
    description?: string;
    quantity?: number;
    unitPriceHt?: number;
    status?: CommercialDocument['status'];
  }): Omit<CommercialDocument, 'id' | 'createdAt' | 'updatedAt'> {
    const tvaPct = params.tvaPercent ?? 0;
    const tvaAmt = Math.round((params.totalHt * tvaPct) / 100);
    const totalTtc = params.totalHt + tvaAmt;
    const retPct = params.retentionPercent ?? 0;
    const retAmt = Math.round((totalTtc * retPct) / 100);
    const netToPay = totalTtc - retAmt;
    const qty = params.quantity ?? 1;
    const unitHt = params.unitPriceHt ?? Math.round(params.totalHt / Math.max(1, qty));

    return {
      accountId: params.tenantId,
      tenantId: params.tenantId,
      businessId: params.businessId,
      branchId: params.branchId,
      facilityId: params.branchId,
      depotId: params.depotId,
      type: params.type,
      docNumber: params.docNumber,
      date: '2026-11-27',
      clientId: params.clientId,
      clientName: params.clientName,
      linkedDocId: params.linkedDocId,
      linkedDocNumber: params.linkedDocNumber,
      items: [
        {
          id: params.itemId || `li_${Date.now()}`,
          productId: params.productId,
          description: params.description || 'Lot Standard',
          isService: false,
          quantity: qty,
          unit: 'u',
          unitPriceHt: unitHt,
          tvaPercent: tvaPct,
          discountPercent: 0,
          totalHt: params.totalHt,
          totalTtc,
        },
      ],
      generalDiscountPercent: 0,
      totalHtRaw: params.totalHt,
      totalHtFinal: params.totalHt,
      totalTva: tvaAmt,
      timbreFiscal: 0,
      totalTtc,
      guaranteeRetentionPercent: retPct,
      guaranteeRetentionAmount: retAmt,
      netToPay,
      currency: 'DZD',
      paymentMethod: 'Virement bancaire',
      paymentTerms: '30 jours',
      includeStampSignature: true,
      status: params.status ?? 'Validated',
    };
  }

  it('resolves client tier pricing from effective-dated price lists with fallback to base product price', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { tenantId, branchId, businessId, product, client } = seedTradingScenario(actions);

    const priceList = actions.upsertTradingPriceList({
      accountId: tenantId,
      tenantId,
      businessId,
      branchId,
      facilityId: branchId,
      name: 'Tarif VIP Q4 2026',
      tier: 'vip',
      effectiveFrom: '2026-10-01',
      effectiveTo: '2026-12-31',
      isActive: true,
      items: [
        {
          id: 'tpli_1',
          productId: product.id,
          productName: product.name,
          unitPriceHt: 9500,
          minQty: 5,
          discountPercent: 10,
        },
      ],
    });
    expect(priceList.tier).toBe('vip');
    expect(selectCurrentTradingPriceListsFromState(getGlobalState()).some((p) => p.id === priceList.id)).toBe(true);

    const vipMatch = resolveClientTierPrice({
      priceLists: selectCurrentTradingPriceListsFromState(getGlobalState()),
      clientTier: client.priceTier,
      productId: product.id,
      qty: 6,
      docDate: '2026-11-27',
      fallbackUnitPriceHt: product.price.amount,
    });
    expect(vipMatch.isTierApplied).toBe(true);
    expect(vipMatch.unitPriceHt).toBe(9500);
    expect(vipMatch.discountPercent).toBe(10);

    const expiredMatch = resolveClientTierPrice({
      priceLists: selectCurrentTradingPriceListsFromState(getGlobalState()),
      clientTier: client.priceTier,
      productId: product.id,
      qty: 6,
      docDate: '2027-02-01',
      fallbackUnitPriceHt: product.price.amount,
    });
    expect(expiredMatch.isTierApplied).toBe(false);
    expect(expiredMatch.unitPriceHt).toBe(product.price.amount);
  });

  it('enforces client credit limits with manager PIN override and re-blocks when edited total rises', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { tenantId, branchId, businessId, depotMain, client } = seedTradingScenario(actions);

    const manager = actions.createStaffMember({
      fullName: 'Gérant Nabil',
      role: 'manager',
      roleRank: 2,
      phoneNumber: '0550998877',
      email: 'nabil@trading.dz',
      hireDate: '2025-01-01',
      salary: 90000,
      paymentDay: 28,
      isActive: true,
      allowedModules: ['all'],
      status: 'active',
      pinCode: '4321',
    });
    expect(manager.pinCode).toBe('4321');

    const payload = buildBaseDocPayload({
      tenantId,
      businessId,
      branchId,
      depotId: depotMain.id,
      clientId: client.id,
      clientName: client.companyName,
      type: 'facture',
      docNumber: 'FAC-2026-9001',
      totalHt: 80000,
    });

    // Outstanding 40,000 + new invoice 80,000 = 120,000 > creditLimit 100,000 -> blocked
    const blockedDoc = actions.createCommercialDoc(payload);
    expect(blockedDoc).toBeNull();

    // Retry with valid manager PIN + reason -> succeeds
    const overriddenDoc = actions.createCommercialDoc(payload, {
      managerPin: '4321',
      overrideReason: 'Bon de commande administratif reçu',
    });
    expect(overriddenDoc).toBeTruthy();
    expect(overriddenDoc?.creditOverrideByName).toBe('Gérant Nabil');

    // Editing to increase total without re-entering PIN must be blocked again
    if (overriddenDoc) {
      const blockedIncrease = actions.updateCommercialDoc(overriddenDoc.id, {
        totalHtRaw: 95000,
        totalHtFinal: 95000,
        totalTtc: 95000,
        netToPay: 95000,
      });
      expect(blockedIncrease).toBe(false);
    }
  });

  it('supports partial Devis -> BL conversion tracking line progress and blocking over-conversion', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { tenantId, branchId, businessId, depotMain, product, client } = seedTradingScenario(actions);

    const devis = actions.createCommercialDoc(
      buildBaseDocPayload({
        tenantId,
        businessId,
        branchId,
        depotId: depotMain.id,
        clientId: client.id,
        clientName: client.companyName,
        type: 'devis',
        docNumber: 'DEV-2026-8801',
        itemId: 'dl_1',
        productId: product.id,
        description: product.name,
        quantity: 10,
        unitPriceHt: 10000,
        totalHt: 100000,
        tvaPercent: 19,
      })
    );
    expect(devis).toBeTruthy();
    if (!devis) return;

    // Convert 4 out of 10 -> BL-1, source becomes 'Partial'
    const bl1 = actions.convertCommercialDocPartial(devis.id, 'bl', { dl_1: 4 });
    expect(bl1).toBeTruthy();
    expect(bl1?.totalHtFinal).toBe(40000);
    const afterFirst = selectCurrentCommercialDocsFromState(getGlobalState()).find((d) => d.id === devis.id);
    expect(afterFirst?.status).toBe('Partial');
    expect(afterFirst?.items[0].convertedQty).toBe(4);

    // Over-converting 7 remaining (> 6 left) is blocked
    const overConvert = actions.convertCommercialDocPartial(devis.id, 'bl', { dl_1: 7 });
    expect(overConvert).toBeNull();

    // Converting remaining 6 completes source
    const bl2 = actions.convertCommercialDocPartial(devis.id, 'bl', { dl_1: 6 });
    expect(bl2).toBeTruthy();
    const afterSecond = selectCurrentCommercialDocsFromState(getGlobalState()).find((d) => d.id === devis.id);
    expect(afterSecond?.status).toBe('Delivered');
    expect(afterSecond?.items[0].convertedQty).toBe(10);
  });

  it('prevents credit notes (Avoir) from exceeding linked invoice cumulative remaining balance', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { tenantId, branchId, businessId, depotMain, client } = seedTradingScenario(actions);

    const invoice = actions.createCommercialDoc(
      buildBaseDocPayload({
        tenantId,
        businessId,
        branchId,
        depotId: depotMain.id,
        clientId: client.id,
        clientName: client.companyName,
        type: 'facture',
        docNumber: 'FAC-2026-7701',
        totalHt: 50000,
      })
    );
    expect(invoice).toBeTruthy();
    if (!invoice) return;

    const avoir1 = actions.createCommercialDoc(
      buildBaseDocPayload({
        tenantId,
        businessId,
        branchId,
        depotId: depotMain.id,
        clientId: client.id,
        clientName: client.companyName,
        type: 'avoir',
        docNumber: 'AV-2026-7701',
        linkedDocId: invoice.id,
        linkedDocNumber: invoice.docNumber,
        totalHt: 30000,
      })
    );
    expect(avoir1).toBeTruthy();

    // Second avoir for 25,000 exceeds remaining 20,000 -> blocked
    const excessAvoir = actions.createCommercialDoc(
      buildBaseDocPayload({
        tenantId,
        businessId,
        branchId,
        depotId: depotMain.id,
        clientId: client.id,
        clientName: client.companyName,
        type: 'avoir',
        docNumber: 'AV-2026-7702',
        linkedDocId: invoice.id,
        linkedDocNumber: invoice.docNumber,
        totalHt: 25000,
      })
    );
    expect(excessAvoir).toBeNull();
  });

  it('tracks per-depot stock availability on sorties and preserves total stock across inter-depot transfers', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { tenantId, branchId, businessId, depotMain, depotAnnex, product } = seedTradingScenario(actions);

    const prodBefore = selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === product.id)!;
    const totalBefore = prodBefore.stockQuantity;
    const mainBefore = getProductStockInDepot(prodBefore, depotMain.id, depotMain.id);
    const annexBefore = getProductStockInDepot(prodBefore, depotAnnex.id, depotMain.id);

    // Sortie from annex exceeding annex stock must be rejected even if global stock is larger
    const overSortie = actions.createStockVoucher({
      accountId: tenantId,
      tenantId,
      businessId,
      branchId,
      facilityId: branchId,
      voucherNumber: 'BS-FAIL-01',
      type: 'sortie',
      date: '2026-11-27',
      reason: 'sortie_client',
      operatorName: 'Karim Benali',
      totalValuationDzd: (annexBefore + 5) * product.cost.amount,
      depotSourceId: depotAnnex.id,
      depotSourceName: depotAnnex.name,
      items: [
        {
          productId: product.id,
          productName: product.name,
          quantity: annexBefore + 5,
          unitCostDzd: product.cost.amount,
          unit: product.unit || 'u',
        },
      ],
    });
    expect(overSortie).toBeNull();

    // Transfer 5 units from main depot to annex -> total global stock unchanged, per-depot shifted
    const transfer = actions.createStockVoucher({
      accountId: tenantId,
      tenantId,
      businessId,
      branchId,
      facilityId: branchId,
      voucherNumber: 'BT-2026-01',
      type: 'transfert',
      date: '2026-11-27',
      reason: 'transfert',
      operatorName: 'Karim Benali',
      totalValuationDzd: 5 * product.cost.amount,
      depotSourceId: depotMain.id,
      depotSourceName: depotMain.name,
      depotTargetId: depotAnnex.id,
      depotTargetName: depotAnnex.name,
      items: [
        {
          productId: product.id,
          productName: product.name,
          quantity: 5,
          unitCostDzd: product.cost.amount,
          unit: product.unit || 'u',
        },
      ],
    });
    expect(transfer).toBeTruthy();

    const prodAfter = selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === product.id)!;
    expect(prodAfter.stockQuantity).toBe(totalBefore);
    expect(getProductStockInDepot(prodAfter, depotMain.id, depotMain.id)).toBe(mainBefore - 5);
    expect(getProductStockInDepot(prodAfter, depotAnnex.id, depotMain.id)).toBe(annexBefore + 5);
  });

  it('enforces bounded guarantee retention release and posts SCF journal lines (512000 / 411000)', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { tenantId, branchId, businessId, depotMain, client } = seedTradingScenario(actions);

    const invoice = actions.createCommercialDoc(
      buildBaseDocPayload({
        tenantId,
        businessId,
        branchId,
        depotId: depotMain.id,
        clientId: client.id,
        clientName: client.companyName,
        type: 'facture',
        docNumber: 'FAC-2026-RG01',
        totalHt: 50000,
        retentionPercent: 10,
      })
    );
    expect(invoice).toBeTruthy();
    expect(invoice?.guaranteeRetentionStatus).toBe('held');
    if (!invoice) return;

    // Exceeding held retention blocked
    expect(
      actions.releaseGuaranteeRetention({ docId: invoice.id, releaseAmountDzd: 6000 })
    ).toBe(false);

    // Partial release 2,000 DZD -> still 'held' with released amount tracked
    expect(
      actions.releaseGuaranteeRetention({
        docId: invoice.id,
        releaseAmountDzd: 2000,
        paymentMethod: 'Virement bancaire',
        reference: 'VIR-RG-1',
      })
    ).toBe(true);
    const partialDoc = selectCurrentCommercialDocsFromState(getGlobalState()).find((d) => d.id === invoice.id);
    expect(partialDoc?.guaranteeRetentionStatus).toBe('held');
    expect(partialDoc?.guaranteeReleasedAmount).toBe(2000);

    // Final release 3,000 DZD -> 'released' + SCF 512000 / 411000 entry
    expect(
      actions.releaseGuaranteeRetention({
        docId: invoice.id,
        releaseAmountDzd: 3000,
        paymentMethod: 'Virement bancaire',
        reference: 'VIR-RG-2',
      })
    ).toBe(true);
    const releasedDoc = selectCurrentCommercialDocsFromState(getGlobalState()).find((d) => d.id === invoice.id);
    expect(releasedDoc?.guaranteeRetentionStatus).toBe('released');
    expect(releasedDoc?.guaranteeReleasedAmount).toBe(5000);

    const entries = selectCurrentJournalEntriesFromState(getGlobalState());
    const rgEntry = entries.find(
      (e) => e.pieceRef === 'VIR-RG-2' || e.libelle.includes('FAC-2026-RG01')
    );
    expect(rgEntry).toBeTruthy();
  });

  it('closes delivery rounds with cash variance reconciliation, accrues rep commissions, and binds to staff payroll slips', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { rep, client } = seedTradingScenario(actions);

    const round = actions.createTradingDeliveryRound({
      roundNumber: 'TRN-2026-001',
      repStaffId: rep.id,
      repName: rep.fullName || 'Karim Benali',
      roundDate: '2026-11-27',
      vehicleLabel: 'Fourgon 01',
      status: 'in_progress',
      stops: [
        {
          id: 'st_1',
          clientId: client.id,
          clientName: client.companyName,
          expectedAmountDzd: 50000,
          collectedAmountDzd: 0,
          status: 'pending',
        },
      ],
    });
    expect(round.totalExpectedDzd).toBe(50000);

    actions.updateTradingDeliveryRound(round.id, {
      stops: [
        {
          id: 'st_1',
          clientId: client.id,
          clientName: client.companyName,
          expectedAmountDzd: 50000,
          collectedAmountDzd: 40000,
          status: 'partial',
        },
      ],
    });

    const completed = actions.completeTradingDeliveryRound(round.id, { commissionRateBps: 200 }); // 2% of 40,000 = 800 DZD
    expect(completed?.status).toBe('completed');
    expect(completed?.totalCollectedDzd).toBe(40000);

    const rounds = selectCurrentTradingDeliveryRoundsFromState(getGlobalState());
    expect(rounds.find((r) => r.id === round.id)?.status).toBe('completed');

    const comms = selectCurrentTradingRepCommissionsFromState(getGlobalState());
    const repComm = comms.find((c) => c.deliveryRoundId === round.id);
    expect(repComm).toBeTruthy();
    expect(repComm?.commissionAmountDzd).toBe(800);

    if (!repComm) return;
    const posted = actions.postTradingRepCommissionsToPayroll([repComm.id]);
    expect(posted).toHaveLength(1);
    expect(posted[0].status).toBe('posted_to_payroll');

    const run = actions.generateStaffPayrollRun(11, 2026, 'trading_commercial');
    expect(run).toBeTruthy();
    if (!run) return;
    const slips = (getGlobalState().staffPayrollSlips || []).filter((s) => s.payrollRunId === run.id);
    const repSlip = slips.find((s) => s.staffId === rep.id);
    expect(repSlip).toBeTruthy();
    expect(
      (repSlip?.primesCotisables || []).some(
        (p) => p.label === 'Commissions Ventes B2B' && p.amount === 800
      )
    ).toBe(true);
  });

  it('renders all Trading Commercial views cleanly via SSR without raw translation keys', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    seedTradingScenario(actions);

    const htmls = [
      renderToStaticMarkup(<TradingDashboardView />),
      renderToStaticMarkup(<TradingDirectoryView />),
      renderToStaticMarkup(<TradingCatalogView />),
      renderToStaticMarkup(<TradingInventoryView />),
      renderToStaticMarkup(<TradingSalesView />),
      renderToStaticMarkup(<TradingPurchasesView />),
      renderToStaticMarkup(<TradingFinanceView />),
      renderToStaticMarkup(<TradingStaffView />),
      renderToStaticMarkup(<TradingHistoryView />),
    ];

    for (const html of htmls) {
      expect(html.length).toBeGreaterThan(150);
      expect(html).not.toContain('trading_composer_');
      expect(html).not.toContain('trading_entity_price_tier');
    }
    expect(selectCurrentB2bClientsFromState(getGlobalState()).length).toBeGreaterThan(0);
  });
});
});

// --- Source: phase3AutoGarageDepth.test.tsx ---
describe("phase3AutoGarageDepth.test.tsx", () => {
function HookBridge({
  onActions,
}: {
  onActions: (a: ReturnType<typeof useAtriumActions>) => void;
}) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function getActions(): ReturnType<typeof useAtriumActions> {
  let actions!: ReturnType<typeof useAtriumActions>;
  renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
  return actions;
}

describe('Phase 3 Step 10 (7.10 auto_garage) — Vehicles, Garage Ops, Purchasing, Payroll, Fiscal/SCF & Views', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const garageBiz = getGlobalState().businesses.find((b) => b.category === 'auto_garage');
    expect(garageBiz).toBeTruthy();
    if (garageBiz) {
      switchBusinessAction(garageBiz.id);
    }
  });

  it('validates moto VIN exemption, 5 Algerian/foreign plate formats, odometer regression & ownership history', () => {
    const motoRes = validateVehiclePlateAndVin({
      plateNumber: 'M-1402-16',
      plateFormat: 'moto',
      vehicleType: 'moto',
      vin: '',
    });
    expect(motoRes.valid).toBe(true);
    expect(motoRes.vinExempt).toBe(true);

    expect(
      validateVehiclePlateAndVin({
        plateNumber: '04125-123-16',
        plateFormat: 'algeria_standard',
        vehicleType: 'car',
        vin: 'VF1RFA00X12345678',
      }).valid
    ).toBe(true);
    expect(
      validateVehiclePlateAndVin({
        plateNumber: '16-004125-24',
        plateFormat: 'algeria_new',
        vehicleType: 'car',
      }).valid
    ).toBe(true);
    expect(
      validateVehiclePlateAndVin({
        plateNumber: 'WW-16-4490',
        plateFormat: 'temporary',
        vehicleType: 'utility',
      }).valid
    ).toBe(true);
    expect(
      validateVehiclePlateAndVin({
        plateNumber: 'CD-992-DZ',
        plateFormat: 'foreign',
        vehicleType: 'car',
      }).valid
    ).toBe(true);
    expect(
      validateVehiclePlateAndVin({
        plateNumber: 'BAD',
        plateFormat: 'algeria_standard',
        vehicleType: 'car',
      }).valid
    ).toBe(false);

    const blocked = validateIntakeOdometer({
      newKm: 112000,
      recordedKm: 124500,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errorCode).toBe('GARAGE_MILEAGE_REGRESSION');

    const shortOverride = validateIntakeOdometer({
      newKm: 500,
      recordedKm: 124500,
      isOdometerReplaced: true,
      overrideReason: 'ab',
    });
    expect(shortOverride.ok).toBe(false);
    expect(shortOverride.errorCode).toBe('GARAGE_MILEAGE_OVERRIDE_REASON_REQUIRED');

    const validOverride = validateIntakeOdometer({
      newKm: 120,
      recordedKm: 124500,
      isOdometerReplaced: true,
      overrideReason: 'Compteur combiné remplacé suite panne LCD',
    });
    expect(validOverride.ok).toBe(true);

    const { updatedVehicle, historyEntry } = transferVehicleOwnership({
      vehicle: {
        ownerName: 'Karim Mansouri',
        ownerPhone: '0550112233',
        mileageKm: 124500,
        ownershipHistory: [] as VehicleOwnershipHistoryEntry[],
      },
      newOwnerName: 'Nabil Benali',
      newOwnerPhone: '0661445566',
      reason: 'Vente officielle notariale',
      odometerAtTransferKm: 125100,
    });
    expect(updatedVehicle.ownerName).toBe('Nabil Benali');
    expect(updatedVehicle.ownershipHistory).toHaveLength(1);
    expect(updatedVehicle.ownershipHistory[0].id).toBe(historyEntry.id);
    expect(updatedVehicle.ownershipHistory[0].previousOwnerName).toBe('Karim Mansouri');
    expect(updatedVehicle.mileageKm).toBe(125100);
  });

  it('guards occupied bays, detects estimate price drift, evaluates reminders/body/PV/tire alerts, and tracks PO/BL/warranties', () => {
    const occupiedBay = { id: 'bay_1', name: 'Pont 2 Colonnes', isOccupied: true, activeOrderId: 'ord_existing' };
    const bayConflict = evaluateBayAssignment({ bay: occupiedBay, workOrderId: 'ord_new' });
    expect(bayConflict.ok).toBe(false);
    expect(bayConflict.errorCode).toBe('GARAGE_BAY_ALREADY_OCCUPIED');
    expect(evaluateBayAssignment({ bay: occupiedBay, workOrderId: 'ord_existing' }).ok).toBe(true);

    const snapshot = captureQuoteUnitPricesSnapshot([
      { partId: 'p_brake', unitPriceDzd: 4800 },
      { partId: 'p_oil', unitPriceDzd: 6200 },
    ]);
    const drift = detectQuoteToInvoicePriceDrift({
      partsUsed: [
        { partId: 'p_brake', sku: 'BRK-01', name: 'Plaquettes AV', quantity: 2, unitPriceDzd: 4800 },
        { partId: 'p_oil', sku: 'OIL-05', name: 'Huile 5W30', quantity: 1, unitPriceDzd: 6200 },
      ],
      quoteUnitPricesSnapshot: snapshot,
      catalogParts: [
        { id: 'p_brake', sellingPriceDzd: 5400 },
        { id: 'p_oil', sellingPriceDzd: 6200 },
      ],
    });
    expect(drift.hasDrift).toBe(true);
    expect(drift.items).toHaveLength(1);
    expect(drift.totalDeltaDzd).toBe(1200);

    const alerts = evaluateVehicleServiceReminders(
      {
        mileageKm: 89500,
        nextServiceKm: 90000,
        lastServiceDate: '2026-11-01',
        dailyAvgKm: 100,
        techControlExpiry: '2026-11-10',
        insuranceExpiry: '2026-12-15',
      },
      '2026-11-28'
    );
    expect(alerts.some((a) => a.kind === 'vidange' && a.severity === 'overdue')).toBe(true);
    expect(alerts.some((a) => a.kind === 'tech_control' && a.severity === 'overdue')).toBe(true);
    expect(alerts.some((a) => a.kind === 'insurance' && a.severity === 'due_soon')).toBe(true);

    const claimShare = evaluateBodyShopClaim({ claimedDzd: 180000, approvedDzd: 150000, deductibleDzd: 15000 });
    expect(claimShare.insurerShareDzd).toBe(135000);
    expect(claimShare.clientShareDzd).toBe(45000);

    const checklist = DEFAULT_INSPECTION_CHECKLIST.map((item, idx) => ({
      ...item,
      result: idx === 0 ? ('major_defect' as const) : ('ok' as const),
    }));
    const pv = evaluateInspectionPv(checklist, '2026-11-28');
    expect(pv.verdict).toBe('contre_visite');
    expect(pv.majorDefectsCount).toBe(1);

    const tireAlert = evaluateTireStorageAlert(
      { treadDepthMm: 2.4, dueSwapDate: '2026-11-01', status: 'stored' },
      '2026-11-28'
    );
    expect(tireAlert.status).toBe('replace_recommended');
    expect(tireAlert.warnings.length).toBe(2);

    const po = createSupplierPurchaseOrder({
      branchId: 'branch_garage_main',
      existingPoNumbers: ['BC-GAR-2026-0001'],
      supplierId: 'sup_1',
      supplierName: 'Maghreb Pièces',
      items: [{ partId: 'part_1', sku: 'BRK-01', name: 'Disques Frein', quantity: 6, unitCostDzd: 5200 }],
      warrantyMonths: 12,
      nowIso: '2026-11-28T10:00:00Z',
    });
    expect(po.poNumber).toBe('BC-GAR-2026-0002');
    expect(po.totalDzd).toBe(31200);

    const { updatedPo, stockAdjustments } = receivePurchaseOrderGoods({
      po,
      deliveryNoteNumber: 'BL-2026-8841',
      receivedByName: 'Mourad Magasinier',
      receivedAtIso: '2026-11-28T14:00:00Z',
    });
    expect(updatedPo.status).toBe('Received');
    expect(updatedPo.deliveryNoteNumber).toBe('BL-2026-8841');
    expect(updatedPo.warrantyExpiryDate).toBe('2027-11-28');
    expect(stockAdjustments[0].addedQty).toBe(6);

    const warrantyStatus = evaluatePartWarrantyStatus(updatedPo, '2026-12-01');
    expect(warrantyStatus.status).toBe('active');

    // Fix 5.2 preserved: magasinier holds 'shop', does NOT hold 'finance'
    const magasinierRoutes = getAllowedRoutesForCategoryRole('auto_garage', {
      activeGarageRole: 'magasinier',
      currentUser: { id: 'usr_mag', role: 'magasinier', roleRank: 2 },
    });
    expect(magasinierRoutes.includes('shop')).toBe(true);
    expect(magasinierRoutes.includes('finance')).toBe(false);
  });

  it('computes flat-rate labor, logs mechanic timer -> commission -> payroll run, and enforces Credit Note RO reopen + SCF/CRM/closed period', () => {
    const actions = getActions();
    let state = getGlobalState();
    const activeBranch = selectCurrentBranchFromState(state)!;
    let staff = selectCurrentStaffFromState(state);
    if (staff.length === 0) {
      actions.createStaffMember({
        fullName: 'Karim Mécanicien',
        email: 'karim.tech@atrium-test.dz',
        phoneNumber: '+213550112244',
        role: 'mecanicien',
        roleRank: 2,
        isActive: true,
        status: 'active',
        hireDate: '2026-01-10',
        salary: 65000,
        paymentDay: 28,
        allowedModules: ['home', 'scheduler', 'registrations'],
        technicalSpecialty: 'Diagnostic Électronique & Embrayage',
      });
      state = getGlobalState();
      staff = selectCurrentStaffFromState(state);
    }
    expect(staff.length).toBeGreaterThan(0);
    const mechanic = staff[0];

    const laborLine = computeFlatRateLaborLine({
      item: { code: 'FR-EMB-01', label: 'Remplacement Kit Embrayage', standardHours: 4.5, hourlyRateDzd: 2800 },
      fleetNegotiatedHourlyRateDzd: 2200,
      technicianStaffId: mechanic.id,
      technicianName: mechanic.fullName,
    });
    expect(laborLine.totalDzd).toBe(9900);

    const timer = startTechTimeLog({
      branchId: activeBranch.id,
      workOrderId: 'ord_01',
      orderNumber: 'OR-2026-001',
      technicianStaffId: mechanic.id,
      technicianName: mechanic.fullName,
      taskLabel: 'Diagnostic & vidange',
      commissionRateBps: 2000,
      startedAtIso: '2026-11-28T08:00:00Z',
    });
    const { completedLog, commissionRecord } = stopTechTimeLog({
      log: timer,
      hourlyRateDzd: 3000,
      accountId: activeBranch.accountId,
      businessId: activeBranch.businessId,
      endedAtIso: '2026-11-28T10:00:00Z',
    });
    expect(completedLog.durationMinutes).toBe(120);
    expect(completedLog.laborRevenueDzd).toBe(6000);
    expect(commissionRecord.commissionAmountDzd).toBe(1200);

    actions.recordGarageTechCommission(commissionRecord);
    const posted = actions.postGarageCommissionsToPayroll([commissionRecord.id]);
    expect(posted).toHaveLength(1);
    expect(posted[0].status).toBe('posted_to_payroll');
    expect(
      selectCurrentGarageTechCommissionsFromState(getGlobalState()).some((c) => c.id === commissionRecord.id)
    ).toBe(true);

    const payrollAgg = aggregateGaragePayrollCommissions(
      selectCurrentGarageTechCommissionsFromState(getGlobalState()),
      mechanic.id
    );
    expect(payrollAgg.totalDzd).toBe(1200);

    const payrollRun = actions.generateStaffPayrollRun(11, 2026, 'auto_garage');
    expect(payrollRun).toBeTruthy();
    const mechanicPayslip = (getGlobalState().staffPayrollSlips || []).find(
      (slip) => slip.payrollRunId === payrollRun?.id && slip.staffId === mechanic.id
    );
    expect(mechanicPayslip).toBeTruthy();
    expect(
      mechanicPayslip!.primesCotisables.some(
        (p) => p.label.includes('Atelier Mécanique') && p.amount === 1200
      )
    ).toBe(true);

    const partyRes = actions.ensurePartyForEntity({
      sourceVertical: 'auto_garage',
      entityType: 'garage_client',
      entityId: 'veh_test_1',
      partyKind: 'person',
      displayName: 'Yacine Bouzid',
      phone: '+213550998877',
    });
    expect(partyRes.party.id).toBeTruthy();

    const totals = computeGarageInvoiceTotalsCentimes({
      laborTotalDzd: 10000,
      partsTotalDzd: 20000,
      partsDiscountPercent: 10,
      billingType: 'facture_dgi',
      paymentMethod: 'especes',
      tvaRatePercent: 19,
    });
    expect(totals.subtotalHt).toBe(28000);
    expect(totals.tvaAmount).toBe(5320);

    const invCode = formatGarageSequentialCode('FAC', ['FAC-2026-0001'], 2026);
    expect(invCode).toBe('FAC-2026-0002');

    const unifiedDoc = actions.createUnifiedDocument({
      docType: 'facture',
      sourceVertical: 'auto_garage',
      partyId: partyRes.party.id,
      partyName: 'Yacine Bouzid',
      docDate: '2026-11-28',
      paymentMethod: 'cash',
      timbreBasis: 'art_317',
      isCashFiscalStampEnabled: true,
      sourceEntityType: 'garage_work_order',
      sourceEntityId: 'ord_test_1',
      items: [
        { description: 'Main d’œuvre', isService: true, quantity: 1, unitPriceHt: 10000, tvaPercent: 19 },
        { description: 'Pièces', isService: false, quantity: 1, unitPriceHt: 20000, discountPercent: 10, tvaPercent: 19 },
      ],
      issueImmediately: true,
    });
    expect(selectCurrentUnifiedDocumentsFromState(getGlobalState()).some((d) => d.id === unifiedDoc.id)).toBe(true);

    const payment = actions.recordUnifiedPayment({
      sourceVertical: 'auto_garage',
      partyId: partyRes.party.id,
      partyName: 'Yacine Bouzid',
      method: 'cash',
      direction: 'inflow',
      amountDzd: totals.netToPayDzd,
      paymentDate: '2026-11-28',
      allocations: [{ documentId: unifiedDoc.id, requestedDzd: totals.netToPayDzd }],
    });
    expect(payment).toBeTruthy();
    expect(selectCurrentUnifiedPaymentsFromState(getGlobalState()).some((p) => p.id === payment!.id)).toBe(true);

    const scfDraft = buildGarageInvoiceScfDraft({
      invoiceNumber: invCode,
      orderNumber: 'OR-2026-001',
      clientName: 'Yacine Bouzid',
      partyId: partyRes.party.id,
      laborTotalHtDzd: totals.laborTotalHt,
      partsTotalHtDzd: totals.partsTotalHt,
      discountHtDzd: totals.discountHt,
      tvaAmountDzd: totals.tvaAmount,
      timbreFiscalDzd: totals.timbreFiscal,
      totalTtcDzd: totals.totalTtc,
      netToPayDzd: totals.netToPayDzd,
      paymentMethod: 'especes',
      isPaid: true,
    });
    const sumDebit = scfDraft.lines.reduce((s, l) => s + l.debitCentimes, 0);
    const sumCredit = scfDraft.lines.reduce((s, l) => s + l.creditCentimes, 0);
    expect(sumDebit).toBe(sumCredit);

    actions.postManualJournalEntry({
      journalCode: scfDraft.journalCode,
      entryDate: '2026-11-28',
      pieceRef: invCode,
      libelle: scfDraft.memo,
      lines: scfDraft.lines,
      sourceVertical: 'auto_garage',
      sourceEventType: scfDraft.eventType,
      sourceDocId: unifiedDoc.id,
    });
    expect(selectCurrentJournalEntriesFromState(getGlobalState()).some((j) => j.pieceRef === invCode)).toBe(true);

    expect(isDateInClosedPeriod('2026-10-15', ['2026-10'])).toBe(true);

    expect(() =>
      prepareWorkOrderReopenWithCreditNote({
        order: { id: 'o1', status: 'Delivered', isLockedInvoiced: true, invoiceId: 'inv_1' },
        creditNoteId: '',
        creditNoteNumber: '',
        reason: 'Erreur',
      })
    ).toThrow('GARAGE_REOPEN_REQUIRES_CREDIT_NOTE');

    const creditNote = actions.createCreditNoteForDocument(unifiedDoc.id, 'Erreur facturation main d’œuvre', undefined, true);
    expect(creditNote).toBeTruthy();

    const reopened = prepareWorkOrderReopenWithCreditNote({
      order: { id: 'o1', status: 'Delivered', isLockedInvoiced: true, invoiceId: 'inv_1' },
      creditNoteId: creditNote!.id,
      creditNoteNumber: creditNote!.docNumber || creditNote!.draftNumber,
      reason: 'Ajustement suite avoir validé',
    });
    expect(reopened.isLockedInvoiced).toBe(false);
    expect(reopened.status).toBe('InRepair');
    expect(reopened.reopenCreditNoteId).toBe(creditNote!.id);
  });

  it('renders all 7.10 auto_garage screens cleanly via SSR and omits hardcoded demo fiscal headers', () => {
    const html = [
      renderToStaticMarkup(<AutoGarageDashboardView />),
      renderToStaticMarkup(<AutoGarageVehiclesView />),
      renderToStaticMarkup(<AutoGarageOrdersView />),
      renderToStaticMarkup(<AutoGaragePartsView />),
      renderToStaticMarkup(<AutoGarageBillingView />),
      renderToStaticMarkup(<AutoGarageStaffView />),
    ].join('\n');

    expect(html.length).toBeGreaterThan(2500);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('ATRIUM AUTO GARAGE &amp; FLEET DZ');
    expect(html).not.toContain('ATRIUM AUTO GARAGE & FLEET DZ');
    expect(html).not.toContain('16/00-0987654B20');
  });
});
});

// --- Source: phase3RealEstateDepth.test.tsx ---
describe("phase3RealEstateDepth.test.tsx", () => {
function HookBridge({
  onActions,
}: {
  onActions: (a: ReturnType<typeof useAtriumActions>) => void;
}) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function getActions(): ReturnType<typeof useAtriumActions> {
  let actions!: ReturnType<typeof useAtriumActions>;
  renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
  return actions;
}

describe('Phase 3 Step 11 (7.11 real_estate) — Mandates, Leases, GPS Honesty, Sales/Maintenance/Trades, Payroll & SCF', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const reBiz = getGlobalState().businesses.find((b) => b.category === 'real_estate');
    expect(reBiz).toBeTruthy();
    if (reBiz) {
      switchBusinessAction(reBiz.id);
    }
  });

  it('enforces sequential numbering, exclusive mandate overlap blocking, expiry derivation & co-agent splits', () => {
    expect(formatRealEstateSequentialCode('MND', ['MND-2026-00004', 'MND-2026-00012'], 2026)).toBe('MND-2026-00013');
    expect(formatRealEstateSequentialCode('QTC', ['QTC-2026-00001'], 2026)).toBe('QTC-2026-00002');
    expect(formatRealEstateSequentialCode('BAIL', [], 2026)).toBe('BAIL-2026-00001');

    const existingMandates: RealEstateMandate[] = [
      {
        ...INITIAL_MANDATES[0],
        id: 'm1',
        propertyId: 'prop_01',
        isExclusive: true,
        startDate: '2026-01-01',
        endDate: '2026-06-30',
        status: 'Active',
      },
    ];
    const overlap = checkExclusiveMandateOverlap(existingMandates, {
      propertyId: 'prop_01',
      isExclusive: true,
      startDate: '2026-04-01',
      endDate: '2026-09-30',
      status: 'Active',
    });
    expect(overlap.hasOverlap).toBe(true);
    expect(overlap.conflictingMandate?.id).toBe('m1');

    const noOverlapSimple = checkExclusiveMandateOverlap(existingMandates, {
      propertyId: 'prop_01',
      isExclusive: false,
      startDate: '2026-04-01',
      endDate: '2026-09-30',
      status: 'Active',
    });
    expect(noOverlapSimple.hasOverlap).toBe(false);

    expect(evaluateMandateExpiryStatus({ endDate: '2026-05-01', status: 'Active' }, '2026-05-10').derivedStatus).toBe('Expired');
    expect(evaluateMandateExpiryStatus({ endDate: '2026-05-25', status: 'Active' }, '2026-05-10').derivedStatus).toBe('Expiring');
    expect(evaluateMandateExpiryStatus({ endDate: '2026-08-01', status: 'Active' }, '2026-05-10').derivedStatus).toBe('Active');

    const badSplit = computeAgentCommissionSplit({
      grossCommissionDzd: 100000,
      primarySplitBps: 6000,
      secondarySplitBps: 3000,
      hasSecondaryAgent: true,
    });
    expect(badSplit.valid).toBe(false);

    const goodSplit = computeAgentCommissionSplit({
      grossCommissionDzd: 100000,
      primarySplitBps: 6500,
      secondarySplitBps: 3500,
      hasSecondaryAgent: true,
    });
    expect(goodSplit.valid).toBe(true);
    expect(goodSplit.primaryShareDzd).toBe(65000);
    expect(goodSplit.secondaryShareDzd).toBe(35000);
  });

  it('handles partial rent payments with Art. 317 cash timbre, genuine lease renewal, and date-guarded rent indexation', () => {
    const p1 = allocatePartialRentPayment({
      amountDueDzd: 180000,
      previouslyPaidDzd: 0,
      previousSeq: 0,
      paymentAmountDzd: 100000,
      paymentMethod: 'Cash',
    });
    expect(p1.ok).toBe(true);
    expect(p1.paymentStatus).toBe('Partial');
    expect(p1.remainingDueDzd).toBe(80000);
    expect(p1.timbreFiscalDzd).toBeGreaterThan(0);

    const p2 = allocatePartialRentPayment({
      amountDueDzd: 180000,
      previouslyPaidDzd: p1.totalPaidDzd,
      previousSeq: p1.partialPaymentSeq,
      paymentAmountDzd: 80000,
      paymentMethod: 'BaridiMob',
    });
    expect(p2.ok).toBe(true);
    expect(p2.paymentStatus).toBe('Paid');
    expect(p2.remainingDueDzd).toBe(0);
    expect(p2.timbreFiscalDzd).toBe(0);

    const lease: RealEstateLease = {
      ...INITIAL_LEASES[0],
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      monthlyRentDzd: 180000,
      renewalCount: 0,
      indexationFrequency: 'Annual',
      indexationRatePercent: 5,
      nextIndexationDate: '2027-01-01',
    };
    const renewed = renewLeaseContract(lease, 12);
    expect(renewed.status).toBe('Active');
    expect(renewed.endDate).toBe('2027-12-31');
    expect(renewed.renewalCount).toBe(1);

    const earlyIdx = applyLeaseIndexation(lease, 5, '2026-11-28');
    expect(earlyIdx.ok).toBe(false);
    expect(earlyIdx.errorCode).toBe('RE_INDEXATION_DATE_NOT_REACHED');

    const dueIdx = applyLeaseIndexation(lease, 5, '2027-01-01', 'IRL Annuel');
    expect(dueIdx.ok).toBe(true);
    expect(dueIdx.updatedLease?.monthlyRentDzd).toBe(189000);
    expect(dueIdx.updatedLease?.indexationHistory).toHaveLength(1);
  });

  it('enforces honest GPS states (never 36.7538/3.0588 fallback) and rejects missing BonDeVisite GPS fabrication', () => {
    const unavailable = normalizeVisitGpsState({});
    expect(unavailable.gpsStatus).toBe('unavailable');
    expect(unavailable.gpsLatitude).toBeUndefined();
    expect(formatVisitGpsLabel(unavailable, 'fr')).toBe('GPS indisponible');

    const denied = normalizeVisitGpsState({ errorCode: 1 });
    expect(denied.gpsStatus).toBe('denied');
    expect(formatVisitGpsLabel(denied, 'fr')).toBe('GPS refusé');

    const modalHtml = renderToStaticMarkup(
      <BonDeVisiteModal
        isOpen
        onClose={() => {}}
        onSave={() => {}}
        properties={INITIAL_PROPERTIES}
      />
    );
    expect(modalHtml).not.toContain('36.7538');
    expect(modalHtml).not.toContain('3.0588');
    expect(modalHtml).toContain('GPS indisponible');
  });

  it('enforces sale closing checklist, owner maintenance ledger debit, portal readiness, buyer WhatsApp matching, and all 4 trade-gap modes', () => {
    const deal: RealEstateSaleDeal = { ...INITIAL_SALE_DEALS[0], stage: 'Acte' };
    const blocked = transitionSaleDealStage(deal, 'Finalisé');
    expect(blocked.ok).toBe(false);
    expect(blocked.errorCode).toBe('RE_SALE_CLOSING_CHECKLIST_INCOMPLETE');

    const clearedDeal: RealEstateSaleDeal = {
      ...deal,
      closingChecklist: {
        livretFoncierVerified: true,
        certificatNegatifValid: true,
        quitusFiscalCleared: true,
        mainleveeBankCleared: true,
        notaryActSigned: true,
      },
    };
    const finalized = transitionSaleDealStage(clearedDeal, 'Finalisé', 19);
    expect(finalized.ok).toBe(true);
    expect(finalized.updatedDeal?.stage).toBe('Finalisé');

    const mTicket: RealEstateMaintenanceTicket = { ...INITIAL_MAINTENANCE_TICKETS[0], chargeTarget: 'Owner' };
    const debit = createMaintenanceOwnerDebitEntry(mTicket);
    expect(debit?.entryType).toBe('MaintenanceDebit');
    expect(debit?.amountDzd).toBe(26500);

    const propWithPhoto: RealEstateProperty = {
      ...INITIAL_PROPERTIES[0],
      featuredPhotoUrl: 'https://cdn.example.com/prop_01.jpg',
      portalSync: { ouedkniss: true, lkeria: true },
    };
    const readiness = evaluatePortalReadiness(propWithPhoto);
    expect(readiness.ready).toBe(true);
    expect(readiness.score).toBe(100);
    expect(readiness.activePortals).toEqual(['Ouedkniss', 'Lkeria']);

    const matches = buildBuyerMatchAlerts(propWithPhoto, INITIAL_BUYERS as BuyerDemandProfile[], 40);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].whatsappHref).toContain('https://wa.me/');

    const syndic = allocateSyndicFundCallByTantiemes(100000, [
      { lotNumber: 'A1', ownerName: 'Owner 1', tantiemes: 333 },
      { lotNumber: 'A2', ownerName: 'Owner 2', tantiemes: 333 },
      { lotNumber: 'A3', ownerName: 'Owner 3', tantiemes: 334 },
    ]);
    const totalAllocated = syndic.allocations.reduce((s, a) => s + a.amountCentimes, 0);
    expect(totalAllocated).toBe(10000000);
    expect(evaluateSyndicAssemblyQuorum(510, 0, 1000, 'AGO').quorumReached).toBe(true);
    expect(evaluateSyndicAssemblyQuorum(600, 0, 1000, 'AGE').quorumReached).toBe(false);

    const badVefa = validateVefaMilestones(
      [
        { code: 'RESERVATION', label: 'Rés', percentBps: 2000, amountDzd: 0, status: 'Pending' },
        { code: 'LIVRAISON', label: 'Liv', percentBps: 5000, amountDzd: 0, status: 'Pending' },
      ],
      10000000
    );
    expect(badVefa.valid).toBe(false);

    const goodVefa = validateVefaMilestones(
      [
        { code: 'RESERVATION', label: 'Rés', percentBps: 2000, amountDzd: 0, status: 'Pending' },
        { code: 'GROS_OEUVRE', label: 'GO', percentBps: 5000, amountDzd: 0, status: 'Pending' },
        { code: 'LIVRAISON', label: 'Liv', percentBps: 3000, amountDzd: 0, status: 'Pending' },
      ],
      10000000
    );
    expect(goodVefa.valid).toBe(true);

    const stays: VacationRentalStay[] = [
      {
        id: 'stay_1',
        accountId: 'acc_01',
        businessId: 'biz_realestate',
        branchId: 'branch_realestate_main',
        staffId: 'staff_01',
        stayCode: 'STAY-2026-00001',
        propertyId: 'prop_01',
        propertyTitle: 'Villa',
        guestName: 'Karim',
        guestPhone: '0550112233',
        checkInDate: '2026-07-10',
        checkOutDate: '2026-07-15',
        nightsCount: 5,
        nightlyRateDzd: 15000,
        cleaningFeeDzd: 3000,
        totalAmountDzd: 78000,
        depositDzd: 20000,
        cleaningStatus: 'CleanReady',
        status: 'Confirmed',
        createdAt: '2026-06-01T10:00:00Z',
        updatedAt: '2026-06-01T10:00:00Z',
      },
    ];
    expect(
      checkVacationStayOverlap(stays, {
        propertyId: 'prop_01',
        checkInDate: '2026-07-14',
        checkOutDate: '2026-07-18',
      }).ok
    ).toBe(false);
    expect(
      checkVacationStayOverlap(stays, {
        propertyId: 'prop_01',
        checkInDate: '2026-07-15',
        checkOutDate: '2026-07-20',
      }).ok
    ).toBe(true);
  });

  it('bridges agent commission splits into payroll runs, posts 6.1-6.4 unified documents/payments/SCF entries & triggers rent reminders', () => {
    const actions = getActions();
    let state = getGlobalState();
    const activeBranch = selectCurrentBranchFromState(state)!;
    let staff = selectCurrentStaffFromState(state);
    if (staff.length === 0) {
      actions.createStaffMember({
        fullName: 'Yacine Mansouri',
        email: 'yacine@immo-dz.com',
        phoneNumber: '+213550112233',
        role: 'negociateur',
        roleRank: 2,
        isActive: true,
        status: 'active',
        hireDate: '2026-01-05',
        salary: 70000,
        paymentDay: 28,
        allowedModules: ['home', 'directory', 'registrations'],
      });
      state = getGlobalState();
      staff = selectCurrentStaffFromState(state);
    }
    expect(staff.length).toBeGreaterThan(0);
    const agent = staff[0];

    const commRecord: RealEstateAgentCommission = {
      id: 'recomm_test_1',
      accountId: activeBranch.accountId,
      businessId: activeBranch.businessId,
      branchId: activeBranch.id,
      agentStaffId: agent.id,
      agentName: agent.fullName,
      roleType: 'primary',
      sourceType: 'SaleDeal',
      sourceId: 'deal_01',
      referenceNumber: 'DEAL-2026-00001',
      periodMonth: '2026-11',
      grossCommissionCentimes: 20000000,
      splitBps: 5000,
      agentShareCentimes: 10000000,
      agentShareDzd: 100000,
      status: 'pending',
      createdAt: '2026-11-28T10:00:00Z',
      updatedAt: '2026-11-28T10:00:00Z',
    };
    actions.recordRealEstateAgentCommission(commRecord);
    const posted = actions.postRealEstateCommissionsToPayroll([commRecord.id]);
    expect(posted).toHaveLength(1);
    expect(posted[0].status).toBe('posted_to_payroll');

    const payrollAgg = aggregateRealEstatePayrollCommissions(
      selectCurrentRealEstateAgentCommissionsFromState(getGlobalState()),
      agent.id
    );
    expect(payrollAgg.totalDzd).toBe(100000);

    const run = actions.generateStaffPayrollRun(11, 2026, 'real_estate');
    expect(run).toBeTruthy();
    const slip = (getGlobalState().staffPayrollSlips || []).find(
      (s) => s.payrollRunId === run?.id && s.staffId === agent.id
    );
    expect(slip).toBeTruthy();
    expect(slip!.primesCotisables.some((p) => p.amount === 100000)).toBe(true);

    const party = actions.ensurePartyForEntity({
      sourceVertical: 'real_estate',
      entityType: 'owner',
      entityId: 'prop_01_owner',
      displayName: 'Kamel Boumaza',
      phone: '0550112233',
    });
    expect(party.party.id).toBeTruthy();

    const doc = actions.createUnifiedDocument({
      docType: 'facture',
      sourceVertical: 'real_estate',
      partyId: party.party.id,
      partyName: 'Kamel Boumaza',
      docDate: '2026-11-28',
      paymentMethod: 'bank_transfer',
      sourceEntityType: 're_owner_payout',
      sourceEntityId: 'lease_01',
      items: [{ description: 'Honoraires gestion', isService: true, quantity: 1, unitPriceHt: 18000, tvaPercent: 19 }],
      issueImmediately: true,
    });
    expect(selectCurrentUnifiedDocumentsFromState(getGlobalState()).some((d) => d.id === doc.id)).toBe(true);

    const payment = actions.recordUnifiedPayment({
      sourceVertical: 'real_estate',
      partyId: party.party.id,
      partyName: 'Kamel Boumaza',
      method: 'bank_transfer',
      direction: 'outflow',
      amountDzd: 162000,
      paymentDate: '2026-11-28',
      allocations: [{ documentId: doc.id, requestedDzd: 162000 }],
    });
    expect(payment).not.toBeNull();
    expect(selectCurrentUnifiedPaymentsFromState(getGlobalState()).some((p) => p.id === payment!.id)).toBe(true);

    const scf = buildRealEstateScfJournalDraft({
      reference: 'QTC-2026-00010',
      label: 'Loyer Hydra',
      grossCollectedDzd: 180000,
      agencyFeeHtDzd: 18000,
      agencyFeeTvaDzd: 3420,
      paymentMethod: 'Virement',
    });
    expect(scf.balanced).toBe(true);
    actions.postManualJournalEntry({
      journalCode: scf.journalCode,
      entryDate: '2026-11-28',
      pieceRef: 'QTC-2026-00010',
      libelle: 'Reversement bailleur Hydra',
      lines: scf.lines,
      sourceVertical: 'real_estate',
      sourceEventType: 'payment',
      sourceDocId: doc.id,
    });
    expect(selectCurrentJournalEntriesFromState(getGlobalState()).some((j) => j.pieceRef === 'QTC-2026-00010')).toBe(true);

    const reminderRes = actions.runReminderEngineScan({
      externalSources: {
        leases: INITIAL_LEASES,
        mandates: INITIAL_MANDATES,
      },
      showSummaryToast: false,
    });
    expect(reminderRes).toBeTruthy();

    // Verify 5.4/5.5 Real Estate route permissions untouched
    const negociateurRoutes = getAllowedRoutesForCategoryRole('real_estate', {
      activeRealEstateRole: 'negociateur',
      currentUser: { id: 'usr_re', role: 'negociateur', roleRank: 2 },
    });
    expect(negociateurRoutes.includes('finance')).toBe(false);
    expect(negociateurRoutes.includes('realestate_mandates')).toBe(true);
    expect(negociateurRoutes.includes('members')).toBe(true);
  });

  it('renders all 7.11 real_estate screens & modular panels via SSR cleanly without NaN or fabricated coordinates', () => {
    const html = [
      renderToStaticMarkup(<RealEstatePropertiesView />),
      renderToStaticMarkup(<RealEstateMandatesView />),
      renderToStaticMarkup(<RealEstateLeasesView />),
      renderToStaticMarkup(<RealEstateFinanceView />),
      renderToStaticMarkup(<RealEstateInspectionsView />),
      renderToStaticMarkup(<RealEstateStaffView />),
      renderToStaticMarkup(
        <RealEstateBuyerMatchPanel properties={INITIAL_PROPERTIES} buyers={INITIAL_BUYERS} onAddBuyer={() => {}} />
      ),
      renderToStaticMarkup(
        <RealEstateSalesPipelinePanel
          saleDeals={INITIAL_SALE_DEALS}
          properties={INITIAL_PROPERTIES}
          mandates={INITIAL_MANDATES}
          onAddSaleDeal={() => {}}
          onUpdateSaleDeal={() => {}}
          onAdvanceStage={() => ({ ok: true })}
        />
      ),
      renderToStaticMarkup(
        <RealEstateMaintenancePanel
          tickets={INITIAL_MAINTENANCE_TICKETS}
          properties={INITIAL_PROPERTIES}
          leases={INITIAL_LEASES}
          ownerLedger={INITIAL_OWNER_LEDGER}
          onAddTicket={() => {}}
          onUpdateTicket={() => {}}
        />
      ),
      renderToStaticMarkup(
        <RealEstateTradeModesPanel
          properties={INITIAL_PROPERTIES}
          syndicBuildings={[]}
          syndicFundCalls={[]}
          syndicAssemblies={[]}
          devPrograms={[]}
          devLots={[]}
          studentBeds={[]}
          vacationStays={[]}
          onAddSyndicBuilding={() => {}}
          onIssueSyndicFundCall={() => {}}
          onRecordSyndicAssembly={() => {}}
          onAddDevProgram={() => {}}
          onSaveDevLot={() => {}}
          onSaveStudentBed={() => {}}
          onSaveVacationStay={() => ({ ok: true })}
        />
      ),
    ].join('\n');

    expect(html.length).toBeGreaterThan(2500);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('36.7538');
  });
});
});

// --- Source: phase3ManufacturingDepth.test.tsx ---
describe("phase3ManufacturingDepth.test.tsx", () => {
function HookBridge({
  onActions,
}: {
  onActions: (a: ReturnType<typeof useAtriumActions>) => void;
}) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function getActions(): ReturnType<typeof useAtriumActions> {
  let actions!: ReturnType<typeof useAtriumActions>;
  renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
  return actions;
}

describe('Phase 3 Step 12 (7.12 manufacturing_production) — BOM Pinning, Costing, GMAO, Traceability, Cutting, Piece-Rate Payroll & 6.1 Billing', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const mfgBiz = getGlobalState().businesses.find(
      (b) => b.category === 'manufacturing_production'
    );
    expect(mfgBiz).toBeTruthy();
    if (mfgBiz) {
      switchBusinessAction(mfgBiz.id);
    }
  });

  it('generates sequential ANDN/MNT/PFG/CUT codes, pins BOM snapshots on OFs & forks active-locked BOMs cleanly', () => {
    expect(formatMfgSequentialCode('ANDN', ['ANDN-2026-00003', 'ANDN-2026-00009'], 2026)).toBe(
      'ANDN-2026-00010'
    );
    expect(formatMfgSequentialCode('MNT', ['MNT-2026-00001'], 2026)).toBe('MNT-2026-00002');
    expect(formatMfgSequentialCode('PFG', [], 2026)).toBe('PFG-2026-00001');
    expect(formatMfgSequentialCode('CUT', ['CUT-2026-00004'], 2026)).toBe('CUT-2026-00005');

    const baseBom = INITIAL_BOMS[0];
    expect(isBomLockedByOrders(baseBom.id, INITIAL_ORDERS)).toBe(true);

    const snapshot = captureBomSnapshot(baseBom, '2026-11-28T10:00:00Z');
    expect(snapshot.bomId).toBe(baseBom.id);
    expect(snapshot.version).toBe(Math.max(1, baseBom.version || 1));
    expect(snapshot.standardCostCentimes).toBeGreaterThan(0);
    expect(snapshot.components.length).toBe(baseBom.components.length);

    const { archivedSource, nextBom } = forkBomNewVersion(
      baseBom,
      { estimatedCostDzd: baseBom.estimatedCostDzd + 5000 },
      '2026-11-28T11:00:00Z'
    );
    expect(archivedSource.status).toBe('Archived');
    expect(archivedSource.isActive).toBe(false);
    expect(nextBom.version).toBe(Math.max(1, baseBom.version || 1) + 1);
    expect(nextBom.parentBomId).toBe(baseBom.id);
    expect(nextBom.status).toBe('Active');
    expect(nextBom.isActive).toBe(true);
  });

  it('aggregates multi-OF shortages, computes actual vs standard costing + late-receipt CMUP delta & builds traceability graphs', () => {
    const depletedMaterials: RawMaterialStockItem[] = INITIAL_RAW_MATERIALS.map((m, idx) =>
      idx === 0 ? { ...m, currentStock: 0, availableStock: 0, reorderThreshold: 2 } : m
    );
    const suggestions = computeMultiOfPurchaseSuggestions(
      INITIAL_ORDERS,
      INITIAL_BOMS,
      depletedMaterials
    );
    expect(suggestions.length).toBeGreaterThan(0);
    const topSuggestion = suggestions.find((s) => s.materialId === INITIAL_RAW_MATERIALS[0].id);
    expect(topSuggestion).toBeTruthy();
    expect(topSuggestion!.urgency).toBe('critical');
    expect(topSuggestion!.suggestedOrderQuantity).toBeGreaterThan(0);

    const targetOrder = INITIAL_ORDERS[0];
    const targetBom = INITIAL_BOMS.find((b) => b.id === targetOrder.bomId);
    const costing = computeOrderActualVsStandardCosting({
      order: targetOrder,
      bom: targetBom,
      vouchers: INITIAL_VOUCHERS,
      sessionLogs: INITIAL_SESSION_LOGS,
      materials: INITIAL_RAW_MATERIALS,
    });
    expect(costing.standardTotalCentimes).toBeGreaterThan(0);
    expect(costing.actualMaterialNetCentimes).toBeGreaterThanOrEqual(0);
    expect(['under_budget', 'on_budget', 'overrun']).toContain(costing.costVarianceFlag);

    const cmupAdjust = computeLateReceiptCmupAdjustment({
      material: INITIAL_RAW_MATERIALS[0],
      incomingQty: 10,
      incomingUnitCostDzd: INITIAL_RAW_MATERIALS[0].unitCostPmpDzd + 25000,
      vouchers: INITIAL_VOUCHERS,
      activeOrders: INITIAL_ORDERS,
    });
    expect(cmupAdjust.newCmupCentimes).toBeGreaterThan(cmupAdjust.previousCmupCentimes);
    expect(cmupAdjust.unitDeltaCentimes).toBeGreaterThan(0);

    const actions = getActions();
    const linkedDoc = actions.createUnifiedDocument({
      docType: 'bl',
      sourceVertical: 'manufacturing_production',
      partyName: targetOrder.clientName || 'Client Atelier',
      docDate: '2026-11-28',
      paymentMethod: 'bank_transfer',
      sourceEntityType: 'manufacturing_order',
      sourceEntityId: targetOrder.id,
      items: [
        {
          description: targetOrder.productName,
          isService: false,
          quantity: targetOrder.targetQuantity || 1,
          unitPriceHt: 250000,
          tvaPercent: 19,
        },
      ],
      issueImmediately: true,
    });

    const fgLots: MfgFinishedGoodsLot[] = INITIAL_FINISHED_GOODS.map((fg, i) =>
      i === 0 ? { ...fg, orderId: targetOrder.id, linkedUnifiedDocId: linkedDoc.id } : fg
    );

    const graph = buildLotTraceabilityGraph({
      order: targetOrder,
      materials: INITIAL_RAW_MATERIALS,
      vouchers: INITIAL_VOUCHERS,
      qcRecords: INITIAL_QC_RECORDS,
      ncrRecords: [],
      finishedGoodsLots: fgLots,
      unifiedDocuments: [linkedDoc],
    });
    expect(graph.orderNumber).toBe(targetOrder.orderNumber);
    expect(graph.finishedGoodsLots.length).toBeGreaterThan(0);
    expect(graph.downstreamDocuments.some((d) => d.id === linkedDoc.id)).toBe(true);
  });

  it('evaluates GMAO machine maintenance, enforces workstation PIN + Loi 88-07 PPE, >10% excess scrap NCR hold, and 1D/2D cutting optimizer', () => {
    const overdueMachine: MfgMachineAsset = {
      ...INITIAL_MFG_MACHINES[0],
      runningHours: 260,
      maintenanceIntervalHours: 250,
    };
    const logs: MfgMachineMaintenanceLog[] = INITIAL_MFG_MAINTENANCE.filter(
      (l) => l.machineId !== overdueMachine.id
    );
    const maintEvals = evaluateMachineMaintenanceStatus([overdueMachine], logs, '2026-11-28');
    expect(maintEvals[0].isOverdue).toBe(true);
    expect(maintEvals[0].isDueByHours).toBe(true);

    const updatedMachine = applySessionToMachineRuntime(overdueMachine, 3600, 12);
    expect(updatedMachine.runningHours).toBeCloseTo(261, 2);
    expect(updatedMachine.cycleCount).toBe(overdueMachine.cycleCount + 12);

    const operator = { id: 'op_01', fullName: 'Nabil Khelifi', pinCode: '4321' };
    const incompleteCheck = validateWorkstationStartPrerequisites({
      operator,
      enteredPin: '9999',
      ppeChecklist: { glasses: true, gloves: true, shoes: false, helmet: true },
      order: INITIAL_ORDERS[0],
      bom: INITIAL_BOMS[0],
      materials: INITIAL_RAW_MATERIALS,
    });
    expect(incompleteCheck.canStart).toBe(false);
    expect(incompleteCheck.pinValid).toBe(false);
    expect(incompleteCheck.ppeComplete).toBe(false);
    expect(incompleteCheck.errors).toContain('PIN_INVALID');
    expect(incompleteCheck.errors).toContain('PPE_INCOMPLETE');

    const depletedCheck = validateWorkstationStartPrerequisites({
      operator,
      enteredPin: '4321',
      ppeChecklist: { glasses: true, gloves: true, shoes: true, helmet: true },
      order: { ...INITIAL_ORDERS[0], status: 'InProduction' } as ManufacturingOrder,
      bom: INITIAL_BOMS[0],
      materials: INITIAL_RAW_MATERIALS.map((m) => ({ ...m, currentStock: 0 })),
    });
    expect(depletedCheck.canStart).toBe(true);
    expect(depletedCheck.shortageDetected).toBe(true);
    expect(depletedCheck.shortageMaterials.length).toBeGreaterThan(0);

    const scrapCheck = evaluateScrapToleranceAlert({ goodQty: 80, scrapQty: 20, maxTolerancePercent: 10 });
    expect(scrapCheck.scrapPercent).toBe(20);
    expect(scrapCheck.exceedsTolerance).toBe(true);
    expect(scrapCheck.requiresNcr).toBe(true);

    // Gate 1 Condition #2 invariance: scrapped NCR holds CMUP adjustment
    const activeBranch = selectCurrentBranchFromState(getGlobalState())!;
    const ncrArtifact = buildScrapNcrArtifacts({
      ncrId: 'ncr_test_1',
      qcId: 'qc_test_1',
      ncrNumber: 'NCR-2026-00999',
      inspectionNumber: 'CQ-2026-00999',
      accountId: activeBranch.accountId,
      businessId: activeBranch.businessId,
      branchId: activeBranch.id,
      staffId: 'op_01',
      orderId: INITIAL_ORDERS[0].id,
      orderNumber: INITIAL_ORDERS[0].orderNumber,
      batchLotNumber: INITIAL_ORDERS[0].batchLotNumber,
      productName: INITIAL_ORDERS[0].productName,
      inspectorName: 'Qualité',
      scrappedQuantity: 20,
      reason: 'Rebut >10%',
      inspectionDate: '2026-11-28',
    });
    expect(ncrArtifact.ncrRecord.cmupAdjustmentHeld).toBe(true);

    // 1D bar cutting + 2D sheet nesting + dimension-based 6.1 quote lines
    const cut1d = optimizeLinearBarCutting1D({
      stockLengthMm: 6000,
      kerfMm: 4,
      parts: [
        { id: 'part_1', label: 'Montant', lengthMm: 2100, quantity: 4 },
        { id: 'part_2', label: 'Traverse', lengthMm: 950, quantity: 4 },
      ],
      minReusableOffcutMm: 500,
    });
    expect(cut1d.stockUnitsRequired).toBeGreaterThanOrEqual(2);
    expect(cut1d.wastePercent).toBeLessThan(35);

    const quoteLines1d = buildDimensionQuoteLineItems({
      tradeCategory: 'Aluminum',
      cuttingMode: '1d_linear',
      parts: [{ id: 'part_1', label: 'Montant', lengthMm: 2100, quantity: 4 }],
      layoutResult: cut1d,
      unitPriceDzd: 3200,
      vatRatePercent: 19,
    });
    expect(quoteLines1d[0].unit).toBe('ml');
    expect(quoteLines1d[0].lineTotalHt).toBeCloseTo(26880, 1);

    const cut2d = optimizeSheetSlabCutting2D({
      stockLengthMm: 2440,
      stockWidthMm: 1220,
      kerfMm: 4,
      parts: [
        { id: 'part_2d_1', label: 'Plateau', lengthMm: 1200, widthMm: 600, quantity: 3, allowRotation: true },
        { id: 'part_2d_2', label: 'Côté', lengthMm: 800, widthMm: 500, quantity: 4, allowRotation: true },
      ],
    });
    expect(cut2d.stockUnitsRequired).toBeGreaterThanOrEqual(2);

    const quoteLines2d = buildDimensionQuoteLineItems({
      tradeCategory: 'Wood',
      cuttingMode: '2d_sheet',
      parts: [{ id: 'part_2d_1', label: 'Plateau', lengthMm: 1200, widthMm: 600, quantity: 3 }],
      layoutResult: cut2d,
      unitPriceDzd: 9500,
      vatRatePercent: 19,
    });
    expect(quoteLines2d[0].unit).toBe('m²');
    expect(quoteLines2d[0].quantity).toBeCloseTo(2.16, 2);
  });

  it('bridges piece-rate workshop earnings into payroll slips, creates 6.1/6.2 documents & payments, and preserves RBAC permissions', () => {
    const actions = getActions();
    let state = getGlobalState();
    const activeBranch = selectCurrentBranchFromState(state)!;
    let staff = selectCurrentStaffFromState(state);
    if (staff.length === 0) {
      actions.createStaffMember({
        fullName: 'Walid Benali',
        email: 'walid@atelier-dz.com',
        phoneNumber: '+213550445566',
        role: 'operateur',
        roleRank: 3,
        isActive: true,
        status: 'active',
        hireDate: '2026-02-01',
        salary: 52000,
        paymentDay: 28,
        pinCode: '1234',
        allowedModules: ['home', 'dashboard', 'scheduler', 'registrations'],
      });
      state = getGlobalState();
      staff = selectCurrentStaffFromState(state);
    }
    expect(staff.length).toBeGreaterThan(0);
    const operator = staff[0];

    const grossCentimes = computePieceRateEarnings({ goodUnits: 40, ratePerPieceCentimes: 25000 });
    expect(grossCentimes).toBe(1000000); // 10,000 DZD

    const pieceEntry: MfgPieceRateEntry = {
      id: 'mpr_test_1',
      accountId: activeBranch.accountId,
      businessId: activeBranch.businessId,
      branchId: activeBranch.id,
      staffId: operator.id,
      operatorStaffId: operator.id,
      operatorName: operator.fullName,
      orderId: INITIAL_ORDERS[0].id,
      orderNumber: INITIAL_ORDERS[0].orderNumber,
      goodUnits: 40,
      scrapUnits: 1,
      ratePerPieceCentimes: 25000,
      grossAmountCentimes: grossCentimes,
      periodMonth: '2026-11',
      status: 'accrued',
      createdAt: '2026-11-28T10:00:00Z',
      updatedAt: '2026-11-28T10:00:00Z',
    };
    actions.recordMfgPieceRateEntry(pieceEntry);
    const posted = actions.postMfgPieceRateToPayroll([pieceEntry.id]);
    expect(posted).toHaveLength(1);
    expect(posted[0].status).toBe('posted_to_payroll');

    const payrollAgg = aggregateMfgPieceRatePayroll(
      selectCurrentMfgPieceRateEntriesFromState(getGlobalState()),
      operator.id,
      '2026-11'
    );
    expect(payrollAgg.totalDzd).toBe(10000);

    const run = actions.generateStaffPayrollRun(11, 2026, 'manufacturing_production');
    expect(run).toBeTruthy();
    const slip = (getGlobalState().staffPayrollSlips || []).find(
      (s) => s.payrollRunId === run?.id && s.staffId === operator.id
    );
    expect(slip).toBeTruthy();
    expect(
      slip!.primesCotisables.some(
        (p) => p.label === 'Primes Rendement Atelier (Pièce)' && p.amount === 10000
      )
    ).toBe(true);

    // 6.1/6.2 Billing & Payment
    const party = actions.ensurePartyForEntity({
      sourceVertical: 'manufacturing_production',
      entityType: 'b2b_client',
      entityId: 'mfg_client_01',
      displayName: 'SARL Mobilier Oran',
      phone: '0550998877',
    });
    expect(party.party.id).toBeTruthy();

    const doc = actions.createUnifiedDocument({
      docType: 'facture',
      sourceVertical: 'manufacturing_production',
      partyId: party.party.id,
      partyName: 'SARL Mobilier Oran',
      docDate: '2026-11-28',
      paymentMethod: 'bank_transfer',
      sourceEntityType: 'manufacturing_order',
      sourceEntityId: INITIAL_ORDERS[0].id,
      items: [
        {
          description: 'Table Réunion Chêne Massif 3.2m (Lot PFG)',
          isService: false,
          quantity: 2,
          unitPriceHt: 185000,
          tvaPercent: 19,
        },
      ],
      issueImmediately: true,
    });
    expect(selectCurrentUnifiedDocumentsFromState(getGlobalState()).some((d) => d.id === doc.id)).toBe(
      true
    );

    const payment = actions.recordUnifiedPayment({
      sourceVertical: 'manufacturing_production',
      partyId: party.party.id,
      partyName: 'SARL Mobilier Oran',
      method: 'bank_transfer',
      direction: 'inflow',
      amountDzd: 440300,
      paymentDate: '2026-11-28',
      allocations: [{ documentId: doc.id, requestedDzd: 440300 }],
    });
    expect(payment).not.toBeNull();
    expect(
      selectCurrentUnifiedPaymentsFromState(getGlobalState()).some((p) => p.id === payment!.id)
    ).toBe(true);

    // Verify manufacturing_production RBAC routes
    const operateurRoutes = getAllowedRoutesForCategoryRole('manufacturing_production', {
      activeManufacturingRole: 'operateur',
      currentUser: { id: 'usr_op', role: 'operateur', roleRank: 3 },
    });
    expect(operateurRoutes.includes('scheduler')).toBe(true);
    expect(operateurRoutes.includes('registrations')).toBe(true);
    expect(operateurRoutes.includes('finance')).toBe(false);
    expect(operateurRoutes.includes('staff')).toBe(false);

    const magasinierRoutes = getAllowedRoutesForCategoryRole('manufacturing_production', {
      activeManufacturingRole: 'magasinier',
      currentUser: { id: 'usr_mag', role: 'magasinier', roleRank: 3 },
    });
    expect(magasinierRoutes.includes('shop')).toBe(true);
    expect(magasinierRoutes.includes('members')).toBe(true);
    expect(magasinierRoutes.includes('scheduler')).toBe(false);

    const gerantRoutes = getAllowedRoutesForCategoryRole('manufacturing_production', {
      activeManufacturingRole: 'gerant',
      currentUser: { id: 'usr_ger', role: 'gerant', roleRank: 1 },
    });
    expect(gerantRoutes.includes('settings')).toBe(true);
    expect(gerantRoutes.includes('staff')).toBe(true);
    expect(gerantRoutes.includes('finance')).toBe(true);
  });

  it('renders all 7.12 manufacturing_production screens & piece-rate panel via SSR cleanly without NaN', () => {
    const state = getGlobalState();
    const staff = selectCurrentStaffFromState(state);
    const html = [
      renderToStaticMarkup(<ManufacturingDashboardView />),
      renderToStaticMarkup(<ManufacturingOrdersView />),
      renderToStaticMarkup(<ManufacturingBomView />),
      renderToStaticMarkup(<ManufacturingMaterialsView />),
      renderToStaticMarkup(<ManufacturingWorkstationView />),
      renderToStaticMarkup(<ManufacturingQcView />),
      renderToStaticMarkup(<ManufacturingStaffView />),
      renderToStaticMarkup(
        <ManufacturingPieceRatePanel
          staffList={staff}
          payrollRuns={state.staffPayrollRuns || []}
          language="fr"
        />
      ),
    ].join('\n');

    expect(html.length).toBeGreaterThan(2500);
    expect(html).not.toContain('NaN');
  });
});
});

// --- Source: phase3LegalDepth.test.tsx ---
describe("phase3LegalDepth.test.tsx", () => {
function initLegalWorkspace(
  role: 'avocat_associe' | 'notaire_titulaire' | 'expert_comptable' | 'secretaire_caisse' = 'avocat_associe'
) {
  let store!: ReturnType<typeof useAtriumStore>;
  const Probe: React.FC = () => {
    store = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  const legalBiz = store.businesses.find((b) => b.category === 'legal_accounting');
  expect(legalBiz).toBeTruthy();
  if (legalBiz) {
    switchBusinessAction(legalBiz.id);
  }
  store.setActiveLegalRole(role);
  return store;
}

const SAMPLE_MATTER: LegalMatter = {
  id: 'mat_legal_test_1',
  accountId: 'tenant_test_1',
  businessId: 'biz_legal_test',
  branchId: 'branch_legal_test',
  staffId: 'staff_1',
  matterNumber: 'DOS-2026-0713',
  title: 'Litige Commercial SARL Atlas Distribution',
  titleAr: 'نزاع تجاري شركة أطلس',
  category: 'Commercial',
  clientName: 'SARL Atlas Distribution',
  clientPhone: '0550112233',
  adversePartyName: 'EURL Transport Sud',
  courtJurisdiction: "Tribunal de Sidi M'Hamed",
  chamber: 'Chambre Commerciale',
  assignedLawyer: 'Me Benali',
  retainerAmountDzd: 250000,
  trustEscrowBalanceDzd: 100000,
  status: 'Active',
  confidentialityLevel: 'Internal',
  allowedRoles: ['avocat_associe', 'notaire_titulaire'],
  createdAt: '2026-11-20T09:00:00Z',
};

const SECRET_MATTER: LegalMatter = {
  ...SAMPLE_MATTER,
  id: 'mat_secret_99',
  matterNumber: 'DOS-2026-SECRET',
  title: 'Stratégie Pénale Confidentielle',
  confidentialityLevel: 'SecretDefense',
  allowedRoles: ['avocat_associe'],
};

const SAMPLE_CLIENT: LegalClientEntity = {
  id: 'ent_legal_1',
  accountId: 'tenant_test_1',
  businessId: 'biz_legal_test',
  branchId: 'branch_legal_test',
  staffId: 'staff_1',
  clientType: 'personne_morale',
  nameFr: 'SARL Atlas Distribution',
  nameAr: 'شركة أطلس للتوزيع',
  ninOrNif: '001916012345678',
  phone: '0550112233',
  addressFr: '14 Rue Didouche Mourad, Alger',
  addressAr: '14 شارع ديدوش مراد، الجزائر',
  wilaya: 'Alger',
  courtJurisdiction: "Tribunal de Sidi M'Hamed",
  activeMattersCount: 1,
  outstandingBalanceDzd: 150000,
  createdAt: '2026-01-10T09:00:00Z',
};

describe('Phase 3 Step 13 (7.13 legal_accounting) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    initLegalWorkspace('avocat_associe');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders LegalTimeBillingPanel with unbilled entries, rate totals, and fee invoices in EN/FR/AR', () => {
    const entries: LegalTimeEntry[] = [
      {
        id: 'lte_1',
        accountId: 'tenant_test_1',
        businessId: 'biz_legal_test',
        branchId: 'branch_legal_test',
        matterId: SAMPLE_MATTER.id,
        matterNumber: SAMPLE_MATTER.matterNumber,
        clientName: SAMPLE_MATTER.clientName,
        staffId: 'staff_1',
        counselName: 'Me Benali',
        activityType: 'redaction',
        description: 'Rédaction conclusions en réplique',
        durationMinutes: 90,
        hourlyRateDzd: 12000,
        tvaRate: 19,
        amountHtCentimes: 1800000,
        isBillable: true,
        isBilled: false,
        entryDate: '2026-11-26',
        createdAt: '2026-11-26T10:00:00Z',
      },
    ];
    const invoices: LegalFeeInvoice[] = [
      {
        id: 'lfi_1',
        accountId: 'tenant_test_1',
        businessId: 'biz_legal_test',
        branchId: 'branch_legal_test',
        staffId: 'staff_1',
        invoiceNumber: 'HNR-2026-00001',
        matterId: SAMPLE_MATTER.id,
        matterNumber: SAMPLE_MATTER.matterNumber,
        clientName: SAMPLE_MATTER.clientName,
        issueDate: '2026-11-27',
        timeEntryIds: ['lte_old'],
        lineItems: [
          {
            entryId: 'lte_old',
            description: 'Consultation initiale',
            durationMinutes: 60,
            hourlyRateDzd: 10000,
            amountHtDzd: 10000,
          },
        ],
        feesHtDzd: 10000,
        disbursementsDzd: 2000,
        tvaRate: 19,
        tvaDzd: 1900,
        timbreDzd: 0,
        totalTtcDzd: 13900,
        totalTtcCentimes: 1390000,
        paidAmountDzd: 0,
        status: 'Sent',
        createdAt: '2026-11-27T10:00:00Z',
      },
    ];

    for (const lang of ['en', 'fr', 'ar'] as const) {
      const html = renderToStaticMarkup(
        <LegalTimeBillingPanel
          language={lang}
          accountId="tenant_test_1"
          businessId="biz_legal_test"
          branchId="branch_legal_test"
          staffId="staff_1"
          staffName="Me Benali"
          matters={[SAMPLE_MATTER]}
          timeEntries={entries}
          feeInvoices={invoices}
          onAddTimeEntry={() => {}}
          onDeleteTimeEntry={() => {}}
          onGenerateFeeInvoice={() => ({ ok: true })}
        />
      );
      expect(html).toContain('data-testid="legal-time-billing-panel"');
      expect(html).toContain('HNR-2026-00001');
      expect(html).toContain('Rédaction conclusions en réplique');
      expect(html).not.toContain('legal_depth_');
    }
  });

  it('renders LegalTemplatesAndSignModal with Algerian templates, interpolation, SVG signature pad, and confidentiality levels', () => {
    const templates: LegalDocTemplate[] = DEFAULT_LEGAL_DOC_TEMPLATES.map((tpl) => ({
      ...tpl,
      accountId: 'tenant_test_1',
      businessId: 'biz_legal_test',
      branchId: 'branch_legal_test',
      createdAt: '2026-11-20T09:00:00Z',
    }));

    const html = renderToStaticMarkup(
      <LegalTemplatesAndSignModal
        isOpen={true}
        onClose={() => {}}
        language="fr"
        accountId="tenant_test_1"
        businessId="biz_legal_test"
        branchId="branch_legal_test"
        staffId="staff_1"
        activeRoleScope="avocat"
        matters={[SAMPLE_MATTER]}
        templates={templates}
        onSealVaultDocument={() => {}}
      />
    );

    expect(html).toContain('data-testid="legal-templates-sign-modal"');
    expect(html).toContain('data-testid="legal-signature-pad"');
    expect(html).toContain(SAMPLE_MATTER.matterNumber);
    expect(html).toContain(SAMPLE_MATTER.clientName);
    expect(html).toContain('Restricted');
    expect(html).toContain('SecretDefense');
    expect(html).toContain('NotarialMinute');
    expect(html).not.toContain('legal_depth_');
  });

  it('renders LegalTradeSpecialtyPanel per legal role (Expert Comptable G50, Notaire CARPA & Holidays, Avocat Bailiff)', () => {
    const escrow: EscrowAccount = {
      id: 'esc_1',
      accountId: 'tenant_test_1',
      businessId: 'biz_legal_test',
      branchId: 'branch_legal_test',
      staffId: 'staff_1',
      matterId: SAMPLE_MATTER.id,
      matterReference: SAMPLE_MATTER.matterNumber,
      clientName: 'SARL Atlas Distribution',
      beneficiaryName: 'Promoteur Hydra',
      bankAccountRef: 'CARPA-ALGER-2026-01',
      bankStatementBalanceDzd: 4000000,
      totalDepositedDzd: 4000000,
      totalDisbursedDzd: 0,
      currentBalanceDzd: 4000000,
      isLocked: true,
      cadastralClearanceProof: {
        volume: 'VOL-2026-44',
        number: 'CF-9910',
        recordedAt: '2026-11-20',
      },
      transactions: [],
    };

    const ledgerBook: LegalClientLedgerBook = {
      id: 'book_1',
      accountId: 'tenant_test_1',
      businessId: 'biz_legal_test',
      branchId: 'branch_legal_test',
      staffId: 'staff_1',
      dossierCode: 'EC-2026-00001',
      clientName: 'EURL Agro Méditerranée',
      clientNif: '002016098765432',
      fiscalRegime: 'Reel',
      fiscalPeriod: '2026-11',
      tvaCollecteeCentimes: 5700000,
      tvaDeductibleCentimes: 1900000,
      creditTvaAnterieurCentimes: 0,
      tvaNetDueCentimes: 3800000,
      tapBaseCentimes: 0,
      irgSalairesCentimes: 850000,
      ibsAcompteCentimes: 0,
      timbreFiscalCentimes: 0,
      totalG50DueCentimes: 4650000,
      trialBalanceJson: [],
      g50Status: 'draft',
      liasseReady: true,
      createdAt: '2026-11-26T08:00:00Z',
    };

    const bailiffAct: LegalBailiffAct = {
      id: 'bail_1',
      accountId: 'tenant_test_1',
      businessId: 'biz_legal_test',
      branchId: 'branch_legal_test',
      staffId: 'staff_1',
      actNumber: 'HUI-2026-0044',
      matterId: SAMPLE_MATTER.id,
      matterNumber: SAMPLE_MATTER.matterNumber,
      bailiffName: 'Me Kaci Huissier',
      actKind: 'signification',
      recipientName: 'EURL Transport Sud',
      serviceMode: 'a_personne',
      serviceDate: '2026-11-25',
      pvSummary: 'Signification remise en mains propres',
      feeCentimes: 650000,
      status: 'served',
      createdAt: '2026-11-25T14:00:00Z',
    };

    const arbitration: LegalArbitrationTimeline = {
      id: 'arb_1',
      accountId: 'tenant_test_1',
      businessId: 'biz_legal_test',
      branchId: 'branch_legal_test',
      staffId: 'staff_1',
      caseCode: 'ARB-2026-00001',
      matterId: SAMPLE_MATTER.id,
      matterNumber: SAMPLE_MATTER.matterNumber,
      arbitrationSeat: 'Alger (CACI)',
      rulesFramework: 'CACI / CNUDCI',
      claimantName: 'SARL Atlas Distribution',
      respondentName: 'EURL Transport Sud',
      amountInDisputeCentimes: 1200000000,
      phase: 'Échange des Mémoires & Pièces',
      status: 'active',
      milestones: [
        {
          id: 'ms_1',
          label: 'Requête d’arbitrage',
          targetDate: '2026-11-15',
          status: 'done',
          completedDate: '2026-11-01',
        },
      ],
      createdAt: '2026-11-01T08:00:00Z',
    };

    const holidays: LegalHolidayEntry[] = DEFAULT_ALGERIAN_HOLIDAY_CALENDAR.map((h, i) => ({
      ...h,
      id: `hol_${i + 1}`,
      accountId: 'tenant_test_1',
      businessId: 'biz_legal_test',
      branchId: 'branch_legal_test',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
    }));

    const baseProps = {
      language: 'fr' as const,
      accountId: 'tenant_test_1',
      businessId: 'biz_legal_test',
      branchId: 'branch_legal_test',
      staffId: 'staff_1',
      matters: [SAMPLE_MATTER],
      escrowAccounts: [escrow],
      holidays,
      bailiffActs: [bailiffAct],
      arbitrationTimelines: [arbitration],
      clientLedgers: [ledgerBook],
      onAddClientLedger: () => {},
      onUpdateClientLedger: () => {},
      onAddBailiffAct: () => {},
      onAddCPCADeadline: (_dl: CPCADeadline) => {},
      onAddArbitrationTimeline: () => {},
      onUpdateArbitrationTimeline: () => {},
      onUpdateEscrowAccount: () => {},
      onAddHoliday: () => {},
      onDeleteHoliday: () => {},
      onRecalculateDeadlines: () => 2,
    };

    const expertHtml = renderToStaticMarkup(
      <LegalTradeSpecialtyPanel {...baseProps} activeLegalRole="expert_comptable" />
    );
    expect(expertHtml).toContain('data-testid="legal-trade-specialty-panel"');
    expect(expertHtml).toContain('EURL Agro Méditerranée');

    const notaireHtml = renderToStaticMarkup(
      <LegalTradeSpecialtyPanel {...baseProps} activeLegalRole="notaire_titulaire" />
    );
    expect(notaireHtml).toContain(SAMPLE_MATTER.matterNumber);
    expect(notaireHtml).toContain('SARL Atlas Distribution');
    expect(notaireHtml).toContain('Fête de la Révolution');

    const avocatHtml = renderToStaticMarkup(
      <LegalTradeSpecialtyPanel {...baseProps} activeLegalRole="avocat_associe" />
    );
    expect(avocatHtml).toContain('HUI-2026-0044');
    expect(avocatHtml).not.toContain('legal_depth_');
  });

  it('surfaces live conflict-of-interest warning and confidentiality controls in LegalMatterModal', () => {
    const directConflict = detectLegalConflictOfInterest(
      {
        clientName: 'Nouveau Mandant SPA',
        adversePartyName: 'SARL Atlas Distribution',
      },
      [SAMPLE_MATTER],
      [SAMPLE_CLIENT]
    );
    expect(directConflict.hasConflict).toBe(true);
    expect(directConflict.status).toBe('conflict');

    const html = renderToStaticMarkup(
      <LegalMatterModal
        isOpen={true}
        onClose={() => {}}
        onSave={() => {}}
        matterToEdit={{
          ...SAMPLE_MATTER,
          id: 'mat_edit_conflict',
          clientName: 'Nouveau Mandant SPA',
          adversePartyName: 'SARL Atlas Distribution',
        }}
        existingMatters={[SAMPLE_MATTER]}
        existingClients={[SAMPLE_CLIENT]}
      />
    );

    expect(html).toContain('data-testid="legal-conflict-warning"');
    expect(html).toContain('Internal (Cabinet)');
    expect(html).toContain('Procédure Arbitrale');
    expect(html).not.toContain('legal_depth_');
  });

  it('filters SecretDefense matters from unauthorized roles via filterMattersByRole and renders all Legal views without untranslated keys', () => {
    const visibleToAvocat = filterMattersByRole([SAMPLE_MATTER, SECRET_MATTER], 'avocat_associe');
    expect(visibleToAvocat.map((m) => m.id)).toContain(SECRET_MATTER.id);

    const visibleToSecretaire = filterMattersByRole([SAMPLE_MATTER, SECRET_MATTER], 'secretaire_caisse');
    expect(visibleToSecretaire.map((m) => m.id)).not.toContain(SECRET_MATTER.id);

    const store = initLegalWorkspace('avocat_associe');
    expect(store.activeLegalRole).toBe('avocat_associe');
    expect(getGlobalState().businesses.some((b) => b.category === 'legal_accounting')).toBe(true);

    for (const lang of ['en', 'fr', 'ar'] as const) {
      setLanguageAction(lang);
      const htmls = [
        renderToStaticMarkup(<LegalDashboardView />),
        renderToStaticMarkup(<LegalMattersView />),
        renderToStaticMarkup(<LegalHearingsView />),
        renderToStaticMarkup(<LegalVaultView />),
        renderToStaticMarkup(<LegalTrustView />),
      ];
      for (const html of htmls) {
        expect(html.length).toBeGreaterThan(200);
        expect(html).not.toContain('legal_depth_');
        expect(html).not.toContain('undefined');
      }
    }
  });
});
});

// --- Source: phase3LogisticsDepth.test.tsx ---
describe("phase3LogisticsDepth.test.tsx", () => {
function initLogisticsWorkspace(
  role: 'gerant' | 'dispatcher' | 'hub_sorter' | 'stop_desk_agent' = 'dispatcher'
) {
  let store!: ReturnType<typeof useAtriumStore>;
  const Probe: React.FC = () => {
    store = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  const logBiz = store.businesses.find((b) => b.category === 'logistics_delivery');
  expect(logBiz).toBeTruthy();
  if (logBiz) {
    switchBusinessAction(logBiz.id);
  }
  store.setActiveLogisticsRole(role);
  return store;
}

const SAMPLE_SHIPMENT: LogisticsShipment = {
  id: 'ship_test_01',
  accountId: 'tenant_log_1',
  businessId: 'biz_log_1',
  branchId: 'branch_log_1',
  staffId: 'staff_log_1',
  trackingCode: 'ATR-EXP-99001',
  merchantName: 'Boutique Atlas DZ',
  recipientName: 'Amine Benyamina',
  recipientPhone: '0555412233',
  destinationWilaya: '31 - Oran',
  destinationAddress: 'Bir El Djir, Oran',
  deliveryMode: 'StopDesk',
  dimensionsCm: { length: 50, width: 40, height: 30 },
  codAmountDzd: 14500,
  shippingFeeDzd: 650,
  stampDutyDzd: 145,
  weightKg: 12,
  pickupOtpCode: '7492',
  stopDeskShelfCode: 'RACK-B-08',
  status: 'ReceivedAtHub',
  assignedDriverName: 'Farid Belhadj',
  createdAt: '2026-11-28T08:00:00Z',
};

const SAMPLE_MANIFEST: LogisticsManifest = {
  id: 'man_test_01',
  accountId: 'tenant_log_1',
  businessId: 'biz_log_1',
  branchId: 'branch_log_1',
  staffId: 'staff_log_1',
  manifestNumber: 'LVR-2026-0091',
  driverName: 'Farid Belhadj',
  driverPhone: '0550112233',
  vehiclePlate: '04112-120-31',
  dispatchDate: '2026-11-28',
  zoneWilaya: 'Oran & Ouest',
  shipmentIds: ['ship_test_01'],
  totalShipmentsCount: 1,
  totalCodExpectedDzd: 14500,
  totalCodCollectedDzd: 0,
  status: 'Dispatched',
  createdAt: '2026-11-28T07:30:00Z',
};

describe('Phase 3 Step 14 (7.14 logistics_delivery) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    initLogisticsWorkspace('dispatcher');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('never leaks expected Stop-Desk OTP into DOM and enforces 3-attempt lockout', () => {
    const html = renderToStaticMarkup(
      <StopDeskHandoverModal
        isOpen={true}
        onClose={() => {}}
        shipment={SAMPLE_SHIPMENT}
        onConfirmDelivery={() => {}}
      />
    );

    expect(html).toContain('ATR-EXP-99001');
    expect(html).toContain('RACK-B-08');
    expect(html).not.toContain('7492');
    expect(html).not.toContain('(Test:');

    const attempt3 = evaluateOtpAttemptLockout({
      expectedOtp: '7492',
      enteredOtp: '0000',
      currentAttempts: 2,
      maxAttempts: 3,
    });
    expect(attempt3.matched).toBe(false);
    expect(attempt3.isLockedOut).toBe(true);
    expect(attempt3.canUnlockWithManagerPin).toBe(true);
  });

  it('blocks AlgeriePosteSfp01Modal export when CCP Mod-97 key is invalid and permits valid batches', () => {
    const validBatch: MerchantRemittanceBatch = {
      id: 'rem_v1',
      accountId: 'tenant_log_1',
      businessId: 'biz_log_1',
      branchId: 'branch_log_1',
      staffId: 'staff_log_1',
      batchNumber: 'LOT-CCP-2026-99',
      merchantName: 'Boutique Atlas DZ',
      ccpAccount: '0012345678',
      ccpKey: calculateCcpKey('0012345678'),
      grossCodDzd: 14500,
      shippingFeesDzd: 650,
      returnFeesDzd: 0,
      netPayoutDzd: 13850,
      paymentChannel: 'AlgeriePoste_SFP01',
      status: 'Approved',
    };
    const invalidBatch: MerchantRemittanceBatch = {
      ...validBatch,
      id: 'rem_bad_1',
      batchNumber: 'LOT-CCP-BAD',
      ccpKey: (validBatch.ccpKey + 17) % 100,
    };

    const invalidCheck = validateRemittanceCcpBatch([invalidBatch]);
    expect(invalidCheck.isValid).toBe(false);
    expect(invalidCheck.invalidIssues.length).toBe(1);

    const invalidHtml = renderToStaticMarkup(
      <AlgeriePosteSfp01Modal isOpen={true} onClose={() => {}} batches={[invalidBatch]} />
    );
    expect(invalidHtml).toContain('LOT-CCP-BAD');
    expect(invalidHtml).toContain('disabled');

    const validHtml = renderToStaticMarkup(
      <AlgeriePosteSfp01Modal isOpen={true} onClose={() => {}} batches={[validBatch]} />
    );
    expect(validHtml).toContain('Boutique Atlas DZ');
    expect(validHtml).toContain('0012345678');
  });

  it('renders TransportManifestPrintModal cleanly with real fields only (no static fake NIF/RC defaults)', () => {
    const blankManifest: LogisticsManifest = {
      ...SAMPLE_MANIFEST,
      originHub: undefined,
      destinationHub: undefined,
      driverNin: undefined,
      transportCardNumber: undefined,
      sealNumbers: undefined,
    };
    const html = renderToStaticMarkup(
      <TransportManifestPrintModal isOpen={true} onClose={() => {}} manifest={blankManifest} />
    );
    expect(html).toContain('LVR-2026-0091');
    expect(html).not.toContain('001916010044589');
    expect(html).not.toContain('16/00-0988421');
    expect(html).not.toContain('SL-994821');
  });

  it('renders LogisticsShipmentModal with volumetric comparison, fragile toggle, and dynamic wilaya catalog', () => {
    const vol = computeVolumetricBillingDetails({
      actualWeightKg: 2,
      dimensionsCm: { length: 50, width: 40, height: 30 },
    });
    expect(vol.usedVolumetric).toBe(true);
    expect(vol.billableWeightKg).toBe(12);

    const fallback = resolveWilayaZone('99 - Nouvelle Wilaya Test', []);
    expect(fallback.isUnknownWilaya).toBe(true);

    const html = renderToStaticMarkup(
      <LogisticsShipmentModal
        isOpen={true}
        onClose={() => {}}
        onSave={() => {}}
        shipmentToEdit={SAMPLE_SHIPMENT}
      />
    );
    expect(html).toContain('Amine Benyamina');
    expect(html).toContain('Vol:');
    expect(html).toContain('Manutention Fragile');
  });

  it('guards duplicate scans, optimizes route stops, and aggregates live driver payroll', () => {
    const dup = detectDuplicateParcelScan({
      trackingCode: 'ATR-EXP-99001',
      stage: 'Bagging',
      shipmentStatus: 'Sorted',
      recentSessionScans: [{ code: 'ATR-EXP-99001', stage: 'Bagging', status: 'success' }],
    });
    expect(dup.isDuplicate).toBe(true);

    const routePlan = optimizeManifestRouteStops([
      SAMPLE_SHIPMENT,
      {
        ...SAMPLE_SHIPMENT,
        id: 'ship_home_02',
        trackingCode: 'ATR-EXP-99002',
        destinationWilaya: '16 - Alger',
        deliveryMode: 'HomeDelivery',
      },
    ]);
    expect(routePlan.stops.length).toBe(2);
    expect(routePlan.stops[0].wilayaCode).toBe(16);
    expect(routePlan.stops[1].deliveryMode).toBe('StopDesk');

    const discharges: CourierCashDischarge[] = [
      {
        id: 'd1',
        accountId: 'tenant_log_1',
        businessId: 'biz_log_1',
        branchId: 'branch_log_1',
        cashierStaffId: 'staff_1',
        courierStaffId: 'Farid Belhadj',
        manifestId: 'man_test_01',
        dischargeNumber: 'DECH-2026-0001',
        deliveredCount: 10,
        returnedCount: 1,
        expectedCodDzd: 100000,
        actualCashTurnedInDzd: 99000,
        discrepancyDzd: -1000,
        banknotesCount: { note2000: 45, note1000: 9, note500: 0, note200: 0, coins: 0 },
        courierSignatureConfirmed: true,
        status: 'Shortage',
        timestamp: '2026-11-28T17:00:00Z',
      },
    ];
    const payroll = aggregateDriverPayrollSummaries({
      shipments: [SAMPLE_SHIPMENT],
      discharges,
      manifests: [SAMPLE_MANIFEST],
    });
    expect(payroll.length).toBe(1);
    expect(payroll[0].dischargeShortageDzd).toBe(1000);
  });

  it('renders TrackingDrawer, DriverPodModal, OperationsPanel, and all 4 Logistics views cleanly in EN/FR/AR', () => {
    const podHtml = renderToStaticMarkup(
      <LogisticsDriverPodModal
        isOpen={true}
        onClose={() => {}}
        shipment={SAMPLE_SHIPMENT}
        language="fr"
        onSubmitPod={() => {}}
      />
    );
    expect(podHtml).toContain('pod-signature-canvas');
    expect(podHtml).toContain('ATR-EXP-99001');

    const trackHtml = renderToStaticMarkup(
      <LogisticsTrackingDrawer
        isOpen={true}
        onClose={() => {}}
        shipment={SAMPLE_SHIPMENT}
        events={[]}
        language="fr"
        onLogNotification={() => {}}
      />
    );
    expect(trackHtml).toContain('TRK-ATREXP99001');

    const opsHtml = renderToStaticMarkup(
      <LogisticsOperationsPanel
        language="fr"
        shipments={[SAMPLE_SHIPMENT]}
        vehicleLogs={[]}
        merchantFeeInvoices={[]}
        carrierIntegrations={[]}
        freightWaybills={[]}
        movingQuotes={[]}
        coldChainLogs={[]}
        customsDossiers={[]}
        towingDispatches={[]}
        onAddVehicleLog={() => {}}
        onIssueMerchantInvoice={() => {}}
        onAddIntegration={() => {}}
        onToggleIntegration={() => {}}
        onAddFreightWaybill={() => {}}
        onAddMovingQuote={() => {}}
        onAddColdChainLog={() => {}}
        onAddCustomsDossier={() => {}}
        onAddTowingDispatch={() => {}}
      />
    );
    expect(opsHtml).toContain('Flotte');
    expect(opsHtml).toContain('Fret &amp; LTL/FTL');
    expect(opsHtml).toContain('Chaîne du Froid');

    for (const lang of ['en', 'fr', 'ar'] as const) {
      setLanguageAction(lang);
      const htmls = [
        renderToStaticMarkup(<LogisticsShipmentsView />),
        renderToStaticMarkup(<LogisticsScannerView />),
        renderToStaticMarkup(<LogisticsManifestsView />),
        renderToStaticMarkup(<LogisticsCodView />),
      ];
      for (const html of htmls) {
        expect(html.length).toBeGreaterThan(200);
        expect(html).not.toContain('feature_not_available_phase2');
        expect(html).not.toContain('undefined');
      }
    }
  });
});
});

// --- Source: phase3ContractorDepth.test.tsx ---
describe("phase3ContractorDepth.test.tsx", () => {
function initContractorWorkspace(
  role: 'gerant' | 'conducteur_travaux' | 'chef_chantier' | 'daf_metreur' = 'conducteur_travaux'
) {
  let store!: ReturnType<typeof useAtriumStore>;
  const Probe: React.FC = () => {
    store = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  const btpBiz = store.businesses.find((b) => b.category === 'construction_contractor');
  expect(btpBiz).toBeTruthy();
  if (btpBiz) {
    switchBusinessAction(btpBiz.id);
  }
  store.setActiveContractorRole(role);
  return store;
}

describe('Phase 3 Step 15 (7.15 construction_contractor) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    initContractorWorkspace('conducteur_travaux');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('computes site job costing, BOQ revision floor, and cumulative billing ceiling accurately', () => {
    const costing = computeSiteJobCosting({
      contractAmountDzd: 40000000,
      approvedAvenantsDzd: 5000000,
      boqExecutedDzd: 18500000,
      caisseSpentDzd: 3200000,
      materialRequisitionsDeliveredDzd: 4100000,
      subcontractorStatementsGrossDzd: 4500000,
      equipmentHoursCostDzd: 950000,
      dailyWorkerPayrollDzd: 1250000,
    });
    expect(costing.revisedContractBudgetDzd).toBe(45000000);
    expect(costing.totalActualCostDzd).toBe(14000000);
    expect(costing.grossMarginDzd).toBe(4500000);
    expect(costing.isOverBudget).toBe(false);

    const blockedBoq = validateBoqQuantityRevision({
      proposedPlannedQty: 180,
      executedQty: 220,
      billedQty: 200,
      projectHasDecomptes: true,
    });
    expect(blockedBoq.allowed).toBe(false);
    expect(blockedBoq.minimumAllowedQty).toBe(220);

    const billingOver = validateCumulativeBillingCap({
      previousCumulDzd: 41000000,
      periodGrossDzd: 5500000,
      contractAmountDzd: 40000000,
      approvedAvenantsDzd: 5000000,
    });
    expect(billingOver.allowed).toBe(false);
    expect(billingOver.overflowDzd).toBe(1500000);
  });

  it('guards retention release, CACOBATPH overlap dates, and 28-day concrete MPa signoff', () => {
    const blockedRet = computeRetentionReleaseEligibility({
      totalRetentionHeldDzd: 1200000,
      alreadyReleasedDzd: 200000,
      requestedReleaseDzd: 400000,
      handoverStage: 'None',
    });
    expect(blockedRet.eligible).toBe(false);
    expect(blockedRet.errorCode).toBe('HANDOVER_REQUIRED');

    const okRet = computeRetentionReleaseEligibility({
      totalRetentionHeldDzd: 1200000,
      alreadyReleasedDzd: 200000,
      requestedReleaseDzd: 1000000,
      handoverStage: 'Definitive',
    });
    expect(okRet.eligible).toBe(true);

    const overlap = detectOverlappingWeatherClaimDates(
      { projectId: 'proj_1', startDate: '2026-02-03', endDate: '2026-02-06' },
      [{ id: 'c1', projectId: 'proj_1', startDate: '2026-02-01', endDate: '2026-02-04', periodLabel: 'Lot 1' }]
    );
    expect(overlap.hasOverlap).toBe(true);

    const failedConcrete = evaluateConcrete28DaySignoff({
      concreteGrade: 'B25',
      strength28DaysMpa: 21.8,
    });
    expect(failedConcrete.alertLevel).toBe('CRITICAL');
    expect(failedConcrete.canSignOffPour).toBe(false);

    const passedConcrete = evaluateConcrete28DaySignoff({
      concreteGrade: 'B25',
      strength28DaysMpa: 28.4,
    });
    expect(passedConcrete.alertLevel).toBe('OK');
    expect(passedConcrete.canSignOffPour).toBe(true);
  });

  it('calculates tender price study, bank guarantee exposure, subcontractor statements, and daily worker payroll', () => {
    const tender = computeTenderPriceStudy({
      dryCostDzd: 10000000,
      overheadPct: 10,
      marginPct: 12,
    });
    expect(tender.bidAmountDzd).toBe(12320000);
    expect(tender.bidBondDzd).toBe(123200);

    const exposure = computeBankGuaranteeExposure(
      [
        { guaranteeType: 'bonne_execution', amountDzd: 1500000, status: 'Active', expiryDate: '2026-12-10' },
        { guaranteeType: 'soumission', amountDzd: 250000, status: 'Released', expiryDate: '2026-12-01' },
      ],
      '2026-11-28'
    );
    expect(exposure.totalActiveExposureDzd).toBe(1500000);
    expect(exposure.expiringSoonCount).toBe(1);

    const sub = computeSubcontractorStatement({
      grossWorkDzd: 5000000,
      previousCumulDzd: 2000000,
      retentionPercent: 5,
    });
    expect(sub.periodGrossDzd).toBe(3000000);
    expect(sub.retentionHeldDzd).toBe(150000);
    expect(sub.netPayableDzd).toBe(2850000);

    const pay = computeDailyWorkerPayrollLine({
      daysWorked: 5,
      dailyRateDzd: 3200,
      overtimeHours: 4,
    });
    expect(pay.totalGrossDzd).toBe(18400);
  });

  it('renders CacobatphDossierModal without fake CNAS rows and renders all Contractor views cleanly in EN/FR/AR', () => {
    const cacoHtml = renderToStaticMarkup(
      <CacobatphDossierModal isOpen={true} onClose={() => {}} />
    );
    expect(cacoHtml).not.toContain('Bensalem Ahmed');
    expect(cacoHtml).not.toContain('Messaoudi Karim');
    expect(cacoHtml).not.toContain('Zitouni Mustapha');
    expect(cacoHtml).toContain('CACOBATPH');

    for (const lang of ['en', 'fr', 'ar'] as const) {
      setLanguageAction(lang);
      const htmls = [
        renderToStaticMarkup(<ContractorSitesView />),
        renderToStaticMarkup(<ContractorBoqView />),
        renderToStaticMarkup(<ContractorBillingView />),
        renderToStaticMarkup(<ContractorDailyLogsView />),
      ];
      for (const html of htmls) {
        expect(html.length).toBeGreaterThan(200);
        expect(html).not.toContain('feature_not_available_phase2');
        expect(html).not.toContain('undefined');
      }
    }
  });
});
});

// --- Source: phase3AgricultureDepth.test.tsx ---
describe("phase3AgricultureDepth.test.tsx", () => {
function initAgricultureWorkspace(
  role: 'gerant' | 'chef_culture' | 'zootechnicien' | 'magasinier' | 'comptable_agricole' = 'gerant'
) {
  let store!: ReturnType<typeof useAtriumStore>;
  const Probe: React.FC = () => {
    store = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  const agriBiz = store.businesses.find((b) => b.category === 'agriculture_farming');
  expect(agriBiz).toBeTruthy();
  if (agriBiz) {
    switchBusinessAction(agriBiz.id);
  }
  store.setActiveAgriRole(role);
  return store;
}

describe('Phase 3 Step 16 (7.16 agriculture_farming) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    initAgricultureWorkspace('gerant');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('enforces comptable_agricole routing, comptable alias, and 5.8 zootechnicien isolation', () => {
    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'comptable_agricole' },
        'finance'
      )
    ).toBe(true);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { currentUser: { role: 'comptable', roleRank: 2 } },
        'finance'
      )
    ).toBe(true);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'zootechnicien' },
        'registrations'
      )
    ).toBe(true);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'zootechnicien' },
        'shop'
      )
    ).toBe(false);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'zootechnicien' },
        'finance'
      )
    ).toBe(false);
  });

  it('auto-locks ready_harvest cycles on phytosanitary treatment and blocks weighbridge dispatch until DAR clears', () => {
    const parcel: AgriParcel = {
      id: 'prc_t1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      code: 'P-01',
      name: 'Serre Nord',
      surfaceHectares: 4,
      irrigationType: 'Drip',
      soilType: 'Limoneux',
      anrhAnnualQuotaM3: 15000,
      anrhConsumedM3: 4000,
      status: 'Harvesting',
      createdAt: '2026-01-01',
    };

    const cycle: AgriCropCycle = {
      id: 'cyc_t1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      parcelId: 'prc_t1',
      cropName: 'Tomates',
      variety: 'Saint-Pierre',
      campaignYear: 2026,
      sowingDate: '2026-03-01',
      projectedHarvestDate: '2026-06-01',
      surfaceAllocatedHa: 4,
      projectedYieldQtx: 800,
      actualYieldQtx: 0,
      currentPhase: 'ready_harvest',
      totalInputCostDzd: 100000,
      totalLaborCostDzd: 50000,
      totalMachineryCostDzd: 20000,
      createdAt: '2026-03-01',
    };

    const darEval = evaluateDarTreatmentOnCycle({
      parcel,
      cropCycle: cycle,
      treatmentDate: '2026-06-01',
      darDays: 7,
      referenceDate: '2026-06-01',
    });

    expect(darEval.triggeredLockoutOnReadyHarvest).toBe(true);
    expect(darEval.updatedCyclePhase).toBe('treatment_locked');
    expect(darEval.updatedParcelStatus).toBe('Growing');
    expect(darEval.harvestAllowedDate).toBe('2026-06-08');

    const lockedCycle: AgriCropCycle = {
      ...cycle,
      currentPhase: darEval.updatedCyclePhase!,
      activeDarLockoutUntil: darEval.harvestAllowedDate,
    };
    const treatment: AgriTreatmentLog = {
      id: 'trt_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      parcelId: 'prc_t1',
      cropCycleId: 'cyc_t1',
      treatmentDate: '2026-06-01',
      commercialProductName: 'Karate Zeon',
      activeIngredient: 'Lambda-cyhalothrine',
      targetPestDisease: 'Tuta absoluta',
      dosagePerHa: '0.3 L',
      darDays: 7,
      harvestAllowedDate: '2026-06-08',
      operatorName: 'Karim',
      createdAt: '2026-06-01',
    };

    const blockedHarvest = assertHarvestAllowedForParcel({
      parcelId: 'prc_t1',
      treatments: [treatment],
      cropCycles: [lockedCycle],
      harvestDate: '2026-06-04',
    });
    expect(blockedHarvest.allowed).toBe(false);
    expect(blockedHarvest.code).toBe('HARVEST_BLOCKED_BY_DAR');

    const clearedHarvest = assertHarvestAllowedForParcel({
      parcelId: 'prc_t1',
      treatments: [treatment],
      cropCycles: [{ ...lockedCycle, currentPhase: 'ready_harvest', activeDarLockoutUntil: undefined }],
      harvestDate: '2026-06-09',
    });
    expect(clearedHarvest.allowed).toBe(true);
  });

  it('rejects out-of-range tank temperatures and unexcluded antibiotic cows across multiple milking sessions', () => {
    const cows: AgriDairyCow[] = [
      {
        id: 'cow_ok',
        accountId: 'a1',
        businessId: 'b1',
        branchId: 'br1',
        staffId: 'st1',
        earTagNumber: 'DZ-16-001',
        nameOrNumber: 'La Blanche',
        breed: 'Holstein',
        birthDate: '2022-01-01',
        reproStatus: 'Lactation',
        lactationNumber: 2,
        dailyAvgLiters: 28,
        isInWithholdingLockout: false,
        createdAt: '2026-01-01',
      },
      {
        id: 'cow_ab',
        accountId: 'a1',
        businessId: 'b1',
        branchId: 'br1',
        staffId: 'st1',
        earTagNumber: 'DZ-16-002',
        nameOrNumber: 'Belle',
        breed: 'Montbeliarde',
        birthDate: '2021-05-01',
        reproStatus: 'Quarantaine',
        lactationNumber: 3,
        dailyAvgLiters: 24,
        isInWithholdingLockout: true,
        withholdingLockoutUntil: '2026-06-05',
        createdAt: '2026-01-01',
      },
    ];

    const hotTank = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-02',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 7.4,
      manualRejectedLiters: 12,
      dairyCows: cows,
    });
    expect(hotTank.approved).toBe(false);
    expect(hotTank.rejectionReason).toBe('TANK_TEMP_OUT_OF_RANGE');

    const zeroRejected = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-02',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 3.6,
      manualRejectedLiters: 0,
      dairyCows: cows,
    });
    expect(zeroRejected.approved).toBe(false);
    expect(zeroRejected.rejectionReason).toBe('ANTIBIOTIC_WITHHOLDING_UNEXCLUDED');

    const validMorning = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-02',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 3.6,
      manualRejectedLiters: 12,
      dairyCows: cows,
    });
    expect(validMorning.approved).toBe(true);
    expect(validMorning.activeWithholdingSessionsRemaining).toBeGreaterThanOrEqual(6);
    expect(validMorning.conformingLiters).toBe(288);
    expect(validMorning.onilSubsidyDzd).toBe(288 * 12);
  });

  it('guards ANRH irrigation quotas, pieceworker cash advances, weighbridge crate tare, and stock->P&L rollup', () => {
    const parcel: AgriParcel = {
      id: 'prc_a',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      code: 'P-A',
      name: 'Verger Mitidja',
      surfaceHectares: 5,
      irrigationType: 'Drip',
      soilType: 'Argileux',
      anrhAnnualQuotaM3: 10000,
      anrhConsumedM3: 9850,
      status: 'Growing',
      createdAt: '2026-01-01',
    };
    const quotaFail = evaluateAnrhIrrigationRequest({ parcel, requestedVolumeM3: 300 });
    expect(quotaFail.allowed).toBe(false);
    expect(quotaFail.code).toBe('ANRH_QUOTA_EXCEEDED');

    const advFail = validateWorkerPointageAdvance({
      cratesCollected: 20,
      ratePerCrateDzd: 65,
      cashAdvancePaidDzd: 1500,
    });
    expect(advFail.valid).toBe(false);
    expect(advFail.code).toBe('ADVANCE_EXCEEDS_EARNINGS');

    const wb = recalculateWeighbridgeTicket({
      grossWeightKg: 8000,
      truckTareKg: 3200,
      crateCount: 250,
      crateUnitTareKg: 1.8,
      unitPriceDzdPerKg: 100,
      mandataireFeePercent: 6,
      paymentMethod: 'bank_transfer',
    });
    expect(wb.totalCrateTareKg).toBe(450);
    expect(wb.netWeightKg).toBe(4350);
    expect(wb.subtotalProduceDzd).toBe(435000);
    expect(wb.netFarmPayoutDzd).toBe(408900);

    const stockItem: AgriStockItem = {
      id: 'stk_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      name: 'NPK 15-15-15',
      category: 'Engrais',
      unit: 'Kg',
      stockQuantity: 200,
      minThreshold: 50,
      unitCostDzd: 250,
      createdAt: '2026-01-01',
    };
    const consumed = computeStockConsumption({ item: stockItem, quantityUsed: 80 });
    expect(consumed.allowed).toBe(true);
    expect(consumed.newQuantity).toBe(120);
    expect(consumed.totalCostDzd).toBe(20000);

    const movement: AgriStockMovement = {
      id: 'mv_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      stockItemId: 'stk_1',
      itemName: 'NPK 15-15-15',
      movementType: 'out',
      quantity: 80,
      unitCostDzd: 250,
      totalCostDzd: consumed.totalCostDzd,
      parcelId: 'prc_a',
      cropCycleId: 'cyc_a',
      movementDate: '2026-06-01',
      createdAt: '2026-06-01',
    };
    const cycle: AgriCropCycle = {
      id: 'cyc_a',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      parcelId: 'prc_a',
      cropName: 'Clémentine',
      variety: 'Fine',
      campaignYear: 2026,
      sowingDate: '2026-01-01',
      projectedHarvestDate: '2026-11-01',
      surfaceAllocatedHa: 5,
      projectedYieldQtx: 150,
      actualYieldQtx: 0,
      currentPhase: 'vegetative',
      totalInputCostDzd: 0,
      totalLaborCostDzd: 10000,
      totalMachineryCostDzd: 5000,
      createdAt: '2026-01-01',
    };
    const ticket: AgriWeighbridgeTicket = {
      id: 'wt_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      ticketNumber: 'PES-1',
      buyerName: 'Grossiste',
      truckPlate: '16-123',
      parcelId: 'prc_a',
      cropDesignation: 'Clémentine',
      grossWeightKg: 8000,
      truckTareKg: 3200,
      crateCount: 250,
      crateUnitTareKg: 1.8,
      totalCrateTareKg: 450,
      netWeightKg: 4350,
      netWeightQuintaux: 43.5,
      unitPriceDzdPerKg: 100,
      subtotalProduceDzd: 435000,
      netFarmPayoutDzd: 408900,
      paymentMethod: 'bank_transfer',
      timbreFiscalDzd: 0,
      totalAmountDzd: 435000,
      paidAmountDzd: 408900,
      remainingDueDzd: 0,
      destinationWholesaleMarket: 'Boufarik',
      date: '2026-06-01',
      createdAt: '2026-06-01',
    };

    const cyclePnl = computeCropCycleProfitability({
      cycle,
      stockMovements: [movement],
      harvestTickets: [ticket],
    });
    expect(cyclePnl.inputCostDzd).toBe(20000);
    expect(cyclePnl.totalCostDzd).toBe(35000);
    expect(cyclePnl.grossMarginDzd).toBe(373900);

    const parcelPnl = computeParcelProfitability({
      parcel,
      cropCycles: [cycle],
      stockMovements: [movement],
      harvestTickets: [ticket],
      pointages: [],
    });
    expect(parcelPnl.grossMarginDzd).toBe(373900);
  });

  it('evaluates cold storage alerts, herd health calendar urgencies, and all 6 multi-trade modes', () => {
    const chamberEval = evaluateColdStorageChamber({
      id: 'csc_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      chamberCode: 'CF-01',
      name: 'Chambre 1',
      targetTempC: 2.0,
      currentTempC: 6.2,
      humidityPercent: 88,
      capacityTons: 50,
      occupiedTons: 42,
      createdAt: '2026-01-01',
    });
    expect(chamberEval.alertStatus).toBe('critical');
    expect(chamberEval.occupancyPct).toBe(84);

    const cal = evaluateHerdHealthCalendar(
      [
        {
          id: 'h1',
          accountId: 'a1',
          businessId: 'b1',
          branchId: 'br1',
          eventType: 'vaccination',
          title: 'Fièvre aphteuse',
          scheduledDate: '2026-05-01',
          status: 'scheduled',
          createdAt: '2026-01-01',
        },
        {
          id: 'h2',
          accountId: 'a1',
          businessId: 'b1',
          branchId: 'br1',
          eventType: 'deworming',
          title: 'Vermifuge',
          scheduledDate: '2026-05-15',
          status: 'scheduled',
          createdAt: '2026-01-01',
        },
      ] as AgriHerdHealthEvent[],
      '2026-05-10'
    );
    expect(cal[0].computedUrgency).toBe('overdue');
    expect(cal[1].computedUrgency).toBe('due_soon');

    expect(
      computePoultryBatchMetrics({
        initialBirds: 1000,
        deadBirds: 20,
        totalFeedKg: 3500,
        totalLiveWeightKg: 2100,
      }).fcr
    ).toBeCloseTo(1.67, 2);
    expect(
      computeSheepGoatHerdMetrics({
        breedingFemales: 50,
        offspringBorn: 65,
        weanedCount: 60,
        totalWeightGainKg: 975,
        daysPeriod: 60,
      }).prolificacyPct
    ).toBe(130);
    expect(
      computeBeekeepingYieldMetrics({
        totalHives: 40,
        activeHives: 36,
        honeyHarvestedKg: 540,
      }).avgKgPerHive
    ).toBe(15);
    expect(
      computeOlivePressingMetrics({
        olivesPressedKg: 5000,
        oilExtractedLiters: 1000,
        acidityPercent: 0.4,
      }).qualityClass
    ).toBe('Extra Vierge');
    expect(
      computeNurseryBatchMetrics({
        plantedCount: 1000,
        germinatedCount: 900,
        marketableCount: 850,
        unitPriceDzd: 300,
      }).estimatedRevenueDzd
    ).toBe(255000);
    expect(
      computePackingStationLotMetrics({
        inputWeightKg: 10000,
        caliberAKg: 7000,
        caliberBKg: 2000,
        rejectKg: 1000,
      }).packOutPct
    ).toBe(90);

    const sampleBatch: AgriTradeBatch = {
      id: 'b_poultry',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      tradeMode: 'poultry',
      batchCode: 'P-01',
      title: 'Poulet Chair',
      startDate: '2026-05-01',
      initialCount: 1000,
      currentCount: 980,
      lossCount: 20,
      inputWeightOrFeedKg: 3500,
      outputWeightOrUnits: 2100,
      status: 'active',
      createdAt: '2026-05-01',
    };
    expect(summarizeTradeBatchKpi(sampleBatch).primaryMetricLabel).toContain('980');
  });

  it('renders all Agriculture workspace views cleanly in FR, EN, and AR without undefined or hardcoded acc_01 leaks', () => {
    for (const lang of ['fr', 'en', 'ar'] as const) {
      setLanguageAction(lang);
      const htmls = [
        renderToStaticMarkup(<AgricultureDashboardView />),
        renderToStaticMarkup(<AgricultureParcelsView />),
        renderToStaticMarkup(<AgricultureCyclesView />),
        renderToStaticMarkup(<AgricultureLivestockView />),
        renderToStaticMarkup(<AgricultureHarvestView />),
        renderToStaticMarkup(<AgricultureWholesaleView />),
      ];
      for (const html of htmls) {
        expect(html.length).toBeGreaterThan(200);
        expect(html).not.toContain('undefined');
        expect(html).not.toContain('acc_01');
      }
    }
  });
});
});
