# Screen Sheet — `pos_inventory`: Home (`home`)

## 1. Header
- **Category:** `pos_inventory` (`CONFIRMED`: `src/components/screens/home/CoreServiceHomeViews.tsx:1015-1340`).
- **Roles:** All `10` roles defined in `POS_ROLES` (`roleCatalog.ts:403-544`): `owner`, `cashier`, `waiter`, `kitchen`, `shift_supervisor`, `stock_manager`, `optician`, `branch_manager`, `central_buyer`, `hq_controller`, plus runtime switcher sub-role `'staff'`.
- **Route / Screen Key:** `home` (`App.tsx:1345`).
- **Files:** `src/components/screens/home/CoreServiceHomeViews.tsx` (`PosHomeView`, `L1015-1340`).
- **What It Is For (1 line):** Role-switched POS landing workspace summarizing live cash drawer/shift status, daily gross revenue & ticket count, parked orders, low-stock alerts, revenue ledger, and quick launch actions.

---

## 2. Layout
1. **`HomeShell` (`L1125-1337`):** `roleKey={isStaff ? 'staff' : role}`, quick-action bar + dashboard link (`dashboard`).
2. **`HomeHeroRow` (`CATEGORY_HOME_RATIO.pos_inventory`):**
   - **Hero Anchor Card:** Open register count / `OPEN` vs `REGISTER CLOSED`, daily revenue vs ticket count (`sales` + `posCashSessions`), low-stock SKU count; CTA targets `'shop'`.
   - **Priority Preview Card:** When `isStaff`, renders `pos-orders-staff` (`Pending & Parked Orders`, target `'registrations'`); when executive/other, renders `pos-parked` (`Parked Carts`, target `'shop'`).
3. **`HomeOperationalRow`:**
   - **Staff branch (`isStaff`, `L1189-1255`):** `HomeKioskCard` (`pos-register-kiosk` -> `'shop'`), `pos-stock-staff` (`Low Stock Products` -> `'scheduler'`), `pos-parked-staff` (`Parked Carts` -> `'shop'`).
   - **Non-staff branch (`L1256-1325`):** `pos-inventory` (`Stock & Low Alerts` -> `'scheduler'`), `pos-orders` (`Tickets & Orders` -> `'registrations'`), `pos-finance` (`Cash Ledger & Register Z` -> `'finance'`), `pos-ledger-staff` (`Stock Movements`, rendered unconditionally when `!isStaff` -> `'history'`).
4. **`HomeLiveHistoryPod` (`L1328`) + `HomeSetupPod` (`L1330-1335`):** Tracks `products` & `receiptConfig`.

---

## 3. Data Shown & Computed Values
- **Selectors (`L1020-1040`):** `sales`, `products`, `posCashSessions`, `parkedOrders`, `activePosRole`.
- **Computations (`L1042-1122`):**
  - `openSession`: first `posCashSessions` with `status === 'open'`.
  - `todaySales`: non-voided, non-refunded sales matching today's local date (`grossToday`, `todayTickets`).
  - `lowStock`: `products` with `stockQuantity <= (reorderLevel ?? 5)`.
  - `parkedCount`: `parkedOrders.length`.
- Reads live Zustand/store selectors (no hardcoded mock data).

---

## 4–12. Controls, States, Role Differences, Vocabulary & Effect Trace
- Zero direct JSX interactive buttons inside `PosHomeView` (delegates card/button clicks to `HomeShell`, `HomeQuickAction`, `HomeAnchorCard`, `HomeKioskCard`, `HomePreviewCard`).
- **Role Differences (`CONFLICT` at `L1124`):** `const isStaff = role === 'staff';`. No checks exist for `cashier`, `waiter`, `kitchen`, `shift_supervisor`, `stock_manager`, `optician`, `branch_manager`, `central_buyer`, or `hq_controller`. As a result:
  - `kitchen` (allowed only `home, dashboard, registrations, preferences`) receives cards targeting blocked `'shop'`, `'scheduler'`, `'finance'`, `'history'`.
  - `waiter` (allowed `home, dashboard, shop, registrations, tasks, preferences`) receives `'scheduler'`, `'finance'`, `'history'`.
  - `stock_manager` & `optician` & `central_buyer` receive `'finance'` and `'history'` cards despite exclusion in `POS_ROLES`.
  - `hq_controller` (`isReadOnlyAuditor`) receives `'shop'`, `'scheduler'`, and `'registrations'` quick actions & cards despite exclusion in `POS_ROLES` (`roleCatalog.ts:539`).

---

## 13. Observations (Evaluation Only)
- **O-POS-HOM-01 (Binary `'staff'` Check Ignores All `10` Catalog Roles):** `PosHomeView.tsx:1124` evaluates `role === 'staff'` only, exposing forbidden route cards (`shop`, `scheduler`, `registrations`, `finance`, `history`) to `kitchen`, `waiter`, `stock_manager`, `optician`, `central_buyer`, and `hq_controller` (`CONFLICT` with `roleCatalog.ts:403-544`).
