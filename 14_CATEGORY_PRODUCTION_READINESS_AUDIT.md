# Atrium ERP & CRM — 14-Category Production-Readiness Audit

> **Status:** Complete — Parts A–D Verified End-to-End (Codebase, Express Server, RLS/Triggers, Shared Modules, Settings Pods, Offline/PWA & Test Suite vs. `final_supabase_schema.md`)
> **Scope Excluded (Already Finalized):** `membership_session` (Membership), `appointment_service` (Appointment — reference standard)
> **Scope Included:** 7 Cross-Cutting Platform Modules + 14 Business Categories + Consolidated Supabase Schema Diff (`final_supabase_schema.md`: 199 tables / 49 functions / 47 unique RPCs) + Full Extended Platform Audit (Server APIs, RLS/Storage/Mappers, Settings & Governance Pods, Licensing/BI/Messaging/Guide, Offline/Concurrency/PWA & Build/Test Health)
> **Strict Audit Rule:** Every finding below is verified directly against source files, test runs, and `final_supabase_schema.md`. Zero application/SQL files modified during audit.

---

## Table of Contents
- [Part A — Cross-Cutting Platform Spine (7 Modules)](#part-a--cross-cutting-platform-spine)
- [Part B — 14 Business Categories](#part-b--14-business-categories)
  1. [pos_inventory (Restaurant & POS Retail)](#1-pos_inventory-restaurant--pos-retail)
  2. [trading_commercial (Commercial Trading & Wholesale)](#2-trading_commercial-commercial-trading--wholesale)
  3. [project_milestone (Projects & Agency)](#3-project_milestone-projects--agency)
  4. [freelance_solo (Freelancers & Solo Practice)](#4-freelance_solo-freelancers--solo-practice)
  5. [rental_booking (Rentals, Coworking & Venue)](#5-rental_booking-rentals-coworking--venue)
  6. [education_cohort (Education, Academy & Tutoring)](#6-education_cohort-education-academy--tutoring)
  7. [medical_clinic (Medical Clinic & Health Practice)](#7-medical_clinic-medical-clinic--health-practice)
  8. [legal_accounting (Legal Cabinet, Notary & Accounting)](#8-legal_accounting-legal-cabinet-notary--accounting)
  9. [real_estate (Real Estate Agency & Brokerage)](#9-real_estate-real-estate-agency--brokerage)
  10. [auto_garage (Automotive Garage & Fleet Repair)](#10-auto_garage-automotive-garage--fleet-repair)
  11. [manufacturing_production (Manufacturing & Workshop Production)](#11-manufacturing_production-manufacturing--workshop-production)
  12. [construction_contractor (Construction & BTP Contracting)](#12-construction_contractor-construction--btp-contracting)
  13. [logistics_delivery (Logistics, Couriers & Delivery)](#13-logistics_delivery-logistics-couriers--delivery)
  14. [agriculture_farming (Agri-Business & Livestock Farming)](#14-agriculture_farming-agri-business--livestock-farming)
- [Part C — Consolidated Supabase Schema Migration Blueprint](#part-c--consolidated-supabase-schema-migration-blueprint)
- [Part D — Extended Server, RLS, Settings, Shared Modules, Offline & Quality Audit](#part-d--extended-server-rls-settings-shared-modules-offline--quality-audit)
  - [D.1 Express Server APIs, Public Portals & Secret Handling](#d1-express-server-apis-public-portals--secret-handling)
  - [D.2 Database RLS Coverage, Constraints, Domain Triggers, Storage & Mappers](#d2-database-rls-coverage-constraints-domain-triggers-storage--mappers)
  - [D.3 Settings Tabs & Organizational Governance Pods](#d3-settings-tabs--organizational-governance-pods)
  - [D.4 Shared Modules: Paywall/Licensing, Messaging, BI Workspace, History, Print & Guide](#d4-shared-modules-paywalllicensing-messaging-bi-workspace-history-print--guide)
  - [D.5 Offline Sync, Multi-Tab Locking, Optimistic Conflicts, Realtime & PWA](#d5-offline-sync-multi-tab-locking-optimistic-conflicts-realtime--pwa)
  - [D.6 Build, Lint, Localization Parity & Test Suite Health](#d6-build-lint-localization-parity--test-suite-health)
  - [D.7 Priority Extended Action Plan](#d7-priority-extended-action-plan-added-beyond-part-c-schema-blueprint)

---

## Part A — Cross-Cutting Platform Spine

### A.1 Navigation, Routing, RBAC & Read-Only Auditor Enforcement
Verified findings from `/src/utils/routePermissions.ts`, `/src/utils/roleCatalog.ts`, `/src/utils/categoryScreens.ts`, `/src/utils/auditorGuard.ts`, `/src/hooks/useIsReadOnlyAuditor.ts`, `/src/App.tsx`:

1. **`project_milestone` Direction Executive Missing `pm_dir_approvals` & `pm_dir_reports` in Route Whitelists**
   - **Files:** `src/utils/categoryScreens.ts:247-259`, `src/utils/routePermissions.ts:383-405, 736-740`, `src/utils/roleCatalog.ts:565-572`
   - **Verified Fact:** `categoryScreens.ts` defines `pm_dir_approvals` and `pm_dir_reports` as standalone PM screens (and `cfo_auditor` lists both in `allowedScreens`). However, `PM_DIRECTION_ROUTES` (`routePermissions.ts:383-396`) and `PM_ROLES.direction.allowedScreens` (`roleCatalog.ts:565-572`) omit `pm_dir_approvals` and `pm_dir_reports`. Because `getScreenAccessMode` short-circuits executive roles to `getExecutiveRoutesForCategory(ctx.category).has(targetScreen) ? 'full' : 'none'` (`routePermissions.ts:736-740`), resolving `pm_dir_approvals` or `pm_dir_reports` directly for `direction` returns `'none'`, even though `ProjectDirectionView.tsx:409` consolidates all three subviews onto `pm_dir_projects` and `PM_ALL_CANDIDATE_ROUTES` (`routePermissions.ts:403-404`) includes both.

2. **`'analytics'` Semantic Route vs `getScreenAccessMode` `'none'` Contradiction**
   - **Files:** `src/utils/routePermissions.ts:135-141, 505, 568-570, 731-733`, `src/App.tsx:942-947, 1250`, `src/components/screens/home/homeActivityAdapters.ts:1085, 1102`
   - **Verified Fact:** `getDefaultScreenAccessMode` explicitly blocks `'analytics'` (`if (screen === 'analytics') return 'none';` at line 568) and `getScreenAccessMode` returns `'none'` for executives (`line 731`), even though `resolveSemanticRoute` maps `'analytics'` -> `'scheduler'` (`education_cohort`, `freelance_solo`), `'pm_sup_missions'` (`project_milestone`), `'trading_dashboard'` (`trading_commercial`), or `'dashboard'`. `App.tsx:943` manually works around this (`const screenForAccessCheck = activeScreen === 'analytics' ? resolvedScreen : activeScreen;`), whereas callers querying `canAccessRoute(..., 'analytics')` or navigating directly to `'analytics'` (e.g., `App.tsx:1250` ScanBus `cert` -> `routedScreen = 'analytics'`, `homeActivityAdapters.ts:1085, 1102`) rely on `setScreenAction` pre-resolving or hit `'none'`.

3. **Finance Tab Permission Check (`canRoleAccessFinanceTab`) Only Runs Unconditionally When No `roleMap` Override Exists**
   - **Files:** `src/utils/routePermissions.ts:588-593, 764-795`
   - **Verified Fact:** `canRoleAccessFinanceTab` only executes inside `getDefaultScreenAccessMode` when `screen === 'finance' || screen === 'trading_finance'`, and is bypassed when `roleMap` defines custom screen rules or when the user opens the host screen directly (`shop`, `scheduler`, `members`, `clients`, `registrations`). Must be checked inside each category host view's finance/treasury tab.

4. **`switcherHasNonExecOverride` Covers Only 4 Categories**
   - **Files:** `src/utils/routePermissions.ts:357-365`
   - **Verified Fact:** Only `membership_session`, `appointment_service`, `pos_inventory`, `education_cohort` (dual-switcher categories) are checked by `switcherHasNonExecOverride`. The other 12 categories rely on `resolveStandardSwitcher` overriding `userRole` when the switcher value is not `'owner'`.

5. **`setScreenAction` Persists Unresolved `activeScreen`, Leaving `'register'` Broken & Relying on Render-Time Re-Resolution**
   - **Files:** `src/services/store.ts:4783-4872`, `src/utils/routePermissions.ts:122-195`, `src/App.tsx:1292, 2115-2161`, `src/components/screens/lazyScreens.ts:718`
   - **Verified Fact:** `setScreenAction` computes `effectiveScreen = resolveSemanticRoute(...)` to synchronize `activePmSubScreen`, yet writes raw `activeScreen` (`globalState = { ...globalState, activeScreen }`) at line 4868. Meanwhile, ScanBus in `App.tsx:1292` routes `pos_inventory` product scans to `'register'`. Neither `resolveSemanticRoute` (`routePermissions.ts:122-195`) nor `App.tsx:2115-2161` has a `'register'` case (only `'shop'` and `'finance'` render `<PosRegisterView>`), so navigating to `'register'` hits `default: return renderRestrictedFallback()` (`App.tsx:2160`), even though `lazyScreens.ts:718` explicitly supports `case 'register'`.

6. **`TopBar.tsx` & `SettingsScreen.tsx` Omit `branchId` / `regionalBranchAssignments` from Permission State**
   - **Files:** `src/utils/routePermissions.ts:610-618`, `src/components/common/layout/TopBar.tsx:336-357`, `src/components/screens/SettingsScreen.tsx:335-375`, `src/components/common/home/HomeShell.tsx:175-199`, `src/components/common/workspace/WorkspaceScreen.tsx:310-339`
   - **Verified Fact:** `canAccessRoute` checks `state.currentUser?.id` against `state.regionalBranchAssignments` for `bi_reports` access (`routePermissions.ts:610-618`). `HomeShell.tsx` and `WorkspaceScreen.tsx` pass `branchId` + `regionalBranchAssignments`, whereas `TopBar.tsx` omits `accountId`, `branchId`, and `regionalBranchAssignments` (hiding BI navigation for non-executive regional managers in TopBar) and `SettingsScreen.tsx` omits `branchId` and `regionalBranchAssignments`.

7. **`setActivePmSubScreenAction` Collapses Sub-Screens & Misroutes `direction`/`account_director`**
   - **Files:** `src/services/store.ts:6064-6162`
   - **Verified Fact:** `direction` and `account_director` passing `'approvals'` or `'reports'` resolve to `nextScreen = 'pm_dir_projects'` (lines 6069-6072), whereas `cfo_auditor` resolves to `'pm_dir_approvals'` / `'pm_dir_reports'` (lines 6086-6089). Similarly `chef_projet`, `crea`, `superviseur`, and `rh` collapse multiple distinct subscreens onto a single host route (`pm_cp_projects`, `pm_crea_kanban`, `pm_sup_missions`, `pm_rh_talents`).

8. **All 16 `setActive*Role` Switchers Bypass `assertCanMutate` & `roleSwitcherLock`**
   - **Files:** `src/services/store.ts:32603-32631, 37278-37340`
   - **Verified Fact:** Category role switchers (`setActiveGymRole`, `setActivePosRole`, `setActiveTradingRole`, `setActivePmRole`, etc.) mutate `globalState` directly with no `assertCanMutate()` or staff-session lock guard.

### A.2 Home Hub & Onboarding
9. **All 14 Non-Finalized Home Views Bypass `useCanAccessScreen` & `useIsReadOnlyAuditor`**
   - **Files:** `src/components/common/home/HomeShell.tsx:465-476`, `src/components/common/home/CoreServiceHomeViews.tsx:1135-1951`, `src/components/common/home/CoreBusinessHomeViews.tsx`, `src/components/common/home/ClinicalWorkshopHomeViews.tsx:895-908`, `src/components/common/home/FieldAdvisoryHomeViews.tsx`
   - **Verified Fact:** `HomeShell` gates top-level `<HomeAnchorCard targetScreen=...>`, `quickActions`, and `dashboardTarget` via `canAccessScreen`, **but** unlike finalized `MembershipHomeView` and `AppointmentHomeView`, none of the 14 non-finalized `HomeView` components invoke `useCanAccessScreen` or `useIsReadOnlyAuditor` for inline widgets, empty-state buttons, secondary links, or auditor read-only disabling. Custom `roleMap` overrides and disabled modules fail open inside custom cards/CTAs. In addition, `RealEstateHomeView` (`ClinicalWorkshopHomeViews.tsx:895-908`) has a dead duplicate `if (isNegociateur)` branch.

10. **Onboarding Google Sign-In Demo-Only & `selectedTradeId` Gated by `isPhase2_5Enabled()`**
    - **Files:** `src/components/auth/PowerOnboardingScreen.tsx:551-569, 1025, 1041`
    - **Verified Fact:** `handleGoogleLogin` only creates a session when `isDemoMode()` is enabled and otherwise surfaces an instruction banner instead of real OAuth. `selectedTradeId` propagation during onboarding is gated by `isPhase2_5Enabled()` (`line 1025`).

### A.3 Settings & Capabilities
11. **`SettingsBusinessFiscalTab.tsx` Resolves Capabilities as Hardcoded `'owner'`**
    - **Files:** `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:210`
    - **Verified Fact:** Calls `resolveCategoryCapabilities` with hardcoded `'owner'` instead of the active `effectiveRole`, ignoring role-scoped module visibility overrides inside the Business & Fiscal tab.

12. **`PromotionsSettingsPanel` Excludes 9 of 16 Categories & `WorkspaceEngine` Limits Operational Tabs**
    - **Files:** `src/utils/settingsPolicyResolver.ts:21-29, 38-88, 156-181`, `src/utils/workspaceEngine.ts:73-285`
    - **Verified Fact:** `PROMOTION_ELIGIBLE_CATEGORIES` only allows 7 categories (`pos_inventory`, `membership_session`, `appointment_service`, `rental_booking`, `education_cohort`, `trading_commercial`, `auto_garage`), excluding the remaining 9 verticals (`project_milestone`, `freelance_solo`, `medical_clinic`, `legal_accounting`, `real_estate`, `manufacturing_production`, `construction_contractor`, `logistics_delivery`, `agriculture_farming`). `freelance_solo` is also excluded from `reminders`, `platform_governance`, `branches_devices`, and `security_rbac` PIN lockout (`settingsPolicyResolver.ts:43-87`). `workspaceEngine.ts:73-285` governs per-category visibility of `warehouse`, `purchasing`, `expenses`, and `staff` tabs across the unified workspace.

### A.4 Dashboard Selectors & BI Analytics
13. **Selector & BI Portfolio Revenue/Collection Gaps Across Categories**
    - **Files:** `src/components/common/workspace/WorkspaceScreen.tsx:422-509, 595-615, 973-1023`, `src/utils/dashboardSelectors/coreVerticals.ts:855-861, 949, 1437-1445`, `src/utils/dashboardSelectors/specializedVerticals.ts:263, 283-296, 339-354, 755-779, 1006-1008, 1071-1080, 1196-1200`
    - **Verified Facts:**
      - **BI Portfolio & `overviewKpiTrends` (`WorkspaceScreen.tsx:973-1023`):** Portfolio revenue, collections, expenses, and receivables aggregate ONLY `unifiedDocuments`, `sales`, `unifiedPayments`, `purchaseDocs`, `pmExpenses`, `freelanceExpenses`, and `scfJournalEntries` — missing any vertical revenue/billing table not bridged into `unifiedDocuments` / `unifiedPayments`.
      - **`selectProjectDashboard` (`coreVerticals.ts:855-861, 949`):** Uses `budgetCapDzd` ("Contract Cap") as revenue in the waterfall and margin gauge (`netMargin / waterfallBudget`) rather than actual invoiced/collected client revenue; period filtering on milestones uses `completedAt || targetDate`.
      - **`selectFreelanceDashboard` (`coreVerticals.ts:1437-1445`):** Slices `projects.slice(0, 6)` arbitrarily for the dumbbell chart and sums invoice totals directly without multi-currency conversion (despite `freelance_solo` defaulting to `EUR` or allowing `DZD`/`USD`).
      - **`selectGarageDashboard` (`specializedVerticals.ts:263, 283-296, 339-354`):** Revenue spark sums `garageInvoices.totalTtc` while Waterfall mixes `repairOrders` labor/parts with `garageInvoices.discountHt`; Bay Timeline synthesizes sequential `bayCursor` hours starting at `08:00` whenever `intakeDate` lacks a clock timestamp.
      - **`selectLegalDashboard` (`specializedVerticals.ts:755-779`):** Matches `cashReceipts` to `matters` by fuzzy `matterTitle` string or `clientName` fallback rather than an authoritative `matterId` FK.
      - **`selectContractorDashboard` (`specializedVerticals.ts:1006-1008, 1071-1080`):** Falls back to `projects.retentionAmountDzd` when `windowDgps` is empty; `progressDumbbell` slices the first 6 projects without sorting or status filtering.
      - **`selectAgricultureDashboard` (`specializedVerticals.ts:1196-1200`):** Pairs `harvestSeries.areaPoints` and `milkSeries.areaPoints` by raw array index `idx`, silently misaligning/dropping points if series bucket counts diverge.
      - **Global Overflow:** Most Bullet/Dumbbell/Radar/Ranked selectors silently apply `.slice(0, 5)` or `.slice(0, 6)` with no overflow indicator.

### A.5 Website Studio & Public Intake
14. **`handleConvertSubmissionToErp` Misroutes `medical_clinic` & Falls Back 10 Verticals to Gym `leads`**
    - **Files:** `src/components/screens/website/WebsiteStudioWorkspace.tsx:835-1132`, `src/lib/supabase/services/websiteService.ts:1153-1189`, `src/components/screens/website/WebsiteProjectTalentSignupPanel.tsx:165`
    - **Verified Facts:**
      - `medical_clinic` (`WebsiteStudioWorkspace.tsx:893`) converts submissions into Salon `salon_clients` (`addMember`) + `appointment_service` `Appointment` (`createAppointment`) instead of clinic `medicalPatients` / consultations.
      - `trading_commercial`, `freelance_solo`, `rental_booking`, `legal_accounting`, `real_estate`, `auto_garage`, `manufacturing_production`, `construction_contractor`, `logistics_delivery`, and `agriculture_farming` all fall into the `else` fallback (`lines 1117-1132`), calling Gym `addLead` (`registration_leads` with `plans[0]`), even though `websiteService.buildErpConversionTarget` (`websiteService.ts:1153-1189`) assigns `linkType: 'rental_booking'` or `'commercial_doc'` — producing broken `convertedLinkType`/`convertedLinkId` pairs.
      - `project_milestone` (`lines 1086-1116`) only converts `signupType === 'talent' || sub.kind === 'callback'` -> `addPmTalent` with hardcoded dummy CCP `'0000000000'`/`'00'`; client/quote inquiries fall through to Gym `addLead`.
      - `WebsiteProjectTalentSignupPanel.tsx:165` creates talents directly with `status: 'active'`, bypassing `'in_review'` vetting and duplicate checks.

15. **Website Catalog Builder Omits Native Domain Catalogs & Bypasses Offline Sync Queue**
    - **Files:** `src/lib/supabase/services/websiteService.ts:233-546`
    - **Verified Fact:** `real_estate` pushes `rentableUnits` (`sourceTable: 'rentable_units'`) instead of `realEstateProperties`; `legal_accounting`, `auto_garage`, `manufacturing_production`, and `logistics_delivery` push generic `services`/`products` with no support for `legalMatters`, `agriCropCycles`, or `contractorProjects` packages. Furthermore, `websiteService.ts` maintains standalone `localStorage` caches (`atrium_websites_cache_v1`, `atrium_site_submissions_cache_v1`) and posts via `/api/sites/sync-public` instead of participating in `offlineQueue`.

### A.6 Cross-Cutting Operational Engines (Tasks, Reminders, Unified Invoicing/Payments, SCF Accounting, Staff & Payroll, VerticalClients, WMS, Rewards)
16. **Tasks & Daily Routines (`TasksWorkspace.tsx`, `tasksService.ts`) Missing Auditor Guards, Branch Scoping & Offline Queue**
    - **Files:** `src/components/screens/tasks/TasksWorkspace.tsx:680-898, 1614-1643, 1958-2271`, `src/lib/supabase/services/tasksService.ts:57, 240-285, 298-368`
    - **Verified Facts:**
      - `TasksWorkspace.tsx` never imports or checks `useIsReadOnlyAuditor()`: read-only auditors can mutate task status, block/complete tasks, toggle checklists, delete tasks, claim pool tasks, create/delete routine templates, bulk-reassign/delete, and toggle automation rules + kill-switches.
      - `tasksService.ts` persists primarily to `localStorage` (`atrium_tasks_cache_v1`) and filters by `businessId` (`line 299`) rather than `branchId` (branch switching does not isolate tasks per branch). `mirrorTaskToSupabase` (`lines 240-285`) only upserts the `tasks` header row when `isTasksModuleEnabled(task.accountId)` is true — omitting `teams`, `task_assignees`, `task_checklist_items`, `task_comments`, `task_saved_filters`, and `automation_rules`, and bypassing `syncCoordinator`/offline queue.

17. **Reminder Engine (`ReminderEngineWorkspace.tsx`, `reminderService.ts`, `store.ts`) Bypasses Role Capabilities & Branch Isolation**
    - **Files:** `src/components/common/reminders/ReminderEngineWorkspace.tsx:126, 146-170, 252`, `src/lib/supabase/services/reminderService.ts:105-139`, `src/services/store.ts:42322, 42681`
    - **Verified Facts:**
      - `ReminderEngineWorkspace.tsx:126` and `store.ts:42322, 42681` call `resolveCategoryCapabilities(..., 'owner', ...)` with hardcoded `'owner'`, bypassing role-specific module disables.
      - `reminderService.fetchRules` and `fetchDeliveryLogs` (`reminderService.ts:105-139`) query strictly by `business_id` without branch filtering.
      - Only `/api/email/availability` is checked (`ReminderEngineWorkspace.tsx:146-170`); WhatsApp reminders remain `'scheduled'` (`store.ts:42561-42564`) and rely on manual `window.open(item.waUrl, '_blank')` click-to-WhatsApp dispatch.

18. **Unified Invoicing & Payments (`UnifiedInvoiceComposerModal.tsx`, `UnifiedPaymentModal.tsx`, `UnifiedPaymentsLedgerPanel.tsx`)**
    - **Files:** `src/components/common/invoicing/UnifiedInvoiceComposerModal.tsx:259, 307, 361-371, 779, 845`, `src/components/common/invoicing/UnifiedPaymentModal.tsx:139-195`, `src/components/common/invoicing/UnifiedPaymentsLedgerPanel.tsx:46, 71-103`
    - **Verified Facts:**
      - `UnifiedInvoiceComposerModal.tsx:361-371` (`promoSourceByCategory`) only maps 7 categories, defaulting all others to `'trading_doc'`; in edit mode (`editingDraft` truthy), promotion evaluation/redemption and "Issue & Number" are suppressed.
      - **Zero-Cash Rewards Settlement Desync (`UnifiedPaymentModal.tsx:139-195`):** When `netCashToCollectDzd === 0` (100% paid via Rewards/Avoir), the modal calls `reserveRewardRedemption` + `commitRewardRedemption` and closes via toast **without** calling `recordUnifiedPayment` or `onRecorded(payment)` — leaving `unifiedDocuments.paidCentimes`/`balanceDueCentimes` and vertical invoice statuses unpaid unless updated separately.
      - `UnifiedPaymentsLedgerPanel.tsx:46, 71-103` silently truncates rows via `.slice(0, 12)` and exposes Deposit / Clear / Bounce cheque actions without checking `useIsReadOnlyAuditor()`.

19. **SCF Accounting (`scfAccountingEngine.ts`, `scfAccountingService.ts`) POS/Purchase Posting & Branch Scope Mismatches**
    - **Files:** `src/lib/supabase/services/scfAccountingService.ts:143, 160, 182`, `src/utils/scfAccountingEngine.ts:649-697, 748-806`
    - **Verified Facts:**
      - `scfAccountingService.fetchJournalEntries` filters strictly by `branch_id` (`line 182`), whereas `fetchAccounts` (`line 143`) and `fetchPeriods` (`line 160`) scope by `business_id`.
      - `buildPostingForPosSale` (`scfAccountingEngine.ts:748-806`) hardcodes `currency: 'DZD'`, posts all POS revenue to `700000` (even service lines), and emits no COGS (`600`/`300`) entries. `buildPostingForPurchaseReceipt` (`lines 649-697`) debits `600000` + `445600` directly rather than stock accounts `300`/`380`.

20. **Staff, Payroll & Attendance (`useStaffFoundation.ts`, `StaffModal.tsx`, `staffService.ts`, `StaffPayrollSubView.tsx`)**
    - **Files:** `src/components/common/staff/useStaffFoundation.ts:244-250`, `src/components/modals/StaffModal.tsx:303, 326-332, 613`, `src/lib/supabase/services/staffService.ts:330`, `src/components/common/staff/StaffPayrollSubView.tsx:66-585`
    - **Verified Facts:**
      - `useStaffFoundation.ts:244-250` keeps staff lacking `facilityId` visible in all branches (`if (s.facilityId && currentBranchId)`), while `StaffModal.tsx:303` omits `branchId` unless `activeBranches.length > 1 && (selectedRoleDef?.isBranchScoped || staffToEdit?.branchId)`.
      - `StaffModal.tsx:326-332, 613` restricts `chairOrStudio`, `serviceCommissionRate`, and `retailCommissionRate` inputs exclusively to `canonicalCategory === 'appointment_service'`.
      - `staffService.upsertSalaryAdvance` (`line 330`) forces `'deducted'` back to `'pending'` + `deducted_in_period: null` on standard upserts.
      - `StaffPayrollSubView.tsx` has zero `useIsReadOnlyAuditor()` guards on Calculate, Adjustment Run, Approve/Lock, Close & Pay, Mark Slip Paid, New Advance, or Waive Advance buttons.

21. **WMS (`WmsWorkspace.tsx`) & Rewards (`rewardsService.ts`) Gaps**
    - **Files:** `src/components/common/wms/WmsWorkspace.tsx:253-535`, `src/lib/supabase/services/rewardsService.ts:323-337, 463`
    - **Verified Facts:**
      - `WmsWorkspace.tsx` omits `useIsReadOnlyAuditor()`, allowing auditors to alter `setWmsNegativeStockPolicy` (`line 258`), create lots, run FEFO stock consumption, and toggle quarantine/recall/release (`lines 292-531`).
      - `rewardsService.fetchAllRewardsData` (`lines 323-337`) catches per-table Supabase errors with `console.warn` and returns `[]`, masking RLS/missing-table errors; `upsertPolicy` conflicts only on `'id'` (`line 463`).

22. **VerticalClients (`VerticalClientsWorkspace.tsx`, `verticalClientsService.ts`) Cache & Local-State Isolation**
    - **Files:** `src/components/common/clients/VerticalClientsWorkspace.tsx:409-591`, `src/lib/supabase/services/verticalClientsService.ts:417-425`
    - **Verified Facts:**
      - `verticalClientsService.fetchClients` (`lines 417-425`) only overwrites `localStorage` (`atrium_vertical_clients_v1`) when `mapped.length > 0`, retaining stale/deleted clients whenever Supabase returns 0 rows.
      - `VerticalClientsWorkspace.tsx` manages `clients` inside local component `useState` instead of global Zustand state, so cross-screen selectors remain stale unless explicit callbacks (`onClientSaved`/`onClientDeleted`) are wired by each vertical wrapper.

### A.7 Sync Coordinator, Schema Registry, Offline Queue, Mappers & Store Switchers
23. **Split Staff Registry (`schemaRegistry.ts` vs `syncCoordinator.ts` vs `offlineQueue.ts`) & Unlisted `agri_staff`**
    - **Files:** `src/lib/supabase/schemaRegistry.ts:35-47`, `src/lib/supabase/syncCoordinator.ts:326-580`, `src/lib/supabase/offlineQueue.ts:390`
    - **Verified Fact:** `CATEGORY_TABLE_MAP` (`syncCoordinator.ts`) and `TABLE_REPLAY_PRIORITY` (`offlineQueue.ts`) register 14 vertical-isolated `*_staff` tables (`medical_staff`, `garage_staff`, `re_staff`, `legal_staff`, `logistics_staff`, `btp_staff`, `agri_staff`, etc.), whereas `staffService.ts` exclusively reads/writes shared `staff`. `schemaRegistry.ts:35-47` lists 13 reserved vertical staff tables in `DOCUMENTED_RESERVED_TABLES` **but omits `agri_staff`**.

24. **Hydration Non-Empty Preservation & Sync Bypass Paths (`store.ts`, `syncCoordinator.ts`, `offlineQueue.ts`)**
    - **Files:** `src/services/store.ts:5568-5635, 7175-7360`, `src/lib/supabase/syncCoordinator.ts:901-1575`, `src/lib/supabase/offlineQueue.ts:100-1245`
    - **Verified Facts:**
      - `switchFacilityAction` (`store.ts:5568-5635`) fires `evictInactiveBranchesFromCategoryMemory(targetBranchId)` and triggers `syncWithSupabaseAction()` in the background only when `prevBranchId !== targetBranchId` (skipping re-sync if a cross-business switch happens without a branch ID change or if unawaited hydration races UI reads).
      - In `syncWithSupabaseAction` (`store.ts:7175-7360`), tables such as `businesses`, `branches`, `staff`, `business_configs`, `category_formules`, `category_promotions`, `promotion_redemptions`, `unified_documents`, `unified_payments`, and `scf_chart_of_accounts` only overwrite in-memory slices when `fetched.length > 0`, leaving stale local/demo rows intact when remote tables are legitimately emptied on another device.
      - Services outside `syncCoordinator` (`tasksService.ts`, `verticalClientsService.ts`, `websiteService.ts`) read/write standalone `localStorage` caches and call `.from(...)` directly without enqueuing into `atrium_offline_mutation_queue_v1`.


---

## Part B — 14 Business Categories

### 1. `pos_inventory` (Restaurant & POS Retail)

#### 1.1 Screen & Role Access Matrix
- **Configured Screens (`src/utils/categoryScreens.ts:185-260`):** `home` (`PosDashboardView`), `shop` (`PosRegisterView` / `BoutiqueWorkspace`), `registrations` (`PosOrdersView`), `clients` (`PosClientsView`), `scheduler` (`PosInventoryView`), `finance` (`PosFinanceView`), `staff` (`PosStaffView`), `history` (`PosHistoryView`), plus common `tasks`, `website`, `bi_reports`, `preferences`.
- **Configured Roles (`src/utils/roleCatalog.ts:405-560`):** `owner`, `branch_manager`, `shift_supervisor`, `cashier`, `waiter`, `kitchen`, `stock_clerk`, `accountant`, `central_buyer`, `hq_controller`.
- **Critical Verified Matrix & Routing Failures:**
  1. **`kitchen` Role Locked Out of KDS (`roleCatalog.ts:461` vs `PosOrdersView.tsx` vs `PosRegisterView.tsx:945`):** `kitchen` has `allowedScreens: ['home', 'registrations', 'preferences']` (missing `'shop'`). However, `PosOrdersView` (`registrations`) only has 4 tabs (`sales`, `parked`, `carnet`, `optical`) and renders **no KDS panel**; the KDS & Floor Tables UI (`PosTablesKdsPanel`) lives exclusively inside `PosRegisterView` (`shop` -> `tables_kds` tab). Kitchen staff therefore cannot reach KDS at all, while on `registrations` they are exposed to full Sales Ledger (`PosOrdersView.tsx:242-350`), Parked Orders, Carnet credit ledger, and Optical Rx tabs.
  2. **Dead Barcode Scan Route `'register'` (`src/App.tsx:1292, 2160`):** ScanBus routes `pos_inventory` barcode scans to `setScreen('register')`, which falls into `renderRestrictedFallback()` because `App.tsx` renders POS register under `'shop'`, never `'register'`.
  3. **Missing `useIsReadOnlyAuditor()` Guards on `registrations`, `clients`, and `shop` Tables/KDS:** Unlike `PosDashboardView`, `PosHistoryView`, `PosFinanceView`, and `PosStockMovementsPanel`, `PosOrdersView.tsx` never checks `useIsReadOnlyAuditor()`. An `hq_controller` (who has `'registrations'` at `roleCatalog.ts:543`) sees active row **Delete**, **Bulk Delete**, **Refund**, **Void (PIN)**, **Issue Official Invoice**, **Record Split/Deferred Payment**, and active **Carnet / Optical** mutation triggers (`PosOrdersView.tsx:1008-1121, 1228, 1346, 1424, 1484-1497`; `PosCarnetOpticalPanel.tsx:211-555`). `PosClientsView.tsx` and `PosTablesKdsPanel.tsx:160-168, 430-437, 470-484` similarly lack `useIsReadOnlyAuditor()`.
  4. **Local Sub-Role Switcher Discrepancy (`PosRegisterView.tsx:198, 1269-1288` vs `store.ts:37331`):** `setActivePosSubRole` updates `globalState.activePosSubRole` directly without `assertCanMutate()` and can mismatch `activePosRole` (`PosRegisterView.tsx:198` checks `activePosRole` for Cash Drawer visibility whereas `boutiqueRbac.ts:138-139` checks `role === 'waiter' || activePosSubRole === 'waiter'`).

#### 1.2 Button / Action & CRUD Audit
- **Register & Caisse (`PosRegisterView.tsx`, `BoutiqueWorkspace.tsx`, `PosVariantModifierModal.tsx`, `PosSplitTipModal.tsx`):**
  - Variant/modifier modal (`PosVariantModifierModal.tsx:140-200`) computes unit price + modifiers delta and line weight (`isWeighted`), **but allows selecting/adding out-of-stock variants without consulting `allowNegativeStock`** (`line 142` checks only `effectiveQty <= 0`, leaving out-of-stock enforcement solely on parent cart helpers).
  - **Hold / Park vs Recall Mismatch (`BoutiqueWorkspace.tsx:1017-1115` vs `PosOrdersView.tsx:1295-1315`):** `parkOrder` (`store.ts:18124`) snapshots prices/items without stock reservation, and recalling in `BoutiqueWorkspace.tsx:1101` falls back to `stockQuantity: 99` if a product is missing from the filtered grid. Clicking **Resume** inside `PosOrdersView.tsx:1299` calls `resumeParkedOrder(po.id)` (which deletes the parked order in store/DB at `store.ts:18174-18211`) and navigates to `'shop'` **without injecting the recalled line items into `BoutiqueWorkspace` state**, silently discarding the cart!
  - **Split-Bill & Tax Double-Add Risk (`posDepth.ts:349-353` vs `store.ts:14272`):** `processSale` receives `taxIncluded: true` (`BoutiqueWorkspace.tsx:1304`, `PosRegisterView.tsx:860`), skipping `+ taxAmount` in `totalAmount`, whereas `computeSplitBillShares` (`posDepth.ts:349-353`) computes `subtotalDzd - discountDzd + taxDzd + tipDzd + deliveryFeeDzd`.
- **Tables & KDS (`PosTablesKdsPanel.tsx:160-484`, `store.ts:22140-22710`):**
  - `Void` action (`PosTablesKdsPanel.tsx:470-484`) opens `PinVerificationModal` without pre-checking `canPerformPosActionBySubRole(activeSubRole, 'void_order')`, unlike `canAdvanceKds`/`canTransfer`/`canSettle`.
- **Orders, Refunds, Carnet & Optical (`PosOrdersView.tsx`, `PosCarnetOpticalPanel.tsx`, `PosClientsView.tsx`):**
  - Partial/full refunds use `clampPartialRefundItems` (`step6Persistence.ts:444-505`), which tracks already-refunded quantities solely via string matching `m.reason.includes('Refund #' + shortId)` on `stockMovements` — any custom/edited reason or archived movement breaks over-refund clamping.
- **Inventory & Movements (`PosInventoryView.tsx`, `PosStockMovementsPanel.tsx`):**
  - Product add/edit/delete works locally via `addProduct`/`updateProduct`/`deleteProduct` (`store.ts:15260-15320, 24304`), and `PosInventoryView.tsx:100` derives `isStaff = !perms.canManageCatalogue`, blocking `stock_clerk`/`cashier` while allowing `central_buyer`/`branch_manager`/`owner`.

#### 1.3 Closed-Circle Data & Cross-Screen Sync Audit
1. **Cross-Branch Sale Leak (`PosOrdersView.tsx:257-259`, `PosFinanceView.tsx:242-244` vs `store.ts:38038-38042`):** Both `PosOrdersView` and `PosFinanceView` filter sales using `s.facilityId === currentBranch.id || s.id.startsWith('sale_pos_')`. Because `processSale` prefixes generated IDs with `sale_pos_`, sales from **every branch leak** into other branches' Orders and Cash/Drawer live totals, while `closePosCashSessionAndIssueZReport` (`store.ts:38038-38042`) scopes strictly by `facilityId`/`branchId` — creating systematic Z-Report vs live Finance mismatches.
2. **Cash Refunds Hardcoded to `0` (`PosFinanceView.tsx:272` & `store.ts:38055`):** Both live drawer cash calculations and Z-Report closing pass `cashRefundsCentimes: 0` into `computeDrawerExpectedCentimes`, ignoring cash refunds (`refundSale` / `voidPosSaleWithPin`) and creating false negative drawer cash variances at Z-close.
3. **Offline Failures Dropped Without Queueing (`store.ts:14614, 15279, 18143, 18184, 22487, 22570, 22684`):**
   - `parkOrder` / `resumeParkedOrder` / `updateProduct` / `addProduct` catch and ignore errors (`upsert` inside `posService` uses `syncCoordinator`, except `voidPosSaleWithPin` / `voidPosKitchenOrder` / `settlePosKitchenOrder` floor-table frees do **not** call `posService.upsertFloorTable` on settle/void, leaving remote floor tables stuck as `occupied` after KDS settle or void).
   - `voidPosSaleWithPin` (`store.ts:22570`) neither reverses SCF accounting (`postScfDraftOrQueueFailure`) nor reverses `carnet_dettes` credit ledger entries when voiding a `Credit` sale.
   - `pos_receipt_configs` has `upsertReceiptConfig` (`posService.ts:392`) but **zero `fetchReceiptConfig` call** in `store.ts`, so receipt headers/NIF/footers edited on Register never sync down to other devices.

#### 1.4 Settings & Module Configuration Audit
- **Settings Keys (`SettingsBusinessFiscalTab.tsx:1488-1555`, `businessConfig.ts:128-130`):**
  - `openingCashFloatDzd` -> **Wired** in `PosFinanceView.tsx:162-184` (seeds `openingFloatInput` when no open session exists).
  - `lowStockThreshold` -> **Wired** in `PosInventoryView.tsx:96-165` and `BoutiqueWorkspace.tsx:328` / `BoutiqueCaissePanel.tsx:236`.
  - `allowNegativeStock` -> **Wired** in `BoutiqueWorkspace.tsx:321-323`, `BoutiqueCaissePanel.tsx:229-231`, `ArticlesCatalogPanel.tsx:47-81` (missing in `PosVariantModifierModal.tsx`).
  - `defaultCarnetCreditLimitDzd` -> Present in `SettingsBusinessFiscalTab.tsx:1509` (check customer credit cap enforcement in `PosCarnetOpticalPanel` — limit enforcement relies on customer/carnet UI checks).
- **Module Pack Gates Completely Ignored (`src/utils/categoryCapabilities.ts:609-636`):**
  - Vertical packs `table_floor_plan` (`defaultEnabled: false`), `kitchen_display` (`defaultEnabled: false`), `optical_prescriptions` (`defaultEnabled: false`), and `carnet_dettes` (`defaultEnabled: true`), plus core modules (`pos_register`, `cash_sessions`, `inventory_stock`, `z_reports`), are declared in `categoryCapabilities.ts`, **but `grep` across `src/components/screens/pos/` confirms ZERO calls to `isModuleEnabled`**. `PosRegisterView.tsx:945` exposes `tables_kds` solely on `perms.canViewTablesKds`, and `PosOrdersView.tsx` always exposes `carnet` and `optical` tabs regardless of branch module toggles.

#### 1.5 Supabase Schema, FK, RPC & Sync Mismatches (`final_supabase_schema.md` vs `posService.ts` & `store.ts`)
1. **7 Tables Queried/Written by `posService.ts` & `store.ts` DO NOT EXIST in `final_supabase_schema.md`:**
   - `pos_cash_sessions` (`posService.ts:426`)
   - `pos_cash_movements` (`posService.ts:510`)
   - `pos_z_reports` (`posService.ts:588`)
   - `pos_floor_tables` (`posService.ts:764`)
   - `pos_kitchen_orders` (`posService.ts:829`)
   - `pos_customer_credit_entries` (`posService.ts:977`)
   - `pos_optical_prescriptions` (`posService.ts:1050`)
2. **3 RPCs Called by `posService.ts` DO NOT EXIST in `final_supabase_schema.md`:**
   - `pos_refund_with_stock` (`posService.ts:728`)
   - `pos_undo_refund_with_stock` (`posService.ts:749`)
   - `pos_void_kitchen_or_sale_order` (`posService.ts:962`)
3. **1 Existing RPC (`pos_process_sale`) With Severe Payload/Feature Mismatch (`final_supabase_schema.md` vs `posService.ts:261-278`):**
   - `pos_process_sale` only takes 9 args (`p_branch_id, p_receipt_number, p_payment_method, p_items, p_customer_id, p_customer_name, p_discount_amount, p_notes, p_device_id`), sets `v_total := GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0))` (ignoring tax, tip, delivery fee, split payment lines, order channel, table ID, and variant stock), and `posService.createSale` passes a non-sequential `POS-${Date.now().slice(-6)}` receipt number instead of `sequenceService`.
4. **Column Drift on Existing `pos_*` Tables (`final_supabase_schema.md` vs `posService.ts:75-96, 176-186, 397-405`):**
   - `pos_products` schema (`23 cols`) lacks `variants`, `modifier_groups`, `recipe_bom`, `is_weighted`, `plu_code`, `unit`, `expiry_date`, and `version` queried/written by `POS_PRODUCT_EXT_SELECT` & `upsertProduct`. Notice `upsertProduct` (`line 176`) still sends these missing columns unless a prior `fetchProducts` caught a `42703`/`PGRST204` error!
   - `pos_sales` schema (`21 cols`) lacks `tip_centimes`, `order_channel`, `table_id`, `table_label`, `delivery_address`, `delivery_courier`, `delivery_fee_centimes`, `void_reason`, `void_pin_verified`, `voided_at`, `voided_by_staff_id`, and `version`.
   - `pos_parked_orders` (`17 cols`) & `pos_stock_movements` (`18 cols`) & `pos_receipt_configs` (`16 cols`) all lack `version`, yet `upsertParkedOrder` and `upsertReceiptConfig` pass `expectedVersion`. `pos_receipt_configs` also lacks `sub_header`, `address`, `phone`, `show_cashier`, and `show_barcode`, so those fields edited in UI are silently dropped on save.

### 2. `trading_commercial` (Commercial Trading & Wholesale)

#### 2.1 Screen & Role Access Matrix
- **Configured Screens (`src/utils/categoryScreens.ts:432-479`):** `trading_dashboard` (`TradingDashboardView`), `trading_sales` (`TradingSalesView` with tabs `caisse`, `documents`, `rounds`, `receivables`), `trading_purchases` (`TradingPurchasesView`), `trading_inventory` (`TradingInventoryView` with `stock_state`, `vouchers`, `wms`), `trading_directory` (`TradingDirectoryView`), `trading_catalog` (`TradingCatalogView`), `staff` (`TradingStaffView` + `TradingRepCommissionsPanel`), plus common `history`, `tasks`, `website`, `bi_reports`, `preferences`.
- **Configured Roles (`src/utils/roleCatalog.ts:968-1102`):** `gerant`, `commercial`, `magasinier`, `directeur_commercial`, `responsable_depot`, `comptable_daf`, `branch_depot_manager`, `purchasing_import_director`, `credit_controller` (`isReadOnlyAuditor: true`).
- **Critical Verified Matrix & RBAC Failures:**
  1. **`TradingDirectoryView.tsx` Missing `useIsReadOnlyAuditor()` (`TradingDirectoryView.tsx:427-458, 840-945, 1024-1050`):** `credit_controller` (`isReadOnlyAuditor: true`, `roleCatalog.ts:1094`) has `allowedScreens: ['home', 'trading_directory', 'trading_sales', 'history', 'bi_reports', 'preferences']`. `TradingDirectoryView` never checks `useIsReadOnlyAuditor()`, exposing active **Edit**, **Delete**, **Bulk Delete**, and **Nouveau Document** (`setComposerOpen(true)`) buttons on B2B Clients & Suppliers to the read-only auditor.
  2. **`TradingInventoryView.tsx` & `TradingPurchasesView.tsx` Missing Role Mutation Guards:** Neither view checks `useIsReadOnlyAuditor()` or operational role permissions. Consequently `commercial` (who has `'trading_inventory'` at `roleCatalog.ts:1000` for stock lookup) gets active **Nouveau Bon de Mouvement** (`TradingInventoryView.tsx:664`) and **Nouveau Dépôt** (`line 670`) actions; likewise `comptable_daf` (who has `'trading_purchases'` at `roleCatalog.ts:1055`) gets active **Créer Bon de Commande Achat (PO)** (`TradingPurchasesView.tsx:569`) and **Réceptionner à quai** (`line 514`) stock-increment buttons.
  3. **`TradingRepCommissionsPanel.tsx` Unprotected Inside `TradingStaffView.tsx` (`TradingStaffView.tsx:126`, `TradingRepCommissionsPanel.tsx:183-204`):** `responsable_depot` (`roleCatalog.ts:1038`) has `allowedScreens` including `'staff'` (`canCreateStaff: false`). While `StandardStaffScreen` hides staff creation, `TradingRepCommissionsPanel` has zero role/auditor check and exposes **Record Commission** and **Post to Payroll** to any viewer of `'staff'`.

#### 2.2 Button / Action & CRUD Audit
- **Sales Documents & Rounds (`TradingSalesView.tsx`, `CommercialDocComposerModal.tsx`):**
  - Supports Devis, Commande, BL, Facture, Avoir CRUD, partial conversion (`convertCommercialDocPartial`), Unified Invoicing (`issueUnifiedDocument`), delivery round creation/reconciliation, and email/WhatsApp dispatch.
  - **Non-Sequential Client Doc Numbering (`store.ts:35392, 35546`, `TradingPurchasesView.tsx:277`):** `convertCommercialDoc`, `convertCommercialDocPartial`, and `handleCreatePo` generate `BL/FAC/BC/PO-${year}-${array.length + 1}` instead of `allocateDocumentNumberAction` / `sequenceService`, creating duplicate `doc_number` collisions across branches/devices or after deletions (whereas `receivePurchaseDoc` at `store.ts:35743` properly calls `allocateDocumentNumberAction`).
- **Purchases (`TradingPurchasesView.tsx:64, 587`):**
  - Renders a `facture_fournisseur` tab, **but no UI action/modal exists to create a supplier bill (`facture_fournisseur`)** — `handleCreatePo` hardcodes `type: 'po'` (`line 291`) and `receivePurchaseDoc` creates `type: 'br'` (`store.ts:35753`).
- **Catalog & Price Lists (`TradingCatalogView.tsx`):**
  - Enforces `perms.canManageCatalogue` cleanly on `primaryAction`, row `Edit`/`Delete`, and Price Lists (`TradingCatalogView.tsx:571, 600, 677, 890`).

#### 2.3 Closed-Circle Data & Cross-Screen Sync Audit
1. **Triple Remote Writes & Duplicate Docs on Conversion (`store.ts:35422-35426, 35587-35593`):** `convertCommercialDoc` and `convertCommercialDocPartial` execute **both** the server RPC (`trading_convert_commercial_doc` / `trading_convert_commercial_doc_partial`) **and** two `upsertCommercialDoc(newDoc)` + `upsertCommercialDoc(updatedSource)` mutations concurrently. Because the server RPC inserts its own server-generated `uuid` while the client upserts `cdoc_${Date.now()}`, every online conversion creates **duplicate converted rows** in Supabase.
2. **Stock Voucher Triple Write (`store.ts:35982-35989`):** `createStockVoucher` fires `executeStockVoucherAtomic` RPC **plus** `upsertStockVoucher` and `upsertProduct` concurrently for every touched product.
3. **Outbound Sales (`bl` / `facture`) Never Decrement Stock & `deleteCommercialDoc` Has No Reversal (`store.ts:34987-35340`):** While `receivePurchaseDoc` (`store.ts:35791`) increments `products` stock and writes an `entree` voucher, issuing/validating/converting a **BL** or **Facture** in `createCommercialDoc` / `convertCommercialDoc` never decrements `products.stockQuantity` / `depotStockMap` nor generates a `sortie` voucher. Similarly, `deleteCommercialDoc` (`store.ts:35306`) removes the doc locally/remotely without reversing reward events (`reverseRewardEventsForSource`) or recalculating `b2bClients.outstandingBalance`.

#### 2.4 Settings & Module Configuration Audit
- **Settings Keys (`SettingsBusinessFiscalTab.tsx:1548, 1739-1749`):**
  - `defaultNetDays` -> **Wired** in `CommercialDocComposerModal.tsx:101`, `B2bEntityModal.tsx:63`, and `TradingPurchasesView.tsx:95`.
  - `requireLegalIdsOnFacture` -> **Wired** in `store.ts:35350, 35478` (blocks Facture conversion when client or company RC/NIF is missing).
  - `allowNegativeStock` -> **Wired** in `BoutiqueCaissePanel.tsx:229`, **but not checked** in `CommercialDocComposerModal.tsx` when creating BLs/Factures.
- **Module Pack Gates Ignored (`categoryCapabilities.ts:731-752`):**
  - Vertical packs `b2b_credit_control` (`defaultEnabled: true`), `cheques_traites` (`defaultEnabled: true`), and `driver_rounds` (`defaultEnabled: false`) have **zero `isModuleEnabled` checks** across `src/components/screens/trading/` (`TradingSalesView.tsx:235` exposes `rounds` unconditionally).
  - `TradingInventoryView.tsx:690` gates the `WMS / FEFO` tab on `isPhase2_5Enabled()` instead of `isModuleEnabled('wms_inventory')`.

#### 2.5 Supabase Schema, FK, RPC & Sync Mismatches (`final_supabase_schema.md` vs `tradingService.ts`)
1. **3 Tables Queried/Written by `tradingService.ts` & `store.ts:8589-8605` DO NOT EXIST in `final_supabase_schema.md`:**
   - `trading_price_lists` (`tradingService.ts:950`)
   - `trading_delivery_rounds` (`tradingService.ts:1009`)
   - `trading_rep_commissions` (`tradingService.ts:1073`)
2. **3 RPCs Called by `tradingService.ts` DO NOT EXIST in `final_supabase_schema.md`:**
   - `trading_convert_commercial_doc_partial` (`tradingService.ts:1138`)
   - `trading_execute_stock_voucher` (`tradingService.ts:1164`)
   - `trading_release_guarantee_retention` (`tradingService.ts:1204`)
   *(Only `trading_convert_commercial_doc` exists in `final_supabase_schema.md`.)*
3. **Column Drift on Existing `trading_*` Tables (`final_supabase_schema.md` vs `tradingService.ts`):**
   - `trading_b2b_clients`: schema lacks `price_tier`, `crm_party_id`, `version` (`tradingService.ts:459, 497-498, 522`).
   - `trading_products`: schema has `depot_id` only, lacking `depot_stock_map` and `version` (`tradingService.ts:619, 657, 661`).
   - `trading_commercial_docs`: schema lacks `credit_override_by_staff_id`, `credit_override_by_name`, `credit_override_reason`, `credit_override_at`, `guarantee_retention_percent`, `guarantee_retention_centimes`, `guarantee_retention_status`, `guarantee_released_centimes`, `guarantee_released_at`, `rep_staff_id`, `rep_name`, and `version` (`tradingService.ts:683, 730-743, 775`).
   - `trading_warehouses`, `trading_b2b_suppliers`, `trading_purchase_docs`, `trading_stock_vouchers`: all lack `version`, yet `tradingService.ts` selects `version` and passes `expectedVersion` on every upsert.

### 3. `project_milestone` (Projects & Agency)

#### 3.1 Screen & Role Access Matrix
- **Configured Screens (`src/utils/categoryScreens.ts:229-335`, `routePermissions.ts:400-413`):** 14 PM routes (`pm_dir_dashboard`, `pm_dir_projects`, `pm_dir_new_project`, `pm_dir_approvals`, `pm_dir_reports`, `pm_cp_projects`, `pm_crea_kanban`, `pm_sup_missions`, `pm_rh_talents`, `pm_compta_payroll`, `pm_compta_ccp`, `pm_compta_expenses`, `pm_compta_receivables`, `pm_compta_stock`) plus `clients` (`ProjectClientsView`), `staff` (`ProjectStaffView`), `history` (`ProjectHistoryView`), `tasks`, `website`, `bi_reports`, `preferences`.
- **Configured Roles (`src/utils/roleCatalog.ts:549-703`):** `direction` (`isExecutive: true`), `chef_projet`, `crea`, `superviseur`, `rh`, `compta`, `account_director`, `cfo_auditor` (`isReadOnlyAuditor: true`).
- **Verified Matrix & RBAC Observations:**
  1. **Auditor Override & Unchecked Views:** `ProjectDirectionView.tsx:311-313` deliberately sets `canApproveInDirection = !isReadOnlyAuditor || isCfoAuditor`, allowing `cfo_auditor` (`isReadOnlyAuditor: true`, `roleCatalog.ts:683`) to approve/reject/override expenses and payroll batches, while `ProjectComptaView.tsx:155` and `CcpSlipModal.tsx:36` enforce read-only lock for `cfo_auditor`. However, `ProjectChefProjetView`, `ProjectGanttPanel`, `ProjectTimesheetsPanel`, `ProjectBillingPortalPanel`, `ProjectCreaView`, `ProjectSuperviseurView`, and `ProjectRhView` never import `useIsReadOnlyAuditor()` (only relying on `routePermissions.ts` not exposing those routes to `cfo_auditor`, except `ProjectRhView.tsx:149` which gates on `canAccessStaffScreen` rather than `pm_rh_talents`).
  2. **Non-Print Mode Tab Filtering (`ProjectChefProjetView.tsx:310-369`):** When `isNonPrintProjectPreset(...)` is true, `catalog` and `orders` tabs redirect back to `portfolio`, cleanly hiding print collateral tabs.

#### 3.2 Button / Action & CRUD Audit
- **Executive Portfolio & Approvals (`ProjectDirectionView.tsx`, `ProjectNewBriefModal.tsx`):** Brief creation uses `allocateDocumentNumber` for project reference; approvals enforce missing-receipt override reason (`>= 5` chars) via `canApprovePmExpense` (`store.ts:6209`).
- **Chef de Projet, Gantt, Timesheets & Billing (`ProjectChefProjetView.tsx`, `ProjectGanttPanel.tsx`, `ProjectTimesheetsPanel.tsx`, `ProjectBillingPortalPanel.tsx`):**
  - Print order allocation uses `allocateDocumentNumber('pm_bat', ..., 'BAT')` (`ProjectChefProjetView.tsx:662`); BAT sign-off blocks print-order release when `requireBatBeforePrint` is active (`ProjectChefProjetView.tsx:322`, `store.ts:32720`).
  - Partial milestone billing (`approvePmMilestonePartial`), prerequisite dependency checks (`dependsOnMilestoneId`), multi-currency FX (`EUR`/`USD`/`DZD`), Unified Document issuance/credit notes, and client portal review loop caps (`maxRevisionLoops`) are all wired to actions.
- **Roll Call, Field Expenses & CCP (`ProjectSuperviseurView.tsx`, `ProjectComptaView.tsx`, `ProjectRhView.tsx`):**
  - `closePmRollCall` (`store.ts:33683`) generates a random non-sequential batch number `PAY-YYYYMMDD-<2 digits>`.
  - `ProjectRhView.tsx` validates Algerian CCP (`validateCcpAccount`) and phone (`validateAlgerianPhone`) before creating talents.

#### 3.3 Closed-Circle Data & Cross-Screen Sync Audit
1. **Auto-Created Equipment Stock Never Synced to Supabase (`store.ts:33759-33801`):** Every `addPmExpense` call unconditionally creates a `PMEquipmentStock` record (`category: 'counter_desk'`, fallback detail `'Roadshow Ooredoo'`) regardless of expense category (even taxis/meals), pushes it into `globalState.pmEquipmentStock`, **and never calls `projectMilestoneService.upsertEquipmentStock(newStockItem)`** — so auto-generated equipment disappears after refresh.
2. **`pm_staff` & `pm_mission_staff` Dead Sync (`projectMilestoneService.ts:417, 1055`, `store.ts:8462-8540`):** `syncWithSupabase` fetches 14 `pm_*` slices (`store.ts:8462-8540`) but **never calls `fetchPmStaff` or `fetchMissionStaff`**, leaving those two tables completely unhydrated.
3. **CCP Slip ID Mismatch & Roll Call Undo Divergence (`store.ts:33854, 33910`, `projectMilestoneService.ts`):** `generatePmCcpSlipsForBatch` assigns `id: 'slip_${att.id}_${Date.now()}'` in local state while `projectMilestoneService.generateCcpBatchSlips` sends `id: 'slip-${att.id}'` to the nonexistent RPC `pm_generate_ccp_batch_slips_atomic`, and `undo` soft-deletes `slip-${a.id}` — causing local/remote ID divergence.
4. **Missing-Receipt Override Bypasses `pm_approve_disbursement` & Fails (`store.ts:6249-6255`):** When `!compliance.hasReceipt`, `approvePmExpenseAction` calls `upsertExpense(updated)` instead of `pm_approve_disbursement`, sending nonexistent columns (`missing_receipt_flagged`, `missing_receipt_override_reason`) that PostgREST rejects.

#### 3.4 Settings & Module Configuration Audit
- **Settings Keys (`SettingsBusinessFiscalTab.tsx:1558-1590`):**
  - `directionApprovalThresholdDzd` -> **Wired** in `ProjectDirectionView.tsx:315, 616, 641, 3135`.
  - `targetMarginPercent` -> **Wired** in `ProjectDirectionView.tsx:317, 947, 1300` and `ProjectNewBriefModal.tsx:86`.
  - `requireBatBeforePrint` -> **Wired** in `ProjectChefProjetView.tsx:319` and `store.ts:32722`.
- **Module Pack Gates Ignored (`categoryCapabilities.ts:639-660`):**
  - Vertical packs `posm_print`, `bat_proofing`, and `gantt_timeline` have **zero `isModuleEnabled(...)` calls** across `src/components/screens/project/`.

#### 3.5 Supabase Schema, FK, RPC & Sync Mismatches (`final_supabase_schema.md` vs `projectMilestoneService.ts`)
1. **2 Tables Used by `projectMilestoneService.ts` & `store.ts:8534-8540` DO NOT EXIST in `final_supabase_schema.md`:**
   - `pm_timesheets` (`projectMilestoneService.ts:fetchTimesheets`, `upsertTimesheet`, `deleteTimesheet`)
   - `pm_client_portal_reviews` (`projectMilestoneService.ts:fetchClientPortalReviews`)
2. **3 RPCs Called by `projectMilestoneService.ts` DO NOT EXIST in `final_supabase_schema.md`:**
   - `pm_approve_milestone_for_billing` (`projectMilestoneService.ts:705`)
   - `pm_generate_ccp_batch_slips_atomic` (`projectMilestoneService.ts:generateCcpBatchSlips`)
   - `pm_record_deliverable_review_with_limit` (`projectMilestoneService.ts:recordDeliverableReviewWithLimit`)
   *(Conversely, `pm_check_budget_burn` exists in `final_supabase_schema.md` but is never called.)*
3. **Column Drift on Existing `pm_*` Tables (`final_supabase_schema.md` vs `projectMilestoneService.ts`):**
   - `pm_projects` (`27 cols`): missing `currency`, `fx_rate_to_dzd`, `budget_alert_threshold_pct`, `is_non_print_preset`, `max_revision_loops`, and `version`.
   - `pm_milestones` (`17 cols`): missing `start_date`, `amount_dzd`, `billing_pct`, `approval_status`, `approved_pct`, `invoiced_amount_dzd`, `invoiced_document_id`, `depends_on_milestone_id`, and `version`.
   - `pm_bat_deliverables` (`28 cols`): missing `revision_count`, `max_revision_loops`, `client_portal_token`, `client_approved_at`, `client_approved_by_name`, `client_feedback`, and `deliverable_kind`.
   - `pm_expenses` (`27 cols`): missing `missing_receipt_flagged`, `missing_receipt_override_reason`, and `version` (causing `upsertExpense` to fail with `PGRST204` on save).
   - `pm_staff`, `pm_clients`, `pm_print_orders`, `pm_talents`, `pm_missions`, `pm_mission_staff`, `pm_attendances`, `pm_payroll_batches`, `pm_ccp_slips`, `pm_equipment_stock`: all lack `version`, yet `projectMilestoneService.ts` queries `version` and passes `expectedVersion`.

### 4. `freelance_solo` (Freelancers & Solo Practice)

#### 4.1 Screen & Role Access Matrix
- **Defined Roles (`roleCatalog.ts:905-967`):** `owner`, `subcontractor`, `external_accountant`, `lead_consultant`.
- **Category Screens (`categoryScreens.ts:403-431` & `App.tsx:1597-1628`):**
  - `dashboard` (`FreelanceDashboardView`), `members` (`FreelanceClientsView`), `scheduler` (`FreelanceDeliverablesView`, embedded `timetracker` / `translator` / `photo`), `shop` (`FreelanceInvoicesView`, embedded `proposals` / `taxes`), `staff` (`FreelanceStaffView`), `history` (`FreelanceHistoryView`), `tasks`, `website`, `bi_reports`, `preferences`, `settings`.
  - Plus `registrations` (`App.tsx:1606` routes to `<FreelanceInvoicesView initialTab="proposals" />`) and `finance` (`App.tsx:1609` routes to `<FreelanceInvoicesView initialTab="taxes" />`), and `products` (`App.tsx:1603` routes to `<FreelanceDeliverablesView initialTab="deliverables" />`).
- **Role / RBAC Gaps:**
  - **Working guards:** `FreelanceDashboardView.tsx:57-58`, `FreelanceClientsView.tsx:116`, `FreelanceInvoicesView.tsx:108-109`, and `FreelanceFinanceView.tsx:83` enforce `useIsReadOnlyAuditor()` (locking `external_accountant`) and `useCanAccessScreen('finance')` (hiding the Taxes/CASNOS/SCF tab from non-finance roles).
  - **`lead_consultant` Commercial Tab Bypass (`FreelanceInvoicesView.tsx:175-193, 1163-1186`):** `lead_consultant` (`roleCatalog.ts:961`) grants `'registrations'` (routing to `FreelanceInvoicesView` with `initialTab="proposals"`) while excluding `'shop'` (Invoices). However, `BeadTabs` (`FreelanceInvoicesView.tsx:1168-1174`) unconditionally renders `{ value: 'invoices' }` without checking `useCanAccessScreen('shop')`, allowing `lead_consultant` to click into Invoices and create, edit, send, share, or delete invoices.
  - **Missing Read-Only Auditor Guards (`useIsReadOnlyAuditor`):** `FreelanceProposalsView.tsx:31`, `FreelanceDeliverablesView.tsx:42`, and `FreelanceTimeTrackerView.tsx` do not call `useIsReadOnlyAuditor()`.
  - **`subcontractor` Unrestricted Access in `FreelanceDeliverablesView.tsx:165-180, 1081-1122`:** `subcontractor` (`roleCatalog.ts:934`) has `'scheduler'` and `'products'` access but `FreelanceDeliverablesView.tsx` never filters projects/deliverables by assigned collaborator or hides `addFreelanceProject`, `deleteFreelanceProject`, `deleteDeliverable`, `billTranslationEntry`, and `billPhotoShoot`.

#### 4.2 Button / Action & CRUD Audit
- **Invoice Numbering Bypasses (`store.ts:25949, 26722, 27259, 27413`):**
  - `billUnbilledHours` generates `INV-YYYY-<random 3 digits>` (`Math.floor(100 + Math.random() * 900)`), risking collisions and violating sequential fiscal numbering.
  - `generateRecurringFreelanceInvoice`, `billTranslationEntry` (`INV-TR-...`), and `billPhotoShoot` (`INV-PH-...`) compute string counts `(length + 1)` instead of invoking `allocateDocumentNumberAction`.
- **Hardcoded IBAN Placeholder (`store.ts:25986`):** `billUnbilledHours` sets `paymentDetails.ribOrIban` to a hardcoded `'002 00012 34567890 12'` string rather than reading business fiscal/bank settings.
- **Unbacked Client `shareToken` (`store.ts:25967, 26081`, `FreelanceInvoicesView.tsx:2414`):** `billUnbilledHours` and `createFreelanceInvoice` synthesize `share_${Date.now()}` locally, but `freelance_invoices` in `final_supabase_schema.md` has no `share_token` column and there is no public portal lookup route/RPC backed by `share_token`.
- **No-Rollup Deliverables Persistence (`freelanceService.ts:466`):** `FreelanceDeliverablesView.tsx` adds/updates deliverables via `freelance_projects.deliverables` JSONB (`upsertProject`), while `freelanceService.upsertDeliverable` (`freelance_deliverables`) is defined separately with no matching `fetchDeliverables` in hydration.

#### 4.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Client `lifetimeBilled` Remote Sync Drift (`store.ts:26007-26016, 26094-26098, 26252-26257, 26318-26327`):** `billUnbilledHours`, `createFreelanceInvoice`, `updateFreelanceInvoice`, and `deleteFreelanceInvoice` update `client.lifetimeBilled` in local Redux state, **but only call `freelanceService.upsertClient(...)` inside `undo`/`redo` handlers** — never on the forward mutation. Reloading from Supabase leaves `freelance_clients.lifetime_billed` permanently stale.
- **Translation & Photo Shoot Invoicing Partial Sync:** `billTranslationEntry` (`store.ts:27255-27300`) and `billPhotoShoot` (`store.ts:27409-27451`) delegate invoice creation to `createFreelanceInvoice` (inheriting the missing `upsertClient` sync) and issue parallel fire-and-forget `upsertTranslationRegister` / `upsertPhotoShoot` calls with `.catch(() => {})`, silently discarding DB write failures.
- **Unified Document & Payment Bridge (`store.ts:26842-26957`):** `createFreelanceUnifiedInvoice` and `recordFreelanceInvoicePayment` correctly link `crmPartyId`, create `UnifiedDocument` + `UnifiedPayment` records, and mark invoices `Paid`, though `createFreelanceInvoice` + `upsertInvoice` rollback relies on fire-and-forget sync promises.
- **Hydration Coverage (`store.ts:8217-8293`):** Fetches 12 `freelance_*` slices cleanly (`clients`, `projects`, `timeLogs`, `invoices`, `proposals`, `expenses`, `activeTimers`, `aeConfigs`, `contractTemplates`, `clientContracts`, `translationRegisters`, `photoShoots`), **excluding `freelance_services`, `freelance_staff`, and `freelance_deliverables`**.

#### 4.4 Settings & Module Configuration Audit (`SettingsBusinessFiscalTab.tsx:1658-1719`, `categoryCapabilities.ts:707-728`)
- **Numeric Settings (`categorySettings`):**
  - `defaultHourlyRate` -> **Wired** (`FreelanceClientsView.tsx:117` — fallback `3500`; `FreelanceTimeTrackerView.tsx:442` & `FreelanceFinanceView.tsx:117` — fallback `45`). *Note: conflicting default fallbacks (`3500` DZD vs `45` EUR/unit) between Clients and Tracker/Finance when unset.*
  - `taxReservePercent` -> **Wired** (`FreelanceFinanceView.tsx:115`).
  - `invoicePaymentTermsDays` -> **Wired** (`FreelanceInvoicesView.tsx:159`, `store.ts:25951, 26723, 27260, 27414`).
  - `eurToDzdRate` & `usdToDzdRate` -> **Wired** (`utils/freelanceDepth.ts:32-33`, `FreelanceInvoicesView.tsx:154`, `FreelanceFinanceView.tsx:121`).
  - `annualTurnoverCeilingDzd` -> **Wired** (`FreelanceDashboardView.tsx:149`, `FreelanceFinanceView.tsx:119`, `store.ts:27059`).
- **Module Pack Gates Ignored (`categoryCapabilities.ts:708-728`):**
  - Vertical packs `auto_entrepreneur_ceiling`, `sworn_translation_register`, and `photo_shoot_booking` have **zero `isModuleEnabled(...)` checks** anywhere in `src/components/screens/freelance/`. The Sworn Translator Register and Photo Shoot Booking tabs in `FreelanceDeliverablesView.tsx:1132-1137` and Auto-Entrepreneur KPIs remain permanently visible even when disabled.

#### 4.5 Supabase Schema, FK, RPC & Sync Mismatches (`final_supabase_schema.md` vs `freelanceService.ts`)
1. **5 Tables Used by `freelanceService.ts` & `store.ts:8254-8283` DO NOT EXIST in `final_supabase_schema.md`:**
   - `freelance_auto_entrepreneur_configs` (`freelanceService.ts:821, 856`)
   - `freelance_contract_templates` (`freelanceService.ts:871, 902`)
   - `freelance_client_contracts` (`freelanceService.ts:917, 958`)
   - `freelance_translation_registers` (`freelanceService.ts:973, 1015`)
   - `freelance_photo_shoots` (`freelanceService.ts:1030, 1072`)
2. **3 RPCs Called by `freelanceService.ts` DO NOT EXIST in `final_supabase_schema.md`:**
   - `upsert_freelance_active_timer` (`freelanceService.ts:773`)
   - `stop_freelance_active_timer` (`freelanceService.ts:799`)
   - `uninvoice_freelance_invoice_logs` (`freelanceService.ts:808`)
3. **2 Schema Tables Unused by `freelanceService.ts`:**
   - `freelance_services` (`16 cols`) and `freelance_staff` (`14 cols`) exist in `final_supabase_schema.md` but are never queried or mutated in `freelanceService.ts`.
4. **Column Drift on Existing `freelance_*` Tables (`final_supabase_schema.md` vs `freelanceService.ts`):**
   - `freelance_clients`: missing `crm_party_id`, `version`.
   - `freelance_projects`: missing `version`.
   - `freelance_time_logs`: missing `started_at`, `ended_at`, `split_group_id`, `version`.
   - `freelance_invoices`: missing `fx_rate_to_dzd`, `total_amount_dzd_centimes`, `unified_document_id`, `is_recurring`, `recurrence_interval`, `next_recurrence_date`, `last_reminded_at`, `share_token`, `version`.
   - `freelance_proposals`: missing `version` (and `upsertProposal` writes both `proposed_budget` and legacy `amount`).
   - `freelance_expenses`: missing `receipt_url`, `receipt_storage_path`, `receipt_file_name`, `receipt_mime_type`, `receipt_size_bytes`, `version`.
   - `freelance_active_timers`: missing `client_id`, `client_name`, `project_title`, `deliverable_title`, `is_billable`, `is_pomodoro`, `pomodoro_remaining_seconds`, `pomodoro_mode`, `last_heartbeat_at`, `source_device_id`, `version` (which `mapActiveTimerFromDb` at `freelanceService.ts:207-230` reads from `select('*')`).

### 5. `rental_booking` (Rentals, Coworking & Venue)

#### 5.1 Screen & Role Access Matrix
- **Defined Roles (`roleCatalog.ts:705-810`):** `owner`, `booking_agent`, `booking_manager`, `logistics_tech`, `caisse_compta`, `branch_manager`, `fleet_auditor`.
- **Category Screens (`categoryScreens.ts:338-372` & `App.tsx:1634-1660`):**
  - `dashboard` (`VenueDashboardView`), `scheduler` (`VenueTimelineView`), `registrations` (`VenueBookingsView`, optional `initialTab="deposits"`), `shop` (`VenueInventoryView` with Boutique Caisse, Catalog, Suppliers, Fleet, Gear, Coworking, Pricing/Contract Rules), `members` (`VenueRentersView`), `finance` (`<VenueBookingsView initialTab="deposits" />`), `history` (`VenueHistoryView`), `analytics` (`VenueDashboardView`), `staff` (`VenueStaffView`), plus `tasks`, `website`, `bi_reports`, `preferences`, `settings`.
- **Role / RBAC Gaps:**
  - **`fleet_auditor` Read-Only Bypass on Deposits & Bookings (`VenueBookingsView.tsx:121, 733-771`, `VenueFinanceView.tsx:26, 76-110`):** `fleet_auditor` (`roleCatalog.ts:798-808`) is `isReadOnlyAuditor: true` and IS included in `FINANCE_TAB_ROLES_BY_CATEGORY['rental_booking']` (`routePermissions.ts:202`), routing `'finance'` to `<VenueBookingsView initialTab="deposits" />` (`App.tsx:1651`). Because **neither `VenueBookingsView` nor `VenueFinanceView` checks `useIsReadOnlyAuditor()`**, `fleet_auditor` can: (1) switch from Deposits to Bookings via `BeadTabs` (`VenueBookingsView.tsx:733-752`, which gates only on `canViewDeposits`) even without `'registrations'` access, (2) create/edit/delete/check-in/check-out bookings, and (3) release or deduct security deposits (`releaseSecurityDeposit`, `deductSecurityDeposit`).
  - **Missing `useIsReadOnlyAuditor` Across Operational Views:** Only `VenueDashboardView.tsx:49` imports `useIsReadOnlyAuditor()`. `VenueTimelineView`, `VenueBookingsView`, `VenueFinanceView`, `VenueRentersView`, and `BookingModal` do not check `useIsReadOnlyAuditor()` (note `VenueInventoryView.tsx:184-200` uses `resolveBoutiquePermissions` which locks Catalog/Caisse/Rules for `fleet_auditor`, though `fleet`, `gear`, and `coworking` tabs in `VenueInventoryView.tsx:243-247` remain unconditionally accessible to all roles with `shop` access).
  - **`caisse_compta` & `booking_agent` in `VenueInventoryView.tsx:243-247`:** `fleet`, `gear`, and `coworking` tabs are appended to `workspaceTabOptions` without any role/capability gate, exposing fleet damage logs, odometer edits, and coworking hour consumption to `fleet_auditor` and `caisse_compta`.
  - **`logistics_tech` (`roleCatalog.ts:756-765`):** Granted `'scheduler'` and `'shop'`, where `VenueTimelineView` still shows booking financials tab (`finances`) and delete/pricing actions without role hiding.

#### 5.2 Button / Action & CRUD Audit
- **Deposit Numbering Fallback (`store.ts:28540-28562`):** `issueDepositReceiptPrint` attempts `sequenceService.allocateFromDeviceBlock({ docType: 'deposit_receipt' })` when Supabase is configured, falling back locally to `DR-YYYY-${nextNum}`; deposit receipt metadata (`deposit_receipt_number`, `printed_count`) then drops on Supabase upsert because those columns do not exist in `rental_security_deposits`.
- **Unvalidated Direct State Mutations on Depth Entities (`store.ts:28668-28936`):**
  - `upsertRentalPricingRule`, `deleteRentalPricingRule`, `upsertRentalContractTemplate`, `deleteRentalContractTemplate`, `upsertRentalCoworkingSubscription`, and `consumeRentalCoworkingHours` mutate state and issue fire-and-forget `.catch(() => {})` calls with **zero undo/redo history registration** (`registerUndoEntry` is skipped for all 7.5 depth actions).
- **Demo Reset Non-Transactional (`store.ts:28595-28662`):** `resetVenueMockData` resets local `rentableUnits`, `rentalRenters`, `rentalBookings`, and `securityDeposits` without syncing or clearing Supabase.
- **`importRentalIcsBookings` (`store.ts:29111-29191`):** Uses hardcoded dummy renter fallback (`globalState.rentalRenters[0]?.id || ''`, `'+213 550 00 00 00'`) if no renter exists, and `renter_id` fails UUID cast if `''` when written to `rental_bookings` (`toValidUuid('')` at `rentalService.ts:460`).

#### 5.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Renter Rollups & Driver License Drift (`store.ts:27556-27603`, `store.ts:27838-27945`):**
  - `createRentalBooking` updates `rentalRenters` in local memory (`driverLicenseNumber`, `driverLicenseExpiry`) **but never calls `rentalService.upsertRenter(...)` remotely** (`store.ts:27591-27603` only upserts booking, deposit, asset log, unit).
  - Neither `createRentalBooking` nor `checkOutBooking` increments `rentalRenters.totalBookings` or `totalSpent` (`rentalService.upsertRenter` never runs on booking settlement either).
- **Multi-Vertical Cross-Over (`store.ts:28014-28108`):** `completeCourtBookingWithPayment` links `rental_booking` courts into `membership_session` (`sourceVertical: 'membership_session'`, updating `globalState.members` and creating unified documents/payments) — when invoked from `rental_booking` without `members` hydrated, `matchedMember` will miss and create unlinked `renter` entries.
- **Silent Fire-and-Forget Failures & Missing Tables:** All 4 depth slices fetched in `syncWithSupabase` (`store.ts:8335-8369`: `rental_pricing_rules`, `rental_contract_templates`, `rental_asset_check_logs`, `rental_coworking_subscriptions`) target missing tables (`catch { return []; }` returns `[]` silently on read and queues/fails on write).
- **Deposit Release/Deduction Link (`store.ts:28382-28532`):** Correctly updates both `securityDeposits` and parent `rentalBookings.depositStatus` locally and in Supabase (with undo/redo), though unified treasury ledger entries are not created when holding/releasing/deducting cash deposits (`securityDeposits` do not post `unifiedPayments` inflows/outflows).

#### 5.4 Settings & Module Configuration Audit (`SettingsBusinessFiscalTab.tsx:1593-1623`, `categoryCapabilities.ts:663-682`)
- **Numeric Settings (`categorySettings`):**
  - `defaultSecurityDepositPercent` -> **Wired** (`BookingModal.tsx:104, 363`).
  - `turnoverBufferHours` -> **Wired** (`BookingModal.tsx:108`, passed into buffer conflict checks).
  - `overtimeHourlyFeeDzd` -> **Wired** (`store.ts:27857-27864`, `VenueTimelineView.tsx:1390`, `VenueBookingsView.tsx:1718`, `utils/rentalDepth.ts:297-299`).
- **Module Pack Gates (`categoryCapabilities.ts:663-682`):**
  - Vertical packs `coworking_desks`, `car_fleet_records`, and `asset_serial_checkout` have **zero `isModuleEnabled(...)` checks** across `src/components/screens/venue/`. All three workspace tabs (`fleet`, `gear`, `coworking`) in `VenueInventoryView.tsx:243-247` remain permanently enabled regardless of capability toggles (`VenueRentersView.tsx:766` checks only `capabilities.supportsClientCardStudio`).

#### 5.5 Supabase Schema, FK, RPC & Sync Mismatches (`final_supabase_schema.md` vs `rentalService.ts`)
1. **4 Tables Used by `rentalService.ts` & `store.ts:8335-8368` DO NOT EXIST in `final_supabase_schema.md`:**
   - `rental_pricing_rules` (`rentalService.ts:611, 648`)
   - `rental_contract_templates` (`rentalService.ts:669, 700`)
   - `rental_asset_check_logs` (`rentalService.ts:716, 754`)
   - `rental_coworking_subscriptions` (`rentalService.ts:773, 814`)
2. **Unused Schema Tables & Uncalled RPC in `final_supabase_schema.md`:**
   - `rental_booking_addons` (`15 cols`) and `rental_staff` (`13 cols`) exist in `final_supabase_schema.md` but are never directly queried in `rentalService.ts` (addons are stored in `rental_bookings.addons` JSONB instead).
   - `fn_rental_check_booking_overlap` RPC exists in `final_supabase_schema.md` but `rentalService.ts` never invokes it (overlap detection runs strictly client-side in `detectRentalBookingOverlap`).
3. **Column Drift on Existing `rental_*` Tables (`final_supabase_schema.md` vs `rentalService.ts`):**
   - `rental_units` (`22 cols`): missing `rental_mode`, `serial_number`, `plate_number`, `vin`, `make_model`, `odometer_km`, `fuel_level_pct`, `insurance_expiry`, `tech_control_expiry`, `last_maintenance_at`, `maintenance_interval_km`, `weekend_multiplier`, `grace_minutes`, `late_hourly_rate`, `version`.
   - `rental_renters` (`19 cols`): missing `driver_license_number`, `driver_license_expiry`, `crm_party_id`, `version`.
   - `rental_bookings` (`35 cols`): missing `rental_mode`, `contract_template_id`, `contract_signed_at`, `contract_signer_name`, `contract_signature_data`, `pricing_breakdown`, `seasonal_rule_id`, `late_fee_dzd`, `actual_return_at`, `staged_payment_schedule`, `ical_uid`, `unified_document_id`, `driver_license_number`, `driver_license_expiry`, `mileage_out`, `mileage_in`, `fuel_out_pct`, `fuel_in_pct`, `inspection_notes`, `version`.
   - `rental_security_deposits` (`20 cols`): missing `original_amount`, `deducted_amount`, `deposit_receipt_number`, `printed_count`, `version`.

### 6. `education_cohort` (Education, Academy & Tutoring)

#### 6.1 Screen & Role Access Matrix
- **Defined Roles (`roleCatalog.ts:812-904`):** `owner`, `instructor`, `pedagogical_coordinator`, `scolarite_caisse`, `campus_director`, `hq_registrar_finance`.
- **Category Screens (`categoryScreens.ts:374-401` & `App.tsx:1662-1698`):**
  - `dashboard` (`AcademyRollCallKiosk` for `instructor`, `EducationDashboardView` otherwise), `scheduler` (`EducationTimetableView`, embedded `driving` / `k12` / `attendance`), `members` (`EducationStudentsView`, embedded `tuition` tab via `EducationFinanceView`), `shop` (`EducationCohortsView`), `analytics` (`AcademyRollCallKiosk` for `instructor`, `EducationTimetableView initialTab="attendance"` otherwise), `finance` (`EducationStudentsView initialTab="tuition"`), `history` (`EducationHistoryView`), `staff` (`EducationStaffView` + `VacatairePayrollPanel`), plus `tasks`, `website`, `bi_reports`, `preferences`, `settings`.
- **Role / RBAC Gaps:**
  - **Strong Read-Only Auditor Enforcement in Students, Finance & Dashboard:** `EducationStudentsView.tsx:115, 933, 1100-1421` and `EducationFinanceView.tsx:100, 583-1231` rigorously guard add/edit/delete/payment/certificate buttons using `useIsReadOnlyAuditor()` (locking `hq_registrar_finance`), and `EducationStudentsView.tsx:170` blocks tuition tab for `staff` & non-finance roles (`instructor`, `pedagogical_coordinator`).
  - **Missing Read-Only / Role Guards in Cohorts, Timetable, Attendance & Staff:** `EducationCohortsView.tsx`, `EducationTimetableView.tsx`, `EducationAttendanceView.tsx`, and `VacatairePayrollPanel.tsx` **do not call `useIsReadOnlyAuditor()` or check `instructor` restrictions**. `instructor` has `'shop'` (`EducationCohortsView`) and `'scheduler'` (`EducationTimetableView`) in `allowedScreens` (`roleCatalog.ts:840`), allowing an instructor to create/edit/delete cohorts, change cohort tuition fees, schedule/delete sessions, or open Driving School & K12 Canteen/Transport workspaces.
  - **Vacataire Payroll Guard (`EducationStaffView.tsx:148`, `VacatairePayrollPanel.tsx:42`):** Rendered directly in `EducationStaffView` without hiding `postVacataireLogsToPayroll` from `pedagogical_coordinator` (whose description specifies *"teacher roster (payroll redacted)"*).

#### 6.2 Button / Action & CRUD Audit
- **Random Certificate Numbering (`store.ts:30621-30622`):** `issueEduCertificate` builds `ATRIUM-CERT-YYYY-${Math.floor(1000 + Math.random() * 9000)}` and pseudo-random hex `0x...` locally instead of `allocateDocumentNumberAction` / server-verified hash issuance.
- **Unbacked Undo/Redo on Depth Actions (`store.ts:30895-30896, 31095-31096, 32270-32271, 32328-32329, 32417-32418`):** `transferStudentCohort`, `applyEnrollmentDiscountOrRefund`, `recordEduVacataireLog`, `reissueEduCertificate`, `revokeEduCertificate`, and tuition dunning dispatch all register `undo: () => restoreStoreSlices(before)` / `redo: () => restoreStoreSlices(after)` **without any Supabase compensating calls**, leaving DB state diverged after Undo/Redo.
- **`transferCohortAtomic` vs Client-Generated Enrollment ID (`store.ts:30816, 30873-30881`):** `transferStudentCohort` generates `newEnrollmentId` client-side and inserts it into Redux state while firing `edu_transfer_student_cohort_atomic` RPC asynchronously with only `enrollmentId` and `targetCohortId`; the RPC does not return or adopt `newEnrollmentId`, causing client ID / DB ID split on next sync.

#### 6.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Tuition Payments Missing Unified Treasury Inflow (`store.ts:30107-30203` vs `31015`):** `applyEnrollmentDiscountOrRefund` posts a `recordUnifiedPayment({ direction: 'outflow', ... })` + credit note on refunds (`store.ts:30999-31023`), **whereas `recordTuitionPayment` (`store.ts:30107-30203`) updates `eduEnrollments` and emits reward points but NEVER calls `recordUnifiedPayment({ direction: 'inflow' })` or `createEnrollmentUnifiedInvoice`**. Student tuition receipts therefore bypass the central Treasury/Unified Payments ledger.
- **Vacataire Payroll Missing Real Payroll Run Creation (`store.ts:32334-32377`):** `postVacataireLogsToPayroll` flips `status: 'posted_to_payroll'` on `eduVacataireLogs` and `payrollPosted: true` on `eduSessions`, and calls missing RPC `edu_post_vacataire_hours_to_payroll`, without generating an actual workforce `PayrollRun` or expense entry locally when offline.
- **Attendance -> Student Rate Rollup Drift (`store.ts:29947-29974`):** `batchRecordAttendance` recomputes `eduStudents.attendanceRatePercent` in memory, **but never upserts modified `eduStudents` rows to Supabase** (only `newRecords` and `targetSession` are synced at lines 29967-29968).
- **Hydration Coverage (`store.ts:8370-8458`):** Fetches 14 `edu_*` slices, including 4 tables missing from Supabase schema; **`edu_staff` (`15 cols`) is never queried by `educationService.ts`**.

#### 6.4 Settings & Module Configuration Audit (`SettingsBusinessFiscalTab.tsx:1625-1656`, `categoryCapabilities.ts:684-705`)
- **Numeric Settings (`categorySettings`):**
  - `registrationFeeDzd` -> **Wired** (`EducationStudentsView.tsx:151, 337, 424, 1881`, `store.ts:30503`).
  - `passingGradeOutOf20` -> **Wired** (`CertificateModal.tsx:84, 175`, `EducationAttendanceView.tsx:112`).
  - `minAttendancePercentForCertificate` -> **Wired** (`CertificateModal.tsx:88, 188`, `EducationAttendanceView.tsx:107`).
- **Module Pack Gates Ignored (`categoryCapabilities.ts:684-705`):**
  - Vertical packs `k12_canteen_transport`, `driving_hours_log`, and `certificates` have **zero `isModuleEnabled(...)` checks** in `src/components/screens/education/`. In `EducationTimetableView.tsx:958-963`, both `driving` and `k12` workspace tabs remain permanently visible regardless of capability pack configuration.

#### 6.5 Supabase Schema, FK, RPC & Sync Mismatches (`final_supabase_schema.md` vs `educationService.ts`)
1. **4 Tables Used by `educationService.ts` & `store.ts:8435-8458` DO NOT EXIST in `final_supabase_schema.md`:**
   - `edu_parent_communications` (`educationService.ts:974, 1010`)
   - `edu_vacataire_logs` (`educationService.ts:1024, 1059`)
   - `edu_driving_logs` (`educationService.ts:1073, 1111`)
   - `edu_k12_services` (`educationService.ts:1125, 1161`)
2. **3 RPCs Called by `educationService.ts` DO NOT EXIST in `final_supabase_schema.md`:**
   - `edu_transfer_student_cohort_atomic` (`educationService.ts:1177`)
   - `edu_reissue_or_revoke_certificate` (`educationService.ts:1192`)
   - `edu_post_vacataire_hours_to_payroll` (`educationService.ts:1201`)
3. **1 Unused Schema Table:** `edu_staff` (`15 cols`) exists in `final_supabase_schema.md` but is never read or written by `educationService.ts`.
4. **Column Drift on Existing `edu_*` Tables (`final_supabase_schema.md` vs `educationService.ts` explicit `.select(...)` lists — breaks reads with `42703` PostgreSQL undefined_column!):**
   - `edu_courses`: missing `grade_scale`, `trade_mode`, `version`.
   - `edu_classrooms`: missing `version`.
   - `edu_cohorts`: missing `grade_scale`, `trade_mode`, `waitlist_enabled`, `version` (schema has `cohort_code`, `syllabus_milestones`).
   - `edu_students`: missing `nfc_badge_code` (schema has `rfid_badge_code`), `student_card_number`, `student_card_qr`, `family_group_id`, `crm_party_id`, `portal_access_enabled`, `portal_token`, `driving_category`, `k12_transport_route`, `k12_canteen_plan`, `version`.
   - `edu_enrollments`: missing `discount_type`, `scholarship_amount`, `sibling_discount_amount`, `refunded_amount`, `refunded_amount_centimes`, `contract_number`, `contract_signed_at`, `contract_signer_name`, `unified_document_id`, `credit_note_document_id`, `transferred_from_cohort_id`, `transfer_history`, `dunning_level`, `last_dunning_at`, `version`.
   - `edu_sessions`: missing `is_vacataire`, `hourly_rate_dzd`, `duration_hours`, `payroll_posted`, `payroll_run_id`, `vehicle_id`, `vehicle_label`, `session_kind`, `version`.
   - `edu_attendance`: missing `marked_by`, `marked_at`, `is_locked`, `change_history`, `version`.
   - `edu_grades`: missing `version`.
   - `edu_certificates`: missing `status`, `revoked_at`, `revoked_reason`, `reissued_from_id`, `reissue_count`, `version`.
   - `edu_admissions`: missing `version`.

### 7. `medical_clinic` (Medical Clinic & Health Practice)

#### 7.1 Screen & Role Access Matrix (`roleCatalog.ts:1104-1207`, `categoryScreens.ts:481-522`, `App.tsx:1736-1761`, `routePermissions.ts:212`)
- **Screens**: `dashboard` (`MedicalDashboardView`), `scheduler` (`MedicalQueueView` with optional `billing` tab), `agenda` (`MedicalAgendaView`), `members` (`MedicalPatientsView`), `shop` (`MedicalPrescriptionsView`), `registrations` (`MedicalCertificatesView`), `finance` (`MedicalQueueView initialTab="billing"`), `history` (`MedicalHistoryView`), `staff` (`MedicalStaffView`).
- **Roles (`MEDICAL_ROLES`, 7 keys)**: `medecin_chef` (rank 8, executive), `branch_medical_director` (rank 6, campus-scoped), `doctor` (rank 5), `cadre_sante` (rank 4), `caisse_facturation` (rank 3), `secretaire_medicale` (rank 2), `infirmier` (rank 2). `FINANCE_TAB_ROLES_BY_CATEGORY.medical_clinic` grants the `billing` tab inside `MedicalQueueView` (`MedicalQueueView.tsx:98-100`) to `secretaire_medicale`, `doctor`, `caisse_facturation`, and `branch_medical_director` (plus `medecin_chef`), while blocking `infirmier` and `cadre_sante`.
- **RBAC Gaps**:
  1. `MedicalPatientsView.tsx` has **no** role-based clinical-note redaction for `secretaire_medicale` or `cadre_sante` despite `roleCatalog.ts:1135, 1175` promising masked/redacted clinical notes.
  2. `MedicalPatientsView.tsx` exposes delete actions (`deletePatient` at lines `273, 764`) without UI hiding for `infirmier` or `doctor` (`roleCatalog.ts:1147, 1161` specify "no delete"); mutations rely solely on `guardCategoryHookApi` in `medicalData.ts:3164-3222`, which only blocks read-only auditors (`useIsReadOnlyAuditor()`).
  3. Only `MedicalDashboardView.tsx:45` checks `useIsReadOnlyAuditor()` to hide creation CTAs; `MedicalQueueView`, `MedicalAgendaView`, `MedicalPatientsView`, `MedicalPrescriptionsView`, `MedicalCertificatesView`, and `MedicalBillingView` leave mutation buttons visible and fail at click time via `guardCategoryHookApi`.

#### 7.2 Button / Action & CRUD Audit (`medicalData.ts`, `src/components/screens/medical/*`)
- **Active UI Mutations**:
  - `MedicalDashboardView.tsx` & `MedicalPatientsView.tsx`: `addPatient`, `updatePatient`, `deletePatient`, `addConsultation`, `addLabRecord` (plus CRM party linking via `crmPartyId` in `MedicalPatientsView.tsx:968-990`).
  - `MedicalQueueView.tsx`: `addConsultation`, `updateConsultationStatus` (`InWaitingQueue` → `InConsultation` → `Completed`), `markConsultationPaid`, waiting room TV modal, ticket thermal print (`80mm`).
  - `MedicalAgendaView.tsx`: `addAppointment` (client overlap check via `evaluateAppointmentConflict`), `updateAppointmentStatus`.
  - `MedicalPrescriptionsView.tsx`: `addPrescription`, `depleteForAct` (via `MedicalConsultationModal.tsx:231`), `updateDoctorConfig` (`saveDoctorConfig` ordonnance header/stamp customizer), NGAP acts viewer.
  - `MedicalCertificatesView.tsx`: `addCertificate` (sick leave, fitness, referral letter + print modal).
  - `MedicalBillingView.tsx`: `markConsultationPaid`, `transmitChifaBordereau`, `settleChifaBordereau`, `issueDoctorPayout`, `addDailyClosure`, `restockConsumable`, `depleteConsumable` (FEFO).
- **Orphan / Unexposed CRUD Methods**: `medicalData.ts` & `medicalService.ts` implement `deletePractitioner`, `deleteConsultation`, `deleteAppointment`, `deleteConsumable`, `deletePrescription`, `deleteLabRecord`, `deleteCertificate`, `deleteChifaClaim`, and `deleteCashClosure`, but none of those delete actions are wired in the medical screens (only `deletePatient` is wired in `MedicalPatientsView.tsx`). `NGAP` acts can be hydrated (`fetchNgapActs`) and upserted (`upsertNgapAct` in `medicalService.ts:999`), yet no UI action edits/saves custom NGAP acts.

#### 7.3 Closed-Circle Data & Cross-Screen Sync Audit (`medicalData.ts:1853-2972`)
- **Working Syncs**: Saving a consultation with an NGAP code in `MedicalConsultationModal.tsx:231` calls `depleteForAct(ngapCode)` to deduct linked consumables FEFO. `settleChifaBordereau` (`medicalData.ts:2784`) and `issueDoctorPayout` (`medicalData.ts:2919`) post double-entry SCF entries via `atriumActions.postManualJournalEntry`. `markConsultationPaid` (`medicalData.ts:1872`) emits loyalty reward events (`emitBusinessRewardEvent`, excluding CNAS third-party share when `excludeChifaThirdParty` is enabled).
- **Closed-Circle Breaks**:
  1. `markConsultationPaid` (`medicalData.ts:1853-1933`) does **not** issue a unified financial document (`createUnifiedDocument` / `issueInvoice`), record a `recordUnifiedPayment` row, or post an SCF cash receipt journal entry — leaving `medical_consultations.unified_document_id` and `medical_chifa_bordereaux.unified_payment_id` unpopulated.
  2. Creating a Chifa-eligible consultation in `MedicalConsultationModal` does **not** auto-generate a `ChifaClaimRecord` (`addChifaClaim` in `medicalData.ts:2285` is never called by any screen in `src/components/screens/medical/`), so the CNAS/Chifa bordereau pipeline only operates on seeded `INITIAL_CHIFA_CLAIMS` unless claims are created programmatically.
  3. `addCashClosure` (`medicalData.ts:2328-2369`) logs undo/redo tracking against `medical_invoices` (`close_${id}`), whereas `medicalService.upsertCashClosure` (`medicalService.ts:1395-1406`) targets `medical_cash_closures` via `medical_close_daily_cash` RPC (which is missing from DB and quarantined).

#### 7.4 Settings & Module Configuration Audit (`SettingsBusinessFiscalTab.tsx:1757-1796`, `categoryCapabilities.ts:755-769`)
- **Category Settings (`categorySettings`)**: `cnasChifaEnabled` (bool), `ordonnancePaperSize` (`'A5' | 'A4'`), `queueTicketPrefix` (`'M-'`). All 3 are read and enforced across `MedicalBillingView.tsx:101`, `MedicalQueueView.tsx:101`, `MedicalPrescriptionsView.tsx:110-112`, `MedicalWaitingRoomTvModal.tsx:47-48`, `MedicalConsultationModal.tsx:60-61`, `MedicalOrdonnancePersonalizerModal.tsx:59-60`, and `MedicalPatientModal.tsx:45`.
- **Unwired Capability Flags**: `categoryCapabilities.ts:755-769` defines `chifa_claims` (`CNAS / Chifa & CASNOS Bordereaux`) and `practitioner_splits` (`Practitioner Fee Splits`), both `defaultEnabled: true`, **but zero files in `src/components/screens/medical/` call `isModuleEnabled('chifa_claims')` or `isModuleEnabled('practitioner_splits')`**. Disabling either module in Settings leaves the Chifa Bordereau and Honoraires tabs active.

#### 7.5 Supabase Schema, FK, RPC & Sync Mismatches (`medicalService.ts` vs `final_supabase_schema.md`)
- **Architectural Overloading**: `medicalService.ts` packs missing columns as `__atrium_med__:` JSON strings inside `medical_staff.cnom_license`, `medical_departments.head_doctor_name`, `medical_patients.notes`, `medical_appointments.notes`, and `medical_consultations.notes`, and multiplexes 4 entity types into `medical_consultations` (`chief_complaint` prefixes `__rx__:%`, `__lab__:%`, `__cert__:%`) plus 2 extra entity types into `medical_invoices` (`CHIFA-%`, `CLOSE-%`).
- **4 Missing Tables (all quarantined in `src/config/featureFlags.ts:91-94`)**:
  - `medical_ngap_acts`, `medical_chifa_bordereaux`, `medical_doctor_payouts`, `medical_cash_closures`.
- **6 Missing RPCs (`syncCoordinator.rpcOrQueue` in `medicalService.ts`)**:
  - `medical_upsert_appointment_atomic` (`medicalService.ts:427` — breaks atomic appointment saves/conflict checks against existing `medical_appointments`), `medical_consume_supply_fefo` (`945` — breaks server-side FEFO lot deduction against existing `medical_consumables`), `medical_transmit_chifa_bordereau` (`1149`), `medical_settle_chifa_bordereau` (`1184`), `medical_issue_practitioner_payout` (`1274`), `medical_close_daily_cash` (`1396`).
- **Column Drift on Existing `medical_*` Tables (`42703` PostgreSQL `undefined_column` on `.select(...)` and `.upsert(...)`)**:
  - `medical_staff`: missing `version`.
  - `medical_departments`: missing `version`.
  - `medical_patients`: missing `crm_party_id`, `national_id`, `social_security_number`, `has_chifa_100_percent_ald`, `emergency_phone`, `vitals_history`, `version`.
  - `medical_appointments`: missing `is_emergency_bypass`, `emergency_bypass_reason`, `version`.
  - `medical_consultations`: missing `ngap_code`, `urgency_level`, `ticket_number`, `fee_centimes`, `copay_centimes`, `insurance_share_centimes`, `is_paid`, `payment_method`, `unified_document_id`, `journal_entry_id`, `allergy_override_confirmed`, `allergy_override_reason`, `prescription_metadata`, `version`.
  - `medical_consumables`: missing `lots`, `fefo_policy`, `version`.
  - `medical_invoices`: missing `version`.


### 8. `legal_accounting` (Legal Cabinet, Notary & Accounting)

#### 8.1 Screen & Role Access Matrix (`roleCatalog.ts:1577-1717`, `categoryScreens.ts:646-694`, `App.tsx:1850-1877`, `routePermissions.ts:235-241, 334`)
- **Screens**: `dashboard` (`LegalDashboardView`, or `LegalMattersView initialTab="escrow"` for `secretaire_caisse`), `members` (`LegalMattersView`), `clients` (`LegalClientsView`), `scheduler` (`LegalHearingsView`), `registrations` (`LegalVaultView`), `finance` (`LegalMattersView initialTab="escrow"`), `history` (`LegalHistoryView`), `staff` (`LegalStaffView`).
- **Roles (`LEGAL_ROLES`, 9 keys)**: `avocat_associe`, `notaire_titulaire`, `expert_comptable`, `managing_partner` (rank 8 executives), `premier_clerc` (rank 5), `avocat_collaborateur` (rank 4), `clerc_notaire` (rank 4), `auditeur_comptable` (rank 4, `isReadOnlyAuditor: true`), `secretaire_caisse` (rank 2, blocked from `'registrations'` sealed vault and `'dashboard'`).
- **RBAC Gaps**:
  1. `roleCatalog.ts:1659, 1671` states `avocat_collaborateur` and `clerc_notaire` have **no delete** ("sans suppression" / "no delete"), yet `LegalMattersView.tsx:685-693, 738-745` and `LegalVaultView.tsx:302-304, 704-710` only gate deletions behind `isReadOnlyAuditor` (and `targetScope === 'secretaire'` in Vault), leaving delete actions enabled for both roles.
  2. `LegalMattersView.tsx:132` filters matters by `filterMattersByRole`, while `LegalVaultView.tsx:306-317` filters vault documents by `roleScope`; however, `LegalHearingsView` and `LegalClientsView` perform no matter-confidentiality cross-filtering against `matter.allowedRoles`.

#### 8.2 Button / Action & CRUD Audit (`legalData.ts`, `src/components/screens/legal/*`)
- **Active UI Mutations**:
  - `LegalMattersView.tsx`: `addMatter`, `updateMatter`, `deleteMatter` (plus inline `LegalTrustView` escrow & notary deeds).
  - `LegalClientsView.tsx`: `addEntity` (`legalService.upsertClient`).
  - `LegalHearingsView.tsx`: `addHearing`, `updateHearing`, `deleteHearing`, `addCPCADeadline`, `updateCPCADeadline`.
  - `LegalTrustView.tsx`: `addNotaryDeed`, `updateNotaryDeed`, `updateEscrowAccount`, `executeGuardedEscrowRelease`, `addSCFEntry`, `addCashReceipt`, `updateDailyClosure`, plus `LegalTimeBillingPanel` (`addTimeEntry`, `deleteTimeEntry`, `generateFeeInvoiceFromEntries`) and `LegalTradeSpecialtyPanel` (`addClientLedger`, `updateClientLedger`, `addBailiffAct`, `addArbitrationTimeline`, `updateArbitrationTimeline`, `addHoliday`, `deleteHoliday`, `recalculateDeadlinesByHolidays`).
  - `LegalVaultView.tsx`: SHA-256 hashed document upload (`uploadVaultDocumentFile`), digital signature + seal (`upsertSignedVaultDocument`), template creation (`addDocTemplate`), delete (`deleteSignedVaultDocument`).
- **Orphan / Missing CRUD Actions**:
  - `LegalClientsView.tsx` has no `updateEntity` or `deleteEntity` action (`legalData.ts` lacks `updateEntity`/`deleteEntity`, even though `legalService.deleteClient` exists at `legalService.ts:920`).
  - `LegalTimeBillingPanel` (`legalData.ts:1961`) creates `LegalFeeInvoice` rows (`generateFeeInvoiceFromEntries`) but has no UI button to mark a fee invoice as paid or delete/void it (`legalService.ts` has no `deleteFeeInvoice`).
  - `updateDailyClosure` (`legalData.ts:1802-1826`) only updates local slice state & undo history — **zero Supabase write call**.

#### 8.3 Closed-Circle Data & Cross-Screen Sync Audit (`legalData.ts:1100-2253`)
- **Working Syncs**: `addCashReceipt` (`legalData.ts:1721-1800`) updates `dailyClosure` totals and emits `emitBusinessRewardEvent` (`invoice_paid_on_time`) while CARPA escrow movements intentionally skip rewards. `generateFeeInvoiceFromEntries` (`legalData.ts:1961-2035`) marks selected `LegalTimeEntry` items `isBilled = true`, links `invoiceId`, and persists both `legal_invoices` and `legal_time_entries`.
- **Closed-Circle Breaks**:
  1. `addCashReceipt` (`legalData.ts:1721`) and `generateFeeInvoiceFromEntries` (`legalData.ts:1961`) **never** call `createUnifiedDocument`, `recordUnifiedPayment`, or `atriumActions.postManualJournalEntry` (leaving `legal_invoices.unified_document_id` and `legal_cash_receipts.invoice_id` always `null`), and cabinet cash receipts are disconnected from the central SCF `AccountingView`.
  2. `LegalMattersView` / `LegalClientsView` do not automatically create/sync `crmParties` on new clients/matters (`legal_matters.crm_party_id` is only populated if explicitly supplied).
  3. `LegalVaultView.tsx:266-318` manages vault state separately from `useLegalData()` via direct `legalService.fetchSignedVaultDocuments` / `upsertSignedVaultDocument` calls rather than `registerUnifiedCategoryHydrator`, so vault uploads do not hydrate through `switchFacility`.

#### 8.4 Settings & Module Configuration Audit (`SettingsBusinessFiscalTab.tsx:1894-1926`, `categoryCapabilities.ts:833-853`, `categoryScreens.ts:646-694`)
- **Category Settings (`categorySettings`)**: `legalPracticeMode` (`'Avocat' | 'Notaire' | 'Comptable'`), `cpcaAlertDays` (`10`), `defaultRetainerPercent` (`40`).
- **CRITICAL Settings Casing Bug (`categoryScreens.ts:647-649` vs `SettingsBusinessFiscalTab.tsx:1899-1905`)**:
  - `SettingsBusinessFiscalTab` saves `legalPracticeMode` as capitalized `'Avocat' | 'Notaire' | 'Comptable'` (consumed capitalized by `LegalMattersView.tsx:100`, `LegalHearingsView.tsx:778-781`, `LegalMatterModal.tsx:90-98`), **whereas `categoryScreens.ts:648-649` checks lowercase `mode === 'notary'` and `mode === 'accounting'`!** As a result, sidebar navigation labels (`Deeds & Escrow`, `Land & Registry`, `Tax Deadlines (G50)`) never activate when configured in Settings.
- **Unwired Capability Flags**: `categoryCapabilities.ts:833-853` defines `carpa_escrow`, `bailiff_significations`, and `g50_liasse_prep`, **but zero files in `src/components/screens/legal/` call `isModuleEnabled(...)` for any of these 3 modules** (`LegalTrustView` and `LegalTradeSpecialtyPanel` always render CARPA, Bailiff, and G50 panels regardless of Settings toggles).

#### 8.5 Supabase Schema, FK, RPC & Sync Mismatches (`legalService.ts` vs `final_supabase_schema.md`)
- **Architectural Overloading**: `legalService.ts` packs missing fields into `legal_clients.address`, `legal_matters.notes`, `legal_hearings.outcome_notes`, `legal_deadlines.title`, `legal_documents.file_url`, `legal_time_entries.description` (`scf_journal` rows multiplexed with billable time), and `legal_cash_receipts.notes` (`__atrium_legal__:`).
- **6 Missing Tables (all 6 quarantined in `PHASE2_5_TABLES`, `featureFlags.ts:116-121`):**
  - `legal_holiday_calendars`, `legal_bailiff_acts`, `legal_arbitration_timelines`, `legal_client_ledgers`, `legal_escrow_accounts`, `legal_doc_templates`.
- **2 Unused DB Tables**: `legal_disbursements` and `legal_staff` exist in `final_supabase_schema.md` but are never queried or written by `legalService.ts`.
- **2 Missing RPCs (`rpcOrQueue` in `legalService.ts`)**:
  - `legal_recalculate_deadlines_on_holidays` (`legalService.ts:1017`), `legal_release_escrow_guarded` (`1071`). (`legal_escrow_movement` IS present in `final_supabase_schema.md`).
- **Column Drift on Existing `legal_*` Tables (`42703` PostgreSQL `undefined_column` on `.select(...)` and `.upsert(...)`)**:
  - `legal_clients`: missing `version`.
  - `legal_matters`: missing `crm_party_id`, `confidentiality_level`, `allowed_roles`, `conflict_status`, `conflict_checked_at`, `conflict_override_reason`, `client_portal_token`, `portal_enabled`, `is_arbitration`, `version`.
  - `legal_hearings`: missing `original_requested_date`, `auto_shifted_reason`, `reminder_sent_at`, `reminder_channel`, `version`.
  - `legal_deadlines`: missing `version`.
  - `legal_escrow_movements`: missing `version`.
  - `legal_time_entries`: missing `matter_number`, `client_name`, `activity_type`, `tva_rate`, `amount_ht_centimes`, `invoice_id`, `billed_at`, `entry_kind`, `version`.
  - `legal_invoices`: missing `crm_party_id`, `matter_number`, `tva_rate`, `timbre_dzd`, `total_ttc_centimes`, `line_items`, `time_entry_ids`, `unified_document_id`, `notes`, `version`.
  - `legal_cash_receipts`: missing `version`.
  - `legal_documents` (`fetchSignedVaultDocuments` & `upsertSignedVaultDocument`): missing `matter_reference`, `vault_code`, `role_scope`, `vault_status`, `storage_bucket`, `storage_path`, `sha256_hash`, `file_size_bytes`, `mime_type`, `official_seal_number`, `cadastral_volume`, `cadastral_number`, `template_id`, `rendered_body`, `signature_svg`, `signed_by_name`, `signed_at`, `is_portal_shared`, `deposit_date`, `version` (20 columns!).


### 9. `real_estate` (Real Estate Agency & Brokerage)

#### 9.1 Screen & Role Access Matrix
- **Configured Screens (`categoryScreens.ts:560-601`, `App.tsx:1791-1817`)**:
  - `dashboard` → `RealEstateDashboardView`, `realestate_mandates` (also aliased to `shop` in `App.tsx:1796`) → `RealEstateMandatesView`, `members` → `RealEstatePropertiesView` (5 internal tabs: `portfolio`, `matching`, `pipeline`, `maintenance`, `trades`), `clients` → `RealEstateClientsView`, `scheduler` → `RealEstateLeasesView` (also hosts embedded `RealEstateFinanceView` via `quittances` tab), `registrations` → `RealEstateInspectionsView`, `finance` (`App.tsx:1810`) → `RealEstateLeasesView initialTab="quittances"`, `history` → `RealEstateHistoryView`, `staff` → `RealEstateStaffView` (includes `RealEstateAgentCommissionsPanel`), plus Gestion Tail & `settings`.
- **Roles (`roleCatalog.ts:1335-1448`, `routePermissions.ts:221-228`)**:
  - `direction`, `negociateur`, `gestionnaire_locatif`, `notaire_compta`, `syndic_manager`, `commercial_director`, `branch_director`, `compliance_notary_auditor` (`isReadOnlyAuditor: true`).
- **Role / UI Gating Gaps & Mismatches**:
  - **Delete / Write UI Leak Across Non-Mandate Views**: `RealEstateMandatesView.tsx:75,603,609,782`, `RealEstateDashboardView.tsx:44`, and `RealEstateFinanceView.tsx:92,285` explicitly check `useIsReadOnlyAuditor()`. However, `RealEstatePropertiesView.tsx` (`854,861,990`), `RealEstateLeasesView.tsx` (`754,766,905`), `RealEstateInspectionsView.tsx` (`875,904,1057`), `RealEstateSalesPipelinePanel.tsx`, `RealEstateMaintenancePanel.tsx`, `RealEstateTradeModesPanel.tsx`, and `RealEstateAgentCommissionsPanel.tsx` do **not** hide create/edit/delete/validate buttons when `isReadOnlyAuditor` is true — relying solely on the post-click toast in `guardCategoryHookApi()` (`realEstateData.ts:2295`), leaving interactive edit/delete buttons visible (and `RealEstateLeasesView` bulk delete still fires toast wrapper around blocked hook calls).
  - **Cross-Role Screen Mismatch**: `compliance_notary_auditor` has `allowedScreens: ['home', 'realestate_mandates', 'scheduler', 'history', 'bi_reports', 'preferences']`, yet inside `RealEstateLeasesView.tsx:91`, `canViewQuittancesTab = useCanAccessScreen('finance')` checks `'finance'` — and `'finance'` is **not** in `compliance_notary_auditor`'s `allowedScreens` (`roleCatalog.ts:1444`), `notaire_compta`'s `allowedScreens` (`roleCatalog.ts:1386`), or `gestionnaire_locatif`'s `allowedScreens` (`roleCatalog.ts:1375`)! Result: Notary/Escrow (`notaire_compta`), Lease Manager (`gestionnaire_locatif`), and Auditor (`compliance_notary_auditor`) are blocked from the embedded `Quittances & Décomptes Bailleurs` tab (`RealEstateFinanceView`) unless `finance` is added or tab gating matches `scheduler`.
  - **Staff Commission Sub-Panel Unrestricted**: `RealEstateStaffView.tsx:151` mounts `RealEstateAgentCommissionsPanel` for `commercial_director` and `branch_director` even though neither has `canViewPayroll` (`roleCatalog.ts:1402-1434`), allowing posting agent commissions to payroll drafts from the staff page.

#### 9.2 Button / Action & CRUD Audit
- **Working Flows**:
  - Properties (`addProperty`, `updateProperty`, `deleteProperty` via `createCollectionContract`), Mandates (`addMandate`, `updateMandate`, `deleteMandate` + 3-month prorogation + undo/redo), Leases (`addLease`, `updateLease`, `deleteLease`, `renewLease`, `indexLeaseRent`), Quittances (`addQuittance`, `recordPartialRentPayment` partial allocations + Algerian timbre fiscal), Visits & Inspections (`addVisit` with GPS coordinates, `addInspection`, `validateInspection` lock & PV QR print), Buyer Match (`addBuyer`), Sales Pipeline (`addSaleDeal`, `updateSaleDeal`, `advanceSaleDealStage` with 5-check closing gate), Maintenance (`addMaintenanceTicket`, `updateMaintenanceTicket` with automatic `MaintenanceDebit` owner ledger generation), Syndic / VEFA / Student / Vacation trade modes (`addSyndicBuilding`, `issueSyndicFundCall`, `recordSyndicAssembly`, `addDevProgram`, `saveDevLot`, `saveStudentBed`, `saveVacationStay`), Agent Commissions (`recordRealEstateAgentCommission`, `postRealEstateCommissionsToPayroll`).
- **Missing Delete / Complete Lifecycle Actions**:
  - **No UI Delete Actions** for Quittances, Visits, Inspections, Buyers, Sale Deals, Maintenance Tickets, Syndic Buildings/Calls/Assemblies, VEFA Programs/Lots, Student Beds, Vacation Stays, or Agent Commissions — even though `realEstateService.ts` implements `deleteQuittance`, `deleteBonDeVisite`, `deleteInspection`, and `deleteBuyerDemand`.
  - **No Lease <-> Property Status Automation**: Creating a lease or finalizing a `RealEstateSaleDeal` (`RealEstateSalesPipelinePanel.tsx:265`) never transitions `RealEstateProperty.status` from `'Available'` to `'Rented'` or `'Sold'`.

#### 9.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Disbursement & Sale Closing Are Wired**:
  - `RealEstateFinanceView.tsx:297-376` (`handleDisburseToOwner`) calls `ensurePartyForEntity` → `createUnifiedDocument` (management fee `facture`) → `recordUnifiedPayment` (net owner payout `outflow`) → `postManualJournalEntry` (SCF balanced draft) → `recordOwnerPayout`.
  - `RealEstateSalesPipelinePanel.tsx:265-400` on finalizing stage `'Finalisé'` calls `ensurePartyForEntity` → `createUnifiedDocument` → `postManualJournalEntry` → `recordRealEstateAgentCommission` (primary + secondary splits).
- **Critical Sync Gaps**:
  1. **Tenant Rent Collection (`QuittanceModal`) Bypasses Finance & SCF**: `RealEstateLeasesView.tsx:1114-1118` (`QuittanceModal.onSave`) and `recordPartialRentPayment` (`realEstateData.ts:1961-2025`) only emit `lease_rent_paid` loyalty events (`1996`) — they do **not** call `createUnifiedDocument`, `recordUnifiedPayment`, or `postManualJournalEntry`, leaving collected tenant rents & timbres fiscales out of Unified Treasury/Cashflow and SCF journals (leaving `re_rent_schedules.unified_document_id`, `unified_payment_id`, and `journal_entry_id` always `null`).
  2. **Rent Partial Payment & Indexation Skip `upsert` Fallback**: `recordPartialRentPayment` (`2015`) only calls `re_record_partial_rent_payment` RPC (which does not exist in `final_supabase_schema.md`) without falling back to `upsertQuittance` when the RPC is absent or fails.
  3. **Client View <-> Domain Entities String-Match Fragility**: `RealEstateClientsView.tsx:20` uses `re_clients`, whereas `RealEstatePropertiesView`, `MandateModal`, `RealEstateLeaseModal`, `RealEstateSalesPipelinePanel`, and `RealEstateFinanceView` store owner/tenant/buyer names and phones as free-text fields (`ownerName`, `tenantName`, `buyerName`). `RealEstateClientsView.tsx:109-122` links properties/leases/buyers solely by exact case-insensitive name match (`fullName === ownerName/tenantName`), so `crmPartyId` on `re_properties` and `re_leases` stays unset on create.
  4. **Agent Commissions Not Re-Hydrated in `useRealEstateData`**: `RealEstateAgentCommissionsPanel.tsx:38` reads `selectCurrentRealEstateAgentCommissionsFromState` from `store.ts`, while `realEstateData.ts` handles the other 17 slices via `useUnifiedBranchSlice`.

#### 9.4 Settings & Module Configuration Audit
- **Wired `categorySettings` Keys (`SettingsBusinessFiscalTab.tsx:1829-1861`)**:
  - `defaultAgencyManagementFeePercent` (default `7`) → wired in `RealEstateFinanceView.tsx:94` and `QuittanceModal.tsx:155`.
  - `defaultSaleCommissionPercent` (default `2`) → wired in `MandateModal.tsx:74`.
  - `quittanceBillingDay` (default `5`) → wired in `RealEstateLeasesView.tsx:92` and `QuittanceModal.tsx:99`.
  - `defaultTvaRate` / `useTaxRegimeContext()` → wired in `RealEstateMandatesView.tsx:78`, `QuittanceModal.tsx:156`, `RealEstateFinanceView.tsx:286`, and `RealEstateSalesPipelinePanel.tsx:98`.
- **Unwired Capabilities (`categoryCapabilities.ts:795-807`)**:
  - Capabilities `developer_programs_vefa` and `syndic_copro_calls` exist in `categoryCapabilities.ts`, but **zero** files in `src/components/screens/realestate/` call `isModuleEnabled(...)`! `RealEstatePropertiesView.tsx:689` and `RealEstateTradeModesPanel.tsx:88` unconditionally expose Syndic, VEFA, Student Housing, and Vacation Stays tabs regardless of capability flags.

#### 9.5 Supabase Schema, FK, RPC & Sync Mismatches
- **9 Missing Tables (all 9 quarantined in `PHASE2_5_TABLES`, `featureFlags.ts:102-110`)**:
  - `re_agent_commissions`, `re_dev_lots`, `re_dev_programs`, `re_maintenance_tickets`, `re_student_beds`, `re_syndic_assemblies`, `re_syndic_buildings`, `re_syndic_fund_calls`, `re_vacation_stays` — present in `realEstateService.ts` + `realEstateData.ts`, **absent from `final_supabase_schema.md`**.
- **1 Unused Service Table (`re_staff`)**: `re_staff` exists in `final_supabase_schema.md` and is unused by `realEstateService.ts`; `re_clients` is used directly via `VerticalClientsWorkspace` (`RealEstateClientsView.tsx:20`).
- **2 Missing RPCs (both listed in `PHASE2_5_RPCS`, `featureFlags.ts:216-217`, absent from `final_supabase_schema.md`)**:
  - `re_record_partial_rent_payment` (`realEstateService.ts:1744`), `re_apply_lease_indexation` (`realEstateService.ts:1760`).
- **Column Drift on Existing `re_*` Tables (`42703` `undefined_column` on `.select(...)` / `.upsert(...)`)**:
  - `re_properties`: missing `crm_party_id`, `photo_urls`, `featured_photo_url`, `portal_sync`, `version`.
  - `re_mandates`: missing `is_exclusive`, `secondary_staff_id`, `secondary_negotiator_name`, `primary_split_bps`, `secondary_split_bps`, `version`.
  - `re_leases`: missing `crm_party_id`, `renewal_count`, `indexation_rate_percent`, `indexation_frequency`, `next_indexation_date`, `indexation_history`, `version`.
  - `re_rent_schedules`: missing `quittance_number`, `remaining_due_dzd`, `partial_payment_seq`, `charges_dzd`, `payment_method`, `timbre_fiscal_dzd`, `unified_document_id`, `unified_payment_id`, `journal_entry_id`, `version`.
  - `re_visits`: missing `gps_status`, `gps_latitude`, `gps_longitude`, `gps_accuracy_meters`, `version`.
  - `re_inspections`: missing `validated_by`, `validated_at`, `is_locked`, `version`.
  - `re_leads`: missing `version`.
  - `re_sales`: missing `deal_number`, `mandate_id`, `buyer_phone`, `deposit_paid_dzd`, `commission_ht_dzd`, `commission_tva_dzd`, `commission_ttc_dzd`, `primary_agent_staff_id`, `secondary_agent_staff_id`, `primary_split_bps`, `secondary_split_bps`, `closing_checklist`, `unified_document_id`, `unified_payment_id`, `journal_entry_id`, `notes`, `version`.
  - `re_owner_ledger`: missing `lease_id`, `property_id`, `unified_payment_id`, `journal_entry_id`, `notes`, `version`.


### 10. `auto_garage` (Automotive Garage & Fleet Repair)

#### 10.1 Screen & Role Access Matrix
- **Configured Screens (`categoryScreens.ts:524-558`, `App.tsx:1763-1789`)**:
  - `dashboard` → `AutoGarageDashboardView` (routes `mecanicien` → `AutoGarageOrdersView` and `magasinier` → `AutoGaragePartsView`, `App.tsx:1766-1767`), `scheduler` & `registrations` → `AutoGarageOrdersView` (hosts Kanban, Collection, and embedded `AutoGarageBillingView` + `AutoGarageOrderDepthPanels`), `members` → `AutoGarageVehiclesView`, `clients` → `AutoGarageClientsView`, `shop` → `AutoGaragePartsView` (includes `AutoGaragePurchasingPanel`), `finance` (`App.tsx:1782`) → `AutoGarageOrdersView initialTab="billing"`, `history` → `AutoGarageHistoryView`, `staff` → `AutoGarageStaffView` (includes `AutoGarageTechCommissionsPanel`), plus Gestion Tail & `settings`.
- **Roles (`roleCatalog.ts:1209-1333`, `routePermissions.ts:213-220`)**:
  - `gerant`, `mecanicien`, `reception_caisse`, `chef_atelier`, `reception`, `magasinier`, `caisse`, `branch_manager`, `fleet_account_manager`. No `isReadOnlyAuditor: true` role is defined for `auto_garage`.
- **Role / UI Gating Gaps**:
  - **Destructive Actions Exposed to Low-Rank Roles**: `AutoGaragePartsView.tsx:144-160,1160,1203` properly hides part editing/deleting and `buyingPriceDzd` via `resolveBoutiquePermissions` (`perms.canManageCatalogue`), and `AutoGarageOrdersView.tsx:130-131` blocks the `'billing'` tab for `mecanicien` and `magasinier`. However, `AutoGarageOrdersView.tsx:1254,1293,1371` exposes `onBulkDelete` and `onDelete` unconditionally (allowing `mecanicien`, `caisse`, and `reception` to delete repair orders), and `AutoGarageVehiclesView.tsx:967,1007,1074` exposes `onBulkDelete`/`onDelete` to all roles with `members` access (`mecanicien`, `caisse`, `fleet_account_manager`).
  - **Tech Commission Payroll Sub-Panel Exposed Without `canViewPayroll`**: `AutoGarageStaffView.tsx:143` renders `AutoGarageTechCommissionsPanel` (including `postGarageCommissionsToPayroll`) even for `chef_atelier` and `branch_manager` who do **not** have `canViewPayroll` (`roleCatalog.ts:1255-1319`).
  - **`finance` Tab Gate Blocks `fleet_account_manager` & `caisse` Check**: `AutoGarageOrdersView.tsx:129-131` gates the `'billing'` tab with `useCanAccessScreen('finance')`; since `fleet_account_manager` and `caisse` both have `'finance'` added in `routePermissions.ts:217,220` (`GARAGE` extra routes), they pass, while `reception` and `mecanicien` remain blocked.

#### 10.2 Button / Action & CRUD Audit
- **Working Flows**:
  - Work Orders (`addOrder`, `updateOrder`, `deleteOrder`, `updateOrderStatus`, `assignBayToOrder` / `releaseBay`, `requisitionPartToOrder`, `approveWorkOrderEstimate`, `attachEstimatePhoto` / `removeEstimatePhoto`, `addFlatRateLaborLine`, `startWorkOrderTimer`, `stopWorkOrderTimer`), Detailing/Claims/PV/Tires (`applyDetailingPackage`, `upsertInsuranceClaim`, `createInspectionPv`, `upsertTireStorageEntry`), Vehicles (`addVehicle`, `updateVehicle`, `deleteVehicle`, `transferVehicleOwner`), Spare Parts & Purchasing (`addPart`, `updatePart`, `deletePart`, `addSupplier`, `createPurchaseOrder`, `receivePurchaseOrderWithBl` with BL warranty expiry), Fleets (`addFleet`, `updateFleet`, `deleteFleet`), Billing & Cash (`createInvoice`, `markInvoicePaid`, `reopenInvoicedWorkOrder` with Credit Note `avoir`, `closeCashRegisterZ`), Tech Commissions (`recordGarageTechCommission`, `postGarageCommissionsToPayroll`).
- **Missing Delete / Lifecycle Actions**:
  - **No UI Delete Actions** for `garage_invoices`, `garage_suppliers`, `garage_purchase_orders`, `garage_flat_rate_labor`, `garage_technician_time_logs`, `garage_insurance_claims`, `garage_inspection_pvs`, `garage_tire_storage`, or `garage_tech_commissions` (only `deleteOrder`, `deleteVehicle`, `deletePart`, `deleteFleet`, and `removeEstimatePhoto` exist in `garageData.ts`).
  - **Z Cash Closures Have No Remote Persistence**: `closeCashRegisterZ` (`garageData.ts:2704-2733`) stores closures only in local slice `cashClosures` — no `garageService` call writes them to Supabase (no `garage_cash_closures` table exists).

#### 10.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Strong Billing, Credit-Note, Parts & Commission Sync**:
  - `AutoGarageBillingView.tsx:533-655` runs a full closed circle on OR settlement: `ensurePartyForEntity` → `createUnifiedDocument` (`facture` or `bl`) → `recordUnifiedPayment` (`inflow`) → `postManualJournalEntry` (SCF balanced draft) → `createInvoice` / locked `updateOrder`. Reopening an invoiced OR (`AutoGarageBillingView.tsx:2456-2471`) calls `createCreditNoteForDocument` → `reopenInvoicedWorkOrder` (`garage_reopen_invoiced_order` RPC + `upsertWorkOrder` fallback).
  - `markInvoicePaid` (`garageData.ts:2608`) emits `emitBusinessRewardEvent` (`garage_order_paid`), and `stopWorkOrderTimer` (`garageData.ts:2973`) automatically generates & persists `GarageTechCommission`.
- **Sync Gaps**:
  1. **Supplier Purchase Order Reception (`receivePurchaseOrderWithBl`) Bypasses Unified AP & SCF**: `garageData.ts:3042-3110` increments local stock and calls `garage_receive_purchase_order` RPC, but does **not** create an AP supplier bill (`createUnifiedDocument`) or purchase journal entry (`postManualJournalEntry`), leaving `garage_purchase_orders.journal_entry_id` always `null`.
  2. **Garage Tech Commissions Are Not Hydrated by `useGarageData`**: `AutoGarageTechCommissionsPanel.tsx:39` reads `garageTechCommissions` from `store.ts` while `garageData.ts` manages the other 15 slices via `useUnifiedBranchSlice` (splitting state/hydration).
  3. **`garage_clients` Direct Table vs Text-Matched Links**: `AutoGarageClientsView.tsx:30` uses `garage_clients` directly; `AutoGarageOrdersView` / `AutoOrderModal` create orders using `clientName`/`clientPhone` text fields without setting `clientCrmPartyId` consistently across manual intakes.

#### 10.4 Settings & Module Configuration Audit
- **Wired `categorySettings` Keys (`SettingsBusinessFiscalTab.tsx:1798-1827`)**:
  - `workshopHourlyRateDzd` (default `2500`) → wired in `AutoGarageBillingView.tsx:136`.
  - `warrantyDays` (default `90`) & `warrantyKm` (default `5000`) → wired in `AutoOrderModal.tsx:68-69` and `AutoGarageBillingView.tsx:137-138,605-606,1716,2224`.
- **Unwired Capabilities (`categoryCapabilities.ts:772-792`)**:
  - Capabilities `insurance_claims`, `tire_hotel_storage`, and `fleet_billing` exist in `categoryCapabilities.ts`, yet **zero** files in `src/components/screens/garage/` call `isModuleEnabled(...)`. `AutoGarageOrderDepthPanels.tsx` and `AutoGarageBillingView.tsx` show body-shop insurance claims, tire storage, and fleet billing regardless of module toggles.

#### 10.5 Supabase Schema, FK, RPC & Sync Mismatches
- **7 Missing Tables (all 7 quarantined in `PHASE2_5_TABLES`, `featureFlags.ts:95-101`)**:
  - `garage_detailing_packages`, `garage_flat_rate_labor`, `garage_inspection_pvs`, `garage_insurance_claims`, `garage_tech_commissions`, `garage_technician_time_logs`, `garage_tire_storage` — used by `garageService.ts` + `garageData.ts`, **absent from `final_supabase_schema.md`**.
- **3 Unused DB Tables**: `garage_part_requisitions`, `garage_staff`, and `garage_work_order_items` exist in `final_supabase_schema.md` but are never queried or written by `garageService.ts` (`garage_clients` is used directly in `AutoGarageClientsView.tsx:30`).
- **2 Missing RPCs (both listed in `PHASE2_5_RPCS`, `featureFlags.ts:214-215`, absent from `final_supabase_schema.md`)**:
  - `garage_receive_purchase_order`, `garage_reopen_invoiced_order` (`garageService.ts:496`). (`garage_assign_bay`, `garage_release_bay`, and `garage_requisition_part` ARE present in `final_supabase_schema.md`).
- **Column Drift on Existing `garage_*` Tables (`42703` `undefined_column` on `.select(...)` / `.upsert(...)`)**:
  - `garage_bays`: missing `version`.
  - `garage_fleet_contracts`: missing `version`.
  - `garage_invoices`: missing `version`.
  - `garage_parts`: missing `oem_reference`, `unit`, `supplier_id`, `compatibility`, `default_warranty_months`, `version`.
  - `garage_purchase_orders`: missing `delivery_note_number`, `ordered_at`, `received_at`, `received_by_name`, `warranty_months`, `warranty_expiry_date`, `lines_received`, `notes`, `journal_entry_id`, `version`.
  - `garage_suppliers`: missing `nif`, `rc_number`, `email`, `payment_terms_days`, `crm_party_id`, `version`.
  - `garage_vehicles`: missing `crm_party_id`, `vehicle_type`, `plate_format`, `last_service_km`, `last_service_date`, `next_service_km`, `next_service_date`, `daily_avg_km`, `tech_control_expiry`, `insurance_expiry`, `carte_grise_number`, `ownership_history`, `version`.
  - `garage_work_orders`: missing `client_crm_party_id`, `estimate_status`, `estimate_approved_at`, `estimate_approved_by`, `estimate_photos`, `quote_unit_prices_snapshot`, `labor_lines`, `mileage_override_reason`, `detailing_package_id`, `is_locked_invoiced`, `reopen_credit_note_id`, `reopen_reason`, `reopened_at`, `unified_document_id`, `journal_entry_id`, `version`.


### 11. `manufacturing_production` (Manufacturing & Workshop Production)

#### 11.1 Screen & Role Access Matrix
- **Configured Screens (`categoryScreens.ts:603-644`, `App.tsx:1819-1848`)**:
  - `dashboard` → `ManufacturingDashboardView` (routes `operateur` → `ManufacturingWorkstationView`, `App.tsx:1822`), `scheduler` → `ManufacturingOrdersView` (also hosts embedded `ManufacturingQcView` tab), `registrations` → `ManufacturingWorkstationView`, `shop` → `ManufacturingBomView` (includes `cutting` 1D/2D cutting optimizer tab), `members` → `ManufacturingMaterialsView` (tabs: `inventory`, `vouchers`, `finished_goods`, `shortages`, `traceability`), `clients` → `ManufacturingClientsView`, `finance` (`App.tsx:1841`) → `ManufacturingOrdersView initialTab="qc"`, `history` → `ManufacturingHistoryView`, `staff` → `ManufacturingStaffView` (includes `ManufacturingPieceRatePanel`), plus Gestion Tail & `settings`.
- **Roles (`roleCatalog.ts:1450-1575`, `routePermissions.ts:229-234`)**:
  - `gerant`, `operateur`, `chef_atelier`, `magasinier`, `qualite`, `commercial_devis`, `plant_director`, `cost_controller` (`isReadOnlyAuditor: true`), `supply_chain_lead`.
- **Role / UI Gating Gaps**:
  - **Strong Read-Only Auditor Gating on Primary Views, Partial Gap on Materials/Workstation**: `ManufacturingDashboardView.tsx:43`, `ManufacturingOrdersView.tsx:131,973,980,1229,1620,1640`, `ManufacturingBomView.tsx:92,1021,1028,1232`, and `ManufacturingQcView.tsx:81` explicitly check `useIsReadOnlyAuditor()`. However, `ManufacturingMaterialsView.tsx` and `ManufacturingWorkstationView.tsx` do not check `useIsReadOnlyAuditor()` (note `cost_controller` has `members` blocked in `roleCatalog.ts:1559`, while `supply_chain_lead` can edit materials/orders).
  - **Cross-Role Tab & Payroll Access Leaks**:
    - `ManufacturingOrdersView.tsx:132-136` blocks `operateur` and `magasinier` from the `qc` tab, but leaves `onDelete` / `onBulkDelete` active for `operateur` (`scheduler` is allowed for `operateur`, `roleCatalog.ts:1478`), `qualite`, `commercial_devis`, and `supply_chain_lead`.
    - `ManufacturingStaffView.tsx:151` mounts `ManufacturingPieceRatePanel` unconditionally for `chef_atelier` and `plant_director` even though neither has `canViewPayroll` (`roleCatalog.ts:1484-1549`).

#### 11.2 Button / Action & CRUD Audit
- **Working Flows**:
  - Manufacturing Orders (`addOrder`, `updateOrder`, `deleteOrder`, `updateOrderStatus`, `produceFinishedGoodsFromOrder`), BOM & Versions (`addBom`, `updateBom`, `forkBom` via `mfg_create_bom_version`, `deleteBom`), Raw Materials & Vouchers (`addMaterial`, `updateMaterial`, `addVoucher`, `releaseFinishedGoodsLot`), QC & Scrap/NCR (`addQcRecord`, `updateQcRecord`, `recordScrapWithNcr`), Workstation Terminal (`logWorkstationSession` with operator PIN + 4-item PPE safety gate + timer + scrap tolerance evaluation, `triggerAndonAlert`, `resolveAndonAlert`, `upsertMachine`, `scheduleMaintenanceTicket`, `completeMaintenanceTicket`), Cutting Optimizer (`saveCuttingPlan`), Piece-Rate Payroll (`recordMfgPieceRateEntry`, `postMfgPieceRateToPayroll`).
- **Missing Delete Actions**:
  - `manufacturingData.ts` only exposes `deleteOrder` and `deleteBom`; there are **no UI delete actions** for raw materials (`mfg_raw_materials`), store vouchers (`mfg_material_vouchers`), QC inspections, NCR records, Andon alerts, finished goods lots, machines, maintenance tickets, workstation logs, cutting plans, or piece-rate entries.
  - `mfg_workstations` has `upsertMachine` in `manufacturingData.ts:2609`, though no dedicated standalone machine management CRUD screen exists outside workstation maintenance modals.

#### 11.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Closed-Circle Flows**:
  - Completing an OF / B2B order (`ManufacturingOrdersView.tsx:1621` & `ManufacturingBomView.tsx:1515` & `ManufacturingMaterialsView.tsx:2510`) opens `UnifiedInvoiceComposerModal` (`docType: 'facture'`/`'bl'`) and writes `linkedUnifiedDocId` back to `ManufacturingOrder` (`1629`). `updateOrderStatus` (`manufacturingData.ts:1553`) emits `emitBusinessRewardEvent` on completion.
  - `ManufacturingWorkstationView.tsx:438` logs sessions (`logWorkstationSession`) and automatically accrues `MfgPieceRateEntry` records when `pieceRateCentimes > 0`. Exceeding `scrapTolerancePercent` opens an NCR (`recordScrapWithNcr`).
- **Sync Gaps**:
  1. **No Direct SCF Costing / WIP Variance Journal Posting from OF Completion**: Closing an OF (`ManufacturingOrdersView`) or releasing finished goods (`releaseFinishedGoodsLot`) does not post SCF manufacturing Class 6/7/3 WIP/finished-goods valuation journals (`postManualJournalEntry` is absent from `src/components/screens/manufacturing/`).
  2. **`mfg_ncr_records` Unquarantined Table + `mfg_scrap_with_ncr` Unquarantined RPC**: Both are queried/invoked directly in `manufacturingData.ts` without any `isPhase2_5TableQuarantined` check in `featureFlags.ts`.
  3. **Piece-Rate Entries Split Store**: `ManufacturingPieceRatePanel.tsx:38` reads `pieceRateEntries` from `store.ts` rather than `manufacturingData.ts`'s `useUnifiedBranchSlice`.
  4. **`mfg_clients` Direct Table vs Text-Matched OFs**: `ManufacturingClientsView.tsx:18` uses `mfg_clients`; client orders in `renderDomainTab` (`100`) match solely by `o.clientName === client.fullName` instead of FK `crmPartyId`.

#### 11.4 Settings & Module Configuration Audit
- **Wired `categorySettings` Keys (`SettingsBusinessFiscalTab.tsx:1863-1892`)**:
  - `overheadPercent` (default `12`) → wired in `ManufacturingOrderModal.tsx:52,163`.
  - `scrapTolerancePercent` (default `3`) → wired in `ManufacturingWorkstationView.tsx:129,251`, `ManufacturingQcView.tsx:83`, and `ManufacturingOrdersView.tsx:140,1861`.
  - `batchCodePrefix` (default `'LOT-'`) → wired in `ManufacturingOrderModal.tsx:53,188`.
- **Unwired Capabilities (`categoryCapabilities.ts:810-830`)**:
  - `dimension_cutting_optimizer`, `andon_alerts`, and `piece_rate_payroll` are defined in `categoryCapabilities.ts`, yet **zero** files in `src/components/screens/manufacturing/` call `isModuleEnabled(...)`! `ManufacturingBomView.tsx:660` (`cutting` tab), `ManufacturingWorkstationView.tsx` (Andon alerts), and `ManufacturingStaffView.tsx:151` (`ManufacturingPieceRatePanel`) render unconditionally.

#### 11.5 Supabase Schema, FK, RPC & Sync Mismatches
- **6 Missing Tables (5 quarantined in `PHASE2_5_TABLES` at `featureFlags.ts:111-115`; 1 UNQUARANTINED)**:
  - Quarantined: `mfg_alerts`, `mfg_cutting_plans`, `mfg_finished_goods`, `mfg_machine_maintenance`, `mfg_piece_rate_entries`.
  - **UNQUARANTINED Missing Table**: `mfg_ncr_records` (`manufacturingService.ts:829,894`, `manufacturingData.ts:917`) is **absent from both `final_supabase_schema.md` AND `PHASE2_5_TABLES`**!
- **2 Unused DB Tables**: `mfg_batches` and `mfg_staff` exist in `final_supabase_schema.md` and are never used by `manufacturingService.ts` (`mfg_clients` is used directly by `ManufacturingClientsView.tsx:18`).
- **7 Missing RPCs called in `manufacturingService.ts` (multi-line `rpcOrQueue` calls, none exist in `final_supabase_schema.md`)**:
  - Listed in `PHASE2_5_RPCS` (`featureFlags.ts:218-223`): `mfg_create_bom_version` (`366`), `mfg_trigger_andon_alert` (`970`), `mfg_resolve_andon_alert` (`991`), `mfg_complete_machine_maintenance`, `mfg_release_finished_goods_lot`, `mfg_post_piece_rate_to_payroll`.
  - **UNQUARANTINED Missing RPC**: `mfg_scrap_with_ncr` (`manufacturingService.ts:889`) — absent from both `final_supabase_schema.md` and `PHASE2_5_RPCS`!
- **Column Drift on Existing `mfg_*` Tables (`42703` `undefined_column` on `.select(...)` / `.upsert(...)`)**:
  - `mfg_bom_recipes`: missing `row_version`, `bom_family_id`, `version_number`, `parent_bom_id`.
  - `mfg_orders`: missing `crm_party_id`, `pinned_bom_version`, `bom_snapshot`, `unit_piece_rate_centimes`, `actual_material_cost_centimes`, `actual_labor_cost_centimes`, `cmup_recalc_delta_centimes`, `linked_unified_doc_id`, `version`.
  - `mfg_workstation_logs`: missing `operator_staff_id`, `pin_verified`, `pin_verified_at`, `ppe_checklist`, `ppe_verified`, `ppe_verified_at`, `session_status`, `piece_rate_centimes`, `downtime_reason`, `version`.
  - `mfg_material_vouchers`, `mfg_qc_inspections`, `mfg_raw_materials`: each missing `version`.


### 12. `construction_contractor` (Construction & BTP Contracting)

#### 12.1 Screen & Role Access Matrix
- **Configured Screens (`categoryScreens.ts:732-766`, `App.tsx:1966-1994`)**:
  - `dashboard` → `ContractorDashboardView` (routes `chef_chantier` → `ContractorDailyLogsView`, `App.tsx:1969`), `members` / `registrations` → `ContractorSitesView` (tabs: `sites`, `tenders`, `guarantees`, `quick_trades`, `dgp`), `clients` → `ContractorClientsView`, `shop` → `ContractorBoqView`, `scheduler` → `ContractorDailyLogsView` (tabs: `logs`, `concrete`, `equipment`, `hse`, `materials`, `payroll`), `finance` (`App.tsx:1988`) → `ContractorSitesView initialTab="dgp"`, `history` → `ContractorHistoryView`, `staff` → `ContractorStaffView`, plus Gestion Tail & `settings`.
- **Roles (`roleCatalog.ts:1862-1975`, `routePermissions.ts:248`)**:
  - `gerant`, `chef_chantier` (`FRONTLINE_KIOSK_LANDING_MAP`: `scheduler`), `conducteur` (`conducteur_travaux`), `metreur` (`daf_metreur`), `comptable`, `directeur_travaux` (`isBranchScoped: true`), `hse_qualite`, `magasinier_chantier`. **No `isReadOnlyAuditor: true` role is defined** in `CONTRACTOR_ROLES`.
- **Role / UI Gating Gaps**:
  - `ContractorDashboardView.tsx:43` checks `useIsReadOnlyAuditor()` and `ContractorSitesView.tsx:122-125` gates the `dgp` tab via `useCanAccessScreen('finance')` + `!['chef_chantier', 'hse_qualite', 'magasinier_chantier'].includes(activeContractorRole || '')`.
  - **Missing Role Guards Across Operational Sub-Views & Actions**:
    - `ContractorSitesView.tsx` leaves `New Site`, `onEdit`, `onDelete` (`1529`, `1638`), `onBulkDelete` (`1489`), `Tenders`, `Avenants`, `Bank Guarantees`, and `Quick Quotes` active for `chef_chantier`, `hse_qualite`, and `magasinier_chantier` (all of whom have `members` in `allowedScreens`).
    - `ContractorBoqView.tsx` has **zero** role or read-only guards: `chef_chantier` and `magasinier_chantier` (allowed on `shop`) can create/edit/delete BOQ items (`899`, `939`, `1011`), advance `+10%`, and open CCAG price revision.
    - `ContractorDailyLogsView.tsx` has **zero** per-tab role checks across `logs`, `concrete`, `equipment`, `hse`, `materials`, and `payroll` — allowing `hse_qualite` to post/pay `Paie Journaliers` (`1662`) and `chef_chantier` to settle daily worker payrolls.

#### 12.2 Button / Action & CRUD Audit
- **Working Flows**:
  - Projects (`addProject`, `updateProject`, `deleteProject`, `+5%` quick progress, NFC site badges, equipment tags), BOQ Items (`addBoqItem`, `updateBoqItem`, `deleteBoqItem`, `+10%` execution, `PriceRevisionModal`), Daily Logs (`addDailyLog`, duplicate, PV print), Concrete Pours (`addConcretePour`, 28-day MPa update & CTC sign-off), Equipment Fuel (`addEquipmentLog`, fuel consumption anomaly check), HSE Incidents (`addSafetyIncident`, `resolveSafetyIncident`), Site Materials & Requisitions (`adjustSiteMaterialStock`, `addMaterialRequisition`, `deliverMaterialRequisition`), Daily Worker Payrolls (`addDailyWorkerPayroll`, `markDailyWorkerPayrollPaid`), Tenders & Avenants (`addTender`, `updateTenderStatus`, `addAvenant`, `approveAvenant`), Bank Guarantees (`addBankGuarantee`, `releaseBankGuarantee`), Planning Milestones (`addPlanningTask`, `updatePlanningTaskProgress`), Quick Trades Quotes (`addQuickQuote`, `updateQuickQuoteStatus`), DGP Billing (`addDgp`, `updateDgpStatus`, `handleReleaseRetention`, `addSubcontractorStatement`, `updateSubcontractorStatementStatus`, `CacobatphDossierModal`, `ContractorDecomptePrintModal`).
- **Missing UI Delete & Bugs**:
  - `contractorData.ts` only exposes `deleteProject` and `deleteBoqItem` (`2468`, `2471`). Although `contractorService.ts:1602-1690` implements 18 additional `delete*` methods (`deleteDailyLog`, `deleteDgp`, `deleteServiceOrder`, `deleteConcretePour`, `deleteSubcontractor`, `deleteEquipmentLog`, `deleteAvenant`, `deleteTender`, `deleteBankGuarantee`, `deleteMaterialRequisition`, `deleteSiteMaterial`, `deleteSubcontractorStatement`, `deleteDailyWorkerPayroll`, `deletePlanningTask`, `deleteSafetyIncident`, `deleteCacobatphDossier`, `deleteQuickQuote`), **zero UI delete triggers exist** for any of them.
  - **Bug in `contractorData.ts:2044-2046`**: `addConcretePour` redo calls `syncCoordinator.restoreRow('btp_daily_logs', 'pour_' + re.id, ...)` even though `deleteConcretePour` soft-deletes from `btp_concrete_pours` (`contractorService.ts:1618`).

#### 12.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Closed-Circle Flows**:
  - Approving an avenant (`approveAvenant`, `contractorData.ts:2092-2098`) automatically increments `project.approvedAvenantsDzd`; delivering a material requisition (`deliverMaterialRequisition`, `2158-2160`) increments `siteMaterials` stock; marking a DGP `'Paid'` (`contractorData.ts:1896-1925`) emits `btp_decompte_settled` loyalty reward events and reverses on revert.
- **Sync Gaps**:
  1. **Zero Unified Finance / SCF Accounting Integration**: Neither `ContractorBillingView.tsx` (DGP creation/settlement, subcontractor statements, retention release) nor `ContractorDailyLogsView.tsx` (daily worker payrolls, material requisitions) calls `createUnifiedDocument`, `recordUnifiedPayment`, or `postManualJournalEntry` — DGP billings, retention holds/releases (Class 4117/165), subcontractor bills, and site payroll never enter the unified ledger or SCF trial balance.
  2. **3 Guarded BTP RPCs Never Invoked**: `featureFlags.ts:231-233` defines `btp_create_decompte_guarded`, `btp_release_retention_guarded`, and `btp_signoff_concrete_pour_guarded`, but `contractorService.ts` and `contractorData.ts` call **0 RPCs**; cumulative caps, retention eligibility, and 28-day concrete sign-off remain client-side checks only.
  3. **`contractor_clients` Text-Matched Projects (`ContractorClientsView.tsx:98-104`)**: `renderDomainTab` links sites, DGPs, and subcontractors strictly by string matching `client.fullName` instead of `crm_party_id`.

#### 12.4 Settings & Module Configuration Audit
- **Wired `categorySettings` Keys (`SettingsBusinessFiscalTab.tsx:1958-1993`)**:
  - `retenueGarantiePercent` (default `5`) → wired in `ContractorBillingView.tsx:108` and `ContractorProjectModal.tsx:51`.
  - `avanceForfaitairePercent` (default `15`) → wired in `ContractorBillingView.tsx:109,1319-1348`.
  - `defaultSituationsUnit` (default `'m2'`) → wired in `ContractorBoqView.tsx:96,123,181`.
- **Unwired Capabilities (`categoryCapabilities.ts:872-894`)**:
  - `daily_workers_cacobatph`, `safety_hse`, and `full_boq_tenders` are defined in `categoryCapabilities.ts`, yet **zero** files in `src/components/screens/contractor/` call `isModuleEnabled(...)`! (`ContractorSitesView.tsx:118` resolves `capabilities` only for `supportsStaffBadgeCard` and `channels.barcodeLabels`).

#### 12.5 Supabase Schema, FK, RPC & Sync Mismatches
- **8 Missing Tables (all 8 quarantined in `PHASE2_5_TABLES`, `featureFlags.ts:132-139`)**:
  - `btp_avenants`, `btp_bank_guarantees`, `btp_concrete_pours` (dual-read from `btp_daily_logs` meta pack), `btp_daily_worker_payrolls`, `btp_material_requisitions`, `btp_planning_tasks`, `btp_quick_quotes`, `btp_tenders`.
- **1 Unused DB Table**: `btp_staff` exists in `final_supabase_schema.md` and is unused by `contractorService.ts` (`contractor_clients` is used directly via `ContractorClientsView.tsx:19`).
- **3 Uncalled Quarantined RPCs**: `btp_create_decompte_guarded`, `btp_release_retention_guarded`, `btp_signoff_concrete_pour_guarded` exist in `PHASE2_5_RPCS` (`featureFlags.ts:231-233`) and are absent from both `final_supabase_schema.md` and `contractorService.ts`.
- **Column Drift on Existing `btp_*` Tables (`42703` `undefined_column`)**:
  - `btp_projects`: missing `crm_party_id`, `trade_preset_mode`, `approved_avenants_dzd`, `retention_released_dzd`, `handover_stage`, `site_notes`, `version`.
  - `btp_boq_items`: missing `billed_qty`, `price_study_margin_pct`, `boq_notes`, `version`.
  - `btp_decomptes`: missing `crm_party_id`, `avenant_ref`, `verified_by`, `signed_at`, `version`.
  - `btp_cacobatph_dossiers`: missing `project_id`, `start_date`, `end_date`, `stoppage_hours`, `weather_condition`, `onm_bulletin_ref`, `cacobatph_center`, `worker_names_json`.
  - `btp_safety_incidents`: missing `status`, `injury_count`, `site_zone`, `photo_path`, `reported_by_name`.
  - `btp_subcontract_claims`: missing `gross_work_dzd`, `previous_cumul_dzd`, `retention_pct`, `retention_held_dzd`, `retention_released`, `net_payable_dzd`, `payment_ref`.
  - `btp_materials`: missing `crm_party_id`, `version`.
  - `btp_daily_logs`, `btp_equipment`, `btp_subcontractors`: each missing `version`.


### 13. `logistics_delivery` (Logistics, Couriers & Delivery)

#### 13.1 Screen & Role Access Matrix
- **Configured Screens (`categoryScreens.ts:696-730`, `App.tsx:1879-1964`)**:
  - `dashboard` → `LogisticsDashboardView` (`hub_sorter` & `stop_desk_agent` render specialized role headers + `LogisticsScannerView`, `App.tsx:1918-1939`), `members` → `LogisticsShipmentsView`, `clients` → `LogisticsClientsView` (tabs `clients`, `cod` gated by `canViewCodTab`), `scheduler` → `LogisticsManifestsView` (tabs `manifests`, `cod` gated by `canViewCodTab`), `registrations` → `LogisticsScannerView` (modes `Bagging`, `Intake`, `Unbagging`), `finance` (`App.tsx:1957-1958`) → `LogisticsClientsView initialTab="cod"` (embeds `LogisticsCodView`), `history` → `LogisticsHistoryView`, `staff` → `LogisticsStaffView`, plus Gestion Tail & `settings`.
- **Roles (`roleCatalog.ts:1719-1860`, `routePermissions.ts:242-247`)**:
  - `gerant`, `dispatcher_desk`, `livreur`, `dispatcher`, `hub_sorter`, `stop_desk_agent`, `comptable_cod`, `wilaya_hub_manager` (`isBranchScoped: true`), `fleet_manager`, `hq_cod_treasurer` (`isReadOnlyAuditor: true`, `allowedScreens: ['home', 'clients', 'scheduler', 'history', 'bi_reports', 'preferences']`).
  - `FINANCE_TAB_ROLES_BY_CATEGORY.logistics_delivery` (`routePermissions.ts:242-247`): `stop_desk_agent`, `comptable_cod`, `wilaya_hub_manager`, `hq_cod_treasurer` (+ `gerant`). `LogisticsClientsView.tsx:37-38` and `LogisticsManifestsView.tsx:96-97` compute `canViewCodTab = canAccessFinance && !['livreur', 'hub_sorter', 'fleet_manager'].includes(activeLogisticsRole || '')`.
- **Role / UI Gating Gaps**:
  - **`LogisticsManifestsView.tsx` NEVER checks `useIsReadOnlyAuditor()`**: `hq_cod_treasurer` has `scheduler` in `allowedScreens` and sees active `Nouveau Manifeste` CTA (`719-726`), `onEdit` (`927`), `onDelete` (`928`, `1023`), `onBulkDelete` (`888`), `Clôturer tournées` (`858`, `960`), and `Décharge Caisse` (`950`, `1108`) — relying solely on post-click toast rejection from `guardCategoryHookApi` (`logisticsData.ts:1936-1943`).
  - **`LogisticsShipmentsView.tsx` & `LogisticsScannerView.tsx` omit role-level write guards**: `livreur`, `hub_sorter`, and `stop_desk_agent` have `'members'` and `'registrations'` in `allowedScreens`, yet `LogisticsShipmentsView.tsx` exposes `New Shipment` (`705`), `onEdit` (`882`), `onDelete` (`883`, `1001`), `onBulkDelete` (`849`), and bulk status updates (`832`) to all permitted roles, while `LogisticsScannerView.tsx` exposes `Poser Scellé & Fermer` (`832`) without role checks.
  - (`LogisticsDashboardView.tsx:43`, `LogisticsClientsView.tsx:24`, `LogisticsCodView.tsx:86`, and `LogisticsOperationsPanel.tsx:87` properly invoke `useIsReadOnlyAuditor()`.)

#### 13.2 Button / Action & CRUD Audit
- **Working Flows**:
  - Shipments (`addShipment`, `updateShipment`, `deleteShipment`, `updateShipmentStatus`, single/bulk delete, bulk status update, `LogisticsShipmentModal`, `StopDeskHandoverModal`, `LogisticsDriverPodModal`, `LogisticsTrackingDrawer`, 100×150 AWB labels).
  - Scanner & Bags (`handleScanCode` across `Bagging`/`Intake`/`Unbagging` with `detectDuplicateParcelScan`, camera scanner & ScanBus, `sealBag` modal). Note: `LogisticsScannerView.tsx` has **no UI** to create new `TransportBag` records (`addBag` at `logisticsData.ts:1966` is unexposed in UI).
  - Manifests (`addManifest`, `updateManifest`, `deleteManifest`, bulk close/delete, `TransportManifestPrintModal` Décret 05-468, `CourierDischargeModal` with `allocateDocumentNumber('log_discharge')` at `122`).
  - COD Treasury & Ops (`toggleSettledId`, bulk settle, `executeRemittance` with Clé 97 CCP gate, `AlgeriePosteSfp01Modal` export, COD receipt print, `WilayaTariffModal` 6-zone CRUD, `addDriverPayout`, `LogisticsOperationsPanel` 6 sub-tabs: fleet logs, merchant fee invoice preview, carrier webhooks, freight waybills, moving m³ quotes, cold-chain logs, customs D10, towing dispatches).
- **Missing UI Delete & Bugs**:
  - `logisticsService.ts:626-649` only implements `deleteShipment`, `deleteBag`, `deleteManifest`, `deleteDischarge`, and `deleteRemittance` — and even `deleteBag`, `deleteDischarge`, and `deleteRemittance` are omitted from `useLogisticsData` return (`logisticsData.ts:1944-1989`). Zero delete methods or UI delete actions exist for the 11 other domain collections (`parcelEvents`, `pods`, `driverPayouts`, `vehicleLogs`, `merchantFeeInvoices`, `carrierIntegrations`, `freightWaybills`, `movingQuotes`, `coldChainLogs`, `customsDossiers`, `towingDispatches`).
  - **Bug in `LogisticsCodView.tsx:305-327` & `974-992`**: `handleSettle` and bulk `"Virer Net"` wrap `setSettledIds` in manual undo/redo closures. Bulk `"Virer Net"` calls `setSettledIds` directly instead of `toggleSettledId`, so it skips `updateShipment({ isSettled: true, settledAt })` (`logisticsData.ts:1634-1638`) and loyalty event emission (`1643-1659`); likewise single `handleSettle`'s undo/redo restores `settledIds` without syncing `logistics_parcels.settled_at`.
  - **Non-Atomic Sequential Codes (`logisticsData.ts:54-71`, `1734`, `1771`, `1820`, `1835`, `1864`, `1879`)**: `addDriverPayout`, `issueMerchantFeeInvoice`, `addFreightWaybill`, `addMovingQuote`, `addCustomsDossier`, and `addTowingDispatch` generate codes via `nextLogisticsSequentialCode` (`localStorage` `atrium_logistics_local_seq_v1`) rather than `allocateDocumentNumber` (unlike `LogisticsShipmentModal.tsx:247` & `CourierDischargeModal.tsx:122`).
  - **Duplicate Write Races (`logisticsData.ts:1320-1326`, `1606-1612`, `CourierDischargeModal.tsx:152-166`)**: `sealBag` calls both `logisticsService.sealBag` (`logistics_seal_bag` RPC) AND `logisticsService.upsertBag`; `executeRemittance` calls both `upsertRemittance` AND `executeRemittanceValidated`; `CourierDischargeModal` calls `recordDischargeWithVariance` AND `onSaveDischarge` (`upsertDischarge`).
  - **No Undo/Redo** on 13 secondary mutations in `logisticsData.ts:1670-1888` (`addParcelEvent`, `addDeliveryPod`, `addDriverPayout`, `addVehicleLog`, `issueMerchantFeeInvoice`, `addCarrierIntegration`, `toggleCarrierIntegration`, `addFreightWaybill`, `addMovingQuote`, `addColdChainLog`, `addCustomsDossier`, `addTowingDispatch`, `toggleSettledId`).

#### 13.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Closed-Circle Flows**:
  - `LogisticsShipmentModal.tsx:123-139` dynamically fetches `wilayas_ref` and `logistics_wilaya_tariffs` and applies `baseWeightThresholdKg` & `parcelTrackingPrefix`.
  - `addDeliveryPod` (`logisticsData.ts:1688-1728`) propagates `outcome`, `podSignatureUrl`, `podGpsLat/Lng`, and `attemptCount` back to `logistics_shipments` and logs a `parcelEvent`.
- **Sync Gaps**:
  1. **12 Unhydrated Slices in `registerUnifiedCategoryHydrator('logistics_delivery')` (`logisticsData.ts:778-836`)**: Hydrates only 5 tables (`logistics_parcels`, `logistics_courier_bags`, `logistics_fleet`, `logistics_discharges`, `logistics_remittances`). The other 12 slices (`parcelEvents`, `pods`, `driverPayouts`, `vehicleLogs`, `merchantFeeInvoices`, `carrierIntegrations`, `freightWaybills`, `movingQuotes`, `coldChainLogs`, `customsDossiers`, `towingDispatches`, `settledIds`) have zero `fetch*` methods in `logisticsService.ts` and never hydrate from Supabase.
  2. **Zero Unified Finance / SCF Ledger Integration**: Neither `executeRemittance`, `addDischarge`, `issueMerchantFeeInvoice` (computes SCF preview lines in memory only), `addDriverPayout`, nor `LogisticsCodView` calls `createUnifiedDocument`, `recordUnifiedPayment`, or `postManualJournalEntry` — COD collections, merchant remittances, driver payouts, and fuel expenses never hit SCF journals.
  3. **FKs Hardcoded Null + Packed JSON (`logisticsService.ts:178-207`, `331-368`, `390-436`)**: `upsertShipment` sends `merchant_id: null, driver_id: null`; `logistics_parcels.commune`, `logistics_courier_bags.driver_name`, `logistics_fleet.vehicle_model`, `logistics_discharges.driver_name`, and `logistics_remittances.merchant_name` carry packed `__atrium_log__:` payloads; `upsertDischarge` (`424`) and `upsertRemittance` (`519`) synthesize stub rows in `logistics_drivers` / `logistics_merchants` with `phone: ''`.
  4. **`logistics_clients` Text-Matched Parcel Link (`LogisticsClientsView.tsx:158-210`)**: `domainQuickAction` and `renderDomainTab` match shipments solely by case-insensitive `merchantName` / `recipientName === client.fullName` instead of `crmPartyId`.

#### 13.4 Settings & Module Configuration Audit
- **Wired `categorySettings` Keys (`SettingsBusinessFiscalTab.tsx:1928-1955`)**:
  - `codRemittanceFeePercent` (default `1.5`) → wired in `LogisticsClientsView.tsx:56`, `LogisticsCodView.tsx:88`, `LogisticsOperationsPanel.tsx:91`, `logisticsData.ts:1761`.
  - `baseWeightThresholdKg` (default `5`) → wired in `LogisticsShipmentModal.tsx:81,199` and `WilayaTariffModal.tsx:41`.
  - `parcelTrackingPrefix` (default `'ATR-'`) → wired in `LogisticsShipmentModal.tsx:82-83,247-252` and `LogisticsScannerView.tsx:116-120`.
- **Capabilities (`categoryCapabilities.ts:302-306,474-486,855-869`)**:
  - `parcel_tracking`, `driver_manifests`, `cod_discharge` (`LogisticsCodView.tsx:94`), `driver_payroll` (`LogisticsCodView.tsx:95`) are wired.
  - **`cold_chain_temp_logs` (`categoryCapabilities.ts:863-869`) is NEVER checked**: `LogisticsOperationsPanel.tsx:235,600` always renders the `"Chaîne du Froid"` tab and entry form unconditionally.

#### 13.5 Supabase Schema, FK, RPC & Sync Mismatches
- **11 Missing Tables vs `final_supabase_schema.md`**:
  - 10 quarantined in `PHASE2_5_TABLES` (`featureFlags.ts:122-131`): `logistics_carrier_integrations`, `logistics_cold_chain_logs`, `logistics_customs_dossiers`, `logistics_delivery_pods`, `logistics_driver_payouts`, `logistics_freight_waybills`, `logistics_merchant_fee_invoices`, `logistics_moving_quotes`, `logistics_towing_dispatches`, `logistics_vehicle_logs`.
  - 1 shared vertical client table (`featureFlags.ts:152`, `LogisticsClientsView.tsx:91`): `logistics_clients`.
- **2 Unused DB Tables**: `logistics_staff` (`final_supabase_schema.md:4706`) and `logistics_tickets` (`4748`) exist in Supabase with RLS/triggers and are never queried or written by `logisticsService.ts`.
- **5 Missing RPCs vs `final_supabase_schema.md`** *(only `logistics_seal_bag` exists at `final_supabase_schema.md:11341-11386`)*:
  - 4 quarantined in `PHASE2_5_RPCS` (`featureFlags.ts:227-230`): `logistics_execute_remittance_validated` (`logisticsService.ts:715`), `logistics_record_discharge_with_variance` (`698`), `logistics_scan_parcel_guarded` (`658`), `logistics_verify_stopdesk_otp` (`675`).
  - **1 UNQUARANTINED Missing RPC**: `logistics_upsert_wilaya_tariffs_batch` (`logisticsService.ts:619`) — **absent from both `final_supabase_schema.md` and `PHASE2_5_RPCS`**, causing live Supabase RPC failure (`42883`) when saving tariffs in `WilayaTariffModal`.
- **Column Drift on Existing `logistics_*` Tables (`42703` `undefined_column`)**:
  - `logistics_parcels` (`final_supabase_schema.md:4597-4654` vs `logisticsService.ts:103,176-220`): missing **16 columns** (`crm_party_id`, `volumetric_weight_kg`, `assigned_driver_name`, `return_reason_code`, `attempt_count`, `pod_signature_url`, `pod_photo_path`, `pod_gps_lat`, `pod_gps_lng`, `pod_signed_at`, `pod_signed_by`, `otp_attempts`, `otp_locked_until`, `public_share_code`, `settled_at`, `version`).
  - `logistics_courier_bags` (`4322-4369` vs `241`): missing `version`.
  - `logistics_fleet` (`4465-4506` vs `331`): missing `version`.
  - `logistics_discharges` (`4372-4417` vs `390,440-443`): missing **5 columns** (`expected_parcel_count`, `counterfeit_amount_centimes`, `damaged_amount_centimes`, `requires_supervisor_review`, `version`).
  - `logistics_remittances` (`4657-4703` vs `464,529-537`): missing **4 columns** (`crm_party_id`, `net_paid_centimes`, `ccp_validated`, `version`).
  - `logistics_parcel_events` (`4553-4594` vs `736-738`): missing **3 columns** (`notification_channel`, `notification_recipient`, `notification_status`).


### 14. `agriculture_farming` (Agri-Business & Livestock Farming)

#### 14.1 Screen & Role Access Matrix
- **Configured Screens (`categoryScreens.ts:768-809`, `App.tsx:1996-2021`)**:
  - `home` → `AgricultureHomeView` (`FieldAdvisoryHomeViews.tsx:1054-1459`, role-tailored views for `gerant`, `chef_culture`, `zootechnicien`, `magasinier`, `comptable_agricole`), `dashboard` → `AgricultureDashboardView` (powered by `selectAgricultureDashboard`, `specializedVerticals.ts:1120-1250`), `members` → `AgricultureParcelsView` (`parcelles`, `irrigation`, `profitability`), `clients` → `AgricultureClientsView` (wraps `VerticalClientsWorkspace`), `scheduler` → `AgricultureCyclesView` (`cycles`, `treatments`, `pnl`), `shop` → `AgricultureHarvestView` (`tickets`, `pointage`, `stock`, `weighbridge`), `registrations` → `AgricultureLivestockView` (`cheptel`, `milking`, `health`, `cold_storage`, `multi_trade`), `finance` (`App.tsx:2014-2015`) → `<AgricultureHarvestView initialTab="weighbridge" />` (embeds `AgricultureWholesaleView`), `history` → `AgricultureHistoryView`, `staff` → `AgricultureStaffView`, plus Gestion Tail & `settings`.
- **Roles (`roleCatalog.ts:1977-2105`, `routePermissions.ts:249`)**:
  - `gerant`, `chef_exploitation`, `chef_culture`, `zootechnicien`, `magasinier`, `commercial_gros`, `comptable_agricole`, `regisseur_domaine` (`isBranchScoped: true`), `hq_agro_finance` (`isReadOnlyAuditor: true`, `allowedScreens: ['home', 'dashboard', 'shop', 'clients', 'history', 'bi_reports', 'preferences']`).
  - `FINANCE_TAB_ROLES_BY_CATEGORY.agriculture_farming` (`routePermissions.ts:249`): `comptable_agricole`, `regisseur_domaine`, `hq_agro_finance` (+ `gerant`). `AgricultureHarvestView.tsx:125-127` gates the `weighbridge` tab via `canViewWeighbridgeTab = canAccessFinance && !['magasinier', 'chef_exploitation', 'zootechnicien'].includes(activeAgriRole || '')`.
- **Role / UI Gating Gaps**:
  - `useAgricultureData()` (`agricultureData.ts:2961-3040`) wraps every mutation in `guardCategoryHookApi` (allowing only `setSelectedParcelId` and `setActiveTradeMode` in read-only mode), so `hq_agro_finance` cannot mutate state.
  - However, **UI-level `useIsReadOnlyAuditor()` checks exist ONLY in `AgricultureDashboardView.tsx:50` and `AgricultureWholesaleView.tsx:90`**. `AgricultureHarvestView.tsx` checks `useCanAccessScreen('finance')` only (`124`), so `hq_agro_finance` still sees active create/edit/delete CTAs on the `tickets`, `pointage`, and `stock` tabs of `shop` until a click triggers the runtime auditor-blocked toast.

#### 14.2 Button / Action & CRUD Audit
- **Working Flows**:
  - Parcels & ANRH Irrigation (`AgricultureParcelsView`, `AgricultureParcelModal`: cadastral/tenure metadata, `addParcel`, `updateParcel`, `deleteParcel`, `logIrrigationSchedule` enforcing `evaluateAnrhIrrigationRequest` and updating `waterMeterReadingM3` / `anrhConsumedM3` / cycle `totalIrrigationCostDzd`).
  - Crop Cycles, INPV DAR & P&L (`AgricultureCyclesView`, `AgriCropCycleModal`, `AgriTreatmentModal`: `allocateDocumentNumber('agri_cycle', ..., 'CYC')` at `AgriCropCycleModal.tsx:160`, `evaluateDarTreatmentOnCycle` auto-locking `ready_harvest` cycles to `treatment_locked` & parcel `Harvesting` → `Growing`, per-parcel & per-cycle P&L rollup).
  - Harvest, Pointage & Input Stock (`AgricultureHarvestView`, `AgriWeighbridgePrintModal`: double-weighbridge `recalculateWeighbridgeTicket` separating truck tare & crate tare, hard DAR harvest block via `assertHarvestAllowedForParcel`, `allocateDocumentNumber('agri_weigh', ..., 'PES')` at `366`, worker piecework `validateWorkerPointageAdvance` guard, `consumeStockItem` / `restockStockItem` charging cycle input cost, crate barcode labels & NFC worker badges).
  - Livestock, ONIL Dairy, Cold Storage & Multi-Trade (`AgricultureLivestockView`, `AgriMilkingModal`, `OnilBordereauPrintModal`: cow registry, withholding lockout via `addHerdHealthEvent`/`updateHerdHealthEvent`, `evaluateMilkingBatchCompliance` requiring tank `2.0°C–6.0°C` and excluding locked cows' milk into `rejectedWithholdingLiters`, ONIL bordereau printing, cold chamber thermal alerts, 6-mode `AgriTradeBatch` tracking).
- **Bugs & Missing Flows**:
  1. **Ephemeral Wholesale Settlement State (`AgricultureWholesaleView.tsx:117-119, 291-344`)**: `settledTickets` is local React `useState` (initialized to `isDemoModeEnabled() ? ['pes_01'] : []`). Settling single or bulk mandataire tickets updates local component state only — it never calls `updateWeighbridgeTicket` to persist `paidAmountDzd` / `remainingDueDzd` to `agri_harvests` and resets on reload.
  2. **Unverified Fiscal Stamp Schedule (`agriRules.ts:162-193`)**: `AGRI_TIMBRE_SCHEDULE_STATUS.verificationStatus` is explicitly `'unverified'` (`'agri_art_317_draft'`), pending CPA sign-off against current Loi de Finances cash stamp brackets.
  3. **Partial `allocateDocumentNumber` Coverage**: Only `AgriCropCycleModal.tsx:160` and `AgricultureHarvestView.tsx:366` use atomic server document numbering; parcels, milking slips, treatments, stock vouchers (`BS-*`/`BE-*`), and irrigation schedules (`IRR-*`) still fall back to `Date.now()` codes (`agricultureData.ts:2584, 2597, 2655, 2666, 2771, 2779`).
  4. **Missing Delete Methods & Incomplete Undo Cleanup**: `agricultureService.ts:1509-1567` implements 12 `delete*` methods but omits `deleteIrrigationSchedule` and `deleteStockMovement`. Additionally, `consumeStockItem` (`agricultureData.ts:2633-2642`) and `logIrrigationSchedule` (`2838-2847`) undo closures restore parent `agri_stock_items` / `agri_parcels` locally and remotely without soft-deleting the newly inserted `agri_stock_movements` / `agri_irrigation_schedules` child row in Supabase; `coldStorage` edits/deletes, `stockItems`, `herdHealthEvents`, and `tradeBatches` have no `registerUndoEntry` calls.

#### 14.3 Closed-Circle Data & Cross-Screen Sync Audit
- **Closed-Circle Flows**:
  - Full 14-table hydration (`registerUnifiedCategoryHydrator('agriculture_farming')`), realtime subscriptions (`agricultureData.ts:1158`), branch slice sync, INPV DAR cross-lockout between treatments/cycles/parcels/weighbridge, herd health withholding auto-locking dairy cows & milking batches, and stock/irrigation cost propagation into crop cycle & parcel profitability.
- **Sync & Ledger Gaps**:
  1. **Zero Unified Finance / SCF Accounting Integration**: Neither `agricultureData.ts`, `AgricultureWholesaleView.tsx`, nor `agricultureService.ts` calls `createUnifiedDocument`, `recordUnifiedPayment`, or `postManualJournalEntry` — wholesale weighbridge sales, mandataire commissions, ONIL milk receivables, input purchases, and seasonal piecework payroll never reach SCF journals (`agricultureData.ts:2348, 2409` only emits `agri_wholesale_settled` loyalty events).
  2. **Text-Matched Client Linkage (`AgricultureClientsView.tsx:73-77, 88-90, 111-114`)**: `agri_clients` links to `weighbridgeTickets` strictly by case-insensitive `buyerName === client.fullName` rather than `crmPartyId`.
  3. **`agri_sales` Overloaded Exclusively for Pointages (`agricultureService.ts:900-996`)**: `fetchPointages` / `upsertPointage` / `deletePointage` read/write `agri_sales` filtered by `.ilike('sale_number', 'PTG-%')` with `record_kind: 'pointage'`, while wholesale harvest sales live in `agri_harvests`, leaving wholesale `agri_sales` rows unused.

#### 14.4 Settings & Module Configuration Audit
- **All 3 `categorySettings` Keys Are Wired (`SettingsBusinessFiscalTab.tsx:1995-2025`)**:
  - `waterQuotaM3PerHa` (default `4500`) → `AgricultureParcelsView.tsx:96` & `AgricultureParcelModal.tsx:47`.
  - `onilMilkPricePerLiterDzd` (default `48`) → `AgriMilkingModal.tsx:51` & `OnilBordereauPrintModal.tsx:56`.
  - `onilSubsidyPerLiterDzd` (default `12`) → `AgriMilkingModal.tsx:50`, `AgricultureLivestockView.tsx:133` & `OnilBordereauPrintModal.tsx:55`.
- **Capabilities (`categoryCapabilities.ts:896-918`)**:
  - `channels.barcodeLabels`, `channels.webNfc`, and `supportsStaffBadgeCard` are wired in `AgricultureHarvestView.tsx:1094, 1445, 1623, 2509-2519`.
  - **All 3 Vertical Module Flags Unwired (`isModuleEnabled` = 0 calls across `src/components/screens/agriculture/`)**: `onil_dairy_milk_tank`, `irrigation_anrh`, and `cold_storage` cannot hide or disable ONIL milking, ANRH irrigation, or cold storage tabs/forms.

#### 14.5 Supabase Schema, FK, RPC & Sync Mismatches
- **5 Missing Tables (all 5 quarantined in `PHASE2_5_TABLES`, `featureFlags.ts:140-143, 155`)**:
  - `agri_herd_health_events`, `agri_irrigation_schedules`, `agri_stock_movements`, `agri_trade_batches`, `agri_clients`.
- **3 Missing Guarded RPCs & Quarantine Bypass Bug**:
  - `agri_consume_input_stock`, `agri_log_irrigation_guarded`, and `agri_record_milking_guarded` exist in `PHASE2_5_RPCS` (`featureFlags.ts:234-236`) and are **absent from `final_supabase_schema.md`** (which defines only the 3 trigger functions `fn_agri_validate_harvest_dar`, `fn_agri_validate_milking_withholding`, and `fn_agri_validate_treatment` at `10260-10370`).
  - **Quarantine Bypass (`agricultureService.ts:84-116, 1242, 1412`)**: `invokeRpcOrQueue` calls `(client as any).rpc(fn, args)` directly without checking `isPhase2_5RpcQuarantined(fn)` (re-queuing missing-RPC errors `42883` into `offlineQueue`), and `consumeStockItem` / `logIrrigationSchedule` invoke `consumeInputStockGuarded` and `logIrrigationGuarded` alongside `upsert*` table writes. Meanwhile `agri_record_milking_guarded` has zero service or UI callers.
- **Severe Column Drift Across All 10 Existing `agri_*` Tables (110 missing columns in `final_supabase_schema.md:350-816` vs `agricultureService.ts` → `42703` `undefined_column` errors)**:
  - `agri_parcels` (`590-631` vs `agriService:129, 192-212`, **13 missing**): `tenure_type`, `cadastral_section`, `cadastral_deed_ref`, `soil_ph`, `water_source_id`, `water_meter_reading_m3`, `anrh_annual_quota_m3`, `anrh_consumed_m3`, `current_crop`, `planting_date`, `expected_harvest_date`, `notes`, `version` (plus English `irrigation_mode` UI values `'Drip'|'Pivot'` vs schema default `'Goutte-à-goutte'`).
  - `agri_crop_cycles` (`396-441` vs `232, 306-331`, **15 missing**): `campaign_year`, `surface_allocated_ha`, `seed_lot_number`, `seed_quantity_kg`, `projected_yield_qtx`, `actual_yield_qtx`, `current_phase`, `active_dar_lockout_until`, `active_pest_warning`, `input_cost_centimes`, `labor_cost_centimes`, `machinery_cost_centimes`, `irrigation_cost_centimes`, `notes`, `version`.
  - `agri_treatments` (`767-816` vs `350, 402-421`, **7 missing**): `crop_cycle_id`, `target_pest_disease`, `total_quantity_used`, `operator_name`, `safety_gear_confirmed`, `notes_plain`, `version`.
  - `agri_livestock` (`493-537` vs `440, 503-522`, **10 missing**): `name_or_number`, `repro_status`, `lactation_number`, `daily_avg_liters`, `is_in_withholding_lockout`, `withholding_reason`, `mother_tag`, `sire_code`, `notes`, `version`.
  - `agri_milking_logs` (`540-587` vs `541, 627-649`, **12 missing**): `rejected_withholding_liters`, `conforming_liters`, `tank_temperature_c`, `destination_dairy`, `dairy_delivery_slip_no`, `fat_content_mg`, `density`, `onil_subsidy_rate_centimes`, `onil_total_subsidy_centimes`, `tank_rejection_reason`, `operator_staff_id`, `version`.
  - `agri_harvests` (`444-490` vs `668, 773-805`, **22 missing**): `crm_party_id`, `ticket_code`, `buyer_name`, `truck_plate`, `driver_name`, `crate_count`, `crate_unit_tare_kg`, `truck_tare_kg`, `total_crate_tare_kg`, `unit_price_centimes`, `subtotal_produce_centimes`, `mandataire_fee_percent`, `net_farm_payout_centimes`, `crop_variety`, `payment_method`, `timbre_fiscal_centimes`, `total_amount_centimes`, `paid_amount_centimes`, `remaining_due_centimes`, `destination_wholesale_market`, `destination_storage`, `version`.
  - `agri_staff` (`682-721` vs `824, 873-883`, **5 missing**): `nin_or_id_card`, `worker_type`, `default_daily_rate_centimes`, `default_piece_rate_centimes`, `version`.
  - `agri_sales` (`634-679` vs `902, 972-996`, **14 missing**): `crm_party_id`, `record_kind`, `worker_id`, `worker_name`, `parcel_id`, `parcel_name`, `crates_collected`, `calculated_wage_centimes`, `cash_advance_paid_centimes`, `net_due_centimes`, `is_paid`, `paid_at`, `supervisor_staff_id`, `version`.
  - `agri_cold_storage` (`350-393` vs `1019, 1060-1073`, **4 missing**): `lot_code`, `alert_status`, `notes`, `version`.
  - `agri_stock_items` (`724-764` vs `1092, 1136-1151`, **8 missing**): `sku`, `min_threshold`, `unit_cost_centimes`, `supplier_name`, `lot_number`, `expiry_date`, `notes`, `version`.

---

## Part C — Consolidated Supabase Schema Migration Blueprint

*(Full diff across `final_supabase_schema.md` [199 tables, 49 TOC function entries / 47 unique names], `src/config/featureFlags.ts`, `src/lib/supabase/schemaRegistry.ts`, `src/lib/supabase/syncCoordinator.ts`, `src/lib/supabase/offlineQueue.ts`, `src/server/*`, and all non-test `.ts`/`.tsx` modules in `src/`.)*

> **Critical Flag Reality (`src/config/featureFlags.ts:317-346, 406-447`):** `isPhase2_5Enabled()`, `isTasksModuleEnabled()`, `isWebsitesModuleEnabled()`, and `isRewardsModuleEnabled()` all return **`true` by default** in dev, test, and production builds unless explicit emergency rollback flags (`VITE_ATRIUM_ENABLE_PHASE2_5=false`, `VITE_ATRIUM_STAGING_MIGRATED=false`, `VITE_ATRIUM_ENABLE_TASKS=false`, `VITE_ATRIUM_ENABLE_WEBSITES=false`, or `VITE_ATRIUM_ENABLE_REWARDS=false`) are injected. Therefore, **all 172 code-queried missing tables and all 91 code-invoked missing RPCs are live runtime `42P01` / `42883` failure surfaces today** against the deployed schema snapshot.

---

### C.1 Consolidated Diff Summary Matrix

| Dimension | Deployed (`final_supabase_schema.md`) | Codebase / Registry Count | Drift / Delta |
| --- | --- | --- | --- |
| **PostgreSQL Tables** | `199` | `324` queried/mutated (`321` direct `.from`/`mutate*`/`table:` + `3` via helper wrappers `platform_webhook_deliveries`, `bi_report_snapshots`, `reward_redemptions`) + `23` unqueried quarantine defs + `document_numbering_series` | **`152` active DB tables**, **`172` code-queried missing**, **`23` unqueried missing** (`195` missing total; `47` DB tables unqueried in `src/`) |
| **Quarantine: `PHASE2_5_TABLES`** (`143`) | `6` already in DB (`salon_*`) | `134` queried & missing + `3` unqueried & missing | **`137` missing tables** + **`6` falsely listed** in quarantine set |
| **Quarantine: `TASKS_AND_WEBSITES_TABLES`** (`28`) | `0` in DB | `8` queried & missing + `20` unqueried & missing | **`28` missing tables** (`20` server/queue-only) |
| **Quarantine: `REWARDS_TABLES`** (`10`) | `0` in DB | `10` queried via `rewardsService.fetchAllRewardsData` | **`10` missing tables** (`rewardsService` catches & masks with `[]`) |
| **Unquarantined Missing Tables** | `0` in DB | `20` queried in client/server code + `document_numbering_series` | **`20` P0 unquarantined missing tables** (never gated even if kill-switches flip `'false'`) |
| **PostgreSQL Functions / RPCs** | `49` TOC entries (`47` unique names; `onboard_owner_account` & `pm_approve_disbursement` overloaded ×2) | `111` invoked in `src/` + `13` uncalled quarantine defs | **`20` DB RPCs actively invoked**, **`91` code-invoked missing** (`19` unquarantined + `66` `PHASE2_5` + `6` `REWARDS`), **`13` uncalled missing** |
| **Schema Structural Columns (`199` DB tables)** | `version` on `18` · `crm_party_id` on `1` · `*_centimes` on `7` · `deleted_at` on `180` | Sync & monetary engines expect `version`, `crm_party_id`, `*_centimes`, `deleted_at` broadly | **`181` lack `version`**, **`198` lack `crm_party_id`**, **`192` lack `*_centimes`**, **`19` lack `deleted_at`** |

---

### C.2 Complete Inventory — Code Tables Missing from `final_supabase_schema.md`

#### 1. Unquarantined Missing Tables (`20` Queried/Mutated + `1` Sequence Registry Table = P0 Production Blockers)
These tables are **never** shielded by `featureFlags.ts` kill-switches and will immediately error (`42P01`) during normal sync/operations:
- **Live Vertical Blockers (`5`):**
  - `pos_cash_sessions`, `pos_cash_movements`, `pos_z_reports` (`src/lib/supabase/services/posService.ts`)
  - `gym_class_enrollments` (`src/lib/supabase/services/memberService.ts`)
  - `mfg_ncr_records` (`src/lib/supabase/services/manufacturingService.ts`)
- **Client Core Config, Promotions, Reference Data & Numbering (`6` + `1`):**
  - `business_configs`, `category_formules` (`src/lib/supabase/services/configService.ts`)
  - `category_promotions`, `promotion_redemptions` (`src/lib/supabase/services/promotionsService.ts`)
  - `statutory_rates`, `wilayas_ref` (`src/lib/supabase/services/referenceDataService.ts`)
  - `document_numbering_series` (replay priority `15` in `src/lib/supabase/offlineQueue.ts:128`; underlying table for `allocate_sequence_number` / `reserve_sequence_block`)
- **Card / QR Identity Engine (`2` Shared Client + Server):**
  - `card`, `card_event` (`src/lib/supabase/services/cardService.ts`, `src/server/cardEngine.ts`)
- **Server-Only Telemetry, Cards & Encrypted Email Pipeline (`7` in `src/server/*`):**
  - `card_scan_logs` (`src/server/cardEngine.ts`)
  - `analytics_funnel_events`, `business_email_assignments`, `email_audit_logs`, `email_connections`, `email_owner_settings`, `email_send_queue` (`src/server/emailService.ts`)

#### 2. `PHASE2_5_TABLES` Missing from DB (`137` of `143` Entries)
- **Cross-Cutting Unified Finance, SCF, CRM, Reminders, WMS, BI & Governance (`52` queried + `3` unqueried = `55`):**
  - *Unified Invoicing & Payments (`3`):* `unified_documents`, `unified_payments`, `unified_payment_allocations`
  - *SCF Accounting (`5` queried + `1` unqueried):* `scf_chart_of_accounts`, `scf_accounting_periods`, `scf_posting_failures`, `journal_entries`, `journal_lines` + *(unqueried)* `scf_fiscal_years`
  - *CRM 360, Wallets & Scan Credentials (`10`):* `crm_parties`, `crm_party_links`, `crm_party_notes`, `crm_party_relationships`, `crm_communication_logs`, `crm_follow_up_tasks`, `crm_message_templates`, `crm_credentials`, `crm_wallets`, `scan_audit_events`
  - *Reminders (`3`):* `reminder_rules`, `reminder_delivery_logs`, `reminder_quiet_hours_configs`
  - *WMS (`10`):* `wms_bins`, `wms_consignment_ledger`, `wms_cycle_counts`, `wms_cycle_count_lines`, `wms_landed_cost_allocations`, `wms_reorder_rules`, `wms_serial_numbers`, `wms_stock_lots`, `wms_stock_transfers`, `wms_unit_conversions`
  - *Imports, Security, Governance, Licensing, BI & Workspace (`21` queried + `2` unqueried):* `import_jobs`, `import_column_mappings`, `rbac_role_permissions`, `security_workspace_policies`, `data_protection_consents`, `data_subject_requests`, `platform_api_keys`, `platform_approval_rules`, `platform_approval_requests`, `platform_attachments`, `platform_custom_fields`, `platform_print_templates`, `platform_webhooks`, `platform_webhook_deliveries` (`platformGovernanceService.ts:285`), `bi_kpi_definitions`, `bi_saved_reports`, `bi_report_snapshots` (`biService.ts:106`), `regional_branch_assignments`, `workspace_goals`, `workspace_alerts`, `workspace_branch_visits` + *(unqueried)* `bi_daily_branch_snapshots`, `voucher_redemption_attempts`
- **Vertical Clients (`5`):** `garage_clients`, `logistics_clients`, `mfg_clients`, `contractor_clients`, `agri_clients` *(note: `salon_clients` exists in DB; other verticals either use `*_clients` / `members` in DB or `crm_parties`)*
- **14 Vertical Depth Extension Packs (`77` queried tables missing from DB):**
  - *Membership (`2`):* `gym_member_freeze_logs`, `gym_trainer_commissions`
  - *POS Inventory (`4`):* `pos_customer_credit_entries`, `pos_floor_tables`, `pos_kitchen_orders`, `pos_optical_prescriptions`
  - *Freelance Solo (`5`):* `freelance_auto_entrepreneur_configs`, `freelance_client_contracts`, `freelance_contract_templates`, `freelance_photo_shoots`, `freelance_translation_registers`
  - *Rental Booking (`4`):* `rental_asset_check_logs`, `rental_contract_templates`, `rental_coworking_subscriptions`, `rental_pricing_rules`
  - *Education Cohort (`4`):* `edu_driving_logs`, `edu_k12_services`, `edu_parent_communications`, `edu_vacataire_logs`
  - *Project Milestone (`2`):* `pm_client_portal_reviews`, `pm_timesheets`
  - *Trading Commercial (`3`):* `trading_delivery_rounds`, `trading_price_lists`, `trading_rep_commissions`
  - *Medical Clinic (`4`):* `medical_cash_closures`, `medical_chifa_bordereaux`, `medical_doctor_payouts`, `medical_ngap_acts`
  - *Auto Garage (`7`):* `garage_detailing_packages`, `garage_flat_rate_labor`, `garage_inspection_pvs`, `garage_insurance_claims`, `garage_tech_commissions`, `garage_technician_time_logs`, `garage_tire_storage`
  - *Real Estate (`9`):* `re_agent_commissions`, `re_dev_lots`, `re_dev_programs`, `re_maintenance_tickets`, `re_student_beds`, `re_syndic_assemblies`, `re_syndic_buildings`, `re_syndic_fund_calls`, `re_vacation_stays`
  - *Manufacturing Production (`5`):* `mfg_alerts`, `mfg_cutting_plans`, `mfg_finished_goods`, `mfg_machine_maintenance`, `mfg_piece_rate_entries`
  - *Legal Accounting (`6`):* `legal_arbitration_timelines`, `legal_bailiff_acts`, `legal_client_ledgers`, `legal_doc_templates`, `legal_escrow_accounts`, `legal_holiday_calendars`
  - *Logistics Delivery (`10`):* `logistics_carrier_integrations`, `logistics_cold_chain_logs`, `logistics_customs_dossiers`, `logistics_delivery_pods`, `logistics_driver_payouts`, `logistics_freight_waybills`, `logistics_merchant_fee_invoices`, `logistics_moving_quotes`, `logistics_towing_dispatches`, `logistics_vehicle_logs`
  - *Construction Contractor (`8`):* `btp_avenants`, `btp_bank_guarantees`, `btp_concrete_pours`, `btp_daily_worker_payrolls`, `btp_material_requisitions`, `btp_planning_tasks`, `btp_quick_quotes`, `btp_tenders`
  - *Agriculture Farming (`4`):* `agri_herd_health_events`, `agri_irrigation_schedules`, `agri_stock_movements`, `agri_trade_batches` *(+ `agri_clients` above)*
- **False Positives in `PHASE2_5_TABLES` (`6` tables ALREADY EXIST in `final_supabase_schema.md`):**
  - `salon_consent_forms`, `salon_gift_cards`, `salon_hammam_sessions`, `salon_loyalty_ledger`, `salon_prepaid_packages`, `salon_stylist_schedules` — must be removed from `PHASE2_5_TABLES` so rollback flags never sever live Salon tables.

#### 3. `TASKS_AND_WEBSITES_TABLES` (`28` Entries, `0` in DB)
- **Actively Queried (`8`):** `tasks`, `platform_admins`, `sites`, `site_versions`, `site_catalog_items`, `site_showcase`, `site_settings`, `site_submissions`
- **Reserved / Server-Side / Unqueried in Client (`20`):** `teams`, `team_members`, `task_types`, `task_recurrences`, `task_assignees`, `task_checklist_items`, `task_comments`, `task_activity`, `task_saved_filters`, `automation_rules`, `automation_run_logs`, `notifications`, `notification_deliveries`, `notification_prefs`, `push_subscriptions`, `staff_pin_lockouts`, `site_domains`, `site_assets`, `site_items`, `site_events_daily`

#### 4. `REWARDS_TABLES` (`10` Entries, `0` in DB)
- **All `10` Queried via `rewardsService.fetchAllRewardsData` (`rewardsService.ts:341-361`):** `reward_policies`, `reward_programs`, `reward_tiers`, `reward_rules`, `reward_events`, `reward_wallets`, `reward_ledger_entries`, `reward_vouchers`, `reward_redemptions`, `reward_referrals` *(all 10 silently degrade to `[]` via `safeFetch` catch blocks)*.

---

### C.3 Complete Inventory — RPCs Missing from `final_supabase_schema.md` & Quarantine Bypasses

#### 1. Unquarantined Missing RPCs (`19` Called in `src/` & `server.ts`, `0` in DB)
- **Client Core Platform & Payroll (`9`):**
  - `allocate_sequence_number`, `reserve_sequence_block` (`sequenceService.ts`)
  - `apply_promotion_atomic` (`promotionsService.ts`)
  - `get_audit_logs_page`, `log_access_denied_event` (`auditService.ts`)
  - `get_effective_statutory_rates` (`referenceDataService.ts`)
  - `update_business_identity`, `upsert_business_config` (`configService.ts`)
  - `approve_payroll_run` (`staffService.ts:533`)
- **Server-Only Vault & Email Quota (`4`):**
  - `atrium_consume_email_quota`, `atrium_vault_delete_secret`, `atrium_vault_read_secret`, `atrium_vault_store_secret` (`src/server/emailService.ts`)
- **Live Vertical P0 Blockers (`6`):**
  - `pos_refund_with_stock`, `pos_undo_refund_with_stock` (`posService.ts`)
  - `mfg_scrap_with_ncr`, `mfg_upsert_bom_atomic` (`manufacturingService.ts`)
  - `pm_generate_ccp_batch_slips_atomic` (`projectMilestoneService.ts`)
  - `logistics_upsert_wilaya_tariffs_batch` (`logisticsService.ts`)

#### 2. `PHASE2_5_RPCS` Missing from DB (`78` of `81` Entries; `66` Called + `12` Uncalled)
- **Actively Called (`66`):**
  - *Unified Docs, SCF, CRM, Reminders, WMS, Governance & BI (`20`):* `issue_unified_document`, `record_unified_payment_with_allocations`, `transition_cheque_traite_status`, `seed_scf_chart_of_accounts`, `post_scf_journal_entry`, `reverse_scf_journal_entry`, `set_scf_period_status`, `reconcile_scf_journal_lines`, `record_crm_communication_attempt`, `dispatch_reminder_idempotent`, `wms_atomic_consume_stock`, `wms_post_cycle_count`, `wms_transition_stock_transfer`, `mark_import_job_rolled_back`, `process_data_subject_request`, `log_sensitive_read_event`, `decide_platform_approval`, `dispatch_webhook_delivery_idempotent`, `purge_expired_platform_attachment`, `record_bi_report_snapshot`
  - *Tenancy Lifecycle (`7`):* `create_business_atomic`, `create_branch_atomic`, `update_business_details`, `update_branch_details`, `inspect_tenant_deletion_impact`, `archive_or_delete_tenant_entity`, `restore_tenant_entity`
  - *Vertical Guarded RPCs (`39`):* `cancel_and_promote_gym_class_enrollment`, `pos_send_kitchen_order`, `pos_transfer_table_order`, `pos_void_kitchen_or_sale_order`, `upsert_freelance_active_timer`, `stop_freelance_active_timer`, `uninvoice_freelance_invoice_logs`, `edu_transfer_student_cohort_atomic`, `edu_reissue_or_revoke_certificate`, `edu_post_vacataire_hours_to_payroll`, `pm_approve_milestone_for_billing`, `pm_record_deliverable_review_with_limit`, `trading_convert_commercial_doc_partial`, `trading_execute_stock_voucher`, `trading_release_guarantee_retention`, `medical_upsert_appointment_atomic`, `medical_consume_supply_fefo`, `medical_transmit_chifa_bordereau`, `medical_settle_chifa_bordereau`, `medical_issue_practitioner_payout`, `medical_close_daily_cash`, `garage_receive_purchase_order`, `garage_reopen_invoiced_order`, `re_record_partial_rent_payment`, `re_apply_lease_indexation`, `mfg_create_bom_version`, `mfg_trigger_andon_alert`, `mfg_resolve_andon_alert`, `mfg_complete_machine_maintenance`, `mfg_release_finished_goods_lot`, `mfg_post_piece_rate_to_payroll`, `legal_recalculate_deadlines_on_holidays`, `legal_release_escrow_guarded`, `logistics_execute_remittance_validated`, `logistics_record_discharge_with_variance`, `logistics_scan_parcel_guarded`, `logistics_verify_stopdesk_otp`, `agri_consume_input_stock`, `agri_log_irrigation_guarded`
- **Defined in `PHASE2_5_RPCS` but Uncalled in `src/` (`12`):** `merge_crm_parties`, `can_rbac`, `pos_record_carnet_entry`, `consume_coworking_subscription_hours`, `upsert_rental_booking_atomic`, `settle_rental_deposit_atomic`, `legal_generate_fee_invoice_from_time_entries`, `btp_create_decompte_guarded`, `btp_release_retention_guarded`, `btp_signoff_concrete_pour_guarded`, `agri_record_milking_guarded`, `check_account_license_entitlement`
- **False Positives in `PHASE2_5_RPCS` (`3` ALREADY EXIST in `final_supabase_schema.md`):** `cancel_salon_appointment_with_deposit`, `redeem_salon_package_or_gift_card`, `garage_assign_bay`

#### 3. `REWARDS_RPCS` (`7` Entries, `0` in DB)
- **Called (`6`):** `rpc_reward_reserve`, `rpc_reward_commit`, `rpc_reward_reverse`, `rpc_reward_process_event`, `rpc_reward_replay_90d`, `rpc_crm_merge_parties`
- **Uncalled (`1`):** `rpc_reward_manual_grant`

#### 4. Quarantine Bypass Bugs (Direct `.rpc(...)` Calls Outside `syncCoordinator`)
- `tenantService.ts:167-350`: calls all `7` quarantined tenancy lifecycle RPCs (`create_business_atomic`, `create_branch_atomic`, `update_business_details`, `update_branch_details`, `inspect_tenant_deletion_impact`, `archive_or_delete_tenant_entity`, `restore_tenant_entity`) directly via `client.rpc(...)` even when Phase 2-5 kill-switch is `'false'`.
- `agricultureService.ts:84-116`: `invokeRpcOrQueue` calls `(client as any).rpc(fn, args)` directly without checking `isPhase2_5RpcQuarantined(fn)` and re-queues missing RPC errors (`42883`) into `offlineQueue`.
- `auditService.ts:260`: calls `(client as any).rpc('log_sensitive_read_event', ...)` directly without checking `isPhase2_5RpcQuarantined`.
- `rewardsService.ts:778`: calls `api.rpc('rpc_reward_replay_90d', ...)` without checking `isRewardsModuleEnabled()`.

---

### C.4 Database Tables & Functions in `final_supabase_schema.md` Unused or Deprecated in Code

#### 1. `47` DB Tables Not Directly Queried in `src/`
- **`30` of `31` `DOCUMENTED_RESERVED_TABLES` (`src/lib/supabase/schemaRegistry.ts:33-70`):**
  - `13` isolated vertical `*_staff` tables (`btp_staff`, `edu_staff`, `freelance_staff`, `garage_staff`, `gym_staff`, `legal_staff`, `logistics_staff`, `mfg_staff`, `pos_staff`, `re_staff`, `rental_staff`, `salon_staff`, `trading_staff`) — active writes route through shared `staff` (`staffService.ts`). *(Note: `agri_staff` exists in DB and IS directly queried/written by `agricultureService.ts`, yet was omitted from `schemaRegistry.ts`.)*
  - `9` child line-item tables (`freelance_invoice_items`, `garage_part_requisitions`, `garage_work_order_items`, `gym_sale_items`, `pos_sale_items`, `rental_booking_addons`, `trading_commercial_doc_items`, `trading_purchase_doc_items`, `trading_stock_voucher_items`) — normalized via parent JSONB/RPC writes. *(10th reserved child `salon_sale_items` IS queried directly in `appointmentService.ts`.)*
  - `8` reserved Group A/B isolation slices (`freelance_services`, `gym_products`, `gym_registrations`, `gym_sales`, `legal_disbursements`, `logistics_tickets`, `mfg_batches`, `salon_products`).
- **`17` Non-Reserved DB Tables Never Directly `.from()`/`mutate*`-Queried in `src/`:**
  - `9` v1 legacy tables superseded by isolated `gym_*`/`pos_*`/`salon_*`/`staff_payroll_*` tables: `appointments`, `members`, `members_directory`, `payroll_records`, `products`, `registration_requests`, `registrations`, `sale_items`, `sales`
  - `6` licensing/RBAC/assignment tables accessed only inside SQL RPCs, RLS policies, or v1 schemas: `license_vouchers`, `subscription_plans`, `modules`, `branch_modules`, `staff_module_permissions`, `staff_branch_assignments`
  - **`2` Completely Dead Tables (`0` references anywhere in `src/` or `server.ts`):** `daily_history_summaries`, `dashboard_snapshots`

#### 2. `27` of `47` Unique DB Functions Never Directly Invoked via RPC in `src/`
- **`15` Trigger & RLS Helper Functions (Called Internally by Postgres Triggers / Policies):** `can_access_branch`, `fn_agri_validate_harvest_dar`, `fn_agri_validate_milking_withholding`, `fn_agri_validate_treatment`, `fn_audit_log_mutation`, `fn_enforce_traceability_envelope`, `fn_rental_check_booking_overlap`, `fn_salon_enforce_optimistic_version`, `fn_sync_resolve_branch_hierarchy`, `get_auth_account_id`, `get_auth_staff_id`, `get_staff_context`, `is_tenant_admin`, `is_tenant_owner`, `set_updated_at`
- **`12` Deployed RPCs with Zero Static `.rpc()`/`rpcOrQueue` Callers in `src/`:**
  - *Superseded v1 / Legacy RPCs (`2`):* `create_branch`, `create_business` (superseded in `tenantService.ts` by missing `create_branch_atomic` / `create_business_atomic`)
  - *Unused Licensing / Device / Admin RPCs (`8`):* `admin_activate_account`, `check_device_registration`, `check_subscription_status`, `generate_license_vouchers`, `register_device`, `revoke_device`, `verify_license_key`, `verify_voucher_code`
  - *Dead Vertical RPCs (`2`):* `mfg_process_material_voucher` (dropped from `manufacturingService`), `pm_check_budget_burn` (replaced by client selector / trigger check)
  - *Plus `4` Deployed Vertical RPCs Broken by `tenant` / Signature Mismatch or Unwired Overload:* `onboard_owner_account` (2 overloads), `pm_approve_disbursement` (2 overloads; service skips `pm_approval_threshold_dzd` enforcement), plus DB triggers firing before missing columns exist (`fn_salon_enforce_optimistic_version`).

---

### C.5 Cross-Vertical `ALTER TABLE` Schema Drift Patterns

Every Part B category exhibits systematic `42703` (`undefined_column`) drift between `final_supabase_schema.md` and service `.select(...)`/`.upsert(...)` contracts:
1. **`version` Optimistic-Concurrency Column Missing on `181 / 199` Tables (`91%`):**
   - Only `18` DB tables (`mfg_bom_recipes`, `pm_bat_deliverables`, and `16` `salon_*` tables) define `version`.
   - `syncCoordinator.mutateOrQueueUpsert` (`syncCoordinator.ts:806`) selects `` `id, ${versionCol}` `` whenever `expectedVersion` or conflict checking is enabled, causing `42703` errors across POS, Trading, PM, Freelance, Rental, Education, Medical, Legal, Real Estate, Garage, Manufacturing, BTP, Logistics, Agriculture, and Core (`businesses`, `branches`).
2. **`crm_party_id` Foreign Key Missing on `198 / 199` Tables (`99.5%`):**
   - Only `salon_clients` defines `crm_party_id` in `final_supabase_schema.md`, while all unified-CRM services (`memberService`, `posService`, `tradingService`, `freelanceService`, `rentalService`, `eduService`, `projectMilestoneService`, `medicalService`, `garageService`, `realEstateService`, `manufacturingService`, `legalService`, `logisticsService`, `btpService`, `agricultureService`) read/write `crm_party_id` and `unified_document_id`.
3. **Integer Centimes (`*_centimes`) Monetary Columns Missing on `192 / 199` Tables (`96.5%`):**
   - Only `7` `salon_*` tables use `bigint` `*_centimes` columns in `final_supabase_schema.md`; all `14` Part B verticals either still define `numeric` DZD columns in DB while services query `*_centimes` / `*_dzd` or overload missing centimes fields into notes.
4. **Core Tenancy Drift on `businesses` (`1430-1472`) & `branches` (`881-923`):**
   - `businesses` lacks `email`, `archived_at`, `archived_by`, `version` (`tenantService.ts:82`, `configService.ts:202`).
   - `branches` lacks `operational_status`, `ramp_up_until`, `capacity_unit`, `capacity_count`, `archived_at`, `archived_by`, `version` (`tenantService.ts:116`).
   - `19` DB tables also lack `deleted_at` soft-delete parity (`account_subscriptions`, `accounts`, `appointments`, `branch_modules`, `daily_history_summaries`, `dashboard_snapshots`, `immutable_audit_logs`, `license_vouchers`, `members`, `members_directory`, `modules`, `payroll_records`, `products`, `registration_requests`, `registrations`, `sale_items`, `sales`, `staff_module_permissions`, `subscription_plans`).
5. **Step-16 Algerian Compliance & Service-Overloading Debt:**
   - All 14 Part B services pack unmigrated structured fields into overloaded text columns (`__atrium_b2b__:`, `__atrium_legal__:`, `__atrium_mf__:`, `address` JSON, `notes` JSON, `description` prefixes) — detailed per table in Part B Sections `1.5`–`14.5`. *(Worst concentration: `agri_*` `[110 missing cols]`, `legal_*` `[45+ missing cols]`, `logistics_*`, `btp_*`, `garage_*`, `re_*`, `medical_*`.)*

---

### C.6 Staged Production Migration & Remediation Execution Order

| Stage | Scope | Exact Objects & Actions | Blocking Risk Resolved |
| --- | --- | --- | --- |
| **Stage 0 (P0)** | **Unquarantined Core, POS, Gym, Mfg, PM, Logistics, Card & Email Tables/RPCs** | Create `20` unquarantined missing tables + `document_numbering_series`; create `19` unquarantined missing RPCs (`allocate_sequence_number`, `reserve_sequence_block`, `apply_promotion_atomic`, `approve_payroll_run`, `get_audit_logs_page`, `log_access_denied_event`, `get_effective_statutory_rates`, `update_business_identity`, `upsert_business_config`, `pos_refund_with_stock`, `pos_undo_refund_with_stock`, `mfg_scrap_with_ncr`, `mfg_upsert_bom_atomic`, `pm_generate_ccp_batch_slips_atomic`, `logistics_upsert_wilaya_tariffs_batch`, and `4` `atrium_*` email/vault RPCs) | Stops unconditional `42P01` / `42883` production crashes regardless of kill-switch flags |
| **Stage 1 (P0)** | **Core Tenancy & Cross-Table `ALTER TABLE` Baseline** | Add `archived_at`, `archived_by`, `version`, `email` to `businesses`; `operational_status`, `ramp_up_until`, `capacity_unit`, `capacity_count`, `archived_at`, `archived_by`, `version` to `branches`; deploy the `7` `tenantService` lifecycle RPCs (`create_business_atomic`, `create_branch_atomic`, `update_*_details`, `*_tenant_entity`); roll out `version` (`181` tables) + `crm_party_id` + `unified_document_id` + vertical Step-16 columns & JSON-overload data backfills (`__atrium_*__`) | Unblocks `tenantService`, `syncCoordinator` optimistic locking, and stops all `42703` vertical sync failures |
| **Stage 2 (P1)** | **Cross-Cutting Phase 2-5 Spine (`Unified Docs`, `SCF`, `CRM`, `Reminders`, `WMS`, `Governance`, `BI`)** | Create `55` spine tables (`52` queried + `3` unqueried) + `20` spine RPCs (`issue_unified_document`, `record_unified_payment_with_allocations`, `post_scf_journal_entry`, `wms_atomic_consume_stock`, etc.) + `merge_crm_parties`, `can_rbac`, `check_account_license_entitlement` | Unblocks closed-circle invoicing, receipts, SCF double-entry, FEFO warehouse, CRM 360, RBAC & BI snapshots |
| **Stage 3 (P1)** | **14 Vertical Depth Extension Packs & Overloaded RPCs** | Create `77` vertical depth tables + `5` vertical client tables (`garage_clients`, `logistics_clients`, `mfg_clients`, `contractor_clients`, `agri_clients`); deploy `39` called + `9` remaining vertical RPCs (`pos_record_carnet_entry`, rental/legal/BTP/agri guarded RPCs); consolidate `pos_menu_items`/`pos_inventory_items` & normalize `agri_sales` (`record_kind`) | Enables all 14 category depth panels, CCP/Chifa/NGAP/BTP/Stopdesk/DAR workflows |
| **Stage 4 (P2)** | **Rewards, Tasks & Websites Modules + Flag/Code Hygiene** | Create `10` `REWARDS_TABLES` + `7` `REWARDS_RPCS` and `28` `TASKS_AND_WEBSITES_TABLES`; remove the `6` DB tables & `3` DB RPCs falsely placed in `PHASE2_5_*` sets; add `agri_staff` to `DOCUMENTED_RESERVED_TABLES`; patch the `4` `.rpc()` quarantine bypasses (`tenantService`, `agricultureService`, `auditService`, `rewardsService`) | Activates Loyalty/Rewards, Tasks Automations, Website Studio & clean emergency rollbacks |
| **Stage 5 (P3)** | **Deprecation, Dedup & Cleanup** | Drop/archive `2` dead tables (`daily_history_summaries`, `dashboard_snapshots`), retire `9` v1 legacy tables after backfill verification, drop superseded `create_business` / `create_branch`, resolve `onboard_owner_account` & `pm_approve_disbursement` dual overloads | Removes schema bloat, ambiguous PostgREST RPC resolution, and dead triggers |

---

## Part D — Extended Server, RLS, Settings, Shared Modules, Offline & Quality Audit

Verified end-to-end audit covering the platform subsystems outside the 14 per-category operational screens: Express backend routes and secret storage, database-wide RLS/trigger/storage/mapper alignment, Settings & governance pods, shared cross-vertical workflows (Paywall/Licensing, Messaging, BI Workspace, History, Print, Guide), offline/tab-leader/realtime/PWA infrastructure, and actual build/lint/test execution results.

### D.1 Express Server APIs, Public Portals & Secret Handling

Verified against `server.ts`, `src/server/actingStaffAuth.ts`, `src/server/emailService.ts`, `src/server/publicSiteEngine.ts`, and `src/server/cardEngine.ts`:

1. **Critical Bug: Non-Owner Staff Auth Queries Non-Existent `staff.user_id` Column (`P0`)**
   - **Files:** `server.ts:354-373` vs. `final_supabase_schema.md:8906-8941`
   - **Verified Fact:** Inside `resolveBusinessAuthorization`, non-owner logged-in Supabase users are verified via `.from('staff').select(...).eq('business_id', params.businessId).eq('user_id', authedReq.authUserId)`. PostgreSQL table `staff` defines `auth_user_id` (`line 8915`), **not** `user_id`. Every non-owner Supabase-authenticated staff call to `/api/cards*`, `/api/email/send`, `/api/email/availability`, `/api/crm/dispatch`, and `/api/scan/resolve` fails with SQLSTATE `42703` (`undefined_column`) and receives `403 Not an active member of this business`.
   - **Graceful Swallow Masking Bug:** `GET /api/crm/providers/status` (`server.ts:636-672`) wraps `resolveBusinessAuthorization` in `try/catch` and falls back to the unauthenticated public baseline summary (`getProviderConfiguration()`), masking the column failure when queried with `businessId` (and is also called without `businessId` in `AutoIdPeripheralsPod.tsx:108`).

2. **Missing Business Ownership Checks & Path-Scope Restrictions (`P0`)**
   - **Files:** `server.ts:891-935, 1179-1258, 1773-1791, 2251-2294`
   - **Verified Facts:**
     - `/api/sites/sync-public` (`line 1179`), `/api/sites/:siteId/vouchers/sync` (`line 1192`), `/api/sites/:siteId/submissions` (`line 1202`), `/api/sites/:siteId/submissions/:submissionId` (`line 1206`), `/api/sites/:siteId/assets` (`DELETE`, `line 1225`), `/api/autoid/sign` (`line 891`), and `/api/funnel/track` (`line 1773`) use `requireValidUserIfConfigured` **without** invoking `resolveBusinessAuthorization`. Any valid Supabase user (or any caller if `SUPABASE_URL`/`SUPABASE_ANON_KEY` are unset on the server) can overwrite another tenant's in-memory site snapshot/submissions, delete arbitrary paths from `site-assets` (not constrained to `${siteId}/`), or mint signed Auto-ID QR tokens for another `businessId`.
     - `/api/webhooks/dispatch` (`server.ts:2251-2267`) enforces `IS_PROD && (host === 'localhost' || host === '127.0.0.1' || host === '::1')` only, omitting the RFC-1918 and cloud metadata SSRF ranges (`10.*`, `192.168.*`, `169.254.*`, `172.16-31.*`, `0.0.0.0`) already guarded in `isSafeHttpsUrl` (`server.ts:98-119`), and allows plain `http://` targets in production.

3. **Ephemeral Secrets & Process-Local Mutable State (`P0`)**
   - **Files:** `server.ts:85-89`, `src/server/actingStaffAuth.ts:37-44`, `src/server/cardEngine.ts:24-42`, `src/server/emailService.ts:89, 126-138`, `src/server/publicSiteEngine.ts:19-26`
   - **Verified Facts:**
     - `EPHEMERAL_SIGNING_KEY` (`server.ts:85`), `EPHEMERAL_ACTING_KEY` (`actingStaffAuth.ts:38`, plus process-local `lockoutMap` at `line 37`), `EPHEMERAL_CARD_SECRET` (`cardEngine.ts:24`), and `EPHEMERAL_FALLBACK_CIPHER_KEY` (`emailService.ts:89`) generate random 256-bit keys at boot whenever env vars (`AUTOID_SIGNING_SECRET`, `ACTING_STAFF_SECRET`, `CARD_TOKEN_SECRET`, `EMAIL_SECRET_ENCRYPTION_KEY`) are unset. Server restarts or horizontal scaling immediately invalidate issued QR tokens, acting-staff PIN tokens, PIN brute-force lockouts, `/c/:token` card HMACs, and encrypted Brevo API keys (compounded by `atrium_vault_*` RPCs missing from `final_supabase_schema.md`).
     - `publicSiteEngine.ts:19-26` stores `publicSiteStore`, `slugToSiteId`, `domainToSiteId`, `submissionStore`, `parcelLookupStore`, and `publicVoucherStore` in process memory; similarly `atrium_email_*`, `atrium_funnel_events`, `website_*`, `cards`, `card_events`, and `card_scan_logs` do not exist in `final_supabase_schema.md` (see Part C), so server restarts wipe runtime caches/queues.

---

### D.2 Database RLS Coverage, Constraints, Domain Triggers, Storage & Mappers

Verified against all `199` tables in `final_supabase_schema.md`, `src/lib/supabase/services/storageService.ts`, and `src/lib/supabase/mappers.ts`:

1. **RLS Inventory Across All `199` Tables (`1` Locked Out, `1` Direct Staff Helper)**
   - **Verified Coverage:** All `199` tables in `final_supabase_schema.md` report `RLS Enabled: true` (`0` tables with RLS disabled).
   - **Critical Lockout (`0` Policies):** `appointments` (`final_supabase_schema.md:819-852`) has `RLS Enabled: true` with **zero RLS policies**, blocking all authenticated PostgREST reads/writes (not currently queried by active `appointment_service` code, which uses `salon_appointments`, yet completely unusable if legacy routes are re-enabled).
   - **Restrictive / Split Policies (`7` Tables):** `account_subscriptions` (`SELECT` only), `immutable_audit_logs` (`SELECT` only — populated strictly via `SECURITY DEFINER` `fn_audit_log_mutation`), `modules` (`SELECT` for `anon, authenticated`), `subscription_plans` (`SELECT` for `anon, authenticated`), and `branches` / `businesses` / `staff` (split `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies gated by `is_tenant_admin()` / `is_tenant_owner()`).
   - **Client PIN Switching Does Not Swap Database RLS Identity:** Only **1** table (`trading_warehouses`) references `get_auth_staff_id()` in RLS; all other tenant policies scope by `auth.uid()` and `get_auth_account_id()`. Because fast PIN switching (`actingStaffAuth` / `AST1`) only attaches `X-Acting-Staff-Token` for Express API routes and leaves the Supabase browser JWT signed in as the account owner / bound device, Supabase PostgREST RLS sees the owner JWT during client-side PIN sessions — making client-side RBAC enforcement essential for browser reads/writes.

2. **Domain Triggers, Optimistic Concurrency & Constraint Exceptions**
   - **Optimistic Locking (`fn_salon_enforce_optimistic_version`):** Attached to `16` `salon_*` tables (`final_supabase_schema.md:10565-10591`), raising SQLSTATE `40001` (`CONFLICT_STALE_VERSION`) on stale `version` updates. Properly caught by `syncCoordinator.ts` & `offlineQueue.ts` when called through coordinator helpers.
   - **Algerian Compliance & Overlap Triggers:** `3` agricultural DAR/withholding triggers (`fn_agri_validate_harvest_dar`, `fn_agri_validate_milking_withholding`, `fn_agri_validate_treatment`) and `fn_rental_check_booking_overlap` (`RENTAL_DOUBLE_BOOKING`) reject invalid writes server-side, but individual vertical services omit custom decoders for those trigger exception strings.

3. **Lossy `mapStaffRoleToDb` Collapse & Missing Storage Buckets**
   - **Files:** `src/lib/supabase/mappers.ts:81-155` vs. `final_supabase_schema.md` (`staff.chk_role` allows `13` values: `owner`, `manager`, `cashier`, `technician`, `stylist`, `waiter`, `agency_director`, `project_manager`, `creative`, `field_supervisor`, `hr_casting`, `accountant`, `staff`)
   - **Verified Fact:** `mapStaffRoleToDb` maps `comptable`, `daf`, `cfo_auditor`, `auditeur_comptable`, `compliance_notary_auditor`, `credit_controller`, and `scolarite_caisse` into `'cashier'` (`lines 82-90`) instead of `'accountant'`, and maps `'rh'` into `'manager'` (`lines 105-107`) instead of `'hr_casting'`. Meanwhile `mapDbRoleToStaffRole` (`lines 132-155`) lacks cases for `'accountant'`, `'field_supervisor'`, and `'hr_casting'`, collapsing them back to `'Staff'`.
   - **Storage Buckets (`storageService.ts:4-8`, `legalService.ts:1130`):** All `5` Storage buckets (`expense-receipts`, `bat-deliverables`, `site-assets`, `platform-attachments`, `legal-vault`) must be provisioned outside the schema dump (zero `storage.buckets` SQL entries exist in `final_supabase_schema.md`).

---

### D.3 Settings Tabs & Organizational Governance Pods

Verified against `src/components/screens/SettingsScreen.tsx`, `src/components/screens/settings/*`, `src/lib/supabase/services/{platformGovernanceService,securityService,importService,notificationsService}.ts`:

1. **Governance Pods Bypass Category Roles, `view_only` Settings Mode & Read-Only Auditors (`P0`)**
   - **Files:** `SettingsBusinessFiscalTab.tsx:614-641`, `OrganizationAttachmentsPod.tsx:35-60`, `FiscalCalendarClosurePod.tsx:56`, `DocumentNumberingPod.tsx:76`, `DocumentTemplatesStudioPod.tsx:103`
   - **Verified Facts:**
     - `OrganizationAttachmentsPod.tsx` (`SettingsBusinessFiscalTab.tsx:639`) accepts **no `isViewOnly` prop**, does **not** invoke `useIsReadOnlyAuditor()` or `useScreenAccessMode('settings')`, and hardcodes `'owner'` when resolving `capabilities` (`line 59`) — allowing any user who reaches Settings (even `view_only` or read-only auditors) to upload files, toggle legal hold, and purge attachments in the UI.
     - `FiscalCalendarClosurePod.tsx:56`, `DocumentNumberingPod.tsx:76`, and `DocumentTemplatesStudioPod.tsx:103` compute `canEdit = isExecutiveRole(currentUser?.role, currentUser?.roleRank)` only, ignoring active category role switchers (`activeLegalRole`, `activeMedicalRole`, etc.), `useIsReadOnlyAuditor()`, and `useScreenAccessMode('settings')`, and likewise hardcode `'owner'` for `resolveCategoryCapabilities`.
     - As already logged in A.3, `SettingsBusinessFiscalTab.tsx:210` also resolves `resolveCategoryCapabilities` with hardcoded `'owner'`.

2. **Schema-Absent & Local-Only Settings Modules (`notificationsService`, Governance, RBAC, Imports)**
   - **Verified Facts:**
     - `notificationsService.ts` (`atrium_notification_prefs_v1`) persists email/web-push notification preferences exclusively in browser `localStorage` with zero Supabase sync.
     - `platformGovernanceService.ts`, `securityService.ts`, `cardService.ts`, `crmService.ts` (`lines 250-804`), `biService.ts`, and `importService.ts` query Phase 2-5 tables (`platform_print_templates`, `rbac_role_permissions`, `webhooks`, `import_jobs`, `bi_*`, `crm_*`, `cards`) missing from `final_supabase_schema.md`, and their `fetch*` methods catch errors silently (`catch { return []; }`), masking schema absence as empty lists.
     - `SettingsFormulesTab.tsx:385-392` hides the `All`/`Active`/`Archived` status filter bar for `appointment_service` (`servicesCatalog`) and displays inactive items unfiltered.
     - `SettingsMessagingTab.tsx` relies purely on its `isViewOnly` prop without an internal `useIsReadOnlyAuditor()` defense-in-depth check, and `SettingsGuideDocsTab.tsx` toggles local-only `guideController` state.

---

### D.4 Shared Modules: Paywall/Licensing, Messaging, BI Workspace, History, Print & Guide

Verified against `PaywallScreen.tsx`, `src/utils/rules.ts`, `src/services/store.ts:24232-24302`, `licenseService.ts`, `SendEmailSidePanel.tsx`, `ClickToWhatsAppButton.tsx`, `BiAnalyticsWorkspace.tsx`, `WorkspaceScreen.tsx`, `VerticalHistoryScaffold.tsx`, `PrintSheetModal.tsx`, and `src/guide/guideStore.ts`:

1. **Client-Side Voucher Regex Redemption Unlocks Paid Plans Offline Without DB Proof (`P0`)**
   - **Files:** `src/utils/rules.ts:9-70`, `src/services/store.ts:24232-24302`, `src/components/screens/PaywallScreen.tsx:287-359, 675, 1025-1071`, `src/lib/supabase/services/licenseService.ts:185-247`
   - **Verified Facts:**
     - `redeemVoucher` (`store.ts:24232-24302`) validates the entered code solely against regex `^ATR-(ESSENTIAL|GROWTH|BUSINESS|SCALE|STARTER|PRO|ENTERPRISE)-(MO|YR|LIFE)-[A-Z0-9]{4}-[A-Z0-9]{4}$` in `validateVoucherCode` (`rules.ts:29`) and **immediately upgrades `globalState.subscription` in memory**.
     - `licenseService.redeemVoucher` (calling `redeem_license_voucher` RPC) runs asynchronously afterward with `.catch((err) => console.warn(...))` (`store.ts:24291-24293`) and never rolls back rejected/forged vouchers. Any user can enter the `sampleKey` printed directly beneath the input box (`PaywallScreen.tsx:1029`) or synthesize any regex-matching code to unlock paid plan tiers client-side.
     - In addition, `licenseService.checkAccountEntitlement` (`licenseService.ts:222-246`) invokes RPC `check_account_license_entitlement`, which does not exist in `final_supabase_schema.md` (`returns null` on error).

2. **Workspace Analytics & BI (`BiAnalyticsWorkspace` -> `WorkspaceScreen`)**
   - `BiAnalyticsWorkspace.tsx` (`lines 1-7`) delegates cleanly to `WorkspaceScreen.tsx`. `WorkspaceScreen.tsx` properly enforces `resolveAuthorizedWorkspaceScope` (`lines 310-366`), gates plan-locked tabs (`renderPlanLockedNotice`), and renders `AccessRestrictedView` (`line 1060`).
   - Revenue/expense aggregation gaps remain as documented in Part A.4 (`lines 973-1023`), and BI KPI definitions/reports/snapshots remain backed by schema-absent `bi_*` tables.

3. **Messaging, History, Print & Guide**
   - `SendEmailSidePanel.tsx`: Properly verifies `canCurrentUserSendEmail()`, checks `/api/email/availability`, enforces `optOutAll` & explicit transactional consent override before dispatch (`lines 343-347, 928`), enforces 60s client cooldown, and encodes CR80 PDFs < 20 MB. Blocked in production for non-owner Supabase staff by D.1 Finding #1 (`staff.user_id`).
   - `ClickToWhatsAppButton.tsx`: Normalizes phones (`DZ` default), gates opt-out/unconsented parties, supports Web Share API PNG fallback (`lines 239-272`), provides popup-blocker fallback URLs (`lines 275-279, 570-599`), and logs manual confirmation telemetry. Notice it uses `window.open` (sandboxed iframe-dependent if opened inside embedded preview containers).
   - `VerticalHistoryScaffold.tsx`: Cleanly merges `Records` + `Undos` (`EmbeddedUndoHistoryPanel`), pagination (`pageSize={50}`), CSV export hooks, and slide-over inspection.
   - `PrintSheetModal.tsx`: Cleanly injects `useResolvedPrintTemplate`, fiscal legal IDs (`formatLegalIdsSummaryLines`), ISO QR codes, barcodes, PNG/SVG/CSV/share exports, and popup-blocked Ctrl+P fallback hints.
   - `src/guide/guideStore.ts`: Persists tour/mission completion purely in `localStorage` (`atrium_guide_v1:...`) with thorough role-filtering via `resolveMissionTargetForRole` (`lines 150-242`).

---

### D.5 Offline Sync, Multi-Tab Locking, Optimistic Conflicts, Realtime & PWA

Verified against `src/lib/supabase/tabLeader.ts`, `src/lib/supabase/services/realtimeService.ts`, `src/components/modals/ConcurrencyConflictModal.tsx`, `src/services/store.ts:9553-9700`, `src/utils/backupCrypto.ts`, `src/utils/terminalBinding.ts`, `src/components/common/OfflineRetryBanner.tsx`, `index.html`, `vite.config.ts`, and `public/`:

1. **Multi-Tab Locking, Offline Cryptography & Conflict Resolution — Sound Design, Partial Wiring**
   - `tabLeader.ts` implements clean `BroadcastChannel` (`atrium_tab_sync_v1`) + `storage` event propagation + `navigator.locks` mutex (`withLeaderLock`, `lines 184-241`) with safe in-memory fallback, wired into `store.ts`, `offlineQueue.ts`, `sequenceService.ts`, `syncCoordinator.ts`, and `syncStatusStore.ts`.
   - `ConcurrencyConflictModal.tsx` + `resolveConcurrencyConflictAction` (`store.ts:9553-9697`) properly handle `server` reload, `overwrite`, and per-field `merge` resolution against optimistic `version` conflicts — **however**, because `181/199` tables in `final_supabase_schema.md` lack a `version` column (C.5), optimistic conflict detection only functions on `salon_*`, `mfg_bom_recipes`, and `pm_bat_deliverables` until Stage 1 migrations land.
   - `backupCrypto.ts` uses standard Web Crypto `PBKDF2-SHA256` (`120,000` iterations) + random salt/IV `AES-256-GCM` for encrypted portable backups (`ENCRYPTED_BACKUP_MAGIC = 'atrium_encrypted_backup_v1'`).

2. **Realtime Channel Redundancy & Missing PWA Manifest / Service Worker**
   - **Realtime (`realtimeService.ts:96-237`):** Subscribes to `postgres_changes` filtered by `branch_id` and `account_id`, debouncing batches by `250ms` and filtering quarantined Phase 2-5 tables. However, each open browser tab establishes its own independent Supabase WebSocket channel (`tabLeader` does not elect a single Realtime leader tab), and the account-level listener (`lines 203-210`) subscribes to `category_formules`, `category_promotions`, `promotion_redemptions`, `business_configs`, `businesses`, and `branches`, which requires those tables to be added to Supabase's `supabase_realtime` publication.
   - **PWA Support Incomplete (`index.html`, `vite.config.ts`, `public/`):** Although `public/icons/` contains `apple-touch-icon-180.png`, `icon-192.png`, and `icon-512.png` and `index.html:6-9` declares `theme-color` and `apple-touch-icon`, the repository contains **no `manifest.webmanifest` / `manifest.json`** (`<link rel="manifest">` absent from `index.html`), **no service worker**, and **no Workbox / Vite PWA plugin** (`vite.config.ts`). Offline app shell caching does not work across hard reloads when offline.

---

### D.6 Build, Lint, Localization Parity & Test Suite Health

Directly executed verification commands against the imported workspace:

| Verification Check | Command | Observed Result | Verified Root Cause & Exact Location |
| --- | --- | --- | --- |
| **TypeScript Typecheck** | `npm run lint` (`tsc --noEmit`) | **PASS** (`0` errors) | Full project typechecks cleanly |
| **Scoped Unit Suite** | `npm run test` (`tsx --test ...`) | **PASS** (`331/331`) | Core rules, commerce, governance, ScanBus, selectors pass |
| **Atrium Website Templates** | `npm run test:atrium` | **PASS** (`12/12`) | SSR/website templates pass |
| **Localization Parity (`en`/`fr`/`ar`)** | Key parity inspection across `src/locales/` | **PASS** (`3,484` keys) | Identical `3,484` keys across English, French, Arabic |
| **CI Guard & Schema Drift Scripts** | `npm run ci:schema-drift`, `npm run ci:guards` | **FAIL** (`MODULE_NOT_FOUND`) | `package.json:13-15` references `scripts/ci/*`, but `/scripts/ci/` is absent from the repository |
| **Full Vitest Suite** | `npx vitest run --maxWorkers=2` | **FAIL** (`3/24` files; `43/1660` tests) | Breakdown below |

**Root Causes of the `43` Failing Tests (`3` Vitest Files):**
1. **`src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts` (`40/40` tests failing):**
   - Throws `ENOENT` reading `/app/applet/supabase/migrations/202612070001_squashed_baseline.sql` (`line 9`). The `supabase/migrations/` directory is not present in the imported repository (only the markdown dump `final_supabase_schema.md` exists).
2. **`src/atrium/__tests__/atriumPhase3And4Workflows.test.tsx` (`2/122` tests failing — both inside `phase3LegalDepth.test.tsx`):**
   - `line 2406`: `LegalTemplatesAndSignModal` uses Atrium's custom `LabelSelect` (`src/components/screens/legal/LegalTemplatesAndSignModal.tsx:350-364`), whose closed state does not emit unselected dropdown labels (`'Restricted'`, `'SecretDefense'`, `'NotarialMinute'`) into `renderToStaticMarkup` HTML.
   - `line 2594`: `LegalMatterModal` renders `'Internal (Cabinet)'` and `'Procédure Arbitrale'` inside `{showAdvancedMatter && ...}` (`src/components/screens/legal/LegalMatterModal.tsx:500-549`), which defaults to collapsed (`false` when `confidentialityLevel === 'Internal'` at `line 167`), so `renderToStaticMarkup` does not include those strings on initial render.
3. **`src/utils/__tests__/utilsSecurityAndAccess.test.tsx` (`1` test failing):**
   - `line 536`: Golden baseline assertion expects `membership_session` `owner` routes without `'kiosk'`, whereas `src/utils/roleCatalog.ts:219` and `src/utils/routePermissions.ts:1182` added `'kiosk'` to `membership_session`.

---

### D.7 Priority Extended Action Plan (Added Beyond Part C Schema Blueprint)

1. **`P0` Server Staff Auth & Endpoint Scoping (`server.ts`):** Change `.eq('user_id', authedReq.authUserId)` to `.eq('auth_user_id', authedReq.authUserId)` in `resolveBusinessAuthorization` (`server.ts:360`); enforce `resolveBusinessAuthorization` on `/api/sites/*`, `/api/autoid/sign`, and `/api/funnel/track`; restrict `/api/sites/:siteId/assets` deletes to `${siteId}/` prefixes; reuse `isSafeHttpsUrl` SSRF protections on `/api/webhooks/dispatch` (`server.ts:2251`).
2. **`P0` Voucher Server Verification (`store.ts`, `PaywallScreen.tsx`):** Stop mutating `globalState.subscription` solely on `validateVoucherCode` regex pass; await `licenseService.redeemVoucher` RPC confirmation from Supabase before unlocking paid tier entitlements.
3. **`P0` Governance Pod RBAC & Settings Audit Fixes:** Pass/enforce `isViewOnly`, `useIsReadOnlyAuditor()`, `useScreenAccessMode('settings')`, and active category roles across `OrganizationAttachmentsPod.tsx`, `FiscalCalendarClosurePod.tsx`, `DocumentNumberingPod.tsx`, `DocumentTemplatesStudioPod.tsx`, and `SettingsBusinessFiscalTab.tsx` (removing hardcoded `'owner'`).
4. **`P1` Provision Missing Storage Buckets, Fix Staff Role Mappers & Configure Production Secrets:** Create the `5` Supabase Storage buckets; fix `mapStaffRoleToDb`/`mapDbRoleToStaffRole` (`mappers.ts:81-155`) for `'accountant'` and `'hr_casting'`; pin `AUTOID_SIGNING_SECRET`, `ACTING_STAFF_SECRET`, `CARD_TOKEN_SECRET`, and `EMAIL_SECRET_ENCRYPTION_KEY` in production env.
5. **`P1` Repair `appointments` RLS & Service Error Surfacing:** Either add tenant RLS policies to `appointments` or drop the unused legacy table; surface errors instead of silent `catch { return []; }` on governance/BI/CRM/RBAC service fetches; wire `notificationsService` and `guideStore` cleanly if cross-device persistence is required.
6. **`P2` Test Suite, CI Scripts & PWA Completion:** Restore `/scripts/ci/` guards or update `package.json:13-15`; update `migrationsAndRollbacks.test.ts` (if `supabase/migrations/` is restored or replaced), `utilsSecurityAndAccess.test.tsx:536` (`'kiosk'`), and `atriumPhase3And4Workflows.test.tsx` (`phase3LegalDepth`); add `manifest.webmanifest` + Service Worker if offline PWA installability is required.


