# Screen Sheet — `membership_session`: Group Classes Scheduler & Courts (`scheduler`)

## 1. Header
- **Category:** `membership_session` (`CONFIRMED`: `src/components/screens/membership/MembershipSchedulerView.tsx:48`, `MembershipCourtsPanel.tsx:21`).
- **Roles:** Allowed in `roleCatalog.ts:202-307` for `owner`, `coach`, `club_manager`, `branch_manager`. *(Blocked for `'front_desk'`, `'cashier_shop'`, `'hq_auditor'`, and `'staff'`.)*
- **Route / Screen Key:** `scheduler` (`CONFIRMED`: `src/App.tsx:2070-2071`).
- **Files:**
  - `src/components/screens/membership/MembershipSchedulerView.tsx` (`1447L`; `27` direct AST interactive nodes)
  - `src/components/screens/membership/MembershipCourtsPanel.tsx` (`446L`; `23` direct AST interactive nodes)
- **How Reached:** Sidebar `'Schedule'`, Home `'Today Priority Schedule'` (`gym-schedule`), Quick Action `'Class schedule'`, or Command Palette (`scheduler`).
- **What It Is For (1 line):** Weekly group-class timetable and roster enrollment workspace paired with a Courts, Pool Lanes & Sports Resources reservation sub-tab.

---

## 2. Layout
1. **Header (`ScreenHeaderBar`, `L739`):** Title `terminology.scheduler`, `extraActions` (`Duplicate Week`, `SecondaryAction` unused), Primary CTA `+ schedule_new_session` (`New Session`).
2. **Top Section `BeadTabs` (`L750`):** Switches between `'classes'` (Classes & Schedule) and `'courts'` (Courts & Resources -> renders `<MembershipCourtsPanel />`).
3. **Classes Section (`schedulerSectionMode === 'classes'`):**
   - `ScreenKpiBanner` (`L789`): `3` KPI cards (Active Sessions / Total Weekly Classes, `Enrolled Athletes` clickable filter toggle, Dark Card `Peak Capacity` showing `totalCapacity` and `Math.round(occupied/total * 100)%` fill rate).
   - `ScreenPod` (`L819`): `ScreenCollectionToolbar` (Search, Quick Availability filters `All`/`Available`/`Full`, Filter Modal trigger, `3`-way ViewMode `list` / `grid` / `calendar`, Custom `Toggle Fullscreen` button, CSV Export) + `TabTransitionPanel`:
     - In `'calendar'` mode: Weekday `BeadTabs` (`Monday..Sunday`) + Time-of-day groups (`Morning < 12:00`, `Afternoon 12..17`, `Evening >= 17`) with clickable session cards.
     - In `'list'` or `'grid'` mode: `UniversalDataCollection` with multi-select, pin toggles, sorting, row delete, bulk delete.
4. **Overlays (`Classes`):** `KineticFilterModal` (Branch, Day of Week, Coach, Category, Availability), `KineticSlideOverInspector` (`3` tabs: Overview, Roster & Waitlist, Room & Coach), and `3` `<Modal>` dialogs (Add Session `L1187`, Enroll Member `L1280`, Duplicate Week `L1385`).
5. **Courts Section (`MembershipCourtsPanel.tsx`):** Header pod (`+ Add Court / Resource`, `Book Slot`), Grid of `courtUnits` cards (`rentableUnits` filtered by `isGymCourtOrResourceUnit`), Reservations list (`rentalBookings` filtered to `courtUnitIds`), and 2 `KineticModalShell` dialogs (Add Unit `L288`, Book Court `L351`).

---

