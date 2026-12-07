# Atrium ERP & CRM — As-Built Application Map (Step 1)

> **Scope & Method**: Strictly read-only, code-derived as-built map. No live database, no credentials, no modifications outside `/inventory/`.  
> **Repository Commit**: `UNKNOWN (no .git directory present in workspace root)`  
> **Companion Registry**: [`inventory/screen-registry.csv`](./screen-registry.csv) (`1,848` total mappings across `16` categories × `128` roles × `56` `ActiveScreen` keys + `5` global pre-auth/public routes).

---

## 1. Technology Stack & Build Architecture

| Layer | Observed Technology | Version / Config | Evidence |
| :--- | :--- | :--- | :--- |
| **UI Runtime** | React + React DOM | `^19.0.1` | `CONFIRMED` (`package.json:34-35`) |
| **Language** | TypeScript | `^7.0.2` (type-check via `tsc --noEmit`) | `CONFIRMED` (`package.json:17,49`) |
| **Bundler & Dev Server** | Vite (`@vitejs/plugin-react`) | `^8.3.0` (`@vitejs/plugin-react ^6.1.1`), port `3000`, `@` -> `./src` alias | `CONFIRMED` (`package.json:26,36`, `vite.config.ts:45-55`) |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | `^4.3.3`, theme/palette pre-boot inline script in `index.html` | `CONFIRMED` (`package.json:23,47`, `index.html:20-45`) |
| **Icons & Motion** | `lucide-react` + `motion` | `^0.546.0` / `^12.23.24` | `CONFIRMED` (`package.json:31-32`) |
| **Backend / SSR** | Express (`server.ts`, run via `tsx server.ts` in dev, `esbuild`-bundled `server.js` in prod) | `^4.21.2`, mounts Vite middlewares in non-prod | `CONFIRMED` (`package.json:7-9,29`, `server.ts:267-1404`) |
| **Database / Sync Client** | `@supabase/supabase-js` | `^2.118.0`, optional env-configured; falls back to local state/seed when unset | `CONFIRMED` (`package.json:22`, `server.ts:73-78`) |
| **Local Persistence** | `localStorage` + `IndexedDB` + cross-tab broadcast | Primary blob `localStorage['atrium_erp_desktop_v2']`, theme/UI keys `atrium_palette`, `atrium_theme_mode`, `atrium_density`, `atrium_list_pod_expanded`, `atrium_has_onboarded_v1`; encrypted/local vault in `indexedDbVault.ts` | `CONFIRMED` (`src/services/store.ts:980,1368-1443,2334-2335`, `src/lib/supabase/indexedDbVault.ts:41,58`) |
| **Auto-ID / QR / Compression / Push** | `qrcode` (`^1.5.4`), `@zxing/library` (`^0.23.0`), `fflate` (`^0.8.3`), `web-push` (`^4.0.0`), `vite-plugin-pwa` (`^2.0.0`) | PWA service worker + QR/barcode scan + HMAC-SHA256 `ATR:V1:...` server tokens | `CONFIRMED` (`package.json:27,30,33,37-38`, `server.ts:196-265`) |
| **AI SDK Dependency** | `@google/genai` declared in `package.json` | `^2.4.0` (no route in `server.ts` invokes it in inspected endpoints) | `CONFIRMED` (`package.json:21`, `server.ts:303-1362`) |
| **Design System** | Custom internal primitives (`src/atrium/*`) + Kinetic UI (`src/components/ui/kinetic/*`) + Live UI (`src/components/ui/live/*`) | Loaded fonts: Space Grotesk, Inter, Barlow Condensed | `CONFIRMED` (`index.html:17-19`, `package.json:20`, `src/components/screens/project/ProjectDirectionView.tsx:85-120`) |
| **Internationalization (i18n)** | Custom `useTranslation()` + lazy locale JSON (`en`, `fr`, `ar`) + dynamic category terminology store | `3,505` keys per locale file (`inventory/extract-elements.mjs` counts) | `CONFIRMED` (`src/utils/i18n.ts`, `src/utils/locales/{en,fr,ar}.json`) |

