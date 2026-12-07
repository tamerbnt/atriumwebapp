# Auto Garage — Dashboard (`dashboard`)

## Header
- **Category:** `auto_garage`
- **Roles:** `gerant`, `reception_caisse`, `chef_atelier`, `reception`, `caisse`, `branch_manager` (`App.tsx:1617-1618`). Note: `mecanicien` routing `'dashboard'` renders `<AutoGarageOrdersView />` (`App.tsx:1592-1595`); `magasinier` routing `'dashboard'` renders `<AutoGaragePartsView />` (`App.tsx:1606-1608`); `fleet_account_manager` does NOT include `'dashboard'` in `allowedScreens` (`roleCatalog.ts:1307`).
- **Route / Screen Key:** `dashboard`
- **Files:** `src/components/screens/garage/AutoGarageDashboardView.tsx` (L1–378), `src/utils/dashboardSelectors/specializedVerticals.ts` (`selectGarageDashboard`)
- **How Reached:** Sidebar `dashboard` (labelled per role: `'Caisse'` for `caisse`, `'Mes Tâches'` -> `AutoGarageOrdersView` for `mecanicien`, `'Demandes'` -> `AutoGaragePartsView` for `magasinier`), `HomeShell` header CTA for `gerant`/`reception`/`caisse`.
- **Purpose:** Workshop operational & financial Bento analytics covering workshop revenue, parts/blocked OR alerts, margin waterfall, repair funnel, elevator bay timeline, bay utilization waffle, and mechanic output leaderboard.

## Layout
1. `DashboardBentoFrame` with `DashboardHeader` + two modal-trigger buttons (`Véhicule`, `Nouvel OR`).
2. `DashboardPod` (`kpis`): 2-column grid (`KpiSparkCard` + `KpiMetricInverseCard`).
3. `DashboardPod` (`margins`): 2-column grid (`WaterfallChart` + `ConversionFunnel`).
4. `DashboardPod` (`bays`): full-width `ResourceTimeline` + 2 half-width cards (`CapacityWaffle` + `RankedBarList`).
5. Mounted modals: `AutoOrderModal`, `AutoVehicleModal`.

## Data Shown
- **KPI 1 (`KpiSparkCard`):** "Workshop Revenue / Facturation atelier" (`L172-197`), value `data.workshopRevenue` (`DZD`), `deltaPercent`, sparkline `data.revenueSpark`, subtitle `${data.fleetsCount} B2B fleets · ${vehicles.length} vehicles`, state gated on `invoices.length > 0`. Source: `useGarageData()` via `selectGarageDashboard`.
- **KPI 2 (`KpiMetricInverseCard`):** Toggles between `'OR bloqués pièces'` (`data.blockedOrders`) and `'Pièces sous seuil'` (`data.lowParts`) (`L199-225`), state gated on `orders.length > 0 || parts.length > 0`.
- **Chart 1 (`WaterfallChart`):** "Workshop Margin Waterfall" (`L231-254`), `data.waterfallSteps` (`DZD`), labor, parts revenue, discounts, parts cost.
- **Chart 2 (`ConversionFunnel`):** "Repair Funnel" (`L256-277`), `data.funnelStages` from intake to pickup.
- **Chart 3 (`ResourceTimeline`):** "Bay Allocation Timeline" (`L283-309`), `data.resources` & `data.blocks` between `data.timelineStartHour` and `data.timelineEndHour`, `nowHour={11}` (constant), `toneLabels` (`En réparation`, `Attente pièces`, `Diagnostic`).
- **Chart 4 (`CapacityWaffle`):** "Bay & Lift Utilization" (`L311-335`), `data.occupiedBays` / `data.totalBays`.
- **List/Chart 5 (`RankedBarList`):** "Technician Output" (`L337-360`), `data.rankedMechanics` ranked by `CA` (`revenue`, `DZD`) or `OR` (`orders`, `number`).

## Controls
- Header `AtriumButton` `"Véhicule"` (`L150-157`): UI state — opens `AutoVehicleModal`. Always visible on `AutoGarageDashboardView`, no role guard.
- Header `AtriumButton` `"Nouvel OR"` (`L158-165`): UI state — opens `AutoOrderModal`.
- Per-card `makeFilter(...)` selectors: `revenue` (`fullTf`: default `'30d'`), `alerts` (`'orders'` / `'parts'`), `waterfall` (`compactTf`: `'30d'`), `funnel` (`compactTf`: `'30d'`), `timeline` (`shiftOptions`: `'all'`), `capacity` (`'all'` / `'lift'`), and `RankedBarList` criterion toggle (`'revenue'` / `'orders'`, `L350-352`).

## Modals & Popups
- `AutoVehicleModal` (`L370-374`): saves new vehicle via `addVehicle` (`REAL` — unified store + Firestore sync).
- `AutoOrderModal` (`L364-369`): saves new OR via `addOrder` (`REAL`), note: `bays` and `existingOrders` props are NOT passed here (`AutoGarageDashboardView.tsx:364-369` omits `bays` and `existingOrders` unlike `AutoGarageOrdersView.tsx:1641-1651`).

## States
- **Loading / Offline / Timeout:** `useSkeletonLoading` (`L54-57`) renders `<SkeletonDashboardGarage />` when syncing/forced skeleton with zero orders and vehicles (`L123-132`).
- **Empty:** Each chart card defines localized `emptyMessage`.

## Role Differences
- `App.tsx` diverts `mecanicien` -> `AutoGarageOrdersView` and `magasinier` -> `AutoGaragePartsView`, leaving `reception_caisse`, `chef_atelier`, `reception`, `caisse`, `branch_manager`, `gerant` on this full financial/margin dashboard (`CONFLICT`: `reception` and `caisse` can also create ORs and vehicles directly from Dashboard header despite `caisse` being checkout-only).
- Observation (`CONFIRMED`): `AutoGarageDashboardView.tsx:364-369` passes neither `bays` nor `existingOrders` to `AutoOrderModal`, so bay selection dropdown in that modal is empty and sequential `OR` code starts from empty list when opened from Dashboard (`AutoOrderModal.tsx:49-50, 218-221`).
