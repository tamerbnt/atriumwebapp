import { useMemo, useCallback, useEffect, useRef } from 'react';
import {
  LogisticsShipment,
  LogisticsManifest,
  TransportBag,
  CourierCashDischarge,
  StopDeskInventoryItem,
  MerchantRemittanceBatch,
  LogisticsParcelEvent,
  LogisticsDeliveryPod,
  LogisticsDriverPayout,
  LogisticsVehicleLog,
  LogisticsMerchantFeeInvoice,
  LogisticsCarrierIntegration,
  LogisticsFreightWaybill,
  LogisticsMovingQuote,
  LogisticsColdChainLog,
  LogisticsCustomsDossier,
  LogisticsTowingDispatch,
} from '../../../types';
import { computeAlgerianFiscalStamp, calculateCcpKey } from '../../../utils/logisticsRules';
import { validateRemittanceCcpBatch, buildMerchantFeeInvoiceSummary } from '../../../utils/logisticsDepth';
import {
  atriumActions,
  getGlobalState,
  selectCurrentBusinessConfigFromState,
  useAtriumSelector,
} from '../../../services/store';
import { resolveEffectiveTaxRate } from '../../../utils/organizationGovernanceEngine';
import { buildPermissionStateFromAppState, getAuditorBlockedMessage, guardCategoryHookApi } from '../../../utils/auditorGuard';
import { dzdToCentimes } from '../../../utils/money';
import { emitGuideAction } from '../../../guide/guideStore';
import type { Dispatch, SetStateAction } from 'react';
import {
  cloneSnapshot,
  pickLocalizedText,
  registerUndoEntry,
} from '../../../services/undoEngine';
import { isSupabaseConfigured, logisticsService, realtimeService, syncCoordinator, subscribeConcurrencyResolutions, runWithConcurrency } from '../../../lib/supabase';
import { generateIdempotencyKey } from '../../../lib/supabase/offlineQueue';
import { isDemoModeEnabled } from '../../../lib/supabase/tenantContext';
import { DEMO_SEED_ACCOUNT_ID, DEMO_SEED_STAFF_ID } from '../../../services/seedData';
import { createCollectionContract, runTrackedSyncWrite } from '../../../lib/dataAccessContract';
import {
  getUnifiedSliceSnapshot,
  hydrateUnifiedSliceFromRemote,
  pruneUnifiedBranchSlice,
  registerUnifiedCategoryHydrator,
  setUnifiedSliceValue,
  useUnifiedBranchSlice,
} from '../../../lib/unifiedCategoryStore';
import { isPhase2_5TableQuarantined } from '../../../config/featureFlags';

export function nextLogisticsSequentialCode(docKey: string, prefix: string, pad = 5): string {
  const year = new Date().getFullYear();
  const map = getUnifiedSliceSnapshot<Record<string, number>>(
    'global',
    'logistics_seq_counters',
    {},
    'atrium_logistics_local_seq_v1'
  );
  const current = Number((map && map[docKey]) || 0) + 1;
  setUnifiedSliceValue<Record<string, number>>(
    'global',
    'logistics_seq_counters',
    (prev) => ({ ...(prev || {}), [docKey]: current }),
    {},
    'atrium_logistics_local_seq_v1'
  );
  return `${prefix}-${year}-${String(current).padStart(pad, '0')}`;
}

function allocLogisticsDocNumber(docKey: string, prefix: string): string {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const allocated = atriumActions.allocateDocumentNumber(docKey, today, prefix);
    if (allocated?.formattedNumber) return allocated.formattedNumber;
  } catch {
    // Store org context may be absent in isolated hook unit tests
  }
  return nextLogisticsSequentialCode(docKey, prefix);
}

const daysAgoDate = (daysAgo: number): string => {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  return d.toISOString().slice(0, 10);
};

const daysAgoIso = (daysAgo: number, timeUtc = '09:00:00Z'): string => {
  return `${daysAgoDate(daysAgo)}T${timeUtc}`;
};

const INITIAL_SHIPMENTS: LogisticsShipment[] = [
  {
    id: 'ship_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88912',
    merchantName: 'Boutique E-commerce Électro SARL',
    recipientName: 'Abdelkader Meziani',
    recipientPhone: '0555 41 22 33',
    destinationWilaya: '16 - Alger (Kouba)',
    destinationAddress: 'Cité Oasis, Bâtiment 4, Kouba',
    codAmountDzd: 8500,
    shippingFeeDzd: 600,
    stampDutyDzd: computeAlgerianFiscalStamp(8500),
    weightKg: 1.8,
    deliveryMode: 'HomeDelivery',
    dimensionsCm: { length: 25, width: 20, height: 10 },
    bagId: 'bag_01',
    status: 'OutForDelivery',
    assignedDriverName: 'Farid Belhadj (Van 04)',
    createdAt: daysAgoIso(0, '08:00:00Z'),
  },
  {
    id: 'ship_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88913',
    merchantName: 'Cosmétique Bio Alger',
    recipientName: 'Amina Saidi',
    recipientPhone: '0661 99 88 11',
    destinationWilaya: '31 - Oran (Bir El Djir)',
    destinationAddress: 'Résidence El Bahia, Oran',
    codAmountDzd: 14200,
    shippingFeeDzd: 900,
    stampDutyDzd: computeAlgerianFiscalStamp(14200),
    weightKg: 0.9,
    deliveryMode: 'HomeDelivery',
    dimensionsCm: { length: 15, width: 12, height: 8 },
    bagId: 'bag_01',
    status: 'Delivered',
    assignedDriverName: 'Hamid Benali (Oran Sud)',
    createdAt: daysAgoIso(1, '09:00:00Z'),
  },
  {
    id: 'ship_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88914',
    merchantName: 'Mode & Tissus Constantine',
    recipientName: 'Karim Bouzid',
    recipientPhone: '0770 12 34 56',
    destinationWilaya: '25 - Constantine (Sidi Mabrouk)',
    destinationAddress: 'Boulevard de l\'ALN, Cité 500 Logts',
    codAmountDzd: 6800,
    shippingFeeDzd: 850,
    stampDutyDzd: computeAlgerianFiscalStamp(6800),
    weightKg: 2.4,
    deliveryMode: 'StopDesk',
    stopDeskShelfCode: 'RACK-B-04',
    pickupOtpCode: '7492',
    bagId: 'bag_02',
    status: 'ReceivedAtHub',
    createdAt: daysAgoIso(0, '07:30:00Z'),
  },
  {
    id: 'ship_04',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88915',
    merchantName: 'Quincaillerie & Outillage Sétif',
    recipientName: 'Youcef Hamdi',
    recipientPhone: '0550 88 77 66',
    destinationWilaya: '19 - Sétif (El Eulma)',
    destinationAddress: 'Rue Dubai, Centre Commercial',
    codAmountDzd: 28500,
    shippingFeeDzd: 1050,
    stampDutyDzd: computeAlgerianFiscalStamp(28500),
    weightKg: 6.2,
    deliveryMode: 'HomeDelivery',
    dimensionsCm: { length: 40, width: 30, height: 25 },
    bagId: 'bag_03',
    status: 'Sorted',
    assignedDriverName: 'Sofiane (Ligne Est)',
    createdAt: daysAgoIso(0, '08:15:00Z'),
  },
  {
    id: 'ship_05',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88916',
    merchantName: 'High-Tech Phone Bab Ezzouar',
    recipientName: 'Lina Cherif',
    recipientPhone: '0672 33 44 55',
    destinationWilaya: '16 - Alger (Hydra)',
    destinationAddress: 'Val d\'Hydra, Villa N° 12',
    codAmountDzd: 45000,
    shippingFeeDzd: 600,
    stampDutyDzd: computeAlgerianFiscalStamp(45000),
    weightKg: 0.5,
    deliveryMode: 'HomeDelivery',
    status: 'OutForDelivery',
    assignedDriverName: 'Farid Belhadj (Van 04)',
    createdAt: daysAgoIso(0, '09:20:00Z'),
  },
  {
    id: 'ship_06',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88917',
    merchantName: 'Artisanat & Décoration Blida',
    recipientName: 'Omar Benyahia',
    recipientPhone: '0560 11 22 88',
    destinationWilaya: '09 - Blida (Ouled Yaich)',
    destinationAddress: 'Cité des Roses, Bât A3',
    codAmountDzd: 5200,
    shippingFeeDzd: 700,
    stampDutyDzd: computeAlgerianFiscalStamp(5200),
    weightKg: 3.1,
    deliveryMode: 'StopDesk',
    stopDeskShelfCode: 'RACK-A-01',
    pickupOtpCode: '3189',
    status: 'ReceivedAtHub',
    createdAt: daysAgoIso(1, '06:50:00Z'),
  },
  {
    id: 'ship_07',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88918',
    merchantName: 'Librairie Universitaire Alger',
    recipientName: 'Pr. Mourad Kaci',
    recipientPhone: '021 77 88 99',
    destinationWilaya: '06 - Béjaïa (El Kseur)',
    destinationAddress: 'Campus Amizour, Faculté des Sciences',
    codAmountDzd: 3400,
    shippingFeeDzd: 850,
    stampDutyDzd: computeAlgerianFiscalStamp(3400),
    weightKg: 4.0,
    deliveryMode: 'HomeDelivery',
    status: 'Postponed',
    returnReasonCode: 'REC_POSTPONED',
    attemptCount: 1,
    assignedDriverName: 'Tariq (Van Béjaïa)',
    createdAt: daysAgoIso(2, '14:10:00Z'),
  },
  {
    id: 'ship_08',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88919',
    merchantName: 'Dattes & Terroir Sud Tolga',
    recipientName: 'Bilal Hadjadj',
    recipientPhone: '0662 55 44 11',
    destinationWilaya: '30 - Ouargla (Hassi Messaoud)',
    destinationAddress: 'Base de Vie CTP N° 8, Zone Industrielle',
    codAmountDzd: 16500,
    shippingFeeDzd: 1350,
    stampDutyDzd: computeAlgerianFiscalStamp(16500),
    weightKg: 8.5,
    deliveryMode: 'StopDesk',
    stopDeskShelfCode: 'RACK-SUD-03',
    pickupOtpCode: '5821',
    bagId: 'bag_04',
    status: 'HubIntake',
    createdAt: daysAgoIso(0, '10:00:00Z'),
  },
  {
    id: 'ship_09',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88920',
    merchantName: 'Chaussures & Maroquinerie Tlemcen',
    recipientName: 'Samir Mansouri',
    recipientPhone: '0771 90 80 70',
    destinationWilaya: '13 - Tlemcen (Mansourah)',
    destinationAddress: 'Boulevard Pasteur, N° 45',
    codAmountDzd: 9800,
    shippingFeeDzd: 850,
    stampDutyDzd: computeAlgerianFiscalStamp(9800),
    weightKg: 1.5,
    deliveryMode: 'HomeDelivery',
    status: 'Returned',
    returnReasonCode: 'REC_REFUSED_DEFECT',
    attemptCount: 3,
    createdAt: daysAgoIso(3, '11:00:00Z'),
  },
  {
    id: 'ship_10',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88921',
    merchantName: 'Bijoux & Accessoires Didouche',
    recipientName: 'Fatma Zohra Bensaada',
    recipientPhone: '0552 14 25 36',
    destinationWilaya: '16 - Alger (Alger Centre)',
    destinationAddress: 'Rue Didouche Mourad, N° 78',
    codAmountDzd: 22000,
    shippingFeeDzd: 600,
    stampDutyDzd: computeAlgerianFiscalStamp(22000),
    weightKg: 0.4,
    deliveryMode: 'HomeDelivery',
    status: 'Delivered',
    assignedDriverName: 'Farid Belhadj (Van 04)',
    createdAt: daysAgoIso(0, '08:45:00Z'),
  },
  {
    id: 'ship_11',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88922',
    merchantName: 'Pièces Auto Express Oued Smar',
    recipientName: 'Khaled Djerba',
    recipientPhone: '0670 45 67 89',
    destinationWilaya: '23 - Annaba (El Bouni)',
    destinationAddress: 'Zone Artisanale, Lot 14',
    codAmountDzd: 36000,
    shippingFeeDzd: 1100,
    stampDutyDzd: computeAlgerianFiscalStamp(36000),
    weightKg: 7.8,
    deliveryMode: 'HomeDelivery',
    dimensionsCm: { length: 45, width: 35, height: 20 },
    bagId: 'bag_02',
    status: 'Sorted',
    createdAt: daysAgoIso(1, '09:50:00Z'),
  },
  {
    id: 'ship_12',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    trackingCode: 'ATR-EXP-88923',
    merchantName: 'Sahara Equipement Sud',
    recipientName: 'Tahar Ag Othman',
    recipientPhone: '0663 88 11 22',
    destinationWilaya: '11 - Tamanrasset (In Guezzam)',
    destinationAddress: 'Quartier Tahaggart, Centre Ville',
    codAmountDzd: 18500,
    shippingFeeDzd: 1750,
    stampDutyDzd: computeAlgerianFiscalStamp(18500),
    weightKg: 3.5,
    deliveryMode: 'StopDesk',
    stopDeskShelfCode: 'RACK-SUD-01',
    pickupOtpCode: '9012',
    bagId: 'bag_04',
    status: 'HubIntake',
    createdAt: daysAgoIso(2, '11:10:00Z'),
  },
];

