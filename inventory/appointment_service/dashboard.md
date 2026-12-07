# Screen Sheet — `appointment_service`: Executive Dashboard (`dashboard`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`: `src/components/screens/appointment/AppointmentDashboardView.tsx:53`).
- **Roles:** In `roleCatalog.ts:309-401`, `dashboard` is in `allowedScreens` for `owner`, `stylist`, `reception_caisse`, `salon_manager`, and `branch_director` (excluded for `stock_buyer`). **Routing Conflict:** `App.tsx:2098` renders `SalonQuickChairKiosk` **only** when `activeAppointmentRole === 'staff'`; `stylist` and `reception_caisse` both receive `AppointmentDashboardView` (`App.tsx:2117-2123`).
- **Route / Screen Key:** `dashboard` (`CONFIRMED`: `src/App.tsx:2098-2123`).
- **Files:**
  - `src/components/screens/appointment/AppointmentDashboardView.tsx` (`380L`; `1` direct AST interactive node)
  - `src/utils/dashboardSelectors/coreVerticals.ts` (`selectAppointmentDashboard`, `L288-489`)
- **How Reached:** Sidebar `'Dashboard'` (`owner`, `stylist`, `reception_caisse`, `salon_manager`, `branch_director`), TopBar switcher, Home Anchor CTA, or Command Palette (`dashboard`).
- **What It Is For (1 line):** Salon BI dashboard displaying service + retail revenue, no-show & cancellation rates, daily service/retail stacked split, category mix, stylist hourly timeline, chair occupancy, and stylist leaderboard.

---

## 2. Layout
Fixed 3-pod bento dashboard inside `DashboardBentoFrame` (`L157-377`):
1. **Header Slot (`DashboardHeader`, `L167-178`):** Single primary `AtriumButton` (`Nouveau RDV` / `New Booking` / `موعد جديد`).
2. **Pod 1 — KPIs (`DashboardPod`, `equal` 2-col, `L180-235`):**
   - `KpiSparkCard`: `Services & Retail Revenue` (filter `fullTf`, currency `DZD`).
   - `KpiMetricInverseCard`: `No-Show & Cancellations` (% rate + delta + lost slot count, filter `compactTf`).
3. **Pod 2 — Streams (`DashboardPod`, `split84`, `L237-290`):**
   - `StackedBarChart` (`wide8`): `Services vs Retail` daily split (`services` vs `retail`, filter `compactTf`, currency `DZD`).
   - `DonutChart` (`side4`): `Service Category Mix` (revenue by service category, filter `compactTf`, currency `DZD`).
4. **Pod 3 — Floor (`DashboardPod`, `equal`, `L292-371`):**
   - `ResourceTimeline` (`full` span): `Stylist Schedule` (top `6` stylists, AM/PM/All filter `shiftOptions`, `nowHour` quarter-hour marker).
   - `CapacityWaffle` (`half`): `Chair Occupancy` (`occupied` InChair vs `totalChairs`, filter `All` vs `Active`).
   - `RankedBarList` (`half`): `Stylist Leaderboard` (`criteria`: `Revenue` [DZD], `Bookings`, `Tips` [DZD]).
5. **Embedded Modal (`L373-376`):** `<AppointmentModal isOpen={isNewAptModalOpen} onClose={() => setIsNewAptModalOpen(false)} />`.

---

