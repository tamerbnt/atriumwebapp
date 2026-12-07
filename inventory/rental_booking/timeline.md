# Screen Sheet — `rental_booking`: Booking Timeline (`scheduler`)

## 1. Header
- **Category:** `rental_booking` (`CONFIRMED`: `src/App.tsx:1477-1478`).
- **Roles:** Configured in `roleCatalog.ts`: `owner`, `booking_agent`, `booking_manager`, `logistics_tech`, `branch_manager` (`src/utils/roleCatalog.ts:686-757`). *(Denied to `caisse_compta` and `fleet_auditor`.)*
- **Route / Screen Key:** `scheduler` (`CONFIRMED`: `src/App.tsx:1477`).
- **File:** `src/components/screens/venue/VenueTimelineView.tsx` (`1334L`, `14` AST interactive elements; mounts `BookingModal`, `VenueCloudSyncModal`, `KineticFilterModal`, `KineticSlideOverInspector`).
- **How Reached:** Sidebar `'Scheduler'` (`Sidebar.tsx:832-836`), `VenueHomeView` Timeline priority card / Quick Action `'Venue timeline'`, `VenueHistoryView` CTA, or Command Palette.
- **What It Is For (1 line):** Multi-mode unit availability workspace with an hourly day grid (`08:00–23:00`) + List/Grid booking table, `.ics` iCalendar import/export, live diagnostics, and an Inspector drawer for check-in/check-out/delete.

---

## 2. Layout
Top-to-bottom within `ScreenShell`:
1. **`ScreenHeaderBar` (`L738-793`):** Title (`venue_timeline_matrix_title`), `'Export .ics'` & `'Import .ics'` buttons, conditional `'Supabase'` dev/admin diagnostics button, and primary CTA `'New Booking'`.
2. **`ScreenKpiBanner` (`L795-841`):** `3` KPI cards (`emerald` CheckedIn, `terracotta` Tentative inquiries, `dark` Scheduled count & total revenue).
3. **`ScreenPod` (`L844-1042`):** `ScreenCollectionToolbar` (search, type filter pills, Filter Modal toggle, `'List' | 'Grid' | 'Calendar'` switch defaulting to `'calendar'`, CSV Export) + subview:
   - **`Calendar` mode (`L530-725`):** Date navigation bar (`Prev`, `'Today'`, `<input type="date">`, `Next`) + hourly matrix (`08:00..23:00`) where each row is a `rentableUnit` and bookings render as proportional horizontal bars (`clipBookingToDaySegment`).
   - **`List`/`Grid` mode (`L905-1041`):** `UniversalDataCollection` with 6 columns, fan actions, and bulk confirm action bar.
4. **Overlays:** `KineticFilterModal` (`L1045`), 3-tab `KineticSlideOverInspector` (`L1069`), `BookingModal` (`L1243`), `VenueCloudSyncModal` (`L1254`), ICS Import `KineticModalShell` (`L1261`).

---

## 3. Data Shown
- **Store Selectors:** `rentableUnits`, `rentalBookings`, `branches`, `currentBranch`, `businessConfig`.
- **Hourly Grid (`HOURS = 8..23`, `L530-725`):** Bookings mapped via `clipBookingToDaySegment(booking, selectedDate)` with overnight continuation markers (`←` / `→`).
- **List/Grid Columns (`timelineColumns`):** Status, Renter/Event, Space, Schedule, Financials (`paidAmount / totalAmount`), Actions.
- **Filter Modal Sections:** Unit Type (`Hall`, `Studio`, `Room`, `Court`, `Desk`, `Vehicle`, `Gear`), Status (`CheckedIn`, `Confirmed`, `Tentative`), Branch (if multi-branch).

---

