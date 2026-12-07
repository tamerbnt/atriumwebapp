# Screen Sheet — `education_cohort`: Timetable, Driving & K-12 Services (`scheduler`)

## 1. Header
- **Category:** `education_cohort` (`CONFIRMED`: `src/components/screens/education/EducationTimetableView.tsx`).
- **Roles:** Allowed on `'scheduler'` for `owner`, `instructor`, `pedagogical_coordinator`, `scolarite_caisse`, `campus_director` (excluded for `hq_registrar_finance`).
- **Files:**
  - `src/components/screens/education/EducationTimetableView.tsx` (`1882L`; `43` direct AST interactive nodes)
  - `src/components/screens/education/RollCallModal.tsx` (`353L`; `8` direct AST interactive nodes)
- **What It Is For (1 line):** Weekly cohort timetable with conflict detection (instructor/room/vehicle), Driving School practical/exam log & pass/fail tracker, K-12 canteen/bus daily check-in, printable attendance sheets, and roll-call modal.

---

## 2–3. Layout & Data Shown
- **Top `BeadTabs` (`L929`):** Switches `3` modes: `'timetable'` (`Emploi du temps`), `'driving'` (`Auto-École`), `'k12'` (`Cantine & Transport K-12`).
- **Selectors:** `eduSessions`, `eduCohorts`, `eduClassrooms`, `eduDrivingLogs`, `eduK12Services`, `eduStudents`, `staff`, `branches`.
- **Actions (`L230`):** `addEduSession`, `deleteEduSession`, `recordEduVacataireLog`, `addEduDrivingLog`, `updateEduDrivingLog`, `upsertEduK12Service`, `toggleK12ServiceCheckIn`.

---

## 4. Controls (`51` Direct AST Interactive Nodes Across 2 Files)

### 4A. `EducationTimetableView.tsx` (`43` Direct Interactive Nodes)
- `L835` (`button`): Calendar session block -> opens session `KineticSlideOverInspector`.
- `L929` (`BeadTabs`): Mode switcher (`timetable` | `driving` | `k12`).
- **Driving Mode (`L972-1159`):** `L972` `<form>` (`handleAddDrivingLog`), `L978` Student, `L988` Instructor, `L998` Log Kind (`driving_lesson` | `code_exam` | `driving_exam`), `L1015` Vehicle, `L1024` Plate/ID, `L1034` Date, `L1045` Start Time, `L1055` End Time, `L1067` Hours, `L1077` Exam Result (`pending` | `passed` | `failed`), `L1093` `'Save Driving Log'` (disabled on `drivingConflictPreview.hasConflict`), `L1152` `'Pass'` (`updateEduDrivingLog(..., 'passed')`), `L1159` `'Fail'` (`updateEduDrivingLog(..., 'failed')`).
- **K-12 Mode (`L1204-1309`):** `L1204` `<form>` (`handleSaveK12Service`), `L1210` Student, `L1220` Service Type (`canteen` | `transport`), `L1233` Plan Name, `L1243` Route or Diet, `L1253` Pickup Stop, `L1262` Monthly Fee (DZD), `L1273` `'Assign K-12 Service'`, `L1302` `'Checked In ✓'` toggle (`toggleK12ServiceCheckIn`), `L1309` `'Pause'/'Resume'` (`upsertEduK12Service`).
- **Session Inspector (`L1607-1618`):** `L1607` `"Lancer l'Appel des Présences"` -> opens `RollCallModal`; `L1618` `'Imprimer Feuille d’Émargement'` (`Print`).
- **Add Session Modal (`L1693-1852`):** `L1693` Close button, `L1701` `<form>` (`handleCreateSession`), `L1718` Cohort, `L1728` Instructor, `L1738` Classroom, `L1752` Date, `L1764` Start Time, `L1775` End Time, `L1789` Vehicle ID, `L1799` Vehicle Label, `L1819` `'Vacataire Auto Log'` (`LiveSwitch`), `L1826` Hourly Rate (DZD), `L1838` Module/Topic, `L1849` Cancel, `L1852` `'Add to Schedule'` (disabled on `sessionConflictPreview.hasConflict`).

### 4B. `RollCallModal.tsx` (`8` Direct Interactive Nodes)
- `L201` Close button, `L213` Cohort selector, `L234` Session selector, `L264` `'Mark All Present'` button, `L276` `<form>`, `L308` Per-student `LiveSegmentedControl` (`Present`/`Absent`/`Late`/`Excused`), `L331` Cancel button, `L339` Save Roll Call (`batchRecordAttendance`, `REAL`).

---

## 5–13. Observations
- **O-EDU-SCH-01 (Shared `'scheduler'` Exposes K-12 & Driving Mutations to Read-Restricted Sub-Roles):** `scolarite_caisse` and `instructor` both share `'scheduler'` with zero internal role gating inside `EducationTimetableView` (`CONFIRMED`).
- **O-EDU-SCH-02 (Hardcoded `DZD` & French Inspector Strings):** `25` hardcoded strings flagged in `cat_education.json` including `"Lancer l'Appel des Présences"` (`L1607`) and DZD fees (`L1262, L1826`).
