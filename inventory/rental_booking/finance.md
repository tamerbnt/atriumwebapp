# Screen Sheet — `rental_booking`: Security Deposits & Cash (`finance`)

## 1. Header
- **Category:** `rental_booking` (`CONFIRMED`: `src/App.tsx:1485-1486`).
- **Roles:** Allowed in `roleCatalog.ts`: `owner`, `booking_manager`, `caisse_compta`, `branch_manager` (`roleCatalog.ts:686-757`). *(Denied to `booking_agent`, `logistics_tech`, `fleet_auditor`.)*
- **Route / Screen Key:** `finance` (`CONFIRMED`: `src/App.tsx:1485`).
- **File:** `src/components/screens/venue/VenueFinanceView.tsx` (`1173L`, `9` AST interactive elements; mounts `KineticFilterModal`, `KineticSlideOverInspector`, `PrintSheetModal`).
- **How Reached:** Sidebar `'Finance'` (`Sidebar.tsx:856-860`), `VenueHomeView` `'Deposits & Cash'` card, or Command Palette (`finance`).
- **What It Is For (1 line):** Security deposit escrow ledger (`Held`, `Released`, `Deducted`) with damage deduction workflow, full release action, A4 caution receipt printing with duplicata tracking, CSV export, and read-only Unified Rental Invoicing & Payments summary pod.

---

## 2. Layout
Top-to-bottom within `ScreenShell`:
1. **`ScreenHeaderBar` (`L558-573`):** Title (`venue_fin_page_title`), CSV export button (`L562`). *(No `'Add Deposit'` header CTA — deposits are created via `BookingModal`.)*
2. **`ScreenKpiBanner` (`L575-612`):** `3` KPI cards (`emerald` Escrow Held, `terracotta` Released Total, `dark` Gross Rental Revenue + collected total).
3. **`ScreenPod` #1 (`L615-798`):** `ScreenCollectionToolbar` (search `venue_fin_search_ph`, status filter `Held | Released | Deducted`, Filter Modal toggle, `'List' | 'Grid'`, CSV Export) + `UniversalDataCollection` (`5` columns).
4. **`ScreenPod` #2 (`L800-860`):** Unified Documents & Payments summary pod (`unifiedDocuments` & `unifiedPayments` filtered by `sourceVertical === 'rental_booking'`, read-only display).
5. **Overlays:** `KineticFilterModal` (`L863`), `3`-tab `KineticSlideOverInspector` (`L875`), Deduct Deposit `KineticModalShell` (`L1061`), `PrintSheetModal` (`L1160`).

---

## 3. Data Shown
- **Store Selectors:** `securityDeposits`, `rentalBookings`, `unifiedDocuments`, `unifiedPayments`, `branches`, `currentBranch`, `currentBusiness`, `businessConfig`.
- **Escrow Table Columns (`L539`):** Renter & Space, Payment Method / Deduction Reason, Escrow Amount & Date, Status, Actions.
- **Unified Ledger Pod (`L800-860`):** Displays linked `unifiedDocuments` count & rows + `unifiedPayments` rows (`sourceVertical === 'rental_booking'`).

---

