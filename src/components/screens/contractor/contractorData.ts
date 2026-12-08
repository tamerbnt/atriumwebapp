import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  ContractorProject,
  ContractorBoqItem,
  ContractorDailyLog,
  ContractorDgp,
  ContractorServiceOrder,
  ConcretePourRecord,
  SubcontractorAgreement,
  EquipmentLogRecord,
  ContractorAvenant,
  ContractorTender,
  BankGuaranteeRecord,
  SiteMaterialStockRecord,
  MaterialRequisitionRecord,
  SubcontractorStatementRecord,
  DailyWorkerPayrollRecord,
  SitePlanningTask,
  SafetyIncidentRecord,
  CacobatphDossierRecord,
  ContractorQuickQuote,
} from '../../../types/index';
import { atriumActions, getGlobalState, useAtriumSelector } from '../../../services/store';
import { buildPermissionStateFromAppState, getAuditorBlockedMessage, guardCategoryHookApi } from '../../../utils/auditorGuard';
import { dzdToCentimes } from '../../../utils/money';
import { emitGuideAction } from '../../../guide/guideStore';
import type { Dispatch, SetStateAction } from 'react';
import {
  cloneSnapshot,
  pickLocalizedText,
  registerUndoEntry,
} from '../../../services/undoEngine';
import { isSupabaseConfigured, contractorService, realtimeService, syncCoordinator, subscribeConcurrencyResolutions, runWithConcurrency } from '../../../lib/supabase';
import { generateIdempotencyKey } from '../../../lib/supabase/offlineQueue';
import { isDemoModeEnabled } from '../../../lib/supabase/tenantContext';
import { DEMO_SEED_ACCOUNT_ID, DEMO_SEED_STAFF_ID } from '../../../services/seedData';
import { createCollectionContract, runTrackedSyncWrite } from '../../../lib/dataAccessContract';
import {
  hydrateUnifiedSliceFromRemote,
  pruneUnifiedBranchSlice,
  registerUnifiedCategoryHydrator,
  useUnifiedBranchSlice,
} from '../../../lib/unifiedCategoryStore';
import { isPhase2_5TableQuarantined } from '../../../config/featureFlags';

export const INITIAL_CONTRACTOR_PROJECTS: ContractorProject[] = [
  {
    id: 'proj_btp_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectCode: 'CHANT-2026-08',
    projectName: 'Construction Siège Tertiaire & Bureaux R+5',
    clientName: 'SPA Maghreb Logistique & Services (Marché Privé)',
    siteLocation: 'Zone d\'Activité Chéraga, Alger',
    wilayaNumber: 16,
    tradePresetMode: 'standard_btp',
    contractAmountDzd: 85000000,
    approvedAvenantsDzd: 4200000,
    retentionGuaranteePercent: 5,
    retentionAmountDzd: 4250000,
    retentionReleasedDzd: 0,
    handoverStage: 'None',
    hasBankCautionReplacement: false,
    siteNotes: 'Lot Gros Œuvre achevé à 85%. Contrôle CTC R+3 programmé.',
    startDate: '2026-01-15',
    targetEndDate: '2026-12-20',
    revisedEndDate: '2027-01-10',
    supervisorName: 'Ing. Mourad Benali',
    progressPercent: 48,
    status: 'InProgress',
    createdAt: '2026-01-15T08:00:00Z',
  },
  {
    id: 'proj_btp_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectCode: 'CHANT-2026-14',
    projectName: 'Aménagement Voirie & Réseaux Divers (VRD) Lotissement 120 Lots',
    clientName: 'EURL Promotion Immobilière El Bahia',
    siteLocation: 'Bir El Djir, Oran',
    wilayaNumber: 31,
    contractAmountDzd: 34500000,
    retentionGuaranteePercent: 5,
    retentionAmountDzd: 1725000,
    hasBankCautionReplacement: false,
    startDate: '2026-03-01',
    targetEndDate: '2026-09-30',
    supervisorName: 'Conducteur Travaux Sofiane K.',
    progressPercent: 72,
    status: 'InProgress',
    createdAt: '2026-03-01T08:00:00Z',
  },
  {
    id: 'proj_btp_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectCode: 'CHANT-2025-22',
    projectName: 'Réhabilitation Hangar Frigorifique & Dallage Industriel Renforcé',
    clientName: 'Coopérative Agro-Alimentaire Mitidja',
    siteLocation: 'Boufarik, Blida',
    wilayaNumber: 9,
    contractAmountDzd: 18200000,
    retentionGuaranteePercent: 5,
    retentionAmountDzd: 910000,
    hasBankCautionReplacement: false,
    startDate: '2025-10-10',
    targetEndDate: '2026-04-15',
    supervisorName: 'Ing. Karim Hamdi',
    progressPercent: 100,
    status: 'ProvisionalHandover',
    createdAt: '2025-10-10T08:00:00Z',
  },
  {
    id: 'proj_btp_04',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectCode: 'CHANT-2026-31',
    projectName: 'Construction Groupe Scolaire 12 Classes & Logements d\'Astreinte',
    clientName: 'Direction du Logement et des Équipements Publics (DLEP BBA)',
    siteLocation: 'Zone Urbaine Nouvelle, Bordj Bou Arréridj',
    wilayaNumber: 34,
    contractAmountDzd: 124000000,
    retentionGuaranteePercent: 5,
    retentionAmountDzd: 6200000,
    hasBankCautionReplacement: true,
    bankCautionReference: 'CAUT-BNA-2026-9941',
    startDate: '2026-02-01',
    targetEndDate: '2027-04-30',
    supervisorName: 'Ing. Abdelkader Mansouri',
    progressPercent: 28,
    status: 'InProgress',
    createdAt: '2026-02-01T08:00:00Z',
  },
];

export const INITIAL_CONTRACTOR_BOQ_ITEMS: ContractorBoqItem[] = [
  {
    id: 'boq_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_01_GROS_OEUVRE',
    lotTitle: 'Gros Œuvre & Fondations',
    itemCode: '01.01',
    designation: 'Terrassement général en grande masse, déblai et évacuation à la décharge publique',
    unit: 'm3',
    plannedQty: 3200,
    executedQty: 3200,
    billedQty: 3200,
    unitPriceDzd: 1800,
    priceStudyMarginPct: 16,
    totalPlannedDzd: 5760000,
    totalExecutedDzd: 5760000,
    createdAt: '2026-01-16T08:00:00Z',
  },
  {
    id: 'boq_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_01_GROS_OEUVRE',
    lotTitle: 'Gros Œuvre & Fondations',
    itemCode: '01.02',
    designation: 'Béton de propreté dosé à 150 kg/m3 sous semelles et longrines (épaisseur 10cm)',
    unit: 'm3',
    plannedQty: 110,
    executedQty: 110,
    unitPriceDzd: 14500,
    totalPlannedDzd: 1595000,
    totalExecutedDzd: 1595000,
    createdAt: '2026-01-16T08:00:00Z',
  },
  {
    id: 'boq_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_01_GROS_OEUVRE',
    lotTitle: 'Gros Œuvre & Fondations',
    itemCode: '01.03',
    designation: 'Béton armé dosé à 350 kg/m3 pour semelles filantes, isolées et longrines de liaison',
    unit: 'm3',
    plannedQty: 540,
    executedQty: 540,
    unitPriceDzd: 22000,
    totalPlannedDzd: 11880000,
    totalExecutedDzd: 11880000,
    createdAt: '2026-01-16T08:00:00Z',
  },
  {
    id: 'boq_04',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_01_GROS_OEUVRE',
    lotTitle: 'Gros Œuvre & Fondations',
    itemCode: '01.04',
    designation: 'Béton armé en élévation pour poteaux, poutres et voiles de contreventement RDC à R+5',
    unit: 'm3',
    plannedQty: 780,
    executedQty: 420,
    unitPriceDzd: 26500,
    totalPlannedDzd: 20670000,
    totalExecutedDzd: 11130000,
    createdAt: '2026-01-16T08:00:00Z',
  },
  {
    id: 'boq_05',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_01_GROS_OEUVRE',
    lotTitle: 'Gros Œuvre & Fondations',
    itemCode: '01.05',
    designation: 'Planchers corps creux type 16+4 avec hourdis ciment et dalle de compression avec treillis soudé',
    unit: 'm2',
    plannedQty: 2400,
    executedQty: 1200,
    unitPriceDzd: 3800,
    totalPlannedDzd: 9120000,
    totalExecutedDzd: 4560000,
    createdAt: '2026-01-16T08:00:00Z',
  },
  {
    id: 'boq_06',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_02_MACONNERIE_ENDUITS',
    lotTitle: 'Maçonnerie & Plâtrerie',
    itemCode: '02.01',
    designation: 'Double cloison extérieure en briques creuses de 10cm et 15cm avec lame d\'air isolante 5cm',
    unit: 'm2',
    plannedQty: 1800,
    executedQty: 650,
    unitPriceDzd: 2400,
    totalPlannedDzd: 4320000,
    totalExecutedDzd: 1560000,
    createdAt: '2026-01-16T08:00:00Z',
  },
  {
    id: 'boq_07',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_02_MACONNERIE_ENDUITS',
    lotTitle: 'Maçonnerie & Plâtrerie',
    itemCode: '02.02',
    designation: 'Enduit de mortier de ciment bâtard en 3 couches (gobetis, corps d\'enduit, couche de finition)',
    unit: 'm2',
    plannedQty: 3600,
    executedQty: 1100,
    unitPriceDzd: 1200,
    totalPlannedDzd: 4320000,
    totalExecutedDzd: 1320000,
    createdAt: '2026-01-16T08:00:00Z',
  },
  {
    id: 'boq_08',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_03_ETANCHEITE',
    lotTitle: 'Étanchéité & Isolation',
    itemCode: '03.01',
    designation: 'Complexe d\'étanchéité multicouche bitumineuse type 36S avec forme de pente et protection gravillon',
    unit: 'm2',
    plannedQty: 620,
    executedQty: 0,
    unitPriceDzd: 4800,
    totalPlannedDzd: 2976000,
    totalExecutedDzd: 0,
    createdAt: '2026-01-16T08:00:00Z',
  },
];

