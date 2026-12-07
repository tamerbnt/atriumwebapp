# Screen Sheet — `medical_clinic`: Dashboard (`dashboard`)

## 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`) for `medecin_chef`, `secretaire_medicale`, `doctor`, `cadre_sante`, `branch_medical_director`. Blocked for `infirmier`, `caisse_facturation`, `dpo_compliance_officer`.
- **Route / Screen Key:** `'dashboard'` (`App.tsx:1568-1569`).
- **File:** `src/components/screens/medical/MedicalDashboardView.tsx` (`394L`; `3` direct AST interactive nodes) + embeds `MedicalPatientModal`, `MedicalConsultationModal`, `MedicalWaitingRoomTvModal`.
- **What It Is For (1 line):** Clinical operations Bento dashboard monitoring consultation fee revenue, waiting queue vs low consumables KPI, hourly patient inflow heatmap, 5-axis Clinical/CHIFA radar, practitioner room timeline, NGAP donut, and patient care funnel.

---

## 3. Layout & Data Shown
1. **`DashboardBentoFrame` (`L136-374`) & `DashboardHeader` (`L146-176`):** `3` header buttons: `Écran TV` / `Waiting TV` (`L149`), `Patient` (`L157`), `Consultation` (`L166`).
2. **Pod 1 (`kpis`, `equal` 2-col, `L178-239`):**
   - `KpiSparkCard`: `Consultation Revenue` (`currency="DZD"` hardcoded at `L196`, full timeframe filter).
   - `KpiMetricInverseCard`: Toggles between `Waiting Queue` and `Low Consumables` (`queueOptions`, `L207-237`).
3. **Pod 2 (`schedule`, `split75`, `L241-322`):**
   - `HourlyHeatmap` (`Patient Inflow Heatmap`)
   - `RadarBalanceChart` (`Clinical & CHIFA Balance`, `unit="%"`)
   - `ResourceTimeline` (`Practitioner Schedule`, `nowHour={11}` hardcoded at `L311`, `shiftOptions` filter)
4. **Pod 3 (`pipeline`, `equal` 2-col, `L324-373`):**
   - `DonutChart` (`Acts & Specialties` by NGAP code)
   - `ConversionFunnel` (`Care Pipeline`)
- **Computation:** `selectMedicalDashboard(...)` (`src/utils/dashboardSelectors/specializedVerticals.ts`) on live `useMedicalData()` arrays (`practitioners`, `consultations`, `appointments`, `chifaClaims`, `consumables`, `labRecords`).

---

## 4–12. Controls, Modals, States, Role Differences & Findings
- **Interactive Controls (`3` AST nodes — `MED-DSH-001`..`MED-DSH-003`):**
  - `L149` `Waiting TV` -> opens `MedicalWaitingRoomTvModal` (`UI state / UI-ONLY`).
  - `L157` `Patient` -> opens `MedicalPatientModal` (saves via `addPatient` -> `REAL`).
  - `L166` `Consultation` -> opens `MedicalConsultationModal` (saves via `addConsultation` -> `REAL`).
- **Role Differences (`CONFLICT`):** Zero role checks inside `MedicalDashboardView.tsx`. `cadre_sante` (who has `'dashboard'` access, NO `'members'` patient access) and `secretaire_medicale` both see and can submit `+ Patient` (`addPatient`) and `+ Consultation` (`addConsultation`), including vitals & diagnosis fields (`MedicalConsultationModal`).
- **Hardcoding (`CONFIRMED`):** `currency="DZD"` (`L196`) and `nowHour={11}` (`L311`).

---

## 13. Observations (Evaluation Only)
- **O-MED-DSH-01 (Hardcoded `DZD` & `nowHour={11}`, Plus Unchecked Quick-Create CTAs):** `MedicalDashboardView.tsx` hardcodes `currency="DZD"` (`L196`) and timeline marker `nowHour={11}` (`L311`), and renders `+ Patient` and `+ Consultation` modals for all allowed dashboard roles including `cadre_sante` (`CONFLICT` with `roleCatalog.ts`).