## 3. Data Shown
- **Store Selectors (`L62-71`):** `appointments`, `servicesCatalog`, `staff`, `salonWorkstations` (fallback `INITIAL_SALON_WORKSTATIONS`), `sales`.
- **Selector (`selectAppointmentDashboard`, `coreVerticals.ts:288-489`):**
  - `totalRevenue` & `revenueSpark`: sums `appointments` (`status !== 'Cancelled' && !== 'NoShow'`) `(price + retailProductsTotal)` + `sales` (`status !== 'Voided' && !== 'Refunded'`).
  - `noShowRate`: `%` of `NoShow` or `Cancelled` appointments in window vs prior period.
  - `occupiedChairs`: count of `appointments` where `status === 'InChair'`.
  - `totalChairs`: `workstations.length` (or active `staff.length` when empty); note `SalonQuickChairKiosk.tsx:246` uses a different 4-station hardcoded list (`ws_1..ws_4`) instead of `salonWorkstations`.
  - `resources` & `blocks`: up to `6` stylists; excludes `Cancelled`; timeline window `08:00..21:00` (`am`: `8..14`, `pm`: `13..21`).
  - `donutSegments`: joins `appointment.serviceId` to `servicesCatalog` category.
  - `rankedStylists`: aggregates `revenue`, `bookings`, `tips` (`Cancelled`/`NoShow` excluded).
- **Currency Hardcoding (`CONFIRMED`):** Lines `L111, 113, 198, 255, 280` pass literal `'DZD'` strings instead of `businessConfig.currency`.

---

## 4. Controls (`1` Direct AST Interactive Node)
| # | Line | Control | Type | Visible / Disabled Conditions | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L169` | `'New Booking'` / `'Nouveau RDV'` / `'موعد جديد'` | `AtriumButton` | Always visible & enabled (no RBAC gate) | Sets `isNewAptModalOpen(true)` to open `AppointmentModal` (`UI-ONLY` until saved). |

*(Chart-level filter dropdowns/toggles are internal to `KpiSparkCard`, `KpiMetricInverseCard`, `StackedBarChart`, `DonutChart`, `ResourceTimeline`, `CapacityWaffle`, and `RankedBarList` via `makeFilter` -> `useCardFilters`.)*

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- Opens `AppointmentModal` (`L373-376`) in create mode (`isOpen={isNewAptModalOpen}`). No drawers, tables, print, or CSV export on `AppointmentDashboardView`.

---

## 9. States & 10. Role Differences
- **Loading / Offline / Error (`L145-166`):** Shows `<SkeletonDashboardSalon />` when `showSkeleton && appointments.length === 0`; propagates `isOffline`, `isTimedOut`, `lastSyncedAt`, and `onRetry={retryCloudSync}`.
- **Empty:** Each chart widget renders localized `emptyMessage` when its dataset is empty.
- **Role Differences (`CONFIRMED`):** Zero internal role checks in `AppointmentDashboardView.tsx`. `AppointmentDashboardViewProps` declares `{ onAddMember?, onOpenVoucherModal? }` (`L48-51`), passed by `App.tsx:2120-2121`, **but the component destructures neither prop** (`L53`). Also `stylist` lands on this BI dashboard rather than `SalonQuickChairKiosk` (`App.tsx:2098`).

---

## 11. Vocabulary & 12. Effect Trace
- Trilingual `localizeText(language, fr, en, ar)`, `getDashboardPodTitle`, and `getDashboardHelpText` used throughout. Currency literals `'DZD'` are hardcoded at `L111, 113, 198, 255, 280`.
- **Effect Trace:** Header CTA (`L169`) opens `AppointmentModal` (`UI-ONLY`); `onRetry` calls `retryCloudSync` (`REAL`); `RankedBarList` / card filters update local `useCardFilters` state (`UI-ONLY`).

---

## 13. Observations (Evaluation Only)
- **O-APT-DSH-01 (Unused Modal Callback Props):** `AppointmentDashboardViewProps` (`L48-51`) accepts `onAddMember` and `onOpenVoucherModal` (supplied by `App.tsx:2120-2121`), yet `L53` omits props destructuring completely, rendering both props dead.
- **O-APT-DSH-02 (Hardcoded `DZD` Currency & `stylist` Routing Mismatch):** All 5 currency config sites (`L111, 113, 198, 255, 280`) hardcode `'DZD'`, ignoring `businessConfig.currency`. Additionally, because `App.tsx:2098` routes only `activeAppointmentRole === 'staff'` to `SalonQuickChairKiosk`, users with `roleCatalog.ts` role `'stylist'` receive this executive dashboard instead (`CONFLICT`).