export const INITIAL_CONTRACTOR_DAILY_LOGS: ContractorDailyLog[] = [
  {
    id: 'log_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    date: '2026-05-18',
    logDate: '2026-05-18',
    weather: 'Ensoleillé',
    weatherCondition: 'Sunny',
    temperatureMinC: 18,
    temperatureMaxC: 28,
    hasWorkStoppage: false,
    stoppageHours: 0,
    cacobatphNoticeFiled: false,
    headcountWorkers: 26,
    workforceCount: 26,
    workersPresent: {
      engineers: 2,
      specializedCrafts: 14,
      laborers: 10,
    },
    equipmentOnSite: ['Grue à tour Potain 45m', '2x Camions Toupie 8m3', '1x Pompe à béton automotrice', 'Vibreurs thermiques'],
    tasksAccomplished: 'Coulage plancher dalle pleine niveau R+3 (180 m2). Coffrage et ferraillage des voiles cage ascenseur.',
    worksSummary: 'Coulage dalle R+3 terminé sans incident. Prélèvements d\'éprouvettes béton effectués sous contrôle CTC.',
    incidentsSafety: 'R.A.S. Port des EPI 100% vérifié. Essai affaissement au cône d\'Abrams conforme (14 cm).',
    ctcVisit: true,
    ctcObservationNotes: 'Avis Favorable de coulage émis par l\'ingénieur CTC Alger-Centre (PV N° CTC-2026-0518).',
    isSignedByBet: true,
    supervisorSignature: 'Ing. Mourad Benali',
    createdAt: '2026-05-18T17:30:00Z',
  },
  {
    id: 'log_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    date: '2026-05-17',
    logDate: '2026-05-17',
    weather: 'Venteux / Sirocco',
    weatherCondition: 'SandStorm',
    temperatureMinC: 22,
    temperatureMaxC: 38,
    hasWorkStoppage: true,
    stoppageReason: 'IntemperiesRain',
    stoppageHours: 4,
    cacobatphNoticeFiled: true,
    onmBulletinReference: 'ONM-ALGER-2026-0517-VENT',
    headcountWorkers: 18,
    workforceCount: 18,
    workersPresent: {
      engineers: 2,
      specializedCrafts: 10,
      laborers: 6,
    },
    equipmentOnSite: ['Grue à tour Potain (mise en girouette temporaire)', 'Échafaudages tubulaires'],
    tasksAccomplished: 'Pose du treillis soudé et des gaines électriques encastrées sous plancher R+3. Réception contradictoire ferraillage par BET.',
    worksSummary: 'Arrêt de travail en hauteur dès 13h suite aux rafales de vent dépassant 65 km/h.',
    incidentsSafety: 'Arrêt de travail en hauteur pendant 4h en milieu d\'après-midi pour rafales de vent > 65 km/h.',
    ctcVisit: false,
    isSignedByBet: true,
    supervisorSignature: 'Ing. Mourad Benali',
    createdAt: '2026-05-17T17:00:00Z',
  },
  {
    id: 'log_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    date: '2026-05-16',
    logDate: '2026-05-16',
    weather: 'Ensoleillé',
    weatherCondition: 'Sunny',
    temperatureMinC: 17,
    temperatureMaxC: 26,
    hasWorkStoppage: false,
    stoppageHours: 0,
    cacobatphNoticeFiled: false,
    headcountWorkers: 22,
    workforceCount: 22,
    workersPresent: {
      engineers: 2,
      specializedCrafts: 12,
      laborers: 8,
    },
    equipmentOnSite: ['Grue à tour Potain', 'Bétonnière d\'appoint 350L'],
    tasksAccomplished: 'Ferraillage des poutres principales travée B-C. Livraison de 18 tonnes de rond à béton FeE500 par Tosyali.',
    worksSummary: 'Réception aciers avec certificats d\'analyse d\'usine conformes.',
    incidentsSafety: 'R.A.S. Nettoyage et arrosage du fond de coffrage.',
    ctcVisit: false,
    isSignedByBet: false,
    supervisorSignature: 'Ing. Mourad Benali',
    createdAt: '2026-05-16T17:00:00Z',
  },
];

export const INITIAL_CONTRACTOR_DGPS: ContractorDgp[] = [
  {
    id: 'dgp_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    dgpNumber: 'DGP-01-CHANT-08',
    periodLabel: 'Situation N°01 - Travaux Février 2026',
    grossCompletedDzd: 17640000,
    previousCumulDzd: 0,
    periodGrossDzd: 17640000,
    retentionGuaranteePercent: 5,
    retentionGuaranteeDzd: 882000,
    hasBankCautionReplacement: false,
    advanceAmortizationDzd: 1764000,
    penaltiesDeductedDzd: 0,
    tvaPercent: 19,
    tvaAmountDzd: 2848860,
    netPayableDzd: 17842860,
    status: 'Paid',
    tresorMandatReference: 'MANDAT-TRESOR-16-0412',
    issuedDate: '2026-03-02',
    createdAt: '2026-03-02T10:00:00Z',
  },
  {
    id: 'dgp_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    dgpNumber: 'DGP-02-CHANT-08',
    periodLabel: 'Situation N°02 - Travaux Avril 2026',
    grossCompletedDzd: 34432000,
    previousCumulDzd: 17640000,
    periodGrossDzd: 16792000,
    retentionGuaranteePercent: 5,
    retentionGuaranteeDzd: 839600,
    hasBankCautionReplacement: false,
    advanceAmortizationDzd: 1679200,
    penaltiesDeductedDzd: 0,
    tvaPercent: 19,
    tvaAmountDzd: 2711864,
    netPayableDzd: 16985064,
    status: 'ApprovedBE',
    tresorMandatReference: 'MANDAT-EN-COURS-16',
    issuedDate: '2026-05-02',
    createdAt: '2026-05-02T11:00:00Z',
  },
  {
    id: 'dgp_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_04',
    dgpNumber: 'DGP-01-CHANT-31',
    periodLabel: 'Situation N°01 - Travaux Terrassements & Fondations Mars 2026',
    grossCompletedDzd: 34720000,
    previousCumulDzd: 0,
    periodGrossDzd: 34720000,
    retentionGuaranteePercent: 5,
    retentionGuaranteeDzd: 0, // Caution Bancaire active
    hasBankCautionReplacement: true,
    advanceAmortizationDzd: 5208000,
    penaltiesDeductedDzd: 0,
    tvaPercent: 19,
    tvaAmountDzd: 6596800,
    netPayableDzd: 36108800,
    status: 'SubmittedClient',
    issuedDate: '2026-04-10',
    createdAt: '2026-04-10T09:00:00Z',
  },
];

export const INITIAL_SERVICE_ORDERS: ContractorServiceOrder[] = [
  {
    id: 'os_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    osNumber: 'OS N° 01/2026',
    osType: 'Commencement',
    effectiveDate: '2026-01-15',
    notificationDate: '2026-01-14',
    reason: 'GeneralStart',
    durationDaysGranted: 340,
    issuerName: 'Bureau d\'Études Technique Arch-Design',
    hasReservationLetter: false,
    status: 'Executed',
    createdAt: '2026-01-14T09:00:00Z',
  },
  {
    id: 'os_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    osNumber: 'OS N° 02/2026',
    osType: 'Suspension',
    effectiveDate: '2026-02-18',
    notificationDate: '2026-02-18',
    reason: 'ObstacleSonelgaz',
    durationDaysGranted: 21,
    issuerName: 'Maître d\'Ouvrage SPA Maghreb Logistique',
    hasReservationLetter: true,
    status: 'Executed',
    createdAt: '2026-02-18T10:00:00Z',
  },
  {
    id: 'os_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    osNumber: 'OS N° 03/2026',
    osType: 'Resumption',
    effectiveDate: '2026-03-11',
    notificationDate: '2026-03-10',
    reason: 'GeneralStart',
    durationDaysGranted: 21,
    issuerName: 'Bureau d\'Études Technique Arch-Design',
    hasReservationLetter: false,
    status: 'Executed',
    createdAt: '2026-03-10T14:00:00Z',
  },
];

export const INITIAL_CONCRETE_POURS: ConcretePourRecord[] = [
  {
    id: 'pour_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    pourDate: '2026-04-12',
    elementPoured: 'Poteaux & Poutres RDC - Bloc Bureaux',
    supplierName: 'Béton Centre SARL (Centrale Oued Smar)',
    deliverySlipNumber: 'BL-BPE-8821',
    volumePouredM3: 42,
    concreteGrade: 'B25',
    slumpCm: 14,
    testCylindersTaken: 6,
    strength7DaysMpa: 19.2,
    strength28DaysMpa: 27.6,
    ctcClearanceObtained: true,
    signoffStatus: 'SignedOff',
    signedBy: 'Ing. CTC R. Ould Ali',
    signedAt: '2026-05-10T10:00:00Z',
    status: 'Passed28D',
    createdAt: '2026-04-12T16:00:00Z',
  },
  {
    id: 'pour_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    pourDate: '2026-05-18',
    elementPoured: 'Plancher Dalle Pleine Niveau R+3 (180 m2)',
    supplierName: 'Béton Centre SARL (Centrale Oued Smar)',
    deliverySlipNumber: 'BL-BPE-9442',
    volumePouredM3: 48,
    concreteGrade: 'B25',
    slumpCm: 13,
    testCylindersTaken: 6,
    strength7DaysMpa: 18.4,
    ctcClearanceObtained: false,
    signoffStatus: 'Pending',
    status: 'Passed7D',
    createdAt: '2026-05-18T16:30:00Z',
  },
];

export const INITIAL_SUBCONTRACTORS: SubcontractorAgreement[] = [
  {
    id: 'sub_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    subcontractorName: 'SARL Bitume Sahel Étanchéité',
    tradeType: 'Étanchéité & Isolation Thermique',
    contactPhone: '+213 550 44 22 11',
    contractAmountDzd: 5400000,
    retentionPercent: 10,
    paidAmountDzd: 1800000,
    retentionHeldDzd: 180000,
    progressPercent: 35,
    quitusSigned: false,
    status: 'Active',
    createdAt: '2026-02-10T09:00:00Z',
  },
  {
    id: 'sub_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    subcontractorName: 'EURL Glass & Profil Menuiserie Alu',
    tradeType: 'Menuiserie Aluminium & Façade Rideau',
    contactPhone: '+213 561 88 99 00',
    contractAmountDzd: 8900000,
    retentionPercent: 5,
    paidAmountDzd: 0,
    retentionHeldDzd: 0,
    progressPercent: 0,
    quitusSigned: false,
    status: 'Active',
    createdAt: '2026-03-01T09:00:00Z',
  },
];

export const INITIAL_EQUIPMENT_LOGS: EquipmentLogRecord[] = [
  {
    id: 'eq_log_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    equipmentName: 'Grue à Tour Potain MDT 178',
    equipmentCategory: 'TowerCrane',
    matriculeNumber: 'GR-16-092',
    operatingHours: 8,
    fuelAddedLiters: 82,
    theoreticalHourlyBurnRate: 10,
    actualHourlyBurnRate: 10.25,
    hasOverconsumptionAlert: false,
    date: '2026-05-18',
    operatorName: 'Hakim Belkacem',
    createdAt: '2026-05-18T18:00:00Z',
  },
  {
    id: 'eq_log_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    equipmentName: 'Pelle Hydraulique Caterpillar 320D',
    equipmentCategory: 'Excavator',
    matriculeNumber: 'PEL-09-441',
    operatingHours: 7,
    fuelAddedLiters: 154,
    theoreticalHourlyBurnRate: 16,
    actualHourlyBurnRate: 22.0,
    hasOverconsumptionAlert: true,
    date: '2026-05-18',
    operatorName: 'Kamel Zerrouk',
    createdAt: '2026-05-18T18:00:00Z',
  },
  {
    id: 'eq_log_03',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    equipmentName: 'Camion Benne 8x4 Sonacome HD120',
    equipmentCategory: 'DumpTruck',
    matriculeNumber: '00124-116-16',
    operatingHours: 9,
    fuelAddedLiters: 165,
    theoreticalHourlyBurnRate: 18,
    actualHourlyBurnRate: 18.33,
    hasOverconsumptionAlert: false,
    date: '2026-05-17',
    hourlyRateDzd: 4200,
    operatorName: 'Rachid Mebarki',
    createdAt: '2026-05-17T18:00:00Z',
  },
];

