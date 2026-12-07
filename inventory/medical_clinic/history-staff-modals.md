# Screen Sheet — `medical_clinic`: History (`history`), Staff (`staff`), & Modals Summary

## PART A — History (`history` / `MedicalHistoryView.tsx`)

### 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts`) for `medecin_chef`, `branch_medical_director`, `dpo_compliance_officer` (`settingsScope: 'law_18_07'`).
- **Route / File:** `'history'` (`App.tsx:1582-1583`); `src/components/screens/medical/MedicalHistoryView.tsx` (`344L`; `0` direct AST nodes — wraps `VerticalHistoryScaffold`).
- **What It Is For:** Consolidated clinical activity history merging `consultations`, `prescriptions`, and `chifaClaims` plus embedded `medical_clinic` undo history.

### 2–12. Layout, Data, Role Conflicts & Observations (`MedicalHistoryView`)
- **KPI Banner (`L210-236`):** `Consultations NGAP` toggle (`consultCount actes`), `Ordonnances & Chifa` toggle (`rxChifaCount dossiers`), `Honoraires Consultations` dark card (`revenueDzd` formatted with default `'DZD'` via `formatMoney(n)`).
- **Primary Header Action Conflict (`CONFLICT` at `L205-209`):** `primaryAction` CTA calls `setScreen('scheduler')` (`Queue`), which is **forbidden** for `dpo_compliance_officer` (`allowedScreens: ['home', 'history', 'settings', 'bi_reports', 'preferences']`, `roleCatalog.ts:1182`)!
- **Scope & DPO Gap:** `MedicalHistoryView` displays patient clinical consultations, prescriptions, and Chifa claims (`atrium-medical-history-YYYY-MM-DD.csv` at `L312-316` with header `'Amount DZD'`), yet omits `dailyClosures`, `doctorPayouts`, `labRecords`, `certificates`, and Law 18-07 patient read-access logs (`medicalData.ts` tracks writes, while Law 18-07 consent/DSR lives inside Settings).

---

## PART B — Staff (`staff` / `MedicalStaffView.tsx`)

- **Category & Roles:** `medical_clinic`; allowed for `medecin_chef`, `doctor`, `cadre_sante`, `branch_medical_director` (`roleCatalog.ts:1070-1188`).
- **Route / File:** `'staff'` (`App.tsx:1332`); `src/components/screens/medical/MedicalStaffView.tsx` (`151L`; `0` direct AST nodes — wraps `StandardStaffScreen`).
- **Columns (`L12-139`):**
  1. `Praticien & Médecin` (name + role + optional `medicalSpecialty` subtitle)
  2. `Statut Clinique` (live check-in today -> `In Consultation` / `Active` / `On Leave` / `Suspended` / `Terminated`)
  3. `N° Ordre des Médecins` (`orderRegistrationNumber` or `'En cours'`)
  4. `Habilitation Ordonnance` (`canPrescribe` -> `Agréé CNAS` vs `Non prescripteur`)
  5. `Téléphone` (`phoneNumber`)
- **Role Gap (`cadre_sante`):** `roleCatalog.ts:1131` notes `(payroll & notes redacted)` for `cadre_sante`, handled at the shared `StandardStaffScreen` level (`canViewPayroll` flag).

---

## PART C — Standalone Medical Modals Summary
1. **`MedicalConsultationModal.tsx` (`16` AST nodes — `MED-CON-001`..`016`):** Patient select, Doctor select, NGAP act selector (`applyNgapAndPatientSplit` auto-calculates 100% ALD copay = `0`), Urgency (`Normal | Prioritaire | Urgence`), Chief complaint, Vitals (`TA`, `Temp`, `Poids`, `Pouls`), Preliminary diagnosis, Fee (DA), Copay (DA), Cancel, Admit (`addConsultation`).
2. **`MedicalPatientModal.tsx` (`18` AST nodes — `MED-PAT-001`..`018`):** Civil identity, NIN, Chifa Card, NSS, `Exonération 100% ALD` toggle (`L263`), DOB, Blood group, Sex, Allergies, Chronic conditions, Emergency contact, Clinical notes.
3. **`MedicalAppointmentModal.tsx` (`15` AST nodes — `MED-APT-001`..`015`):** Doctor, Patient (existing or ad-hoc name/phone), Date, Time, Slot duration, Reason, Priority, Emergency over-booking toggle + mandatory bypass justification.
4. **`MedicalLabViewerModal.tsx` (`12` AST nodes — `MED-LAB-001`..`012`):** List/Create tabs (`BeadTabs`), 4-col Biology table, Prescriber, Glycémie/Créatinine/HbA1c/CRP inputs, Clinical interpretation, Save (`addLabRecord`).
5. **`MedicalOrdonnancePersonalizerModal.tsx` (`19` AST nodes — `MED-ORD-001`..`019`):** Per-practitioner letterhead & Caducée/stamp studio (`A4`/`A5`, `preprinted_paper`/`full_digital`, accent colors, legal footer, Print, Save).
6. **`MedicalWaitingRoomTvModal.tsx` (`5` AST nodes — `MED-TV-001`..`005`):** TV queue display with WebAudio chime enable/test, Emergency Medical Alarm toggle (`toggleEmergencyAlarm`), Fullscreen, Exit.

---

## Observations (Evaluation Only)
- **O-MED-HST-01 (`dpo_compliance_officer` Routed to Forbidden Queue & Narrow Ledger Scope):** `MedicalHistoryView.tsx:205-209` routes its primary header CTA unconditionally to `'scheduler'`, which is blocked for `dpo_compliance_officer` in `roleCatalog.ts:1182`, and hardcodes `'Amount DZD'` in CSV exports (`L314`) (`CONFLICT`).