## 3. Data Shown
- **Classes Selectors (`MembershipSchedulerView.tsx:50-75`):** `scheduleEvents`, `classEnrollments`, `members`, `branches`, `currentBranch`, sync flags. *(Note: `coachConfirmed` badge stored per session; never reads `categorySettings.studioCapacity` — modal defaults `newCapacity` to hardcoded `20`.)*
- **Courts Selectors (`MembershipCourtsPanel.tsx:26-34`):** Reuses rental slices `rentableUnits` & `rentalBookings` filtered via `isGymCourtOrResourceUnit` (`court`, `lane`, `studio`), plus `members`. All amounts hardcoded `'DZD'` (`L82, 125, 205, 240`).
- **Missing Locale Keys (`CONFIRMED`):** Add Session Modal (`L1190-1234`) invokes `t()` on `6` keys absent from `en.json`, `fr.json`, and `ar.json`:
  - `schedule_modal_title`
  - `schedule_field_title`
  - `schedule_field_category`
  - `schedule_field_capacity`
  - `schedule_field_start_time`
  - `schedule_field_end_time`
  *(So raw key identifiers render literally as field labels.)*

---

## 4. Controls (`27` Scheduler + `23` Courts = `50` Direct AST Interactive Nodes — Reconciled)

### A. Scheduler (`MembershipSchedulerView.tsx` — `27` Nodes)
| # | Line | Control | Location / Condition | Effect |
|---|---|---|---|---|
| 1 | `L616` | Weekday `BeadTabs` | `'calendar'` viewMode | Sets `selectedDay` (`1..7`) (`UI-ONLY`). |
| 2 | `L672` | Session card `button` | `'calendar'` time-of-day blocks | Opens `KineticSlideOverInspector` for session (`UI-ONLY`). |
| 3 | `L750` | `'Classes' \| 'Courts'` `BeadTabs` | Top of screen | Toggles `schedulerSectionMode` (`UI-ONLY`). |
| 4 | `L847` | `'Toggle Fullscreen'` icon `button` | Toolbar `extraTrailingControls` | Toggles DOM Fullscreen API (`UI-ONLY`; hardcoded EN `title`). |
| 5 | `L1045` | Enrollment `'Cancel'` `button` | Inspector `'attendance'` tab | **Immediate** `cancelClassEnrollment(ce.id)` + auto-promotes waitlisted member + toast (`REAL`). |
| 6 | `L1070` | `'Enroll Member in Session'` `InspectorWideButton` | Inspector `'attendance'` tab | Opens `Enroll Member` modal (`UI-ONLY`). |
| 7–13 | `L1193-1252` | Add Session Modal inputs (`7` `LabelInput`s: Title, Category, Capacity, Start, End, Trainer, Room) | Add Session Modal | Updates new session draft state (`UI-ONLY`). *(No `Day of Week` input inside modal; saves to `dayOfWeek: selectedDay`!)* |
| 14 | `L1263` | Add Session `'Cancel'` `AtriumButton` | Add Session Modal | Closes Add modal (`UI-ONLY`). |
| 15 | `L1266` | Add Session `'Save Schedule'` `AtriumButton` | Add Session Modal | Calls `handleSaveNewSession` -> `addScheduleEventAction` (`REAL`). |
| 16–18 | `L1301, 1307, 1310` | Enroll Member `<select>` + `<option>` templates (2) | Enroll Modal | Sets `enrollMemberId` (`UI-ONLY`). |
| 19 | `L1339` | Waitlist/Roster `'Cancel'` `button` | Enroll Modal existing list | **Immediate** `cancelClassEnrollment(ce.id)` (`REAL`). |
| 20 | `L1365` | Enroll `'Cancel'` `AtriumButton` | Enroll Modal | Closes Enroll modal (`UI-ONLY`). |
| 21 | `L1368` | Enroll `'Confirm Enrollment'` `AtriumButton` | Disabled if `!enrollMemberId` | Calls `enrollMemberInClass(eventId, memberId)` (`REAL`). |
| 22–25 | `L1409, 1414-1416` | Duplicate Week Day Offset `<select>` + `3` `<option>`s (`0`, `+1`, `+2`) | Duplicate Week Modal | Sets `duplicateDayOffset` (`UI-ONLY`). |
| 26 | `L1421` | Duplicate Week `'Cancel'` `AtriumButton` | Duplicate Week Modal | Closes Duplicate modal (`UI-ONLY`). |
| 27 | `L1424` | Duplicate Week `'Duplicate Sessions'` `AtriumButton` | Duplicate Week Modal | Calls `duplicateScheduleWeek({ selectedIds, dayOffset })` + clears selection (`REAL`). |

