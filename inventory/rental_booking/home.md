# Screen Sheet — `rental_booking`: Home (`home`)

## 1. Header
- **Category:** `rental_booking` (`CONFIRMED`: `src/components/screens/home/CoreBusinessHomeViews.tsx:1017-1258`).
- **Roles:** All `7` category roles (`owner`, `booking_agent`, `booking_manager`, `logistics_tech`, `caisse_compta`, `branch_manager`, `fleet_auditor`) (`CONFIRMED`: `src/utils/roleCatalog.ts:670-775`).
- **Route / Screen Key:** `home` (`CONFIRMED`: `src/App.tsx:1318`, `src/components/screens/home/CategoryHomeRouter.tsx:79`).
- **Files:**
  - `src/components/screens/home/CoreBusinessHomeViews.tsx` (`VenueHomeView`, `L1017-1258`; `0` direct AST interactive nodes — delegates to shared `HomeShell`, `HomeHeroRow`, `HomeAnchorCard`, `HomeOperationalRow`, `HomePreviewCard`, `HomeLiveHistoryPod`, `HomeSetupPod`)
  - `src/components/screens/home/homeActivityAdapters.ts` (`buildVenueHistorique`, `L620-671`)
- **How Reached:** Default landing screen after sign-in, Sidebar `'Home'` link (`Sidebar.tsx:2347-2349`), TopBar breadcrumb root, or Command Palette (`home`).
- **What It Is For (1 line):** Venue/fleet/equipment reception cockpit displaying tentative/active booking counts, held caution escrow total, preview cards into the 5 core venue modules, live booking/deposit history feed, and executive setup checklist.

---

## 2. Layout
Fixed 4-row vertical bento layout inside `HomeShell` (`L1113-1256`, `data-testid="home-venue"`):
1. **Header (`HomeShell`):** Greeting + role subtitle (`roleKey={role}`) + `Quick actions` dropdown (`2` static actions + `'New Task'` if Tasks enabled) + `'Dashboard'` header CTA (`dashboardTarget="dashboard"`).
2. **Row 1 — `HomeHeroRow` (`CATEGORY_HOME_RATIO.rental_booking` split):**
   - Left (`HomeAnchorCard`): Dark hero anchor (`'SPACES & RENTALS'` / `'ESPACES & LOCATIONS'` / `'القاعات والتأجير'`) -> clicking navigates to `'dashboard'`.
   - Right (`HomePreviewCard` `tone="brown"`): Priority card `'Booking Timeline'` (`id: 'venue-timeline'`, `targetScreen: 'scheduler'`).
3. **Row 2 — `HomeOperationalRow` (`'Venue Spaces'` / `'Espaces & Locations'` / `'مساحات التأجير'`):** `4` `HomePreviewCard` cards (`venue-bookings` -> `'registrations'`, `venue-units` -> `'shop'`, `venue-renters` -> `'members'`, `venue-finance` -> `'finance'`).
4. **Row 3 — `HomeLiveHistoryPod`:** Chronological feed from `buildVenueHistorique()` (`2` filter chips: `booking`, `deposit`).
5. **Row 4 — `HomeSetupPod`:** 5-step Venue setup checklist rendered for executive roles.

---

## 3. Data Shown
- **Store Selectors (`L1019-1030`):** `activeRentalRole || 'owner'`, `currency` (`'DZD'` fallback), `branchName` (`'Espaces'` fallback), `rentableUnits`, `rentalBookings`, `rentalRenters`, `securityDeposits`.
- **Computed KPI (`L1032-1035`):** `heldDepositsTotal = sum(deposits where status === 'Held')`.
- **Anchor Card Headline (`L1124-1152`):** `"{N} TENTATIVE"` if tentative bookings > 0, else `"{N} BOOKINGS"`, else `"{avail}/{total} SPACES FREE"`, else `"SPACES READY"`. Footer stats: `Bookings` (`bookings.length`), `Available` (`units.Available.length`), `Deposits` (`deposits.Held.length`).
- **Preview Cards:**
  - `venue-timeline` (`scheduler`): `bookingRows.slice(0, 3)`; count = `bookings.length`; countLabel = `"{confirmed + checkedIn} confirmed"`.
  - `venue-bookings` (`registrations`): `bookingRows` (`bookings.slice(0, 4)`); count = `bookings.length`.
  - `venue-units` (`shop`): `unitRows` (`units.slice(0, 4)`), trailing `{hourlyRate}/h`.
  - `venue-renters` (`members`): `renterRows` (`renters.slice(0, 3)`), trailing `{totalBookings} rés.`.
  - `venue-finance` (`finance`): `depositRows` (`deposits.slice(0, 3)`), countLabel = `formatMoney(heldDepositsTotal)`.
