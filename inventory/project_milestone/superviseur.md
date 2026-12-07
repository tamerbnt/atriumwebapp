# Screen Sheet — `project_milestone`: Superviseur Terrain (`ProjectSuperviseurView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1355-1447`).
- **Roles:**
  - `direction` (solo/executive, rank 8): permitted on `pm_sup_missions`, `pm_sup_attendance`, `pm_sup_staffing`, `pm_sup_expenses`, `analytics` (`CONFIRMED`: `src/utils/roleCatalog.ts:567`, `src/utils/routePermissions.ts:176-179`).
  - `superviseur` (standard/medium, rank 4): permitted on `pm_sup_missions`, `pm_sup_attendance`, `pm_sup_staffing`, `pm_sup_expenses`, `analytics`, `tasks`, `preferences` (`CONFIRMED`: `src/utils/roleCatalog.ts:604-612`).
  - *(Note: `chef_projet`, `account_director`, `crea`, `rh`, `compta`, and `cfo_auditor` do NOT have `pm_sup_*` routes in `roleCatalog.ts`.)*
- **Route / Screen Keys (`src/App.tsx:1392-1401,1427-1428`):**
  - `pm_sup_missions` / `analytics` (`initialTab="missions"`)
  - `pm_sup_attendance` (`initialTab="attendance"`)
  - `pm_sup_staffing` (`initialTab="staffing"`)
  - `pm_sup_expenses` (`initialTab="expense"`)
- **Files:**
  - `src/components/screens/project/ProjectSuperviseurView.tsx` (`2,008L`; `19` AST interactive nodes)
  - Embedded simulator modal wrapper: `MobilePhoneSimulator.tsx` (detailed in `inventory/project_milestone/modals.md`).
- **How Reached:** Sidebar (`nav_pm_sup_missions`, `nav_pm_sup_staffing`, `nav_pm_sup_attendance`, `nav_pm_sup_expenses`), Home `superviseur` action cards (`CoreBusinessHomeViews.tsx:521-650`), or Command Palette.
- **What It Is For (1 line):** Field operations workspace for tracking deployed missions, managing live promoter roll-call & locking daily payroll batches, browsing qualified field promoters, previewing the PWA mobile view, and submitting emergency field expenses with receipt scans.

---

## 2. Layout
1. **`OfflineRetryBanner`** (`L919-924`, shown across all tabs).
2. **`ScreenHeaderBar`** (`L926-994`): Dynamic tab title (`Missions` / `Pointage` / `Équipes` / `Dépenses`), secondary toggle button `'Mobile Simulator'` (`showPhoneSimulator`), and dynamic primary CTA (`'Lock Roll Call & Send Payroll'` when `activeTab === 'attendance' && !isMissionLocked && selectedMission`, else `'Live Roll Call'`).
3. **`BeadTabs`** (`L996-1022`, `4` tabs): `missions` (count badge), `attendance` (count badge), `staffing` (count badge), `expense`.
4. **`TabTransitionPanel`** (`L1024-1706`):
   - Conditional **`ScreenKpiBanner`** (`L1048-1102`, 3 KPI cards, hidden on `displayTab === 'expense'`).
   - **`ScreenPod`** (`L1104-1704`):
     - `missions`: `ScreenCollectionToolbar` (Search, 5 wilaya pills, Filter modal trigger, List/Grid toggle, CSV export) -> `UniversalDataCollection<PMMission>`.
     - `attendance`: Mission Selector & Counters summary card (`LiveSelect` + `Present · Late · Absent` badge + optional `'Lock & Send Payroll'` red button) -> `ScreenCollectionToolbar` -> `UniversalDataCollection<PMAttendance>`.
     - `staffing`: `ScreenCollectionToolbar` (Search, `all | vehicle` filter, List/Grid toggle) -> `UniversalDataCollection<PMTalent>` (default `grid`).
     - `expense`: Single centered `max-w-xl` card with heading + `ListAdvancedMenuButton` + optional success banner + 5-field emergency petty-cash `<form>`.