---

## 2. Routing, Boot Sequence, Navigation & Feature Flags

### 2.1 Client Boot Precedence (`src/App.tsx:2343-2481`)
There is **no URL router (`react-router`) on the authenticated SPA shell**. Screen state is an in-memory/store `ActiveScreen` union (`src/types/index.ts:9280-9380`) + category role sub-screen selectors (`setScreen`, `setActivePmSubScreen`, etc.). Boot resolution order in `App.tsx`:
1. **Public Token Verification (`?verify=<token>` or `/c/<token>`)**: Renders `PublicVerifyScreen` pre-auth (`CONFIRMED`, `src/App.tsx:2343-2360`).
2. **Onboarding Wizard (`showPowerOnboarding || isOnboardingOpen`)**: Triggered on first run when `localStorage.getItem('atrium_has_onboarded_v1') !== 'true'` or explicitly reopened from Login / TopBar (`CONFIRMED`, `src/App.tsx:443,2315,2361-2375`). Renders `PowerOnboardingScreen`.
3. **Authentication Gate (`!isAuthenticated`)**: Renders `LoginScreen` (`CONFIRMED`, `src/App.tsx:2376-2390`).
4. **Authenticated App Shell**: Renders `Sidebar` + `TopBar` + 135ms skeleton transition -> `renderActiveScreen()` (`CONFIRMED`, `src/App.tsx:2391-2481`).

### 2.2 Express Server & Public SSR Routes (`server.ts`)
- **Public Storefront SSR**: `GET /s/:slug` (`server.ts:1114-1137`), `GET /s/:slug/track` (`server.ts:1089-1112`), `GET /s/robots.txt` (`1068`), `GET /s/sitemap.xml` (`1073`).
- **Public Token Landing**: `GET /c/:token` (`server.ts:1349-1362`).
- **JSON API Endpoints**:
  - Health & CRM dispatch: `/api/health`, `/api/crm/providers/status`, `/api/crm/dispatch`, `/api/crm/webhook` (`server.ts:303-652`).
  - Auto-ID sign/verify: `/api/autoid/sign`, `/api/autoid/verify` (`server.ts:654-716`).
  - Staff PIN unlock/verify: `/api/staff/pin-unlock`, `/api/staff/pin-verify` (`server.ts:721-856`).
  - Push & Reminders: `/api/notifications/*`, `/api/workers/tick-reminders` (`server.ts:861-937`).
  - Public Sites & Vouchers: `/api/sites/*`, `/api/public/sites/:slug/{beacon,submit,validate-voucher,track}` (`server.ts:942-1066`).
  - Branded Cards & Scan: `/api/card-templates`, `/api/cards*`, `/api/scan/resolve` (`server.ts:1142-1346`).

### 2.3 Navigation Channels & Feature Flags
- **Primary Navigation Surfaces**:
  - `Sidebar` (`src/components/layout/Sidebar.tsx`): Left rail built dynamically by `business.category` + effective role + `canAccessRoute()`, including category switcher/facility selector, main links, secondary/PM role sections, and user/fast-switch footer.
  - `TopBar` (`src/components/layout/TopBar.tsx`): Breadcrumb/history back, live search dropdown (`TopBarSearchDropdown`), quick-task popover (`TaskDropdown`), notification center (`NotificationDropdown`), language/palette/setup wizard triggers, command palette (`Ctrl+K` / `Cmd+K`), and Acting Staff PIN/lock controls.
  - `CategoryHomeRouter` (`src/components/screens/home/CategoryHomeRouter.tsx`): Category-specific Home dashboard cards & quick actions that call `setScreen(...)`.
  - `CommandPaletteModal` (`src/components/modals/CommandPaletteModal.tsx`): Fuzzy search across `categoryScreenCatalog.ts` + records.
