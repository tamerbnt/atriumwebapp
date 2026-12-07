# Screen Sheet — `trading_commercial`: Dashboard (`trading_dashboard` / `dashboard` / `analytics`)

## 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts:934-1068`) for `gerant` (`dashboard`, `trading_dashboard`, `analytics`), `commercial` (`trading_dashboard`), `directeur_commercial` (`trading_dashboard`, `analytics`), `comptable_daf` (`trading_dashboard`), and `branch_depot_manager` (`trading_dashboard`). Blocked for `magasinier`, `responsable_depot`, `purchasing_import_director`, and `credit_controller`.
- **Route / Screen Keys:** `'dashboard'`, `'trading_dashboard'`, `'analytics'` (`App.tsx:1536-1538, 1553-1554`; Sidebar item id `'trading_dashboard'`).
- **File:** `src/components/screens/trading/TradingDashboardView.tsx` (`374L`; `1` direct AST interactive node).
- **What It Is For (1 line):** Bento executive dashboard visualizing B2B sales turnover, credit exposure, sales-vs-purchases cash flow, client credit limit utilization, margin waterfall, stock valuation treemap, and partner exposure bubble chart.

---

## 2. Layout
1. **`DashboardBentoFrame` (`L153-364`):** Handles offline/sync-timeout banner and retry hook.
2. **`DashboardHeader` (`L163-174`):** Contains primary CTA `+ Nouveau document B2B` / `New B2B Doc`.
3. **Pod 1 (`getDashboardPodTitle('trading', 'commercial', language)`, `split75` grid, `L176-282`):**
   - `KpiSparkCard` (`Chiffre d'affaires B2B` / `B2B Sales Turnover`)
   - `KpiMetricInverseCard` (`Encours créances B2B` / `B2B Credit Exposure`)
   - `StackedBarChart` (`Ventes B2B vs Achats` / `Sales vs Purchases Flow`)
   - `BulletChart` (Client credit caps & utilization alerts)
4. **Pod 2 (`getDashboardPodTitle('trading', 'risk', language)`, `split57` / bento grid, `L284-362`):**
   - `WaterfallChart` (Commercial margin / net cash bridge)
   - `SquarifiedTreemap` (Stock valuation by depot or product)
   - `BubbleScatterChart` (Client exposure vs payment risk scatter)
5. **Embedded Modal (`L366-371`):** `<CommercialDocComposerModal isOpen={isComposerOpen} initialType="facture" />`.

---

## 3. Data Shown & Computed Values
- **Selector (`L56-65`):** `commercialDocs`, `purchaseDocs`, `b2bClients`, `products`, `warehouses`.
- **Computation (`L126-139`):** Calls `selectTradingDashboard({ commercialDocs, purchaseDocs, b2bClients, warehouses, products, period: '30d', cardFilters: filters, language })` (`src/utils/dashboardSelectors/coreVerticals.ts`). Reads real store state; chart cards use per-card local filter state (`useCardFilters`: `turnover`, `flow`, `receivables`, `bullets`, `waterfall`, `treemap`, `bubble`).
- **Currency (`L194, 220, 247`):** Explicitly passes `currency="DZD"` instead of reading `selectCurrentBusinessConfigFromState(s).currency`.

---

## 4–12. Controls, Modals, States, Role Differences & Effect Trace
- **Direct Interactive Controls (`1` AST node — `TRD-DSH-001`):**
  - `L165` `AtriumButton`: `'New B2B Doc'` / `'Nouveau document B2B'` / `'وثيقة تجارية جديدة'` -> `onClick={() => setIsComposerOpen(true)}` (`UI state / UI-ONLY`). Opens `CommercialDocComposerModal` defaulted to `initialType="facture"`.
- **Card Filter Chips (`makeFilter`):** Per-card timeframe (`fullTf` / `compactTf`) and threshold toggles (`all`/`over75`, `all`/`watch`, `warehouse`/`product`, `all`/`watch`/`normal`).
- **Skeleton / Empty States:** When `showSkeleton && commercialDocs.length === 0 && products.length === 0`, renders `<SkeletonDashboardTrading />` (`L141-150`); each chart handles empty state individually via `resolveChartState(...)`.
- **Role Differences (`CONFLICT`):** `TradingDashboardView` does not inspect `activeTradingRole` or `perms.isReadOnlyAuditor`. Although `credit_controller` (`isReadOnlyAuditor`) is blocked from `trading_dashboard` in `roleCatalog.ts`, if any read-only or restricted role lands on `'dashboard'`/`'trading_dashboard'`, `+ New B2B Doc` remains active and opens `CommercialDocComposerModal`. Also `'analytics'` routes `gerant` & `directeur_commercial` identically to `<TradingDashboardView />` (`App.tsx:1553-1554`).

---

## 13. Observations (Evaluation Only)
- **O-TRD-DSH-01 (Hardcoded `'DZD'` & Missing `isReadOnlyAuditor` Guard on Primary CTA):** `TradingDashboardView.tsx:194,220,247` hardcodes `currency="DZD"` rather than reading `businessConfig.currency`, and renders `+ New B2B Doc` (`L165`) without checking role creation rights or `isReadOnlyAuditor`.
