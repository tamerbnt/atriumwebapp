# Screen Sheet — `trading_commercial`: Home (`home`)

## 1. Header
- **Category:** `trading_commercial` (`CONFIRMED`: `src/components/screens/home/CoreBusinessHomeViews.tsx:1565-1822`).
- **Roles:** All `9` roles defined in `TRADING_ROLES` (`src/utils/roleCatalog.ts:934-1068`): `gerant`, `commercial`, `magasinier`, `directeur_commercial`, `responsable_depot`, `comptable_daf`, `branch_depot_manager`, `purchasing_import_director`, `credit_controller`.
- **Route / Screen Key:** `home` (`App.tsx:1345`).
- **Files:** `src/components/screens/home/CoreBusinessHomeViews.tsx` (`TradingHomeView`, `L1565-1822`), `src/components/screens/home/homeActivityAdapters.ts` (`buildTradingHistorique`).
- **What It Is For (1 line):** B2B wholesale trading landing screen displaying credit over-limit alerts, open receivables total, warehouse valuation preview, commercial documents/purchases/partners/treasury cards, live trading activity timeline, and quick launch actions.

---

## 2. Layout
1. **`HomeShell` (`L1678-1820`):** `roleKey={role}`, `quickActions` bar (`3` buttons), `dashboardTarget="trading_dashboard"`, `testId="home-trading"`.
2. **`HomeHeroRow` (`CATEGORY_HOME_RATIO.trading_commercial`, `L1684-1749`):**
   - **Hero Anchor Card:** Eyebrow (`B2B WHOLESALE`), dynamic headline (checks `overLimitCount > 0`, else `salesDocs.length > 0`, else `warehouses.length > 0`, else `TRADING READY`), summary text (`receivablesTotal` in business currency across `salesDocs.length` & `warehouses.length`), `3` stat pills (`Ventes B2B`, `Achats`, `Dépôts`), CTA targets `'trading_dashboard'`.
   - **Priority Preview Card (`trd-warehouses`):** `Warehouses & Stock` (`warehouses.slice(0, 3)` with SKU count & `totalValuationDzd`), CTA targets `'trading_inventory'`.
3. **`HomeOperationalRow` (`L1751-1815`):** Renders `4` preview cards unconditionally for every role:
   - `trd-sales`: `Commercial Sales Docs` (`salesDocs.slice(0, 4)`) -> targets `'trading_sales'`.
   - `trd-purchases`: `Purchases & Receiving` (`purchaseDocs.slice(0, 4)`) -> targets `'trading_purchases'`.
   - `trd-directory`: `B2B Partners Directory` (`clients.slice(0, 3)`) -> targets `'trading_directory'`.
   - `trd-finance`: `Treasury & Catalog` (`receivablesTotal` headline KPI, reuses `salesRows.slice(0, 3)`) -> targets `'trading_finance'`.
4. **`HomeLiveHistoryPod` (`L1817`):** `buildTradingHistorique({ language, currency, branchName, salesDocs, purchaseDocs, warehouses })`.
5. **`HomeSetupPod` (`L1819`):** `roleKey={role}`.

---

## 3. Data Shown & Computed Values
- **Selectors (`L1577-1586`):** `activeTradingRole` (defaults `'gerant'`), `currency` (`businessConfig.currency || 'DZD'`), `branchName`, `commercialDocs`, `purchaseDocs`, `warehouses`, `b2bClients`, `products`.
- **Computations (`L1590-1654`):** Sums `clients.outstandingBalance` for `receivablesTotal`; slices first `4` sales docs, first `4` purchase docs, first `3` warehouses, first `3` B2B clients. No hardcoded mock arrays inside `TradingHomeView`.

---

## 4–12. Controls, States, Role Differences, Vocabulary & Effect Trace
- `0` direct JSX interactive controls inside `TradingHomeView.tsx`; all `3` Quick Actions and `6` card/anchor CTAs call `setScreenAction(...)` (`Navigation / UI-ONLY`).
- **Role Differences (`CONFLICT`):** `TradingHomeView` performs **zero role checks** (ignores `role` completely except passing `roleKey={role}` to `HomeShell` / `HomeSetupPod`). Every role receives the exact same `3` quick actions (`trading_sales`, `trading_purchases`, `trading_inventory`) and `6` destination links (`trading_dashboard`, `trading_inventory`, `trading_sales`, `trading_purchases`, `trading_directory`, `trading_finance`), conflicting with `TRADING_ROLES` (`roleCatalog.ts:934-1068`):
  - `commercial` (`allowedScreens` excludes `trading_purchases` and `trading_finance`) receives `trd-purchases` quick action + `trd-purchases` & `trd-finance` cards.
  - `magasinier` & `responsable_depot` (exclude `trading_dashboard`, `trading_directory`, `trading_finance`) receive the Hero anchor (`trading_dashboard`), `trd-directory`, and `trd-finance` cards.
  - `comptable_daf` & `credit_controller` (`isReadOnlyAuditor`) exclude `trading_inventory` and `trading_purchases` (for `credit_controller`) yet both receive `trd-inventory` quick action, `trd-warehouses`, and `trd-purchases` cards.
  - `purchasing_import_director` (excludes `trading_dashboard` and `trading_sales`) receives Hero anchor (`trading_dashboard`) + `trd-sales` quick action & card.
- **Vocabulary:** Card `trd-finance` (`L1804-1805`) is labeled `Treasury & Catalog` (`Trésorerie & Échéances` in FR) with subtitle `Cheques, balances & SKUs`, though it routes to `'trading_finance'`, not `'trading_catalog'`, and there is no Home card targeting `'trading_catalog'`.

---

## 13. Observations (Evaluation Only)
- **O-TRD-HOM-01 (Unconditional Executive Home Layout Across All 9 Roles):** `TradingHomeView` never branches on `role`, exposing blocked screen links (`trading_dashboard`, `trading_sales`, `trading_purchases`, `trading_inventory`, `trading_directory`, `trading_finance`) to restricted roles such as `commercial`, `magasinier`, `responsable_depot`, `comptable_daf`, `purchasing_import_director`, and `credit_controller` (`CONFLICT` with `roleCatalog.ts:934-1068`).
- **O-TRD-HOM-02 (`trd-finance` Subtitle/Label Mismatch & Missing Catalog Link):** `trd-finance` advertises `Treasury & Catalog` / `Cheques, balances & SKUs` while rendering `salesRows` and navigating to `trading_finance`; `trading_catalog` has no card or quick action on `TradingHomeView` (`CoreBusinessHomeViews.tsx:1804-1810`).