- **Feature Flags (`src/config/featureFlags.ts:317-447`)**:
  - `isPhase2_5Enabled()` (`true` unless `VITE_ATRIUM_STAGING_MIGRATED === 'false'` or `VITE_ATRIUM_ENABLE_PHASE2_5 === 'false'`): Gates `bi_reports`, RBAC matrix (`rbacEngine.ts`), Unified Invoicing, SCF Accounting, WMS, CRM 360, Data Import, and 16 vertical depth packs.
  - `isTasksModuleEnabled(accountId)` (`VITE_ATRIUM_ENABLE_TASKS !== 'false'` + canary tenant check): Gates `tasks`.
  - `isWebsitesModuleEnabled(accountId)` (`VITE_ATRIUM_ENABLE_WEBSITES !== 'false'` + canary tenant check): Gates `website`.
  - `chart_catalog` (`import.meta.env.DEV` only, `routePermissions.ts:209`).

---

## 3. All 16 Business Categories & 128 Roles

Extracted from `src/utils/roleCatalog.ts` (`CONFIRMED`, verified via `inventory/extracted/map-facts.json`):

| # | Category Key | Roles (`128` total) | Solo Tier | Small Tier | Mid Tier | Large Tier |
| :-: | :--- | :---: | :--- | :--- | :--- | :--- |
| 1 | `membership_session` | 7 | `owner` | `front_desk`, `coach` | `club_manager`, `cashier_shop` | `branch_manager`, `hq_auditor` |
| 2 | `appointment_service` | 6 | `owner` | `stylist` | `reception_caisse`, `salon_manager` | `branch_director`, `stock_buyer` |
| 3 | `pos_inventory` | 10 | `owner` | `cashier`, `waiter`, `kitchen` | `shift_supervisor`, `stock_manager`, `optician` | `branch_manager`, `central_buyer`, `hq_controller` |
| 4 | `project_milestone` *(Largest)* | 8 | `direction` | `chef_projet`, `crea` | `superviseur`, `rh`, `compta` | `account_director`, `cfo_auditor` |
| 5 | `rental_booking` | 7 | `owner` | `booking_agent` | `booking_manager`, `logistics_tech`, `caisse_compta` | `branch_manager`, `fleet_auditor` |
| 6 | `education_cohort` | 6 | `owner` | `instructor` | `pedagogical_coordinator`, `scolarite_caisse` | `campus_director`, `hq_registrar_finance` |
| 7 | `freelance_solo` | 4 | `owner` | `subcontractor` | `external_accountant` | `lead_consultant` |
| 8 | `trading_commercial` | 9 | `gerant` | `commercial`, `magasinier` | `directeur_commercial`, `responsable_depot`, `comptable_daf` | `branch_depot_manager`, `purchasing_import_director`, `credit_controller` |
| 9 | `medical_clinic` | 8 | `medecin_chef` | `secretaire_medicale`, `infirmier` | `doctor`, `cadre_sante`, `caisse_facturation` | `branch_medical_director`, `dpo_compliance_officer` |
| 10 | `auto_garage` | 9 | `gerant` | `mecanicien`, `reception_caisse` | `chef_atelier`, `reception`, `magasinier`, `caisse` | `branch_manager`, `fleet_account_manager` |
| 11 | `real_estate` | 8 | `direction` | `negociateur`, `gestionnaire_locatif` | `notaire_compta`, `syndic_manager`, `commercial_director` | `branch_director`, `compliance_notary_auditor` |
| 12 | `manufacturing_production` | 9 | `gerant` | `operateur` | `chef_atelier`, `magasinier`, `qualite`, `commercial_devis` | `plant_director`, `cost_controller`, `supply_chain_lead` |
| 13 | `legal_accounting` | 10 | `avocat_associe`, `notaire_titulaire`, `expert_comptable` | `secretaire_caisse` | `avocat_collaborateur`, `clerc_notaire`, `auditeur_comptable`, `premier_clerc` | `managing_partner`, `compliance_dpo` |
| 14 | `logistics_delivery` | 10 | `gerant` | `dispatcher_desk`, `livreur` | `dispatcher`, `hub_sorter`, `stop_desk_agent`, `comptable_cod` | `wilaya_hub_manager`, `fleet_manager`, `hq_cod_treasurer` |
| 15 | `construction_contractor` | 8 | `gerant` | `chef_chantier` | `conducteur`, `metreur`, `comptable` | `directeur_travaux`, `hse_qualite`, `magasinier_chantier` |
| 16 | `agriculture_farming` | 9 | `gerant` | `chef_exploitation` | `chef_culture`, `zootechnicien`, `magasinier`, `commercial_gros`, `comptable_agricole` | `regisseur_domaine`, `hq_agro_finance` |

