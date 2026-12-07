# Screen Sheet — `project_milestone`: Agency Direction & Executive Governance (`ProjectDirectionView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1355-1447`).
- **Roles:**
  - `direction` (solo/executive, rank 8): permitted on `dashboard`, `pm_dir_dashboard`, `pm_dir_new_project`, `pm_dir_projects` (shadowed -> `pm_dir_dashboard`), `pm_dir_approvals`, `pm_dir_reports` (`CONFIRMED`: `src/utils/routePermissions.ts:144-187`).
  - `account_director` (large, rank 6): permitted on `pm_dir_dashboard`, `pm_dir_new_project`, `pm_dir_projects` (shadowed), `pm_dir_reports` (`CONFIRMED`: `src/utils/roleCatalog.ts:643-654`).
  - `cfo_auditor` (large, rank 5, `isReadOnlyAuditor: true`): permitted on `pm_dir_approvals`, `pm_dir_reports` (`CONFIRMED`: `src/utils/roleCatalog.ts:655-667`).
  - *(Note: Once inside `ProjectDirectionView`, the 8-tab `BeadTabs` bar (`L1304-1356`) does not enforce role restrictions on switching tabs.)*
- **Route / Screen Keys (`src/App.tsx:1358-1367,1421-1422`):**
  - `dashboard` / `pm_dir_dashboard` (`initialTab="dashboard"`)
  - `pm_dir_new_project` (`initialTab="new_project"`)
  - `pm_dir_projects` (`initialTab="projects"` — unreachable directly because `resolveSemanticRoute` (`src/utils/routePermissions.ts:104-105`) rewrites `pm_dir_projects` -> `'pm_dir_dashboard'` before `App.tsx` switch!)
  - `pm_dir_approvals` (`initialTab="approvals"`)
  - `pm_dir_reports` (`initialTab="reports"`)
  - Internal `BeadTabs` also expose `'gantt'`, `'billing'`, `'timesheets'` sub-tabs (no top-level `pm_dir_*` route key).
- **Files:**
  - `src/components/screens/project/ProjectDirectionView.tsx` (`3,260L`; `43` AST interactive nodes)
  - Embedded depth panels (`gantt`, `billing`, `timesheets`): `ProjectGanttPanel.tsx`, `ProjectBillingPortalPanel.tsx`, `ProjectTimesheetsPanel.tsx` (detailed in `inventory/project_milestone/modals.md`).
- **How Reached:** Sidebar (`nav_pm_dir_dashboard`, `nav_pm_dir_specs`, `nav_pm_dir_projects`, `nav_pm_dir_approvals`, `nav_pm_dir_reports`), Home `'Dashboard'` CTA or role cards (`CoreBusinessHomeViews.tsx:839-917`), or Command Palette.
- **What It Is For (1 line):** Executive agency cockpit for financial portfolio BI, project portfolio CRUD & margin burn inspection, multi-currency project brief creation, DG payout/expense approvals, P&L audit reporting, Gantt milestones, client billing/portal tracking, and timesheets.

---

