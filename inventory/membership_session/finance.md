# Screen Sheet — `membership_session`: Finance, Subscriptions & SCF (`finance`)

## 1. Header
- **Category:** `membership_session` (`CONFIRMED`: `src/components/screens/membership/MembershipFinanceView.tsx:56`).
- **Roles:** Allowed in `roleCatalog.ts:202-307` for `owner`, `club_manager`, `branch_manager`, `hq_auditor` (`isReadOnlyAuditor: true`). *(Blocked for `'front_desk'`, `'coach'`, `'cashier_shop'`, `'staff'`.)*
- **Route / Screen Key:** `finance` (`CONFIRMED`: `src/App.tsx:2076-2077`).
- **File:** `src/components/screens/membership/MembershipFinanceView.tsx` (`1180L`; `3` direct AST interactive nodes — remaining collection/inspector/modal controls delegated to `ScreenCollectionToolbar`, `UniversalDataCollection`, `KineticFilterModal`, `KineticSlideOverInspector`, `ScfAccountingWorkspace`, `UnifiedPaymentModal`, `UnifiedInvoiceComposerModal`, `UnifiedInvoicePrintModal`).
- **How Reached:** Sidebar `'Finance'`, or Command Palette (`finance`). *(No card on `MembershipHomeView` links directly to `'finance'`.)*
- **What It Is For (1 line):** Membership financial ledger combining member subscription collections, persisted payment records, aging receivables, invoice generation, bulk settlement, and Algeria SCF accounting workspace.

---

## 2. Layout
1. **Header (`ScreenHeaderBar`, `L679-723`):** Title (`Finance` / `Finances` / `المالية`) + `extraActions`:
   - `Collect Payment` `AtriumButton` (visible only when `isPhase2_5Enabled()`)
   - `New Invoice` `AtriumButton` (visible only when `isPhase2_5Enabled()`)
   - Primary CTA (`Send Reminders`): triggers `runReminderEngineScan` & toast.
2. **Top `BeadTabs` (`L727-768`):** `'transactions'` (`Collections & Ledger`) vs `'scf'` (`Accounting (SCF)` -> renders `<ScfAccountingWorkspace sourceVertical="membership_session" />`).
3. **Estimated-Ledger Disclaimer Banner (`L771-784`):** Shown when `!hasPersistedLedger` (`transactions.length > 0 && unifiedPayments.length === 0`).
4. **KPI Banner (`ScreenKpiBanner`, `L786-817`):**
   - Primary Card: `Collected Revenue` (clickable toggle -> `'Collected'`).
   - Secondary Card: `Pending Receivables` (clickable toggle -> `'Pending'`).
   - Dark Card: `Monthly Revenue Estimate` (count = `transactions.length`, suffix `'tx'`, value = `collected + pending`, caption `'Cash, CIB & Membership Dues'`).
5. **Collection Pod (`L819-917`):** `ScreenCollectionToolbar` (Search, Quick Status `All`/`Collected`/`Pending`, Filter Modal, List/Grid toggle, CSV Export) + `UniversalDataCollection` (selectable rows, pins, sort, bulk bar `Settle Selected`, fan/detail menus).
6. **Overlays:** `KineticFilterModal` (Payment Method & Plan), `KineticSlideOverInspector` (`3` tabs: Overview & Amount, Receipt & Method, Audit Trail), `UnifiedPaymentModal`, `UnifiedInvoiceComposerModal`, `UnifiedInvoicePrintModal`.

---

## 3. Data Shown
- **Ledger Synthesis (`L89-215`):**
  - When `unifiedPayments.length > 0` (`hasPersistedLedger = true`): maps each persisted payment (linking `memberId` / `partyId` and membership plan) + **appends** synthetic pending-balance rows for any member with `member.balance > 0` not covered in `unifiedPayments`.
  - When `unifiedPayments.length === 0`: synthesizes estimated rows (`Paid` if `!balance` else `Pending`, assigning estimated `amount` from matched plan price or `10000` fallback!).
- **KPIs (`L217-225`):** Sums `tx.amount` across all rows (`Collected` vs `Pending`) without normalizing currencies (formatted `'DZD'`).
- **Unconditional Estimated Stamp Bug (`CONFIRMED`, `L286, 454, 572, 1023, 1120`):** `estimatedBadgeLabel` (`t('membership_finance_estimated_badge', language)`) and `estimatedCsvNote` are **always** attached to every transaction row, CSV row, Inspector Overview `Ledger Status`, and Inspector Audit tab — even when `hasPersistedLedger === true` (`unifiedPayments` real payments)!

---