---

## 4. Screen Registry & Reachability Summary

- **Total rows in `inventory/screen-registry.csv`**: `1,848` (`CONFIRMED`, generated via `inventory/build-screen-registry.ts` using live `roleCatalog.ts` + `routePermissions.ts`).
  - `route_guard_allowed = true`: `1,344` rows
  - `route_guard_allowed = false`: `504` rows
  - `path_exists = true`: `1,469` rows (`1,464` category/role screens + `5` standalone pre-auth/public routes: `login`, `onboarding`, `public_verify`, `/s/:slug`, `/s/:slug/track`)
  - `path_exists = false` (blocked/unlinked): `379` rows
- **56 `ActiveScreen` Keys** (`src/types/index.ts`):
  - **16 Shared/Cross-Vertical Keys**: `home`, `dashboard`, `analytics`, `members`, `clients`, `staff`, `registrations`, `shop`, `scheduler`, `agenda`, `finance`, `history`, `settings`, `preferences`, `qc`, `orders`, `attendance`, `bi_reports`, `workspace`, `tasks`, `website`, `chart_catalog` *(Note: 21 shared/system keys including `qc`, `orders`, `attendance` semantic aliases, `bi_reports`, `workspace`, `tasks`, `website`, `chart_catalog`)*.
  - **26 Project-Milestone Sub-Screen Keys**: `pm_dir_dashboard`, `pm_dir_new_project`, `pm_dir_projects`, `pm_dir_approvals`, `pm_dir_reports`, `pm_cp_projects`, `pm_cp_catalog`, `pm_cp_orders`, `pm_cp_files`, `pm_cp_deliverables`, `pm_cp_expenses`, `pm_crea_kanban`, `pm_crea_production`, `pm_crea_upload`, `pm_crea_briefs`, `pm_sup_missions`, `pm_sup_attendance`, `pm_sup_staffing`, `pm_sup_expenses`, `pm_rh_talents`, `pm_rh_dossier`, `pm_rh_walkin`, `pm_compta_payroll`, `pm_compta_ccp`, `pm_compta_expenses`, `pm_compta_stock`.
  - **7 Trading Sub-Screen Keys**: `trading_dashboard`, `trading_sales`, `trading_purchases`, `trading_inventory`, `trading_directory`, `trading_catalog`, `trading_finance`.
  - **1 Real-Estate Key**: `realestate_mandates`.
  - *(Subtotal: `22 + 26 + 7 + 1 = 56` `ActiveScreen` keys — exact match with `map-facts.json`.)*

---

## 5. Overlays: Modals, Drawers, Popovers, Kiosks, Prints & Exports

Full AST/regex scan recorded in [`inventory/extracted/overlays-catalog.json`](./extracted/overlays-catalog.json) (`CONFIRMED`):

