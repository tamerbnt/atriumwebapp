# Screen Sheet — `freelance_solo`: History, Staff & Invoice Preview Modal

---

## Part A — Activity History (`history`)
### 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`) and `external_accountant` (`isReadOnlyAuditor: true`, `L912`).
- **Route / Screen Key:** `history` (`CONFIRMED`: `src/App.tsx:1467-1468`).
- **File:** `src/components/screens/freelance/FreelanceHistoryView.tsx` (`363L`; `0` direct AST interactive nodes — all controls live inside `VerticalHistoryScaffold`).
- **How Reached:** Sidebar (`Sidebar.tsx:672-676`), Command Palette, or deep link.
- **What It Is For (1 line):** Read-only chronological ledger aggregating `timeLogs`, `freelanceInvoices`, and `freelanceProposals` with `Time` vs `Billing` filtering, inspector, and CSV export.

### 2–8. Layout, Data, Controls & Export
- **Scaffold:** `VerticalHistoryScaffold<FreelanceLedgerItem>` (`L221-360`).
- **KPI Strip (`L230-255`):**
  1. `Time Logs` (`timeCount`, toggles `'time'`, badge hardcoded suffix `'sessions'`)
  2. `Invoices & Proposals` (`billingCount`, toggles `'billing'`, badge hardcoded suffix `'docs'`)
  3. `Total Billed Volume` (dark card, sums `freelanceInvoices.totalAmount` across currencies without FX conversion & formats with store default `formatMoney(n)`, caption `'... · Audit Timeline'`).
- **Table Columns (`L180-218`):** `title` (Task & Document), `client`, `amount` (`amountValue > 0 ? formatMoney(amountValue, currency) : metricText` + `dateStr`), `status`.
- **Header CTA (`L224-228`):** `"Invoices"` -> `setScreen('shop')`.
- **Inspector (`L342-359`):** Single section `Record Details` with `Type`, `Client`, `Metric`, `Amount`, `Status`, `Date`.
- **CSV Export (`L330-336`):** `atrium-freelance-history-YYYY-MM-DD.csv` (`8` columns, English headers: `['Type', 'Title', 'Client', 'Metric', 'Amount', 'Currency', 'Status', 'Date']`).

### 9–13. States, Roles & Observations
- **Excluded Slices:** `freelanceProjects`, `freelanceDeliverables`, `freelanceExpenses`, `clientContracts`, `translationRegister`, and `photoShoots` are **not** included in `allItems` (`CONFIRMED`: `L81-131`), unlike `buildFreelanceHistorique` on Home which includes expenses (`homeActivityAdapters.ts:750-780`).
- **Observations (`O-FREE-HST-01`):** `totalBilled` (`L136`) sums multi-currency invoice amounts without FX conversion; `'sessions'`, `'docs'`, `'Solo Studio · Audit Timeline'`, and CSV column headers are hardcoded English (`L232,240,254,333`).

---

## Part B — Collaborators & Subcontractors (`staff`)
### 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`canAccessStaff: true`, `L878,887`). *(Explicitly omitted for `subcontractor`, `external_accountant`, and `lead_consultant`; yet `FreelanceTimeTrackerView.tsx:450` links to `'members'`/`'staff'`? No, `FreelanceTimeTrackerView.tsx:450` links `client_id` / `'shop'` and `'members'`.)*
- **Route / Screen Key:** `staff` (`CONFIRMED`: `src/App.tsx:1469-1470`).
- **File:** `src/components/screens/freelance/FreelanceStaffView.tsx` (`111L`; `0` direct AST interactive nodes — wraps `StandardStaffScreen`).
- **How Reached:** Sidebar `Team & Access` (`Sidebar.tsx`) or Command Palette (`owner` only).
- **What It Is For (1 line):** Thin column wrapper over `StandardStaffScreen` displaying solo collaborators/subcontractors and contract engagement model.

### 2–13. Data, Columns & Observations
- **Columns (`L12-99`):** `fullName` (`fullName` + `role`), `status` (`Available` / `On Break` / `Unavailable` / `Archived`), `phoneNumber`, `contractType` (maps `contractType === 'cdi'` -> hardcoded French `'Sous-traitance Régulière'`, otherwise `'Mission Ponctuelle'` `L95` regardless of EN/AR language!).
- **All Interactions:** Delegated to `StandardStaffScreen` (inventoried in `inventory/shared/staff.md`).

---

## Part C — Printable Invoice & AutoID Modal (`InvoicePreviewModal`)
### 1. Header
- **Category & Roles:** Modal opened from `FreelanceInvoicesView` (`shop`).
- **File:** `src/components/screens/freelance/InvoicePreviewModal.tsx` (`508L`; `8` direct AST interactive nodes).
- **What It Is For (1 line):** A4 printable client invoice sheet with resolved governance numbering/watermark/legal IDs, server-signed (`signAutoIdWithServer`) ISO QR + Code128 verification, PNG/SVG export, Copy RIB/IBAN, Share drawer (`ShareArtifactModal`), and `Mark Paid` shortcut.

### 2. Controls (`8` Direct AST Interactive Nodes — Reconciled)
1. `L194`: `AtriumButton` `"PNG"` — renders composite card PNG (`renderCardOrLabelPngBlob`) and triggers download (`invoice-<num>.png`).
2. `L197`: `AtriumButton` `"SVG"` — exports SVG (`exportCompositeCardSvgMarkup`) as `invoice-<num>.svg`.
3. `L200`: `AtriumButton` `"Share"` / `"Partager"` / `"مشاركة"` — opens `ShareArtifactModal` (`L489`).
4. `L203`: `AtriumButton` `"Print"` (`free_inv_doc_print`) — invokes `window.print()`.
5. `L211`: Close `X` `button` — calls `onClose()`.
6. `L406`: Copy RIB/IBAN `button` — copies `invoice.paymentDetails.ribOrIban` to clipboard and shows 2s `Copied` state.
7. `L467`: Close/Cancel `Button` — calls `onClose()`.
8. `L471`: `AtriumButton` `"Mark Paid"` (visible when `invoice.status !== 'Paid' && onMarkPaid`) — calls `onMarkPaid(invoice.id)` then `onClose()`.

### 3. Data, AutoID & Governance Hooks
- **Print Template (`L61-67`):** `useResolvedPrintTemplate('free_fee_note', 'invoice')` drives `accentColor`, `watermarkText`, `showQr`, `footerNote`, and `visibleLegalIds` (`formatLegalIdsSummaryLines`).
- **Tax Notice (`L383-387`):** When `invoice.taxPercent === 0 && taxContext.isZeroTva`, displays `taxContext.legalNotice`.
- **AutoID Verification (`L82-104,441-456`):** Calls `signAutoIdWithServer` on open (falling back to unsigned `ATRIUM:INV:freelance:${invoice.invoiceNumber}:${invoice.id}` when offline/unavailable) and renders Code128 barcode + ISO QR code (`verifyUrl`).
- **Fallbacks (`L73-75`):** Business name defaults to `'Atlas Studio'` / `'أطلس ستوديو'`, email `'contact@atlas-studio.dz'`, address `'Algiers, Algeria'`.
- **Observations (`O-FREE-MOD-01`):** `buildCardParams` (`L130`) hardcodes `'Status: ...'`, `L448` hardcodes `'QR Verify'`, and `ShareArtifactModal` (`L495`) hardcodes `'Total:'` and `'Due:'` labels in English across FR/AR locales (`CONFIRMED`).
