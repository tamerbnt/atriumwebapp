# Auto Garage — Home Workspace (`home`)

## Header
- **Category:** `auto_garage`
- **Roles:** All 9 `GARAGE_ROLES`: `gerant`, `mecanicien`, `reception_caisse`, `chef_atelier`, `reception`, `magasinier`, `caisse`, `branch_manager`, `fleet_account_manager` (`roleCatalog.ts:1187-1311`).
- **Route / Screen Key:** `home`
- **Files:** `src/components/screens/home/ClinicalWorkshopHomeViews.tsx` (lines `352–673`, `AutoGarageHomeView`), `src/components/common/home/*` (`HomeShell`, `HomeHeroRow`, `HomeAnchorCard`, `HomePreviewCard`, `HomeLiveHistoryPod`, `HomeSetupPod`)
- **How Reached:** Default landing route after sign-in or workspace switch; top bar / Home button.
- **Purpose:** Role-adapted 4-row Bento landing cockpit summarizing active bays, repair orders, vehicles, spare parts alerts, DGI billing, and live workshop history.

## Layout
1. `HomeShell`: quick actions bar + header primary dashboard CTA (`dashboardTarget`).
2. `HomeHeroRow` (`CATEGORY_HOME_RATIO.auto_garage`, 40 / 60 split): left `HomeAnchorCard` ("AUTO GARAGE & BAYS") + right `HomePreviewCard` ("Workshop Bays Status").
3. `HomeOperationalRow` ("Espaces Atelier Auto / Garage Workspaces"): 2–4 workspace preview cards depending on role (`gar-orders`, `!isParts -> gar-vehicles`, `gar-parts`, `!isTech && !isParts -> gar-billing`).
4. `HomeLiveHistoryPod`: real-time filtered event feed from `buildGarageHistorique`.
5. `HomeSetupPod`: onboarding checklist (`garageOrders: orders`).

## Data Shown
- **Hero KPIs & Headline (`ClinicalWorkshopHomeViews.tsx:494-563`):** Active repair orders count (`InRepair` or `Diagnostic`), low stock parts count (`stockQuantity <= minThreshold`), occupied/total bays (`occupiedBays/bays.length`), B2B fleet count (`fleets.length`). Source: `useGarageData()`.
- **Priority Card (`gar-bays`, `L568-594`):** Top 4 workshop bays showing `b.name`, `b.assignedTechnicianName || b.bayType`, and status badge (`Occupé` / `Libre`).
- **Operational Card 1 (`gar-orders`, `L599-612`):** Top 4 orders (`orderNumber · vehiclePlate`, `vehicleModel · clientName · technicianName`, `formatMoney(finalCostDzd || estimatedCostDzd)`). *Note:* Amounts remain visible in `orderRows` even for `mecanicien` (`ClinicalWorkshopHomeViews.tsx:377`).
- **Operational Card 2 (`gar-vehicles`, `L614-629`):** Hidden for `magasinier` (`!isParts`). Top 4 vehicles (`plateNumber · brand model`, `ownerName · mileageKm km`, fleet name or year).
- **Operational Card 3 (`gar-parts`, `L631-645`):** Shown for all roles. Top 4 parts (`name`, `sku · locationBin`, `stockQuantity unit`), badge count `${lowPartsCount} low`.
- **Operational Card 4 (`gar-billing`, `L647-662`):** Hidden for `mecanicien` & `magasinier` (`!isTech && !isParts`). Top 4 invoices (`invoiceNumber · clientName`, `vehiclePlate`, `netToPayDzd || totalTtc`).
- **Live History (`L665`):** `buildGarageHistorique(...)` feed.

## Controls
- `quickActions` (`L443-466`):
  - `gar-orders` (`Wrench`): navigates to `'scheduler'` (always visible).
  - `gar-vehicles` (`Car`): navigates to `'members'` (visible if `role !== 'magasinier'`).
  - `gar-parts` (`Boxes`): navigates to `'shop'` (always visible — **CONFLICT** for `caisse` & `fleet_account_manager`, neither of whom has `'shop'` in `allowedScreens`).
- `dashboardTarget` (`HomeShell`, `L468-488`): `'scheduler'` for `mecanicien`/`reception` header `primaryScreen` (Wait: `L481` overrides `dashboardTarget` to `'dashboard'` if `gerant || isReception || isCashier`, so `mecanicien` goes to `'scheduler'` ("Poste Ponts"), `magasinier` goes to `'shop'` ("Magasin Pièces"), `gerant`/`reception`/`caisse`/`chef_atelier`/`branch_manager`/`fleet_account_manager` go to `'dashboard'` — **CONFLICT**: `fleet_account_manager` does NOT have `'dashboard'` in `allowedScreens` at `roleCatalog.ts:1307`, hitting `renderRestrictedFallback()`).
- Card click links: `gar-bays -> 'scheduler'`, `gar-orders -> 'scheduler'`, `gar-vehicles -> 'members'`, `gar-parts -> 'shop'`, `gar-billing -> 'finance'`.

## Role Differences & Observations
- **Partial Role Adaptation (`CONFIRMED`):** `AutoGarageHomeView` explicitly checks `isTech`, `isParts`, `isCashier`, `isReception` (`L438-441`) and hides `gar-vehicles` for `magasinier` (`L450, 614`) and `gar-billing` for `mecanicien`/`magasinier` (`L647`).
- **Gaps Found (`CONFIRMED`):**
  1. `caisse` (`allowedScreens: ['home','dashboard','finance','members','clients','scheduler','preferences']`) still sees `gar-parts` quick action and `gar-parts` operational card targeting `'shop'`, which triggers `renderRestrictedFallback()` or unauthorized switch if clicked.
  2. `fleet_account_manager` has zero special check in `AutoGarageHomeView`: sees `gar-parts -> 'shop'` and `dashboardTarget='dashboard'`, both excluded from `fleet_account_manager.allowedScreens` (`roleCatalog.ts:1307`).
  3. `mecanicien` sees financial estimates on `gar-orders` preview card (`ClinicalWorkshopHomeViews.tsx:377`) despite `AutoGarageOrdersView` redacting costs when `isMechanicRole === true`.
- `0` direct AST nodes in `AutoGarageHomeView` (delegated to `HomeShell`/`HomePreviewCard`, zero hardcoded errors aside from inline `'Flotte'` fallback at `L394`).