5. **Modals & Inspectors (`L1709-2004`):** `KineticFilterModal` (Missions Wilaya), `KineticFilterModal` (Attendance Status), 3 `KineticSlideOverInspector` drawers (`PMMission`, `PMAttendance`, `PMTalent`), and `MobilePhoneSimulator` inside `KineticModalShell`.

---

## 3. Data Shown
- **Store Slices (`L154-185`):** `pmMissions`, `pmTalents`, `pmAttendances`, `branches`. *(Live store data; note Simulator falls back to `'MIS-104'` / `'Activation Terrain'` strings only if `selectedMission` is undefined.)*
- **Computed Metrics (`L285-294`):**
  - `slaSummary` (`computeSuperviseurSlaSummary`): `closureCompliancePct`, `activeWilayasCount`, `hasData`.
  - `ScreenKpiBanner` (`L1048-1102`):
    1. `Talents Actifs Mobilisés` (`pmTalents` where `status === 'active'`, badge `${pmTalents.length} profils qualifiés`, switches to `'staffing'`).
    2. `Missions Déployées` (`pmMissions.length`, badge `${uniqueWilayas} wilayas`, switches to `'missions'`).
    3. Dark card: `SLA Conformité Clôture` (`slaSummary.closureCompliancePct %` or `'—'`, badge `${activeWilayasCount} WILAYAS`).
- **Tables & Columns (`L597-880`):**
  - **`missionColumns` (`6` cols, pinned rows first):** `Réf & Titre Mission` (Pin button, `code`, `title`, `projectTitle`), `Lieu & Wilaya` (`venueName`, `address (wilayaName)`), `Date & Horaires` (`startDate`, `dailyStartHour - dailyEndHour`), `Effectif Requis` (`requiredStaffCount pers.`), `Statut` (`getMissionStatusBadge` pill: `live_today | upcoming/scheduled | completed`), `Pointage` (`'Pointer ➔'` CTA).
  - **`attendanceColumns` (`3` cols):** `Animateur Terrain` (2-letter avatar, `talentName`, `Arrivée : checkInTime || 'Non pointé'`), `Forfait Journée` (`grossPayableDzd`), `État Présence` (locked badge `(Verrouillé)` if `isMissionLocked`, else 3 inline buttons `Présent | Retard | Absent`).
  - **`talentColumns` (`3` cols):** `Animateur` (36x36 photo or 2-letter avatar, `fullName`, `wilayaName · commune`), `Note` (`consolidatedScore ★`), `Mobilité` (`Véhiculé | Non véhiculé`).

---

## 4. Controls
*(Reconciles `1:1` with `19` AST-extracted interactive nodes in `cat_project.json` for `ProjectSuperviseurView.tsx`.)*

| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L608` | `button` | `aria-label="Pin"` (per mission row) | `missions` list view | `e.stopPropagation(); handleTogglePinMission(m)` |
| `L699` | `AtriumButton` | `'Roll Call ➔'` / `'Pointer ➔'` (per mission row) | `missions` list view | `setSelectedMissionId(m.id); setActiveTab('attendance')` |
| `L766` | `div` (`onClick`) | Button group wrapper | `attendance` list when `!isMissionLocked` | `e.stopPropagation()` (prevents row inspector opening) |
| `L767` | `button` | `'Present'` / `'Présent'` / `'حاضر'` (per row) | `attendance` list when `!isMissionLocked` | `updatePmAttendanceStatus(att.id, 'present')` |
| `L779` | `button` | `'Late'` / `'Retard'` / `'متأخر'` (per row) | `attendance` list when `!isMissionLocked` | `updatePmAttendanceStatus(att.id, 'late', 15)` |
| `L791` | `button` | `'Absent'` / `'غائب'` (per row) | `attendance` list when `!isMissionLocked` | `updatePmAttendanceStatus(att.id, 'absent')` |
| `L954` | `button` | `'Mobile Simulator'` / `'Simulateur Mobile'` | Header (`always`) | Toggles `showPhoneSimulator` modal |
| `L996` | `BeadTabs` | `Project Superviseur Sub-Tabs` (`4` tabs) | Always visible | `setActiveTab(val)` *(shadowed if `initialTab` precedes target in cascade — see §13)* |
| `L1235` | `button` | `'Roll Call ➔'` / `'Pointer ➔'` (per mission card) | `missions` grid view | `e.stopPropagation(); setSelectedMissionId(m.id); setActiveTab('attendance')` |
| `L1279` | `LiveSelect` | Mission selector (`pmMissions`) | `attendance` tab | `setSelectedMissionId` |
| `L1315` | `button` | `'Lock & Send Payroll'` / `'Clôturer & Transmettre Paie DG'` | `attendance` when `!isMissionLocked && selectedMission` | `handleCloseShift()` -> `closePmRollCall(selectedMission.id)` |
| `L1610` | `form` | Emergency Field Expense Form | `expense` tab | `handleExpenseSubmit` |
| `L1611` | `LabelInput` | `ExpTitle` (`required`) | `expense` tab | `setExpenseTitle` |
| `L1620` | `LabelInput` (`number`) | `ExpAmount` (`required`) | `expense` tab | `setExpenseAmount` |
| `L1631` | `FilterSelect` | `Category` (`materials \| catering \| transport`) | `expense` tab | `setExpenseCategory` |
| `L1661` | `input` (`file`) | `accept="image/jpeg,image/png,image/webp,application/pdf"` | `expense` tab | `handleReceiptFileChange` (`'expense-receipts'` bucket validation + image preview) |
| `L1680` | `AtriumButton` (`submit`) | `'Submit Receipt to Direction'` / `'Soumettre le Reçu à la Direction'` | `expense`; **disabled** when `isUploadingReceipt` | Uploads receipt (`sup_exp`) -> `addPmExpense` (`hasFiscalInvoice: false`) -> switches to `'missions'` after `1.8s` |
| `L1829` | `InspectorWideButton` | `'Ouvrir Feuille de Pointage Live ➔'` | Mission Inspector open | Sets `selectedMissionId`, switches tab to `'attendance'`, closes inspector |
| `L1947` | `button` | `'Fermer le Simulateur'` / `'إغلاق المحاكي'` | `showPhoneSimulator` modal open | `setShowPhoneSimulator(false)` |

*(Plus `ScreenHeaderBar` primary CTA, `ScreenKpiBanner` toggles, `ListAdvancedMenuButton`, `ScreenCollectionToolbar`, `UniversalDataCollection` checkboxes/actions, `KineticFilterModal`, and `KineticSlideOverInspector` actions.)*

---

## 5. Row and Bulk Actions
- **Missions (`L1174-1209`):** Bulk Delete (`batchDeletePmMissions(ids)`), Fan `'Pointer'` & Detail `'Pointer Équipe'` -> selects mission & navigates to `'attendance'`.
- **Attendance (`L1376-1449`):**
  - When `!isMissionLocked`: Bulk Bar `'Marquer Présents'` (`batchUpdatePmAttendanceStatus(ids, 'present')`), Fan (`Présent`, `Retard`, `Absent`), Detail (`Présent`, `Retard`, `Absent`). All disabled/empty when `isMissionLocked`.
- **Staffing (`L1528-1546`):** Fan `'Profil'` & Detail `'Voir Profil'` (read-only inspector open; no delete, no assign-to-mission action).

---

## 6. Detail Drawers and Inspectors
1. **`KineticSlideOverInspector<PMMission>` (`L1769-1841`):** `holdToDelete` -> `batchDeletePmMissions`. Body: `Détails Déploiement` KV card (`Campagne`, `Lieu`, `Adresse`, `Horaires`, `Superviseur`), `Équipe Pointée (N)` `InspectorListItem` list (or compact empty state), and `'Ouvrir Feuille de Pointage Live ➔'` wide button.
2. **`KineticSlideOverInspector<PMAttendance>` (`L1843-1903`):** Read-only if `att.isLocked`, else `Actions Pointage` quick buttons (`Présent`, `Retard +15m`, `Absent`), `grossPayableDzd` `InspectorBigStat`, and `Détails Vacation` KV card (`Heure d'arrivée`, `Évaluation`, `Notes superviseur`).
3. **`KineticSlideOverInspector<PMTalent>` (`L1905-1937`):** Read-only only (`consolidatedScore / 5 ★` BigStat + `Profil Animateur` KV card: `Téléphone`, `Wilaya`, `Permis / Véhicule`, `Rôles`).

