import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setPhase2_5EnabledForTests } from '../../config/featureFlags';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  selectCurrentPmAttendancesFromState,
  selectCurrentPmBatDeliverablesFromState,
  selectCurrentPmCcpSlipsFromState,
  selectCurrentPmClientPortalReviewsFromState,
  selectCurrentPmEquipmentStockFromState,
  selectCurrentPmExpensesFromState,
  selectCurrentPmMilestonesFromState,
  selectCurrentPmMissionsFromState,
  selectCurrentPmPayrollBatchesFromState,
  selectCurrentPmPrintOrdersFromState,
  selectCurrentPmProjectsFromState,
  selectCurrentPmTalentsFromState,
  selectCurrentPmTimesheetsFromState,
  selectCurrentUnifiedDocumentsFromState,
  selectCurrentUnifiedPaymentsFromState,
  setActivePmRoleAction,
  setLanguageAction,
  switchBusinessAction,
} from '../../services/store';
import { ProjectHomeView } from '../../components/screens/home/CoreBusinessHomeViews';
import { ProjectDirectionView } from '../../components/screens/project/ProjectDirectionView';
import { ProjectChefProjetView } from '../../components/screens/project/ProjectChefProjetView';
import { ProjectCreaView } from '../../components/screens/project/ProjectCreaView';
import { ProjectSuperviseurView } from '../../components/screens/project/ProjectSuperviseurView';
import { ProjectRhView } from '../../components/screens/project/ProjectRhView';
import { ProjectComptaView } from '../../components/screens/project/ProjectComptaView';
import { ProjectClientsView } from '../../components/screens/project/ProjectClientsView';
import { ProjectHistoryView } from '../../components/screens/project/ProjectHistoryView';
import { selectProjectDashboard } from '../../utils/dashboardSelectors/coreVerticals';
import { computeProjectRealProfitability } from '../../utils/projectDepth';
import type { PMRole } from '../../types/index';

const ALL_PM_ROLES: PMRole[] = [
  'direction',
  'account_director',
  'cfo_auditor',
  'chef_projet',
  'crea',
  'superviseur',
  'rh',
  'compta',
];

function switchToAgencyBusiness() {
  const biz = getGlobalState().businesses.find((b) => b.category === 'project_milestone');
  expect(biz).toBeTruthy();
  if (biz) switchBusinessAction(biz.id);
}

function assertCleanHtml(html: string, label: string) {
  expect(html.length, `${label} should render non-empty HTML`).toBeGreaterThan(200);
  expect(html, `${label} should not contain NaN`).not.toContain('NaN');
  expect(html, `${label} should not contain undefined`).not.toContain('undefined');
}

