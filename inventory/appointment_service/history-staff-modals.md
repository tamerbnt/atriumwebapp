# Screen Sheet — `appointment_service`: Visit History, Team Staff & Modals (`history`, `staff`, `AppointmentModal`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`).
- **Screens Covered:**
  1. `history` (`AppointmentHistoryView.tsx`, `771L`; `1` direct AST interactive node) — allowed in `roleCatalog.ts:309-401` for `owner` and `branch_director` only.
  2. `staff` (`AppointmentStaffView.tsx`, `142L`; `0` direct AST interactive nodes) — allowed in `roleCatalog.ts:309-401` for `owner`, `salon_manager`, and `branch_director`.
  3. Booking/Checkout Modal (`src/components/modals/AppointmentModal.tsx`, `1210L`) — opened from `Dashboard`, `Schedule`, `Clients`, and `Global Header`.
- **How Reached:** Sidebar (`history`, `staff` via `salon_manager`/`owner`/`branch_director` or TopBar/Home), Home `'salon-history'` card, or `+ Booking` triggers.
- **What It Is For (1 line):** Chronological service ledger with 80mm receipt inspector and undo history (`history`), salon stylist/commission roster wrapper (`staff`), and full appointment booking + settlement modal (`AppointmentModal`).

---

## 2. Screen A — History (`AppointmentHistoryView.tsx`)
### Layout & Data Shown
- **Header (`L476-484`):** `'History'` / `'Historique'` with single action `'Print Ledger'` (`window.print()`).
- **KPIs (`L486-515`):** `Completed Services` (toggles `'Completed'`), `In Progress & Confirmed` (toggles `'Active'`, caption `formulasCount formules`), and Dark KPI `Realized Revenue` (sum of `Completed` `appointment.price`, omits `retailProductsTotal` & quick-chair kiosk tickets).
- **Toolbar & Collection (`L517-623`):** `4` status chips (`All`, `Completed`, `In Progress`, `Undos` with count `appointmentUndoCount`), Filter Modal (Branch + Payment Method: `All`, `Cash`, `BaridiMob`, `Dahabia_CIB`, `Card`), List/Grid toggle, CSV Export, and `UniversalDataCollection`.
- **Undo Tab (`L548-556`):** When `statusFilter === 'Annulations'`, swaps the collection for `<EmbeddedUndoHistoryPanel vertical="appointment_service" />`.
- **Slide-Over Inspector (`L637-766`):** `3` tabs (`Prestation & Soin`, `Ticket 80mm`, `Journal d'Audit`).

