# Screen Sheet — `appointment_service`: Stylist Commissions & Salon Finance (`finance`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`: `src/components/screens/appointment/AppointmentFinanceView.tsx:56`).
- **Roles:** Allowed on `'finance'` in `roleCatalog.ts:309-401` for `owner`, `reception_caisse`, and `branch_director` (excluded for `stylist`, `'staff'`, `salon_manager`, `stock_buyer`).
- **Files:**
  - `src/components/screens/appointment/AppointmentFinanceView.tsx` (`903L`; `1` direct AST interactive node)
  - `src/utils/appointmentMetrics.ts` (`computeAppointmentFinanceMetrics`, `L1-82`)
- **How Reached:** Sidebar `'Finances'` (`finance`), Home card `'salon-finance'`, or Command Palette.
- **What It Is For (1 line):** Stylist commission payout ledger (`Pending` -> `Approved` -> `Paid`), salon cash/BaridiMob/CIB register split, held/forfeited/refunded appointment deposits, prepaid package revenue, and gift card liability tracker.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L486-522`):** Primary action `'Approve Pending'` (`Valider les Commissions`), disabled when `metrics.pendingCount === 0`; batches all `Pending` payouts to `Approved` via `runUndoBatch`.
2. **`ScreenKpiBanner` (`L524-553`):** `3` KPI cards:
   - `Settled Payouts` (`metrics.paidCount`, toggles `selectedStatusFilter = 'Paid'`).
   - `Pending Approval` (`metrics.pendingCount`, toggles `selectedStatusFilter = 'Pending'`).
   - Dark Card `Stylist Commissions Pool`: `metrics.totalCommissionsDue`, badge `Net Salon: {netSalonProfit} DZD`, caption showing `Cash` vs `BaridiMob`.
3. **Depth Finance Strip (`ScreenPod`, `data-testid="salon-finance-depth-strip"`, `L555-606`):** `4`-tile summary showing:
   - `Held Deposits`
   - `Forfeited / Refunded` deposits
   - `Prepaid Packages` revenue + active count
   - `Gift Card Liability` + active card count
4. **Collection Pod (`L608-735`):** `ScreenCollectionToolbar` (`All`, `Pending`, `Paid` chips + Filter Modal + List/Grid toggle + CSV Export) + `UniversalDataCollection` (`5` columns: `Stylist & Period`, `Services & Retail`, `Status`, `Net Commission`, `Branch`).
5. **Filter Modal (`KineticFilterModal`, `L737-747`):** Branch + Status (`All`, `Pending`, `Paid`, `Approved`).
6. **Slide-Over Inspector (`KineticSlideOverInspector`, `L749-897`):** `3` tabs (`Bordereau Net` / `Overview`, `Ventilation Soins` / `Breakdown`, `Caisse Salon` / `Register`).

---

## 3. Data Shown
- **Selectors (`L57-84`):** `appointments`, `stylistPayouts`, `prepaidPackages`, `giftCards`, `branches`, `currentBranch`.
- **`computeAppointmentFinanceMetrics` (`appointmentMetrics.ts:1-82`):** Aggregates `stylistPayouts` counts (`Pending`, `Approved`, `Paid`), `totalCommissionsDue`, `paidTotal`, and `netSalonProfit`, and sums `appointments` (`status !== 'Cancelled'`) by `paymentMethod` into `cash`, `baridiMob`, and `cib`.
- **Hardcoded Payout Settlement Method (`L412, 452, 670, 724, 844, 877`):** Every settle action (Fan, Detail, Bulk, Grid, Inspector Quick Action, Inspector BigStat CTA) passes hardcoded `'BaridiMob'` as `paymentMethod` to `updateStylistPayoutStatus(id, 'Paid', 'BaridiMob')` with no method selector.
- **Currency Hardcoding:** `L201-202, 547` hardcode `'DZD'`.

---

## 4. Controls (`1` Direct AST Interactive Node)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L807` | `'Imprimer le bordereau'` | `InspectorWideButton` | Inside Inspector (`register` tab) | Calls `window.print()` (`PRINT`). |

*(Header Bulk Approve, KPI filter toggles, toolbar search/status/view/export, bulk `Régler Sélection`, row fan/detail actions, and Inspector `Approuver` / `Régler BaridiMob` / `Imprimer` quick actions operate through `ScreenHeaderBar`, `ScreenKpiBanner`, `ScreenCollectionToolbar`, `UniversalDataCollection`, and `KineticSlideOverInspector`.)*

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- **Row Fan Actions (`L395-427`):** `Approve` (if `Pending`), `Settle` (if `Approved` -> `BaridiMob`), `View` (opens Inspector). No delete action exists on `StylistPayout`.
- **Detail & Grid Actions (`L429-458, 708-728`):** `Inspect`, `Approve` (`Valider`), `Settle` (`Régler` -> `'BaridiMob'`).
- **Bulk Action (`L653-676`):** `'Mark Paid'` / `'Régler Sélection'` updates all selected payouts via `runUndoBatch(..., () => updateStylistPayoutStatus(id, 'Paid', 'BaridiMob'))` (including `Pending` or already `Paid` rows without filtering status!).
- **CSV Export (`L196-216`):** Exports `sortedPayouts` with hardcoded French headers (`Styliste`, `Période`, `Soins Réalisés`, `Recette Soins (DZD)`, `Net Commission (DZD)`, `Statut`, plus localized `Branch`).
- **Print (`L807, 850`):** Calls `window.print()` directly with no printable payout slip modal/template.

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Role Differences (`CONFLICT`):** `roleCatalog.ts:351` grants `reception_caisse` (`rank: 2`) full access to `'finance'`, and `AppointmentFinanceView` enforces zero internal RBAC checks — allowing `reception_caisse` to approve and settle all stylist commissions.
- **Hardcoded French (`17` AST `hardcodedStrings`):** Status badges (`Payé`, `Approuvé`, `En Attente`), table metrics (`soins (`, `CA:`), all Inspector card titles/keys (`Calcul des commissions`, `Ventilation Caisse Salon`, `Net à reverser`, `Régler via BaridiMob`), and CSV headers (`L198-203`) render French in English mode.

---

## 13. Observations (Evaluation Only)
- **O-APT-FIN-01 (`reception_caisse` Unrestricted Access to Commission Approvals & Bulk Settle Bypasses `Approved` State):** `roleCatalog.ts:351` includes `'finance'` for `reception_caisse`, and `AppointmentFinanceView` has no internal role checks, enabling front-desk cashiers to approve and pay out commissions. Furthermore, bulk `'Mark Paid'` (`L670`) marks any selected ID as `'Paid'` directly (even `Pending` slips that have not been `Approved`).
- **O-APT-FIN-02 (Hardcoded `'BaridiMob'` Payout Method & `window.print()` Without Template):** All 6 settle actions hardcode `'BaridiMob'` (`L412, 452, 670, 724, 844, 877`) with no cash/transfer/CCP selector, and both print triggers (`L807, 850`) execute bare `window.print()`.
- **O-APT-FIN-03 (French Hardcoding Across English Inspector & Status Badges):** `17` AST-flagged French labels plus hardcoded `'Payé' / 'Approuvé' / 'En Attente'` and French CSV headers appear in English mode.