## 2. Layout
1. **`OfflineRetryBanner`** (`L1237-1242`, shown across all tabs when offline/timed out).
2. **`ScreenHeaderBar`** (`L1244-1302`, hidden on `'dashboard'` tab): Title (`Projects` / `New Brief` / `Approvals` / `Reports`), `Export CSV` secondary button, and `'New Project'` primary CTA (`hidden` on `'new_project'`).
3. **`BeadTabs`** (`L1304-1356`, `8` tabs across top): `dashboard`, `projects` (badge count), `gantt` (badge count), `billing` (badge count), `timesheets` (badge count), `approvals` (badge count), `reports`, `new_project`.
4. **`TabTransitionPanel`** (`L1358-3076`, swaps `VerticalTabSkeleton` preset per active tab):
   - **`dashboard` (`L1383-1629`):** `DashboardBentoFrame` -> `DashboardHeader` (export + `Valider (N)` + `Nouveau Projet`) -> 3 `DashboardPod` sections (`2` KPI cards, `WaterfallChart` + `RadialGauge`, `BulletChart` + `ConversionFunnel` + `RankedBarList`).
   - **`projects` (`L1631-2196`):** `ScreenKpiBanner` (3 KPI cards) -> `ScreenPod` (`ScreenCollectionToolbar` + `UniversalDataCollection` List/Grid + bulk bar) -> `KineticFilterModal` + `KineticSlideOverInspector` (3 tabs).
   - **`new_project` (`L2198-2440`):** Single centered `max-w-4xl` card with `ListAdvancedMenuButton`, optional success banner, and 14-field `<form>` + `FiscalDateWarningBanner` + next reference preview + `LiveSwitch`.
   - **`approvals` (`L2442-2695`):** Filter header card (`Seek` + 3-segment switcher `all|payroll|expenses` + `ListAdvancedMenuButton`) -> Pending Payroll Batches list -> Pending Field Expenses list -> 3 inline `KineticModalShell` dialogs (`Receipt Viewer`, `Rejection Reason`, `Missing-Receipt Override`).
   - **`reports` (`L2697-3041`):** Audit Header card (year `<select>` + `Download Audit (CSV)` + `ListAdvancedMenuButton` + 4 KPI tiles) -> 2-column grid (`Client Profitability Share` + `Expense Breakdown`) -> Consolidated Real Project Profitability HTML `<table>` (`6` columns).
   - **`gantt` (`L3043-3050`), `billing` (`L3052-3059`), `timesheets` (`L3061-3075`):** Mount respective depth panels.

---