const INITIAL_BAGS: TransportBag[] = [
  {
    id: 'bag_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    bagCode: 'BAG-16-ORN-0042',
    originHubWilaya: 16,
    destinationHubWilaya: 31,
    securitySealNumber: 'SL-994821',
    shipmentIds: ['ship_01', 'ship_02'],
    totalItemCount: 2,
    totalWeightKg: 2.7,
    status: 'Sealed',
    sealedAt: daysAgoIso(0, '08:15:00Z'),
  },
  {
    id: 'bag_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    bagCode: 'BAG-16-CST-0019',
    originHubWilaya: 16,
    destinationHubWilaya: 25,
    securitySealNumber: 'SL-884210',
    shipmentIds: ['ship_03', 'ship_11'],
    totalItemCount: 2,
    totalWeightKg: 10.2,
    status: 'InTransit',
    sealedAt: daysAgoIso(0, '07:45:00Z'),
  },
  {
    id: 'bag_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    bagCode: 'BAG-16-STF-0033',
    originHubWilaya: 16,
    destinationHubWilaya: 19,
    securitySealNumber: 'SL-771904',
    shipmentIds: ['ship_04'],
    totalItemCount: 1,
    totalWeightKg: 6.2,
    status: 'Open',
  },
  {
    id: 'bag_04',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    bagCode: 'BAG-16-SUD-0005',
    originHubWilaya: 16,
    destinationHubWilaya: 30,
    securitySealNumber: 'SL-662890',
    shipmentIds: ['ship_08', 'ship_12'],
    totalItemCount: 2,
    totalWeightKg: 12.0,
    status: 'Open',
  },
];

const INITIAL_MANIFESTS: LogisticsManifest[] = [
  {
    id: 'man_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    manifestNumber: 'LVR-2026-041',
    driverName: 'Farid Belhadj',
    driverPhone: '0550 77 66 55',
    driverNin: '198416024001928374',
    vehiclePlate: '04123-119-16',
    transportCardNumber: 'CT-2025-16-9921',
    zoneWilaya: 'Alger Est & Centre (Kouba, Hydra, Alger Centre)',
    originHub: 'Hub National Baraki 16',
    destinationHub: 'Dépôt Alger Centre',
    bagIds: ['bag_01'],
    sealNumbers: ['SL-994821'],
    shipmentIds: ['ship_01', 'ship_05', 'ship_10'],
    totalShipmentsCount: 18,
    totalCodExpectedDzd: 145000,
    totalCodCollectedDzd: 110000,
    totalGrossWeightKg: 28.5,
    dispatchDate: daysAgoDate(0),
    status: 'Dispatched',
    createdAt: daysAgoIso(0, '08:30:00Z'),
  },
  {
    id: 'man_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    manifestNumber: 'LVR-2026-042',
    driverName: 'Hamid Benali',
    driverPhone: '0661 22 33 44',
    driverNin: '197931012004819203',
    vehiclePlate: '09812-121-31',
    transportCardNumber: 'CT-2025-31-4012',
    zoneWilaya: 'Ligne Principale Ouest (Oran - Bir El Djir)',
    originHub: 'Hub National Baraki 16',
    destinationHub: 'Hub Régional Oran Es Sénia',
    bagIds: ['bag_01'],
    sealNumbers: ['SL-994821'],
    shipmentIds: ['ship_02'],
    totalShipmentsCount: 32,
    totalCodExpectedDzd: 380000,
    totalCodCollectedDzd: 380000,
    totalGrossWeightKg: 85.0,
    dispatchDate: daysAgoDate(1),
    status: 'Completed',
    createdAt: daysAgoIso(1, '06:00:00Z'),
  },
  {
    id: 'man_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    manifestNumber: 'LVR-2026-043',
    driverName: 'Sofiane Merzoug',
    driverPhone: '0770 55 44 33',
    driverNin: '198825001009182341',
    vehiclePlate: '12490-120-25',
    transportCardNumber: 'CT-2025-25-8819',
    zoneWilaya: 'Ligne Est & Hauts Plateaux (Sétif, Constantine)',
    originHub: 'Hub National Baraki 16',
    destinationHub: 'Hub Régional Constantine Zouaghi',
    bagIds: ['bag_02', 'bag_03'],
    sealNumbers: ['SL-884210', 'SL-771904'],
    shipmentIds: ['ship_03', 'ship_04', 'ship_11'],
    totalShipmentsCount: 24,
    totalCodExpectedDzd: 265000,
    totalCodCollectedDzd: 0,
    totalGrossWeightKg: 64.0,
    dispatchDate: daysAgoDate(0),
    status: 'Dispatched',
    createdAt: daysAgoIso(0, '07:15:00Z'),
  },
];

const INITIAL_DISCHARGES: CourierCashDischarge[] = [
  {
    id: 'dech_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    cashierStaffId: DEMO_SEED_STAFF_ID,
    courierStaffId: 'staff_driver_01',
    manifestId: 'man_02',
    dischargeNumber: 'DECH-2026-0891',
    deliveredCount: 32,
    returnedCount: 0,
    expectedCodDzd: 380000,
    actualCashTurnedInDzd: 380000,
    discrepancyDzd: 0,
    banknotesCount: {
      note2000: 160,
      note1000: 50,
      note500: 20,
      note200: 0,
      coins: 0,
    },
    courierSignatureConfirmed: true,
    status: 'Clean',
    timestamp: daysAgoIso(1, '18:30:00Z'),
  },
  {
    id: 'dech_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    cashierStaffId: DEMO_SEED_STAFF_ID,
    courierStaffId: 'staff_driver_02',
    manifestId: 'man_01',
    dischargeNumber: 'DECH-2026-0892',
    deliveredCount: 12,
    returnedCount: 2,
    expectedCodDzd: 110000,
    actualCashTurnedInDzd: 109000,
    discrepancyDzd: -1000,
    banknotesCount: {
      note2000: 45,
      note1000: 17,
      note500: 4,
      note200: 0,
      coins: 0,
    },
    courierSignatureConfirmed: true,
    status: 'Shortage',
    timestamp: daysAgoIso(0, '17:00:00Z'),
  },
];

const INITIAL_REMITTANCES: MerchantRemittanceBatch[] = [
  {
    id: 'rem_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    batchNumber: 'LOT-CCP-2026-01',
    merchantName: 'Boutique E-commerce Électro SARL',
    ccpAccount: '0012345678',
    ccpKey: calculateCcpKey('0012345678'),
    grossCodDzd: 142000,
    shippingFeesDzd: 8400,
    returnFeesDzd: 800,
    netPayoutDzd: 132800,
    paymentChannel: 'AlgeriePoste_SFP01',
    status: 'Executed',
    executedAt: daysAgoIso(1, '16:00:00Z'),
  },
  {
    id: 'rem_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    staffId: DEMO_SEED_STAFF_ID,
    batchNumber: 'LOT-CCP-2026-02',
    merchantName: 'Cosmétique Bio Alger',
    ccpAccount: '0023456789',
    ccpKey: calculateCcpKey('0023456789'),
    grossCodDzd: 88500,
    shippingFeesDzd: 5400,
    returnFeesDzd: 0,
    netPayoutDzd: 83100,
    paymentChannel: 'BaridiMob',
    status: 'Approved',
  },
];

const INITIAL_VEHICLE_LOGS: LogisticsVehicleLog[] = [
  {
    id: 'vlog_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    vehiclePlate: '01452-120-16',
    logKind: 'Fuel',
    odometerKm: 142810,
    liters: 68,
    costDzd: 4420,
    providerName: 'Station Naftal Baraki',
    notes: 'Plein Gasoil utilitaire Iveco',
    loggedAt: daysAgoDate(0),
  },
  {
    id: 'vlog_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    vehiclePlate: '12490-120-25',
    logKind: 'Maintenance',
    odometerKm: 204500,
    liters: 0,
    costDzd: 28500,
    providerName: 'Garage Poids Lourds Zouaghi',
    notes: 'Vidange complète + plaquettes freins avant',
    loggedAt: daysAgoDate(2),
  },
];

const INITIAL_CARRIER_INTEGRATIONS: LogisticsCarrierIntegration[] = [
  {
    id: 'int_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    storeName: 'Boutique E-commerce Électro SARL',
    platform: 'WooCommerce',
    webhookUrl: 'https://electro-dz.example/wp-json/wc/v3/webhooks/atrium',
    signingSecretHint: 'whsec_***4f19',
    isActive: true,
    lastSyncedAt: daysAgoIso(0, '09:15:00Z'),
    ordersImportedCount: 142,
  },
  {
    id: 'int_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    storeName: 'Cosmétique Bio Alger',
    platform: 'YouCan',
    webhookUrl: 'https://cosmetique-bio.youcan.shop/api/hooks/shipping',
    signingSecretHint: 'whsec_***8b22',
    isActive: true,
    lastSyncedAt: daysAgoIso(0, '08:40:00Z'),
    ordersImportedCount: 89,
  },
];

const INITIAL_FREIGHT_WAYBILLS: LogisticsFreightWaybill[] = [
  {
    id: 'frt_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    waybillNumber: 'FRT-2026-00001',
    shipperName: 'Complexe Agro-Industriel Béjaïa',
    consigneeName: 'Grossiste Ouest Oran',
    originWilaya: '06 - Béjaïa',
    destinationWilaya: '31 - Oran',
    cargoDescription: '18 Palettes huile raffinée',
    weightTons: 18.5,
    distanceKm: 640,
    ratePerKmDzd: 165,
    fuelSurchargePercent: 8,
    loadingFeeDzd: 6500,
    totalTtcDzd: 143462,
    vehiclePlate: '12490-120-25',
    status: 'InTransit',
    createdAt: daysAgoIso(0, '06:00:00Z'),
  },
];

const INITIAL_MOVING_QUOTES: LogisticsMovingQuote[] = [
  {
    id: 'mov_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    quoteNumber: 'DEV-2026-00001',
    clientName: 'Cabinet Architecture Hydra',
    originAddress: 'Rue Paradou, Hydra, Alger',
    destinationAddress: 'Pépinière El Achour, Alger',
    volumeM3: 24,
    distanceKm: 18,
    originFloor: 3,
    destinationFloor: 1,
    hasElevatorOrigin: false,
    hasElevatorDest: true,
    packingIncluded: true,
    crewSize: 4,
    totalTtcDzd: 120937,
    moveDate: daysAgoDate(-3),
    status: 'Confirmed',
    createdAt: daysAgoIso(1, '11:20:00Z'),
  },
];

const INITIAL_COLD_CHAIN_LOGS: LogisticsColdChainLog[] = [
  {
    id: 'cold_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    vehiclePlate: '08821-121-16',
    cargoType: 'Réactifs Labo & Chaîne Froid',
    recordedTempC: 4.2,
    minAllowedTempC: 2,
    maxAllowedTempC: 8,
    excursionMinutes: 0,
    complianceStatus: 'Compliant',
    requiresQuarantine: false,
    recordedAt: daysAgoIso(0, '09:30:00Z'),
  },
];

const INITIAL_CUSTOMS_DOSSIERS: LogisticsCustomsDossier[] = [
  {
    id: 'cust_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    dossierNumber: 'D10-2026-00001',
    importerName: 'Import Tech Equipment SARL',
    blAwbReference: 'MSCU4918273',
    portName: 'Port d\'Alger (Djenan El Mabrouk)',
    hsCode: '8471.49.00',
    fobValueDzd: 4200000,
    freightDzd: 380000,
    insuranceDzd: 45000,
    customsDutyRatePercent: 15,
    totalPayableDzd: 1697663,
    status: 'Inspecting',
    createdAt: daysAgoIso(1, '14:00:00Z'),
  },
];

