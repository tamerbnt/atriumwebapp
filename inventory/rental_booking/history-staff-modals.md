# Screen Sheet — `rental_booking`: History (`history`), Staff (`staff`), & Modals (`BookingModal`, `VenueCloudSyncModal`)

## PART A — History (`history` / `VenueHistoryView.tsx`)

### 1. Header
- **Category & Roles:** `rental_booking`; allowed in `roleCatalog.ts` for `owner`, `branch_manager`, `fleet_auditor` (`roleCatalog.ts:686,757,771`).
- **Route / File:** `history` (`App.tsx:1487`); `src/components/screens/venue/VenueHistoryView.tsx` (`334L`, `0` AST interactive elements — wraps `VerticalHistoryScaffold`).
- **How Reached:** Sidebar `'History'` (`Sidebar.tsx:862-866`) or Command Palette (`history`).
- **What It Is For:** Consolidated chronological read-only audit ledger merging `rentalBookings` and `securityDeposits`.

### 2–8. Layout, Data, Controls, Print/Export
- `ScreenHeaderBar` (`Timeline` button -> `setScreen('scheduler')`, `L195-199`) + `ScreenKpiBanner` (`Bookings` emerald toggle, `Security Deposits` terracotta toggle, `Total Bookings Value` dark card summing ONLY `rentalBookings.totalAmount`, `L109,201-226`) + `VerticalHistoryScaffold` (Search, All/Bookings/Deposits status filter, Branch tile filter Modal, 4-col sortable table, CSV export `atrium-venue-history-YYYY-MM-DD.csv` with hardcoded English headers `['Type','Renter','Unit','Details','Amount','Currency','Status','Date']`, `L304`, and `1`-tab `KineticSlideOverInspector`).

### 9–13. States, Roles, Vocabulary & Observations
- **O-REN-HIST-01 (Auditor Header CTA Triggers Restricted Route):** `VenueHistoryView.tsx:195-199` wires its primary header button (`Timeline`) to `setScreen('scheduler')`, which `fleet_auditor` (`allowedScreens: ['home','dashboard','shop','bi_reports','history','preferences']`) is barred from viewing (`AccessRestrictedView`) (`CONFLICT` with `roleCatalog.ts:771`).
- **O-REN-HIST-02 (Incomplete Venue Slice Coverage & Mixed Localization):** `allItems` (`L71-104`) only aggregates `rentalBookings` and `securityDeposits` — omitting `rentalAssetLogs` (fleet/gear inspections), `rentalCoworkingSubscriptions`, `unifiedDocuments`, and `unifiedPayments`. Badge text `'dossiers'`/`'cautions'` (`L203,211`) and footer caption `'Venue Ledger'` (`L225`) are not localized (`CONFIRMED`).

---

## PART B — Staff (`staff` / `VenueStaffView.tsx`)

### 1. Header
- **Category & Roles:** `rental_booking`; `owner`, `booking_manager`, `branch_manager` (`canAccessStaff: true` in `roleCatalog.ts:677,709,750`).
- **Route / File:** `staff` (`App.tsx:1329`); `src/components/screens/venue/VenueStaffView.tsx` (`126L`, `0` AST interactive elements — wraps `StandardStaffScreen`).
- **How Reached:** Auto-injected Sidebar `'Équipe'` / `'Staff'` link (`Sidebar.tsx:2381-2397`) when `canAccessStaffScreen` is true, or Command Palette.

