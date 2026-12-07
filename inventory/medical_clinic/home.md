# Screen Sheet — `medical_clinic`: Home (`home`)

## 1. Header
- **Category:** `medical_clinic` (`CONFIRMED`: `src/components/screens/home/ClinicalWorkshopHomeViews.tsx:59-340`).
- **Roles:** All `8` roles defined in `MEDICAL_ROLES` (`src/utils/roleCatalog.ts:1070-1188`): `medecin_chef`, `secretaire_medicale`, `infirmier`, `doctor`, `cadre_sante`, `caisse_facturation`, `branch_medical_director`, `dpo_compliance_officer`.
- **Route / Screen Key:** `home` (`App.tsx:1345`).
- **Files:** `src/components/screens/home/ClinicalWorkshopHomeViews.tsx` (`MedicalHomeView`, `L59-340`), `src/components/screens/home/homeActivityAdapters.ts` (`buildMedicalHistorique`), `src/components/screens/medical/medicalData.ts` (`useMedicalData`).
- **What It Is For (1 line):** Clinical triage & reception landing dashboard showing live emergency alerts, waiting queue size, today's doctor agenda, patient DMP dossiers, prescriptions/certificates, and Chifa billing summary.

---

## 2. Layout
1. **`HomeShell` (`L197-338`):** `roleKey={role}`, `quickActions` (`3` buttons), `dashboardTarget="dashboard"`, `testId="home-medical"`.
2. **`HomeHeroRow` (`CATEGORY_HOME_RATIO.medical_clinic`, `L203-260`):**
   - **Hero Anchor Card:** Eyebrow (`MEDICAL CLINIC`), dynamic headline (`isEmergencyAlarmActive` -> `EMERGENCY ALERT`, else `waitingCount > 0` -> `N IN QUEUE`, else `appointments.length` -> `N BOOKINGS`, else `patients.length` -> `N PATIENT FILES`, else `CLINIC READY`), `3` stat pills (`Waiting`, `Appointments`, `Patients` or `Chifa claims`), CTA targets `'dashboard'`.
   - **Priority Preview Card (`med-agenda`):** `Doctor Agenda` (`appointments.slice(0, 4)`), CTA targets `'agenda'`.
3. **`HomeOperationalRow` (`L262-329`):** Renders `4` operational preview cards unconditionally for every role:
   - `med-queue`: `Queue & Consultations` (`consultations.slice(0, 4)`) -> targets `'scheduler'`.
   - `med-patients`: `Patient Records` (`patients.slice(0, 4)`) -> targets `'members'`.
   - `med-prescriptions`: `Prescriptions & Lab` (`prescriptions.slice(0, 3)` + `certificates.length` subtitle) -> targets `'shop'`.
   - `med-billing`: `Chifa & Clinic Cashier` (`chifaClaims.slice(0, 3)`) -> targets `'finance'`.
4. **`HomeLiveHistoryPod` (`L331`):** `buildMedicalHistorique(...)`.
5. **`HomeSetupPod` (`L333-336`):** Passes `setupOverrides={{ medicalConsultations: consultations }}`.

---

## 3. Data Shown & Computed Values
- **Selectors (`L60-78`):** `activeMedicalRole` (defaults `'medecin_chef'`), `currency` (`businessConfig.currency || 'DZD'`), `branchName`, `useMedicalData()` (`practitioners`, `patients`, `consultations`, `appointments`, `prescriptions`, `certificates`, `chifaClaims`, `consumables`, `isEmergencyAlarmActive`).
- **Computations (`L80-175`):** Counts `waitingCount` (`InWaitingQueue | TriageNurse | InConsultation`) and `lowConsumablesCount` (`currentStock <= minStockAlert`). Real Zustand/medicalData state (backed by initial static clinic datasets).

---

## 4–12. Controls, States, Role Differences, Vocabulary & Effect Trace
- `0` direct JSX interactive controls inside `MedicalHomeView`; all `3` quick actions (`'scheduler'`, `'agenda'`, `'shop'`) and `6` card/anchor CTAs call `setScreenAction(...)` (`Navigation / UI-ONLY`).
- **Role Differences (`CONFLICT`):** `MedicalHomeView` contains **zero role checks** beyond forwarding `roleKey={role}` to `HomeShell`/`HomeSetupPod`. Every medical role sees the identical quick actions and preview cards, exposing blocked routes defined in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`):
  - `dpo_compliance_officer` (`allowedScreens: ['home', 'history', 'settings', 'bi_reports', 'preferences']`) is shown blocked Hero `'dashboard'`, Quick Actions `'scheduler'`, `'agenda'`, `'shop'`, and Operational cards `'scheduler'`, `'agenda'`, `'members'`, `'shop'`, `'finance'`.
  - `infirmier` (`allowedScreens` excludes `dashboard`, `shop`, `finance`) receives `'dashboard'`, `'shop'`, and `'finance'` cards.
  - `secretaire_medicale` (excludes `'shop'`) receives `'shop'` Quick Action (`med-rx`) and card (`med-prescriptions`).
  - `cadre_sante` (excludes `'members'`, `'shop'`, `'finance'`) receives all `3` blocked cards.
  - `caisse_facturation` (excludes `'dashboard'`, `'shop'`) receives Hero `'dashboard'` and `'shop'` Quick Action/card.
- **Vocabulary:** Trilingual `l3(language, fr, en, ar)`, plus `24h` string `'med.'` in `rxRows` trailing count (`L145`).

---

## 13. Observations (Evaluation Only)
- **O-MED-HOM-01 (Unconditional Clinical Home Layout Exposes Blocked Routes to `5/8` Medical Roles):** `MedicalHomeView` (`ClinicalWorkshopHomeViews.tsx:59-340`) performs zero role branching, exposing forbidden destinations—including clinical consultations, DMP patients, prescriptions, and Chifa billing—to `dpo_compliance_officer`, `infirmier`, `secretaire_medicale`, `cadre_sante`, and `caisse_facturation` (`CONFLICT` with `roleCatalog.ts:1070-1188`).
