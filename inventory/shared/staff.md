# Screen Sheet — Shared Staff Foundation, Attendance, Payroll & Inspector (Group 0)

## 1. Header
- **Category:** Shared across 15 of 16 business categories (`StandardStaffScreen` used by `appointment_service`, `trading_commercial`, `rental_booking`, `auto_garage`, `legal_accounting`, `pos_inventory`, `construction_contractor`, `logistics_delivery`, `real_estate`, `medical_clinic`, `education_cohort`, `freelance_solo`, `agriculture_farming`, `manufacturing_production`; `MembershipStaffView` directly mounts `useStaffFoundation` + `StaffAttendanceSubView` + `StaffPayrollSubView` + `StaffHistorySubView`). *Exception:* `project_milestone` uses `ProjectRhView` (`CONFIRMED`: `src/components/screens/lazyScreens.ts`, `inventory/build-screen-registry.ts:196-217`).
- **Roles:** Role-gated by `canAccessStaffScreen(category, effectiveRole)`, `canCreateStaff(category, effectiveRole)`, and `canViewSensitivePayroll(effectiveRole)` (`CONFIRMED`: `src/components/common/staff/useStaffFoundation.ts:172-175`, `src/utils/staffRules.ts`).
- **Route / Screen Key:** `'staff'` (`CONFIRMED`: `src/App.tsx`).
- **Files (12 files; 81 AST interactive controls across `g0_staff.json`):**
  - Core hook & standard screen: `src/components/common/staff/useStaffFoundation.ts` (`647`L), `src/components/common/staff/StandardStaffScreen.tsx` (`524`L; `0` direct JSX interactive tags — delegates to `StaffHeaderTray`, `StaffActionToolbar`, `UniversalDataCollection`, `StaffInspectorDrawer`, `StaffModal`, `QuickPointageModal`, `ClientSmartPassModal`)
  - Header & toolbar: `StaffHeaderTray.tsx` (`156`L; `0` direct tags), `StaffActionToolbar.tsx` (`295`L; `1` direct tag + `ScreenCollectionToolbar`/`KineticFilterModal`)
  - Sub-views (mounted in `MembershipStaffView` only): `StaffAttendanceSubView.tsx` (`762`L; `15`), `StaffPayrollSubView.tsx` (`981`L; `11`), `StaffHistorySubView.tsx` (`518`L; `3`)
  - Drawers & modals: `src/components/common/StaffInspectorDrawer.tsx` (`623`L; `1` direct tag + `KineticSlideOverInspector` slots), `QuickPointageModal.tsx` (`161`L; `5`), `SalaryAdvanceModal.tsx` (`167`L; `8`), `PayslipPrintModal.tsx` (`547`L; `5`), `src/components/modals/StaffModal.tsx` (`970`L; `32`). *(Note: `PayrollMigrationDryRunPanel.tsx` is documented in `inventory/shared/settings.md` and also mounted inside `StaffPayrollSubView.tsx:977` when `canViewSensitivePayroll()` is true.)*
- **How Reached:** Sidebar `'Staff'` / `'Team'` link, Home operational cards, Command Palette, or `atrium:focus-entity` scan event (`tokenType === 'staff'`) (`CONFIRMED`: `StandardStaffScreen.tsx:63-76`).
- **What It Is For (1 line):** Branch-scoped workforce directory, RFID/PIN check-in attendance, Algerian CNAS/IRG payroll & salary advance processing, CR80 smart badge binding, and HR lifecycle management.

---

