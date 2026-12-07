# Screen Sheet — `rental_booking`: Booking Timeline (`scheduler`)

## 1. Header
- **Category:** `rental_booking` (`CONFIRMED`: `src/App.tsx:1477-1478`).
- **Roles:** Allowed for `owner`, `booking_agent`, `booking_manager`, `logistics_tech`, `branch_manager` (`roleCatalog.ts:686-757`). *(Denied to `caisse_compta` & `fleet_auditor`.)*
- **Route / Screen Key:** `scheduler` (`CONFIRMED`: `src/App.tsx:1477`).
- **File:** `src/components/screens/venue/VenueTimelineView.tsx` (`1334L`, `14` AST interactive elements; mounts `BookingModal`, `VenueCloudSyncModal`, `KineticFilterModal`, `KineticSlideOverInspector`).
- **How Reached:** Sidebar `'Scheduler'` (`Sidebar.tsx:832-836`), `VenueHomeView` Timeline priority card / Quick Action `'Venue timeline'`, `VenueBookingsView` `'Calendar'` mode switch (`onSwitchToTimeline`), `VenueHistoryView` header CTA, or Command Palette.
- **What It Is For (1 line):** Multi-mode unit availability workspace with an hourly day grid (`08:00–23:00`) + List/Grid booking table, `.ics` iCalendar import/export, live diagnostics, and an Inspector drawer for check-in/check-out/delete.

---

## 2. Layout
Top-to-bottom within `ScreenShell`:
1. **`ScreenHeaderBar` (`L738-793`):** Title (`venue_timeline_matrix_title`), non-primary `'Export .ics'` & `'Import .ics'` buttons, conditional `'Supabase'` dev/admin diagnostics button, and primary CTA `'New Booking'` (`+`).
2. **`ScreenKpiBanner` (`L795-841`):** `3` KPI cards (`emerald` Occupied Now / CheckedIn, `terracotta` Pending Inquiries / Tentative, `dark` Scheduled Bookings / Rate sum).
3. **`ScreenPod` (`L844-1042`):** `ScreenCollectionToolbar` (search, unit type filter pills, Filter Modal toggle, `'List' | 'Grid' | 'Calendar'` mode switch defaulting to `'calendar'`, CSV Export) + conditional subview:
   - **`Calendar` mode (`L530-725`):** Date navigation bar (`Prev`, `'Today'`, `<input type="date">`, `Next`) + hourly matrix (`08:00`..`23:00`) where each row is a `rentableUnit` and bookings render as proportional horizontal bars (`timelineGrid`).
   - **`List`/`Grid` mode (`L905-1041`):** `UniversalDataCollection` with 6 columns, fan actions, and bulk confirm action bar.
4. **Overlays:** `KineticFilterModal` (`L1045`), 3-tab `KineticSlideOverInspector` (`L1069`), `BookingModal` (`L1243`), `VenueCloudSyncModal` (`L1254`), ICS Import `KineticModalShell` (`L1261`).

---

## 3. Data Shown
- **Store Selectors:** `rentableUnits`, `rentalBookings`, `branches`, `currentBranch`, `businessConfig`.
- **Hourly Grid (`HOURS = 8..23`, `L530-725`):**
  - Bookings mapped via `clipBookingToDaySegment(booking, selectedDate)` so multi-day/overnight reservations clip across day boundaries (`←` / `→` indicators).
  - Status badges mapped via `STATUS_COLORS` (`Confirmed`, `CheckedIn`, `Tentative`, `Completed`, `Cancelled`).
- **List/Grid Table Columns:** Unit, Renter/Event, Schedule, Financials (`paidAmount / totalAmount`), Status, Actions.
- **Filter Sections (`KineticFilterModal`):** Unit Type (`Hall`, `Studio`, `Room`, `Court`, `Desk`, `Vehicle`, `Gear`) + Booking Status (`CheckedIn`, `Confirmed`, `Tentative`) + Branch (multi-branch).

---