export const INITIAL_AVENANTS: ContractorAvenant[] = [
  {
    id: 'avn_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    avenantNumber: 'AVN-2026-00001',
    title: 'Avenant N°01 — Renforcement voiles contreventement sous-sol R+5',
    reason: 'TechnicalRevision',
    amountDeltaDzd: 4200000,
    timeExtensionDays: 21,
    status: 'Approved',
    approvedBy: 'Maître d’Ouvrage SPA Maghreb',
    approvedAt: '2026-04-02T10:00:00Z',
    createdAt: '2026-03-28T09:00:00Z',
  },
];

export const INITIAL_TENDERS: ContractorTender[] = [
  {
    id: 'tend_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    tenderNumber: 'AO-2026-00014',
    clientAuthority: 'OPGI Dar El Beïda',
    title: 'Réalisation 80 Logements Promotionnels Aidés + VRD',
    wilayaCode: '16',
    submissionDeadline: '2026-12-15',
    dryCostDzd: 148000000,
    overheadPct: 10,
    marginPct: 14,
    bidAmountDzd: 185592000,
    bidBondDzd: 1855920,
    status: 'Submitted',
    createdAt: '2026-11-10T09:00:00Z',
  },
];

export const INITIAL_BANK_GUARANTEES: BankGuaranteeRecord[] = [
  {
    id: 'gau_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_04',
    guaranteeNumber: 'CAU-BNA-2026-9941',
    guaranteeType: 'bonne_execution',
    bankName: 'BNA Agence Chéraga 604',
    amountDzd: 6200000,
    issueDate: '2026-02-01',
    expiryDate: '2026-12-20',
    status: 'Active',
    createdAt: '2026-02-01T09:00:00Z',
  },
  {
    id: 'gau_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    guaranteeNumber: 'CAU-CPA-2026-4410',
    guaranteeType: 'avance',
    bankName: 'CPA Agence Hydra',
    amountDzd: 12750000,
    issueDate: '2026-01-20',
    expiryDate: '2027-01-31',
    status: 'Active',
    createdAt: '2026-01-20T09:00:00Z',
  },
];

export const INITIAL_SITE_MATERIALS: SiteMaterialStockRecord[] = [
  {
    id: 'mat_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    name: 'Ciment CPJ CEM II/A 42.5 (Sacs 50kg)',
    unit: 'Tonne',
    stockQuantity: 18.5,
    unitCostDzd: 14500,
    createdAt: '2026-05-01T08:00:00Z',
  },
  {
    id: 'mat_02',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    name: 'Acier Tor HA12 & HA14 (Fe E500)',
    unit: 'Tonne',
    stockQuantity: 4.2,
    unitCostDzd: 128000,
    createdAt: '2026-05-01T08:00:00Z',
  },
];

export const INITIAL_MATERIAL_REQUISITIONS: MaterialRequisitionRecord[] = [
  {
    id: 'req_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    materialId: 'mat_01',
    reqNumber: 'BSM-2026-00018',
    materialName: 'Ciment CPJ CEM II/A 42.5',
    unit: 'Tonne',
    qtyRequested: 20,
    qtyDelivered: 20,
    unitCostDzd: 14500,
    supplierName: 'GICA Cimenterie Meftah',
    requestedBy: 'Ing. Mourad Benali',
    status: 'Delivered',
    createdAt: '2026-05-12T08:00:00Z',
  },
];

export const INITIAL_SUBCONTRACTOR_STATEMENTS: SubcontractorStatementRecord[] = [
  {
    id: 'st_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    subcontractorId: 'sub_01',
    claimNumber: 'ST-2026-00004',
    grossWorkDzd: 2000000,
    previousCumulDzd: 1000000,
    periodGrossDzd: 1000000,
    retentionPct: 10,
    retentionHeldDzd: 100000,
    retentionReleased: false,
    netPayableDzd: 900000,
    status: 'Verified',
    createdAt: '2026-05-14T10:00:00Z',
  },
];

export const INITIAL_DAILY_WORKER_PAYROLLS: DailyWorkerPayrollRecord[] = [
  {
    id: 'wp_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    workDate: '2026-05-18',
    workerName: 'Équipe Ferraillage (6 compagnons)',
    tradeRole: 'Ferrailleur Qualifié',
    daysWorked: 6,
    overtimeHours: 4,
    dailyRateDzd: 3600,
    totalGrossDzd: 24300,
    cacobatphDeclared: true,
    paidStatus: 'Pending',
    createdAt: '2026-05-18T17:30:00Z',
  },
];

export const INITIAL_PLANNING_TASKS: SitePlanningTask[] = [
  {
    id: 'plan_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    lotCode: 'LOT_01_GROS_OEUVRE',
    taskName: 'Dalle R+4 & Acrotères Toiture Terrasse',
    startDate: '2026-05-15',
    endDate: '2026-06-10',
    progressPercent: 45,
    milestoneCritical: true,
    status: 'InProgress',
    createdAt: '2026-05-10T09:00:00Z',
  },
];

export const INITIAL_SAFETY_INCIDENTS: SafetyIncidentRecord[] = [
  {
    id: 'hse_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    incidentDate: '2026-05-16',
    severity: 'NearMiss',
    description: 'Garde-corps provisoire manquant sur trémie cage ascenseur R+3 — sécurisé immédiatement.',
    correctiveAction: 'Pose lisses rigides + filet antichute + briefing EPI matinée.',
    status: 'Resolved',
    injuryCount: 0,
    siteZone: 'Cage Ascenseur R+3',
    reportedByName: 'Animateur HSE Yacine T.',
    createdAt: '2026-05-16T11:00:00Z',
  },
];

export const INITIAL_CACOBATPH_DOSSIERS: CacobatphDossierRecord[] = [
  {
    id: 'cac_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    periodLabel: 'Intempéries Pluies Février 2026',
    startDate: '2026-02-10',
    endDate: '2026-02-12',
    stoppageHours: 16,
    weatherCondition: 'HeavyRain',
    onmBulletinRef: 'ONM-ALG-2026-0211',
    cacobatphCenter: 'CACOBATPH Alger Centre',
    workersDeclared: 14,
    workerNames: ['Hakim Belkacem', 'Kamel Zerrouk', 'Yacine Toumi'],
    totalTaxablePayrollDzd: 640000,
    contributionDueDzd: 78080,
    status: 'Filed',
    createdAt: '2026-02-15T10:00:00Z',
  },
];

export const INITIAL_QUICK_QUOTES: ContractorQuickQuote[] = [
  {
    id: 'qq_01',
    accountId: DEMO_SEED_ACCOUNT_ID,
    businessId: 'biz_contractor',
    branchId: 'branch_contractor_main',
    staffId: DEMO_SEED_STAFF_ID,
    projectId: 'proj_btp_01',
    quoteNumber: 'DEVB-2026-00009',
    tradeDomain: 'electrical',
    clientName: 'SPA Maghreb Logistique (Bloc Annexe)',
    siteAddress: 'Zone Chéraga, Lot 12',
    interventionSummary: 'Armoire TGBT 250A + mise à la terre équipotentielle & câblage HTA',
    partsCostDzd: 145000,
    laborHours: 16,
    hourlyRateDzd: 2800,
    totalHtDzd: 189800,
    tvaPercent: 19,
    totalTtcDzd: 225862,
    status: 'Dispatched',
    technicianName: 'Chef Équipe Élec Karim B.',
    scheduledDate: '2026-05-22',
    createdAt: '2026-05-18T09:00:00Z',
  },
];