## 3. Data Shown
- **Store Slices (`L238-285`):** `pmProjects`, `pmMilestones`, `pmPrintOrders`, `pmBatDeliverables`, `pmMissions`, `pmTalents`, `pmPayrollBatches`, `pmExpenses`, `pmAttendances`, `pmTimesheets`, `pmClientPortalReviews`, `unifiedDocuments`, `unifiedPayments`, `pmClients`, `staff`, `businessConfig`. All live store data (no hardcoded mock rows).
- **Computed Metrics:**
  - `profitabilityByProjectId` (`L487-516` via `computeProjectRealProfitability`): Computes `realProfitDzd`, `realMarginPct`, `budgetUtilizationPct`, `alertLevel` (`ok | warning | overrun`), `invoicedRevenueDzd`, `collectedCashDzd`, `timesheetCostDzd`, `printOrdersCostDzd`.
  - **`dashboard` Charts (`L386-398` via `selectProjectDashboard`):**
    - KPI 1 (`KpiSparkCard`): `'Committed Portfolio'` (`totalBudget` DZD, `budgetDelta %`, `budgetSpark` series, timeframe `dashPortfolioTf`).
    - KPI 2 (`KpiMetricInverseCard`): `'Pending Approvals'` (`pendingApprovals` count, filter `all | payroll | expenses`).
    - Margin Bridge (`WaterfallChart`): `'Portfolio Margin Bridge'` (steps: Contracts -> Payroll -> Field Ops -> Net Margin, `DZD`, `dashFullTf`).
    - SLA (`RadialGauge`): `'SLA & Margin Gauge'` (milestones SLA % & net margin %).
    - Spend vs Cap (`BulletChart`): `'Spend vs Budget Cap'` (per-project spend vs contract cap, filter `all | >50%`).
    - Pipeline (`ConversionFunnel`): `'Delivery Pipeline'` (Scoping -> Creative -> Field Ops -> Completed, `dashPortfolioTf`).
    - Leaderboard (`RankedBarList`): `'Project Margin Leaderboard'` (sortable by `'Margin %'` or `'Cap'` DZD).
  - **`projects` KPI Banner (`L1633-1686`):** `Active & Live Campaigns` (`activeExecutionCount`), `Pending DG Approvals` (`totalPendingApprovals`), `Committed Portfolio Cap` (`totalTurnoverDzd` DZD, caption `avgMarginPct %`, completed milestones ratio).
  - **`projects` Table Columns (`projectColumns`, `L895-1034`, default sort `project` `asc`, pinned rows first):**
    1. `Projet & Client` (2-letter avatar, title, pin icon, clientName, 8-char ID)
    2. `Plafond Budgétaire` (currency badge if `!== 'DZD'`, `budgetCapDzd` DZD, alert icon + `%` utilization if `warning/overrun`)
    3. `Marge Réelle / Cible` (`realMarginPct.toFixed(1)%` + `'Target X%'`)
    4. `Période & Clôture` (`startDate → endDate`)
    5. `Équipe Responsable` (`CDP: projectManagerName`, `Créa: leadCreativeName`)
    6. `Statut Campagne` (`Cahier des charges` / `KV Créa` / `Validé Client` / `En Production` / `Terrain Live` / `Clôturé`)
  - **`approvals` (`L549-575`):**
    - Payroll Batches where `status === 'pending_direction_approval'` (`batchNumber`, `projectTitle`, `missionCode`, `totalBeneficiaries`, `totalAmountDzd` DZD).
    - Expenses where `status === 'pending_direction_approval'` (`category`, `title`, `Facture Fiscale` badge, `pm_depth_missing_receipt_badge` via `evaluateExpenseReceiptCompliance`, `declaredByUserName`, `declaredByRole`, `projectTitle`, `amountDzd` DZD).
  - **`reports` (`L450-461, L2768-3037`):**
    - Year selector (`availableAuditYears`, defaults to latest year).
    - 4 Audit KPIs: `CA ENGAGÉ {year}` (`totalRevenueDzd` DZD), `avgMarginPct %`, `closedMissionsCount` (`activeWilayasCount` wilayas), `attendanceCompliancePct %` (`avgMissionRating ★`).
    - Client Profitability horizontal bars (`revenueDzd · marginPct%`, width `pctShare%`).
    - Expense Breakdown bars (`categoryKey`, `amountDzd (pctShare%)`).
    - Real Project Profitability Matrix `<table>` (`6` columns: `Project`, `Currency` + `fxRateToDzd`, `Invoiced Revenue`, `Real Costs Total`, `Real Profit` (`%`), `Alert Status`). *(Ignores `selectedAuditYear` filter — renders all `pmProjects`.)*

---

## 4. Controls
*(Reconciles `1:1` with `43` AST-extracted interactive nodes in `cat_project.json` for `ProjectDirectionView.tsx`.)*

| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L1283` | `AtriumButton` | `'Export CSV'` / `'Exporter CSV'` / `'تصدير CSV'` | Shown when `currentScreen !== 'dashboard'` | `projects` -> `handleExportProjectsCsv`; else -> `handleExportAuditCsv` |
| `L1304` | `BeadTabs` | `'Navigation Direction'` (`8` tabs) | Always visible | `setActivePmSubScreen(val)` *(shadowed if `initialTab !== 'dashboard'` — see §13)* |
| `L1390` | `AtriumButton` | `Approvals (${totalPendingApprovals})` | Dashboard tab when `totalPendingApprovals > 0` | `setActivePmSubScreen('approvals')` |
| `L1404` | `AtriumButton` | `'New Project'` / `'Nouveau Projet'` | Dashboard tab | `setActivePmSubScreen('new_project')` |
| `L2227` | `form` | New Project Form | `displayScreen === 'new_project'` | `handleCreateProject` (requires non-empty title & `budgetCap > 0`) |
| `L2230` | `LabelInput` | `t('pm_dir_field_title')` (required) | `new_project` | `setNewProjectTitle` |
| `L2242` | `LabelSelect` | `t('pm_dir_field_client')` | `new_project` (`pmClients`) | `setNewProjectClientId` |
| `L2254` | `LabelInput` (`number`) | `t('pm_dir_field_budget_cap')` (required) | `new_project` | `setNewProjectBudgetCap` |
| `L2266` | `LabelInput` (`number`) | `t('pm_dir_field_max_field')` | `new_project` | `setNewProjectMaxField` |
| `L2277` | `LabelInput` (`number`) | `t('pm_dir_field_margin')` | `new_project` | `setNewProjectMargin` |
| `L2289` | `LabelTextarea` | `t('pm_dir_field_scope')` (required, 4 rows) | `new_project` | `setNewProjectScope` |
| `L2299` | `LabelInput` (`date`) | `t('pm_dir_field_start_date')` | `new_project` (default today) | `setNewProjectStartDate` |
| `L2309` | `LabelInput` (`date`) | `t('pm_dir_field_end_date')` | `new_project` | `setNewProjectEndDate` |
| `L2329` | `LabelSelect` | `t('pm_dir_field_pm')` (`leadOptions`) | `new_project` | `setNewProjectPmId` |
| `L2338` | `LabelSelect` | `t('pm_dir_field_crea')` (`leadOptions`) | `new_project` | `setNewProjectCreaId` |
| `L2347` | `LabelSelect` | `t('pm_depth_currency_label')` (`DZD\|EUR\|USD`) | `new_project` | Updates `currency` & auto-fills `fxRate` (`DEFAULT_FX_RATES_TO_DZD`) |
| `L2364` | `LabelInput` (`number`) | `t('pm_depth_fx_rate_label')` | `new_project`; **disabled** when `currency === 'DZD'` | `setNewProjectFxRate` |
| `L2375` | `LabelInput` (`number`) | `t('pm_depth_alert_threshold_label')` | `new_project` (default `'85'`, clamped 50–100 on submit) | `setNewProjectAlertThreshold` |
| `L2385` | `LabelInput` (`number`) | `t('pm_depth_max_revisions_label')` | `new_project` (default `'3'`, min 1 on submit) | `setNewProjectMaxRevisions` |
| `L2408` | `LiveSwitch` | `t('pm_depth_non_print_preset')` | `new_project` | `setNewProjectNonPrint` |
| `L2416` | `button` | `'Réinitialiser'` (hardcoded FR) | `new_project` | Clears `newProjectTitle` & `newProjectScope` ONLY (leaves budget/dates/selects unchanged) |
| `L2426` | `AtriumButton` (`submit`) | `'Lancer le Projet & Dispatcher →'` (hardcoded FR) | `new_project` | Submits `handleCreateProject` |
| `L2459` | `Seek` | `t('common_search')` | `approvals` | `setApprovalSearch` |
| `L2474` | `button` (×3 map) | `'Tous'\|'Paie'\|'Frais'` (`all\|payroll\|expenses`) | `approvals` | `setApprovalsTab(item.id)` |
| `L2506` | `button` | `'Valider tous les lots de paie (N)'` (hardcoded FR) | `approvals` when `pendingPayrollBatches.length > 0` | `batchApprovePmPayrollBatches(pendingPayrollBatches.map(id))` |
| `L2561` | `button` (per batch) | `t('pm_dir_btn_validate_ccp')` | `approvals` | `approvePmPayrollBatch(batch.id)` |
| `L2584` | `button` | `'Valider toutes les notes de frais (N)'` (hardcoded FR) | `approvals` when `pendingExpenses.length > 0` | `batchApprovePmExpenses(pendingExpenses.map(id))` *(bypasses missing-receipt override modal!)* |
| `L2639` | `button` (per expense) | `'Justificatif'` (hardcoded FR) | When `expense.receiptPhotoUrl` truthy | `setSelectedReceiptUrl(expense.receiptPhotoUrl)` |
| `L2658` | `button` (per expense) | `t('pm_depth_override_approve_btn')` or `'Valider'` | `approvals` | If `compliance.missingReceiptFlagged` opens Override modal; else `approvePmExpense(expense.id)` |
| `L2677` | `button` (per expense) | `'Refuser'` (hardcoded FR) | `approvals` | `setRejectionModalId(expense.id)` |
| `L2725–2733` | `select` + `option` | Audit Year selector (`availableAuditYears`) | `reports` | `setSelectedAuditYear(Number(e.target.value))` |
| `L2738` | `AtriumButton` | `'Download Audit (CSV)'` / `'Télécharger Audit (CSV)'` | `reports` | `handleExportAuditCsv()` |
| `L3096` | `button` (no `aria-label`) | Close `X` (Receipt modal) | Receipt modal open | `setSelectedReceiptUrl(null)` |
| `L3122` | `button` | `'Fermer'` (hardcoded FR) | Receipt modal open | `setSelectedReceiptUrl(null)` |
| `L3152` | `button` (no `aria-label`) | Close `X` (Rejection modal) | Rejection modal open | `setRejectionModalId(null)` |
| `L3164` | `LabelTextarea` | `'Motif du rejet'` (hardcoded FR) | Rejection modal open | `setRejectionReason` |
| `L3173` | `button` | `'Annuler'` (hardcoded FR) | Rejection modal open | `setRejectionModalId(null)` |
| `L3180` | `button` | `'Confirmer le Rejet'` (hardcoded FR) | Rejection modal open | `handleRejectConfirm()` -> `rejectPmExpense` (defaults reason if blank) |
| `L3209` | `button` (no `aria-label`) | Close `X` (Override modal) | Override modal open | `setOverrideExpenseId(null)` |
| `L3221` | `LabelTextarea` | `t('pm_depth_override_reason_label')` | Override modal open | `setOverrideReason` |
| `L3230` | `button` | `'Cancel'` / `'Annuler'` / `'إلغاء'` | Override modal open | `setOverrideExpenseId(null)` |
| `L3237` | `button` | `t('pm_depth_override_confirm_btn')` | Override modal; **disabled** if `overrideReason.trim().length < 5` | `approvePmExpense(overrideExpenseId, overrideReason.trim())` |

*(Plus delegated controls in `ScreenHeaderBar`, `ScreenKpiBanner` clickable KPI filters, `ScreenCollectionToolbar`, `UniversalDataCollection`, `KineticFilterModal`, `KineticSlideOverInspector`, `ListAdvancedMenuButton`, and dashboard chart card filter pills.)*

---

## 5. Row and Bulk Actions
- **Projects Collection (`projects` tab, `L1074-1122, L1771-1800`):**
  - Hover Fan (`getProjectFanActions`): `Terrain` (`batchUpdatePmProjectStatus([id], 'field_active')`), `Clôturer` (`'closed'`), `Épingler`/`Détacher` (`handleTogglePinProject`).
  - Detail Bar (`getProjectDetailActions`): `Passer Terrain`, `Clôturer`.
  - Standard Row Actions: `View Details` (opens Inspector), `Pin`, `Delete` (`deletePmProject`).
  - Bulk Selection Bar: Secondary action `'Close selected'` (`batchUpdatePmProjectStatus(ids, 'closed')`), Bulk Delete (`batchDeletePmProjects(ids)`).
- **Approvals Batch Actions (`approvals` tab, `L2506, L2584`):**
  - `'Valider tous les lots de paie (N)'` (`batchApprovePmPayrollBatches`).
  - `'Valider toutes les notes de frais (N)'` (`batchApprovePmExpenses`).

---

## 6. Detail Drawers and Inspectors
**`KineticSlideOverInspector<PMProject>` (`projects` tab, `L1905-2194`):**
- Header: Project title, `clientName · startDate → endDate`, 2-char avatar, `{margin}% marge` badge, resolved branch name, status badge, prev/next item navigation, and **`holdToDelete`** button (`deletePmProject`).
- **Tab 1 — `overview` (`Gouvernance` / `Overview` / `التفاصيل`):**
  - Quick Actions (`4`): `Production` (`'production'`), `Terrain Live` (`'field_active'`, primary), `Clôturer` (`'closed'`), `Épingler`/`Détacher`.
  - Big Stat: `budgetCapDzd` (`'Marge cible X% · Plafond terrain Y DZD'`).
  - Governance KV Card: `Client`, `Chef de Projet`, `Directeur Artistique`, `Période`.
  - Scope & Directives: Read-only `scopeOfWork` paragraph + editable **`InspectorNotesField`** (`placeholder="Ajouter une directive exécutive..."`, writes to **local React state `projectNotesMap`** + undo entry).
- **Tab 2 — `milestones` (`Jalons` / `Milestones` / `المراحل`):**
  - Progression KV (`msPct%`) + `InspectorProgressBar`.
  - List of `pmMilestones` for `proj.id` (`title`, `assignedRole · targetDate`, `'Livré'`/`'En attente'` badge) or compact `EmptyState`.
- **Tab 3 — `financials` (`Budget & Frais` / `Budget Burn` / `الميزانية`):**
  - Big Stat (`totalRealCostDzd` vs threshold `budgetAlertThresholdPct ?? 85`, caption `Real Profit` + `%`).
  - P&L Breakdown KV Card (`Currency + FX`, `Invoiced Revenue`, `Collected Cash`, `Paies Terrain`, `Timesheet Labor Cost`, `Print Orders Cost`, `Frais Terrain spent/max`, `InspectorProgressBar`).
  - Field Expenses list (`projExpenses`) flagging `missingReceiptFlagged` or status (`Validé`/`Refusé`/`Attente`).

---

## 7. Modals and Popups
1. **`KineticFilterModal` (`projects` tab, `L1893-1903`):** `Phase Campagne` (`all|framing|production|field_execution|completed`), `Seuil de Marge Brute` (`All|≥30%|<30%`), `Client Grand Compte` (tile list with counts), Reset Filters.
2. **Receipt Viewer `KineticModalShell` (`approvals`, `L3078-3133`):** Displays `selectedReceiptUrl` `<img>` + `X` + `'Fermer'`.
3. **Expense Rejection `KineticModalShell` (`approvals`, `L3135-3190`):** `RejectionReason` textarea + `'Annuler'` + `'Confirmer le Rejet'` (defaults reason to `'Non conforme au cahier des charges'` if left blank).
4. **Missing-Receipt Override `KineticModalShell` (`approvals`, `L3192-3255`):** Triggered instead of direct approve when `compliance.missingReceiptFlagged` is true. Enforces `overrideReason.trim().length >= 5` before enabling `t('pm_depth_override_confirm_btn')`.
5. **Toasts:** Missing tenant/branch error (`L1129`), missing required title/budget warning (`L1141`), pin/unpin info (`L779`), CSV export info (`L832, L884`), and store toasts triggered inside `addPmProject`, `approvePmExpense`, `rejectPmExpense`, `approvePmPayrollBatch`, etc.

---

## 8. Print and Export
- **Projects Portfolio CSV (`handleExportProjectsCsv`, `L800-841`):** Downloads `portefeuille_projets_nch_YYYY-MM-DD.csv` (`11` hardcoded French headers, honors active search/filters/pin sort `sortedProjects`).
- **Direction Audit CSV (`handleExportAuditCsv`, `L843-893`):** Downloads `audit_direction_{year}_YYYY-MM-DD.csv` (`5` hardcoded French headers combining KPIs, client profitability, expense breakdown, plus **unfiltered-by-year** `pendingPayrollBatches` and `pendingExpenses`).
- **No Print Templates** directly in `ProjectDirectionView` (invoicing/print templates live inside `ProjectBillingPortalPanel`).

---

## 9. States
- **Skeleton Loading (`L1220-1232`):** Renders `OfflineRetryBanner` + `SkeletonDashboardProject` when `showSkeleton && (pmProjects.length === 0 || networkMode === 'force_skeleton')`.
- **Tab Transition (`L1358-1382`):** Renders `VerticalTabSkeleton` tuned per tab (`analytics_charts`, `timeline`, `finance_ledger`, `scheduler`, `form_cards`, `checklist_audit`, `collection_grid`, `collection_table`).
- **Empty States:** Dashboard charts show per-card `emptyMessage`; `projects` shows `UniversalDataCollection` empty CTA -> jumps to `'new_project'`; `approvals` shows compact green `EmptyState`; `reports` shows `'Aucune donnée enregistrée pour l'année X'` when `!auditSummary.hasData`.