---

## 7. Modals and Popups
1. **`KineticFilterModal` (Missions, `L1709-1737`):** Segmented `Wilaya` filter (`all | 16 - Alger | 31 - Oran | 25 - Constantine | 19 - Sétif`).
2. **`KineticFilterModal` (Attendance, `L1739-1766`):** Segmented `Statut Pointage` filter (`all | present | late | absent`).
3. **Mobile PWA Simulator Modal (`KineticModalShell`, `L1939-2004`):** Wraps `MobilePhoneSimulator` displaying `selectedMission` header card + read-only `Équipe Affectée` list (`talentName`, status, `grossPayableDzd`, status pill).
4. **Toasts (`L375, L400, L409, L434, L488`):** Invalid receipt warning, missing tenant/branch error, missing title/amount warning, upload failure error, CSV export toast, inline green `expenseSubmitted` banner (`L1599-1609`, 1.8s), plus store toasts inside `closePmRollCall` / `addPmExpense` / `updatePmAttendanceStatus`.

---

## 8. Print and Export
- **Missions CSV (`handleExportMissionsCsv`, `L471-489`):** Downloads `missions_terrain_nch_YYYY-MM-DD.csv` (`8` hardcoded French headers: `Code`, `Titre`, `Campagne`, `Lieu`, `Wilaya`, `Date`, `Effectif Requis`, `Statut`), honoring search, wilaya filter, and pin sort (`filteredMissions`).
- **No Print Templates** directly in `ProjectSuperviseurView`.

---

## 9. States
- **Loading Skeleton (`L887-915`):** `OfflineRetryBanner` + `SkeletonCollectionScreen` (`3` KPIs, `4` cols) when `showSkeleton && ((pmMissions.length === 0 && pmAttendances.length === 0) || networkMode === 'force_skeleton')`.
- **Mission Lock State (`isMissionLocked`, `L293-294`):** Computed as `missionAttendances.length > 0 && missionAttendances.every((a) => a.isLocked)`. Hides `'Lock & Send Payroll'` button, inline roll-call status buttons, bulk `'Marquer Présents'`, fan/detail actions, and inspector `Actions Pointage`, replacing status with `(Verrouillé)`.
- **No Explicit Empty-Mission Guard on Attendance / Expense:** If `pmMissions` is empty, `selectedMission` is `undefined`; `'expense'` submit rejects with a missing fields toast, and Simulator shows fallback `'MIS-104'` / `'Activation Terrain'`.

---

## 10. Role Differences
- Zero internal role checks (`direction` and `superviseur` share identical tabs, attendance locking, mission deletion, and expense submission behavior).

---