## 4. Controls
*(Reconciles `1:1` with `cat_rental.json`: `9` interactive nodes in `VenueFinanceView.tsx`.)*
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L562` | `AtriumButton` | `'Export CSV'` / `'Exporter CSV'` / `'تصدير CSV'` | Header action | `handleExportCautionCSV` |
| `L943` | `InspectorWideButton` | `'Ouvrir Dossier Dégradation'` / `'فتح ملف اقتطاع الأضرار'` | Inspector `caution`/`degradations` when `dep.status === 'Held'` | `() => handleOpenDeduct(dep)` -> opens Deduction modal |
| `L1043` | `InspectorWideButton` | `'Imprimer Reçu de Caution'` / `'طباعة وصل الوديعة'` | Inspector open | `handleOpenDepositReceipt(dep)` -> issues receipt & opens `PrintSheetModal` |
| `L1081` | `button` | `X` close icon | Deduction modal open | `() => setDeductionTarget(null)` |
| `L1089` | `form` | Deduct Deposit form | Deduction modal open | `handleConfirmDeduct` |
| `L1109` | `LabelInput:number` | `'Deduction Amount (DZD)'` / `'Montant à Retenir (DZD)'` | Deduction modal open | `setDeductionAmount` |
| `L1116` | `LabelInput` | `'Deduction / Repair Reason'` / `'Motif des Dégradations / Réparations'` | Deduction modal open | `setDeductionReason` |
| `L1148` | `AtriumButton` | `t('venue_action_cancel')` | Deduction modal open | `() => setDeductionTarget(null)` |
| `L1151` | `AtriumButton:submit` | `t('venue_action_confirm_deduct')` | **Disabled** when `!deductionValidation.valid` (`validateDepositDeduction`) | Submits `<form>` -> `deductSecurityDeposit(target.id, amount, reason)` |

---

## 5. Row and Bulk Actions
- **Row Actions:** Inspect (`setSelectedDeposit`), Release Caution (`releaseSecurityDeposit(dep.id)` when `Held`), Deduct Damage (`handleOpenDeduct` when `Held`), Print Receipt (`handleOpenDepositReceipt`). *(No bulk selection actions or deletion on deposits.)*

---

## 6. Detail Drawers and Inspectors
`KineticSlideOverInspector` (`L875-1058`, `3` tabs: `caution`, `degradations`, `restitution`):
1. **`caution`:** Held amount, payment method, collected date, release/deduct CTAs.
2. **`degradations`:** Deducted amount, reason, `Ouvrir Dossier Dégradation` CTA (`L943`).
3. **`restitution`:** Released/retained status, audit timestamp, `Imprimer Reçu de Caution` (`L1043`).

---

## 7. Modals and Popups
- **Deduction Modal (`L1061-1158`):** Live validation via `validateDepositDeduction(heldAmount, deductionAmount, deductionReason)` showing localized error messages (`venue_depth_deposit_exceeds_msg`, `venue_depth_deposit_reason_required_msg`, `venue_depth_deposit_positive_msg`).
- **Receipt Print Modal (`L1160-1170`):** `<PrintSheetModal />` using `issueDepositReceiptPrint(...)` (records print count so repeat prints get a duplicata watermark).

---

## 8. Print and Export
- **Caution Receipt (`PrintSheetModal`):** A4 receipt with business fiscal headers and duplicata tracking (`issueDepositReceiptPrint`).
- **CSV Export (`handleExportCautionCSV`):** Exports `sortedDeposits` via `downloadCsvSafe`.

---

## 9. States
- `SkeletonCollectionScreen`, `KineticEmptyStateMotion` when no deposits recorded.

---

## 10. Role Differences
- Zero role checks inside `VenueFinanceView` (`owner`, `booking_manager`, `caisse_compta`, and `branch_manager` all hold identical access to release, deduct, and print receipts) (`CONFIRMED`).

---

## 11. Vocabulary
- **0 hardcoded strings** in `cat_rental.json`; Inspector CTA labels at `L943,1043` use `isAr ? ar : fr` (omitting explicit English branch so EN displays `'Ouvrir Dossier Dégradation'` / `'Imprimer Reçu de Caution'`).

---

## 12. What Each Control Does
- `Release Caution` (`releaseSecurityDeposit`) & `Confirm Deduction` (`L1151`, `deductSecurityDeposit`) -> **Data change (`REAL`)**.
- `Imprimer Reçu de Caution` (`L1043`) -> **Data change (`REAL`)** (`issueDepositReceiptPrint` increments print/duplicata state) + **Print (`UI-ONLY`)**.
- `Export CSV` (`L562`) -> **Export (`LOCAL-ONLY`)**.

---

## 13. Observations (Evaluation Only)
- **O-REN-FIN-01 (French-Only Fallback in Two Inspector CTAs for English Locale):** `VenueFinanceView.tsx:943,1043` check `isAr ? ... : 'Ouvrir Dossier Dégradation'` / `'Imprimer Reçu de Caution'`, displaying French text when `language === 'en'` (`CONFIRMED`).
- **O-REN-FIN-02 (Unified Ledger Pod Is Read-Only Here):** Unlike `VenueBookingsView.tsx` (which allows issuing invoices & collecting payments), `VenueFinanceView`'s Unified Ledger pod (`L800-860`) only lists `unifiedDocuments` and `unifiedPayments` with no action buttons (`CONFIRMED`).
- **O-REN-FIN-03 (`Settings` Default Deposit % Unused):** `defaultSecurityDepositPercent` in Settings (`SettingsBusinessFiscalTab.tsx:1478`) does not pre-populate `BookingModal` (`L106` hardcodes `20000`) (`CONFIRMED`).