const INITIAL_TOWING_DISPATCHES: LogisticsTowingDispatch[] = [
  {
    id: 'tow_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    dispatchNumber: 'TOW-2026-00001',
    callerName: 'Mourad Tlemcani',
    callerPhone: '0551 22 33 44',
    vehicleClass: 'Utilitaire',
    pickupLocation: 'Autoroute Est-Ouest PK 42 (Lakhdaria)',
    dropoffLocation: 'Atelier Renault Rouiba',
    distanceKm: 36,
    isNightOrWeekend: false,
    needsWinchExtraction: true,
    totalDzd: 17400,
    status: 'OnScene',
    createdAt: daysAgoIso(0, '10:10:00Z'),
  },
];

const INITIAL_PARCEL_EVENTS: LogisticsParcelEvent[] = [
  {
    id: 'evt_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_logistics',
    branchId: 'branch_logistics_main',
    parcelId: 'ship_01',
    trackingCode: 'ATR-EXP-88912',
    status: 'OutForDelivery',
    location: '16 - Alger (Kouba)',
    notes: 'Remis au livreur Farid Belhadj (Tournée matin)',
    notificationChannel: 'whatsapp',
    notificationRecipient: '0555 41 22 33',
    notificationStatus: 'Sent',
    occurredAt: daysAgoIso(0, '08:45:00Z'),
  },
];

registerUnifiedCategoryHydrator('logistics_delivery', ({ branchId, updatedAfter, onlyTables }) => {
  const tier1Tasks: Array<() => Promise<void>> = [];
  const tier2Tasks: Array<() => Promise<void>> = [];
  const should = (tbl: string) => !onlyTables || onlyTables.has(tbl);

  if (should('logistics_parcels')) {
    tier1Tasks.push(async () => {
      const rows = await logisticsService.fetchShipments(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        const next = hydrateUnifiedSliceFromRemote(branchId, 'logistics_shipments', rows as LogisticsShipment[], {
          legacyLocalStorageKey: 'atrium_logistics_shipments_v2',
        });
        atriumActions.syncGroupBEntities({ logisticsShipments: next }, branchId);
      }
    });
  }
  if (should('logistics_courier_bags')) {
    tier2Tasks.push(async () => {
      const rows = await logisticsService.fetchBags(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'logistics_bags', rows as TransportBag[], {
          legacyLocalStorageKey: 'atrium_logistics_bags_v2',
        });
      }
    });
  }
  if (should('logistics_fleet')) {
    tier2Tasks.push(async () => {
      const rows = await logisticsService.fetchManifests(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'logistics_manifests', rows as LogisticsManifest[], {
          legacyLocalStorageKey: 'atrium_logistics_manifests_v2',
        });
      }
    });
  }
  if (should('logistics_discharges')) {
    tier2Tasks.push(async () => {
      const rows = await logisticsService.fetchDischarges(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'logistics_discharges', rows as CourierCashDischarge[], {
          legacyLocalStorageKey: 'atrium_logistics_discharges_v2',
        });
      }
    });
  }
  if (should('logistics_remittances')) {
    tier2Tasks.push(async () => {
      const rows = await logisticsService.fetchRemittances(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'logistics_remittances', rows as MerchantRemittanceBatch[], {
          legacyLocalStorageKey: 'atrium_logistics_remittances_v2',
        });
      }
    });
  }

  return { tier1Tasks, tier2Tasks };
});