registerUnifiedCategoryHydrator('construction_contractor', ({ branchId, updatedAfter, onlyTables }) => {
  const tier1Tasks: Array<() => Promise<void>> = [];
  const tier2Tasks: Array<() => Promise<void>> = [];
  const should = (tbl: string) => !onlyTables || onlyTables.has(tbl);

  if (should('btp_projects')) {
    tier1Tasks.push(async () => {
      const rows = await contractorService.fetchProjects(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        const next = hydrateUnifiedSliceFromRemote(branchId, 'btp_projects', rows as ContractorProject[], {
          legacyLocalStorageKey: 'atrium_contractor_projects',
        });
        atriumActions.syncGroupBEntities({ contractorProjects: next }, branchId);
      }
    });
  }
  if (should('btp_boq_items')) {
    tier1Tasks.push(async () => {
      const rows = await contractorService.fetchBoqItems(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_boq_items', rows as ContractorBoqItem[], {
          legacyLocalStorageKey: 'atrium_contractor_boq',
        });
      }
    });
  }
  if (should('btp_daily_logs')) {
    tier1Tasks.push(
      async () => {
        const rows = await contractorService.fetchDailyLogs(branchId, updatedAfter);
        if (Array.isArray(rows) && rows.length > 0) {
          hydrateUnifiedSliceFromRemote(branchId, 'btp_daily_logs', rows as ContractorDailyLog[], {
            legacyLocalStorageKey: 'atrium_contractor_logs',
          });
        }
      },
      async () => {
        const rows = await contractorService.fetchServiceOrders(branchId, updatedAfter);
        if (Array.isArray(rows) && rows.length > 0) {
          hydrateUnifiedSliceFromRemote(branchId, 'btp_service_orders', rows as ContractorServiceOrder[], {
            legacyLocalStorageKey: 'atrium_contractor_os',
          });
        }
      }
    );
  }
  if (should('btp_decomptes')) {
    tier1Tasks.push(async () => {
      const rows = await contractorService.fetchDgps(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        const next = hydrateUnifiedSliceFromRemote(branchId, 'btp_dgps', rows as ContractorDgp[], {
          legacyLocalStorageKey: 'atrium_contractor_dgps',
        });
        atriumActions.syncGroupBEntities({ contractorDgps: next }, branchId);
      }
    });
  }
  if (should('btp_concrete_pours') && !isPhase2_5TableQuarantined('btp_concrete_pours')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchConcretePours(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_concrete_pours', rows as ConcretePourRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_concrete',
        });
      }
    });
  }
  if (should('btp_subcontractors')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchSubcontractors(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_subcontractors', rows as SubcontractorAgreement[], {
          legacyLocalStorageKey: 'atrium_contractor_subcontractors',
        });
      }
    });
  }
  if (should('btp_equipment')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchEquipmentLogs(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_equipment', rows as EquipmentLogRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_equipment',
        });
      }
    });
  }
  if (should('btp_avenants') && !isPhase2_5TableQuarantined('btp_avenants')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchAvenants(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_avenants', rows as ContractorAvenant[], {
          legacyLocalStorageKey: 'atrium_contractor_avenants_v2',
        });
      }
    });
  }
  if (should('btp_tenders') && !isPhase2_5TableQuarantined('btp_tenders')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchTenders(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_tenders', rows as ContractorTender[], {
          legacyLocalStorageKey: 'atrium_contractor_tenders_v2',
        });
      }
    });
  }
  if (should('btp_bank_guarantees') && !isPhase2_5TableQuarantined('btp_bank_guarantees')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchBankGuarantees(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_bank_guarantees', rows as BankGuaranteeRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_guarantees_v2',
        });
      }
    });
  }
  if (should('btp_materials') && !isPhase2_5TableQuarantined('btp_materials')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchSiteMaterials(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_materials', rows as SiteMaterialStockRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_materials_v2',
        });
      }
    });
  }
  if (should('btp_material_requisitions') && !isPhase2_5TableQuarantined('btp_material_requisitions')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchMaterialRequisitions(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_material_requisitions', rows as MaterialRequisitionRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_requisitions_v2',
        });
      }
    });
  }
  if (should('btp_subcontract_claims') && !isPhase2_5TableQuarantined('btp_subcontract_claims')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchSubcontractorStatements(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_subcontract_claims', rows as SubcontractorStatementRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_sub_statements_v2',
        });
      }
    });
  }
  if (should('btp_daily_worker_payrolls') && !isPhase2_5TableQuarantined('btp_daily_worker_payrolls')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchDailyWorkerPayrolls(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_daily_worker_payrolls', rows as DailyWorkerPayrollRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_worker_payroll_v2',
        });
      }
    });
  }
  if (should('btp_planning_tasks') && !isPhase2_5TableQuarantined('btp_planning_tasks')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchPlanningTasks(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_planning_tasks', rows as SitePlanningTask[], {
          legacyLocalStorageKey: 'atrium_contractor_planning_v2',
        });
      }
    });
  }
  if (should('btp_safety_incidents') && !isPhase2_5TableQuarantined('btp_safety_incidents')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchSafetyIncidents(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_safety_incidents', rows as SafetyIncidentRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_incidents_v2',
        });
      }
    });
  }
  if (should('btp_cacobatph_dossiers') && !isPhase2_5TableQuarantined('btp_cacobatph_dossiers')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchCacobatphDossiers(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_cacobatph_dossiers', rows as CacobatphDossierRecord[], {
          legacyLocalStorageKey: 'atrium_contractor_cacobatph_v2',
        });
      }
    });
  }
  if (should('btp_quick_quotes') && !isPhase2_5TableQuarantined('btp_quick_quotes')) {
    tier2Tasks.push(async () => {
      const rows = await contractorService.fetchQuickQuotes(branchId, updatedAfter);
      if (Array.isArray(rows) && rows.length > 0) {
        hydrateUnifiedSliceFromRemote(branchId, 'btp_quick_quotes', rows as ContractorQuickQuote[], {
          legacyLocalStorageKey: 'atrium_contractor_quick_quotes_v2',
        });
      }
    });
  }

  return { tier1Tasks, tier2Tasks };
});