## 11. Vocabulary
- **Mixed `t()` + Inline Trilingual + French Hardcodes (`CONFIRMED`):** Only `2` `t()` keys (`tenant_context_missing_title/msg` at `L402-403`), plus `22` AST-flagged hardcoded strings.
- **French-Only Gaps in EN/AR (`CONFIRMED`):** Table headers & cells partially trilingual while `Arrivée :` / `Non pointé` / `(Verrouillé)`, Inspector headings/keys (`'Détails Déploiement'`, `'Actions Pointage'`, `'Détails Vacation'`, `'Profil Animateur'`), Attendance Filter Modal options (`'Présent'`, `'Retard'`, `'Absent'`), Simulator `'Fermer le Simulateur'` / `'Superviseur Terrain'` / `'Équipe Affectée'` (`L1955, L1974`), and `expenseCategory` tooltips (`L1639, L1644, L1649`) stay French in EN.

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `BeadTabs`, `LiveSelect` mission switch, `Mobile Simulator` toggle, Search, Wilaya/Status filters, ViewMode, Inspectors | UI state / Navigation | `UI-ONLY` | `ProjectSuperviseurView.tsx:954,996,1279,1709` |
| Attendance status buttons (`Présent` / `Retard` / `Absent`, row/bulk/fan/detail/inspector) | Data change | `REAL` (`updatePmAttendanceStatus`, `batchUpdatePmAttendanceStatus`) | `ProjectSuperviseurView.tsx:769,781,793,1382,1869` |
| `'Clôturer & Transmettre Paie DG'` (`L977, L1315`) | Data change | `REAL` (`closePmRollCall` locks mission attendances & creates Direction payroll batch) | `ProjectSuperviseurView.tsx:365-368,1315` |
| Mission Delete / Bulk Delete | Data change | `REAL` (`batchDeletePmMissions`) | `ProjectSuperviseurView.tsx:1175,1785` |
| Mission `Pin` toggle (`L608`) | UI state | **`UI-ONLY`** (`pinnedMissionIds` local `Set`) | `ProjectSuperviseurView.tsx:248,356` |
| Emergency Field Expense Form Submit (`L1610`) | Data change | `REAL` (Supabase `'expense-receipts'` upload + `addPmExpense` with `hasFiscalInvoice: false`, redirects to `'missions'` after 1.8s) | `ProjectSuperviseurView.tsx:395-469` |
| Missions CSV Export | Export | `LOCAL-ONLY` (`downloadCsvSafe`) | `ProjectSuperviseurView.tsx:471-489` |

---

## 13. Observations (Evaluation Only)
- **O-PMSP-01 (`initialTab` Locks `BeadTabs` Cascade, `CONFLICT`):** `L200-207` cascades `attendance` -> `staffing` -> `expense` -> `missions` using `|| initialTab === X`. From `pm_sup_attendance` (`initialTab="attendance"`), **every other tab (`missions`, `staffing`, `expense`) is unreachable**; from `pm_sup_staffing`, `'missions'` & `'expense'` are unreachable; from `pm_sup_expenses`, `'missions'` is unreachable (even `setActiveTab('missions')` after expense submit at `L467` stays trapped on `'expense'`) (`CONFIRMED`).
- **O-PMSP-02 (Locked Attendance Primary CTA Becomes a No-Op Link Back to Attendance):** At `L975-993`, when `activeTab === 'attendance'` AND `isMissionLocked === true`, `primaryAction` falls back to `'Live Roll Call'` calling `setActiveTab('attendance')` — clicking it while already viewing `'attendance'` does nothing (`CONFIRMED`).
- **O-PMSP-03 (No Mission Selector on Emergency Expense Tab & Hardcoded Non-Fiscal Flag):** The Emergency Expense form (`L1584-1702`) binds `projectId`/`missionId` to `selectedMission` (`L447-450`), which can only be changed inside the `'attendance'` tab (`L1279`) or by clicking `'Pointer'` inside `'missions'`; entering via `pm_sup_expenses` silently charges `pmMissions[0]` without displaying or letting the user verify which mission is targeted. It also hardcodes `hasFiscalInvoice: false` even if a PDF/photo invoice is uploaded (`L458`) (`CONFIRMED`).
- **O-PMSP-04 (Static 4-Wilaya Filter & Read-Only Simulator/Staffing Directory):** Wilaya filters (`L1130-1134, L1729-1734`) only offer codes `16, 31, 25, 19`; the `MobilePhoneSimulator` modal (`L1955-2002`) has no check-in buttons (pure display); and `staffing` tab (`L1484-1582`) displays talents with no mission assignment action (`CONFIRMED`).
