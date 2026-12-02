import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Users } from 'lucide-react';

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  return {
    ...actual,
    createPortal: (node: React.ReactNode) => node,
  };
});

import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../lib/supabase/offlineQueue';
import {
  atriumActions,
  loginWithPinAction,
  setLanguageAction,
} from '../../services/store';
import {
  buildLegacyClientBackfillRecords,
  buildParty360Summary,
  computePartyRfmScore,
} from '../../utils/crmPartyEngine';
import {
  buildClientQrPassPayload,
  computeEan13CheckDigit,
  encodeAutoBarcode,
  generateAlgerianEan13,
  isValidEan13,
  parseAtriumToken,
  parseScaleBarcode,
} from '../../utils/autoIdEngine';
import {
  emitScanEvent,
  lookupScanCode,
  registerScanLookupEntries,
  subscribeScanBus,
} from '../../services/scanBus';
import { VerticalClientsWorkspace } from '../../components/common/clients/VerticalClientsWorkspace';
import { VenueRentersView } from '../../components/screens/venue/VenueRentersView';
import { BonDeVisiteModal } from '../../components/screens/realestate/BonDeVisiteModal';
import { ContractorDecomptePrintModal } from '../../components/screens/contractor/ContractorDecomptePrintModal';
import { AgriWeighbridgePrintModal } from '../../components/screens/agriculture/AgriWeighbridgePrintModal';
import type {
  AgriWeighbridgeTicket,
  ContractorDgp,
  ContractorProject,
  CrmParty,
  RealEstateProperty,
  VerticalClientRecord,
} from '../../types/index';

