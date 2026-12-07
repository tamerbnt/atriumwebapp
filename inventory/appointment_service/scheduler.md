# Screen Sheet — `appointment_service`: Agenda, Stylist Hours & Hammam (`scheduler`, `registrations`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`: `src/components/screens/appointment/AppointmentScheduleView.tsx:113`).
- **Roles:** Allowed on `'scheduler'` for `owner`, `stylist`, `reception_caisse`, `salon_manager`, and `branch_director` (plus `'staff'` via `App.tsx:2102`). **Duplicate Route:** `App.tsx:2139-2140` also maps `case 'registrations': return <AppointmentScheduleView />;` (for `owner` and `branch_director`). `stock_buyer` is excluded from both.
- **Route / Screen Key:** `scheduler` (and duplicate `registrations` when `activeAppointmentRole !== 'staff'`).
- **Files:**
  - `src/components/screens/appointment/AppointmentScheduleView.tsx` (`1540L`; `16` direct AST interactive nodes)
  - `src/components/screens/appointment/StylistScheduleModal.tsx` (`336L`; `15` direct AST interactive nodes)
  - `src/components/screens/appointment/SalonHammamPanel.tsx` (`531L`; `18` direct AST interactive nodes)
- **How Reached:** Sidebar `'Agenda'` / `'Calendrier'` (`scheduler`), Home cards (`salon-scheduler`, `salon-agenda-staff`), Home Quick Action `open-agenda`, or Command Palette.
- **What It Is For (1 line):** Daily stylist chair calendar, booking register list/grid, stylist working-hour/break/time-off editor, online link/WhatsApp share bar, quick checkout modal, and Hammam/Spa shared cabin booking console.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L730-759`):** Primary CTA `t('salon_btn_new_appointment')` (`handleOpenAddModal()`) + two secondary buttons: `'Stylist Hours'` (`L735`) and `'Share Online Link'` (`L744`).
2. **Top `BeadTabs` (`L763-774`):** Switches `'appointments'` (`Appointments` / `Rendez-vous`) vs `'hammam'` (`Hammam Cabins` / `Hammam & Spa`).
3. **Optional Share Link Popover (`L776-805`):** Displays `onlineBookingLink`, `Copy`, and external `WhatsApp` link when `sharePopoverOpen` is true.
4. **When `displayScheduleTab === 'hammam'` (`L807-813`):** Renders `<SalonHammamPanel />` inside a `ScreenPod` (cabin booking form with add-on chips + cabin filter + live session status cards).
5. **When `displayScheduleTab === 'appointments'`:**
   - `ScreenKpiBanner` (`L817-845`): `3` KPI cards (`Total Bookings`, `In Chair`, `Est. Revenue` with completed count & cash total).
   - `ScreenPod` + `ScreenCollectionToolbar` (`L848-921`) with date navigation slot (`Prev Day`, `Today`, `<input type="date">`, `Next Day`, `L879-917`).
   - `UniversalDataCollection` (`L937-1175`) supporting `calendar`, `list`, and `grid` view modes.
     - **Calendar Grid (`L953-1102`):** Fixed `TIME_SLOTS` (`09:00`..`19:30` at 30-min steps) x `salonStylists`. Occupied cell opens inspector; open/closed slot opens add modal or displays `Pause` / `Repos` / `Fermé`.
6. **Modals & Inspector:**
   - `KineticFilterModal` (`L1182-1192`): Branch (`All` + counts), Stylist (`All` + active stylists), Status (`All`, `Confirmed`, `InChair`, `Completed`).
   - `KineticSlideOverInspector` (`L1194-1405`): `3` tabs (`Overview`, `Care & Stylist`, `Checkout / Billing`), quick status/checkout actions, `Modifier le Rendez-Vous`, and WhatsApp confirmation link.
   - `<AppointmentModal />` (`L1407-1415`), `<StylistScheduleModal />` (`L1417-1420`), and Quick Checkout Modal (`KineticModalShell`, `L1421-1536`) with `CheckoutRewardsWidget` + Payment Method `LiveSegmentedControl`.

---

## 3. Data Shown
- **Selectors:** `appointments`, `staff` (`salonStylists = staff.filter(s => s.isActive)`), `stylistSchedules`, `branches`, `members`, `crmParties`, `crmPartyLinks`, `rewardWallets`.
- **Day Filtering (`L220-260`):** Filters `appointments` by `apt.date === selectedDate`, then by `selectedStylistId`, `statusFilter`, `branchFilter`, and `searchQuery`.
- **Calendar Matching Bug (`L1009`):** `dayAppointments.find((a) => a.staffId === stylist.id && a.startTime === time)` only renders appointments whose `startTime` strictly matches a 30-min slot in `TIME_SLOTS` (`09:00..19:30`), and ignores `categorySettings.slotIntervalMinutes` (`15`/`30`/`45`/`60`) and passes hardcoded `durationMinutes: 30` (`L1018`) to availability checks.
- **Hammam Depth (`SalonHammamPanel.tsx:26-188`):** `HAMMAM_CABINS` (2 cabins: `Cabine Vapeur Orientale` cap 4, `Suite Royale Privée` cap 2) & `HAMMAM_ADDONS` (Savon Noir, Kessa, Ghassoul, Huile d'Argan) persisted via `createHammamSession` / `updateHammamSessionStatus` with slot/gender-block check `evaluateHammamSlot`.

---

## 4. Controls (`49` Direct AST Interactive Nodes Across 3 Files)

### 4A. `AppointmentScheduleView.tsx` (`16` Direct Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L735` | `'Stylist Hours'` / `'Horaires Stylistes'` | `Button` | Always visible | Sets `isScheduleModalOpen(true)` (`UI-ONLY`). |
| 2 | `L744` | `'Share Online Link'` / `'Lien en ligne'` | `Button` | Always visible | Copies `onlineBookingLink` and toggles `sharePopoverOpen` (`UI-ONLY`). |
| 3 | `L763` | `BeadTabs` (`appointments` / `hammam`) | Tab strip | Always visible | Switches `scheduleTab` (`UI-ONLY`). |
| 4 | `L787` | `'Copy'` / `'Copier'` | `Button` | When `sharePopoverOpen` | Copies link & shows toast (`UI-ONLY`). |
| 5 | `L791` | `'WhatsApp'` | `a` link | When `sharePopoverOpen` | Opens `https://wa.me/...` in new tab (`Navigation`). |
| 6 | `L880` | `t('salon_btn_prev_day')` | `button` | In `appointments` toolbar | Moves `selectedDate` -1 day (`UI-ONLY`). |
| 7 | `L890` | `t('salon_btn_today')` | `button` | In `appointments` toolbar | Sets `selectedDate` to today (`UI-ONLY`). |
| 8 | `L899` | Date picker | `input[type=date]` | In `appointments` toolbar | Updates `selectedDate` (`UI-ONLY`). |
| 9 | `L905` | `t('salon_btn_next_day')` | `button` | In `appointments` toolbar | Moves `selectedDate` +1 day (`UI-ONLY`). |
| 10 | `L1034` | Appointment card in slot | `button` | When slot occupied | Opens `KineticSlideOverInspector` for `apt` (`UI-ONLY`). |
| 11 | `L1070` | Empty/closed calendar slot | `button` | When slot unoccupied | Calls `handleOpenAddModal(time, stylist.id)` (even on closed/break slots!) (`UI-ONLY`). |
| 12 | `L1372` | `'Modifier le Rendez-Vous'` | `InspectorWideButton` | Inside Inspector (`overview`) | Closes inspector and opens `AppointmentModal` in edit mode (`UI-ONLY`). |
| 13 | `L1382` | `'Envoyer Confirmation WhatsApp'` | `a` link | Inside Inspector (`overview`) | Opens WhatsApp prefilled booking message (`Navigation`). |
| 14 | `L1496` | Payment method (`Cash`, `Card`, `MemberBalance`) | `LiveSegmentedControl` | In Quick Checkout modal | Sets `checkoutPaymentMethod` (`UI-ONLY`). |
| 15 | `L1513` | `'Annuler'` / `'Cancel'` | `Button` | In Quick Checkout modal | Closes Quick Checkout modal (`UI-ONLY`). |
| 16 | `L1521` | `'Valider'` / `'Confirm'` | `Button` | In Quick Checkout modal | Reserves rewards if applied + calls `checkoutAppointment(...)` (`REAL`). |