### Controls (`1` Direct AST Interactive Node) & Actions
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L755` | `'Imprimer Ticket 80mm'` | `InspectorWideButton` | Inside Inspector (`receipt` tab) | Calls `window.print()` directly (`PRINT`). |

- **Row Fan (`L401-430`) & Detail (`L432-448`) Actions:** `Print` (`window.print()`), `View` (`Reçu 80mm` -> opens Inspector), `Delete` (`deleteAppointment` with no confirm).
- **Bulk Action (`L612`):** `batchDeleteAppointments(ids)`.
- **CSV Export (`L197-221`):** Hardcoded French columns (`Date`, `Heure`, `Client`, `Prestation`, `Styliste`, `Tarif (DZD)`, `Statut`, `Paiement`, plus localized `Branch`).

### Bugs & Conflicts in History (`CONFIRMED`)
- **Undo Badge Count Mismatch (`L88` vs `L552`):** `appointmentUndoCount` counts `e.vertical === 'appointment_service' || e.vertical === 'settings'` while `<EmbeddedUndoHistoryPanel vertical="appointment_service" />` filters strictly `'appointment_service'`, causing the badge count on `'Undos'`/`'Annulations'` to exceed rows shown whenever settings undos exist.
- **Incomplete Ledger & Bare Print:** History lists only `appointments` (omitting `SalonQuickChairKiosk` `salon_ticket` docs, `Hammam` sessions, retail boutique `sales`, and `StylistPayout` events), and all 4 print buttons call bare `window.print()` with no thermal ticket print layout (unlike `SalonQuickChairKiosk` `lastReceipt`).
- **Hardcoded French (`15` AST `hardcodedStrings`):** Status labels (`Terminé`, `En Fauteuil`, `Confirmé`), Filter labels (`Espèces`, `Carte`), CSV columns, and Inspector cards/labels render French in English mode.

---

## 3. Screen B — Staff (`AppointmentStaffView.tsx`)
- **Wrapper Pattern (`L1-142`; `0` AST interactive nodes):** Passes `5` salon-specific columns (`Stylist & Specialist` with `chairOrStudio` subline, `Chair Status` live clock-in badge, `Assigned Chair / Cabin`, `Commission %`, `Phone`) to `<StandardStaffScreen foundation={foundation} category="appointment_service" />`.
- **Shared Issues Inherited (`CONFIRMED`):**
  - `StandardStaffScreen` & `StaffInspectorDrawer` inject 2 synthetic attendance logs when empty and hardcode `Payroll month=11 year=2026` (`F-013`).
  - Does not surface or edit `StylistScheduleModal` (which lives only in `AppointmentScheduleView`).
  - Defaults `Commission %` display to literal `'Standard'` when `serviceCommissionRate` is unset (`L116`), ignoring `categorySettings.defaultCommissionPercent` (`35`).

---

## 4. Screen C — Booking & Checkout Modal (`AppointmentModal.tsx`)
### Structure & Controls (`1210L`)
1. **Quick Action Bar (`isEditing`, `L593-684`):** Status pill + `Seat Client` (`InChair`), `POS Checkout` (toggles inline settlement drawer), `Cancel` (calls `updateAppointmentStatus('Cancelled')`), `Delete` (2-step inline Confirm -> `deleteAppointment`).
2. **Checkout Settlement Drawer (`showCheckoutPanel`, `L687-813`):**
   - Payment method (`Cash`, `Card`, `MemberBalance`), `Retail Add-on (DZD)`, `Tip (DZD)`, `Prepaid Package` selector, `Gift Card Code` lookup, `Loyalty Pts` redeem input, consumable stock depletion preview, Net Payable + Deposit applied preview, `Confirm Settlement` (`checkoutAppointment`).
3. **Booking Form (`L815-1203`):**
   - Intake Mode (`Registered` searchable select vs `Walk-in` inline name + phone creating new client on submit).
   - Service (`TreatmentService`) & Stylist (`AssignedStylist`).
   - Date, `StartTime` (**hardcoded 30-min `<select>` options `09:00..19:30` at `L954-959`**, ignoring `slotIntervalMinutes`), `DurationMinutes` (editable `step={5}`), disabled `EstimatedEnd`.
   - Live Availability Warning banner (`APPOINTMENT_OVERLAP`, `EXCEEDS_CLOSING_TIME`, `TIME_OFF`, `DAY_OFF`, `IN_BREAK_WINDOW`, `OUTSIDE_WORKING_HOURS`).
   - Client Allergy Conflict alert + mandatory practitioner override checkbox (`allergyOverrideConfirmed`).
   - Signed Consent reminder banner if `activeService.requiresConsent && !hasConsentSigned`.
   - Price, Status (`Confirmed`, `InChair`, `Completed`, `Cancelled`, `NoShow`), Booking Channel (`desk`, `online`, `whatsapp`, `walkin`), Deposit Held (DZD), Cancel Cutoff (hrs — **hardcoded `'24'` at `L133, 164, 191, 464`**, ignoring `categorySettings.cancellationWindowHours = 12`), Cancellation Policy deposit refund/forfeit preview, Treatment Notes, Copy Online Link + WhatsApp Share + Submit.

---

## 5. Observations (Evaluation Only)
- **O-APT-HST-01 (History Undo Counter Mixes `'settings'` & Omits Kiosk/Hammam Sales):** `appointmentUndoCount` (`L88`) includes `'settings'` entries that `EmbeddedUndoHistoryPanel` (`L552`) excludes, `Print` invokes bare `window.print()` without a receipt view, and `15` Inspector/table labels plus CSV headers are hardcoded French.
- **O-APT-MOD-01 (`AppointmentModal` Settings Disconnections & Checkout Fragmentation):** `AppointmentModal` hardcodes 30-min `StartTime` steps (`L954`) and `24h` cancellation cutoff (`L133, 191, 464` + `appointmentDepth.ts:16`) instead of reading `slotIntervalMinutes` and `cancellationWindowHours`. Across `appointment_service`, checkout is split across **3 divergent UIs**: `SalonQuickChairKiosk` (`CheckoutRewardsWidget` + 1% Timbre + `salon_ticket`), `AppointmentScheduleView` Quick Checkout (`CheckoutRewardsWidget` -> `checkoutAppointment`), and `AppointmentModal` Settlement (`PrepaidPackage` + `GiftCardCode` + `LoyaltyPts` + retail/tip + consumables -> `checkoutAppointment`, without Timbre or `CheckoutRewardsWidget`).
- **O-APT-MOD-02 (Arbitrary Start-Time / Calendar Visibility Risk):** `AppointmentModal` allows editable `durationMinutes` (`step={5}`) and `rescheduleAppointment`, while `AppointmentScheduleView` calendar cells match exact 30-min `startTime === time` slots, so any appointment rescheduled off a `:00`/`:30` boundary cannot appear in Calendar grid mode.
