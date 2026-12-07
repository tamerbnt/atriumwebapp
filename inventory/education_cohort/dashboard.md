# Screen Sheet — `education_cohort`: Executive Dashboard & Roll Call Kiosk (`dashboard`, `analytics` on `'staff'`)

## PART A — Executive Dashboard (`EducationDashboardView.tsx`)

### 1. Header
- **Category & Roles:** `education_cohort`; allowed on `'dashboard'` for `owner`, `instructor`, `pedagogical_coordinator`, `campus_director`, `hq_registrar_finance` (excluded for `scolarite_caisse`).
- **Route & File:** `dashboard` (`App.tsx:1515`); `src/components/screens/education/EducationDashboardView.tsx` (`386L`; `2` AST interactive nodes) + `selectEducationDashboard` (`coreVerticals.ts`).

### 2–3. Layout & Data Shown
- **Header (`L162-185`):** `'Students'` button (`setScreen('members')`, `L165`) and optional `'Roll Call'` button (`setSelectedSessionForRollCall(nextSessionId)`, `L174`, opening `<RollCallModal />`).
- **Pod 1 (`KPIs`, `L187-241`):** `KpiSparkCard` (`Tuition Collected`, hardcoded `DZD`, `L194-196, 205`) + `KpiMetricInverseCard` (`Absence Rate`, `%`).
- **Pod 2 (`Cohorts`, `L243-295`):** `StackedBarChart` (`Attendance by Cohort`: Present/Late/Absent) + `BulletChart` (`Cohort Capacity Fill`).
- **Pod 3 (`Academics`, `L297-376`):** `HistogramChart` (`Grade Distribution /20`), `CohortHeatmap` (`Cohort Attendance Rate %`), `ConversionFunnel` (`Admissions to Certification`).

### 4. Controls (`2` Direct AST Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L165` | `'Students'` / `'Étudiants'` | `AtriumButton` | Always | Calls `setScreen('members')` (`Navigation`). |
| 2 | `L174` | `'Roll Call'` / `'Appel séance'` | `AtriumButton` | When `eduSessions[0]` exists | Opens `RollCallModal` (`UI-ONLY` until saved). |

---

## PART B — Academy Roll Call Kiosk (`AcademyRollCallKiosk.tsx`)

### 1. Header & Access
- **File:** `src/components/screens/education/AcademyRollCallKiosk.tsx` (`909L`; `18` AST interactive nodes).
- **Routing Conflict (`App.tsx:1498-1502`):** Rendered on `'dashboard'` and `'analytics'` **only** when `activeEducationRole === 'staff'`. Users with `roleCatalog.ts` role `'instructor'` receive `EducationDashboardView` and `EducationAttendanceView` instead (`CONFLICT`).

### 4. Controls (`18` Direct AST Interactive Nodes)
1. `L399` (`FilterSelect`): Session selector (`setSelectedSessionId`).
2. `L410` (`button`): `'Déverrouiller (PIN)'` -> opens `PinVerificationModal` (`isSessionLocked` unlock flow).
3. `L527` (`button`): `'Tout Marquer Présent (1-Tap)'` (`disabled={isSessionLocked}`) -> marks all cohort students `present` (`batchRecordAttendance` `REAL`).
4. `L552` (`input:text`): Search by student name/phone (`UI-ONLY`).
5. `L561` (`button`): `'Scanner Badge Étudiant QR / NFC'` -> opens QR/NFC scanner modal (`isRollCallScannerOpen`, `UI-ONLY`).
6–9. `L625, 641, 657, 673` (`button` ×4, `disabled={isSessionLocked}`): Per-student 1-tap attendance buttons (`Présent`, `Absent`, `En retard`, `Excusé`) calling `batchRecordAttendance` (`REAL`).
10. `L698` (`button`): `"Avis d'absence"` -> opens WhatsApp guardian alert modal (`UI-ONLY`).
11–12. `L735, 758` (`input:text` ×2, `disabled={isSessionLocked}`): Pedagogy topic & homework notes inputs (`pedagogyTopic`, `homeworkNotes`).
13–14. `L820, 828` (`Button` ×2): Guardian WhatsApp alert modal `Cancel` / `'Envoyer WhatsApp'` (opens external `wa.me` link).
15–18. `L875` (`form`), `L877` (`input:text` unlock reason), `L887` (`Annuler`), `L890` (`Déverrouiller`) -> calls `unlockEduSessionAttendance` (`REAL`).

---

## 13. Observations (`dashboard` & `kiosk`)
- **O-EDU-DSH-01 (Unreachable Kiosk for `'instructor'` & Un-Gated Actions for `hq_registrar_finance`):** `App.tsx:1498` restricts `AcademyRollCallKiosk` to `'staff'`, leaving `'instructor'` on the executive BI dashboard, while `EducationDashboardView` exposes `'Roll Call'` (`RollCallModal` writes attendance) to read-only `hq_registrar_finance` (`CONFIRMED`).
- **O-EDU-DSH-02 (Hardcoded `DZD` & `isRtl`-Only Ternaries in Kiosk):** `EducationDashboardView.tsx:194-196, 205` hardcodes `DZD`; `AcademyRollCallKiosk.tsx` uses `isRtl ? ar : fr` across `L410-890`, displaying French labels in English mode.