### 4B. `StylistScheduleModal.tsx` (`15` Direct Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 17 | `L142` | Schedule modal form | `form` | When `isOpen` | Calls `handleSave` -> `upsertStylistSchedule` (`REAL`). |
| 18 | `L154` | `'Stylist / Practitioner'` | `LabelSelect` | When `isOpen` | Selects `selectedStaffId` and reloads hours/time-off (`UI-ONLY`). |
| 19 | `L168` | `'Salon Closing Time'` | `LabelInput` (`time`) | When `isOpen` | Updates `closingTime` (`UI-ONLY`). |
| 20 | `L197` | Day enabled toggle | `input[type=checkbox]` | Per day (`0..6`) | Toggles `day.enabled` (`UI-ONLY`). |
| 21 | `L209` | Shift start time | `input[type=time]` | Per day (disabled if !enabled) | Updates `startTime` (`UI-ONLY`). |
| 22 | `L218` | Shift end time | `input[type=time]` | Per day (disabled if !enabled) | Updates `endTime` (`UI-ONLY`). |
| 23 | `L227` | Break start time | `input[type=time]` | Per day (disabled if !enabled) | Updates `breakStart` (`UI-ONLY`). |
| 24 | `L234` | Break end time | `input[type=time]` | Per day (disabled if !enabled) | Updates `breakEnd` (`UI-ONLY`). |
| 25 | `L258` | Time-off `'From'` | `LabelInput` (`date`) | Always | Sets `newOffStart` (`UI-ONLY`). |
| 26 | `L268` | Time-off `'To'` | `LabelInput` (`date`) | Always | Sets `newOffEnd` (`UI-ONLY`). |
| 27 | `L278` | Time-off `'Reason'` | `LabelInput` | Always | Sets `newOffReason` (`UI-ONLY`). |
| 28 | `L288` | `'Add'` time-off | `Button` | Always | Appends range to `timeOffRanges` (`UI-ONLY` until form saved). |
| 29 | `L303` | `'Remove time off'` | `button` | Per time-off range | Removes range from `timeOffRanges` (`UI-ONLY` until saved). |
| 30 | `L320` | `'Cancel'` | `Button` | Always | Calls `onClose()` (`UI-ONLY`). |
| 31 | `L323` | `'Save Schedule'` | `Button` (`submit`) | Disabled if `activeStaff.length === 0` | Submits schedule form -> `upsertStylistSchedule` (`REAL`). |