| Surface Class | Count | Summary & Representative Examples |
| :--- | :-: | :--- |
| **Modal Components / Shells** | **91** | Shared shells (`Modal`, `KineticModalShell`, `KineticFilterModal`), global app modals (`MemberModal`, `LeadModal`, `AppointmentModal`, `StaffModal`, `CommandPaletteModal`, `ConcurrencyConflictModal`, `TenantLifecycleModal`, `WorkspaceSwitchConfirmModal`, `DesktopUpgradeModal`, `FeatureBlueprintModal`, `PinVerificationModal`, `QuickTaskModal`, `VoucherModal`, `AuditLogViewerModal`, `ShareArtifactModal`, `PrintSheetModal`, `ClientSmartPassModal`, `UniversalCameraScannerModal`), plus shared transactional modals (`UnifiedInvoiceComposerModal`, `UnifiedInvoicePrintModal`, `UnifiedPaymentModal`, `ScfManualEntryModal`, `ScfPrintReportModal`, `PayslipPrintModal`, `QuickPointageModal`, `SalaryAdvanceModal`, `WmsBarcodePrintModal`) and vertical modals (e.g., `CcpSlipModal`, `BonDeVisiteModal`, `QuittanceModal`, `MandateModal`, `AutoOrderModal`, `LogisticsShipmentModal`, `MedicalConsultationModal`, `ManufacturingOrderModal`, `BookingModal`, etc.). See full caller index in `overlays-catalog.json:433-1195`. |
| **Slide-Over Drawers / Inspectors** | **9** | `KineticSlideOverInspector` (41 callers across all verticals), `MemberSlideOverInspector` (`MembershipMembersView`), `LogisticsTrackingDrawer` (`Logistics{Cod,Scanner,Shipments}View`), `StaffInspectorDrawer` (`StandardStaffScreen`, `MembershipStaffView`), `TaskSlideOverInspector` (`TasksWorkspace`), `PreviewSlideOverInspector` & `SubmissionSlideOverInspector` (`WebsiteStudioWorkspace`), `WorkspaceSlideOverInspector` (`WorkspaceScreen`), `EntityAttachmentsPod` (sub-drawer/panel). (`overlays-catalog.json:1197-1242`) |
| **Popovers, Dropdowns & Toasts** | **8** | `AtriumIntroOverlay` (`App.tsx`, `AtriumMonolith.tsx`), `GuidePortalOverlay` (`App.tsx`), `ToastStack` (`App.tsx`), `TopBarSearchDropdown`, `NotificationDropdown`, `TaskDropdown` (`TopBar.tsx`), `LivePopoverPanel` (`Sidebar`, `SettingsScreen`, `LabelSelect`, `LiveSelect`, `LiveDropdownMenu`), `LiveDropdownMenu` (`ListAdvancedMenuButton`). (`overlays-catalog.json:1243-1273`) |
| **Kiosks & Simulators** | **5** | `AcademyRollCallKiosk` (`App.tsx`), `GymFrontDeskKiosk` (`App.tsx`), `SalonQuickChairKiosk` (`App.tsx`), `MobilePhoneSimulator` (`ProjectSuperviseurView.tsx` & `WebsiteProjectTalentSignupPanel.tsx`). (`overlays-catalog.json:1274-1280`) |
| **Print Templates / `window.print` Files** | **46** | `PrintSheetModal` (24 callers), `UnifiedInvoicePrintModal` (7 callers), `PayslipPrintModal` (2 callers), `ScfPrintReportModal`, `WmsBarcodePrintModal`, `CcpSlipModal`, `ContractorDecomptePrintModal`, `CacobatphDossierModal`, `PriceRevisionModal`, `TransportManifestPrintModal`, `CommercialDocPrintModal`, `AgriWeighbridgePrintModal`, `OnilBordereauPrintModal`, `MedicalOrdonnancePersonalizerModal`, `MedicalWaitingRoomTvModal`, `BonDeVisiteModal`, `QuittanceModal`, `CertificateModal`, `InvoicePreviewModal`, `CourierDischargeModal`, `ClientSmartPassModal`, `PublicVerifyScreen`, `CardStudioModalBody`, plus inline print modals/handlers in finance/orders views. (`overlays-catalog.json:1281-1597`) |
| **Export Producers** | **138** | CSV generators (`UniversalDataCollection`, `branchUtils`, vertical tables/views), JSON backup/error exports (`SettingsScreen`, `DesktopUpgradeModal`, `SecuritySecondaryTabs`, `ErrorBoundary`), PNG/SVG card/QR/document exports (`downloadBlobFile` in print modals, `cardExporter.ts`, `autoIdEngine.ts`), and ICS calendar export (`VenueTimelineView.tsx`). (`overlays-catalog.json:1598-2519`) |
| **Confirm / Hold-to-Delete / Conflict Flows** | **210** | Files implementing hold-to-delete buttons (`KineticButton`/hold pattern), confirmation modals (`ConcurrencyConflictModal`, `TenantLifecycleModal`, `WorkspaceSwitchConfirmModal`), or destructive/lock confirmations. (`overlays-catalog.json:2520-3786`) |