## 2. Layout
1. **`StandardStaffScreen.tsx`:**
   - `StaffHeaderTray`: `ScreenHeaderBar` (title + `canCreate`-gated `Add Staff` CTA) + `ScreenKpiBanner` (3 KPI cards: Active Staff Base, Today's Attendance, and Monthly Payroll Budget for owners or Operational Score for non-owners).
   - `ScreenPod`: `StaffActionToolbar` (`ScreenCollectionToolbar` + `Pointage` button + `KineticFilterModal`) -> `TabTransitionPanel` -> `UniversalDataCollection` (List/Grid view + bulk action bar + `ClientSmartPassModal` batch badge trigger).
   - Overlays: `StaffInspectorDrawer`, `StaffModal`, `QuickPointageModal`, `ClientSmartPassModal`.
2. **`StaffAttendanceSubView.tsx` (Membership only):**
   - Header week-navigator bar (`Prev` / `Today` / `Next` week, `+ Manual Log`, `Clock Kiosk`) -> 4 KPI cards (`Present`, `Late`, `On Leave`, `Rate`) -> `UniversalDataCollection` (List / Grid / Weekly 6-day Saturday–Thursday Calendar grid) -> `KineticSlideOverInspector` + Manual Log `KineticModalShell`.
3. **`StaffPayrollSubView.tsx` (Membership only):**
   - Header period bar (Month `<select>`, Year `<select>`, Run switcher pills, `Run Payroll` / `Adjustment Run` / `Approve & Lock` / `Close & Pay` buttons) + Regulatory Basis Verification Banner (`verified`/`unverified`, `legacy`/`versioned`, rounding verification, SNMG warnings, held slips count).
   - 4 KPI cards (`Net Pay`, `Social Security`, `Income Tax`, `Advances`) -> `UniversalDataCollection` (Payroll Slips) -> `Salary Advances` card grid + `+ New Advance` button -> `KineticSlideOverInspector` -> `PayslipPrintModal` & `SalaryAdvanceModal` -> `PayrollMigrationDryRunPanel` (`canViewSensitivePayroll()`).
4. **`StaffHistorySubView.tsx` (Membership only):**
   - 3 `BeadTabs` (`salaires` Payroll Archives, `pointages` Attendance Log, `annulations` `EmbeddedUndoHistoryPanel` scoped to `staff`).

---

## 3. Data Shown
- **Store Sources (`useStaffFoundation.ts:33-65`):** `staff` (branch-filtered via `facilityId`/`branchId === currentBranchId`), `branches`, `staffAttendanceLogs`, `staffSalaryAdvances`, `staffPayrollRuns`, `staffPayrollSlips`, `effectiveStatutoryRate`, `currentUser`.
- **KPIs (`StaffHeaderTray.tsx:96-149`):**
  - `Base active collaborateurs` (`activeCount`, `%` active), `Pointage du Jour` (`todayPresentCount`, `%` present), and `Masse Salariale Mensuelle` (`totalMonthlyPayroll` DZD, `isOwnerViewer` only) or `Indice de Performance` (`presentPercentage %` for non-owners).
- **Sub-View Tables & Columns:**
  - `StaffAttendanceSubView`: Columns `Collaborateur`, `Aujourd'hui`, `Semaine` (`hours h · days j`), `Badge` (`RFID` / `PIN`).
  - `StaffPayrollSubView`: Columns `Collaborateur`, `Mode` (`Espèces`/`Virement CCP`/`Virement Bancaire`), `Statut` (`Payé`/`À Payer`/`Calcul manuel requis`), `Net à Payer` (`DZD` or `Bloqué`).
  - `StaffHistorySubView` (`pointages`): Columns `Collaborateur`, `Méthode`, `Type` (`Arrivée`/`Sortie`), `Date & Heure`.
- **Fallback / Synthetic Data Warning (`CONFIRMED`):** `StaffInspectorDrawer.tsx:339-351` injects hardcoded fallback punches (`Morning Shift` / `Previous Shift`, `Hier · 17:30`) when `activeStaff.attendanceLogs` is empty.

---

## 4. Controls
*(All 81 AST-extracted interactive controls across the 11 files are indexed in `inventory/elements.csv` under `G0-STF-*` with `unreconciled=0`.)*
- **`StaffActionToolbar.tsx` (`1` direct + `ScreenCollectionToolbar`):** Search input (`searchQuery`), Status segmented filter (`all|active|on_leave|frozen`), `KineticFilterModal` (Status `all|active|on_leave|frozen|terminated`, Contract `All|CDI|CDD|Freelance`, Branch `All|branches[]`, Reset), View toggle (`list|grid`), CSV Export button, `Clock In / Pointage` button (`onOpenPointage`).
- **`StaffModal.tsx` (`32` controls):**
  - Core fields: `fullName`*, `email`, `password` (shown on create when `canLoginEmail`), `phoneNumber`, `age`, `gender` (`male|female`), `address`, `role` (`<LabelSelect>` driven by `getStandardRolesForCategorySize` + `getAdvancedRolesForCategorySize` with `showAdvanced` toggle), `branchId` (when `activeBranches.length > 1`), `cardId` + `Generate` button.
  - Collapsible `Options Avancées` toggle (`showAdvanced`): `recruitmentType` (`cdi|cdd|stage|vacataire|prestataire`), `salary` (DZD), `paymentDay` (1–31), `paymentMethod` (`ccp|bank_transfer|cash`), conditional `ccpNumber` (auto-computes `ccpKey` via `calculateCcpKey`) & `ccpKey` or `bankRib`; multi-credential `LiveSegmentedControl` switches (`canLoginEmail`, `canLoginPhone`, `canLoginPin`) + `pinCode` (4 digits) & `Generate` button; `bloodGroup` (`A+..O-`), `emergencyContactName`, `emergencyContactPhone`, `medicalNotes`; category-specific `regulatoryNumber` & `categorySpecialty` (medical/BTP/logistics/garage/real_estate/legal/manufacturing); `Cancel` & `Add Staff / Save` (`LiquidButton`).
- **`QuickPointageModal.tsx` (`5`):** `in|out` `LiveSegmentedControl`, `Badge / PIN` input, `Confirm` (`LiquidButton`), plus clickable quick-log staff rows (first `8` members).
- **`SalaryAdvanceModal.tsx` (`8`):** Close button, Staff `<LabelSelect>`, Amount `<LabelInput>` (min `500`, max `salary*0.8` or `200000`, step `500`), Payment method `LiveSegmentedControl` (`cash|ccp|bank_transfer`), Reason input, Cancel, Confirm.
- **`StaffAttendanceSubView.tsx` (`15`):** Week prev/today/next buttons (`3`), Manual Log & Clock Kiosk buttons (`2`), Calendar grid day-cycle buttons (`weekDays` map), Drawer Quick Actions + Daily Breakdown buttons, Manual Log modal (Close, Staff select, `in|out` segmented, Time input, Note input, Cancel, Save).
- **`StaffPayrollSubView.tsx` (`11`):** Month `<LiveSelect>` (`1..12`), Year `<LiveSelect>`, Run selector buttons, `Run Payroll` / `Adjustment Run` / `Approve & Lock` / `Close & Pay` buttons, `+ New Advance` buttons (`2`), `Waive` advance button (`onWaiveAdvance`).
- **`StaffHistorySubView.tsx` (`3`):** 3 `BeadTabs` (`salaires|pointages|annulations`), Slip `Print` button, Staff filter `<LiveSelect>`.
- **`PayslipPrintModal.tsx` (`5`):** Close, Print (`window.print`), Export PNG, Export SVG, Share (`ShareArtifactModal`).

---

## 5. Row and Bulk Actions
- **StandardStaffScreen (`UniversalDataCollection`):**
  - Hover Fan (`getFanActions`): `Smart Badge` (`setBadgeStaff`), `Clock In / Out` (`handlePunchPointage`), `Edit` (`canCreate`), `Delete` (`canCreate`).
  - Expanded Detail Actions (`getDetailActions`): `Full Profile`, `Smart Badge`, `Clock In`/`Clock Out`, `Pin`/`Unpin`, `Edit`, `Delete`.
  - Bulk Bar (`bulkCustomActions` + `onBulkDelete`): `Punch In` (`runUndoBatch`), `Smart Badges` (`batchBadgeStaff`), `Set On Leave` (`runUndoBatch`), `Suspend` (`runUndoBatch`), `Bulk Delete` (`runUndoBatch`).
- **Sub-Views (`Attendance`, `Payroll`, `History`):** Row hover fans (`Inspect`, `Clock In`, `Print Slip`, `Mark Paid`, `Pin`) + `InspectorQuickActions` inside slide-overs.

---

## 6. Detail Drawers and Inspectors
- **`StaffInspectorDrawer.tsx` (`KineticSlideOverInspector`):**
  - 3 Tabs: `overview` (Quick Actions `Clock In`/`Edit`/`Leave`/`Freeze` or `Verified` badge, Role/Contract/Attendance/Performance card + progress bar, Contact & Emergency card with copy-to-clipboard toast, Editable HR Notes field calling `updateStaffMember`), `access` (RFID Badge copyable KV, Today status, Performance progress bar, `Clock In/Out Now` wide button, Recent Punches list), `payroll` (`InspectorBigStat` monthly salary for `isOwnerViewer` or Restricted lock card for non-owners, Contract/Payment Method/Station KV card, Lifecycle Actions `Pause`/`Leave`/`Terminate` for `canEdit`), plus hold-to-delete button (`canEdit`).
- **Sub-view Inspectors (`StaffAttendanceSubView`, `StaffPayrollSubView`, `StaffHistorySubView`):** Inline `KineticSlideOverInspector` panels for weekly day-cycling, payslip breakdown (CNAS 9%, IRG, advances, carryover, hold reasons), and punch log metadata.

---

## 7. Modals and Popups
- `StaffModal` (`Modal`), `QuickPointageModal` (`Modal`), `SalaryAdvanceModal` (`KineticModalShell`), `PayslipPrintModal` (`KineticModalShell` with `isPrintModal={true}` + `ShareArtifactModal`), `ClientSmartPassModal` (CR80 badge studio + QR/NFC credential binding), Manual Attendance Modal (`KineticModalShell`), and `KineticFilterModal`.
- **Toasts:** Punch pointage (`success`), Bulk pointage/status/delete (`runUndoBatch` undoable toasts), Copy toast (`success`), Lifecycle error (`warning`), CSV export (`info` if empty / `success`).

---

## 8. Print and Export
- **Staff CSV Export (`useStaffFoundation.ts:520-562`):** `downloadCsvSafe` -> `atrium-staff-YYYY-MM-DD.csv` (`ID`, `Full Name`, `Role`, `Branch`, `Status`, `Phone`, `Contract`, `Salary (DZD)` for `isOwnerViewer` or `Badge RFID` for non-owners). Honors current `filteredStaff`.
- **Payslip Print & Export (`PayslipPrintModal.tsx`):** A4 HTML print (`window.print()`), QR/Barcode CR80-style card export (`PNG` via `renderCardOrLabelPngBlob`, `SVG` via `exportCompositeCardSvgMarkup`), Share link (`ShareArtifactModal`), HMAC-SHA256 `staff` Auto-ID token fetched via `signAutoIdWithServer`. Respects `useResolvedPrintTemplate('payslip', 'payslip')`.
- **Smart Badge Print/Export (`ClientSmartPassModal`):** Single or batch CR80 staff badges.

---

## 9. States
- **Loading / Offline (`StandardStaffScreen.tsx:297-319`):** `useSkeletonLoading` renders `SkeletonCollectionScreen` (`kpiCount=3`) with offline/timeout retry banner (`retryCloudSyncAction`).
- **No Permission (`StandardStaffScreen.tsx:287-295`):** Renders `<AccessRestrictedView attemptedScreen="staff" />` and logs denial via `recordRouteAccessDenied`.
- **Empty:** `UniversalDataCollection` empty state; `StaffPayrollSubView` empty payroll & empty salary advances cards; `StaffHistorySubView` empty runs & empty punch logs.
- **Blocked Payslip (`StaffPayrollSubView.tsx:270-280,629-641`):** Displays `Calcul manuel requis` badge & `holdReasons` when staff is on leave/frozen/mid-month hire/unpaid leave or missing base salary.

---

## 10. Role Differences
- `canAccessStaffScreen(category, effectiveRole)`: Controls screen entry.
- `canViewSensitivePayroll(effectiveRole)` (`isOwnerViewer`): Hides monthly salary column, `Masse Salariale Mensuelle` KPI, `InspectorBigStat` salary, CSV salary column, and `PayrollMigrationDryRunPanel` from non-owners/non-executives.
- `canCreateStaff(category, effectiveRole)` (`canCreate`): Hides `Add Staff` CTA, `Edit`, `Delete`, `Bulk Delete`, hold-to-delete in drawer, and lifecycle actions (`Freeze`/`Leave`/`Terminate`).

---

## 11. Vocabulary
- **Mixed Inline `L` / Ternaries:** All 11 files use inline `isAr ? ... : isEn ? ... : ...` ternaries (`0` `t()` calls, `19` AST-flagged hardcoded strings such as `'DZD'`, `'IRG'`, `'CNAS'`, `'CDI'`, `'CDD'`, `'RFID-000000'`).
- **Category Adaptation:** `StaffModal` adapts regulatory ID label/placeholder (`CNOM`, `CACOBATPH`, `Permis EC`, `Carte Pro`, `Barreau`) and station label (`Spécialité`, `Pont`, `Chantier`, `Matricule Véhicule`, `Poste Travail`, `Parcelle`), and `useStaffFoundation` adapts `metricLabel` per category.

---

## 12. What Each Control Does & Persistence Classification
- **Create / Edit / Delete / Freeze / Leave / Terminate Staff (`StaffModal`, `StandardStaffScreen`, `StaffInspectorDrawer`):** -> **`REAL`** (`createStaffMember`, `updateStaffMember`, `deleteStaffMember`, `freezeStaffMember`, `vacationStaffMember`, `terminateStaffMember` -> store + localStorage/IndexedDB + `staffService` Supabase sync; bulk actions wrapped in `runUndoBatch`).
- **Clock In/Out & Manual Attendance (`QuickPointageModal`, `StaffAttendanceSubView`, `StaffInspectorDrawer`):** -> **`REAL`** (`punchStaffAttendance`, `logStaffAttendanceManual`, `setStaffAttendanceDayStatus` -> store + Supabase).
- **Payroll Runs, Slips & Salary Advances (`StaffPayrollSubView`, `SalaryAdvanceModal`):** -> **`REAL`** (`generateStaffPayrollRun`, `approveStaffPayrollRun`, `markStaffPayrollSlipPaid`, `createStaffSalaryAdvance`, `waiveStaffSalaryAdvance` -> store + Supabase).
- **Smart Badge Credential Bind/Revoke (`StandardStaffScreen.tsx:497-508`):** -> **`REAL`** (`upsertCrmCredential`, `revokeCrmCredential`).
- **CSV / PNG / SVG Exports & Print:** -> **`LOCAL-ONLY` / `PRINT`** (`downloadCsvSafe`, `renderCardOrLabelPngBlob`, `window.print()`).

---

## 13. Observations (Evaluation Only)
- **O-STF-01 (Attendance, Payroll & History Sub-Views Unused in 14 Categories):** `StaffAttendanceSubView`, `StaffPayrollSubView`, and `StaffHistorySubView` are only mounted by `MembershipStaffView`. The 14 categories rendering `StandardStaffScreen` have `QuickPointageModal` (clock in/out) and `StaffInspectorDrawer`, but no Attendance Timesheet tab, no Payroll Run / Payslip / Salary Advance tab, and no Staff History tab (`CONFIRMED`: `grep` across `src/components/screens/`).
- **O-STF-02 (Synthetic Fallback Punches in Inspector):** When a staff member has zero `attendanceLogs`, `StaffInspectorDrawer.tsx:339-351` fabricates two rows (`Morning Shift · 08:00` and `Previous Shift · Hier · 17:30`) in UI (`MOCK` fallback inside live drawer).
- **O-STF-03 (QuickPointageModal Staff Slice Cap & Static PIN Hint):** `QuickPointageModal.tsx:129,145` renders only `staffList.slice(0, 8)` with no search/scroll for staff >8 in the quick-click list, and displays `PIN: {member.pinCode || '1234'}` directly in the list row (`CONFIRMED`).
- **O-STF-04 (Static Default Month/Year in Payroll Sub-View):** `StaffPayrollSubView.tsx:90-91` defaults `selectedMonth` to `11` and `selectedYear` to `2026` as literal constants rather than `new Date()` when `initialMonth`/`initialYear` props are omitted (`CONFIRMED`).
