# Screen Sheet — `medical_clinic`: Doctors Agenda (`agenda`)

## 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`) for `medecin_chef`, `secretaire_medicale`, `infirmier`, `doctor`, `cadre_sante`, `caisse_facturation`, `branch_medical_director`. Blocked for `dpo_compliance_officer`.
- **Route / Screen Key:** `'agenda'` (`App.tsx:1572-1573`), also embedded inside `MedicalQueueView` tab `'agenda'`.
- **Files:** `src/components/screens/medical/MedicalAgendaView.tsx` (`10` direct AST interactive nodes) + `src/components/screens/medical/MedicalAppointmentModal.tsx` (`15` direct AST interactive nodes).
- **What It Is For (1 line):** Multi-practitioner appointment matrix with selectable slot intervals, arrival/in-room/completion status stepping, and conflict-aware booking with emergency bypass override.

---

## 2–3. Layout & Data
- Top toolbar: Previous Day (`L562`), Date picker (`L574`), Next Day (`L581`), Slot interval buttons (`{interval} m` at `L596` — local state `slotIntervalMinutes`! Let's check exact defaults).
- Time-by-Practitioner calendar grid: Booked slot cells (`L885`, clickable to open `KineticSlideOverInspector`), inline quick-step status buttons (`Arrived` `L906`, `InRoom` `L916`, `Completed` `L926`), empty cell `+ Réserver` (`L939`).
- Slide-Over Inspector: `InspectorWideButton` (`L1122`) stepping status (`Arrived | InRoom | Completed | Cancelled`).
- `MedicalAppointmentModal.tsx` (`15` AST nodes — `MED-APT-001`..`MED-APT-015`): Close (`L147`), Form (`L149`), Doctor select (`L154`), Existing patient select (`L158`), Patient name (`L166`), Phone (`L167`), Date (`L170`), Start time (`L171`), Duration `LiveSegmentedControl` (`L175`), Reason (`L181`), Priority `Normal | Prioritaire` (`L187`), Emergency Over-booking switch (`L195`), Mandatory Clinical Bypass Reason (`L198`), Cancel (`L202`), Confirm (`L203`).

---

## 4–12. Controls, States, RBAC & Vocabulary
- **Interactive Controls:** `10` in `MedicalAgendaView.tsx` (`MED-AGD-001`..`MED-AGD-010`) + `15` in `MedicalAppointmentModal.tsx` (`MED-APT-001`..`MED-APT-015`).
- **Hardcoded French (`CONFIRMED`):** `MedicalAgendaView` (`7` AST hardcoded strings: `Marquer comme arrivé...`, `Faire entrer en consultation`, `Terminer consultation`, etc. + `'Jour précédent'`/`'Jour suivant'` fallback in EN mode) and `MedicalAppointmentModal` (`20` AST hardcoded strings: all labels, options, and submit CTA are French-only with zero EN or AR branching!).
- **RBAC:** Zero `activeMedicalRole` checks (`caisse_facturation` and `infirmier` have full booking/cancellation/bypass controls).

---

## 13. Observations (Evaluation Only)
- **O-MED-AGD-01 (French-Only Appointment Modal & Unlocalized Agenda Actions):** `MedicalAppointmentModal.tsx` (`20` hardcoded French strings) lacks both English and Arabic translations, while `MedicalAgendaView.tsx` lacks English translations (`isAr ? ar : fr` throughout) (`CONFIRMED`).
- **O-MED-AGD-02 (No Role Guarding on Booking/Cancellation/Bypass):** `MedicalAgendaView` and `MedicalAppointmentModal` perform no `activeMedicalRole` checks (`CONFLICT` with `roleCatalog.ts`).