describe('Phase 6 — Enterprise 16-Category CRM & End-to-End Auto-ID', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
  });

  it('aggregates Customer 360 timeline across Group A and Group B verticals cleanly', () => {
    const party: CrmParty = {
      id: 'pty_p6_01',
      accountId: 'acc_1',
      businessId: 'biz_1',
      displayName: 'SARL El Djazair Multi',
      partyKind: 'company',
      phoneRaw: '0550123456',
      phoneE164: '+213550123456',
      phoneValid: true,
      consentSms: true,
      consentWhatsapp: true,
      consentEmail: true,
      optOutAll: false,
      preferredLanguage: 'fr',
      lifecycleStage: 'customer',
      tags: [],
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const summary = buildParty360Summary({
      party,
      links: [
        {
          id: 'lnk_1',
          accountId: 'acc_1',
          businessId: 'biz_1',
          partyId: party.id,
          sourceVertical: 'pos_inventory',
          entityType: 'pos_customer',
          entityId: 'pos_c_1',
          createdAt: '2026-02-01T00:00:00.000Z',
          updatedAt: '2026-02-01T00:00:00.000Z',
        },
      ],
      unifiedDocuments: [],
      unifiedPayments: [],
      notes: [],
      tasks: [],
      communications: [],
      garageOrders: [
        {
          id: 'ro_p6',
          orderNumber: 'OR-2026-101',
          clientName: 'SARL El Djazair Multi',
          vehicleModel: 'Toyota Hilux',
          vehiclePlate: '01234-116-16',
          estimatedCostDzd: 45000,
          finalCostDzd: 48000,
          status: 'InRepair',
          intakeDate: '2026-10-12',
        },
      ],
      mfgOrders: [
        {
          id: 'of_p6',
          accountId: 'acc_1',
          businessId: 'biz_1',
          branchId: 'br_1',
          staffId: 'st_1',
          orderNumber: 'OF-2026-88',
          bomId: 'bom_1',
          batchLotNumber: 'LOT-88',
          productName: 'Cuve Inox 2000L',
          clientName: 'SARL El Djazair Multi',
          targetQuantity: 2,
          actualQuantityProduced: 1,
          status: 'InProduction',
          totalMaterialCostDzd: 140000,
          totalLaborCostDzd: 70000,
          totalCostDzd: 210000,
          startDate: '2026-10-15',
          dueDate: '2026-11-20',
          createdAt: '2026-10-15T00:00:00.000Z',
        },
      ],
      reLeases: [
        {
          id: 'lease_p6',
          accountId: 'acc_1',
          businessId: 'biz_1',
          branchId: 'br_1',
          staffId: 'st_1',
          propertyId: 'prop_1',
          propertyTitle: 'Dépôt Hydra',
          tenantName: 'SARL El Djazair Multi',
          tenantPhone: '0550123456',
          monthlyRentDzd: 95000,
          securityDepositDzd: 190000,
          startDate: '2026-01-01',
          endDate: '2027-01-01',
          status: 'Active',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      agriTickets: [
        {
          id: 'tk_p6',
          accountId: 'acc_1',
          businessId: 'biz_1',
          branchId: 'br_1',
          staffId: 'st_1',
          ticketNumber: 'PES-2026-09',
          buyerName: 'SARL El Djazair Multi',
          destinationWholesaleMarket: 'Boufarik',
          truckPlate: '00441-320-09',
          cropDesignation: 'Oranges Thomson',
          grossWeightKg: 6200,
          truckTareKg: 3000,
          crateCount: 40,
          crateUnitTareKg: 2,
          totalCrateTareKg: 80,
          netWeightKg: 3120,
          netWeightQuintaux: 31.2,
          unitPriceDzdPerKg: 140,
          subtotalProduceDzd: 436800,
          timbreFiscalDzd: 0,
          totalAmountDzd: 436800,
          paidAmountDzd: 400000,
          remainingDueDzd: 36800,
          paymentMethod: 'bank_transfer',
          date: '2026-11-05',
          createdAt: '2026-11-05T00:00:00.000Z',
        },
      ],
    });

    expect(summary.timeline.some((i) => i.kind === 'garage_order')).toBe(true);
    expect(summary.timeline.some((i) => i.kind === 'mfg_order')).toBe(true);
    expect(summary.timeline.some((i) => i.kind === 're_lease')).toBe(true);
    expect(summary.timeline.some((i) => i.kind === 'agri_weighbridge')).toBe(true);
    expect(summary.linkedVerticals.length).toBeGreaterThanOrEqual(4);

    const rfm = computePartyRfmScore({
      timeline: summary.timeline,
      totalBilledDzd: 694800,
      refDateIso: '2026-11-10T00:00:00.000Z',
    });
    expect(rfm.frequencyCount).toBe(4);
    expect(['champion', 'loyal']).toContain(rfm.tier);
  });

  it('idempotently backfills legacy plain-text clients without duplicating existing phone/name rows', () => {
    const existing: VerticalClientRecord[] = [
      {
        id: 'existing_1',
        accountId: 'acc_1',
        businessId: 'biz_1',
        branchId: 'br_1',
        fullName: 'Karim Benali',
        clientRole: 'Individual',
        phone: '0550998877',
        balanceCentimes: 0,
        loyaltyPoints: 0,
        lifecycleStage: 'customer',
        rfmTier: 'loyal',
        tags: [],
        meta: {},
        version: 1,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    ];

    const backfilled = buildLegacyClientBackfillRecords({
      sourceVertical: 'auto_garage',
      accountId: 'acc_1',
      businessId: 'biz_1',
      branchId: 'br_1',
      existingClients: existing,
      garageOrders: [
        {
          id: 'ro_1',
          orderNumber: 'OR-1',
          clientName: 'Karim Benali',
          clientPhone: '+213550998877',
          vehicleModel: 'Clio',
          vehiclePlate: '111-116-16',
          estimatedCostDzd: 12000,
          status: 'Intake',
          intakeDate: '2026-11-01',
        },
        {
          id: 'ro_2',
          orderNumber: 'OR-2',
          clientName: 'Nadia Toumi',
          clientPhone: '0661334455',
          vehicleModel: '208',
          vehiclePlate: '222-116-16',
          estimatedCostDzd: 25000,
          status: 'Diagnostic',
          intakeDate: '2026-11-02',
        },
        {
          id: 'ro_3',
          orderNumber: 'OR-3',
          clientName: 'Nadia Toumi',
          clientPhone: '0661334455',
          vehicleModel: '208',
          vehiclePlate: '222-116-16',
          estimatedCostDzd: 15000,
          status: 'InRepair',
          intakeDate: '2026-11-03',
        },
      ],
    });

    expect(backfilled).toHaveLength(1);
    expect(backfilled[0].fullName).toBe('Nadia Toumi');
    expect(backfilled[0].balanceCentimes).toBe(2500000);
  });

  it('encodes GS1 Algeria 613 EAN-13, parses weighted scale barcodes, and resolves ScanBus tokens', () => {
    const ean = generateAlgerianEan13('456789123');
    expect(ean.startsWith('613')).toBe(true);
    expect(isValidEan13(ean)).toBe(true);

    const encoded128 = encodeAutoBarcode('OR-2026-101', 'code128');
    expect(encoded128.format).toBe('code128');
    expect(encoded128.bars.length).toBeGreaterThan(10);

    const scaleBase12 = '211234501750';
    const scale13 = `${scaleBase12}${computeEan13CheckDigit(scaleBase12)}`;
    const parsedScale = parseScaleBarcode(scale13);
    expect(parsedScale?.pluCode).toBe('12345');
    expect(parsedScale?.weightKg).toBeCloseTo(1.75, 3);

    const cliToken = buildClientQrPassPayload({
      vertical: 'pos_inventory',
      clientId: 'cli_999',
      businessId: 'biz_atrium_01',
    });
    const parsedCli = parseAtriumToken(cliToken);
    expect(parsedCli.format).toBe('atrium_client');
    expect(parsedCli.entityId).toBe('cli_999');

    registerScanLookupEntries([
      {
        keys: ['OF-2026-77', 'LOT-77'],
        hit: {
          kind: 'lot',
          entityType: 'work_order',
          id: 'of_77',
          vertical: 'manufacturing_industry',
          label: 'OF-2026-77',
          tokenValue: 'ATRIUM:OF:OF-2026-77:LOT-77',
        },
      },
    ]);
    expect(lookupScanCode('LOT-77')?.id).toBe('of_77');

    let capturedRaw = '';
    const unsub = subscribeScanBus((ev) => {
      capturedRaw = ev.raw;
      return true;
    });
    const scanEv = emitScanEvent('LOT-77', 'hid_wedge');
    unsub();
    expect(capturedRaw).toBe('LOT-77');
    expect(scanEv?.lookupHit?.id).toBe('of_77');
  });

  it('renders VerticalClientsWorkspace smart view presets, CR80 print action, and Arabic RTL cleanly', () => {
    setLanguageAction('ar');
    const html = renderToStaticMarkup(
      <VerticalClientsWorkspace
        tableName="pos_customers"
        sourceVertical="pos_inventory"
        entityType="pos_customer"
        headerIcon={<Users size={20} />}
        title="عملاء نقاط البيع"
        singularLabel="عميل نقاط البيع"
        pluralLabel="عملاء نقاط البيع"
        roleTabs={[
          { value: 'Retail', label: 'تجزئة' },
          { value: 'Wholesale', label: 'جملة' },
        ]}
        domainTabLabel="نقاط البيع"
        columns={['العميل', 'النوع', 'الهاتف', 'المشتريات', 'الحالة']}
        primaryKpiLabel="إجمالي العملاء"
        secondaryKpiLabel="نشطون"
        darkKpiLabel="الذمم المالية"
        renderDomainTab={() => null}
      />
    );

    expect(html).toContain('خامل +45 يوم');
    expect(html).toContain('تجاوز سقف الائتمان');
    expect(html).toContain('NIF / RC ناقص');
    expect(html).toContain('بطاقات CR80');
    expect(html).toContain('حملة تواصل');
  });

  it('renders VenueRentersView and Auto-ID verified print modals with real QR & Code-128 SVG graphics', () => {
    setLanguageAction('fr');
    const venueHtml = renderToStaticMarkup(<VenueRentersView />);
    expect(venueHtml).toContain('Locataires');

    const prop: RealEstateProperty = {
      id: 'prop_test_1',
      accountId: 'acc_1',
      businessId: 'biz_1',
      branchId: 'br_1',
      staffId: 'st_1',
      title: 'Villa Hydra R+2',
      propertyType: 'Villa',
      listingType: 'Sale',
      address: 'Rue Didouche',
      cityWilaya: 'Alger (16)',
      surfaceM2: 320,
      roomsCount: 7,
      priceDzd: 85000000,
      status: 'Available',
      ownerName: 'Mme Kaci',
      ownerPhone: '0550112233',
      createdAt: '2026-10-01T00:00:00.000Z',
    };
    const visitHtml = renderToStaticMarkup(
      <BonDeVisiteModal
        isOpen={true}
        onClose={() => {}}
        onSave={() => {}}
        properties={[prop]}
        selectedProperty={prop}
      />
    );
    expect(visitHtml).toContain('verify=ATRIUM%3ACERT%3AVISITE%3Aprop_test_1%3Aguest');
    expect(visitHtml).toContain('PNG');
    expect(visitHtml).toContain('SVG');
    expect(visitHtml).toContain('Partager');

    const dgp: ContractorDgp = {
      id: 'dgp_p6',
      accountId: 'acc_1',
      businessId: 'biz_1',
      branchId: 'br_1',
      staffId: 'st_1',
      projectId: 'proj_p6',
      dgpNumber: 'DGP-2026-04',
      periodLabel: 'Novembre 2026',
      grossCompletedDzd: 3500000,
      previousCumulDzd: 1000000,
      periodGrossDzd: 2500000,
      retentionGuaranteePercent: 5,
      retentionGuaranteeDzd: 125000,
      advanceAmortizationDzd: 0,
      tvaPercent: 19,
      tvaAmountDzd: 451250,
      netPayableDzd: 2826250,
      status: 'ApprovedBE',
      issuedDate: '2026-11-15',
      createdAt: '2026-11-15T00:00:00.000Z',
    };
    const proj: ContractorProject = {
      id: 'proj_p6',
      accountId: 'acc_1',
      businessId: 'biz_1',
      branchId: 'br_1',
      staffId: 'st_1',
      projectCode: 'CHANT-ALG-2026',
      projectName: 'Lycée Cheraga',
      clientName: 'DLEP Alger',
      wilayaNumber: 16,
      siteLocation: 'Cheraga',
      contractAmountDzd: 120000000,
      retentionGuaranteePercent: 5,
      retentionAmountDzd: 6000000,
      status: 'InProgress',
      startDate: '2026-03-01',
      targetEndDate: '2027-06-01',
      supervisorName: 'Ing. Mansouri',
      progressPercent: 45,
      createdAt: '2026-03-01T00:00:00.000Z',
    };
    const dgpHtml = renderToStaticMarkup(
      <ContractorDecomptePrintModal isOpen={true} onClose={() => {}} dgp={dgp} project={proj} />
    );
    expect(dgpHtml).toContain('verify=ATRIUM%3AINV%3ADGP%3ADGP-2026-04%3ACHANT-ALG-2026');
    expect(dgpHtml).toContain('[CODE128]');

    const ticket: AgriWeighbridgeTicket = {
      id: 'tk_print_p6',
      accountId: 'acc_1',
      businessId: 'biz_1',
      branchId: 'br_1',
      staffId: 'st_1',
      ticketNumber: 'PES-2026-077',
      buyerName: 'Grossiste Mitidja',
      destinationWholesaleMarket: 'Eucalyptus',
      truckPlate: '04521-120-09',
      cropDesignation: 'Pommes Golden',
      grossWeightKg: 8000,
      truckTareKg: 3200,
      crateCount: 50,
      crateUnitTareKg: 2,
      totalCrateTareKg: 100,
      netWeightKg: 4700,
      netWeightQuintaux: 47,
      unitPriceDzdPerKg: 180,
      subtotalProduceDzd: 846000,
      timbreFiscalDzd: 0,
      totalAmountDzd: 846000,
      paidAmountDzd: 846000,
      remainingDueDzd: 0,
      paymentMethod: 'bank_transfer',
      date: '2026-11-18',
      createdAt: '2026-11-18T00:00:00.000Z',
    };
    const weighHtml = renderToStaticMarkup(
      <AgriWeighbridgePrintModal isOpen={true} onClose={() => {}} ticket={ticket} />
    );
    expect(weighHtml).toContain('verify=ATRIUM%3ACERT%3APES%3APES-2026-077%3A04521-120-09');
    expect(weighHtml).toContain('[CODE128]');
  });

  it('renders PublicVerifyScreen with privacy-safe reference masking, export actions, and zero PHI/PII leakage', async () => {
    const { PublicVerifyScreen } = await import('../../components/common/autoid/PublicVerifyScreen');
    const html = renderToStaticMarkup(
      <PublicVerifyScreen
        rawToken="ATRIUM:RX:ord_8812345:pat_99"
        language="en"
        isAuthenticated={true}
        onContinueToApp={() => {}}
        onOpenInWorkspace={() => {}}
      />
    );
    expect(html).toContain('ATRIUM AUTO-ID VERIFICATION');
    expect(html).toContain('Medical Prescription');
    expect(html).toContain('PNG');
    expect(html).toContain('SVG');
    expect(html).toContain('Copy link');
    expect(html).toContain('Open in workspace');
    expect(html).not.toContain('ord_8812345');
  });

  it('renders QuittanceModal, MedicalOrdonnancePersonalizerModal, ContractorSitesView, AgricultureHarvestView, and ProjectComptaView with Auto-ID & print isolation', async () => {
    setLanguageAction('fr');
    const [
      { QuittanceModal },
      { MedicalOrdonnancePersonalizerModal },
      { ContractorSitesView },
      { AgricultureHarvestView },
      { ProjectComptaView },
    ] = await Promise.all([
      import('../../components/screens/realestate/QuittanceModal'),
      import('../../components/screens/medical/MedicalOrdonnancePersonalizerModal'),
      import('../../components/screens/contractor/ContractorSitesView'),
      import('../../components/screens/agriculture/AgricultureHarvestView'),
      import('../../components/screens/project/ProjectComptaView'),
    ]);

    const lease = {
      id: 'lease_auto_1',
      accountId: 'acc_1',
      businessId: 'biz_1',
      branchId: 'br_1',
      staffId: 'st_1',
      propertyId: 'prop_1',
      propertyTitle: 'Appartement F4 Hydra',
      tenantName: 'SARL Atlas Conseil',
      tenantPhone: '0550778899',
      monthlyRentDzd: 120000,
      securityDepositDzd: 240000,
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      status: 'Active' as const,
      createdAt: '2026-01-01T00:00:00.000Z',
    };

    const quittanceHtml = renderToStaticMarkup(
      <QuittanceModal
        isOpen={true}
        onClose={() => {}}
        onSave={() => {}}
        leases={[lease]}
        selectedLease={lease}
      />
    );
    expect(quittanceHtml).toContain('data-print-modal="true"');
    expect(quittanceHtml).toContain('printable-document');
    expect(quittanceHtml).toContain('verify=ATRIUM%3AINV%3AQTC%3Alease_auto_1');
    expect(quittanceHtml).toContain('[CODE128]');
    expect(quittanceHtml).toContain('PNG');
    expect(quittanceHtml).toContain('SVG');
    expect(quittanceHtml).toContain('Partager');

    const ordonnanceHtml = renderToStaticMarkup(
      <MedicalOrdonnancePersonalizerModal
        isOpen={true}
        onClose={() => {}}
        practitioners={[
          {
            id: 'doc_1',
            fullName: 'Dr. Amel Bensaid',
            specialty: 'Cardiologie',
            department: 'Cardiologie',
            licenseNumber: '16/1234',
            phone: '0550112233',
            commissionRatePercent: 0,
            isAvailable: true,
            roomNumber: 'Cab 2',
            color: '#0D9488',
          },
        ]}
        doctorConfigs={{}}
        onSaveConfig={() => {}}
      />
    );
    expect(ordonnanceHtml).toContain('data-print-modal="true"');
    expect(ordonnanceHtml).toContain('printable-document');
    expect(ordonnanceHtml).toContain('Imprimer');

    const sitesHtml = renderToStaticMarkup(<ContractorSitesView />);
    expect(sitesHtml).toContain('Chantiers');

    const harvestHtml = renderToStaticMarkup(<AgricultureHarvestView />);
    expect(harvestHtml).toContain('Récoltes');

    const comptaHtml = renderToStaticMarkup(<ProjectComptaView />);
    expect(comptaHtml.length).toBeGreaterThan(200);
  });
});


