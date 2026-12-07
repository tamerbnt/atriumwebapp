# Screen Sheet — `freelance_solo`: Invoices (`shop`)

## 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`) and `external_accountant` (`isReadOnlyAuditor: true`, `L909,912`).
- **Route / Screen Key:** `shop` (`CONFIRMED`: `src/App.tsx:1463-1464`).
- **File:** `src/components/screens/freelance/FreelanceInvoicesView.tsx` (`2290L`; `47` AST interactive nodes).
- **How Reached:** Sidebar (`terminology.shop` / `'Invoices'`, `Sidebar.tsx:660-664`), Home card `solo-invoices` (`CoreBusinessHomeViews.tsx:1487`), or History CTA (`FreelanceHistoryView.tsx:227`).
- **What It Is For (1 line):** Multi-currency (`DZD`/`EUR`/`USD`) client fee-note & invoice manager supporting auto-billing of unbilled time logs, FX lock after Draft, recurring invoice generation, partial/full SCF 6.2 payments, reminders, and QR/barcode printable export.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L1046-1066`):** `free_inv_title`, secondary `Bill Unbilled Hours` button (`L1050`), primary `New Invoice` CTA (`L1060`).
2. **`ScreenKpiBanner` (`L1068-1119`):** `3` interactive/status cards: Paid Total (emerald, toggles `'paid'`), Sent & Draft Total (terracotta, toggles `'sent'`), Overdue Receivable (dark).
3. **`ScreenPod` (`L1121-1307`):** `ScreenCollectionToolbar` (Search, Status tabs, Filter modal trigger, List/Grid switch, CSV Export), conditional Bulk Action Bar (`selectedInvoiceIds.size > 0`), and `UniversalDataCollection<FreelanceInvoice>` wrapped in `TabTransitionPanel`.
4. **Overlays (`L1309-2286`):** `KineticFilterModal`, `KineticSlideOverInspector` (`summary`, `items`, `payment`), + **5 Modals**: Create Invoice (`L1632`), Delete Invoice Confirmation (`L1900`), `InvoicePreviewModal` (`L1956`), Edit Invoice (`L1969`), Record Payment (`L2141`), and `ShareArtifactModal` (`L2251`).

---

## 3. Data Shown
- **Store Selectors (`L98-119`):** `freelanceInvoices`, `freelanceClients`, `timeLogs`, `branches`, `currentBranch`, `currentBusiness`, `currentUser`, `account`.
- **KPIs (`L894-907,1077-1118`):** `paidCount` / `paidTotal`, `pendingCount` / `pendingTotal` (`Sent` + `Draft`), `overdueCount` / `overdueTotal`.
- **Table Columns (`L648-787`):**
  1. `invoiceNumber` (with recurring `<Repeat>` badge & `SCF 6.1` `<Link2>` badge + `clientName · clientCompany`)
  2. `branch` (branch pill)
  3. `date` (`issueDate` / `dueDate`)
  4. `amount` (`totalAmount` in invoice currency + `≈ X DZD` via `computeInvoiceDzdEquivalent`)
  5. `status` (`Paid` / `Overdue` / `Sent` / `Draft`)
- **Default Sort:** `invoiceNumber` descending (`L139-140`), pinned rows always float first (`L244-248`).

---

## 4. Controls (`47` Direct AST Interactive Nodes — Reconciled)
- **Header & Bulk Bar (`5` nodes):**
  - `L1050`: `AtriumButton` `"Bill Unbilled Hours"` — calls `handleBillAllUnbilled()` with `runUndoBatch` across all clients having unbilled billable `timeLogs`.
  - `L1168`: `button` `"Deselect"` — clears `selectedInvoiceIds`.
  - `L1175`: `button` `"Mark Paid"` — batch `updateInvoiceStatus(id, 'Paid')`.
  - `L1188`: `button` `"Mark Sent"` — batch `updateInvoiceStatus(id, 'Sent')`.
  - `L1201`: `button` `"Delete"` — batch `deleteFreelanceInvoice(id)` via `runUndoBatch`.
- **Inspector Payment Tab (`2` nodes):**
  - `L1451`: `InspectorWideButton` `"Record Payment"` (when `status !== 'Paid'`).
  - `L1457`: `InspectorWideButton` `"Mark Paid"` (when `status !== 'Paid'`).
- **Create Invoice Modal (`18` nodes, `L1649-1891`):**
  - `L1649`: Close `X`; `L1658`: `form` (`handleCreateInvoiceSubmit`); `L1668`: Client `LabelSelect` (auto-syncs `currency` & `fxRateToDzd`); `L1695`: Currency `LabelSelect` (`DZD`/`EUR`/`USD`); `L1716`: Initial Status `LabelSelect` (`Draft`/`Sent`); `L1729`: Due Date `LabelInput` (default `Date.now() + 15d`); `L1740`: Tax `%` `LabelInput` (`0..100`, overridden to `0` if `taxContext.isZeroTva`); `L1755`: FX Rate to DZD `LabelInput` (when `currency !== 'DZD'`); `L1778`: Recurring `LiveSwitch`; `L1789`: Recurrence Interval `LabelSelect` (`weekly`/`monthly`/`quarterly`/`yearly`, when `isRecurring`); `L1812`: `+ Add Line` button; `L1824`: Line Description `LabelInput`; `L1836`: Quantity `LabelInput`; `L1849`: Unit Rate `LabelInput`; `L1863`: Remove line `button` (when `items.length > 1`); `L1877`: Notes/Terms `LabelTextarea`; `L1888`: Cancel `Button`; `L1891`: Submit `Button`.
- **Delete Invoice Confirmation Modal (`2` nodes, `L1935-1938`):** `L1935` Cancel `Button`, `L1938` Confirm Delete `AtriumButton`.
- **Edit Invoice Modal (`13` nodes, `L1987-2131`):**
  - `L1987`: Close `X`; `L2010`: `form`; `L2012`: Currency `LabelSelect` (disabled when `status !== 'Draft'`); `L2031`: FX Rate `LabelInput` (disabled when `status !== 'Draft'` or `DZD`); `L2046`: Status `LabelSelect`; `L2061`: Due Date `LabelInput`; `L2071`: Tax `%` `LabelInput`; `L2087`: Recurring `LiveSwitch`; `L2098`: Recurrence Interval `LabelSelect` (`weekly`/`monthly`/`quarterly`/`annual` `[CONFLICT]`); `L2117`: Notes `LabelTextarea`; `L2128`: Cancel `Button`; `L2131`: Save `Button`.
- **Record Payment Modal (`7` nodes, `L2159-2242`):**
  - `L2159`: Close `X`; `L2168`: `form`; `L2169`: Payment Amount `LabelInput` (`min=1`, `required`); `L2195`: Method `LabelSelect` (`bank_transfer`, `ccp`, `baridimob`, `cash`); `L2212`: Payment Date `LabelInput`; `L2224`: Notes `LabelInput`; `L2234`: Cancel `Button`; `L2242`: Submit `Button`.
*(Wrapper toolbar/search/status-pills/filter/sort/row-select/pin/print/detail-actions are rendered inside shared `ScreenCollectionToolbar`, `UniversalDataCollection`, `KineticFilterModal`, `KineticSlideOverInspector`, and `ShareArtifactModal` — inventoried in `inventory/shared/`.)*

---

## 5. Row Actions, 6. Inspector, 7. Modals & 8. Print / Export
- **Fan Actions (`L534-561`):** `Details` (Inspector), `Print` (`InvoicePreviewModal`), `Delete` (Delete confirmation modal).
- **Detail Bar Actions (`L563-646`):** `Open`, `Edit`, `Print`, (`Record Payment` & `Mark Paid` if `!Paid`), (`Generate Recurring` if `isRecurring`), (`Send Reminder` if `Overdue`/`Sent`), `Share` (`ShareArtifactModal`), `Delete`.
- **Inspector (`L1325-1629`):** `summary` (Quick Actions including `'Mark Sent'` if Draft & `'Sync 6.1'` if `!unifiedDocumentId`, BigStat, Key-Value breakdown including FX rate/recurrence/last reminded, plus `EntityAttachmentsPod`), `items` (BigStat + item rows), `payment` (Bank/RIB/SWIFT copyable card + Payment action buttons).
- **CSV Export (`L789-822`):** `atrium_freelance_invoices_YYYY-MM-DD.csv` (`11` columns, honors active filters & sort).
- **Print:** Opens `InvoicePreviewModal` (see `history-staff-modals.md`).

---

## 9. States & 10. Role Differences
- **Skeleton / Empty:** `SkeletonCollectionScreen` when `isSyncing` with empty list or `force_skeleton`; empty state offers `Add First Invoice`.
- **Role Differences (`CONFLICT`):** `external_accountant` has `isReadOnlyAuditor: true` in `roleCatalog.ts:909` (`"Read/export access to invoices"`), yet `FreelanceInvoicesView.tsx` has **zero** role checks — `external_accountant` receives `Bill Unbilled Hours`, `New Invoice`, Edit, Delete, Bulk Mark Paid/Sent/Delete, Record Payment, Send Reminder, and Sync SCF 6.1 controls (`CONFIRMED`).

---

## 11. Vocabulary & 12. Effect Trace
- **Missing Locale Keys:** `0` in `FreelanceInvoicesView.tsx` (`CONFIRMED` via `cat_freelance.json`).
- **Hardcoded Fallback / Mock Strings:** `L438-444` embeds hardcoded bank coordinates `'007 99999 0001234567 89'` / `'DZ98 0020 0012 3456 7890 1234'`, `swift: 'BEXADZAL'`, and fallback holder `'Amine Bentouati'`; `L2203-2206` payment methods `'Wire / Bank Transfer'`, `'Cash'` are hardcoded English; KPI labels `'EUR'` format unconverted sums (`L1081,1094,1105`).
- **Effect Trace:** Invoice Create / Update / Delete / Status / Payment / Recurring / Reminder / Unified SCF 6.1 Sync / Bill Unbilled Hours -> `store.ts` + Supabase (`REAL`); Pinning -> volatile React state.

---

## 13. Observations (Evaluation Only)
- **O-FREE-INV-01 (Disconnected `invoicePaymentTermsDays` Setting):** `dueDate` at `L171` hardcodes `Date.now() + 1296000000` (`15` days) and never reads `categorySettings.invoicePaymentTermsDays` (`CONFIRMED`).
- **O-FREE-INV-02 (Edit Recurrence Value `'annual'` Mismatches `'yearly'` Type & Switch):** `FreelanceRecurrenceInterval` (`src/types/index.ts:1012`) and Create Modal (`L1798`) use `'yearly'`, whereas Edit Modal (`L2107`) emits `value: 'annual'`. Selecting it causes `computeNextRecurrenceDate` (`src/utils/freelanceDepth.ts:194-205`) to miss `case 'yearly':` and fall through to `default:` (`monthly` +1 month instead of +1 year) (`CONFIRMED`).
- **O-FREE-INV-03 (Unconverted Multi-Currency KPI Banner & Hardcoded Bank Details):** `paidTotal`, `pendingTotal`, and `overdueTotal` (`L895-907`) sum raw `inv.totalAmount` across `EUR`/`USD`/`DZD` without FX conversion and display them as `'EUR'` (`L1081,1094,1105`). New invoices inject static placeholder RIB/IBAN/SWIFT strings (`L436-445`), and Edit Modal `editTaxPercent` (`L348`) is not clamped to `0` when `taxContext.isZeroTva` is true (`Create` clamps at `L404`, `Edit` omits clamping).
- **O-FREE-INV-04 (Zero Read-Only Guard for `external_accountant`):** Despite `isReadOnlyAuditor: true` (`roleCatalog.ts:909`), all create, edit, payment, batch-status, and delete actions remain executable (`CONFIRMED`).
