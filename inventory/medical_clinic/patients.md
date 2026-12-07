# Screen Sheet — `medical_clinic`: Patients DMP (`members`)

## 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`) for `medecin_chef`, `secretaire_medicale`, `infirmier`, `doctor`, `caisse_facturation`, `branch_medical_director`. Blocked for `cadre_sante` and `dpo_compliance_officer`.
- **Route / Screen Key:** `'members'` (`App.tsx:1574-1575`; Sidebar `Patients`).
- **Files:** `src/components/screens/medical/MedicalPatientsView.tsx` (`12` direct AST interactive nodes) + `MedicalPatientModal.tsx` (`18` AST nodes) + `MedicalLabViewerModal.tsx` (`12` AST nodes) + `MedicalConsultationModal.tsx`.
- **What It Is For (1 line):** Electronic patient medical dossier (`DMP`) registry tracking Algerian NIN, Chifa card, NSS, 100% ALD exemption, vitals telemetry history, lab biology panels, CRM smart passes, and consultation admissions.

---

## 2–3. Layout & Data
1. **`ScreenHeaderBar` + `ScreenKpiBanner` + `ScreenPod` (`ScreenCollectionToolbar` + `UniversalDataCollection` with `list`/`grid`/`calendar` view modes, Filter modal by Branch/Blood Group/Sensitive condition).**
2. **Slide-Over Inspector (`MedicalPatientsView`):** Patient summary, inline `+ Prendre de nouvelles constantes` vitals form (`Sys`, `Dia`, `Pouls`, `Poids`, `Glycémie`, `SpO₂` at `L1326-1429`), Biology Lab Records list (`L1504` clicking opens `MedicalLabViewerModal`, `L1536` `Nouveau Bilan Labo`), and `Nouvelle Consultation` shortcut (`L1576` opens `MedicalConsultationModal`).
3. **`MedicalPatientModal.tsx` (`18` AST nodes — `MED-PAT-001`..`MED-PAT-018`):** Full Name, Phone, NIN, Carte Chifa, NSS, Exonération 100% ALD switch (`L263`), DOB, Blood Group (`A+/A-/B+/B-/AB+/AB-/O+/O-`), Sex (`Male | Female | Other`), Allergies, Chronic Conditions, Emergency Contact/Phone, Clinical Notes (`L356`), Cancel, Save (`addPatient` / `updatePatient` -> `REAL`).
4. **`MedicalLabViewerModal.tsx` (`12` AST nodes — `MED-LAB-001`..`MED-LAB-012`):** `BeadTabs` (`list` | `create`), Biology table (`4` cols: `Paramètre | Valeur Mesurée | Intervalle Normal | Statut`, `L177-180`), and Creation form (`Type de Bilan`, `Médecin Prescripteur`, `Glycémie`, `Créatinine`, `HbA1c`, `CRP`, `Conclusion & Interprétation Clinique`, Cancel, Submit -> `addLabRecord`).

---

## 4–12. Controls, RBAC (`CONFIRMED` Conflict!) & Vocabulary
- **Interactive Controls:** `12` in `MedicalPatientsView.tsx` (`MED-PTV-001`..`MED-PTV-012`), `18` in `MedicalPatientModal.tsx` (`MED-PAT-001`..`MED-PAT-018`), `12` in `MedicalLabViewerModal.tsx` (`MED-LAB-001`..`MED-LAB-012`).
- **Clinical Secret / Role Conflicts (`CONFLICT`):**
  - `roleCatalog.ts:1098` states for `secretaire_medicale`: `Waiting room queue, CNAS intake & checkout (notes masked)` / `notes masquées`.
  - `roleCatalog.ts:1110` states for `infirmier`: `(no delete, no billing)`.
  - `roleCatalog.ts:1123` states for `doctor`: `(no delete)`.
  - In code, `MedicalPatientsView.tsx` imports **neither `activeMedicalRole` nor RBAC permissions**. `allergies`, `chronicConditions`, clinical `notes`, lab interpretations, and `deletePatient` are exposed identically to `medecin_chef`, `secretaire_medicale`, `infirmier`, `doctor`, and `caisse_facturation`.
- **Hardcoded Strings:** `MedicalPatientsView.tsx` (`12` HS), `MedicalPatientModal.tsx` (`21` HS, uses `language === 'ar' ? ar : fr` only), `MedicalLabViewerModal.tsx` (`20` HS, 100% French-only without AR/EN).

---

## 13. Observations (Evaluation Only)
- **O-MED-PAT-01 (`secretaire_medicale` Clinical Notes Masking & Role Delete Restrictions Unimplemented):** Despite explicit RBAC descriptions in `roleCatalog.ts:1098-1123` (`notes masked` for secretary, `no delete` for nurse/doctor), `MedicalPatientsView.tsx` and `MedicalPatientModal.tsx` never read `activeMedicalRole` (`CONFLICT`).
- **O-MED-PAT-02 (Lab Viewer Modal French-Only & EN Renders French Across Patient/Lab Forms):** `MedicalLabViewerModal.tsx` is French-only (`20` hardcoded strings), and `MedicalPatientModal.tsx` uses `language === 'ar' ? ar : fr` (`21` hardcoded strings), displaying French in English UI mode (`CONFIRMED`).