## 4. Controls
*(Reconciles `1:1` with `cat_rental.json`: `14` interactive nodes in `VenueTimelineView.tsx`.)*
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L535` | `button` | `aria-label="Previous day"` | `displayViewMode === 'calendar'` | `handlePrevDay` (`-1` day) |
| `L545` | `button` | `t('venue_timeline_today')` | `displayViewMode === 'calendar'` | `handleToday` (sets today YYYY-MM-DD) |
| `L554` | `input:date` | `aria-label="Selected date"` | `displayViewMode === 'calendar'` | `setSelectedDate(e.target.value)` |
| `L561` | `button` | `aria-label="Next day"` | `displayViewMode === 'calendar'` | `handleNextDay` (`+1` day) |
| `L652` | `button` | `aria-label` `venue_slot_tooltip` (per cell) | `displayViewMode === 'calendar'` | `handleSlotClick(unit.id, hour)` -> opens `BookingModal` prefilled at `hour:00`..`hour+2:00` |
| `L675` | `button` | Booking bar segment (per booking segment) | `displayViewMode === 'calendar'` | Stops propagation -> opens `KineticSlideOverInspector` |
| `L743` | `button` | `t('venue_depth_ical_export')` | Header | `handleExportIcs` -> downloads `.ics` via `exportRentalBookingsToIcs()` |
| `L753` | `button` | `t('venue_depth_ical_import')` | Header | Opens ICS Import modal (`setIsIcsModalOpen(true)`) |
| `L767` | `button` | `'Supabase'` (`title="Inspect Supabase live tables..."`) | Only when `canAccessCloudDiagnostics` (`isDevBuild \|\| isPlatformAdmin`) | Opens `<VenueCloudSyncModal />` |
| `L1277` | `button` | `X` close icon | ICS Import modal open | Closes ICS modal |
| `L1285` | `input:file` | Upload `.ics` file | ICS Import modal open | Reads `file.text()` -> `setIcsInputText` |
| `L1295` | `LabelTextarea` | `t('venue_depth_ical_paste_label')` | ICS Import modal open | `setIcsInputText` |
| `L1315` | `AtriumButton` | `t('action_cancel')` | ICS Import modal open | Closes ICS modal |
| `L1318` | `AtriumButton` | `t('venue_depth_ical_import_btn')` | ICS Import modal open (guards empty `.trim()`) | `importRentalIcsBookings(icsInputText)` -> populates `icsResult` |

- **Header Primary Action (`ScreenHeaderBar`):** `t('venue_btn_new_booking')` -> opens `BookingModal` (`bookingToEdit = null`).

---

## 5. Row and Bulk Actions
- **List/Grid Mode Fan Actions:** Inspect (`setInspectedBooking`), Edit (`BookingModal`), Check-In (`checkInBooking`), Check-Out (`checkOutBooking` directly without late/damage modal), Delete (`deleteRentalBooking`).
- **Bulk Actions (`List`/`Grid`):** Confirm Selected (`runUndoBatch` confirming selected rows); no `onBulkDelete`.

---

## 6. Detail Drawers and Inspectors
`KineticSlideOverInspector` (`L1069-1240`, `3` tabs + Footer `holdToDelete`):
1. **`session` (`Créneau` / `Session`):** Date/time window, duration, unit, capacity, purpose; Check-in / Check-out quick button.
2. **`client` (`Organisateur` / `Organizer`):** Renter name, company, phone, email.
3. **`finances` (`Finances`):** Total hire, deposit, paid amount, balance due.

---

## 7. Modals and Popups
- **`BookingModal` (`L1243-1251`)**.
- **ICS Import `KineticModalShell` (`L1261-1328`):** Displays result line `Imported: {n} · Duplicates skipped: {n} · Conflicts skipped: {n}` (`L1309-1310`).
- **`VenueCloudSyncModal` (`L1254-1259`)** *(dev/platform-admin gated)*.
- **`KineticFilterModal` (`L1045-1067`)**.

---

## 8. Print and Export
- **CSV Export (`handleExportTimelineCSV`):** Exports `sortedBookings` via `downloadCsvSafe`.
- **iCalendar Export (`handleExportIcs`):** Exports all `rentalBookings` as `.ics`.

---

## 9. States
- Skeleton (`SkeletonCalendarTimeline`), Empty spaces (`venue_no_spaces_filter`), Empty filtered bookings (`venue_no_bookings_match`).

---

## 10. Role Differences
- Zero role restrictions inside `VenueTimelineView` (only `VenueCloudSyncModal` is gated by `useCanAccessVenueCloudDiagnostics()`, `L766`). `logistics_tech` can create, `.ics`-import, confirm, check in/out, and delete bookings (`CONFIRMED`).

---

## 11. Vocabulary
- Mixes `t('venue_*')` keys with hardcoded English aria-labels (`Previous day`, `Selected date`, `Next day`, `L538,558,564`) and hardcoded English ICS counters (`L1309-1310`).

---

## 12. What Each Control Does
- Day steppers / date picker / empty cell (`L535-652`) -> **UI state (`UI-ONLY`)** (`handleSlotClick` opens `BookingModal`).
- `Export .ics` (`L743`) -> **Export (`LOCAL-ONLY`)**.
- `Import .ics` (`L1318`) -> **Data change (`REAL`)** (`importRentalIcsBookings`).
- Fan/Inspector mutations -> **Data change (`REAL`)** (`checkInBooking`, `checkOutBooking`, `deleteRentalBooking`).

---

## 13. Observations (Evaluation Only)
- **O-REN-TIME-01 (Direct Check-Out Skips Return/Damage Capture):** Unlike `VenueBookingsView` (`openCheckoutModal`), `VenueTimelineView` invokes `checkOutBooking(b.id)` directly, bypassing actual return time, late-fee calculation, odometer/fuel logging, and damage deduction (`CONFIRMED`).
- **O-REN-TIME-02 (No Settings `turnoverBufferHours` Enforcement):** `turnoverBufferHours` (`SettingsBusinessFiscalTab.tsx:1487`) is neither rendered on the timeline nor enforced when clicking adjacent hours (`CONFIRMED`).
