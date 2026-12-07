# Auto Garage — History, Staff & Modals Summary (`history`, `staff`)

## 1. History & Audit (`history` — `AutoGarageHistoryView.tsx`)
- **File:** `src/components/screens/garage/AutoGarageHistoryView.tsx` (338 lines)
- **Routing & RBAC (`App.tsx:1630-1635`):** Renders `<AutoGarageHistoryView />` for `gerant`, `branch_manager` (and `chef_atelier`/`fleet_account_manager` if manually navigated, though not in their `allowedScreens`); explicitly returns `renderRestrictedFallback()` for `reception`, `caisse` (`mecanicien` & `magasinier` blocked at outer switch). `Sidebar.tsx:1228` exposes `history` only in the `else` (`gerant` / `branch_manager` / fallback) block.
- **Implementation:** Wraps `<VerticalHistoryScaffold>` (`L230+`), aggregating `useGarageData()` (`orders`, `invoices`, `parts`, `bays`, `vehicles`, `tireStorage`, `claims`, `inspectionPvs`) via `buildGarageHistorique`. Interactive elements: `0` direct JSX interactive nodes inside `AutoGarageHistoryView.tsx` (all search/filter/reset/export/timeline interactions live in shared `VerticalHistoryScaffold` / Group 0).
- **Primary Header Action:** Quick-nav button to `'scheduler'` (`Orders`).

## 2. Workforce & Tech Commissions (`staff` — `AutoGarageStaffView.tsx` + `AutoGarageTechCommissionsPanel.tsx`)
- **Files:** `src/components/screens/garage/AutoGarageStaffView.tsx` (151 lines), `src/components/screens/garage/AutoGarageTechCommissionsPanel.tsx` (442 lines)
- **Routing & RBAC:** Rendered via global `'staff'` screen switch (`App.tsx`) for roles with `canAccessStaff: true` (`gerant`, `chef_atelier`, `branch_manager` in `roleCatalog.ts:1194, 1237, 1288`).
- **Structure:** Wraps `<StandardStaffScreen>` and injects `<AutoGarageTechCommissionsPanel staffList={staff} payrollRuns={payrollRuns} language={language} />` (`L95-145`).
- **AutoGarageTechCommissionsPanel (`11` interactive nodes — `GAR-COM-*`):**
  - Header CTAs: `"Record Bonus / Commission"` (`L191-198`, opens modal) and `"Post to Payroll (${pendingCommissions.length})"` (`L199-211`, disabled when `pendingCommissions.length === 0`, calls `postGarageCommissionsToPayroll(...)`).
  - Summary KPI strip (3 cards, `L215-245`): Pending Commissions (`DZD`), Posted to Payroll (`DZD`), Active Tech Time Logs count.
  - Pending & Posted Commission list + Recent Mechanic Time Logs list.
  - **Record Commission Modal (`L355-437`):**
    - `LabelSelect` `Technician *` (`L371`)
    - `LabelSelect` `Linked Repair Order (optional)` (`L380`)
    - `LabelInput` `Labor Base (DZD) *` (`L399`, default `'12000'`)
    - `LabelInput` `Rate (%) *` (`L406`, default `'15'`)
    - `LabelInput` `Period Month *` (`L415`, default `YYYY-MM`)
    - Live calculation preview (`previewCommissionDzd` via `roundHalfAwayFromZero`) + `Cancel` (`L429`) & `Save Commission` (`L432`, calls `recordGarageTechCommission`, `REAL`).
- **Role Differences Observation (`CONFIRMED`):** `roleCatalog.ts:1244` states for `chef_atelier`: `"équipe (hors paie)" / "payroll redacted"`, while `AutoGarageTechCommissionsPanel` shows all financial commission amounts and allows `Post to Payroll` unconditionally whenever rendered inside `AutoGarageStaffView`.

## 3. Standalone Shared Vertical Modals (`AutoOrderModal.tsx` & `AutoVehicleModal.tsx`)
- **`AutoOrderModal.tsx` (`623 lines`, `23` interactive nodes — `GAR-AOM-*`):** 4-tab/step modal (`BeadTabs`: Intake & Odometer, Walkaround & Accessories, Assignment & Quote, Client Sign-off) mounted by `AutoGarageOrdersView`, `AutoGarageVehiclesView`, and `AutoGarageDashboardView`. Enforces sequential `OR-` code generation (`formatGarageSequentialCode`), monotonic odometer check (`validateIntakeOdometer` requiring 5-char `mileageOverrideReason` when `isOdometerReplaced` switch is enabled), double-bay-assignment prevention (`evaluateBayAssignment`), interactive vehicle damage hotspot canvas (`handleCanvasClick`), and gate pass signature button (`L584`).
- **`AutoVehicleModal.tsx` (`541 lines`, `21` interactive nodes — `GAR-AVM-*`):** Create/Edit vehicle drawer/modal mounted by `AutoGarageVehiclesView` and `AutoGarageDashboardView`. Supports `vehicleType` (`car`/`utility`/`truck`/`moto`), `plateFormat` (`algeria_standard` / `algeria_new` / `moto` / `custom`), `isFleet` switch auto-filling B2B fleet account contact info, 17-char VIN validation (`validateVehiclePlateAndVin`, motos exempt), `fuelType` segmented control, `carteGriseNumber`, `techControlExpiry`, and `insuranceExpiry`.
- **Cross-Reference Modals:** `UniversalCameraScannerModal`, `PrintSheetModal`, `ShareArtifactModal`, `WmsBarcodePrintModal` — all triggered from Orders, Parts, and Billing screens.