---

## 6. Dead Components, Routing Conflicts & Overloaded Keys (`OBSERVATIONS`)

### 6.1 Unimported Files & Unreachable Route (`CONFIRMED`)
- **Unimported component files in `src/components/`**: `0` (`overlays-catalog.json:2`).
- **Unreachable `ActiveScreen` key — `workspace`**: Declared in `ActiveScreen` union (`src/types/index.ts:9350`), referenced in `categoryScreenCatalog.ts`? Let's note: **`src/App.tsx` switch does NOT handle `screen === 'workspace'`** — navigating to `workspace` falls through to `AccessRestrictedView` (`CONFIRMED`, `src/App.tsx`). Meanwhile, `WorkspaceScreen.tsx` *is* rendered via `bi_reports` -> `BiAnalyticsWorkspace.tsx:1-7` (`CONFIRMED`).
- **107 Unused Exported Symbols** (`overlays-catalog.json:3-432`):
  - **8 unused React UI components / screen aliases**: `StylistScheduleView` (`AppointmentScheduleView.tsx`), `HistoryScreen` (`MembershipHistoryView.tsx`), `MembersScreen` (`MembershipMembersView.tsx`), `SchedulerScreen` (`MembershipSchedulerView.tsx`), `ShopScreen` (`PosRegisterView.tsx`), `V7SidebarMiniEmblem` (`V7MembershipArtwork.tsx`), `LiveStatusDot` (`LiveBadge.tsx`), `SkeletonPageHeader` (`StructuralSkeletons.tsx`).
  - **99 unused constants / seed arrays / config tables**: `SUBSCRIPTION_PLANS` (`PowerOnboardingScreen.tsx`), `SETTINGS_SEARCH_ENTRIES` (`settingsSearchIndex.ts`), `SALON_NOTIFICATION_POOLS` & `CATEGORY_NOTIFICATION_POOLS` (`ToastStack.tsx`), `KINETIC_STATUS_PILLS` (`KineticRow.tsx`), `BINDER_R` & `BINDER_TOP0` (`binderPhysics.ts`), 6 `MODAL_*` motion constants (`memberModalMotion.ts`), `DEFAULT_ORDONNANCE_CONFIGS` (`medicalData.ts`), and **85 `INITIAL_*` seed arrays** across `*Data.ts` files (`agricultureData.ts`, `contractorData.ts`, `garageData.ts`, `legalData.ts`, `manufacturingData.ts`, `medicalData.ts`, `realEstateData.ts`).

### 6.2 `canAccessRoute` vs `App.tsx` Conflicts (`CONFLICT`)
`inventory/screen-registry.csv` detected **3 exact mismatches** where `canAccessRoute()` returns `true` (so menus/command palette allow navigation), yet `src/App.tsx` explicitly blocks the screen and renders `<AccessRestrictedView />`:
1. `real_estate` | `negociateur` | `scheduler`: `canAccessRoute = true`, `App.tsx:1643` renders `AccessRestrictedView`. (`CONFLICT`)
2. `agriculture_farming` | `chef_culture` | `dashboard`: `canAccessRoute = true`, `App.tsx:1962-1974` only allows `['members','clients','scheduler','shop']` and falls back to `AccessRestrictedView` on `dashboard`. (`CONFLICT`)
3. `agriculture_farming` | `zootechnicien` | `dashboard`: `canAccessRoute = true`, `App.tsx:1977-1984` only allows `['registrations']` and falls back to `AccessRestrictedView` on `dashboard`. (`CONFLICT`)