### 4C. `SalonHammamPanel.tsx` (`18` Direct Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 32 | `L189` | Hammam booking form | `form` | When `hammam` tab active | Submits `handleCreateSession` -> `createHammamSession` (`REAL`). |
| 33 | `L206` | `'Cabine Hammam'` | `LabelSelect` | Always | Sets `cabinName` (`UI-ONLY`). |
| 34 | `L221` | Gender block (`Women`, `Men`, `Private`) | `LiveSegmentedControl` | Always | Sets `genderBlock` (`UI-ONLY`). |
| 35 | `L235` | `'Registered Client (Optional)'` | `LabelSelect` | Always | Calls `handleClientPick` to autofill name/phone (`UI-ONLY`). |
| 36 | `L252` | `'Client Name *'` | `LabelInput` | Always | Sets `clientName` (`UI-ONLY`). |
| 37 | `L262` | `'Phone'` | `LabelInput` | Always | Sets `clientPhone` (`UI-ONLY`). |
| 38 | `L274` | `'Date'` | `LabelInput` (`date`) | Always | Sets `date` (`UI-ONLY`). |
| 39 | `L284` | `'Start'` | `LabelInput` (`time`) | Always | Sets `startTime` (`UI-ONLY`). |
| 40 | `L294` | `'End'` | `LabelInput` (`time`) | Always | Sets `endTime` (`UI-ONLY`). |
| 41 | `L307` | `'Seats'` | `LabelInput` (`number`) | Always | Sets `bookedCount` (`UI-ONLY`). |
| 42 | `L319` | `'Base Tariff (DZD)'` | `LabelInput` (`number`) | Always | Sets `basePriceDzd` (`UI-ONLY`). |
| 43 | `L333` | `'Attendant / Kessala'` | `LabelSelect` | Always | Sets `attendantId` (`UI-ONLY`). |
| 44 | `L356` | Add-on chip (`Savon Noir`, etc.) | `button` | Always (`HAMMAM_ADDONS`) | Toggles add-on in `selectedAddonIds` (`UI-ONLY`). |
| 45 | `L404` | `'Book Cabin'` / `'Réserver'` | `Button` (`submit`) | Disabled when `!slotCheck.allowed` | Submits form (`REAL` session write). |
| 46 | `L418` | Filter cabin (`All`, cab1, cab2) | `LiveSegmentedControl` | Above sessions list | Sets `cabinFilter` (`UI-ONLY`). |
| 47 | `L488` | `'Démarrer'` / `'Start'` | `Button` | When session status is `Reserved` | Calls `updateHammamSessionStatus(sess.id, 'InSession')` (`REAL`). |
| 48 | `L499` | `'Terminer'` / `'Complete'` | `Button` | When status `Reserved` or `InSession` | Calls `updateHammamSessionStatus(sess.id, 'Completed')` (`REAL`). |
| 49 | `L510` | `'Cancel Hammam session'` | `button` | When not `Cancelled`/`Completed` | Calls `updateHammamSessionStatus(sess.id, 'Cancelled')` (`REAL`). |

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- **Row Fan Actions (`L645-685`):** Quick Checkout (`checkout` -> modal) or View (`view` when completed/cancelled), Edit (`edit` -> `AppointmentModal`), Delete (`del` -> `deleteAppointment` with no confirm prompt).
- **Row Detail Actions (`L687-717`):** Start Chair (`Confirmed` -> `InChair`), Quick Checkout, View Inspector. Grid Custom Actions (`L1147-1168`): Checkout, Start (`Démarrer`).
- **Bulk Actions (`L1121-1133`):** `'Confirmer RDV'` (`batchUpdateAppointmentStatus(ids, 'Confirmed')`) + Bulk Delete (`batchDeleteAppointments(ids)`).
- **CSV Export (`L424-438`):** Exports `sortedDayAppointments` (respecting `selectedDate` + active filters) with English headers (`Date`, `Start`, `End`, `Stylist`, `Client`, `Service`, `Price`, `Status`, `Branch`). Note `salon_csv_filename` translation key is used for filename. No print layout on Scheduler.

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Loading (`L724`):** Renders `<SkeletonCalendarTimeline />`.
- **Empty State Locale Bug (`L1171`):** Passes `primaryActionLabel={t('salon_new_booking', language)}`, which is **missing** from `en.json`, `fr.json`, and `ar.json` (`cat_appointment.json`).
- **Hardcoded French (`19` AST `hardcodedStrings`):** Inspector tabs/sections (`Protocole & Styliste`, `Montant prestation`, `Détails règlement`, `Actions rapides`, `Informations créneau`, `· Post`, `RDV`) render French in English mode.
- **Role Differences:** Zero internal role checks in `AppointmentScheduleView`, `StylistScheduleModal`, or `SalonHammamPanel`.

---

## 13. Observations (Evaluation Only)
- **O-APT-SCH-01 (Calendar Hides Non-Half-Hour Slots & Ignores `slotIntervalMinutes`):** `renderCalendarView` matches `a.startTime === time` (`L1009`) against hardcoded 30-min `TIME_SLOTS` (`L88-111`), ignoring `categorySettings.slotIntervalMinutes`. Any appointment starting at e.g. `10:15` or outside `09:00..19:30` is invisible in Calendar view (though visible in List/Grid).
- **O-APT-SCH-02 (Missing Locale Key `salon_new_booking` & Duplicate `'registrations'` Route):** `L1171` references missing key `salon_new_booking`, rendering the raw key string on empty calendar/list states, while `App.tsx:2139-2140` routes `'registrations'` to the exact same `AppointmentScheduleView`.
- **O-APT-SCH-03 (Closed/Break Slots Open Creation Modal & French Hardcoding):** Clicking closed/break/day-off cells (`L1070-1089`) still opens `AppointmentModal` prefilled at that slot (relying on modal warnings instead of blocking), and all inspector card headers/labels in `AppointmentScheduleView` are hardcoded French.
