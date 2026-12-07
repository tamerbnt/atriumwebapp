# Screen Sheet — `education_cohort`: Tuition, Installments, Receipts & Contracts (`finance`)

## 1. Header
- **Category:** `education_cohort` (`CONFIRMED`: `src/components/screens/education/EducationFinanceView.tsx`).
- **Roles:** Allowed on `'finance'` for `owner`, `scolarite_caisse`, `campus_director`, `hq_registrar_finance` (`isReadOnlyAuditor: true`). Excluded for `instructor` and `pedagogical_coordinator`.
- **Files:** `src/components/screens/education/EducationFinanceView.tsx` (`1715L`; `35` direct AST interactive nodes).
- **What It Is For (1 line):** Academy tuition billing, installment collection, SMS/WhatsApp arrears dunning, sibling/scholarship discount & refund rules, legal enrollment contracts, 80mm thermal receipts (PNG/SVG/Share/Print), and unified 6.1 invoice issuance.

---

## 2–3. Layout & Settings Check
- `ScreenHeaderBar` (`Dispatch Dunning Reminders`, `Print Ledger`) + `ScreenKpiBanner` + `ScreenCollectionToolbar` + `UniversalDataCollection` + `KineticFloatingBulkBar` (`Mark Installment Paid`, `Send SMS Reminder`) + `KineticSlideOverInspector` + Payment Modal + Thermal Receipt Modal + Discount/Refund Modal + Contract Print/Sign Modal.
- **Settings Audit (`CONFIRMED`):** Despite Settings exposing `registrationFeeDzd` (`2500` DZD, `SettingsBusinessFiscalTab.tsx:1510`), `EducationFinanceView.tsx` never reads `categorySettings.registrationFeeDzd`.

---

## 4. Controls (`35` Direct AST Interactive Nodes)
- **Row/Header/Bulk (`L678-810`):** `L678` Row Log Payment, `L691` Row Reçu, `L753` Header `edu_btn_dunning_dispatch` (`dispatchEducationDunningReminders`, `REAL`), `L762` Print Ledger (`window.print()`, `Print`), `L793` Deselect All, `L800` Bulk `'Encaisser Versement'`, `L810` Bulk `'Envoyer Rappel SMS'`.
- **Inspector (`L1099`):** `edu_btn_log_payment` (`UI-ONLY` opens Payment modal).
- **Payment Modal (`L1181-1274`):** `L1181` Close, `L1189` `<form>` (`handleConfirmPayment` -> `recordTuitionPayment`, `REAL`), `L1211` Installment quick-pick buttons, `L1236` Amount (`number`), `L1250` Method (`LabelSelect`), `L1266` Cancel, `L1274` Save Payment.
- **Receipt Modal (`L1303-1412`):** `L1303` Close, `L1365` PNG, `L1384` SVG, `L1403` Share, `L1412` Print 80mm (`window.print()`).
- **Discount / Refund Modal (`L1460-1579`):** `L1460` Close, `L1468` `<form>` (`handleSaveDiscountOrRefund` -> `applyEnrollmentDiscountOrRefund`, `REAL`), `L1472` Discount Type, `L1488` Sibling Discount (DZD), `L1499` Scholarship (DZD), `L1512` Additional Discount (DZD), `L1523` Tuition Refund (DZD), `L1536` Reason/Note, `L1576` Cancel, `L1579` Save.
- **Contract Modal (`L1617-1685`):** `L1617` Close, `L1628` Signer Name, `L1639` Issue 6.1 Invoice (`createEnrollmentUnifiedInvoice`, `REAL`), `L1649` Print Contract (`Print`), `L1685` Sign Contract (`signEduEnrollmentContract`, `REAL`).

---

## 13. Observations
- **O-EDU-FIN-01 (No `isReadOnlyAuditor` Guard for `hq_registrar_finance`):** Zero role checks exist inside `EducationFinanceView`, allowing read-only `hq_registrar_finance` auditors to collect tuition payments, apply discounts/refunds, trigger dunning, and sign enrollment contracts (`CONFLICT` with `roleCatalog.ts:861`).
- **O-EDU-FIN-02 (Hardcoded `DZD` & `registrationFeeDzd` Unused):** Financial forms hardcode `DZD` (`8` sites) and do not consume `categorySettings.registrationFeeDzd`.