### 6.3 Semantic Route Remapping Shadows (`CONFLICT` / `OBSERVATION`)
- `resolveSemanticRoute` (`src/utils/routePermissions.ts:78-111`) remaps:
  - `pm_dir_projects` -> `pm_dir_dashboard`
  - `pm_cp_files` -> `pm_cp_deliverables`
  - `qc` -> `finance` (`manufacturing_production`), `scheduler` (`construction_contractor`), `pm_cp_deliverables` (`project_milestone`)
  - `orders` -> `pm_cp_orders` (`project_milestone`), `scheduler` (`auto_garage`, `manufacturing_production`), `registrations` (`pos_inventory`), `trading_purchases` (`trading_commercial`)
  - `attendance` -> `pm_sup_attendance` (`project_milestone`), `analytics` (`education_cohort`), `scheduler` (`construction_contractor`), `shop` (`agriculture_farming`), else `staff`.
- **Conflict on `pm_dir_projects`**: `Sidebar.tsx` still emits navigation clicks to `pm_dir_projects`, and `App.tsx` checks `case 'pm_dir_projects': return <ProjectDirectionView initialTab="projects" />`, **but `resolveSemanticRoute` rewrites `pm_dir_projects` to `pm_dir_dashboard` before the switch**, so `ProjectDirectionView` always receives `initialTab="dashboard"` instead of `"projects"` when clicked (`CONFLICT`, `src/utils/routePermissions.ts:104-105` vs `src/components/layout/Sidebar.tsx` vs `src/App.tsx`).

### 6.4 Overloaded Screen Keys (`CONFIRMED`)
The generic keys `dashboard`, `analytics`, `members`, `clients`, `registrations`, `shop`, `scheduler`, `agenda`, `finance`, `history`, `staff`, and `settings` resolve to different vertical components by `business.category` **and** in several verticals swap to kiosk/operational screens by role:
- `membership_session` (`front_desk`/`staff`) `dashboard` -> `GymFrontDeskKiosk`; executive/manager `dashboard` -> `MembershipDashboardView`; `analytics` -> re-renders `MembershipDashboardView`.
- `appointment_service` (`stylist`/`staff`) `dashboard` -> `SalonQuickChairKiosk`; `owner`/`manager` -> `AppointmentDashboardView`.
- `pos_inventory`: `dashboard` swaps between `PosRegisterView` (cashier/waiter/kitchen) and `PosDashboardView` (executive/branch/controller); `analytics` re-renders `PosDashboardView`.
- `education_cohort` (`instructor`/`staff`) `dashboard` or `analytics` -> `AcademyRollCallKiosk`; `owner`/`coordinator` -> `EducationDashboardView`.
- `rental_booking` & `trading_commercial`: `analytics` re-renders `<*DashboardView />`.
- `settings` / `preferences`: `SettingsScreen` accepts `law1807Mode` (`dpo_compliance_officer`, `compliance_dpo`) or `preferencesOnly` (`secretaire_caisse`, `dispatcher`, `metreur`, `daf_metreur`) (`src/utils/routePermissions.ts:66-76`).

---

## 7. Order of Remaining Gate 1 Deliverables
1. **Group 0 Shared Surfaces** (`/inventory/shared/`): `login.md`, `onboarding.md`, `home.md`, `sidebar.md`, `top-bar.md`, `command-palette.md`, `notifications.md`, `settings.md`, `staff.md`, `history-undo.md`, `plan-upgrade.md`, `backup-restore.md`, `modals.md`.
2. **Reference Category** (`/inventory/project_milestone/`): `project_milestone` (largest category: 26 `pm_*` keys + shared views across 8 roles & 12 files in `src/components/screens/project/`).
3. **Complete Element Ledger** (`/inventory/elements.csv`) reconciled against AST extractor (`unreconciled=0`).
