# Screen Sheet — `medical_clinic`: Waiting Queue & Triage (`scheduler`)

## 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`) for `medecin_chef`, `secretaire_medicale`, `infirmier`, `doctor`, `cadre_sante`, `caisse_facturation`, `branch_medical_director`. Blocked for `dpo_compliance_officer`.
- **Route / Screen Key:** `'scheduler'` (`App.tsx:1570-1571`; Sidebar label `Queue` / `Attente`).
- **Files:** `src/components/screens/medical/MedicalQueueView.tsx` (`9` direct AST interactive nodes) + `MedicalWaitingRoomTvModal.tsx` (`5` AST nodes) + `MedicalConsultationModal.tsx` (`16` AST nodes) + embedded `<MedicalAgendaView />` (when `activeSubView === 'agenda'`).
- **What It Is For (1 line):** Real-time patient triage and waiting room queue supporting live vitals inspection, call-to-room status transitions, quick cash collection, TV waiting display launch, and embedded clinic agenda tab.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L546`):** Action buttons: `Écran TV Salle d'Attente` (`L550`) + Primary `+ Admission Consultation` (`MedicalConsultationModal`).
2. **`BeadTabs` (`L568`):** `activeSubView`: `'queue' | 'agenda'` (calls `useGuideEnsureTab(['scheduler'], ['queue', 'agenda'], setActiveSubView)`, `L103`). When `'agenda'`, mounts `<MedicalAgendaView />`.
3. **`ScreenKpiBanner` (`L606`):** Queue counts (`En attente`, `En consultation`, `Terminé`, `Urgences`).
4. **`ScreenPod` (`L641-942`):**
   - Layout toggle `BeadTabs` (`L643`: `'collection' | 'visual_queue'`).
   - `ScreenCollectionToolbar` (`L662`: Search, Status/Branch/Urgency filter modal, List/Grid/Calendar view modes, CSV export `medical_queue_YYYY-MM-DD.csv`).
   - When `collection`: `UniversalDataCollection` (`L726`).
   - When `visual_queue`: Visual queue cards (`L847`, clickable to inspect) with inline button (`Appeler` / `Clôturer`, `L917`).
5. **Slide-Over Inspector (`L955-1200`):** Tabs including `fiche`, vitals, NGAP fee (`DZD` hardcoded at `L1135, 1140, 1145`), and `4` wide action buttons:
   - `Encaisser la consultation` (`L1162` -> `markConsultationPaid`)
   - `Faire entrer le patient` (`L1173` -> `handleStartExam`)
   - `Clôturer la consultation` (`L1181` -> `handleFinishExam`)
   - `Imprimer ticket d'attente` (`L1188` -> prints thermal/ticket preview)
6. **Modals:** `MedicalConsultationModal`, `MedicalWaitingRoomTvModal`, Print Ticket Modal.

---

## 3. Data & Persistence
- Reads `consultations`, `patients`, `practitioners` from `useMedicalData()`.
- **Settings Disconnect (`CONFIRMED`):** Neither `MedicalQueueView.tsx` nor `MedicalConsultationModal.tsx` nor `medicalData.ts` reads `categorySettings.queueTicketPrefix` (`'M-'`). `medicalData.ts` seeds `'T-101'..'T-104'` (`L352-467`).
- **CSV Export (`L299`):** `medical_queue_YYYY-MM-DD.csv` via `downloadCsvSafe`.

---

## 4–12. Controls, RBAC Gaps & Vocabulary
- **Direct Interactive Controls:** `9` in `MedicalQueueView.tsx` (`MED-QUE-001`..`MED-QUE-009`), `16` in `MedicalConsultationModal.tsx` (`MED-CON-001`..`MED-CON-016`), `5` in `MedicalWaitingRoomTvModal.tsx` (`MED-TV-001`..`MED-TV-005`).
- **`MedicalWaitingRoomTvModal.tsx` (`5` AST nodes):** Enable Chime Audio (`L185`), Test Chime (`L197`), Toggle Medical Emergency Alarm (`L213` -> `toggleEmergencyAlarm()`, `REAL`), Fullscreen (`L236`), Exit TV Mode (`L244`). Contains `30` hardcoded French strings.
- **RBAC Gaps (`CONFLICT`):**
  - `infirmier` (`description: 'no delete, no billing'`) has unobstructed access to `Encaisser la consultation` (`L1162`) and deletion actions (`MedicalQueueView` never checks `activeMedicalRole`).
  - `secretaire_medicale` (`'notes masked'`) sees `diagnosis` and `chiefComplaint` clinical fields unobstructed.
- **Hardcoding:** `MedicalQueueView.tsx` contains `25` hardcoded strings + `6` `formatMoney(..., 'DZD')` calls (`L509-1145`); `MedicalConsultationModal` contains `14` hardcoded strings (including `Tarif consultation (DA)`, `Ticket modérateur patient (DA)`). Missing EN mode in `isAr ? ar : fr` ternaries across Queue, Consultation Modal, and TV Modal.

---

## 13. Observations (Evaluation Only)
- **O-MED-QUE-01 (`queueTicketPrefix` Ignored & Duplicate Embedded Agenda Route):** `MedicalQueueView` and `medicalData.ts` never read `categorySettings.queueTicketPrefix` (`'M-'`), instead seeding `'T-101'..'T-104'`; additionally `'scheduler'` embeds `<MedicalAgendaView />` as a sub-tab duplicating the standalone `'agenda'` route (`CONFIRMED`).
- **O-MED-QUE-02 (Zero Role Enforcement & EN Mode Renders French):** Neither `MedicalQueueView`, `MedicalConsultationModal`, nor `MedicalWaitingRoomTvModal` inspects `activeMedicalRole`, and their `language === 'ar' ? ar : fr` expressions output French in English UI mode (`25 + 14 + 30` hardcoded strings) (`CONFLICT`).
