import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  return {
    ...actual,
    createPortal: (node: React.ReactNode) => node,
  };
});

import { MandateModal } from '../../components/screens/realestate/MandateModal';
import { CacobatphDossierModal } from '../../components/screens/contractor/CacobatphDossierModal';
import { PosFinanceView } from '../../components/screens/pos/PosFinanceView';
import { PosRegisterView } from '../../components/screens/pos/PosRegisterView';
import { MembershipFinanceView } from '../../components/screens/membership/MembershipFinanceView';
import { TradingRepCommissionsPanel } from '../../components/screens/trading/TradingRepCommissionsPanel';
import { EducationTimetableView } from '../../components/screens/education/EducationTimetableView';
import { computeOrderActualVsStandardCosting } from '../manufacturingDepth';
import { atriumActions, setLanguageAction } from '../../services/store';
import type { ManufacturingOrder, WorkstationSessionLog } from '../../types';

describe('Stage 1 Item 4 — Hardcoded Financial & Form Defaults Removal (4.11)', () => {
  beforeEach(() => {
    atriumActions.resetAllData();
    setLanguageAction('fr');
  });

  it('MandateModal opens with empty asking price, Daira, and CNI issue date when no property is selected', () => {
    const html = renderToStaticMarkup(
      <MandateModal
        isOpen={true}
        onClose={() => {}}
        properties={[]}
        existingMandates={[]}
        onSave={() => {}}
      />
    );
    expect(html).not.toContain('15000000');
    expect(html).not.toContain('14250000');
    expect(html).not.toContain('2021-05-10');
    expect(html).not.toContain('value="Alger"');
  });

  it('CacobatphDossierModal opens with empty ONM bulletin, weather condition, and CACOBATPH center', () => {
    const html = renderToStaticMarkup(<CacobatphDossierModal isOpen={true} onClose={() => {}} />);
    expect(html).not.toContain('ONM-METEO-DZ-2026-8841');
    expect(html).not.toContain('Pluvieux');
    expect(html).not.toContain('Agence Régionale Alger Centre');
  });

  it('PosRegisterView and PosFinanceView contain no hardcoded 15000 cash float or 1500 expense/placeholder defaults', () => {
    const regHtml = renderToStaticMarkup(<PosRegisterView />);
    const finHtml = renderToStaticMarkup(<PosFinanceView />);
    expect(regHtml).not.toContain('15 000 DA');
    expect(regHtml).not.toContain('15000');
    expect(regHtml).not.toContain('placeholder="1500"');
    expect(finHtml).not.toContain('value="15000"');
    expect(finHtml).not.toContain('value="1500"');
  });

  it('TradingRepCommissionsPanel and EducationTimetableView omit prefilled financial/route/vehicle defaults', () => {
    const repHtml = renderToStaticMarkup(
      <TradingRepCommissionsPanel staffList={[]} payrollRuns={[]} language="fr" />
    );
    const eduHtml = renderToStaticMarkup(<EducationTimetableView />);
    expect(repHtml).not.toContain('value="150000"');
    expect(repHtml).not.toContain('value="2.5"');
    expect(eduHtml).not.toContain('Clio 5 Auto-École #01');
    expect(eduHtml).not.toContain('00421-125-16');
    expect(eduHtml).not.toContain('Bus Scolaire Matin & Soir');
    expect(eduHtml).not.toContain('Circuit Hydra — Ben Aknoun');
    expect(eduHtml).not.toContain('value="6500"');
  });

  it('MembershipFinanceView does not fabricate 4500 DZD when member membershipFee is unset', () => {
    const finHtml = renderToStaticMarkup(<MembershipFinanceView />);
    expect(finHtml).not.toContain('4 500');
  });

  it('computeOrderActualVsStandardCosting does not invent 2800 DZD/h when routingSteps are absent', () => {
    const order: ManufacturingOrder = {
      id: 'of_test_1',
      accountId: 'acc_test',
      businessId: 'biz_mfg',
      branchId: 'br_mfg',
      staffId: 'st_test',
      orderNumber: 'OF-2026-9999',
      bomId: 'bom_none',
      productName: 'Pièce Test',
      targetQuantity: 10,
      quantityOrdered: 10,
      quantityProduced: 0,
      quantityScrapped: 0,
      batchLotNumber: 'LOT-TEST-01',
      status: 'InProduction',
      startDate: '2026-05-01',
      dueDate: '2026-05-02',
      totalMaterialCostDzd: 0,
      totalLaborCostDzd: 0,
      totalCostDzd: 0,
      createdAt: '2026-05-01T00:00:00Z',
    };
    const logs: WorkstationSessionLog[] = [
      {
        id: 'wsl_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_test',
        operatorName: 'Operateur Test',
        orderId: 'of_test_1',
        orderNumber: 'OF-2026-9999',
        workCenterId: 'wc_1',
        workCenterName: 'Poste 1',
        stepNumber: 1,
        operationName: 'Cutting',
        startTime: '2026-05-01T08:00:00Z',
        endTime: '2026-05-01T09:00:00Z',
        durationSeconds: 3600,
        pauseDurationSeconds: 0,
        goodQuantity: 5,
        scrapQuantity: 0,
        status: 'Submitted',
        createdAt: '2026-05-01T09:00:00Z',
      },
    ];
    const cost = computeOrderActualVsStandardCosting({
      order,
      vouchers: [],
      sessionLogs: logs,
    });
    expect(cost.actualHoursLogged).toBe(1);
    expect(cost.actualLaborMachineCentimes).toBe(0);
  });
});
