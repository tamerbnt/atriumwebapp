# Screen Sheet — `education_cohort`: History (`history`), Staff (`staff`), & `VacatairePayrollPanel`

## PART A — History (`history` / `EducationHistoryView.tsx`)

### 1. Header & Overview
- **Category & Roles:** `education_cohort`; allowed in `EDUCATION_ROLES` for `owner`, `campus_director`, and `hq_registrar_finance` (`roleCatalog.ts:793,851,865`).
- **File:** `src/components/screens/education/EducationHistoryView.tsx` (`339L`; `0` AST interactive nodes — wraps `VerticalHistoryScaffold`).

### 2–13. Data, Controls & Observations
- **Records Merged:** `eduSessions`, `eduEnrollments`, `eduAdmissions` (omits `eduGrades`, `eduAttendance`, `eduCertificates`, `eduVacataireLogs`, `eduDrivingLogs`, `eduK12Services`).
- **CSV Export:** `atrium-education-history-YYYY-MM-DD.csv` (`['Type', 'Title', 'Details', 'Amount DZD', 'Status', 'Date']` hardcoded English headers).
- **O-EDU-HST-01 (Auditor Header CTA Triggers Restricted Route):** Header primary button `'Timetable'` calls `setScreen('scheduler')`, which `hq_registrar_finance` (`allowedScreens: ['home','dashboard','members','finance','bi_reports','history','preferences']`) is barred from viewing (`AccessRestrictedView`) (`CONFLICT`). Footer caption `'School Ledger'` and badge `'séances'`/`'dossiers'` leak untranslated text.

---

## PART B — Staff (`staff` / `EducationStaffView.tsx`) & `VacatairePayrollPanel`

- **Category & Roles:** `education_cohort`; `owner`, `pedagogical_coordinator`, `campus_director` (`roleCatalog.ts:784,815,845`). Route `staff` (`App.tsx:1330`); `EducationStaffView.tsx` (`156L`; `0` direct AST nodes — wraps `StandardStaffScreen`).
- **Columns:** `Instructor / Teacher`, `Faculty Status`, `Contract / Status` (`Permanent (CDI)` / `Vacataire (CDD)` / `Vacataire Hours`), `Phone`.
- **Embedded `VacatairePayrollPanel.tsx` (`355L`; `12` direct AST interactive nodes):**
  1. `L143` `'Post to Payroll'` (`Button`) -> calls `postVacataireLogsToPayroll` (`REAL`).
  2. `L154` `'Log Vacataire Hours'` (`Button`) -> opens hours modal (`UI-ONLY`).
  3–12. Modal (`L247` Close, `L255` `<form>` -> `recordEduVacataireLog` `REAL`, `L256` Instructor select, `L267` Cohort select, `L281` Work Date, `L293` Hours Worked, `L306` Hourly Rate (DZD), `L319` Notes, `L342` Cancel, `L345` Save Hours [disabled when `staffList.length === 0`]).
