# Screen Sheet — `education_cohort`: Students, Guardians & Certificates (`members`)

## 1. Header
- **Category:** `education_cohort` (`CONFIRMED`: `src/components/screens/education/EducationStudentsView.tsx`).
- **Roles:** Allowed on `'members'` for all `6` roles (`owner`, `instructor`, `pedagogical_coordinator`, `scolarite_caisse`, `campus_director`, `hq_registrar_finance`, plus `'staff'`).
- **Files:**
  - `src/components/screens/education/EducationStudentsView.tsx` (`1987L`; `28` AST interactive nodes)
  - `src/components/screens/education/CertificateModal.tsx` (`578L`; `19` AST interactive nodes)
- **What It Is For (1 line):** Student directory & enrollment manager supporting minor/guardian dossiers, QR Smart Pass issuance, cohort transfers (with waitlist option), guardian SMS/WhatsApp notices, and diploma/certificate issuance with cryptographic QR & PNG/SVG/print export.

---

## 2–3. Layout & Data Shown
- `ScreenHeaderBar` + `ScreenKpiBanner` + `ScreenCollectionToolbar` + `UniversalDataCollection` + `KineticSlideOverInspector` (Overview, Academics, Parent Comms tabs) + Student Modal (`L1574-1765`) + Cohort Transfer Modal (`L1884-1949`) + `<CertificateModal />`.
- **Role Check (`L136`):** Only checks `const isStaff = activeEducationRole === 'staff'` (does NOT match `EDUCATION_ROLES` key `'instructor'`, nor `hq_registrar_finance.isReadOnlyAuditor`!).
- **Settings Audit (`CONFIRMED`):** `CertificateModal.tsx` does **NOT** check `categorySettings.passingGradeOutOf20` (`10`) or `categorySettings.minAttendancePercentForCertificate` (`80`) when issuing certificates; all checks are manual form fields.

---

## 4. Controls (`47` Direct AST Interactive Nodes Across 2 Files)

### 4A. `EducationStudentsView.tsx` (`28` Direct Interactive Nodes)
- **Inspector (`L1153-1358`):** `L1153` `t('edu_btn_log_payment')` (redirects to `'finance'`), `L1235` `t('edu_btn_issue_certificate')`, `L1298` Parent Channel (`portal`/`sms`/`whatsapp`), `L1312` Subject, `L1322` Message, `L1331` `'Send Notice'` (`sendEduParentCommunication`, `REAL`), `L1358` Comm item click (`markEduParentCommRead`, `REAL`).
- **Add/Edit Student Modal (`L1574-1765`):** `L1574` Close, `L1583` `<form>` (`handleSaveStudent` -> `addEduStudent`/`updateEduStudent` + optional `addEduEnrollment`, `REAL`), `L1584` Full Name, `L1597` Phone, `L1610` Email, `L1624` School Grade, `L1635` Status, `L1653` Initial Cohort, `L1686` Waitlist switch, `L1705` Is Minor switch, `L1714` Guardian Name, `L1725` Guardian Relation, `L1741` Guardian Phone, `L1757` Cancel, `L1765` Save Student.
- **Transfer Cohort Modal (`L1884-1949`):** `L1884` Close, `L1897` Target Cohort (`LabelSelect`), `L1917` Waitlist on transfer (`LiveSwitch`), `L1936` Reason (`LabelInput`), `L1946` Cancel, `L1949` Transfer Cohort (`transferStudentCohort`, `REAL`).

### 4B. `CertificateModal.tsx` (`19` Direct Interactive Nodes)
- `L228` Reissue (`handleReissue`, `REAL`), `L237` Revoke toggle, `L250` PNG download (`LOCAL-ONLY`), `L269` SVG download (`LOCAL-ONLY`), `L288` Share (`ShareArtifactModal`), `L296` Print (`window.print()`, `Print`), `L306` Close, `L323` Revocation Reason, `L334` Cancel Revoke, `L337` Confirm Revoke (`revokeEduCertificate`, `REAL`), `L345` Issue form (`L346` Recipient, `L362` Cohort, `L379` Average Grade, `L391` Honors, `L404` Signatory Name, `L413` Signatory Title, `L425` Cancel, `L428` Generate -> `issueEduCertificate`, `REAL`).

---

## 13. Observations
- **O-EDU-MEM-01 (`staff` Check Misses `'instructor'` & `hq_registrar_finance` Unblocked):** `EducationStudentsView.tsx:136` checks `activeEducationRole === 'staff'` (leaving `'instructor'` with full student delete/transfer/tuition-link controls, and `hq_registrar_finance` with unblocked write buttons despite `isReadOnlyAuditor: true`).
- **O-EDU-MEM-02 (Certificate Generation Ignores Passing Grade & Min Attendance Settings):** `CertificateModal.tsx` reads neither `passingGradeOutOf20` nor `minAttendancePercentForCertificate` before allowing certificate issuance.
