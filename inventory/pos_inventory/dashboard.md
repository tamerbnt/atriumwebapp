# Screen Sheet — `pos_inventory`: Analytics Dashboard (`dashboard`, `analytics`)

## 1. Header
- **Category:** `pos_inventory` (`CONFIRMED`: `src/components/screens/pos/PosDashboardView.tsx:41`).
- **Roles:** In `POS_ROLES`, `dashboard` is in `allowedScreens` for `owner`, `cashier`, `waiter`, `kitchen`, `shift_supervisor`, `branch_manager`, and `hq_controller` (excluded for `stock_manager`, `optician`, `central_buyer`). When `activePosRole === 'staff'`, `App.tsx:2150-2152` routes `'dashboard'` to `PosRegisterView`, whereas `App.tsx:2166-2193` renders `PosDashboardView` for `'dashboard'` and `'analytics'`.
- **Route / Screen Key:** `dashboard`, `analytics`.
- **Files:**
  - `src/components/screens/pos/PosDashboardView.tsx` (`346L`; `1` direct AST interactive node)
  - `src/utils/dashboardSelectors/coreVerticals.ts` (`selectPosDashboard`, `L491-670`)
- **What It Is For (1 line):** Executive POS retail & cashier BI dashboard tracking net sales, margin vs average basket, hourly peak sales vs restocks, stock health breakdown, payment methods donut, and top-selling products.

---

## 2. Layout
Fixed 3-pod bento dashboard (`DashboardBentoFrame`, `L134-343`):
1. **`DashboardHeader` (`L144-154`):** Primary CTA `'Ouvrir Caisse'` / `'Open Register'` (`setScreen('shop')`, `L145`).
2. **Pod 1 (`equal` 2-col, `L156-206`):** `KpiSparkCard` (`Net Sales`, `DZD`) + `KpiDualMetricCard` (`Margin / Basket Avg`, `DZD` + `%`).
3. **Pod 2 (`split84`, `L208-262`):** `PillBarHistogram` (`Hourly Sales vs Restocks`) + `DonutChart` (`Payment Methods`, `DZD`).
4. **Pod 3 (`equal`, `L264-342`):** `CategoryHealthBars` (`Stock Health Status`: healthy / low / out of stock) + `RankedBarList` (`Top Selling Products`, `Revenue [DZD]` vs `Units`).

---

## 3. Data Shown & Computed Values
- **Selectors (`L52-58`):** `sales`, `products`, `stockMovements`, `activeBranchId`, `dashboardDateFilter`.
- **Selector (`selectPosDashboard`):** Aggregates non-voided, non-refunded `sales` and `products` (`stockQuantity`, `reorderLevel`, `costPrice`) + `stockMovements`.
- **Hardcoded Currency (`CONFIRMED`):** Lines `L103, 105, 174, 230, 255, 309` hardcode literal `'DZD'` instead of reading `businessConfig.currency`.

---

## 4. Controls (`1` Direct AST Interactive Node)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L145` | `'Ouvrir Caisse'` / `'Open Register'` / `'فتح الصندوق'` | `AtriumButton` | Always visible (no RBAC guard) | Calls `setScreen('shop')` (`Navigation`). |

---

## 5–12. Modals, Print/Export, States, Roles, Vocabulary & Effect Trace
- **Modals / Drawers / Print / Export:** None. Accepts unused props `{ onAddMember?, onOpenVoucherModal? }` (`L35-38`, passed by `App.tsx:2169-2170`, destructured cleanly? Wait: `PosDashboardView` destructures neither prop at `L41`!).
- **States:** Renders `<SkeletonDashboardPos />` when `showSkeleton && sales.length === 0 && products.length === 0` (`L122`); passes `isOffline`, `isTimedOut`, `lastSyncedAt`, `onRetry={retryCloudSync}`.
- **Role Differences (`CONFLICT`):** Zero internal RBAC checks; header CTA (`L145`) sends `kitchen` and `hq_controller` (`isReadOnlyAuditor`) to forbidden `'shop'`, which renders `AccessRestrictedView`.

---

## 13. Observations (Evaluation Only)
- **O-POS-DSH-01 (Unused Modal Callback Props & Forbidden Route CTA):** `PosDashboardViewProps` (`L35-38`) accepts `onAddMember` and `onOpenVoucherModal` from `App.tsx:2169-2170`, never destructures them (`L41`), and exposes `'Open Register'` (`setScreen('shop')`) to `kitchen` and `hq_controller` who are barred from `'shop'` (`CONFLICT`).
- **O-POS-DSH-02 (Hardcoded `DZD` Currency Strings):** `L103, 105, 174, 230, 255, 309` pass literal `'DZD'`, bypassing `businessConfig.currency`.