---

## 10. Role Differences
- `ProjectDirectionView` implements **zero internal role checks** (`activePmRole`, `isExecutive`, or `isReadOnlyAuditor` are never inspected inside the file).
- Consequently, any role routed into `ProjectDirectionView` (such as `account_director` or `cfo_auditor` via `pm_dir_reports` / `pm_dir_dashboard` / `pm_dir_approvals`) can click across all `8` `BeadTabs` (including `'new_project'` and `'approvals'`) and perform create, delete, close, batch-approve, and override mutations! *(Exception: see tab lock conflict below when `initialTab !== 'dashboard'`.)*

---

## 11. Vocabulary
- **Mixed `t()` + `localizeText()` + Hardcoded French (`CONFIRMED`):** `71` `t()` calls (`0` missing locale keys) + `39` AST-flagged hardcoded strings.
- **French-Only Hardcodes in EN/AR (`CONFIRMED`):** `'Réinitialiser'` (`L2424`), `'Lancer le Projet & Dispatcher →'` (`L2433`), `'Lots de Paie Terrain en Attente de Déblocage'` (`L2504`), `'Valider tous les lots de paie'` (`L2513`), `'Lot de Paie'` (`L2537`), `'Achats & Notes de Frais Terrain Déclarés'` (`L2582`), `'Valider toutes les notes de frais'` (`L2589`), `'Facture Fiscale'` (`L2622`), `'Justificatif'` (`L2647`), `'Valider'` (`L2675`), `'Refuser'` (`L2684`), `'Justificatif Fiscal de Paiement'` (`L3094`), `'Fermer'` (`L3128`), `'Motif du Rejet de la Dépense'` (`L3150`), `'Confirmer le Rejet'` (`L3186`), Inspector labels (`'Gouvernance'`, `'Progression'`, `'Livré'`, `'En attente'`, `'Paies Terrain'`, `'Frais Terrain'`, `'Actions Direction'`, `'Ajouter une directive exécutive...'`), plus `'Marge '` in KPI dark card (`L1675`) and CSV headers (`L802-812, L844`).
- **Domain Framing:** Assumes event/marketing agency terminology (`'Campagnes'`, `'animateurs pointés'`, `'Directeur Artistique'`, `'Cahier des charges'`).

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `BeadTabs`, `Seek`, filter modals, `ViewMode`, `AuditYear` select | UI state / Navigation | `UI-ONLY` | `ProjectDirectionView.tsx:1306,1738,2459,2728` |
| `Create Project` form submit | Data change | `REAL` (`allocateDocumentNumber` + `addPmProjectAction` -> store + Supabase + switches to `'projects'` after 1.5s) | `ProjectDirectionView.tsx:1158-1198` |
| `Close selected` / `Terrain Live` / `Production` / `Clôturer` / `Delete` / `Bulk Delete` | Data change | `REAL` (`batchUpdatePmProjectStatusAction`, `deletePmProjectAction`, `batchDeletePmProjectsAction` -> store + Supabase) | `ProjectDirectionView.tsx:1081,1779,1786,1791` |
| `Approve Payroll` / `Batch Approve Payroll` | Data change | `REAL` (`approvePmPayrollBatchAction`, `batchApprovePmPayrollBatchesAction`) | `ProjectDirectionView.tsx:2509,2563` |
| `Approve Expense` / `Batch Approve Expenses` / `Override Approve` / `Confirm Rejection` | Data change | `REAL` (`approvePmExpenseAction`, `batchApprovePmExpensesAction`, `rejectPmExpenseAction`) | `ProjectDirectionView.tsx:1212,2586,2665,3242` |
| Inspector `Pin` & `InspectorNotesField` (`Directives`) | UI state | **`UI-ONLY`** (`pinnedProjectIds` and `projectNotesMap` live solely in component React `useState`; reload loses both) | `ProjectDirectionView.tsx:412,420,774,2168` |
| Portfolio CSV & Audit CSV Exports | Export | `LOCAL-ONLY` (`downloadCsvSafe`) | `ProjectDirectionView.tsx:827,879` |