### 2–13. Columns, Controls & Observations
- Columns: `Event Coordinator / Staff`, `Venue Presence` (today's `in` log), `Phone`, `Contract` (`CDI` or `'Prestation Événement'`, `L110` hardcoded FR).
- All CRUD, attendance clock-in/out, payroll/payslip generation, RBAC, and inspector tabs are inherited from `StandardStaffScreen` (tracked under `G0-STF-*`).

---

## PART C — `BookingModal.tsx` & `VenueCloudSyncModal.tsx`

### C1. `BookingModal.tsx` (`1159L`, `34` AST interactive nodes)
- **Mounted In:** `VenueDashboardView` (`L363`), `VenueTimelineView` (`L1243`), `VenueBookingsView` (`L1614`), `VenueInventoryView` (`L2294`), `VenueRentersView` (`L1318`).
- **Controls (`34/34` reconciled with `cat_rental.json`):**
  1. `L544` (`button`): Close `X`.
  2. `L555` (`form`): `onSubmit=handleSubmit`.
  3. `L588` (`LabelSelect`): Space (`rentableUnits` with type, optional plate, hourly rate).
  4. `L607` (`LabelSelect`): Pricing rule (`Auto` or active `rentalPricingRules`).
  5. `L628` (`LabelInput:date`): Start date (auto-advances `endDate` if `v > endDate`).
  6. `L640` (`LabelInput:date`): End date.
  7. `L649` (`LabelInput:time`): Start time.
  8. `L658` (`LabelInput:time`): End time + computed hours label.
  9. `L677` (`LabelSelect`): Existing renter picker (`Walk-in` + `rentalRenters`, auto-fills name/company/phone/email/license).
  10. `L699` (`LabelInput`): Renter name.
  11. `L710` (`LabelInput`): Company.
  12. `L720` (`LabelInput:tel`): Phone.
  13. `L732` (`LabelInput:email`): Email.
  14. `L744` (`LabelInput`): Event / Purpose.
  15. `L758` (`LabelInput:number`): Attendees (displays English warning `'Exceeds nominal space capacity (X max).'` at `L768` without blocking submit).
  16. `L775` (`LabelSelect`): Status (`Confirmed`, `CheckedIn`, `Tentative`, `Completed`, `Cancelled`).
  17–20. `L798,805,812,819` (`LabelInput` ×4, visible when `unitMode === 'vehicle'`): Driver License #, License Expiry, Odometer Out, Fuel Out %.
  21–24. `L859` (Remove addon `button`), `L874` (Addon name `LabelInput`), `L886` (Addon price `LabelInput:number`), `L898` (`+ Add` `button`).
  25–27. `L918` (Deposit DZD `LabelInput:number`, **defaults to hardcoded `20000`** `L106,213`), `L928` (Deposit Status `LabelSelect`: `Held`, `Pending`, `Refunded`, `Retained`), `L946` (Paid amount DZD `LabelInput:number`).
  28. `L1016` (`LiveSwitch`): Wedding timeline schedule toggle (`venue_depth_wedding_schedule_toggle`) displaying static/template schedule block.
  29–32. `L1051` (`LabelSelect`: Contract Template), `L1069` (`LabelInput`: Signer Name), `L1086` (`LiveSwitch`: Contract Signed), `L1099` (`button`: Clear SVG Signature Pad).
  33–34. `L1141` (`AtriumButton`: Cancel), `L1144` (`AtriumButton`: Save/Reserve, **disabled** when `overlapResult.hasOverlap`).
- **Validation & Calculation:** Blocks submit visually via `overlapResult` (`detectBookingOverlap`), computes multi-day & weekend/seasonal pricing (`calculateRentalBookingPricing`). **Never reads `businessConfig.categorySettings` (`defaultSecurityDepositPercent`, `turnoverBufferHours`, `overtimeHourlyFeeDzd`)**. Persists via `upsertRentalBooking` + optional new renter creation (`REAL`).

### C2. `VenueCloudSyncModal.tsx` (`644L`, `6` AST interactive nodes)
- **Access Gate (`L49-66`):** `useCanAccessVenueCloudDiagnostics()` (`import.meta.env.DEV || referenceDataService.checkIsPlatformAdmin()`). Mounted in `VenueTimelineView` & `VenueBookingsView`.
- **Controls (`6/6` reconciled with `cat_rental.json`):** `L348` (`X` close), `L381` (`Refresh Status` -> queries Supabase table counts), `L399` (`Upload All Local Data to Supabase` -> `syncWithSupabase`), `L532` (`Send Test Booking Row` -> directly inserts a synthetic `'Diagnostic Cloud Test Booking'` row `diag_${Date.now()}` into `rental_bookings`), `L592` (`Copy SQL` -> copies tenant RLS SQL script), `L631` (`Close`).
- **O-REN-MOD-01:** `BookingModal` hardcodes `depositAmount = 20000` (`L106,213`) instead of computing from Settings `defaultSecurityDepositPercent` (`CONFIRMED`). `VenueCloudSyncModal` is 100% hardcoded English (`30` strings) (`CONFIRMED`).