export const useLogisticsData = () => {
  const currentBranchId = useAtriumSelector((s) => s.currentBranchId);
  const currentBusinessId = useAtriumSelector((s) => s.currentBusinessId);
  const currentAccountId = useAtriumSelector((s) => s.account.id);
  const currentStaffId = useAtriumSelector((s) => s.currentUser.id);
  const language = useAtriumSelector((s) => s.language);
  const businessConfig = useAtriumSelector(selectCurrentBusinessConfigFromState);
  const activeBranchId = currentBranchId || 'branch_logistics_main';
  const activeBusinessId = currentBusinessId || 'biz_logistics';
  const belongsToActiveBranch = useCallback(
    (item: { branchId?: string; facilityId?: string }) =>
      (item.branchId || item.facilityId || 'branch_logistics_main') === activeBranchId,
    [activeBranchId]
  );
  const withBranch = <T extends object>(item: T): T =>
    ({
      ...item,
      accountId:
        (item as { accountId?: string }).accountId ||
        currentAccountId ||
        '',
      businessId: (item as { businessId?: string }).businessId || currentBusinessId || 'biz_logistics',
      branchId: (item as { branchId?: string }).branchId || activeBranchId,
      staffId: (item as { staffId?: string }).staffId || currentStaffId || '',
    }) as T;

  const [shipments, setShipments] = useUnifiedBranchSlice<LogisticsShipment[]>(
    'logistics_shipments',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_SHIPMENTS : []),
    'atrium_logistics_shipments_v2'
  );
  const [bags, setBags] = useUnifiedBranchSlice<TransportBag[]>(
    'logistics_bags',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_BAGS : []),
    'atrium_logistics_bags_v2'
  );
  const [manifests, setManifests] = useUnifiedBranchSlice<LogisticsManifest[]>(
    'logistics_manifests',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_MANIFESTS : []),
    'atrium_logistics_manifests_v2'
  );
  const [discharges, setDischarges] = useUnifiedBranchSlice<CourierCashDischarge[]>(
    'logistics_discharges',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_DISCHARGES : []),
    'atrium_logistics_discharges_v2'
  );
  const [remittances, setRemittances] = useUnifiedBranchSlice<MerchantRemittanceBatch[]>(
    'logistics_remittances',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_REMITTANCES : []),
    'atrium_logistics_remittances_v2'
  );
  const [settledIds, setSettledIds] = useUnifiedBranchSlice<string[]>(
    'logistics_settled_ids',
    activeBranchId,
    () => (isDemoModeEnabled() ? ['ship_02'] : []),
    'atrium_logistics_settled_ids_v2'
  );
  const [parcelEvents, setParcelEvents] = useUnifiedBranchSlice<LogisticsParcelEvent[]>(
    'logistics_events',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_PARCEL_EVENTS : []),
    'atrium_logistics_events_v2'
  );
  const [pods, setPods] = useUnifiedBranchSlice<LogisticsDeliveryPod[]>(
    'logistics_pods',
    activeBranchId,
    [],
    'atrium_logistics_pods_v2'
  );
  const [driverPayouts, setDriverPayouts] = useUnifiedBranchSlice<LogisticsDriverPayout[]>(
    'logistics_driver_payouts',
    activeBranchId,
    [],
    'atrium_logistics_driver_payouts_v2'
  );
  const [vehicleLogs, setVehicleLogs] = useUnifiedBranchSlice<LogisticsVehicleLog[]>(
    'logistics_vehicle_logs',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_VEHICLE_LOGS : []),
    'atrium_logistics_vehicle_logs_v2'
  );
  const [merchantFeeInvoices, setMerchantFeeInvoices] = useUnifiedBranchSlice<LogisticsMerchantFeeInvoice[]>(
    'logistics_merchant_invoices',
    activeBranchId,
    [],
    'atrium_logistics_merchant_invoices_v2'
  );
  const [carrierIntegrations, setCarrierIntegrations] = useUnifiedBranchSlice<LogisticsCarrierIntegration[]>(
    'logistics_integrations',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CARRIER_INTEGRATIONS : []),
    'atrium_logistics_integrations_v2'
  );
  const [freightWaybills, setFreightWaybills] = useUnifiedBranchSlice<LogisticsFreightWaybill[]>(
    'logistics_freight_waybills',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_FREIGHT_WAYBILLS : []),
    'atrium_logistics_freight_waybills_v2'
  );
  const [movingQuotes, setMovingQuotes] = useUnifiedBranchSlice<LogisticsMovingQuote[]>(
    'logistics_moving_quotes',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_MOVING_QUOTES : []),
    'atrium_logistics_moving_quotes_v2'
  );
  const [coldChainLogs, setColdChainLogs] = useUnifiedBranchSlice<LogisticsColdChainLog[]>(
    'logistics_cold_chain',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_COLD_CHAIN_LOGS : []),
    'atrium_logistics_cold_chain_v2'
  );
  const [customsDossiers, setCustomsDossiers] = useUnifiedBranchSlice<LogisticsCustomsDossier[]>(
    'logistics_customs',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CUSTOMS_DOSSIERS : []),
    'atrium_logistics_customs_v2'
  );
  const [towingDispatches, setTowingDispatches] = useUnifiedBranchSlice<LogisticsTowingDispatch[]>(
    'logistics_towing',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_TOWING_DISPATCHES : []),
    'atrium_logistics_towing_v2'
  );

  const trackLogisticsWrite = useCallback(
    <TResult,>(
      table: string,
      recordId: string,
      entityLabel: string,
      write: () => Promise<TResult>,
      opts?: { opId?: string; undoEntryId?: string; emitPillToast?: boolean; pillTitle?: string }
    ) =>
      runTrackedSyncWrite<TResult>({
        branchId: activeBranchId,
        category: 'logistics_delivery',
        vertical: 'logistics_delivery',
        table,
        recordId,
        entityLabel,
        opId: opts?.opId,
        undoEntryId: opts?.undoEntryId,
        emitPillToast: opts?.emitPillToast,
        pillTitle: opts?.pillTitle,
        write,
      }),
    [activeBranchId]
  );

  useEffect(() => {
    atriumActions.syncGroupBEntities({ logisticsShipments: shipments }, activeBranchId);
  }, [shipments, activeBranchId]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    void atriumActions.ensureCategoryHydrated(activeBranchId, 'logistics_delivery');
  }, [activeBranchId]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    const watchedTables = [
      'logistics_parcels',
      'logistics_courier_bags',
      'logistics_fleet',
      'logistics_discharges',
      'logistics_remittances',
    ].filter((tbl) => !isPhase2_5TableQuarantined(tbl));

    return realtimeService.subscribeTableChanges(watchedTables, (changedTables, deletedIdsByTable) => {
      const prune = (table: string, sliceKey: string) => {
        const ids = deletedIdsByTable[table];
        if (!ids || ids.length === 0) return;
        pruneUnifiedBranchSlice(activeBranchId, sliceKey, ids);
      };

      prune('logistics_parcels', 'logistics_shipments');
      prune('logistics_courier_bags', 'logistics_bags');
      prune('logistics_fleet', 'logistics_manifests');
      prune('logistics_discharges', 'logistics_discharges');
      prune('logistics_remittances', 'logistics_remittances');

      const changedSet = new Set(changedTables);
      const tasks: Array<() => Promise<void>> = [];

      const queueRefresh = <T extends { id: string }>(
        table: string,
        sliceKey: string,
        fetcher: (branchId: string) => Promise<T[]>
      ) => {
        if (!changedSet.has(table)) return;
        tasks.push(async () => {
          const rows = await fetcher(activeBranchId);
          if (!cancelled && Array.isArray(rows) && rows.length > 0) {
            hydrateUnifiedSliceFromRemote(activeBranchId, sliceKey, rows);
          }
        });
      };

      queueRefresh('logistics_parcels', 'logistics_shipments', logisticsService.fetchShipments);
      queueRefresh('logistics_courier_bags', 'logistics_bags', logisticsService.fetchBags);
      queueRefresh('logistics_fleet', 'logistics_manifests', logisticsService.fetchManifests);
      queueRefresh('logistics_discharges', 'logistics_discharges', logisticsService.fetchDischarges);
      queueRefresh('logistics_remittances', 'logistics_remittances', logisticsService.fetchRemittances);

      if (tasks.length > 0) {
        void syncCoordinator.runSingleFlight(
          `logistics:rt:${activeBranchId}:${[...changedSet].sort().join(',')}`,
          () => runWithConcurrency(tasks, 4)
        );
      }
    });
  }, [activeBranchId]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    const unsub = subscribeConcurrencyResolutions((evt) => {
      if (isPhase2_5TableQuarantined(evt.table)) return;
      const tasks: Array<() => Promise<void>> = [];
      const refreshOn = <T extends { id: string }>(
        table: string,
        sliceKey: string,
        fetcher: (branchId: string) => Promise<T[]>
      ) => {
        if (evt.table !== table) return;
        tasks.push(async () => {
          const rows = await fetcher(activeBranchId);
          if (!cancelled && Array.isArray(rows) && rows.length > 0) {
            hydrateUnifiedSliceFromRemote(activeBranchId, sliceKey, rows);
          }
        });
      };

      refreshOn('logistics_parcels', 'logistics_shipments', logisticsService.fetchShipments);
      refreshOn('logistics_courier_bags', 'logistics_bags', logisticsService.fetchBags);
      refreshOn('logistics_fleet', 'logistics_manifests', logisticsService.fetchManifests);
      refreshOn('logistics_discharges', 'logistics_discharges', logisticsService.fetchDischarges);
      refreshOn('logistics_remittances', 'logistics_remittances', logisticsService.fetchRemittances);

      if (tasks.length > 0) {
        void syncCoordinator.runSingleFlight(
          `logistics:res:${activeBranchId}:${evt.table}`,
          () => runWithConcurrency(tasks, 4)
        );
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeBranchId]);

  const latestRef = useRef({
    shipments,
    bags,
    manifests,
    discharges,
    remittances,
  });
  latestRef.current = {
    shipments,
    bags,
    manifests,
    discharges,
    remittances,
  };

  const restoreAt = <T extends { id: string }>(
    setter: Dispatch<SetStateAction<T[]>>,
    snapshot: T,
    index: number
  ) => {
    const item = cloneSnapshot(snapshot);
    setter((prev) => {
      if (prev.some((x) => x.id === item.id)) return prev;
      const next = [...prev];
      const safeIndex = Math.max(0, Math.min(index, next.length));
      next.splice(safeIndex, 0, item);
      return next;
    });
  };

  const shipmentsContract = useMemo(
    () =>
      createCollectionContract<LogisticsShipment>({
        table: 'logistics_parcels',
        vertical: 'logistics_delivery',
        getItems: () => latestRef.current.shipments,
        setItems: setShipments,
        scope: {
          getBusinessId: () => activeBusinessId,
          getBranchId: () => activeBranchId,
          getLanguage: () => language,
          getActorStaffId: () => currentStaffId,
          scopeItem: (entry) => withBranch(entry),
        },
        remote: {
          upsert: (entry) => logisticsService.upsertShipment(entry),
          softDelete: (id, actorId) => logisticsService.deleteShipment(id, actorId),
        },
      }),
    [activeBusinessId, activeBranchId, currentStaffId, language]
  );

  const addShipment = (shipment: LogisticsShipment) => {
    emitGuideAction('log_create_parcel');
    void shipmentsContract.create(shipment, {
      entityLabel: shipment.trackingCode,
      summary: {
        fr: `Colis ${shipment.trackingCode} créé`,
        en: `Shipment ${shipment.trackingCode} created`,
        ar: `تم إنشاء الطرد ${shipment.trackingCode}`,
      },
    });
  };

  const updateShipment = (shipment: LogisticsShipment) => {
    void shipmentsContract.update(shipment.id, shipment, {
      entityLabel: shipment.trackingCode,
      summary: {
        fr: `Colis ${shipment.trackingCode} modifié`,
        en: `Shipment ${shipment.trackingCode} updated`,
        ar: `تم تعديل الطرد ${shipment.trackingCode}`,
      },
    });
  };

  const deleteShipment = (id: string) => {
    const existing = latestRef.current.shipments.find((s) => s.id === id);
    void shipmentsContract.delete(id, {
      entityLabel: existing?.trackingCode || id,
      summary: existing
        ? {
            fr: `Colis ${existing.trackingCode} supprimé`,
            en: `Shipment ${existing.trackingCode} deleted`,
            ar: `تم حذف الطرد ${existing.trackingCode}`,
          }
        : undefined,
    });
  };

  const updateShipmentStatus = (id: string, status: LogisticsShipment['status']) => {
    const existing = latestRef.current.shipments.find((s) => s.id === id);
    if (!existing) return;
    const prevSnap = cloneSnapshot(existing);
    const updated = withBranch({ ...existing, status });
    const nextSnap = cloneSnapshot(updated);
    setShipments((prev) => prev.map((s) => (s.id === id ? updated : s)));

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'status',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: existing.trackingCode,
      summary: pickLocalizedText(language, {
        fr: `Statut colis ${existing.trackingCode} → ${status}`,
        en: `Shipment ${existing.trackingCode} → ${status}`,
        ar: `تحديث حالة الطرد ${existing.trackingCode} → ${status}`,
      }),
      undo: () => {
        const prevCopy = cloneSnapshot(prevSnap);
        setShipments((prev) => prev.map((s) => (s.id === prevCopy.id ? prevCopy : s)));
        trackLogisticsWrite('logistics_parcels', prevCopy.id, prevCopy.trackingCode, () =>
          logisticsService.upsertShipment(withBranch(prevCopy)),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const nextCopy = cloneSnapshot(nextSnap);
        setShipments((prev) => prev.map((s) => (s.id === nextCopy.id ? nextCopy : s)));
        trackLogisticsWrite('logistics_parcels', nextCopy.id, nextCopy.trackingCode, () =>
          logisticsService.upsertShipment(nextCopy),
          { emitPillToast: true }
        );
      },
    });
    trackLogisticsWrite('logistics_parcels', updated.id, existing.trackingCode, () =>
      logisticsService.upsertShipment(updated),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const addBag = (bag: TransportBag) => {
    const scoped = withBranch(bag);
    const snap = cloneSnapshot(scoped);
    setBags((prev) => [scoped, ...prev]);

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.bagCode,
      summary: pickLocalizedText(language, {
        fr: `Sac navette ${scoped.bagCode} créé`,
        en: `Shuttle bag ${scoped.bagCode} created`,
        ar: `تم إنشاء حقيبة النقل ${scoped.bagCode}`,
      }),
      undo: () => {
        setBags((prev) => prev.filter((b) => b.id !== snap.id));
        trackLogisticsWrite('logistics_courier_bags', snap.id, snap.bagCode, () =>
          logisticsService.deleteBag(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setBags((prev) => (prev.some((b) => b.id === re.id) ? prev : [re, ...prev]));
        trackLogisticsWrite('logistics_courier_bags', re.id, re.bagCode, () =>
          syncCoordinator
            .restoreRow('logistics_courier_bags', re.id, currentStaffId)
            .then(() => logisticsService.upsertBag(re)),
          { emitPillToast: true }
        );
      },
    });
    trackLogisticsWrite('logistics_courier_bags', scoped.id, scoped.bagCode, () =>
      logisticsService.upsertBag(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const sealBag = (bagId: string, securitySealNumber: string) => {
    const targetBag = latestRef.current.bags.find((b) => b.id === bagId);
    if (!targetBag) return;
    const prevSnap = cloneSnapshot(targetBag);
    const sealedBag: TransportBag = withBranch({
      ...targetBag,
      securitySealNumber,
      status: 'Sealed',
      sealedAt: new Date().toISOString(),
    });
    const nextSnap = cloneSnapshot(sealedBag);

    setBags((prev) => prev.map((b) => (b.id === bagId ? sealedBag : b)));

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'status',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: targetBag.bagCode,
      summary: pickLocalizedText(language, {
        fr: `Sac ${targetBag.bagCode} scellé (${securitySealNumber})`,
        en: `Bag ${targetBag.bagCode} sealed (${securitySealNumber})`,
        ar: `تم ختم الحقيبة ${targetBag.bagCode}`,
      }),
      undo: () => {
        const prevCopy = cloneSnapshot(prevSnap);
        setBags((prev) => prev.map((b) => (b.id === prevCopy.id ? prevCopy : b)));
        trackLogisticsWrite('logistics_courier_bags', prevCopy.id, prevCopy.bagCode, () =>
          logisticsService.upsertBag(withBranch(prevCopy)),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const nextCopy = cloneSnapshot(nextSnap);
        setBags((prev) => prev.map((b) => (b.id === nextCopy.id ? nextCopy : b)));
        trackLogisticsWrite('logistics_courier_bags', nextCopy.id, nextCopy.bagCode, () =>
          logisticsService.upsertBag(nextCopy),
          { emitPillToast: true }
        );
      },
    });
    trackLogisticsWrite('logistics_courier_bags', sealedBag.id, sealedBag.bagCode, () =>
      logisticsService.upsertBag(sealedBag),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const deleteBag = (id: string) => {
    const idx = latestRef.current.bags.findIndex((b) => b.id === id);
    const existing = idx >= 0 ? cloneSnapshot(latestRef.current.bags[idx]) : null;
    setBags((prev) => prev.filter((b) => b.id !== id));
    const opId = generateIdempotencyKey('log');
    let undoEntryId: string | undefined;
    if (existing) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'logistics_delivery',
        operationType: 'delete',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: existing.bagCode,
        summary: pickLocalizedText(language, {
          fr: `Sac navette ${existing.bagCode} supprimé`,
          en: `Shuttle bag ${existing.bagCode} deleted`,
          ar: `تم حذف حقيبة النقل ${existing.bagCode}`,
        }),
        undo: () => {
          restoreAt(setBags, existing, idx);
          trackLogisticsWrite('logistics_courier_bags', existing.id, existing.bagCode, () =>
            syncCoordinator
              .restoreRow('logistics_courier_bags', existing.id, currentStaffId)
              .then(() => logisticsService.upsertBag(withBranch(cloneSnapshot(existing)))),
            { emitPillToast: true }
          );
        },
        redo: () => {
          setBags((prev) => prev.filter((b) => b.id !== existing.id));
          trackLogisticsWrite('logistics_courier_bags', existing.id, existing.bagCode, () =>
            logisticsService.deleteBag(existing.id, currentStaffId),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackLogisticsWrite('logistics_courier_bags', id, existing?.bagCode || id, () =>
      logisticsService.deleteBag(id, currentStaffId),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const addManifest = (manifest: LogisticsManifest) => {
    const scoped = withBranch(manifest);
    const snap = cloneSnapshot(scoped);
    setManifests((prev) => [scoped, ...prev]);
    emitGuideAction('log_dispatch_run');

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.manifestNumber,
      summary: pickLocalizedText(language, {
        fr: `Feuille de route ${scoped.manifestNumber} créée`,
        en: `Manifest ${scoped.manifestNumber} created`,
        ar: `تم إنشاء بيان الرحلة ${scoped.manifestNumber}`,
      }),
      undo: () => {
        setManifests((prev) => prev.filter((m) => m.id !== snap.id));
        trackLogisticsWrite('logistics_fleet', snap.id, snap.manifestNumber, () =>
          logisticsService.deleteManifest(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setManifests((prev) => (prev.some((m) => m.id === re.id) ? prev : [re, ...prev]));
        trackLogisticsWrite('logistics_fleet', re.id, re.manifestNumber, () =>
          syncCoordinator
            .restoreRow('logistics_fleet', re.id, currentStaffId)
            .then(() => logisticsService.upsertManifest(re)),
          { emitPillToast: true }
        );
      },
    });
    trackLogisticsWrite('logistics_fleet', scoped.id, scoped.manifestNumber, () =>
      logisticsService.upsertManifest(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const updateManifest = (manifest: LogisticsManifest) => {
    const scoped = withBranch(manifest);
    const existing = latestRef.current.manifests.find((m) => m.id === scoped.id);
    const prevSnap = existing ? cloneSnapshot(existing) : null;
    const nextSnap = cloneSnapshot(scoped);
    setManifests((prev) => prev.map((m) => (m.id === scoped.id ? scoped : m)));

    const opId = generateIdempotencyKey('log');
    let undoEntryId: string | undefined;
    if (prevSnap) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'logistics_delivery',
        operationType: 'edit',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: nextSnap.manifestNumber,
        summary: pickLocalizedText(language, {
          fr: `Feuille de route ${nextSnap.manifestNumber} modifiée`,
          en: `Manifest ${nextSnap.manifestNumber} updated`,
          ar: `تم تعديل بيان الرحلة ${nextSnap.manifestNumber}`,
        }),
        undo: () => {
          const prevCopy = cloneSnapshot(prevSnap);
          setManifests((prev) => prev.map((m) => (m.id === prevCopy.id ? prevCopy : m)));
          trackLogisticsWrite('logistics_fleet', prevCopy.id, prevCopy.manifestNumber, () =>
            logisticsService.upsertManifest(withBranch(prevCopy)),
            { emitPillToast: true }
          );
        },
        redo: () => {
          const nextCopy = cloneSnapshot(nextSnap);
          setManifests((prev) => prev.map((m) => (m.id === nextCopy.id ? nextCopy : m)));
          trackLogisticsWrite('logistics_fleet', nextCopy.id, nextCopy.manifestNumber, () =>
            logisticsService.upsertManifest(nextCopy),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackLogisticsWrite('logistics_fleet', scoped.id, scoped.manifestNumber, () =>
      logisticsService.upsertManifest(scoped),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const deleteManifest = (id: string) => {
    const idx = latestRef.current.manifests.findIndex((m) => m.id === id);
    const existing = idx >= 0 ? cloneSnapshot(latestRef.current.manifests[idx]) : null;
    setManifests((prev) => prev.filter((m) => m.id !== id));

    const opId = generateIdempotencyKey('log');
    let undoEntryId: string | undefined;
    if (existing) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'logistics_delivery',
        operationType: 'delete',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: existing.manifestNumber,
        summary: pickLocalizedText(language, {
          fr: `Feuille de route ${existing.manifestNumber} supprimée`,
          en: `Manifest ${existing.manifestNumber} deleted`,
          ar: `تم حذف بيان الرحلة ${existing.manifestNumber}`,
        }),
        undo: () => {
          restoreAt(setManifests, existing, idx);
          trackLogisticsWrite('logistics_fleet', existing.id, existing.manifestNumber, () =>
            syncCoordinator
              .restoreRow('logistics_fleet', existing.id, currentStaffId)
              .then(() => logisticsService.upsertManifest(withBranch(cloneSnapshot(existing)))),
            { emitPillToast: true }
          );
        },
        redo: () => {
          setManifests((prev) => prev.filter((m) => m.id !== existing.id));
          trackLogisticsWrite('logistics_fleet', existing.id, existing.manifestNumber, () =>
            logisticsService.deleteManifest(existing.id, currentStaffId),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackLogisticsWrite('logistics_fleet', id, existing?.manifestNumber || id, () =>
      logisticsService.deleteManifest(id, currentStaffId),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const addDischarge = (discharge: CourierCashDischarge) => {
    const scoped = withBranch(discharge);
    const snap = cloneSnapshot(scoped);
    setDischarges((prev) => [scoped, ...prev]);
    emitGuideAction('log_settle_payout');

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.dischargeNumber,
      summary: pickLocalizedText(language, {
        fr: `Décharge COD ${scoped.dischargeNumber} enregistrée`,
        en: `COD discharge ${scoped.dischargeNumber} recorded`,
        ar: `تم تسجيل تسوية الدفع ${scoped.dischargeNumber}`,
      }),
      undo: () => {
        setDischarges((prev) => prev.filter((d) => d.id !== snap.id));
        trackLogisticsWrite('logistics_discharges', snap.id, snap.dischargeNumber, () =>
          logisticsService.deleteDischarge(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setDischarges((prev) => (prev.some((d) => d.id === re.id) ? prev : [re, ...prev]));
        trackLogisticsWrite('logistics_discharges', re.id, re.dischargeNumber, () =>
          syncCoordinator
            .restoreRow('logistics_discharges', re.id, currentStaffId)
            .then(() => logisticsService.upsertDischarge(re)),
          { emitPillToast: true }
        );
      },
    });
    trackLogisticsWrite('logistics_discharges', scoped.id, scoped.dischargeNumber, () =>
      logisticsService.upsertDischarge(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );

    const cashIn = Math.max(0, Number(scoped.actualCashTurnedInDzd || 0));
    if (cashIn > 0) {
      const activeCurrency = (selectCurrentBusinessConfigFromState(getGlobalState())?.currency || 'DZD') as 'DZD';
      const today = new Date().toISOString().slice(0, 10);
      const cashC = dzdToCentimes(cashIn);
      try {
        atriumActions.recordUnifiedPayment({
          sourceVertical: 'logistics_delivery',
          partyName: scoped.courierStaffId || 'Livreur Hub',
          method: 'cash',
          direction: 'inflow',
          amountDzd: cashIn,
          currency: activeCurrency,
          paymentDate: today,
          notes: `Décharge COD ${scoped.dischargeNumber}`,
          idempotencyKey: `log_dch_pay_${scoped.id}`,
          skipRewardEvent: true,
          skipScfPosting: true,
        });
        atriumActions.postManualJournalEntry({
          journalCode: 'CA',
          entryDate: today,
          pieceRef: scoped.dischargeNumber,
          libelle: `Décharge COD chauffeur — ${scoped.dischargeNumber}`,
          sourceVertical: 'logistics_delivery',
          sourceEventType: 'payment',
          sourceDocId: scoped.id,
          idempotencyKey: `log_dch_scf_${scoped.id}`,
          currency: activeCurrency,
          fxRate: 1,
          lines: [
            { accountCode: '531000', accountLabel: `Caisse Hub — ${scoped.dischargeNumber}`, debitCentimes: cashC, creditCentimes: 0 },
            { accountCode: '467000', accountLabel: `Remise COD livreur — ${scoped.courierStaffId}`, debitCentimes: 0, creditCentimes: cashC },
          ],
          silentSuccessToast: true,
        });
      } catch {
        // Non-blocking fallback
      }
    }
  };

  const deleteDischarge = (id: string) => {
    const idx = latestRef.current.discharges.findIndex((d) => d.id === id);
    const existing = idx >= 0 ? cloneSnapshot(latestRef.current.discharges[idx]) : null;
    setDischarges((prev) => prev.filter((d) => d.id !== id));
    const opId = generateIdempotencyKey('log');
    let undoEntryId: string | undefined;
    if (existing) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'logistics_delivery',
        operationType: 'delete',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: existing.dischargeNumber,
        summary: pickLocalizedText(language, {
          fr: `Décharge COD ${existing.dischargeNumber} supprimée`,
          en: `COD discharge ${existing.dischargeNumber} deleted`,
          ar: `تم حذف محضر التبرئة ${existing.dischargeNumber}`,
        }),
        undo: () => {
          restoreAt(setDischarges, existing, idx);
          trackLogisticsWrite('logistics_discharges', existing.id, existing.dischargeNumber, () =>
            syncCoordinator
              .restoreRow('logistics_discharges', existing.id, currentStaffId)
              .then(() => logisticsService.upsertDischarge(withBranch(cloneSnapshot(existing)))),
            { emitPillToast: true }
          );
        },
        redo: () => {
          setDischarges((prev) => prev.filter((d) => d.id !== existing.id));
          trackLogisticsWrite('logistics_discharges', existing.id, existing.dischargeNumber, () =>
            logisticsService.deleteDischarge(existing.id, currentStaffId),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackLogisticsWrite('logistics_discharges', id, existing?.dischargeNumber || id, () =>
      logisticsService.deleteDischarge(id, currentStaffId),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const addRemittance = (remittance: MerchantRemittanceBatch) => {
    const scoped = withBranch(remittance);
    const snap = cloneSnapshot(scoped);
    setRemittances((prev) => [scoped, ...prev]);
    emitGuideAction('log_settle_payout');

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.batchNumber,
      summary: pickLocalizedText(language, {
        fr: `Lot virement ${scoped.batchNumber} créé`,
        en: `Remittance batch ${scoped.batchNumber} created`,
        ar: `تم إنشاء دفعة التحويل ${scoped.batchNumber}`,
      }),
      undo: () => {
        setRemittances((prev) => prev.filter((r) => r.id !== snap.id));
        trackLogisticsWrite('logistics_remittances', snap.id, snap.batchNumber, () =>
          logisticsService.deleteRemittance(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setRemittances((prev) => (prev.some((r) => r.id === re.id) ? prev : [re, ...prev]));
        trackLogisticsWrite('logistics_remittances', re.id, re.batchNumber, () =>
          syncCoordinator
            .restoreRow('logistics_remittances', re.id, currentStaffId)
            .then(() => logisticsService.upsertRemittance(re)),
          { emitPillToast: true }
        );
      },
    });
    trackLogisticsWrite('logistics_remittances', scoped.id, scoped.batchNumber, () =>
      logisticsService.upsertRemittance(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const deleteRemittance = (id: string) => {
    const idx = latestRef.current.remittances.findIndex((r) => r.id === id);
    const existing = idx >= 0 ? cloneSnapshot(latestRef.current.remittances[idx]) : null;
    setRemittances((prev) => prev.filter((r) => r.id !== id));
    const opId = generateIdempotencyKey('log');
    let undoEntryId: string | undefined;
    if (existing) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'logistics_delivery',
        operationType: 'delete',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: existing.batchNumber,
        summary: pickLocalizedText(language, {
          fr: `Lot virement ${existing.batchNumber} supprimé`,
          en: `Remittance batch ${existing.batchNumber} deleted`,
          ar: `تم حذف دفعة التحويل ${existing.batchNumber}`,
        }),
        undo: () => {
          restoreAt(setRemittances, existing, idx);
          trackLogisticsWrite('logistics_remittances', existing.id, existing.batchNumber, () =>
            syncCoordinator
              .restoreRow('logistics_remittances', existing.id, currentStaffId)
              .then(() => logisticsService.upsertRemittance(withBranch(cloneSnapshot(existing)))),
            { emitPillToast: true }
          );
        },
        redo: () => {
          setRemittances((prev) => prev.filter((r) => r.id !== existing.id));
          trackLogisticsWrite('logistics_remittances', existing.id, existing.batchNumber, () =>
            logisticsService.deleteRemittance(existing.id, currentStaffId),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackLogisticsWrite('logistics_remittances', id, existing?.batchNumber || id, () =>
      logisticsService.deleteRemittance(id, currentStaffId),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const executeRemittance = (batchId: string): { ok: boolean; error?: string } => {
    const existing = latestRef.current.remittances.find((r) => r.id === batchId);
    if (!existing) return { ok: false, error: 'Remittance batch not found' };
    const validation = validateRemittanceCcpBatch([existing]);
    if (!validation.isValid) {
      return {
        ok: false,
        error: validation.invalidIssues[0]?.error || 'Invalid CCP checksum',
      };
    }
    const prevSnap = cloneSnapshot(existing);
    const executed: MerchantRemittanceBatch = withBranch({
      ...existing,
      ccpValidated: true,
      status: 'Executed',
      executedAt: new Date().toISOString(),
    });
    const nextSnap = cloneSnapshot(executed);
    setRemittances((prev) => prev.map((r) => (r.id === batchId ? executed : r)));

    const netPayout = Math.max(0, Number(executed.netPayoutDzd || 0));
    if (netPayout > 0) {
      const activeCurrency = (selectCurrentBusinessConfigFromState(getGlobalState())?.currency || 'DZD') as 'DZD';
      const today = new Date().toISOString().slice(0, 10);
      const netC = dzdToCentimes(netPayout);
      try {
        atriumActions.recordUnifiedPayment({
          sourceVertical: 'logistics_delivery',
          partyId: executed.crmPartyId,
          partyName: executed.merchantName,
          method: 'bank_transfer',
          direction: 'outflow',
          amountDzd: netPayout,
          currency: activeCurrency,
          paymentDate: today,
          notes: `Virement CCP/SFP01 ${executed.batchNumber}`,
          idempotencyKey: `log_rem_pay_${executed.id}`,
          skipRewardEvent: true,
          skipScfPosting: true,
        });
        atriumActions.postManualJournalEntry({
          journalCode: 'BQ',
          entryDate: today,
          pieceRef: executed.batchNumber,
          libelle: `Reversement COD marchand — ${executed.merchantName} (${executed.batchNumber})`,
          sourceVertical: 'logistics_delivery',
          sourceEventType: 'payment',
          sourceDocId: executed.id,
          idempotencyKey: `log_rem_scf_${executed.id}`,
          currency: activeCurrency,
          fxRate: 1,
          lines: [
            { accountCode: '467000', accountLabel: `COD dû marchand ${executed.merchantName}`, debitCentimes: netC, creditCentimes: 0 },
            { accountCode: '512000', accountLabel: `Banque / CCP — ${executed.batchNumber}`, debitCentimes: 0, creditCentimes: netC },
          ],
          silentSuccessToast: true,
        });
      } catch {
        // Non-blocking fallback
      }
    }

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'status',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: existing.batchNumber,
      summary: pickLocalizedText(language, {
        fr: `Lot virement ${existing.batchNumber} exécuté`,
        en: `Remittance batch ${existing.batchNumber} executed`,
        ar: `تم تنفيذ دفعة التحويل ${existing.batchNumber}`,
      }),
      undo: () => {
        const prevCopy = cloneSnapshot(prevSnap);
        setRemittances((prev) => prev.map((r) => (r.id === prevCopy.id ? prevCopy : r)));
        trackLogisticsWrite('logistics_remittances', prevCopy.id, prevCopy.batchNumber, () =>
          logisticsService.upsertRemittance(withBranch(prevCopy)),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const nextCopy = cloneSnapshot(nextSnap);
        setRemittances((prev) => prev.map((r) => (r.id === nextCopy.id ? nextCopy : r)));
        trackLogisticsWrite('logistics_remittances', nextCopy.id, nextCopy.batchNumber, () =>
          logisticsService
            .upsertRemittance(nextCopy)
            .then((ok) => (ok ? logisticsService.executeRemittanceValidated(nextCopy.id, true) : false)),
          { emitPillToast: true }
        );
      },
    });
    trackLogisticsWrite('logistics_remittances', executed.id, existing.batchNumber, () =>
      logisticsService
        .upsertRemittance(executed)
        .then((ok) => (ok ? logisticsService.executeRemittanceValidated(executed.id, true) : false)),
      { opId, undoEntryId: undoEntry?.id }
    );
    return { ok: true };
  };

  const depthCtx = useMemo(
    () => ({
      accountId: currentAccountId || '',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      staffId: currentStaffId,
    }),
    [currentAccountId, activeBusinessId, activeBranchId, currentStaffId]
  );

  const settleCodShipments = (
    shipmentIds: string[],
    options?: {
      settle?: boolean;
      skipUndo?: boolean;
      summary?: string;
      entityLabel?: string;
      operationType?: 'status' | 'bulk';
    }
  ): string[] => {
    const uniqueIds = Array.from(new Set(shipmentIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];
    const targetSettle = options?.settle ?? true;
    const currentSettled = new Set(settledIds);
    const affectedIds = uniqueIds.filter((id) =>
      targetSettle ? !currentSettled.has(id) : currentSettled.has(id)
    );
    if (affectedIds.length === 0) return [];

    const affectedSet = new Set(affectedIds);
    const nextSettledIds = targetSettle
      ? [...settledIds, ...affectedIds]
      : settledIds.filter((id) => !affectedSet.has(id));
    setSettledIds(nextSettledIds);

    const cfg = selectCurrentBusinessConfigFromState(getGlobalState());
    const activeCurrency = (cfg?.currency || 'DZD') as 'DZD';
    const codFeePct = cfg?.categorySettings?.codRemittanceFeePercent ?? 1.5;
    const today = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();
    const policy = atriumActions.getRewardsPolicyForContext(activeBusinessId, activeBranchId);

    const changedTargets: LogisticsShipment[] = [];
    setShipments((prev) =>
      prev.map((s) => {
        if (!affectedSet.has(s.id)) return s;
        const updated = withBranch({
          ...s,
          isSettled: targetSettle,
          settledAt: targetSettle ? nowIso : undefined,
        });
        changedTargets.push(updated);
        return updated;
      })
    );

    if (changedTargets.length === 0) {
      for (const id of affectedIds) {
        const found = latestRef.current.shipments.find((s) => s.id === id);
        if (found) {
          changedTargets.push(
            withBranch({
              ...found,
              isSettled: targetSettle,
              settledAt: targetSettle ? nowIso : undefined,
            })
          );
        }
      }
    }

    for (const target of changedTargets) {
      trackLogisticsWrite('logistics_parcels', target.id, target.trackingCode, () =>
        logisticsService.upsertShipment(target),
        { emitPillToast: changedTargets.length === 1 }
      );
      if (targetSettle) {
        const feeCentimes = dzdToCentimes(Math.max(0, Number(target.shippingFeeDzd || 0)));
        const codCentimes = dzdToCentimes(Math.max(0, Number(target.codAmountDzd || 0)));
        atriumActions.emitBusinessRewardEvent({
          eventType: 'shipment_settled_tier',
          sourceVertical: 'logistics_delivery',
          partyId: target.crmPartyId,
          customerLookup: {
            entityType: 'merchant',
            entityId: target.merchantName || target.id,
            displayName: target.merchantName || target.recipientName,
          },
          amountCentimes: feeCentimes + codCentimes,
          items: [
            {
              itemId: target.trackingCode || target.id,
              name: `${target.destinationWilaya || 'Shipment'} (${target.trackingCode || target.id})`,
              quantity: 1,
              amountCentimes: feeCentimes + codCentimes,
            },
          ],
          excludedCentimes: policy.excludeCodPrincipal ? codCentimes : 0,
          sourceRecordType: 'logistics_shipment',
          sourceRecordId: target.id,
          idempotencyKey: `evt_log_${target.id}`,
          businessId: activeBusinessId,
          branchId: activeBranchId,
        });

        const codFee = Math.round((Math.max(0, Number(target.codAmountDzd || 0)) * Math.max(0, codFeePct)) / 100);
        const netPayout = Math.max(0, Number(target.codAmountDzd || 0) - Number(target.shippingFeeDzd || 0) - codFee);
        if (netPayout > 0) {
          const netC = dzdToCentimes(netPayout);
          const merchantLabel = target.merchantName || target.recipientName || target.trackingCode;
          try {
            atriumActions.recordUnifiedPayment({
              sourceVertical: 'logistics_delivery',
              partyId: target.crmPartyId,
              partyName: merchantLabel,
              method: 'bank_transfer',
              direction: 'outflow',
              amountDzd: netPayout,
              currency: activeCurrency,
              paymentDate: today,
              notes: `Virement net COD ${target.trackingCode}`,
              idempotencyKey: `log_cod_settle_pay_${target.id}`,
              skipRewardEvent: true,
              skipScfPosting: true,
            });
            atriumActions.postManualJournalEntry({
              journalCode: 'BQ',
              entryDate: today,
              pieceRef: target.trackingCode,
              libelle: `Reversement net COD — ${merchantLabel} (${target.trackingCode})`,
              sourceVertical: 'logistics_delivery',
              sourceEventType: 'payment',
              sourceDocId: target.id,
              idempotencyKey: `log_cod_settle_scf_${target.id}`,
              currency: activeCurrency,
              fxRate: 1,
              lines: [
                { accountCode: '467000', accountLabel: `COD dû marchand ${merchantLabel}`, debitCentimes: netC, creditCentimes: 0 },
                { accountCode: '512000', accountLabel: `Banque / CCP — ${target.trackingCode}`, debitCentimes: 0, creditCentimes: netC },
              ],
              silentSuccessToast: true,
            });
          } catch {
            // Non-blocking fallback
          }
        }
      } else {
        atriumActions.reverseRewardEventsForSource(
          'logistics_shipment',
          target.id,
          'Shipment settlement toggled off'
        );
      }
    }

    if (targetSettle && affectedIds.length > 0) {
      emitGuideAction('log_settle_payout');
    }

    if (!options?.skipUndo && affectedIds.length > 0) {
      registerUndoEntry({
        vertical: 'logistics_delivery',
        operationType: options?.operationType || (affectedIds.length > 1 ? 'bulk' : 'status'),
        businessId: activeBusinessId,
        branchId: activeBranchId,
        affectedCount: affectedIds.length,
        entityLabel: options?.entityLabel || changedTargets[0]?.merchantName || changedTargets[0]?.trackingCode,
        summary:
          options?.summary ||
          pickLocalizedText(language, {
            en: `${affectedIds.length} COD shipment(s) settled`,
            fr: `${affectedIds.length} versement(s) COD validés`,
            ar: `تم تحويل مستحقات ${affectedIds.length} شحنة`,
          }),
        toastType: 'success',
        undo: () => {
          settleCodShipments(affectedIds, { settle: !targetSettle, skipUndo: true });
        },
        redo: () => {
          settleCodShipments(affectedIds, { settle: targetSettle, skipUndo: true });
        },
      });
    }

    return affectedIds;
  };

  const toggleSettledId = (shipmentId: string) => {
    const isAlready = settledIds.includes(shipmentId);
    settleCodShipments([shipmentId], { settle: !isAlready, skipUndo: true });
  };

  const addParcelEvent = (
    ev: Omit<LogisticsParcelEvent, 'id' | 'occurredAt'>,
    opts?: { silentToast?: boolean }
  ) => {
    const record: LogisticsParcelEvent = withBranch({
      ...ev,
      id: `evt_${Date.now()}_${parcelEvents.length}`,
      occurredAt: new Date().toISOString(),
    });
    setParcelEvents((prev) => [record, ...prev]);
    emitGuideAction('log_scan_parcel');
    trackLogisticsWrite('logistics_parcel_events', record.id, record.trackingCode, () =>
      logisticsService.upsertParcelEvent(record, depthCtx),
      opts?.silentToast ? undefined : { emitPillToast: true }
    );
    return record;
  };

  const addDeliveryPod = (podInput: Omit<LogisticsDeliveryPod, 'id' | 'capturedAt'>) => {
    const pod: LogisticsDeliveryPod = withBranch({
      ...podInput,
      id: `pod_${Date.now()}_${pods.length}`,
      capturedAt: new Date().toISOString(),
    });
    setPods((prev) => [pod, ...prev]);
    trackLogisticsWrite('logistics_delivery_pods', pod.id, pod.trackingCode, () =>
      logisticsService.upsertDeliveryPod(pod, depthCtx),
      { emitPillToast: true }
    );

    const existing = latestRef.current.shipments.find((s) => s.id === pod.parcelId);
    if (existing) {
      updateShipment({
        ...existing,
        status: pod.outcome,
        returnReasonCode: pod.reasonCode || existing.returnReasonCode,
        attemptCount: (existing.attemptCount || 0) + 1,
        podSignatureUrl: pod.signatureSvg || existing.podSignatureUrl,
        podGpsLat: pod.gpsLat,
        podGpsLng: pod.gpsLng,
        podSignedAt: pod.capturedAt,
        podSignedBy: pod.recipientSignedName || existing.recipientName,
        assignedDriverName: pod.driverName || existing.assignedDriverName,
      });
    }
    addParcelEvent(
      {
        parcelId: pod.parcelId,
        trackingCode: pod.trackingCode,
        status: pod.outcome,
        location: existing?.destinationWilaya || 'Terrain',
        notes: pod.notes || pod.reasonCode || `POD ${pod.outcome} par ${pod.driverName}`,
        notificationChannel: 'system',
        notificationStatus: 'Sent',
      },
      { silentToast: true }
    );
    return pod;
  };

  const addDriverPayout = (p: Omit<LogisticsDriverPayout, 'id' | 'payoutNumber' | 'createdAt'>) => {
    const payout: LogisticsDriverPayout = withBranch({
      ...p,
      id: `lpay_${Date.now()}_${driverPayouts.length}`,
      payoutNumber: allocLogisticsDocNumber('log_driver_pay', 'LPAY'),
      createdAt: new Date().toISOString(),
    });
    const snap = cloneSnapshot(payout);
    setDriverPayouts((prev) => [payout, ...prev]);
    emitGuideAction('log_settle_payout');
    const netPay = Math.max(0, Number(payout.netPayableDzd || 0));
    if (netPay > 0) {
      const activeCurrency = (selectCurrentBusinessConfigFromState(getGlobalState())?.currency || 'DZD') as 'DZD';
      const today = new Date().toISOString().slice(0, 10);
      const netC = dzdToCentimes(netPay);
      try {
        atriumActions.recordUnifiedPayment({
          sourceVertical: 'logistics_delivery',
          partyName: payout.driverName,
          method: 'cash',
          direction: 'outflow',
          amountDzd: netPay,
          currency: activeCurrency,
          paymentDate: today,
          notes: `Paie chauffeur ${payout.payoutNumber}`,
          idempotencyKey: `log_dpay_${payout.id}`,
          skipRewardEvent: true,
          skipScfPosting: true,
        });
        atriumActions.postManualJournalEntry({
          journalCode: 'CA',
          entryDate: today,
          pieceRef: payout.payoutNumber,
          libelle: `Règlement livreur ${payout.driverName} — ${payout.payoutNumber}`,
          sourceVertical: 'logistics_delivery',
          sourceEventType: 'payroll_run',
          sourceDocId: payout.id,
          idempotencyKey: `log_dpay_scf_${payout.id}`,
          currency: activeCurrency,
          fxRate: 1,
          lines: [
            { accountCode: '631000', accountLabel: `Rémunération livreur ${payout.driverName}`, debitCentimes: netC, creditCentimes: 0 },
            { accountCode: '531000', accountLabel: `Caisse — ${payout.payoutNumber}`, debitCentimes: 0, creditCentimes: netC },
          ],
          silentSuccessToast: true,
        });
      } catch {
        // Non-blocking fallback
      }
    }
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: payout.payoutNumber,
      summary: pickLocalizedText(language, {
        fr: `Paie chauffeur ${payout.payoutNumber} enregistrée`,
        en: `Driver payout ${payout.payoutNumber} recorded`,
        ar: `تم تسجيل مستحقات السائق ${payout.payoutNumber}`,
      }),
      undo: () => {
        setDriverPayouts((prev) => prev.filter((item) => item.id !== snap.id));
        void trackLogisticsWrite('logistics_driver_payouts', snap.id, snap.payoutNumber, () =>
          syncCoordinator.softDeleteRow('logistics_driver_payouts', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setDriverPayouts((prev) => (prev.some((item) => item.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_driver_payouts', snap.id, snap.payoutNumber, () =>
          syncCoordinator
            .restoreRow('logistics_driver_payouts', snap.id, currentStaffId)
            .then(() => logisticsService.upsertDriverPayout(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_driver_payouts', payout.id, payout.payoutNumber, () =>
      logisticsService.upsertDriverPayout(payout, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return payout;
  };

  const addVehicleLog = (logInput: Omit<LogisticsVehicleLog, 'id'>) => {
    const log: LogisticsVehicleLog = withBranch({
      ...logInput,
      id: `vlog_${Date.now()}_${vehicleLogs.length}`,
    });
    const snap = cloneSnapshot(log);
    setVehicleLogs((prev) => [log, ...prev]);
    const cost = Math.max(0, Number(log.costDzd || 0));
    if (cost > 0) {
      const activeCurrency = (selectCurrentBusinessConfigFromState(getGlobalState())?.currency || 'DZD') as 'DZD';
      const today = (log.loggedAt || new Date().toISOString()).slice(0, 10);
      const costC = dzdToCentimes(cost);
      try {
        atriumActions.postManualJournalEntry({
          journalCode: 'CA',
          entryDate: today,
          pieceRef: `FLT-${log.vehiclePlate}`,
          libelle: `Charge flotte (${log.logKind}) — ${log.vehiclePlate}`,
          sourceVertical: 'logistics_delivery',
          sourceEventType: 'purchase_receipt',
          sourceDocId: log.id,
          idempotencyKey: `log_vlog_scf_${log.id}`,
          currency: activeCurrency,
          fxRate: 1,
          lines: [
            { accountCode: log.logKind === 'Fuel' ? '606200' : '615000', accountLabel: `${log.logKind} ${log.vehiclePlate}`, debitCentimes: costC, creditCentimes: 0 },
            { accountCode: '531000', accountLabel: `Caisse flotte ${log.vehiclePlate}`, debitCentimes: 0, creditCentimes: costC },
          ],
          silentSuccessToast: true,
        });
      } catch {
        // Non-blocking fallback
      }
    }
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: log.vehiclePlate,
      summary: pickLocalizedText(language, {
        fr: `Journal flotte ${log.vehiclePlate} ajouté`,
        en: `Vehicle log ${log.vehiclePlate} added`,
        ar: `تم إضافة سجل المركبة ${log.vehiclePlate}`,
      }),
      undo: () => {
        setVehicleLogs((prev) => prev.filter((item) => item.id !== snap.id));
        void trackLogisticsWrite('logistics_vehicle_logs', snap.id, snap.vehiclePlate, () =>
          syncCoordinator.softDeleteRow('logistics_vehicle_logs', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setVehicleLogs((prev) => (prev.some((item) => item.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_vehicle_logs', snap.id, snap.vehiclePlate, () =>
          syncCoordinator
            .restoreRow('logistics_vehicle_logs', snap.id, currentStaffId)
            .then(() => logisticsService.upsertVehicleLog(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_vehicle_logs', log.id, log.vehiclePlate, () =>
      logisticsService.upsertVehicleLog(log, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return log;
  };

  const issueMerchantFeeInvoice = (params: { merchantName: string; periodLabel: string }) => {
    const tvaRatePercent = resolveEffectiveTaxRate(19, businessConfig?.fiscalProfile);
    const codRemittanceFeePercent = businessConfig?.categorySettings?.codRemittanceFeePercent ?? 1.5;
    const summary = buildMerchantFeeInvoiceSummary({
      merchantName: params.merchantName,
      shipments: scopedShipments,
      periodLabel: params.periodLabel,
      codRemittanceFeePercent,
      tvaRatePercent,
    });
    const inv: LogisticsMerchantFeeInvoice = withBranch({
      id: `mfi_${Date.now()}_${merchantFeeInvoices.length}`,
      invoiceNumber: allocLogisticsDocNumber('facture', 'F'),
      merchantName: summary.merchantName,
      periodLabel: summary.periodLabel,
      deliveredCount: summary.deliveredCount,
      returnedCount: summary.returnedCount,
      grossCodDzd: summary.grossCodDzd,
      totalFeesTtcDzd: summary.totalFeesTtcDzd,
      netMerchantPayableDzd: summary.netMerchantPayableDzd,
      scfLines: summary.scfLines,
      status: 'Issued',
      issuedAt: new Date().toISOString().slice(0, 10),
    });
    const snap = cloneSnapshot(inv);
    setMerchantFeeInvoices((prev) => [inv, ...prev]);

    const ttcAmount = Math.max(0, Number(inv.totalFeesTtcDzd || 0));
    if (ttcAmount > 0) {
      const activeCurrency = (selectCurrentBusinessConfigFromState(getGlobalState())?.currency || 'DZD') as 'DZD';
      const htAmount = Math.round((ttcAmount / (1 + Math.max(0, tvaRatePercent) / 100)) * 100) / 100;
      const tvaAmount = Math.max(0, Math.round((ttcAmount - htAmount) * 100) / 100);
      const ttcC = dzdToCentimes(ttcAmount);
      const htC = dzdToCentimes(htAmount);
      const tvaC = Math.max(0, ttcC - htC);
      try {
        atriumActions.createUnifiedDocument({
          docType: 'facture',
          sourceVertical: 'logistics_delivery',
          partyName: inv.merchantName,
          docDate: inv.issuedAt,
          paymentMethod: 'bank_transfer',
          currency: activeCurrency,
          fxRate: 1,
          sourceEntityType: 'logistics_merchant_fee_invoice',
          sourceEntityId: inv.id,
          items: [
            {
              description: `Prestations livraison & COD ${inv.periodLabel} — ${inv.merchantName}`,
              isService: true,
              quantity: 1,
              unitPriceHt: htAmount,
              tvaPercent: tvaRatePercent,
            },
          ],
          issueImmediately: true,
        });
        const scfLines = [
          { accountCode: '411000', accountLabel: `Marchand ${inv.merchantName}`, debitCentimes: ttcC, creditCentimes: 0 },
          { accountCode: '706000', accountLabel: `Prestations transport ${inv.invoiceNumber}`, debitCentimes: 0, creditCentimes: htC },
        ];
        if (tvaC > 0) {
          scfLines.push({ accountCode: '445710', accountLabel: `TVA collectée ${inv.invoiceNumber}`, debitCentimes: 0, creditCentimes: tvaC });
        }
        atriumActions.postManualJournalEntry({
          journalCode: 'VE',
          entryDate: inv.issuedAt,
          pieceRef: inv.invoiceNumber,
          libelle: `Facture frais transport marchand ${inv.merchantName} (${inv.invoiceNumber})`,
          sourceVertical: 'logistics_delivery',
          sourceEventType: 'sale_invoice',
          sourceDocId: inv.id,
          idempotencyKey: `log_mfi_scf_${inv.id}`,
          currency: activeCurrency,
          fxRate: 1,
          lines: scfLines,
          silentSuccessToast: true,
        });
      } catch {
        // Non-blocking fallback
      }
    }

    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: inv.invoiceNumber,
      summary: pickLocalizedText(language, {
        fr: `Facture marchand ${inv.invoiceNumber} émise`,
        en: `Merchant fee invoice ${inv.invoiceNumber} issued`,
        ar: `تم إصدار فاتورة التاجر ${inv.invoiceNumber}`,
      }),
      undo: () => {
        setMerchantFeeInvoices((prev) => prev.filter((item) => item.id !== snap.id));
        void trackLogisticsWrite('logistics_merchant_fee_invoices', snap.id, snap.invoiceNumber, () =>
          syncCoordinator.softDeleteRow('logistics_merchant_fee_invoices', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setMerchantFeeInvoices((prev) => (prev.some((item) => item.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_merchant_fee_invoices', snap.id, snap.invoiceNumber, () =>
          syncCoordinator
            .restoreRow('logistics_merchant_fee_invoices', snap.id, currentStaffId)
            .then(() => logisticsService.upsertMerchantFeeInvoice(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_merchant_fee_invoices', inv.id, inv.invoiceNumber, () =>
      logisticsService.upsertMerchantFeeInvoice(inv, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return inv;
  };

  const addCarrierIntegration = (input: Omit<LogisticsCarrierIntegration, 'id' | 'ordersImportedCount'>) => {
    const item: LogisticsCarrierIntegration = withBranch({
      ...input,
      id: `int_${Date.now()}_${carrierIntegrations.length}`,
      ordersImportedCount: 0,
    });
    const snap = cloneSnapshot(item);
    setCarrierIntegrations((prev) => [item, ...prev]);
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: item.storeName,
      summary: pickLocalizedText(language, {
        fr: `Intégration ${item.storeName} ajoutée`,
        en: `Integration ${item.storeName} added`,
        ar: `تمت إضافة الربط ${item.storeName}`,
      }),
      undo: () => {
        setCarrierIntegrations((prev) => prev.filter((c) => c.id !== snap.id));
        void trackLogisticsWrite('logistics_carrier_integrations', snap.id, snap.storeName, () =>
          syncCoordinator.softDeleteRow('logistics_carrier_integrations', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setCarrierIntegrations((prev) => (prev.some((c) => c.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_carrier_integrations', snap.id, snap.storeName, () =>
          syncCoordinator
            .restoreRow('logistics_carrier_integrations', snap.id, currentStaffId)
            .then(() => logisticsService.upsertCarrierIntegration(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_carrier_integrations', item.id, item.storeName, () =>
      logisticsService.upsertCarrierIntegration(item, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return item;
  };

  const toggleCarrierIntegration = (id: string) => {
    const target = carrierIntegrations.find((c) => c.id === id);
    if (!target) return;
    const prevSnap = cloneSnapshot(target);
    const updated = { ...target, isActive: !target.isActive };
    const nextSnap = cloneSnapshot(updated);
    setCarrierIntegrations((prev) => prev.map((c) => (c.id === id ? updated : c)));
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'status',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: target.storeName,
      summary: pickLocalizedText(language, {
        fr: updated.isActive ? `Intégration ${target.storeName} activée` : `Intégration ${target.storeName} désactivée`,
        en: updated.isActive ? `Integration ${target.storeName} enabled` : `Integration ${target.storeName} disabled`,
        ar: updated.isActive ? `تم تفعيل الربط ${target.storeName}` : `تم إيقاف الربط ${target.storeName}`,
      }),
      undo: () => {
        const prevCopy = cloneSnapshot(prevSnap);
        setCarrierIntegrations((prev) => prev.map((c) => (c.id === prevCopy.id ? prevCopy : c)));
        void trackLogisticsWrite('logistics_carrier_integrations', prevCopy.id, prevCopy.storeName, () =>
          logisticsService.upsertCarrierIntegration(prevCopy, depthCtx)
        );
      },
      redo: () => {
        const nextCopy = cloneSnapshot(nextSnap);
        setCarrierIntegrations((prev) => prev.map((c) => (c.id === nextCopy.id ? nextCopy : c)));
        void trackLogisticsWrite('logistics_carrier_integrations', nextCopy.id, nextCopy.storeName, () =>
          logisticsService.upsertCarrierIntegration(nextCopy, depthCtx)
        );
      },
    });
    trackLogisticsWrite('logistics_carrier_integrations', updated.id, updated.storeName, () =>
      logisticsService.upsertCarrierIntegration(updated, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const addFreightWaybill = (input: Omit<LogisticsFreightWaybill, 'id' | 'waybillNumber' | 'createdAt'>) => {
    const item: LogisticsFreightWaybill = withBranch({
      ...input,
      id: `frt_${Date.now()}_${freightWaybills.length}`,
      waybillNumber: allocLogisticsDocNumber('log_waybill', 'FRT'),
      createdAt: new Date().toISOString(),
    });
    const snap = cloneSnapshot(item);
    setFreightWaybills((prev) => [item, ...prev]);
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: item.waybillNumber,
      summary: pickLocalizedText(language, {
        fr: `Lettre de voiture ${item.waybillNumber} créée`,
        en: `Freight waybill ${item.waybillNumber} created`,
        ar: `تم إنشاء بوليصة الشحن ${item.waybillNumber}`,
      }),
      undo: () => {
        setFreightWaybills((prev) => prev.filter((x) => x.id !== snap.id));
        void trackLogisticsWrite('logistics_freight_waybills', snap.id, snap.waybillNumber, () =>
          syncCoordinator.softDeleteRow('logistics_freight_waybills', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setFreightWaybills((prev) => (prev.some((x) => x.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_freight_waybills', snap.id, snap.waybillNumber, () =>
          syncCoordinator
            .restoreRow('logistics_freight_waybills', snap.id, currentStaffId)
            .then(() => logisticsService.upsertFreightWaybill(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_freight_waybills', item.id, item.waybillNumber, () =>
      logisticsService.upsertFreightWaybill(item, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return item;
  };

  const addMovingQuote = (input: Omit<LogisticsMovingQuote, 'id' | 'quoteNumber' | 'createdAt'>) => {
    const item: LogisticsMovingQuote = withBranch({
      ...input,
      id: `mov_${Date.now()}_${movingQuotes.length}`,
      quoteNumber: allocLogisticsDocNumber('devis', 'D'),
      createdAt: new Date().toISOString(),
    });
    const snap = cloneSnapshot(item);
    setMovingQuotes((prev) => [item, ...prev]);
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: item.quoteNumber,
      summary: pickLocalizedText(language, {
        fr: `Devis déménagement ${item.quoteNumber} créé`,
        en: `Moving quote ${item.quoteNumber} created`,
        ar: `تم إنشاء عرض النقل ${item.quoteNumber}`,
      }),
      undo: () => {
        setMovingQuotes((prev) => prev.filter((x) => x.id !== snap.id));
        void trackLogisticsWrite('logistics_moving_quotes', snap.id, snap.quoteNumber, () =>
          syncCoordinator.softDeleteRow('logistics_moving_quotes', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setMovingQuotes((prev) => (prev.some((x) => x.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_moving_quotes', snap.id, snap.quoteNumber, () =>
          syncCoordinator
            .restoreRow('logistics_moving_quotes', snap.id, currentStaffId)
            .then(() => logisticsService.upsertMovingQuote(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_moving_quotes', item.id, item.quoteNumber, () =>
      logisticsService.upsertMovingQuote(item, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return item;
  };

  const addColdChainLog = (input: Omit<LogisticsColdChainLog, 'id' | 'recordedAt'>) => {
    const item: LogisticsColdChainLog = withBranch({
      ...input,
      id: `cold_${Date.now()}_${coldChainLogs.length}`,
      recordedAt: new Date().toISOString(),
    });
    const snap = cloneSnapshot(item);
    setColdChainLogs((prev) => [item, ...prev]);
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: item.vehiclePlate,
      summary: pickLocalizedText(language, {
        fr: `Relevé chaîne du froid ${item.vehiclePlate} enregistré`,
        en: `Cold chain log ${item.vehiclePlate} recorded`,
        ar: `تم تسجيل قياس التبريد ${item.vehiclePlate}`,
      }),
      undo: () => {
        setColdChainLogs((prev) => prev.filter((x) => x.id !== snap.id));
        void trackLogisticsWrite('logistics_cold_chain_logs', snap.id, snap.vehiclePlate, () =>
          syncCoordinator.softDeleteRow('logistics_cold_chain_logs', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setColdChainLogs((prev) => (prev.some((x) => x.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_cold_chain_logs', snap.id, snap.vehiclePlate, () =>
          syncCoordinator
            .restoreRow('logistics_cold_chain_logs', snap.id, currentStaffId)
            .then(() => logisticsService.upsertColdChainLog(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_cold_chain_logs', item.id, item.vehiclePlate, () =>
      logisticsService.upsertColdChainLog(item, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return item;
  };

  const addCustomsDossier = (input: Omit<LogisticsCustomsDossier, 'id' | 'dossierNumber' | 'createdAt'>) => {
    const item: LogisticsCustomsDossier = withBranch({
      ...input,
      id: `cust_${Date.now()}_${customsDossiers.length}`,
      dossierNumber: allocLogisticsDocNumber('log_customs', 'D10'),
      createdAt: new Date().toISOString(),
    });
    const snap = cloneSnapshot(item);
    setCustomsDossiers((prev) => [item, ...prev]);
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: item.dossierNumber,
      summary: pickLocalizedText(language, {
        fr: `Dossier D10 ${item.dossierNumber} créé`,
        en: `Customs dossier ${item.dossierNumber} created`,
        ar: `تم فتح الملف الجمركي ${item.dossierNumber}`,
      }),
      undo: () => {
        setCustomsDossiers((prev) => prev.filter((x) => x.id !== snap.id));
        void trackLogisticsWrite('logistics_customs_dossiers', snap.id, snap.dossierNumber, () =>
          syncCoordinator.softDeleteRow('logistics_customs_dossiers', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setCustomsDossiers((prev) => (prev.some((x) => x.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_customs_dossiers', snap.id, snap.dossierNumber, () =>
          syncCoordinator
            .restoreRow('logistics_customs_dossiers', snap.id, currentStaffId)
            .then(() => logisticsService.upsertCustomsDossier(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_customs_dossiers', item.id, item.dossierNumber, () =>
      logisticsService.upsertCustomsDossier(item, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return item;
  };

  const addTowingDispatch = (input: Omit<LogisticsTowingDispatch, 'id' | 'dispatchNumber' | 'createdAt'>) => {
    const item: LogisticsTowingDispatch = withBranch({
      ...input,
      id: `tow_${Date.now()}_${towingDispatches.length}`,
      dispatchNumber: allocLogisticsDocNumber('log_towing', 'TOW'),
      createdAt: new Date().toISOString(),
    });
    const snap = cloneSnapshot(item);
    setTowingDispatches((prev) => [item, ...prev]);
    const opId = generateIdempotencyKey('log');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'logistics_delivery',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: item.dispatchNumber,
      summary: pickLocalizedText(language, {
        fr: `Dépannage ${item.dispatchNumber} enregistré`,
        en: `Towing dispatch ${item.dispatchNumber} recorded`,
        ar: `تم تسجيل طلب القطر ${item.dispatchNumber}`,
      }),
      undo: () => {
        setTowingDispatches((prev) => prev.filter((x) => x.id !== snap.id));
        void trackLogisticsWrite('logistics_towing_dispatches', snap.id, snap.dispatchNumber, () =>
          syncCoordinator.softDeleteRow('logistics_towing_dispatches', snap.id, currentStaffId)
        );
      },
      redo: () => {
        setTowingDispatches((prev) => (prev.some((x) => x.id === snap.id) ? prev : [cloneSnapshot(snap), ...prev]));
        void trackLogisticsWrite('logistics_towing_dispatches', snap.id, snap.dispatchNumber, () =>
          syncCoordinator
            .restoreRow('logistics_towing_dispatches', snap.id, currentStaffId)
            .then(() => logisticsService.upsertTowingDispatch(cloneSnapshot(snap), depthCtx))
        );
      },
    });
    trackLogisticsWrite('logistics_towing_dispatches', item.id, item.dispatchNumber, () =>
      logisticsService.upsertTowingDispatch(item, depthCtx),
      { opId, undoEntryId: undoEntry?.id }
    );
    return item;
  };

  const resetLogisticsDemoData = () => {
    const snap = cloneSnapshot(latestRef.current);
    setShipments((prev) => prev.filter((s) => !belongsToActiveBranch(s)));
    setBags((prev) => prev.filter((b) => !belongsToActiveBranch(b)));
    setManifests((prev) => prev.filter((m) => !belongsToActiveBranch(m)));
    setDischarges((prev) => prev.filter((d) => !belongsToActiveBranch(d)));
    setRemittances((prev) => prev.filter((r) => !belongsToActiveBranch(r)));

    registerUndoEntry({
      vertical: 'logistics_delivery',
      operationType: 'bulk',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      summary: pickLocalizedText(language, {
        fr: 'Données logistiques réinitialisées',
        en: 'Logistics data reset',
        ar: 'تمت إعادة ضبط بيانات اللوجستيك',
      }),
      undo: () => {
        const s = cloneSnapshot(snap);
        setShipments(s.shipments);
        setBags(s.bags);
        setManifests(s.manifests);
        setDischarges(s.discharges);
        setRemittances(s.remittances);
      },
    });
  };

  const scopedShipments = useMemo(() => shipments.filter(belongsToActiveBranch), [shipments, belongsToActiveBranch]);
  const scopedBags = useMemo(() => bags.filter(belongsToActiveBranch), [bags, belongsToActiveBranch]);
  const scopedManifests = useMemo(() => manifests.filter(belongsToActiveBranch), [manifests, belongsToActiveBranch]);
  const scopedDischarges = useMemo(() => discharges.filter(belongsToActiveBranch), [discharges, belongsToActiveBranch]);
  const scopedRemittances = useMemo(() => remittances.filter(belongsToActiveBranch), [remittances, belongsToActiveBranch]);
  const scopedParcelEvents = useMemo(() => parcelEvents.filter(belongsToActiveBranch), [parcelEvents, belongsToActiveBranch]);
  const scopedPods = useMemo(() => pods.filter(belongsToActiveBranch), [pods, belongsToActiveBranch]);
  const scopedDriverPayouts = useMemo(() => driverPayouts.filter(belongsToActiveBranch), [driverPayouts, belongsToActiveBranch]);
  const scopedVehicleLogs = useMemo(() => vehicleLogs.filter(belongsToActiveBranch), [vehicleLogs, belongsToActiveBranch]);
  const scopedMerchantFeeInvoices = useMemo(() => merchantFeeInvoices.filter(belongsToActiveBranch), [merchantFeeInvoices, belongsToActiveBranch]);
  const scopedCarrierIntegrations = useMemo(() => carrierIntegrations.filter(belongsToActiveBranch), [carrierIntegrations, belongsToActiveBranch]);
  const scopedFreightWaybills = useMemo(() => freightWaybills.filter(belongsToActiveBranch), [freightWaybills, belongsToActiveBranch]);
  const scopedMovingQuotes = useMemo(() => movingQuotes.filter(belongsToActiveBranch), [movingQuotes, belongsToActiveBranch]);
  const scopedColdChainLogs = useMemo(() => coldChainLogs.filter(belongsToActiveBranch), [coldChainLogs, belongsToActiveBranch]);
  const scopedCustomsDossiers = useMemo(() => customsDossiers.filter(belongsToActiveBranch), [customsDossiers, belongsToActiveBranch]);
  const scopedTowingDispatches = useMemo(() => towingDispatches.filter(belongsToActiveBranch), [towingDispatches, belongsToActiveBranch]);

  return guardCategoryHookApi({
    category: 'logistics_delivery',
    getPermissionState: () => buildPermissionStateFromAppState(getGlobalState()),
    onBlocked: () => {
      const st = getGlobalState();
      const msg = getAuditorBlockedMessage(st.language);
      atriumActions.showToast({ type: 'error', title: msg.title, message: msg.message, category: 'logistics_delivery' });
    },
    api: {
      shipments: scopedShipments,
      bags: scopedBags,
      manifests: scopedManifests,
      discharges: scopedDischarges,
      remittances: scopedRemittances,
      settledIds,
      parcelEvents: scopedParcelEvents,
      pods: scopedPods,
      driverPayouts: scopedDriverPayouts,
      vehicleLogs: scopedVehicleLogs,
      merchantFeeInvoices: scopedMerchantFeeInvoices,
      carrierIntegrations: scopedCarrierIntegrations,
      freightWaybills: scopedFreightWaybills,
      movingQuotes: scopedMovingQuotes,
      coldChainLogs: scopedColdChainLogs,
      customsDossiers: scopedCustomsDossiers,
      towingDispatches: scopedTowingDispatches,
      addShipment,
      updateShipment,
      deleteShipment,
      updateShipmentStatus,
      addBag,
      sealBag,
      deleteBag,
      addManifest,
      updateManifest,
      deleteManifest,
      addDischarge,
      deleteDischarge,
      addRemittance,
      deleteRemittance,
      executeRemittance,
      settleCodShipments,
      toggleSettledId,
      setSettledIds,
      addParcelEvent,
      addDeliveryPod,
      addDriverPayout,
      addVehicleLog,
      issueMerchantFeeInvoice,
      addCarrierIntegration,
      toggleCarrierIntegration,
      addFreightWaybill,
      addMovingQuote,
      addColdChainLog,
      addCustomsDossier,
      addTowingDispatch,
      resetLogisticsDemoData,
    },
  });
};