- **Live Historique (`homeActivityAdapters.ts:620-671`):** First `10` bookings (`categoryKey: 'booking'`, links to `'scheduler'`) + first `6` deposits (`categoryKey: 'deposit'`, links to `'finance'`; `sortKey` hardcoded to `'2026-02-dep'`!). Sorted descending by `sortKey`. Omits `rentalAssetLogs`, `rentalCoworkingSubscriptions`, and `unifiedDocuments`.

---

## 4. Controls
*(Zero direct interactive nodes in `CoreBusinessHomeViews.tsx`; all shared Home controls are tracked in `G0-HOM-*` in `elements.csv`.)*
- **Quick Actions (`L1097-1110`):**
  1. `'New booking'` / `'Nouvelle réservation'` / `'حجز جديد'` -> `setScreenAction('registrations')`
  2. `'Venue timeline'` / `'Planning des salles'` / `'مخطط القاعات'` -> `setScreenAction('scheduler')`
- **Dashboard Button (`L1116`):** Always `dashboardTarget="dashboard"`.

---

## 5. Row and Bulk Actions
- Clicking any `HomePreviewCard` card or row navigates to the card's `targetScreen`; `HomeLiveHistoryPod` rows expand inline and offer an `'Open'` button linking to `'scheduler'` or `'finance'`. No bulk selection bar.

---

## 6. Detail Drawers and Inspectors
- Inline expandable event detail rows inside `HomeLiveHistoryPod` only.

---

## 7. Modals and Popups
- Quick Actions dropdown menu in `HomeShell`.

---

## 8. Print and Export
- None on Home.

---

## 9. States
- Each `HomePreviewCard` shows its localized empty state and CTA when its underlying slice is empty (`No scheduled slots`, `No bookings yet`, `No rentable units yet`, `No renters listed`, `No deposits recorded`).

---

## 10. Role Differences
- `VenueHomeView` reads `role = s.activeRentalRole || 'owner'` **only** to pass `roleKey={role}` into `HomeShell` (`L1114`) and `HomeSetupPod` (`L1255`) — it performs **zero role branching** on `quickActions`, `dashboardTarget`, hero anchor, operational cards, or `buildVenueHistorique`!

---

## 11. Vocabulary
- Uses `l3(language, fr, en, ar)` exclusively (`0` `t()` calls).
- Hardcoded unit suffixes across languages: `' pers.'` (`L1054`), `'/h'` (`L1055`), `' rés.'` (`L1067`), and branch fallback `'Espaces'` (`L1023`).

---

## 12. What Each Control Does
- Every anchor, preview card, quick action, Dashboard CTA, and Historique row executes **Navigation (`UI-ONLY`)** via `setScreenAction(...)`.

---

## 13. Observations (Evaluation Only)
- **O-REN-HOME-01 (Role-Agnostic Home Exposes Restricted Targets):** Because `VenueHomeView` never filters cards or `quickActions` against `roleCatalog.ts:670-775`:
  - `logistics_tech` (`allowedScreens: ['home', 'scheduler', 'shop', 'tasks', 'preferences']`) is shown `Dashboard`, `New booking` quick action, hero anchor -> `dashboard`, `Bookings` (`registrations`), `Renters Directory` (`members`), `Deposits & Cash` (`finance`), and deposit Historique rows -> all `5` route to `<AccessRestrictedView />` (`CONFLICT` with `roleCatalog.ts:727`).
  - `booking_agent` (lacks `'finance'`) sees `Deposits & Cash` (`finance`) card and deposit Historique rows -> `<AccessRestrictedView />`.
  - `caisse_compta` (lacks `'scheduler'`, `'shop'`) sees `Booking Timeline` (`scheduler`), both Quick Actions, `Rentable Units` (`shop`), and booking Historique rows -> `<AccessRestrictedView />`.
  - `fleet_auditor` (`allowedScreens: ['home', 'dashboard', 'shop', 'bi_reports', 'history', 'preferences']`) sees Quick Actions (`registrations`, `scheduler`), `Booking Timeline` (`scheduler`), `Bookings` (`registrations`), `Renters Directory` (`members`), `Deposits & Cash` (`finance`), and all Historique row targets (`scheduler`, `finance`) -> all `5` route to `<AccessRestrictedView />` (`CONFLICT` with `roleCatalog.ts:771`).
- **O-REN-HOME-02 (Hardcoded Deposit Sort Key):** `buildVenueHistorique` (`homeActivityAdapters.ts:658`) assigns `sortKey: '2026-02-dep'` to every deposit regardless of `collectedAt`/`releasedAt`, clustering all deposits identically in the chronological stream (`CONFIRMED`).