export const useContractorData = () => {
  const currentBranchId = useAtriumSelector((s) => s.currentBranchId);
  const currentBusinessId = useAtriumSelector((s) => s.currentBusinessId);
  const currentAccountId = useAtriumSelector((s) => s.account.id);
  const currentStaffId = useAtriumSelector((s) => s.currentUser.id);
  const language = useAtriumSelector((s) => s.language);
  const activeBranchId = currentBranchId || 'branch_contractor_main';
  const activeBusinessId = currentBusinessId || 'biz_contractor';
  const belongsToActiveBranch = useCallback(
    (item: { branchId?: string; facilityId?: string }) =>
      (item.branchId || item.facilityId || 'branch_contractor_main') === activeBranchId,
    [activeBranchId]
  );
  const withBranch = <T extends object>(item: T): T =>
    ({
      ...item,
      accountId:
        (item as { accountId?: string }).accountId ||
        currentAccountId ||
        '',
      businessId: (item as { businessId?: string }).businessId || currentBusinessId || 'biz_contractor',
      branchId: (item as { branchId?: string }).branchId || activeBranchId,
      staffId: (item as { staffId?: string }).staffId || currentStaffId || '',
    }) as T;

  const [projects, setProjects] = useUnifiedBranchSlice<ContractorProject[]>(
    'btp_projects',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CONTRACTOR_PROJECTS : []),
    'atrium_contractor_projects'
  );
  const [boqItems, setBoqItems] = useUnifiedBranchSlice<ContractorBoqItem[]>(
    'btp_boq_items',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CONTRACTOR_BOQ_ITEMS : []),
    'atrium_contractor_boq'
  );
  const [dailyLogs, setDailyLogs] = useUnifiedBranchSlice<ContractorDailyLog[]>(
    'btp_daily_logs',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CONTRACTOR_DAILY_LOGS : []),
    'atrium_contractor_logs'
  );
  const [dgps, setDgps] = useUnifiedBranchSlice<ContractorDgp[]>(
    'btp_dgps',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CONTRACTOR_DGPS : []),
    'atrium_contractor_dgps'
  );
  const [serviceOrders, setServiceOrders] = useUnifiedBranchSlice<ContractorServiceOrder[]>(
    'btp_service_orders',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_SERVICE_ORDERS : []),
    'atrium_contractor_os'
  );
  const [concretePours, setConcretePours] = useUnifiedBranchSlice<ConcretePourRecord[]>(
    'btp_concrete_pours',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CONCRETE_POURS : []),
    'atrium_contractor_concrete'
  );
  const [subcontractors, setSubcontractors] = useUnifiedBranchSlice<SubcontractorAgreement[]>(
    'btp_subcontractors',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_SUBCONTRACTORS : []),
    'atrium_contractor_subcontractors'
  );
  const [equipmentLogs, setEquipmentLogs] = useUnifiedBranchSlice<EquipmentLogRecord[]>(
    'btp_equipment',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_EQUIPMENT_LOGS : []),
    'atrium_contractor_equipment'
  );
  const [avenants, setAvenants] = useUnifiedBranchSlice<ContractorAvenant[]>(
    'btp_avenants',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_AVENANTS : []),
    'atrium_contractor_avenants_v2'
  );
  const [tenders, setTenders] = useUnifiedBranchSlice<ContractorTender[]>(
    'btp_tenders',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_TENDERS : []),
    'atrium_contractor_tenders_v2'
  );
  const [bankGuarantees, setBankGuarantees] = useUnifiedBranchSlice<BankGuaranteeRecord[]>(
    'btp_bank_guarantees',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_BANK_GUARANTEES : []),
    'atrium_contractor_guarantees_v2'
  );
  const [siteMaterials, setSiteMaterials] = useUnifiedBranchSlice<SiteMaterialStockRecord[]>(
    'btp_materials',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_SITE_MATERIALS : []),
    'atrium_contractor_materials_v2'
  );
  const [materialRequisitions, setMaterialRequisitions] = useUnifiedBranchSlice<MaterialRequisitionRecord[]>(
    'btp_material_requisitions',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_MATERIAL_REQUISITIONS : []),
    'atrium_contractor_requisitions_v2'
  );
  const [subStatements, setSubStatements] = useUnifiedBranchSlice<SubcontractorStatementRecord[]>(
    'btp_subcontract_claims',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_SUBCONTRACTOR_STATEMENTS : []),
    'atrium_contractor_sub_statements_v2'
  );
  const [dailyWorkerPayrolls, setDailyWorkerPayrolls] = useUnifiedBranchSlice<DailyWorkerPayrollRecord[]>(
    'btp_daily_worker_payrolls',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_DAILY_WORKER_PAYROLLS : []),
    'atrium_contractor_worker_payroll_v2'
  );
  const [planningTasks, setPlanningTasks] = useUnifiedBranchSlice<SitePlanningTask[]>(
    'btp_planning_tasks',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_PLANNING_TASKS : []),
    'atrium_contractor_planning_v2'
  );
  const [safetyIncidents, setSafetyIncidents] = useUnifiedBranchSlice<SafetyIncidentRecord[]>(
    'btp_safety_incidents',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_SAFETY_INCIDENTS : []),
    'atrium_contractor_incidents_v2'
  );
  const [cacobatphDossiers, setCacobatphDossiers] = useUnifiedBranchSlice<CacobatphDossierRecord[]>(
    'btp_cacobatph_dossiers',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_CACOBATPH_DOSSIERS : []),
    'atrium_contractor_cacobatph_v2'
  );
  const [quickQuotes, setQuickQuotes] = useUnifiedBranchSlice<ContractorQuickQuote[]>(
    'btp_quick_quotes',
    activeBranchId,
    () => (isDemoModeEnabled() ? INITIAL_QUICK_QUOTES : []),
    'atrium_contractor_quick_quotes_v2'
  );

  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  const trackContractorWrite = useCallback(
    <TResult,>(
      table: string,
      recordId: string,
      entityLabel: string,
      write: () => Promise<TResult>,
      opts?: { opId?: string; undoEntryId?: string; emitPillToast?: boolean; pillTitle?: string }
    ) =>
      runTrackedSyncWrite<TResult>({
        branchId: activeBranchId,
        category: 'construction_contractor',
        vertical: 'construction_contractor',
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
    atriumActions.syncGroupBEntities(
      { contractorProjects: projects, contractorDgps: dgps },
      activeBranchId
    );
  }, [projects, dgps, activeBranchId]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    void atriumActions.ensureCategoryHydrated(activeBranchId, 'construction_contractor');
  }, [activeBranchId]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    const watchedTables = [
      'btp_projects',
      'btp_boq_items',
      'btp_daily_logs',
      'btp_decomptes',
      'btp_subcontractors',
      'btp_equipment',
      'btp_avenants',
      'btp_tenders',
      'btp_bank_guarantees',
      'btp_materials',
      'btp_material_requisitions',
      'btp_subcontract_claims',
      'btp_daily_worker_payrolls',
      'btp_planning_tasks',
      'btp_safety_incidents',
      'btp_cacobatph_dossiers',
      'btp_concrete_pours',
      'btp_quick_quotes',
    ].filter((tbl) => !isPhase2_5TableQuarantined(tbl));

    return realtimeService.subscribeTableChanges(watchedTables, (changedTables, deletedIdsByTable) => {
      const prune = (table: string, sliceKey: string) => {
        const ids = deletedIdsByTable[table];
        if (!ids || ids.length === 0) return;
        pruneUnifiedBranchSlice(activeBranchId, sliceKey, ids);
      };

      prune('btp_projects', 'btp_projects');
      prune('btp_boq_items', 'btp_boq_items');
      prune('btp_daily_logs', 'btp_daily_logs');
      prune('btp_daily_logs', 'btp_service_orders');
      prune('btp_concrete_pours', 'btp_concrete_pours');
      prune('btp_decomptes', 'btp_dgps');
      prune('btp_subcontractors', 'btp_subcontractors');
      prune('btp_equipment', 'btp_equipment');
      prune('btp_avenants', 'btp_avenants');
      prune('btp_tenders', 'btp_tenders');
      prune('btp_bank_guarantees', 'btp_bank_guarantees');
      prune('btp_materials', 'btp_materials');
      prune('btp_material_requisitions', 'btp_material_requisitions');
      prune('btp_subcontract_claims', 'btp_subcontract_claims');
      prune('btp_daily_worker_payrolls', 'btp_daily_worker_payrolls');
      prune('btp_planning_tasks', 'btp_planning_tasks');
      prune('btp_safety_incidents', 'btp_safety_incidents');
      prune('btp_cacobatph_dossiers', 'btp_cacobatph_dossiers');
      prune('btp_quick_quotes', 'btp_quick_quotes');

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

      queueRefresh('btp_projects', 'btp_projects', contractorService.fetchProjects);
      queueRefresh('btp_boq_items', 'btp_boq_items', contractorService.fetchBoqItems);
      queueRefresh('btp_daily_logs', 'btp_daily_logs', contractorService.fetchDailyLogs);
      queueRefresh('btp_daily_logs', 'btp_service_orders', contractorService.fetchServiceOrders);
      queueRefresh('btp_concrete_pours', 'btp_concrete_pours', contractorService.fetchConcretePours);
      queueRefresh('btp_decomptes', 'btp_dgps', contractorService.fetchDgps);
      queueRefresh('btp_subcontractors', 'btp_subcontractors', contractorService.fetchSubcontractors);
      queueRefresh('btp_equipment', 'btp_equipment', contractorService.fetchEquipmentLogs);
      queueRefresh('btp_avenants', 'btp_avenants', contractorService.fetchAvenants);
      queueRefresh('btp_tenders', 'btp_tenders', contractorService.fetchTenders);
      queueRefresh('btp_bank_guarantees', 'btp_bank_guarantees', contractorService.fetchBankGuarantees);
      queueRefresh('btp_materials', 'btp_materials', contractorService.fetchSiteMaterials);
      queueRefresh('btp_material_requisitions', 'btp_material_requisitions', contractorService.fetchMaterialRequisitions);
      queueRefresh('btp_subcontract_claims', 'btp_subcontract_claims', contractorService.fetchSubcontractorStatements);
      queueRefresh('btp_daily_worker_payrolls', 'btp_daily_worker_payrolls', contractorService.fetchDailyWorkerPayrolls);
      queueRefresh('btp_planning_tasks', 'btp_planning_tasks', contractorService.fetchPlanningTasks);
      queueRefresh('btp_safety_incidents', 'btp_safety_incidents', contractorService.fetchSafetyIncidents);
      queueRefresh('btp_cacobatph_dossiers', 'btp_cacobatph_dossiers', contractorService.fetchCacobatphDossiers);
      queueRefresh('btp_quick_quotes', 'btp_quick_quotes', contractorService.fetchQuickQuotes);

      if (tasks.length > 0) {
        void syncCoordinator.runSingleFlight(
          `contractor:rt:${activeBranchId}:${[...changedSet].sort().join(',')}`,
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

      refreshOn('btp_projects', 'btp_projects', contractorService.fetchProjects);
      refreshOn('btp_boq_items', 'btp_boq_items', contractorService.fetchBoqItems);
      refreshOn('btp_daily_logs', 'btp_daily_logs', contractorService.fetchDailyLogs);
      refreshOn('btp_daily_logs', 'btp_service_orders', contractorService.fetchServiceOrders);
      refreshOn('btp_concrete_pours', 'btp_concrete_pours', contractorService.fetchConcretePours);
      refreshOn('btp_decomptes', 'btp_dgps', contractorService.fetchDgps);
      refreshOn('btp_subcontractors', 'btp_subcontractors', contractorService.fetchSubcontractors);
      refreshOn('btp_equipment', 'btp_equipment', contractorService.fetchEquipmentLogs);
      refreshOn('btp_avenants', 'btp_avenants', contractorService.fetchAvenants);

      if (tasks.length > 0) {
        void syncCoordinator.runSingleFlight(
          `contractor:res:${activeBranchId}:${evt.table}`,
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
    projects,
    boqItems,
    dailyLogs,
    dgps,
    serviceOrders,
    concretePours,
    subcontractors,
    equipmentLogs,
    avenants,
    tenders,
    bankGuarantees,
    siteMaterials,
    materialRequisitions,
    subStatements,
    dailyWorkerPayrolls,
    planningTasks,
    safetyIncidents,
    cacobatphDossiers,
    quickQuotes,
  });
  latestRef.current = {
    projects,
    boqItems,
    dailyLogs,
    dgps,
    serviceOrders,
    concretePours,
    subcontractors,
    equipmentLogs,
    avenants,
    tenders,
    bankGuarantees,
    siteMaterials,
    materialRequisitions,
    subStatements,
    dailyWorkerPayrolls,
    planningTasks,
    safetyIncidents,
    cacobatphDossiers,
    quickQuotes,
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

  const addProject = (project: ContractorProject) => {
    const scoped = withBranch(project);
    const snap = cloneSnapshot(scoped);
    setProjects((prev) => [scoped, ...prev]);
    emitGuideAction('btp_create_project');

    const opId = generateIdempotencyKey('btp');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.projectCode || scoped.projectName,
      summary: pickLocalizedText(language, {
        fr: `Chantier ${scoped.projectCode} créé`,
        en: `Project ${scoped.projectCode} created`,
        ar: `تم إنشاء المشروع ${scoped.projectCode}`,
      }),
      undo: () => {
        setProjects((prev) => prev.filter((p) => p.id !== snap.id));
        trackContractorWrite('btp_projects', snap.id, snap.projectCode || snap.projectName, () =>
          contractorService.deleteProject(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setProjects((prev) => (prev.some((p) => p.id === re.id) ? prev : [re, ...prev]));
        trackContractorWrite('btp_projects', re.id, re.projectCode || re.projectName, () =>
          syncCoordinator
            .restoreRow('btp_projects', re.id, currentStaffId)
            .then(() => contractorService.upsertProject(re)),
          { emitPillToast: true }
        );
      },
    });
    trackContractorWrite('btp_projects', scoped.id, scoped.projectCode || scoped.projectName, () =>
      contractorService.upsertProject(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const updateProject = (project: ContractorProject) => {
    const scoped = withBranch(project);
    const existing = latestRef.current.projects.find((p) => p.id === scoped.id);
    const prevSnap = existing ? cloneSnapshot(existing) : null;
    const nextSnap = cloneSnapshot(scoped);
    setProjects((prev) => prev.map((p) => (p.id === scoped.id ? scoped : p)));

    const opId = generateIdempotencyKey('btp');
    let undoEntryId: string | undefined;
    if (prevSnap) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'construction_contractor',
        operationType: 'edit',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: nextSnap.projectCode || nextSnap.projectName,
        summary: pickLocalizedText(language, {
          fr: `Chantier ${nextSnap.projectCode} modifié`,
          en: `Project ${nextSnap.projectCode} updated`,
          ar: `تم تعديل المشروع ${nextSnap.projectCode}`,
        }),
        undo: () => {
          const prevCopy = cloneSnapshot(prevSnap);
          setProjects((prev) => prev.map((p) => (p.id === prevCopy.id ? prevCopy : p)));
          trackContractorWrite('btp_projects', prevCopy.id, prevCopy.projectCode || prevCopy.projectName, () =>
            contractorService.upsertProject(withBranch(prevCopy)),
            { emitPillToast: true }
          );
        },
        redo: () => {
          const nextCopy = cloneSnapshot(nextSnap);
          setProjects((prev) => prev.map((p) => (p.id === nextCopy.id ? nextCopy : p)));
          trackContractorWrite('btp_projects', nextCopy.id, nextCopy.projectCode || nextCopy.projectName, () =>
            contractorService.upsertProject(nextCopy),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackContractorWrite('btp_projects', scoped.id, scoped.projectCode || scoped.projectName, () =>
      contractorService.upsertProject(scoped),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const deleteProject = (id: string) => {
    const idx = latestRef.current.projects.findIndex((p) => p.id === id);
    const existing = idx >= 0 ? cloneSnapshot(latestRef.current.projects[idx]) : null;
    setProjects((prev) => prev.filter((p) => p.id !== id));

    const opId = generateIdempotencyKey('btp');
    let undoEntryId: string | undefined;
    if (existing) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'construction_contractor',
        operationType: 'delete',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: existing.projectCode || existing.projectName,
        summary: pickLocalizedText(language, {
          fr: `Chantier ${existing.projectCode} supprimé`,
          en: `Project ${existing.projectCode} deleted`,
          ar: `تم حذف المشروع ${existing.projectCode}`,
        }),
        undo: () => {
          restoreAt(setProjects, existing, idx);
          trackContractorWrite('btp_projects', existing.id, existing.projectCode || existing.projectName, () =>
            syncCoordinator
              .restoreRow('btp_projects', existing.id, currentStaffId)
              .then(() => contractorService.upsertProject(withBranch(cloneSnapshot(existing)))),
            { emitPillToast: true }
          );
        },
        redo: () => {
          setProjects((prev) => prev.filter((p) => p.id !== existing.id));
          trackContractorWrite('btp_projects', existing.id, existing.projectCode || existing.projectName, () =>
            contractorService.deleteProject(existing.id, currentStaffId),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackContractorWrite('btp_projects', id, existing?.projectCode || existing?.projectName || id, () =>
      contractorService.deleteProject(id, currentStaffId),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const addBoqItem = (item: ContractorBoqItem) => {
    const scoped = withBranch(item);
    const snap = cloneSnapshot(scoped);
    setBoqItems((prev) => [...prev, scoped]);
    emitGuideAction('btp_add_boq_item');

    const opId = generateIdempotencyKey('btp');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.itemCode || scoped.designation,
      summary: pickLocalizedText(language, {
        fr: `Poste DQE ${scoped.itemCode} ajouté`,
        en: `BOQ item ${scoped.itemCode} added`,
        ar: `تمت إضافة بند المقايسة ${scoped.itemCode}`,
      }),
      undo: () => {
        setBoqItems((prev) => prev.filter((b) => b.id !== snap.id));
        trackContractorWrite('btp_boq_items', snap.id, snap.itemCode || snap.designation, () =>
          contractorService.deleteBoqItem(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setBoqItems((prev) => (prev.some((b) => b.id === re.id) ? prev : [...prev, re]));
        trackContractorWrite('btp_boq_items', re.id, re.itemCode || re.designation, () =>
          syncCoordinator
            .restoreRow('btp_boq_items', re.id, currentStaffId)
            .then(() => contractorService.upsertBoqItem(re)),
          { emitPillToast: true }
        );
      },
    });
    trackContractorWrite('btp_boq_items', scoped.id, scoped.itemCode || scoped.designation, () =>
      contractorService.upsertBoqItem(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const updateBoqItem = (item: ContractorBoqItem) => {
    const scoped = withBranch(item);
    const existing = latestRef.current.boqItems.find((b) => b.id === scoped.id);
    const prevSnap = existing ? cloneSnapshot(existing) : null;
    const nextSnap = cloneSnapshot(scoped);
    setBoqItems((prev) => prev.map((b) => (b.id === scoped.id ? scoped : b)));

    const opId = generateIdempotencyKey('btp');
    let undoEntryId: string | undefined;
    if (prevSnap) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'construction_contractor',
        operationType: 'edit',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: nextSnap.itemCode || nextSnap.designation,
        summary: pickLocalizedText(language, {
          fr: `Poste DQE ${nextSnap.itemCode} modifié`,
          en: `BOQ item ${nextSnap.itemCode} updated`,
          ar: `تم تعديل بند المقايسة ${nextSnap.itemCode}`,
        }),
        undo: () => {
          const prevCopy = cloneSnapshot(prevSnap);
          setBoqItems((prev) => prev.map((b) => (b.id === prevCopy.id ? prevCopy : b)));
          trackContractorWrite('btp_boq_items', prevCopy.id, prevCopy.itemCode || prevCopy.designation, () =>
            contractorService.upsertBoqItem(withBranch(prevCopy)),
            { emitPillToast: true }
          );
        },
        redo: () => {
          const nextCopy = cloneSnapshot(nextSnap);
          setBoqItems((prev) => prev.map((b) => (b.id === nextCopy.id ? nextCopy : b)));
          trackContractorWrite('btp_boq_items', nextCopy.id, nextCopy.itemCode || nextCopy.designation, () =>
            contractorService.upsertBoqItem(nextCopy),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackContractorWrite('btp_boq_items', scoped.id, scoped.itemCode || scoped.designation, () =>
      contractorService.upsertBoqItem(scoped),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const deleteBoqItem = (id: string) => {
    const idx = latestRef.current.boqItems.findIndex((b) => b.id === id);
    const existing = idx >= 0 ? cloneSnapshot(latestRef.current.boqItems[idx]) : null;
    setBoqItems((prev) => prev.filter((b) => b.id !== id));

    const opId = generateIdempotencyKey('btp');
    let undoEntryId: string | undefined;
    if (existing) {
      const undoEntry = registerUndoEntry({
        opId,
        syncStatus: 'saving',
        vertical: 'construction_contractor',
        operationType: 'delete',
        businessId: activeBusinessId,
        branchId: activeBranchId,
        entityLabel: existing.itemCode || existing.designation,
        summary: pickLocalizedText(language, {
          fr: `Poste DQE ${existing.itemCode} supprimé`,
          en: `BOQ item ${existing.itemCode} deleted`,
          ar: `تم حذف بند المقايسة ${existing.itemCode}`,
        }),
        undo: () => {
          restoreAt(setBoqItems, existing, idx);
          trackContractorWrite('btp_boq_items', existing.id, existing.itemCode || existing.designation, () =>
            syncCoordinator
              .restoreRow('btp_boq_items', existing.id, currentStaffId)
              .then(() => contractorService.upsertBoqItem(withBranch(cloneSnapshot(existing)))),
            { emitPillToast: true }
          );
        },
        redo: () => {
          setBoqItems((prev) => prev.filter((b) => b.id !== existing.id));
          trackContractorWrite('btp_boq_items', existing.id, existing.itemCode || existing.designation, () =>
            contractorService.deleteBoqItem(existing.id, currentStaffId),
            { emitPillToast: true }
          );
        },
      });
      undoEntryId = undoEntry?.id;
    }
    trackContractorWrite('btp_boq_items', id, existing?.itemCode || existing?.designation || id, () =>
      contractorService.deleteBoqItem(id, currentStaffId),
      undoEntryId ? { opId, undoEntryId } : { emitPillToast: true }
    );
  };

  const addDailyLog = (log: ContractorDailyLog) => {
    const scoped = withBranch(log);
    const snap = cloneSnapshot(scoped);
    setDailyLogs((prev) => [scoped, ...prev]);
    emitGuideAction('btp_add_daily_log');

    const opId = generateIdempotencyKey('btp');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.date || scoped.logDate,
      summary: pickLocalizedText(language, {
        fr: `Journal chantier ${scoped.date} enregistré`,
        en: `Site log ${scoped.date} recorded`,
        ar: `تم تسجيل يومية الورشة ${scoped.date}`,
      }),
      undo: () => {
        setDailyLogs((prev) => prev.filter((l) => l.id !== snap.id));
        trackContractorWrite('btp_daily_logs', snap.id, snap.date || snap.logDate || snap.id, () =>
          contractorService.deleteDailyLog(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setDailyLogs((prev) => (prev.some((l) => l.id === re.id) ? prev : [re, ...prev]));
        trackContractorWrite('btp_daily_logs', re.id, re.date || re.logDate || re.id, () =>
          syncCoordinator
            .restoreRow('btp_daily_logs', re.id, currentStaffId)
            .then(() => contractorService.upsertDailyLog(re)),
          { emitPillToast: true }
        );
      },
    });
    trackContractorWrite('btp_daily_logs', scoped.id, scoped.date || scoped.logDate || scoped.id, () =>
      contractorService.upsertDailyLog(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const addDgp = (dgp: ContractorDgp) => {
    const scoped = withBranch(dgp);
    const snap = cloneSnapshot(scoped);
    setDgps((prev) => [scoped, ...prev]);
    emitGuideAction('btp_add_situation');

    const opId = generateIdempotencyKey('btp');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.dgpNumber,
      summary: pickLocalizedText(language, {
        fr: `Décompte ${scoped.dgpNumber} créé`,
        en: `Progress billing ${scoped.dgpNumber} created`,
        ar: `تم إنشاء كشف الحساب ${scoped.dgpNumber}`,
      }),
      undo: () => {
        setDgps((prev) => prev.filter((d) => d.id !== snap.id));
        trackContractorWrite('btp_decomptes', snap.id, snap.dgpNumber, () =>
          contractorService.deleteDgp(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setDgps((prev) => (prev.some((d) => d.id === re.id) ? prev : [re, ...prev]));
        trackContractorWrite('btp_decomptes', re.id, re.dgpNumber, () =>
          syncCoordinator
            .restoreRow('btp_decomptes', re.id, currentStaffId)
            .then(() => contractorService.upsertDgp(re)),
          { emitPillToast: true }
        );
      },
    });
    trackContractorWrite('btp_decomptes', scoped.id, scoped.dgpNumber, () =>
      contractorService.upsertDgp(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const updateDgpStatus = (id: string, status: ContractorDgp['status']) => {
    const existing = latestRef.current.dgps.find((d) => d.id === id);
    if (!existing) return;
    const prevSnap = cloneSnapshot(existing);
    const updated = withBranch({ ...existing, status });
    const nextSnap = cloneSnapshot(updated);
    setDgps((prev) => prev.map((d) => (d.id === id ? updated : d)));

    if (status === 'Paid' && existing.status !== 'Paid') {
      const proj = latestRef.current.projects.find((p) => p.id === existing.projectId);
      const amountCentimes = dzdToCentimes(
        Math.max(0, Number(existing.netPayableDzd || existing.periodGrossDzd || 0))
      );
      if (amountCentimes > 0) {
        atriumActions.emitBusinessRewardEvent({
          eventType: 'btp_decompte_settled',
          sourceVertical: 'construction_contractor',
          partyId: existing.crmPartyId,
          customerLookup: {
            entityType: 'contractor_client',
            entityId: proj?.id || existing.projectId,
            displayName: proj?.clientName || existing.dgpNumber,
          },
          amountCentimes,
          sourceRecordType: 'contractor_dgp',
          sourceRecordId: existing.id,
          idempotencyKey: `evt_btp_${existing.id}`,
          businessId: activeBusinessId,
          branchId: activeBranchId,
        });
      }
    } else if (existing.status === 'Paid' && status !== 'Paid') {
      atriumActions.reverseRewardEventsForSource(
        'contractor_dgp',
        existing.id,
        `DGP status reverted to ${status}`
      );
    }

    const opId = generateIdempotencyKey('btp');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'construction_contractor',
      operationType: 'status',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: existing.dgpNumber,
      summary: pickLocalizedText(language, {
        fr: `Statut décompte ${existing.dgpNumber} → ${status}`,
        en: `Progress billing ${existing.dgpNumber} → ${status}`,
        ar: `تحديث حالة الكشف ${existing.dgpNumber} → ${status}`,
      }),
      undo: () => {
        const prevCopy = cloneSnapshot(prevSnap);
        setDgps((prev) => prev.map((d) => (d.id === prevCopy.id ? prevCopy : d)));
        trackContractorWrite('btp_decomptes', prevCopy.id, prevCopy.dgpNumber, () =>
          contractorService.upsertDgp(withBranch(prevCopy)),
          { emitPillToast: true }
        );
        if (nextSnap.status === 'Paid' && prevCopy.status !== 'Paid') {
          atriumActions.reverseRewardEventsForSource(
            'contractor_dgp',
            prevCopy.id,
            'DGP payment undone'
          );
        }
      },
      redo: () => {
        const nextCopy = cloneSnapshot(nextSnap);
        setDgps((prev) => prev.map((d) => (d.id === nextCopy.id ? nextCopy : d)));
        trackContractorWrite('btp_decomptes', nextCopy.id, nextCopy.dgpNumber, () =>
          contractorService.upsertDgp(nextCopy),
          { emitPillToast: true }
        );
      },
    });
    trackContractorWrite('btp_decomptes', updated.id, existing.dgpNumber, () =>
      contractorService.upsertDgp(updated),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const addServiceOrder = (os: ContractorServiceOrder) => {
    const scoped = withBranch(os);
    const snap = cloneSnapshot(scoped);
    setServiceOrders((prev) => [scoped, ...prev]);

    const opId = generateIdempotencyKey('btp');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.osNumber,
      summary: pickLocalizedText(language, {
        fr: `Ordre de service ${scoped.osNumber} émis`,
        en: `Service order ${scoped.osNumber} issued`,
        ar: `تم إصدار أمر الخدمة ${scoped.osNumber}`,
      }),
      undo: () => {
        setServiceOrders((prev) => prev.filter((o) => o.id !== snap.id));
        trackContractorWrite('btp_daily_logs', snap.id, snap.osNumber, () =>
          contractorService.deleteServiceOrder(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setServiceOrders((prev) => (prev.some((o) => o.id === re.id) ? prev : [re, ...prev]));
        trackContractorWrite('btp_daily_logs', re.id, re.osNumber, () =>
          syncCoordinator
            .restoreRow('btp_daily_logs', `os_${re.id}`, currentStaffId)
            .then(() => contractorService.upsertServiceOrder(re)),
          { emitPillToast: true }
        );
      },
    });
    trackContractorWrite('btp_daily_logs', scoped.id, scoped.osNumber, () =>
      contractorService.upsertServiceOrder(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const addConcretePour = (pour: ConcretePourRecord) => {
    const scoped = withBranch(pour);
    const snap = cloneSnapshot(scoped);
    setConcretePours((prev) => [scoped, ...prev]);

    const opId = generateIdempotencyKey('btp');
    const undoEntry = registerUndoEntry({
      opId,
      syncStatus: 'saving',
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.elementPoured,
      summary: pickLocalizedText(language, {
        fr: `Coulage béton ${scoped.elementPoured} enregistré`,
        en: `Concrete pour ${scoped.elementPoured} recorded`,
        ar: `تم تسجيل صب الخرسانة ${scoped.elementPoured}`,
      }),
      undo: () => {
        setConcretePours((prev) => prev.filter((c) => c.id !== snap.id));
        trackContractorWrite('btp_concrete_pours', snap.id, snap.elementPoured, () =>
          contractorService.deleteConcretePour(snap.id, currentStaffId),
          { emitPillToast: true }
        );
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setConcretePours((prev) => (prev.some((c) => c.id === re.id) ? prev : [re, ...prev]));
        trackContractorWrite('btp_concrete_pours', re.id, re.elementPoured, () =>
          syncCoordinator
            .restoreRow('btp_daily_logs', `pour_${re.id}`, currentStaffId)
            .then(() => contractorService.upsertConcretePour(re)),
          { emitPillToast: true }
        );
      },
    });
    trackContractorWrite('btp_concrete_pours', scoped.id, scoped.elementPoured, () =>
      contractorService.upsertConcretePour(scoped),
      { opId, undoEntryId: undoEntry?.id }
    );
  };

  const updateConcretePour = (pour: ConcretePourRecord) => {
    const scoped = withBranch(pour);
    setConcretePours((prev) => prev.map((c) => (c.id === scoped.id ? scoped : c)));
    trackContractorWrite('btp_concrete_pours', scoped.id, scoped.elementPoured, () =>
      contractorService.upsertConcretePour(scoped),
      { emitPillToast: true }
    );
  };

  const addAvenant = (item: ContractorAvenant) => {
    const scoped = withBranch(item);
    setAvenants((prev) => [scoped, ...prev]);
    void contractorService.upsertAvenant(scoped).catch(() => {});
    if (scoped.status === 'Approved') {
      const proj = latestRef.current.projects.find((p) => p.id === scoped.projectId);
      if (proj) {
        updateProject({
          ...proj,
          approvedAvenantsDzd: (proj.approvedAvenantsDzd || 0) + (scoped.amountDeltaDzd || 0),
        });
      }
    }
  };

  const approveAvenant = (id: string, approverName: string) => {
    const target = latestRef.current.avenants.find((a) => a.id === id);
    if (!target || target.status === 'Approved') return;
    const updated = withBranch({
      ...target,
      status: 'Approved' as const,
      approvedBy: approverName,
      approvedAt: new Date().toISOString(),
    });
    setAvenants((prev) => prev.map((a) => (a.id === id ? updated : a)));
    void contractorService.upsertAvenant(updated).catch(() => {});
    const proj = latestRef.current.projects.find((p) => p.id === target.projectId);
    if (proj) {
      updateProject({
        ...proj,
        approvedAvenantsDzd: (proj.approvedAvenantsDzd || 0) + (target.amountDeltaDzd || 0),
      });
    }
  };

  const addTender = (item: ContractorTender) => {
    const scoped = withBranch(item);
    setTenders((prev) => [scoped, ...prev]);
    void contractorService.upsertTender(scoped).catch(() => {});
  };

  const updateTenderStatus = (id: string, status: ContractorTender['status']) => {
    const target = latestRef.current.tenders.find((t) => t.id === id);
    if (!target) return;
    const updated = withBranch({ ...target, status });
    setTenders((prev) => prev.map((t) => (t.id === id ? updated : t)));
    void contractorService.upsertTender(updated).catch(() => {});
  };

  const addBankGuarantee = (item: BankGuaranteeRecord) => {
    const scoped = withBranch(item);
    setBankGuarantees((prev) => [scoped, ...prev]);
    void contractorService.upsertBankGuarantee(scoped).catch(() => {});
  };

  const releaseBankGuarantee = (id: string) => {
    const target = latestRef.current.bankGuarantees.find((g) => g.id === id);
    if (!target) return;
    const updated = withBranch({ ...target, status: 'Released' as const, releasedAt: new Date().toISOString() });
    setBankGuarantees((prev) => prev.map((g) => (g.id === id ? updated : g)));
    void contractorService.upsertBankGuarantee(updated).catch(() => {});
  };

  const addSiteMaterial = (item: SiteMaterialStockRecord) => {
    const scoped = withBranch(item);
    setSiteMaterials((prev) => [scoped, ...prev]);
    void contractorService.upsertSiteMaterial(scoped).catch(() => {});
  };

  const adjustSiteMaterialStock = (id: string, deltaQty: number) => {
    const target = latestRef.current.siteMaterials.find((m) => m.id === id);
    if (!target) return;
    const updated = withBranch({
      ...target,
      stockQuantity: Math.max(0, Number((target.stockQuantity + deltaQty).toFixed(3))),
    });
    setSiteMaterials((prev) => prev.map((m) => (m.id === id ? updated : m)));
    void contractorService.upsertSiteMaterial(updated).catch(() => {});
  };

  const addMaterialRequisition = (item: MaterialRequisitionRecord) => {
    const scoped = withBranch(item);
    setMaterialRequisitions((prev) => [scoped, ...prev]);
    void contractorService.upsertMaterialRequisition(scoped).catch(() => {});
  };

  const deliverMaterialRequisition = (id: string) => {
    const target = latestRef.current.materialRequisitions.find((r) => r.id === id);
    if (!target || target.status === 'Delivered') return;
    const updated = withBranch({ ...target, qtyDelivered: target.qtyRequested, status: 'Delivered' as const });
    setMaterialRequisitions((prev) => prev.map((r) => (r.id === id ? updated : r)));
    void contractorService.upsertMaterialRequisition(updated).catch(() => {});
    if (target.materialId) {
      adjustSiteMaterialStock(target.materialId, target.qtyRequested);
    }
  };

  const addSubcontractorStatement = (item: SubcontractorStatementRecord) => {
    const scoped = withBranch(item);
    setSubStatements((prev) => [scoped, ...prev]);
    void contractorService.upsertSubcontractorStatement(scoped).catch(() => {});
  };

  const updateSubcontractorStatementStatus = (id: string, status: SubcontractorStatementRecord['status']) => {
    const target = latestRef.current.subStatements.find((s) => s.id === id);
    if (!target) return;
    const updated = withBranch({ ...target, status });
    setSubStatements((prev) => prev.map((s) => (s.id === id ? updated : s)));
    void contractorService.upsertSubcontractorStatement(updated).catch(() => {});
  };

  const addDailyWorkerPayroll = (item: DailyWorkerPayrollRecord) => {
    const scoped = withBranch(item);
    setDailyWorkerPayrolls((prev) => [scoped, ...prev]);
    void contractorService.upsertDailyWorkerPayroll(scoped).catch(() => {});
  };

  const markDailyWorkerPayrollPaid = (id: string) => {
    const target = latestRef.current.dailyWorkerPayrolls.find((w) => w.id === id);
    if (!target) return;
    const updated = withBranch({ ...target, paidStatus: 'Paid' as const });
    setDailyWorkerPayrolls((prev) => prev.map((w) => (w.id === id ? updated : w)));
    void contractorService.upsertDailyWorkerPayroll(updated).catch(() => {});
  };

  const addPlanningTask = (item: SitePlanningTask) => {
    const scoped = withBranch(item);
    setPlanningTasks((prev) => [scoped, ...prev]);
    void contractorService.upsertPlanningTask(scoped).catch(() => {});
  };

  const updatePlanningTaskProgress = (id: string, progressPercent: number, photoPath?: string) => {
    const target = latestRef.current.planningTasks.find((t) => t.id === id);
    if (!target) return;
    const clamped = Math.max(0, Math.min(100, progressPercent));
    const updated = withBranch({
      ...target,
      progressPercent: clamped,
      photoPath: photoPath ?? target.photoPath,
      status: clamped >= 100 ? ('Completed' as const) : clamped > 0 ? ('InProgress' as const) : ('Planned' as const),
    });
    setPlanningTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
    void contractorService.upsertPlanningTask(updated).catch(() => {});
  };

  const safetyIncidentsContract = useMemo(
    () =>
      createCollectionContract<SafetyIncidentRecord>({
        table: 'btp_safety_incidents',
        vertical: 'construction_contractor',
        getItems: () => latestRef.current.safetyIncidents,
        setItems: setSafetyIncidents,
        scope: {
          getBusinessId: () => activeBusinessId,
          getBranchId: () => activeBranchId,
          getLanguage: () => language,
          getActorStaffId: () => currentStaffId,
          scopeItem: (entry) => withBranch(entry),
        },
        remote: {
          upsert: (entry) => contractorService.upsertSafetyIncident(entry),
          softDelete: (id, actorId) =>
            contractorService.deleteSafetyIncident?.(id, actorId) ??
            syncCoordinator.softDeleteRow('btp_safety_incidents', id, actorId),
        },
      }),
    [activeBusinessId, activeBranchId, currentStaffId, language]
  );

  const addSafetyIncident = (item: SafetyIncidentRecord) => {
    void safetyIncidentsContract.create(item, {
      entityLabel: item.description || item.id,
      summary: {
        fr: `Incident HSE "${item.description || item.id}" enregistré`,
        en: `HSE incident "${item.description || item.id}" recorded`,
        ar: `تم تسجيل حادث السلامة "${item.description || item.id}"`,
      },
    });
  };

  const resolveSafetyIncident = (id: string, correctiveAction?: string) => {
    const target = latestRef.current.safetyIncidents.find((i) => i.id === id);
    if (!target) return;
    void safetyIncidentsContract.update(
      id,
      {
        correctiveAction: correctiveAction || target.correctiveAction,
        status: 'Resolved' as const,
      },
      {
        entityLabel: target.description || id,
        summary: {
          fr: `Incident HSE "${target.description || id}" résolu`,
          en: `HSE incident "${target.description || id}" resolved`,
          ar: `تمت معالجة حادث السلامة "${target.description || id}"`,
        },
      }
    );
  };

  const addCacobatphDossier = (item: CacobatphDossierRecord) => {
    const scoped = withBranch(item);
    setCacobatphDossiers((prev) => [scoped, ...prev]);
    void contractorService.upsertCacobatphDossier(scoped).catch(() => {});
  };

  const updateCacobatphDossierStatus = (id: string, status: CacobatphDossierRecord['status']) => {
    const target = latestRef.current.cacobatphDossiers.find((d) => d.id === id);
    if (!target) return;
    const updated = withBranch({ ...target, status });
    setCacobatphDossiers((prev) => prev.map((d) => (d.id === id ? updated : d)));
    void contractorService.upsertCacobatphDossier(updated).catch(() => {});
  };

  const addQuickQuote = (item: ContractorQuickQuote) => {
    const scoped = withBranch(item);
    setQuickQuotes((prev) => [scoped, ...prev]);
    void contractorService.upsertQuickQuote(scoped).catch(() => {});
  };

  const updateQuickQuoteStatus = (id: string, status: ContractorQuickQuote['status']) => {
    const target = latestRef.current.quickQuotes.find((q) => q.id === id);
    if (!target) return;
    const updated = withBranch({ ...target, status });
    setQuickQuotes((prev) => prev.map((q) => (q.id === id ? updated : q)));
    void contractorService.upsertQuickQuote(updated).catch(() => {});
  };

  const addSubcontractor = (sub: SubcontractorAgreement) => {
    const scoped = withBranch(sub);
    const snap = cloneSnapshot(scoped);
    setSubcontractors((prev) => [scoped, ...prev]);
    void contractorService.upsertSubcontractor(scoped).catch(() => {});

    registerUndoEntry({
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.subcontractorName,
      summary: pickLocalizedText(language, {
        fr: `Sous-traitant ${scoped.subcontractorName} ajouté`,
        en: `Subcontractor ${scoped.subcontractorName} added`,
        ar: `تمت إضافة المقاول الفرعي ${scoped.subcontractorName}`,
      }),
      undo: () => {
        setSubcontractors((prev) => prev.filter((s) => s.id !== snap.id));
        void contractorService.deleteSubcontractor(snap.id, currentStaffId).catch(() => {});
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setSubcontractors((prev) => (prev.some((s) => s.id === re.id) ? prev : [re, ...prev]));
        void syncCoordinator
          .restoreRow('btp_subcontractors', re.id, currentStaffId)
          .then(() => contractorService.upsertSubcontractor(re))
          .catch(() => {});
      },
    });
  };

  const addEquipmentLog = (log: EquipmentLogRecord) => {
    const scoped = withBranch(log);
    const snap = cloneSnapshot(scoped);
    setEquipmentLogs((prev) => [scoped, ...prev]);
    void contractorService.upsertEquipmentLog(scoped).catch(() => {});

    registerUndoEntry({
      vertical: 'construction_contractor',
      operationType: 'create',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      entityLabel: scoped.equipmentName,
      summary: pickLocalizedText(language, {
        fr: `Pointage engin ${scoped.equipmentName} enregistré`,
        en: `Equipment log ${scoped.equipmentName} recorded`,
        ar: `تم تسجيل سجل المعدة ${scoped.equipmentName}`,
      }),
      undo: () => {
        setEquipmentLogs((prev) => prev.filter((e) => e.id !== snap.id));
        void contractorService.deleteEquipmentLog(snap.id, currentStaffId).catch(() => {});
      },
      redo: () => {
        const re = cloneSnapshot(snap);
        setEquipmentLogs((prev) => (prev.some((e) => e.id === re.id) ? prev : [re, ...prev]));
        void syncCoordinator
          .restoreRow('btp_equipment', re.id, currentStaffId)
          .then(() => contractorService.upsertEquipmentLog(re))
          .catch(() => {});
      },
    });
  };

  const resetContractorDemoData = () => {
    const snap = cloneSnapshot(latestRef.current);
    setProjects((prev) => prev.filter((p) => !belongsToActiveBranch(p)));
    setBoqItems((prev) => prev.filter((b) => !belongsToActiveBranch(b)));
    setDailyLogs((prev) => prev.filter((l) => !belongsToActiveBranch(l)));
    setDgps((prev) => prev.filter((d) => !belongsToActiveBranch(d)));
    setServiceOrders((prev) => prev.filter((s) => !belongsToActiveBranch(s)));
    setConcretePours((prev) => prev.filter((c) => !belongsToActiveBranch(c)));
    setSubcontractors((prev) => prev.filter((s) => !belongsToActiveBranch(s)));
    setEquipmentLogs((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setAvenants((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setTenders((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setBankGuarantees((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setSiteMaterials((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setMaterialRequisitions((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setSubStatements((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setDailyWorkerPayrolls((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setPlanningTasks((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setSafetyIncidents((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setCacobatphDossiers((prev) => prev.filter((e) => !belongsToActiveBranch(e)));
    setQuickQuotes((prev) => prev.filter((e) => !belongsToActiveBranch(e)));

    registerUndoEntry({
      vertical: 'construction_contractor',
      operationType: 'bulk',
      businessId: activeBusinessId,
      branchId: activeBranchId,
      summary: pickLocalizedText(language, {
        fr: 'Données chantier BTP réinitialisées',
        en: 'Contractor data reset',
        ar: 'تمت إعادة ضبط بيانات المقاولات',
      }),
      undo: () => {
        const s = cloneSnapshot(snap);
        setProjects(s.projects);
        setBoqItems(s.boqItems);
        setDailyLogs(s.dailyLogs);
        setDgps(s.dgps);
        setServiceOrders(s.serviceOrders);
        setConcretePours(s.concretePours);
        setSubcontractors(s.subcontractors);
        setEquipmentLogs(s.equipmentLogs);
        setAvenants(s.avenants);
        setTenders(s.tenders);
        setBankGuarantees(s.bankGuarantees);
        setSiteMaterials(s.siteMaterials);
        setMaterialRequisitions(s.materialRequisitions);
        setSubStatements(s.subStatements);
        setDailyWorkerPayrolls(s.dailyWorkerPayrolls);
        setPlanningTasks(s.planningTasks);
        setSafetyIncidents(s.safetyIncidents);
        setCacobatphDossiers(s.cacobatphDossiers);
        setQuickQuotes(s.quickQuotes);
      },
    });
  };

  const scopedProjects = useMemo(() => projects.filter(belongsToActiveBranch), [projects, belongsToActiveBranch]);
  const scopedBoqItems = useMemo(() => boqItems.filter(belongsToActiveBranch), [boqItems, belongsToActiveBranch]);
  const scopedDailyLogs = useMemo(() => dailyLogs.filter(belongsToActiveBranch), [dailyLogs, belongsToActiveBranch]);
  const scopedDgps = useMemo(() => dgps.filter(belongsToActiveBranch), [dgps, belongsToActiveBranch]);
  const scopedServiceOrders = useMemo(() => serviceOrders.filter(belongsToActiveBranch), [serviceOrders, belongsToActiveBranch]);
  const scopedConcretePours = useMemo(() => concretePours.filter(belongsToActiveBranch), [concretePours, belongsToActiveBranch]);
  const scopedSubcontractors = useMemo(() => subcontractors.filter(belongsToActiveBranch), [subcontractors, belongsToActiveBranch]);
  const scopedEquipmentLogs = useMemo(() => equipmentLogs.filter(belongsToActiveBranch), [equipmentLogs, belongsToActiveBranch]);
  const scopedAvenants = useMemo(() => avenants.filter(belongsToActiveBranch), [avenants, belongsToActiveBranch]);
  const scopedTenders = useMemo(() => tenders.filter(belongsToActiveBranch), [tenders, belongsToActiveBranch]);
  const scopedBankGuarantees = useMemo(() => bankGuarantees.filter(belongsToActiveBranch), [bankGuarantees, belongsToActiveBranch]);
  const scopedSiteMaterials = useMemo(() => siteMaterials.filter(belongsToActiveBranch), [siteMaterials, belongsToActiveBranch]);
  const scopedMaterialRequisitions = useMemo(() => materialRequisitions.filter(belongsToActiveBranch), [materialRequisitions, belongsToActiveBranch]);
  const scopedSubStatements = useMemo(() => subStatements.filter(belongsToActiveBranch), [subStatements, belongsToActiveBranch]);
  const scopedDailyWorkerPayrolls = useMemo(() => dailyWorkerPayrolls.filter(belongsToActiveBranch), [dailyWorkerPayrolls, belongsToActiveBranch]);
  const scopedPlanningTasks = useMemo(() => planningTasks.filter(belongsToActiveBranch), [planningTasks, belongsToActiveBranch]);
  const scopedSafetyIncidents = useMemo(() => safetyIncidents.filter(belongsToActiveBranch), [safetyIncidents, belongsToActiveBranch]);
  const scopedCacobatphDossiers = useMemo(() => cacobatphDossiers.filter(belongsToActiveBranch), [cacobatphDossiers, belongsToActiveBranch]);
  const scopedQuickQuotes = useMemo(() => quickQuotes.filter(belongsToActiveBranch), [quickQuotes, belongsToActiveBranch]);

  return guardCategoryHookApi({
    category: 'construction_contractor',
    getPermissionState: () => buildPermissionStateFromAppState(getGlobalState()),
    readOnlyKeys: new Set(['setSelectedProjectId']),
    onBlocked: () => {
      const st = getGlobalState();
      const msg = getAuditorBlockedMessage(st.language);
      atriumActions.showToast({ type: 'error', title: msg.title, message: msg.message, category: 'construction_contractor' });
    },
    api: {
      projects: scopedProjects,
      boqItems: scopedBoqItems,
      dailyLogs: scopedDailyLogs,
      dgps: scopedDgps,
      serviceOrders: scopedServiceOrders,
      concretePours: scopedConcretePours,
      subcontractors: scopedSubcontractors,
      equipmentLogs: scopedEquipmentLogs,
      avenants: scopedAvenants,
      tenders: scopedTenders,
      bankGuarantees: scopedBankGuarantees,
      siteMaterials: scopedSiteMaterials,
      materialRequisitions: scopedMaterialRequisitions,
      subStatements: scopedSubStatements,
      dailyWorkerPayrolls: scopedDailyWorkerPayrolls,
      planningTasks: scopedPlanningTasks,
      safetyIncidents: scopedSafetyIncidents,
      cacobatphDossiers: scopedCacobatphDossiers,
      quickQuotes: scopedQuickQuotes,
      selectedProjectId,
      setSelectedProjectId,
      addProject,
      updateProject,
      deleteProject,
      addBoqItem,
      updateBoqItem,
      deleteBoqItem,
      addDailyLog,
      addDgp,
      updateDgpStatus,
      addServiceOrder,
      addConcretePour,
      updateConcretePour,
      addSubcontractor,
      addEquipmentLog,
      addAvenant,
      approveAvenant,
      addTender,
      updateTenderStatus,
      addBankGuarantee,
      releaseBankGuarantee,
      addSiteMaterial,
      adjustSiteMaterialStock,
      addMaterialRequisition,
      deliverMaterialRequisition,
      addSubcontractorStatement,
      updateSubcontractorStatementStatus,
      addDailyWorkerPayroll,
      markDailyWorkerPayrollPaid,
      addPlanningTask,
      updatePlanningTaskProgress,
      addSafetyIncident,
      resolveSafetyIncident,
      addCacobatphDossier,
      updateCacobatphDossierStatus,
      addQuickQuote,
      updateQuickQuoteStatus,
      resetContractorDemoData,
    },
  });
};