describe('project_milestone full seed audit across all roles and screens', () => {
  beforeEach(() => {
    setPhase2_5EnabledForTests(true);
    if (typeof localStorage !== 'undefined') localStorage.clear();
    atriumActions.resetAllData();
    loginWithPinAction('1234');
    setLanguageAction('fr');
    switchToAgencyBusiness();
  });

  afterEach(() => {
    setPhase2_5EnabledForTests(null);
  });

  it('populates all project_milestone collections, staff, clients, unified docs & payments', () => {
    const state = getGlobalState();
    expect(selectCurrentPmProjectsFromState(state).length).toBeGreaterThanOrEqual(4);
    expect(selectCurrentPmMilestonesFromState(state).length).toBeGreaterThanOrEqual(9);
    expect((state.pmCollateralCatalog || []).length).toBeGreaterThanOrEqual(6);
    expect(selectCurrentPmPrintOrdersFromState(state).length).toBeGreaterThanOrEqual(5);
    expect(selectCurrentPmBatDeliverablesFromState(state).length).toBeGreaterThanOrEqual(5);
    expect(selectCurrentPmClientPortalReviewsFromState(state).length).toBeGreaterThanOrEqual(4);
    expect(selectCurrentPmTalentsFromState(state).length).toBeGreaterThanOrEqual(7);
    expect(selectCurrentPmMissionsFromState(state).length).toBeGreaterThanOrEqual(4);
    expect(selectCurrentPmAttendancesFromState(state).length).toBeGreaterThanOrEqual(8);
    expect(selectCurrentPmExpensesFromState(state).length).toBeGreaterThanOrEqual(6);
    expect(selectCurrentPmTimesheetsFromState(state).length).toBeGreaterThanOrEqual(5);
    expect(selectCurrentPmPayrollBatchesFromState(state).length).toBeGreaterThanOrEqual(3);
    expect(selectCurrentPmCcpSlipsFromState(state).length).toBeGreaterThanOrEqual(3);
    expect(selectCurrentPmEquipmentStockFromState(state).length).toBeGreaterThanOrEqual(6);
    expect(selectCurrentUnifiedDocumentsFromState(state).length).toBeGreaterThanOrEqual(4);
    expect(selectCurrentUnifiedPaymentsFromState(state).length).toBeGreaterThanOrEqual(2);

    const pmStaff = state.staff.filter((s) => s.businessId === 'biz_agency');
    expect(pmStaff.length).toBeGreaterThanOrEqual(8);

    const pmClients = (state.pmClients || []).filter((c) => c.facilityId === 'branch_agency_main');
    expect(pmClients.length).toBeGreaterThanOrEqual(4);
  });

  it('computes finite dashboard and real profitability metrics on seeded projects', () => {
    const state = getGlobalState();
    const projects = selectCurrentPmProjectsFromState(state);
    const milestones = selectCurrentPmMilestonesFromState(state);
    const expenses = selectCurrentPmExpensesFromState(state);
    const payrollBatches = selectCurrentPmPayrollBatchesFromState(state);
    const timesheets = selectCurrentPmTimesheetsFromState(state);
    const printOrders = selectCurrentPmPrintOrdersFromState(state);
    const unifiedDocuments = selectCurrentUnifiedDocumentsFromState(state);
    const unifiedPayments = selectCurrentUnifiedPaymentsFromState(state);

    const dash = selectProjectDashboard({
      projects,
      milestones,
      payrollBatches,
      expenses,
      period: '30d',
      language: 'fr',
    });
    expect(Number.isFinite(dash.totalBudget)).toBe(true);
    expect(dash.totalBudget).toBeGreaterThan(0);
    expect(dash.pendingApprovals).toBeGreaterThan(0);
    expect(dash.waterfallSteps.length).toBe(4);
    expect(dash.pipelineStages.length).toBe(4);

    for (const project of projects) {
      const summary = computeProjectRealProfitability({
        project,
        milestones,
        expenses,
        payrollBatches,
        timesheets,
        printOrders,
        unifiedDocuments,
        unifiedPayments,
      });
      expect(Number.isFinite(summary.realMarginPct)).toBe(true);
      expect(Number.isFinite(summary.realProfitDzd)).toBe(true);
      expect(Number.isFinite(summary.budgetUtilizationPct)).toBe(true);
    }
  });

  it('renders ProjectHomeView cleanly across all 8 project_milestone roles', () => {
    for (const role of ALL_PM_ROLES) {
      setActivePmRoleAction(role);
      const html = renderToStaticMarkup(<ProjectHomeView />);
      assertCleanHtml(html, `ProjectHomeView (${role})`);
    }
  });

  it('renders all Direction, Account Director & CFO Auditor tabs cleanly', () => {
    for (const role of ['direction', 'account_director', 'cfo_auditor'] as const) {
      setActivePmRoleAction(role);
      for (const tab of ['dashboard', 'projects', 'approvals', 'reports'] as const) {
        const html = renderToStaticMarkup(<ProjectDirectionView initialTab={tab} />);
        assertCleanHtml(html, `ProjectDirectionView (${role}/${tab})`);
      }
    }
    setActivePmRoleAction('direction');
    const newProjHtml = renderToStaticMarkup(<ProjectDirectionView initialTab="new_project" />);
    assertCleanHtml(newProjHtml, 'ProjectDirectionView (direction/new_project)');
  });

  it('renders all Chef de Projet, Crea, Superviseur, RH, Compta, Clients & History screens cleanly', () => {
    setActivePmRoleAction('chef_projet');
    for (const tab of [
      'portfolio',
      'gantt',
      'billing',
      'timesheets',
      'catalog',
      'orders',
      'bat',
      'expenses',
    ] as const) {
      const html = renderToStaticMarkup(<ProjectChefProjetView initialTab={tab} />);
      assertCleanHtml(html, `ProjectChefProjetView (${tab})`);
    }

    setActivePmRoleAction('crea');
    for (const tab of ['demandes', 'kanban', 'production', 'upload', 'briefs'] as const) {
      const html = renderToStaticMarkup(<ProjectCreaView initialTab={tab} />);
      assertCleanHtml(html, `ProjectCreaView (${tab})`);
    }

    setActivePmRoleAction('superviseur');
    for (const tab of ['missions', 'attendance', 'staffing', 'expense'] as const) {
      const html = renderToStaticMarkup(<ProjectSuperviseurView initialTab={tab} />);
      assertCleanHtml(html, `ProjectSuperviseurView (${tab})`);
    }

    setActivePmRoleAction('rh');
    for (const tab of ['talents', 'dossier', 'walkin'] as const) {
      const html = renderToStaticMarkup(<ProjectRhView initialTab={tab} />);
      assertCleanHtml(html, `ProjectRhView (${tab})`);
    }

    setActivePmRoleAction('compta');
    for (const tab of ['payroll', 'ccp', 'expenses', 'stock', 'receivables'] as const) {
      const html = renderToStaticMarkup(<ProjectComptaView initialTab={tab} />);
      assertCleanHtml(html, `ProjectComptaView (${tab})`);
    }

    setActivePmRoleAction('direction');
    assertCleanHtml(renderToStaticMarkup(<ProjectClientsView />), 'ProjectClientsView');
    assertCleanHtml(renderToStaticMarkup(<ProjectHistoryView />), 'ProjectHistoryView');
  });
});