## 4. Controls (`3` Direct AST Interactive Nodes — Reconciled)
| # | Line | Control | Type | Visible / Enabled | Effect |
|---|---|---|---|---|---|
| 1 | `L685` | `'Collect Payment'` | `AtriumButton` | Visible when `isPhase2_5Enabled()` | Opens `UnifiedPaymentModal` prefilled with first unpaid member (`UI-ONLY` until recorded -> `REAL`). |
| 2 | `L702` | `'New Invoice'` | `AtriumButton` | Visible when `isPhase2_5Enabled()` | Opens `UnifiedInvoiceComposerModal` (`UI-ONLY` until saved -> `REAL`). |
| 3 | `L727` | `'Collections & Ledger' \| 'Accounting (SCF)'` | `BeadTabs` | Always | Switches `financeMode` (`'transactions' | 'scf'`) (`UI-ONLY`). |

*Delegated Controls:* Header Primary CTA `'Send Reminders'` -> `runReminderEngineScan` + toast (`REAL`); Row Fan (`markPaid` opens `UnifiedPaymentModal`, `reminder` shows toast `UI-ONLY`, `receipt` opens `UnifiedInvoicePrintModal` or info toast); Detail Actions (`details`, `markPaid`, `reminder`); Bulk Action `handleBulkSettle` (`L400-427`, mutates `member.balance = 0` via `updateMember` directly); Inspector Quick Actions (`Record Payment`, `Send Reminder`); CSV Export (`atrium-finance-YYYY-MM-DD.csv`).

---

## 5. Modals, Drawers, Print & Export
- **Slide-Over Inspector (`L931-1137`):**
  - `overview`: Reference (`TX-...` / `PAY-...`), Amount (`DZD`), Member Name, Plan Tier, Ledger Status *(unconditionally shows `estimatedBadgeLabel`)*. Action `Record Payment` / `Settled`.
  - `receipt`: Payment Method, Date & Timestamp, Member Balance, `Open Payment` button.
  - `ledger`: Status pill, Member Balance (`DZD`), Estimated Ledger warning box *(unconditional)*, Action `Send Payment Reminder`.
- **CSV Export (`L436-462`):** `atrium-finance-YYYY-MM-DD.csv` (`9` columns, English headers: `Ref, Member, Plan, Amount (DZD), Method, Status, Date, Remaining Balance, Ledger Note`), honoring `filteredTransactions` and appending `estimatedCsvNote` to every row.

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Role Differences (`CONFIRMED`):** Zero internal `isReadOnlyAuditor` or role checks inside `MembershipFinanceView.tsx`. `hq_auditor` (`isReadOnlyAuditor: true`, `roleCatalog.ts:294`) can click `Collect Payment`, `New Invoice`, `Send Reminders`, `Settle Selected`, `Record Payment`, and mutate SCF entries in `ScfAccountingWorkspace`.
- **Vocabulary (`CONFIRMED`):** English CSV headers (`L438-448`), hardcoded `'tx'`, `'Cash, CIB & Membership Dues'`, and `'DZD'`; French fallbacks when `!isAr && !isEn`.

---

## 13. Observations (Evaluation Only)
- **O-MEM-FIN-01 (Read-Only `hq_auditor` Can Collect Payments, Issue Invoices & Bulk Settle):** `MembershipFinanceView` has no permission/read-only guard; `hq_auditor` sees and can execute every financial mutation button (`CONFIRMED`).
- **O-MEM-FIN-02 (Unconditional `"Estimated"` Badge Leak & Asymmetric `Settle Selected` vs Single-Row Payment):**
  - Lines `L286, 454, 572, 1023, 1120` display `estimatedBadgeLabel` / `estimatedCsvNote` unconditionally, even on real persisted `unifiedPayments` (`hasPersistedLedger === true`).
  - `handleBulkSettle` (`L400-427`) sets `member.balance = 0` via `updateMember` without creating a `UnifiedPaymentRecord` (whereas single-row `handleSettleTx` opens `UnifiedPaymentModal`), leaving persisted `pending_clearance`/`bounced` payments stuck as `'Pending'` and skipping receipt/treasury logging.
  - Meanwhile fan `markPaid` (`L343`) and Header CTAs (`L683, 716`) check `isPhase2_5Enabled()`, whereas `getDetailActions` (`L380`), Inspector Quick Actions (`L1036`), and `handleBulkSettle` (`L899`) do not!
- **O-MEM-FIN-03 (No Direct Entry From Home):** `MembershipHomeView` has no card or quick action linking to `'finance'`; users reach Finance via Sidebar or Command Palette (`CONFIRMED`).
