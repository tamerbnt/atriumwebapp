# Screen Sheet — `education_cohort`: Home (`home`)

## 1. Header
- **Category:** `education_cohort` (`CONFIRMED`: `src/components/screens/home/CoreServiceHomeViews.tsx:1430-1835`).
- **Roles:** All `6` roles in `EDUCATION_ROLES` (`roleCatalog.ts:777-869`): `owner`, `instructor`, `pedagogical_coordinator`, `scolarite_caisse`, `campus_director`, `hq_registrar_finance`, plus runtime sub-role `'staff'`.
- **Route / Screen Key:** `home` (`App.tsx:1345`).
- **Files:** `src/components/screens/home/CoreServiceHomeViews.tsx` (`EducationHomeView`, `L1430-1835`).
- **What It Is For (1 line):** Academy landing workspace summarizing live today's classes, student & cohort counts, admission leads, overdue tuition receivables, and instructor/director quick navigation.

---

## 2. Layout & 3. Data Shown
- **Hero Anchor Card:** Today's session count, cohort count, active student count, and primary CTA (`'analytics'` for staff, `'scheduler'` for others).
- **Priority Card:** Today's timetable sessions (`eduSessions`).
- **Operational Row (`isStaff` vs Executive):**
  - When `isStaff` (`role === 'staff'`): `HomeKioskCard` (`edu-rollcall-kiosk` -> `'analytics'`), `edu-students-staff` (`'members'`), `edu-cohorts-staff` (`'shop'`).
  - When `!isStaff`: `edu-sessions` (`'scheduler'`), `edu-students` (`'members'`), `edu-cohorts` (`'shop'`), `edu-admissions` (`'website'`), `edu-finance` (`'finance'`).
- **`HomeLiveHistoryPod` + `HomeSetupPod`:** Evaluates `eduStudents`, `eduCohorts`, `eduSessions`.

---

## 4–13. Controls, Role Differences & Observations
- **Role Differences (`CONFLICT` at `CoreServiceHomeViews.tsx:1540`):** `EducationHomeView` checks only `role === 'staff'` while `EDUCATION_ROLES` defines `'instructor'` (`roleCatalog.ts:799`) — **NOT** `'staff'`. Consequently:
  - `'instructor'` sees the full executive card set including forbidden `'finance'` and `'website'`, and skips `AcademyRollCallKiosk`.
  - `'scolarite_caisse'` (barred from `'shop'`, `'analytics'`, `'dashboard'`) sees `'shop'` (`edu-cohorts`) and `'dashboard'` links.
  - `'hq_registrar_finance'` (`isReadOnlyAuditor`, barred from `'scheduler'`, `'shop'`, `'website'`) receives `'scheduler'`, `'shop'`, and `'website'` cards.
- **O-EDU-HOM-01 (Role Key Mismatch `instructor` vs `'staff'`):** `CoreServiceHomeViews.tsx:1540`, `Sidebar.tsx:875`, and `App.tsx:1498` branch on `'staff'`, whereas `roleCatalog.ts:799` assigns `key: 'instructor'`.
