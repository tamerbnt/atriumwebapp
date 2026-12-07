# Auto Garage — Vehicles & Tire Hotel (`members`)

## Header
- **Category:** `auto_garage`
- **Roles:** `gerant`, `mecanicien`, `reception_caisse`, `chef_atelier`, `reception`, `caisse`, `branch_manager`, `fleet_account_manager` (`App.tsx:1596-1597, 1622-1623`). Excluded: `magasinier`.
- **Route / Screen Key:** `members`
- **Files:** `src/components/screens/garage/AutoGarageVehiclesView.tsx` (L1–1458), `src/components/screens/garage/AutoVehicleModal.tsx` (L1–541)
- **How Reached:** Sidebar (`Véhicules` / `Diagnostic` for mechanic / `Flottes` for cashier), Home operational card (`gar-vehicles`), Dashboard CTA (`Véhicule`).
- **Purpose:** Vehicle park registry (plates, 17-char VINs, Algerian plate formats, mileage extrapolation, oil/belt service reminders, B2B fleet linkage, ownership transfer history) and Seasonal Tire Hotel storage (`Hôtel Pneus`).

## Layout
1. `ScreenHeaderBar`: `"Véhicules"` / `"Vehicles"`, context-aware primary CTA (`"Nouveau Véhicule"` in `vehicles` tab; `"Dépôt Pneus"` in `tires` tab).
2. `BeadTabs` (`Vehicles View Switcher`): `'vehicles'` (count) vs `'tires'` (`Hôtel Pneus`, count).
3. **If `vehicles` tab:** `ScreenKpiBanner` (Corporate Fleet Vehicles, Oil Service Due `>= 9,500 km`, Total Fleet Assets + in-shop badge) + `ScreenPod` (`ScreenCollectionToolbar` + `UniversalDataCollection` list/grid) + `KineticFilterModal`.
4. **If `tires` tab:** `ScreenPod` Seasonal Tire Storage cards grid with tread wear (`< 3.0mm`) & swap due alerts and `CollectionEmptyState`.
5. `KineticSlideOverInspector` (3 tabs: `fiche`, `orders`, `maintenance`) + `AutoVehicleModal` + `AutoOrderModal` + Ownership Transfer Modal + Store Tires Modal.

## Data Shown & Table Columns
- **Vehicles Table Columns:** Plate (`plateNumber`), Vehicle (`brand`, `model`, `year`, `vin`), Owner/Fleet (`ownerName`, `fleetName`), Branch (`resolveRecordBranch`), Estimated Mileage & Oil Due progress (`calculateEstimatedMileage`).
- **Filters (`L565-645`):** Segment (`All`, `Fleet`, `Individual`, `VidangeDue`), Branch (`All` + `branchCounts`), Brand (`All` + `distinctBrands`), Fuel Type (`All`, `Diesel`, `Essence`, `GPL`, `Hybride`, `Électrique`).
- **Tire Hotel Card Data (`L812-870`):** `plateNumber`, `storageTag` (`HTL-YYYY-NNN`), `ownerName`, `tireSize`, `brand`, `quantity`, `treadDepthMm`, `rackLocation`, `dueSwapDate`, `evaluateTireStorageAlert` warning & status pill (`Mounted` / `Replace Tire` / `Swap Due` / `Stored OK`).

## Controls & Modals Inventory (`GAR-VEH-*` `24` + `GAR-AVM-*` `21` = `45` nodes)
- `BeadTabs` (`L742`): switch `vehicles` / `tires`.
- Tire Card Toggle (`L856`): `"Sortir / Monter"` / `"Remettre en Rack"` -> calls `upsertTireStorageEntry` toggling `stored` / `mounted` (`REAL`).
- Vehicles Toolbar & Bulk Delete (`L963-987`, `runUndoBatch` -> `deleteVehicle`, `REAL`), CSV Export (`handleExportCSV`).
- **Inspector (`L1033-1281`):**
  - Tab `fiche`: `InspectorQuickActions` (`Nouvel OR` -> opens `AutoOrderModal` pre-locked to vehicle; `Modifier` -> opens `AutoVehicleModal`; `Céder / Transférer` -> opens Transfer Modal; `Épingler`), Specs card (VIN, Plate, Category, Motorisation, Year, Recorded/Estimated Km), Client/Fleet card, `"Lier au Référentiel CRM"` (`L1237`, calls `ensurePartyForEntity` + `updateVehicle` when `!v.crmPartyId`), Ownership Transfer History list.
  - Tab `orders`: Past repair orders list for `v.plateNumber` (`formatMoney`).
  - Tab `maintenance`: Oil change cycle bar (`10,000 km`), `evaluateVehicleServiceReminders` list (`techControlExpiry`, `insuranceExpiry`, service alerts), `"Planifier Révision Atelier"` (`L1152`, opens `AutoOrderModal`).
- **Ownership Transfer Modal (`L1318-1374`):** Inputs: New Owner Name (`L1361`), New Phone (`L1363`), Odometer (`L1364`), Transfer Reason min 3 chars (`L1366`), Cancel (`L1368`), Confirm (`L1369`, calls `transferVehicleOwner`).
- **Store Tires Modal (`L1376-1454`):** Vehicle select (`L1420`), Tire Size (`L1427`), Season select (`L1428`: `winter`/`summer`/`all_season`), Brand (`L1440`), Qty (`L1441`), Tread mm (`L1442`), Rack (`L1445`), Due Swap Date (`L1446`), Cancel (`L1449`), Store (`L1450`).
- **AutoVehicleModal (`L1-541`, `21` nodes):** `LiveSegmentedControl` Private vs B2B Fleet (`L287`), Vehicle Type select (`L299`), Plate Format select (`L314`), Fleet Company select (`L342`), Plate (`L359`), VIN (`L370`), Brand/Model/Year (`L387-409`), Fuel `LiveSegmentedControl` (`L427`), Owner/Phone (`L442-453`), Mileage/Daily Avg (`L467-479`), Carte Grise (`L490`), Tech Control & Insurance Expiry (`L503-513`).

## Role Differences & Observations
- **Zero Role Checks (`CONFIRMED`):** `AutoGarageVehiclesView.tsx` has **0** references to `activeGarageRole`. Therefore, `caisse` (checkout-only) and `mecanicien` have full access to create, edit, bulk-delete vehicles, transfer ownership, and manage Tire Hotel storage (`CONFLICT` with `roleCatalog.ts` scopes).
- **Hardcoded French (`CONFIRMED`):** `31` AST hardcoded strings in `AutoGarageVehiclesView` (e.g., `"Vidange (10,000 km)"`, `"Courroie Distribution"`, `"Exempté (Moto)"`) + `4` in `AutoVehicleModal`.