---

## 13. Observations (Evaluation Only)
- **O-PMD-01 (`initialTab` Locks `BeadTabs` Navigation, `CONFLICT`):** Lines `325-340` compute `currentScreen` with `activePmSubScreen === X || initialTab === X`. Because `App.tsx` passes `initialTab="approvals"` (for `pm_dir_approvals`), `initialTab="reports"` (for `pm_dir_reports`), or `initialTab="new_project"` (for `pm_dir_new_project`), **`initialTab` remains truthy and overrides `BeadTabs` clicks to lower-precedence tabs**:
  - From `pm_dir_new_project` (`initialTab="new_project"` is checked FIRST at `L326`), clicking ANY of the other `7` `BeadTabs` (`dashboard`, `projects`, `gantt`, `billing`, `timesheets`, `approvals`, `reports`) updates `activePmSubScreen`, **but `currentScreen` evaluates back to `'new_project'`** (`CONFIRMED`).
  - From `pm_dir_approvals`, clicking `reports`, `gantt`, `billing`, `timesheets`, `projects`, or `dashboard` keeps `currentScreen === 'approvals'` (`CONFIRMED`).
  - Combined with `F-005` (`resolveSemanticRoute` rewriting `pm_dir_projects` -> `pm_dir_dashboard`), `initialTab="projects"` is never passed via routing (`CONFLICT`).
