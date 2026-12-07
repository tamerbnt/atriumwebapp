# Screen Sheet — `education_cohort`: Attendance & Gradebook (`analytics`)

## 1. Header
- **Category:** `education_cohort` (`CONFIRMED`: `src/components/screens/education/EducationAttendanceView.tsx`).
- **Roles:** Allowed on `'analytics'` for `owner`, `instructor`, `pedagogical_coordinator`, `campus_director` (`App.tsx:1524`). Excluded for `scolarite_caisse` and `hq_registrar_finance`. (`activeEducationRole === 'staff'` renders `AcademyRollCallKiosk` on `'analytics'` instead).
- **Files:** `src/components/screens/education/EducationAttendanceView.tsx` (`1470L`; `18` AST interactive nodes) + `RollCallModal`.
- **What It Is For (1 line):** Two-tab academic tracker combining Roll Call Attendance (`attendance`) with Cohort Gradebook & Printable Report Cards (`grades`).

---

## 2–4. Layout, Data & Controls (`18` Direct AST Interactive Nodes)
- **Top `BeadTabs` (`L778`):** `'attendance'` vs `'grades'`.
- **Attendance Tab:** `L705` Row Roll Call button -> opens `RollCallModal`; `L867, 877, 887, 897` Bulk Bar actions (`Mark Present`, `Mark Late`, `Mark Absent`, `Deselect All` -> `batchRecordAttendance`, `REAL`).
- **Grades Tab & Inspector (`L1095-1445`):** `L1095` Row Record Grade, `L1111` Print Report Card (`openReportCardPrint`), `L1293` Inspector Record Grade, and Grade Modal (`L1367` Close, `L1376` `<form>` -> `recordEduGrade` `REAL`, `L1377` Student, `L1389` Assessment Title, `L1404` Score, `L1417` Max Score, `L1431` Teacher Remarks, `L1442` Cancel, `L1445` Save Grade).

---

## 13. Observations
- **O-EDU-ATT-01 (Missing Translation Key `edu_kpi_sessions_logged`):** Line `817` calls `t('edu_kpi_sessions_logged', language)`, which is absent from `en.json`, `fr.json`, and `ar.json` (`CONFIRMED`: `cat_education.json`).
- **O-EDU-ATT-02 (Hardcoded English Bulk Actions & Disconnected Passing Grade):** Bulk bar buttons `'Mark Present'`, `'Mark Late'`, `'Mark Absent'`, `'Deselect All'` (`L867-897`) are hardcoded English (`13` hardcoded strings total), and grade evaluation ignores `categorySettings.passingGradeOutOf20`.
