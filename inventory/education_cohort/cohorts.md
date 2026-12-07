# Screen Sheet — `education_cohort`: Cohorts & Curriculum (`shop`)

## 1. Header
- **Category:** `education_cohort` (`CONFIRMED`: `src/components/screens/education/EducationCohortsView.tsx`).
- **Roles:** Allowed on `'shop'` for `owner`, `instructor`, `pedagogical_coordinator`, `campus_director` (plus `'staff'`). Excluded for `scolarite_caisse` and `hq_registrar_finance`.
- **Files:** `src/components/screens/education/EducationCohortsView.tsx` (`1281L`; `20` direct AST interactive nodes).
- **What It Is For (1 line):** Cohort / class group & curriculum manager supporting syllabus milestone completion checkboxes, teacher & room assignments, trade mode tags (Academic / Tutoring / Auto-École / K-12 / Languages), grading scale (`/20` vs `/100`), capacity/waitlist settings, and CSV export.

---

## 2–4. Layout, Data & Controls (`20` Direct AST Interactive Nodes)
- **Cohort Inspector (`L886, L1044`):** Syllabus milestone toggle (`L886`, `updateEduCohort`, `REAL`) and `'Mark Cohort Completed'` (`L1044`, `updateEduCohort`, `REAL`).
- **Add/Edit Cohort Modal (`L1073-1267`):** `L1073` Close, `L1082` `<form>` (`handleCreateCohort` -> `addEduCohort`, `addEduCourse`, `addEduClassroom`, `REAL`), `L1084` Course selector, `L1096` New Course Title, `L1108` Cohort Code, `L1120` Instructor selector, `L1132` Classroom selector, `L1144` New Classroom Name, `L1157` Start Date, `L1168` End Date, `L1181` Tuition Fee, `L1192` Max Students, `L1205` Grade Scale (`/20` | `/100`), `L1218` Trade Mode selector, `L1242` Waitlist Enabled (`LiveSwitch`), `L1248` Schedule Summary, `L1259` Cancel, `L1267` Save Cohort.

---

## 5–13. Observations
- **O-EDU-COH-01 (Missing `instructor` Guard & Disconnected Passing Grade):** Zero role gating inside `EducationCohortsView` (so `instructor` can create/edit/delete cohorts and override tuition fees). Furthermore, cohort `gradeScale` selects `/20` vs `/100`, while `categorySettings.passingGradeOutOf20` (`SettingsBusinessFiscalTab.tsx:1520`) is never referenced (`CONFIRMED`).