## 4. Controls
*(Reconciles `1:1` with `cat_rental.json`: `14` interactive nodes in `VenueTimelineView.tsx`, plus Toolbar/Collection/Inspector shared sub-controls.)*
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L535` | `button` | `aria-label="Previous day"` | `displayViewMode === 'calendar'` | `handlePrevDay` (-1 day) |
| `L545` | `button` | `t('venue_timeline_today')` | `displayViewMode === 'calendar'` | `handleToday` (sets today ISO) |
| `L554` | `input:date` | `aria-label="Selected date"` | `displayViewMode === 'calendar'` | `setSelectedDate(e.target.value)` |
| `L561` | `button` | `aria-label="Next day"` | `displayViewMode === 'calendar'` | `handleNextDay` (+1 day) |
| `L652` | `button` | `aria-label` `venue_slot_tooltip` (per unit × hour cell) | `displayViewMode === 'calendar'` | `handleSlotClick(unit.id, hour)` -> opens `BookingModal` prefilled with `(unitId, selectedDate, hour:00..hour+2:00)` |
| `L675` | `button` | Booking segment block (per visible segment) | `displayViewMode === 'calendar'` | Stops propagation, opens `KineticSlideOverInspector` for that booking |
| `L743` | `button` | `t('venue_depth_ical_export')` | Header (desktop & always rendered) | `handleExportIcs` -> downloads `.ics` via `exportRentalBookingsToIcs()` |
| `L753` | `button` | `t('venue_depth_ical_import')` | Header | Opens ICS Import modal (`setIsIcsModalOpen(true)`) |
| `L767` | `button` | `'Supabase'` (`title="Inspect Supabase live tables..."`) | Only when `canAccessCloudDiagnostics` (`isDevBuild \|\| isPlatformAdmin`) | Opens `<VenueCloudSyncModal />` |
| `L1277` | `button` | `X` close icon | ICS Import modal open | Closes ICS modal |
| `L1285` | `input:file` | Upload `.ics` / `.ical` / `text/calendar` file | ICS Import modal open | Reads `file.text()` -> `setIcsInputText` |
| `L1295` | `LabelTextarea` | `t('venue_depth_ical_paste_label')` | ICS Import modal open | `setIcsInputText` |
| `L1315` | `AtriumButton` | `t('action_cancel')` | ICS Import modal open | Closes ICS modal |
| `L1318` | `AtriumButton` | `t('venue_depth_ical_import_btn')` | ICS Import modal open (guards empty `.trim()`) | Calls `importRentalIcsBookings(icsInputText)` -> sets `icsResult` |

- **Header Primary Action (`ScreenHeaderBar`):** `t('venue_btn_new_booking')` -> opens `BookingModal` (`bookingToEdit = null`).

---

## 5. Row and Bulk Actions
- **List/Grid Mode Fan Actions:** View (`setInspectedBooking`), Edit (`BookingModal`), Check-In (`checkInBooking` when `Confirmed`/`Tentative`), Check-Out (`checkOutBooking` when `CheckedIn` — *direct call without late/damage checkout modal!*), Cancel/Delete (`deleteRentalBooking` when uncompleted).
- **Bulk Actions:** Selecting rows enables `'Confirm Selected'` (`L1005-1025`) which runs `runUndoBatch` confirming selected tentative/other bookings. *(Note: `onBulkDelete` is NOT wired in `VenueTimelineView`, unlike `VenueBookingsView`.)*

---

## 6. Detail Drawers and Inspectors
`KineticSlideOverInspector` (`L1069-1240`) with `3` tabs + Footer `holdToDelete`:
1. **`session` (`Créneau` / `Session`):** Date/time window, duration, unit details, attendees vs capacity, purpose. Footer quick action toggles check-in (`checkInBooking`) or check-out (`checkOutBooking`).
2. **`client` (`Organisateur` / `Organizer`):** Renter name, company, phone, email.
3. **`finances` (`Finances`):** Total hire amount, deposit amount/status, paid amount, balance due.

---

## 7. Modals and Popups
- **`BookingModal` (`L1243-1251`):** Create/edit booking (prefilled from slot click or edit action).
- **ICS Import Modal (`L1261-1328`):** File input (`.ics`) + textarea + result summary banner (`Imported: {n} · Duplicates skipped: {n} · Conflicts skipped: {n}`).
- **`VenueCloudSyncModal` (`L1254-1259`):** Dev/platform-admin only.
- **`KineticFilterModal` (`L1045-1067`).**

---

## 8. Print and Export
- **CSV Export (`handleExportTimelineCSV`):** Exports `sortedBookings` columns via `downloadCsvSafe`.
- **iCalendar Export (`handleExportIcs`):** Downloads standard `.ics` calendar file for current `rentalBookings`.

---

## 9. States
- Skeleton (`SkeletonCalendarTimeline` while syncing & empty), Empty spaces grid (`venue_no_spaces_filter`), Empty filtered bookings list (`venue_no_bookings_match`).

---

## 10. Role Differences
- `VenueTimelineView` has **only** `useCanAccessVenueCloudDiagnostics()` (`L766`); it has **zero role checks** on booking creation, `.ics` import, check-in/out, bulk confirm, or `holdToDelete`. Thus `logistics_tech` (`allowedScreens` includes `scheduler`) has unrestricted edit/delete/financial-view access here (`CONFIRMED`).

---

## 11. Vocabulary
- Mixes `t('venue_*')` keys with hardcoded English aria-labels (`"Previous day"`, `"Selected date"`, `"Next day"`, `L538,558,564`) and hardcoded English ICS import counters (`"Imported:"`, `"· Duplicates skipped:"`, `"· Conflicts skipped:"`, `L1309-1310`).

---

## 12. What Each Control Does
- Date steppers/date input/slot click (`L535-652`) -> **UI state (`UI-ONLY`)** (slot click opens `BookingModal`).
- `Export .ics` (`L743`) -> **Export (`LOCAL-ONLY`)** file download.
- `Import .ics` (`L753` -> `L1318`) -> **Data change (`REAL`)** via `importRentalIcsBookings` (`upsertRentalBooking` + Supabase sync).
- Check-in / Check-out / Delete (`Inspector` & fan) -> **Data change (`REAL`)** (`checkInBooking`, `checkOutBooking`, `deleteRentalBooking`).

---

## 13. Observations (Evaluation Only)
- **O-REN-TIME-01 (Direct Check-Out Bypasses Return/Damage Modal):** Unlike `VenueBookingsView.tsx` (`openCheckoutModal`), `VenueTimelineView` calls `checkOutBooking(b.id)` directly (`fanAction` and Inspector), skipping odometer/fuel return capture, late-fee grace calculation, and damage reporting (`CONFIRMED`: `VenueTimelineView.tsx` vs `VenueBookingsView.tsx:1628`).
- **O-REN-TIME-02 (Unrestricted Role Writes & Non-Working `Settings` Buffer):** `logistics_tech` can create, `.ics`-import, confirm, and delete bookings inside `VenueTimelineView`. Furthermore, `turnoverBufferHours` from Settings (`SettingsBusinessFiscalTab.tsx:1487`) is never rendered as buffer blocks or checked during slot clicks (`CONFIRMED`).
