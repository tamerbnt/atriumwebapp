# Screen Sheet — `medical_clinic`: Clinic Billing, Chifa & Consumables (`finance`)

## 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`) for `medecin_chef`, `secretaire_medicale`, `doctor`, `caisse_facturation`, `branch_medical_director`. Blocked for `infirmier`, `cadre_sante`, `dpo_compliance_officer`.
- **Route / Screen Key:** `'finance'` (`App.tsx:1580-1581`).
- **File:** `src/components/screens/medical/MedicalBillingView.tsx` (`2,150+L`; `17` direct AST interactive nodes).
- **What It Is For (1 line):** Integrated polyclinic financial workspace handling patient consultation fee checkout (NGAP / Tiers-Payant splits), Chifa/CNAS electronic claim bordereaux transmission & settlement, practitioner fee retrocessions/payouts, end-of-day cash closure (`Clôture de Caisse`), and FEFO medical consumables lot inventory.

---

## 2. Layout & Multi-Tab Structure
- **Tab Switcher (`L713`, `billingMainTab`):** Custom tab buttons spanning Patient Billing / Consultation Receipts, `Bordereaux CNAS / Chifa`, `Rétrocessions Praticiens`, `Clôture de Caisse`, and `Stock Consommables FEFO`.
1. **Billing Tab (`L733-925`):** `ScreenKpiBanner` + `ScreenCollectionToolbar` (CSV `medical_billing_YYYY-MM-DD.csv`) + `UniversalDataCollection` of consultations (`Total Fee DZD`, `Copay DZD`, `Chifa Share DZD`).
2. **CNAS / Chifa Tab (`L926-1385`):** Preview/PDF Export (`Exporter PDF CNAS` `L939`), `Télétransmettre à la CNAS` (`L976` -> `transmitChifaBordereau`), bordereau cards with `Encaisser Virement CNAS` (`L1076` -> `settleChifaBordereau`), `UniversalDataCollection` of claims + `bordereau_cnas_YYYY-MM-DD.csv` (`L1122`).
3. **Practitioner Retrocessions Tab (`L1392-1501`):** CSV Export (`Bordereau Comptable CSV`, `L1400`) + practitioner rows with `Émettre Règlement` (`L1472` -> `issueDoctorPayout`, disabled when `!canIssue`).
4. **Daily Cash Closure Tab (`L1502-1670`):** Summary totals (Cash, BaridiMob, Card, Chifa Vouchers in centimes->DZD), `Espèces Comptées Physiquement (DZD)` (`L1556`), variance calculation, `Observations et Justificatifs` (`L1590`), `Valider & Signer la Clôture de Caisse` (`L1601` -> `addDailyClosure`).
5. **Consumables FEFO Stock Tab (`L1671-1859`):** Per-item lot number (`L1786`), expiry date (`L1796`), `Déduire selon priorité FEFO` (`L1820` -> `depleteConsumable(code, 1)`), `+50 Réappro` (`L1833` -> `restockConsumable(code, 50, ...)`).
6. **Inspector (`L1872-2120`):** Payment method pills (`L1982`), `Encaisser via ${paymentMethod}` (`L2001` -> `markConsultationPaid`), `Imprimer quittance patient` (`L2052`), Pin/Unpin (`L2058`), `EntityAttachmentsPod` (`entityType="medical_patient"`, `L2066`), and Receipt Print Modal (`PrintSheetModal`).

---

## 3–12. Data, Settings Disconnect, Currency Hardcoding & RBAC
- **Interactive Controls (`17` AST nodes — `MED-BIL-001`..`MED-BIL-017`).**
- **Settings Disconnect (`CONFIRMED`):**
  - `categorySettings.cnasChifaEnabled` (`SettingsBusinessFiscalTab.tsx:1609`) is **NEVER checked** in `MedicalBillingView.tsx` or `MedicalPatientsView.tsx`. Even when `cnasChifaEnabled === false`, the CNAS/Chifa bordereau tab, Chifa columns, and 100% ALD splits render identically.
- **Hardcoded Currency (`50` occurrences) & Hardcoded French (`64` AST strings):** `MedicalBillingView.tsx` calls `formatMoney(..., 'DZD')` across KPI cards, tables, Chifa claims, practitioner payouts, daily cash reconciliation (`DZD` suffix at `L1561, 1579, 1653`), and printable patient receipts (`L2114-2116`), ignoring `businessConfig.currency`. Virtually all button and form labels are French-only.
- **RBAC:** `MedicalBillingView` does not inspect `activeMedicalRole` (`secretaire_medicale` can issue practitioner payouts and sign daily closures; no read-only guard exists).

---

## 13. Observations (Evaluation Only)
- **O-MED-BIL-01 (`cnasChifaEnabled` Disconnected & `50` Hardcoded `'DZD'` Strings):** `MedicalBillingView.tsx` never checks `categorySettings.cnasChifaEnabled`, always displaying Chifa/CNAS claim transmission tabs, and hardcodes `'DZD'` (`50` references) instead of reading `businessConfig.currency` (`CONFIRMED`).
- **O-MED-BIL-02 (Unscoped Financial Actions Across Clinic Billing Roles):** `secretaire_medicale` and `doctor` receive unrestricted access to `issueDoctorPayout`, `settleChifaBordereau`, `addDailyClosure`, and FEFO stock deductions (`CONFIRMED`).