### B. Courts & Resources (`MembershipCourtsPanel.tsx` — `23` Nodes)
| # | Line | Control | Location / Condition | Effect |
|---|---|---|---|---|
| 1 | `L152` | `'Add Court / Resource'` `Button` | Header | Opens Add Unit modal (`UI-ONLY`). |
| 2 | `L157` | `'Book Slot'` `Button` | Header (if `courtUnits.length > 0`) | Calls `openBookModal()` (`UI-ONLY`). |
| 3 | `L213` | Card `'Book Slot'` `Button` | Per court card | Calls `openBookModal(unit.id)` preselecting court (`UI-ONLY`). |
| 4 | `L256` | Complete booking icon `button` | Reservation row (if `status === 'Confirmed'`) | Sets `status: 'Completed', paidAmount: totalAmount, balanceDue: 0` via `updateRentalBooking` (`REAL`). |
| 5 | `L272` | Cancel booking icon `button` | Reservation row (if `Confirmed` or `Tentative`) | Sets `status: 'Cancelled'` (`REAL`). |
| 6–12 | `L304-343` | Add Court Modal: Close `button`, `form`, Name `LabelInput`, Type `LabelSelect`, Rate `LabelInput`, Cancel `Button`, Save `Button` | Add Court Modal | Creates court/lane/studio (`createRentableUnitAction`) with hardcoded `'DZD'`, capacities `4`/`6` (`REAL`). |
| 13–23 | `L367-436` | Book Court Modal: Close `button`, `form`, Resource `LabelSelect`, Member/Guest `LabelInput`, Phone `LabelInput`, Date `LabelInput`, Start `LabelInput`, End `LabelInput`, Total `LabelInput`, Cancel `Button`, Confirm `Button` | Book Court Modal (`Confirm` disabled if `!selectedUnitId`) | Calls `createRentalBooking` with hardcoded `'DZD'` and `depositAmount: 0` (`REAL`). |

---

## 5. Exports, Modals & Workflows
- **CSV Export (`MembershipSchedulerView.tsx:308`):** `atrium-schedule-YYYY-MM-DD.csv`. *Inconsistency:* In `'calendar'` mode exports only `currentDayEvents`, whereas `'list'`/`'grid'` exports `sortedCollectionEvents` across all days.
- **Coach Confirmation:** Inspector `'room'` tab lets coaches toggle `coachConfirmed` on an event (`step5_confirm_coach_action`).
- **Courts Overlap Check:** `handleSaveBooking` (`MembershipCourtsPanel.tsx:94-133`) performs **no** time-overlap validation before calling `createRentalBooking`.

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Empty State:** Courts empty card renders CTA to add first unit (`L165-186`).
- **Role Differences (`CONFIRMED`):** Zero internal role checks inside `MembershipSchedulerView` or `MembershipCourtsPanel`. `coach` (`allowedScreens` includes `scheduler`) has unrestricted ability to delete/bulk-delete sessions, duplicate weeks, enroll/cancel members, and create/complete/cancel facility court bookings.

---

## 13. Observations (Evaluation Only)
- **O-MEM-SCH-01 (`6` Missing Locale Keys Render Raw Identifiers):** `schedule_modal_title`, `schedule_field_title`, `schedule_field_category`, `schedule_field_capacity`, `schedule_field_start_time`, and `schedule_field_end_time` are missing in all `3` locale files (`en.json`, `fr.json`, `ar.json`), causing raw `schedule_*` strings to appear in the Add Session dialog (`CONFIRMED`).
- **O-MEM-SCH-02 (Missing Day Selector, Default Capacity `20`, Unchecked Court Overlaps):**
  - Add Session modal has no Day-of-Week field and silently pins new classes to `selectedDay`, while `newCapacity` defaults to `20` (ignoring `categorySettings.studioCapacity`).
  - Canceling a class enrollment executes with 1 click and zero confirmation dialog (`L1047, 1341`).
  - CSV export scope silently flips between single-day (`'calendar'`) and multi-day (`'list'`/`'grid'`).
  - `MembershipCourtsPanel` does not validate conflicting time slots on `createRentalBooking` (`L94-133`) and hardcodes `DZD` (`L205, 240`).