- **O-PMD-02 (Missing Role / Read-Only Guards Inside `ProjectDirectionView`):** Despite `cfo_auditor` having `isReadOnlyAuditor: true` and being restricted to `pm_dir_approvals` + `pm_dir_reports`, and `account_director` lacking `pm_dir_approvals` in `roleCatalog.ts:643-667`, `ProjectDirectionView` never checks `activePmRole` — allowing both roles (whenever `initialTab` precedence allows switching tabs) to access all `8` tabs and execute project creation, deletion, and payout approvals (`CONFIRMED`).
- **O-PMD-03 (Batch Approve Expenses Bypasses Missing-Receipt Override Check):** Single-row expense approval (`L2660-2667`) forces a mandatory `>=5`-char override justification modal whenever `compliance.missingReceiptFlagged` is true, **whereas `'Valider toutes les notes de frais (N)'` (`L2584-2589`) directly calls `batchApprovePmExpenses(pendingExpenses.map(e => e.id))` without checking `missingReceiptFlagged` (`CONFIRMED`)**.
- **O-PMD-04 (Volatile Inspector Directives & Pins + Unfiltered Matrix Year):** `projectNotesMap` (`L420, L2168`) is not saved to store/database, and the Real Project Profitability Matrix (`L2989-3034`) ignores `selectedAuditYear` (`CONFIRMED`).
- **O-PMD-05 (Extensive French Hardcodes & `Reset` Partial Clear):** `39` UI strings across `new_project`, `approvals`, modals, and Inspector stay in French in EN/AR; the `'Réinitialiser'` button (`L2418-2421`) only clears `title` and `scope` while leaving budget, dates, and switches populated (`CONFIRMED`).
