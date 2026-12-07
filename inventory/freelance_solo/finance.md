# Screen Sheet — `freelance_solo`: Cashflow, Tax & Expenses (`finance`)

## 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`) and `external_accountant` (`isReadOnlyAuditor: true`, `L909,912`). *(Note: `FreelanceDashboardView.tsx:316` links `lead_consultant` here even though `roleCatalog.ts:926` excludes `'finance'` — `CONFLICT`.)*
- **Route / Screen Key:** `finance` (`CONFIRMED`: `src/App.tsx:1465-1466`).
- **File:** `src/components/screens/freelance/FreelanceFinanceView.tsx` (`1681L`; `28` AST interactive nodes).
- **How Reached:** Sidebar (`terminology.finance` / `'Finance & Tax'`, `Sidebar.tsx:666-670`), Home card `solo-finance` (`CoreBusinessHomeViews.tsx:1519`), or Dashboard `Optimize ->` CTA (`FreelanceDashboardView.tsx:316`).
- **What It Is For (1 line):** Multi-currency cashflow summary, interactive IRG/IFU tax reserve simulator, Algerian Auto-Entrepreneur (`ANAE`) 5M DZD annual ceiling tracker & verification manager, and tax-deductible expense ledger with receipt uploads.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L764-773`):** `free_fin_title` + primary `Add Expense` CTA (`L768`).
2. **`ScreenKpiBanner` (`L775-823`):** `3` KPI cards (EUR Collected / SEPA toggling `deductible`, Operational Overhead EUR-equiv toggling `Software`, Projected Net Take-Home dark card showing `taxRate`%).
3. **Pod 1 — Tax Reserve & Net Earnings Simulation (`L826-918`):** Interactive `0%..35%` slider + 3 metrics (Gross Revenue Eqv, Total Expenses Eqv, Net & Gross Effective Hourly Yield).
4. **Pod 2 — Auto-Entrepreneur (`AE`) Statutory Ceiling & Rates (`L921-1049`):** Status badge (`Verified` / `Unverified` warning), conditional `Mark AE Verified` button (`L946`), `Configure AE Regime` button (`L956`), progress bar (`collectedTurnoverDzd / annualCeilingDzd`), and 4 statutory metrics (`Remaining Headroom`, `Est. Contribution %`, `Est. IFU Tax %`, `Effective From`).
5. **Pod 3 — Operational Overhead Collection (`L1051-1183`):** `ScreenCollectionToolbar`, conditional Batch Delete bar (`selectedExpenseIds.size > 0`), and `UniversalDataCollection<FreelanceExpense>` (List/Grid).
6. **Overlays (`L1185-1677`):** `KineticFilterModal`, `KineticSlideOverInspector` (`overview`, `tax`, `actions`), + **2 Modals**: Add Expense (`L1417`) and Auto-Entrepreneur Statutory Config (`L1562`).

---

## 3. Data Shown
- **Store Selectors (`L76-95`):** `freelanceInvoices`, `freelanceExpenses`, `freelanceAeConfigs`, `timeLogs`, `branches`, `currentBranch`, `currentBusinessConfig`.
- **Settings Consumed (`L106-108`):** `taxReservePercent` (`default 20`), `currency` (`default 'EUR'`), `defaultHourlyRate` (`fallback 85` — note `L207,209` uses `configuredHourlyRate` only when `totalBillableHours === 0`).
- **Auto-Entrepreneur Engine (`L110-118`):** `evaluateAutoEntrepreneurTurnover()` (`src/utils/freelanceDepth.ts:283-360`) aggregates Paid invoices for current year in DZD using `totalAmountDzdCentimes` or `computeInvoiceDzdEquivalent` against active config (default `5,000,000 DZD`, `5%` CASNOS contribution, `0.5%` IFU).
- **Currency Conversion (`L175-196`):** Sums EUR/USD/DZD via hardcoded `1.08` (USD->EUR) and `230` (DZD->EUR) divisors (`CONFIRMED`: `L184,191-193,1258-1259`).
- **Expense Table Columns (`L503-614`):** `vendor` (with receipt `<FileCheck2>` icon & pin mark + description), `branch`, `category`, `amount`, `date` (fallback `'2026-02-15'`), `deductible`.

---

## 4. Controls (`28` Direct AST Interactive Nodes — Reconciled)
- **Simulation & AE Pods (`3` nodes):**
  - `L867`: `<input type="range">` `min=0 max=35 step=1` (`taxRate`, initialized from `categorySettings.taxReservePercent ?? 20`).
  - `L946`: `AtriumButton` `"Verify AE Status"` (visible when `aeSummary.isUnverified`) — calls `markFreelanceAeConfigVerified(aeSummary.activeConfig.id)`.
  - `L956`: `AtriumButton` `"Configure AE Regime"` — opens AE modal prefilled from `aeSummary`.
- **Bulk Bar (`2` nodes):** `L1098` Deselect All `button`, `L1107` Batch Delete `button` (`runUndoBatch` -> `deleteFreelanceExpense`).
- **Inspector (`2` nodes):** `L1336` `InspectorWideButton` `"Delete"` (`actions` tab); `L1398` `<input type="file" accept="image/*,application/pdf">` inside `overview` tab (`handleAttachInspectorReceipt` validating `'expense-receipts'` bucket).
- **Add Expense Modal (`11` nodes, `L1434-1553`):**
  - `L1434`: Close `X`; `L1443`: `form`; `L1445`: Vendor `LabelInput` (`required`); `L1456`: Category `LabelSelect` (`Software`, `Office`, `Hardware`, `Subcontractor`, `Travel`, `Other`); `L1476`: Description `LabelInput` (`required`); `L1488`: Amount `LabelInput` (`number`, default `25`, `required`); `L1499`: Currency `LabelSelect` (`EUR`/`USD`/`DZD`, label **missing key `common_currency`**); `L1521`: Tax Deductible `LiveSwitch` (label & aria-label **missing key `free_fin_tax_deductible_prompt`**); `L1538`: Optional Receipt `<input type="file">`; `L1550`: Cancel `Button`; `L1553`: Save `Button` (**missing key `free_fin_btn_save_expense`**).
- **Auto-Entrepreneur Config Modal (`10` nodes, `L1579-1671`):**
  - `L1579`: Close `X`; `L1588`: `form`; `L1590`: Effective From Date `LabelInput`; `L1601`: Annual Ceiling DZD `LabelInput` (`min=100000`); `L1615`: Contribution Rate `%` `LabelInput` (`0..100`, `step=0.1`); `L1629`: IFU Tax Rate `%` `LabelInput` (`0..100`, `step=0.1`); `L1644`: Trade Specialty `LabelInput`; `L1661`: Verify on Save `LiveSwitch`; `L1668`: Cancel `Button`; `L1671`: Save `Button`.

---

## 5. Row Actions, 6. Inspector, 7. Modals & 8. Print / Export
- **Fan & Detail Actions (`L453-501`):** `Details`/`Inspect`, `Delete` (immediate delete with no confirmation dialog in Fan/Detail actions, `L471,495`; Inspector uses `holdToDelete={true}` on `KineticSlideOverInspector` `L1252` while `actions` tab `L1340` deletes immediately!).
- **Inspector Tabs (`L1236-1412`):** `overview` (Vendor, Category, Date, Currency `'common_currency'`, Receipt status, Upload receipt), `tax` (EUR Equivalent, Deductibility, Tax Provision Impact), `actions` (Quick Actions Pin/CSV + Delete).
- **CSV Export (`L309-336`):** `atrium-expenses-YYYY-MM-DD.csv` (`8` columns, honors active filters & sort). **Print:** None.

---

## 9. States & 10. Role Differences
- **Skeleton / Empty:** `SkeletonCollectionScreen` when syncing & both expenses and invoices are empty (or `force_skeleton`).
- **Role Differences (`CONFLICT`):** `external_accountant` (`isReadOnlyAuditor: true`, `roleCatalog.ts:909`) retains full create, batch-delete, receipt-upload, AE statutory modification, and AE verification privileges (`CONFIRMED`: zero RBAC guards in file).

---

## 11. Vocabulary & 12. Effect Trace
- **Missing Locale Keys (`3` unique keys / `5` occurrences flagged in `cat_freelance.json`):** `common_currency` (`L1377,1501`), `free_fin_tax_deductible_prompt` (`L1519,1524`), `free_fin_btn_save_expense` (`L1554`) — none exist in `en.json`/`fr.json`/`ar.json` (`CONFIRMED`).
- **Hardcoded Fallback / Language Leaks (`cat_freelance.json`):** `L820` caption `'Provision fiscale: ...'` renders in French even in English; `L800` `'charges'` and `L816` `'provision'` mix French into EN mode; `L432,591,1373` fallback date `'2026-02-15'`.
- **Effect Trace:** Tax Rate slider `setTaxRate` -> local React state only (resets to `categorySettings.taxReservePercent` on remount); Add/Delete Expense, Attach Receipt (`attachExpenseReceipt`), Upsert/Verify AE Config -> `store.ts` + Supabase (`REAL`); Pinning -> volatile `useState`.

---

## 13. Observations (Evaluation Only)
- **O-FREE-FIN-01 (`3` Missing Locale Keys & French Strings in EN UI):** `common_currency`, `free_fin_tax_deductible_prompt`, and `free_fin_btn_save_expense` are absent from all translation dictionaries (`CONFIRMED`), and KPI captions `'Provision fiscale:'`, `'charges'`, `'provision'` leak French strings in English mode (`L800,816,820`).
- **O-FREE-FIN-02 (Hardcoded FX Divisors `1.08` & `230` + EUR-Only Simulation Display):** Regardless of `currentBusinessConfig.currency` (including DZD trades), KPI/Tax Simulation (`L184,191-193,1258-1259`) hardcodes `1 EUR = 1.08 USD = 230 DZD` and prefixes `€` on all simulated revenue, overhead, reserve, and `defaultHourlyRate` fallback figures (`L792-912`), even when `defaultHourlyRate` is `2500`/`6000` DZD from `tradePresets.ts` (`CONFIRMED`).
- **O-FREE-FIN-03 (Asymmetric Delete Safety & Missing `external_accountant` Read-Only Enforcement):** Fan, Detail Bar, Batch Delete, and Inspector `actions` tab delete expenses without confirmation, whereas the Inspector footer delete button uses `holdToDelete={true}` (`L1252`). `external_accountant` (`isReadOnlyAuditor: true`) can mutate expenses and statutory AE records freely (`CONFIRMED`).
