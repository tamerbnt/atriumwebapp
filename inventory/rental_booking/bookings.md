# Screen Sheet — `rental_booking`: Spaces, Fleet, Gear, Coworking & Pricing/Contracts (`shop`)

## 1. Header
- **Category:** `rental_booking` (`CONFIRMED`: `src/App.tsx:1481-1482`).
- **Roles:** Allowed in `roleCatalog.ts`: `owner`, `booking_agent`, `booking_manager`, `logistics_tech`, `branch_manager`, `fleet_auditor` (`roleCatalog.ts:686-771`). *(Denied to `caisse_compta`.)*
- **Route / Screen Key:** `shop` (`CONFIRMED`: `src/App.tsx:1481`).
- **File:** `src/components/screens/venue/VenueInventoryView.tsx` (`2302L`, `52` AST interactive elements; embeds `BoutiqueCaissePanel`, `FournisseursWorkspace`, `BookingModal`, `KineticFilterModal`, `KineticSlideOverInspector`).
- **How Reached:** Sidebar `'Shop'` / `'Espaces'` (`Sidebar.tsx:844-848`), `VenueHomeView` `'Rentable Units'` card, or Command Palette (`shop`).
- **What It Is For (1 line):** 7-tab venue & asset operations hub combining Boutique POS (`BoutiqueCaissePanel`), Rentable Units catalog, Suppliers (`Fournisseurs`), Fleet check-in/out & expiry tracking, Gear custody tracking, Coworking passes, and dynamic Pricing Rules & Contract Templates.

---

## 2. Layout
Top-to-bottom within `ScreenShell`:
1. **`ScreenHeaderBar` (`L980-995`):** Title (`venue_inv_title`), primary CTA `venue_inv_btn_new_space` *(gated by `perms.canManageCatalogue`)*.
2. **`BeadTabs` (`L996-1025`):** Up to `7` workspace tabs filtered by permissions (`resolveBoutiquePermissions('rental_booking', currentUser, ...)`):
   - `'caisse'` *(when `perms.canUseCaisse`)* -> `<BoutiqueCaissePanel />` (`L1035`)
   - `'catalog'` *(always)* -> KPI banner + Catalog Toolbar + Units Collection
   - `'fournisseurs'` *(when `perms.canViewSuppliers`)* -> lazy-loaded `<FournisseursWorkspace />`
   - `'fleet'` *(Vehicle units + inspection log form)*
   - `'gear'` *(Gear/Equipment units + custody toggle)*
   - `'coworking'` *(Hour packs & monthly passes + `-2h Session` consume)*
   - `'rules'` *(only `perms.canManageCatalogue || isExecutive`)* -> Pricing Rules & Contract Templates builders.
3. **Read-Only Banner (`L1107-1112`):** Shown in `'catalog'` tab when `!perms.canManageCatalogue`.
4. **Overlays (`L1895-2298`):** `KineticFilterModal`, `3`-tab `KineticSlideOverInspector`, Add/Edit Unit `KineticModalShell` form (`L2119-2292`), and `<BookingModal />` (`L2294`).

---

## 3. Data Shown
- **Store Selectors:** `rentableUnits`, `rentalBookings`, `rentalRenters`, `rentalAssetLogs`, `rentalCoworkingSubscriptions`, `rentalPricingRules`, `rentalContractTemplates`, `articles`, `sales`, `branches`, `currentBranch`, `currentUser`.
- **Catalog Columns (`L960`):** Space (`name`, `code`, `type`, optional `plateNumber`), Status (`Available` / `Maintenance` / `InUse`), Capacity (`capacity`, `surfaceAreaSqm`), Rates (`hourlyRate/h`, `dailyRate/j`), Actions.
- **Fleet Cards (`L1478-1510`):** Odometer km, fuel %, insurance expiry & tech control expiry alerts (`Attention` badge when expiring/overdue).
- **Gear Cards (`L1650-1680`):** Serial number, `custodyState`, damage ledger count, recent asset logs.

---

## 4. Controls
*(Reconciles `1:1` with `cat_rental.json`: `52` interactive nodes in `VenueInventoryView.tsx`.)*
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L996` | `BeadTabs` | `'Rental workspace modes'` (`caisse \| catalog \| fournisseurs \| fleet \| gear \| coworking \| rules`) | Filtered by `perms` (`canUseCaisse`, `canViewSuppliers`, `canManageCatalogue\|\|isExecutive`) | `setActiveWorkspaceTab` + lazy-loads `FournisseursWorkspace` on hover |
| `L1412` | `AtriumButton` | `t('venue_type_vehicle')` (`+ Vehicle`) | `activeWorkspaceTab === 'fleet' && perms.canManageCatalogue` | Opens Add Unit modal pre-set to `Vehicle`, `capacity='5'` |
| `L1516` | `LabelSelect` | `t('venue_type_vehicle')` | `fleet` tab inspection form | `setLogUnitId` |
| `L1522` | `LabelSelect` | `'Log Type'` (`checkout \| checkin \| maintenance`) | `fleet` tab | `setLogType` |
| `L1532` | `LabelInput:number` | `'Odometer (km)'` | `fleet` tab | `setLogMileage` |
| `L1533` | `LabelInput:number` | `'Fuel (%)'` | `fleet` tab | `setLogFuelPct` |
| `L1537` | `LabelInput` | `t('venue_depth_condition_notes')` | `fleet` tab | `setLogNotes` |
| `L1539` | `AtriumButton` | `'Save Log'` | `fleet` tab | Calls `recordRentalAssetCheckLog(...)` |
| `L1592` | `AtriumButton` | `t('venue_type_gear')` (`+ Gear`) | `gear` tab && `perms.canManageCatalogue` | Opens Add Unit modal pre-set to `Gear`, `capacity='1'` |
| `L1663` | `button` | `'Toggle Custody'` (per gear card) | `gear` tab | Calls `recordRentalAssetCheckLog` (`checkin` <-> `checkout`) |
| `L1698` | `LabelSelect` | `t('venue_voucher_renter_name')` | `coworking` tab && `perms.canManageCatalogue` | `setCwRenterId` |
| `L1704` | `LabelInput` | `'Plan Name'` | `coworking` tab && `perms.canManageCatalogue` | `setCwPlanName` |
| `L1705` | `LabelSelect` | `'Kind'` (`hour_pack \| monthly_pass`) | `coworking` tab && `perms.canManageCatalogue` | `setCwPlanKind` |
| `L1714` | `LabelInput:number` | `'Included Hours'` | `coworking` tab && `perms.canManageCatalogue` | `setCwIncludedHours` |
| `L1720` | `AtriumButton` | `'Create Pass'` | `coworking` tab && `perms.canManageCatalogue` | Creates coworking subscription in store (`upsertRentalCoworkingSubscription`) |
| `L1766` | `AtriumButton` | `'-2h Session'` (per subscription) | `coworking` tab | `consumeRentalCoworkingHours(sub.id, 2)` |
| `L1790` | `LabelInput` | `'Rule Name'` | `rules` tab | `setRuleName` |
| `L1792` | `LabelInput:number` | `t('venue_depth_weekend_mult')` | `rules` tab | `setRuleWeekendMult` |
| `L1793` | `LabelInput:number` | `t('venue_depth_seasonal_mult')` | `rules` tab | `setRuleSeasonalMult` |
| `L1794` | `LabelInput:date` | `'Season Start'` | `rules` tab | `setRuleSeasonStart` |
| `L1795` | `LabelInput:date` | `'Season End'` | `rules` tab | `setRuleSeasonEnd` |
| `L1797` | `AtriumButton` | `'Save Pricing Rule'` | `rules` tab | Calls `upsertRentalPricingRule(...)` |
| `L1824` | `button` | Trash icon (per pricing rule) | `rules` tab | `deleteRentalPricingRule(r.id)` |
| `L1841` | `LabelInput` | `'Template Name'` | `rules` tab | `setTplName` |
| `L1842` | `LabelSelect` | `'Mode'` (`all \| venue \| vehicle \| gear \| coworking_desk`) | `rules` tab | `setTplMode` |
| `L1855` | `LabelTextarea` | `'Contract Body ({{tokens}})'` | `rules` tab | `setTplBody` |
| `L1856` | `AtriumButton` | `'Save Template'` | `rules` tab | Calls `upsertRentalContractTemplate(...)` |
| `L1879` | `button` | Trash icon (per contract template) | `rules` tab | `deleteRentalContractTemplate(tpl.id)` |
| `L1988` | `InspectorWideButton` | `t('venue_reserve_space')` | Unit Inspector open | Opens `BookingModal` preselected with `unit.id` |
| `L2144` | `button` | `X` close icon | Add/Edit Unit modal open | `() => setIsAddModalOpen(false)` |
| `L2152` | `form` | Unit form | Add/Edit Unit modal open | `handleSaveUnit` |
| `L2154..2269` | `LabelInput` / `LabelSelect` / `LabelTextarea` (`19` controls) | Name, Code, Type, Capacity, Surface m², Hourly/Daily rates, Weekend mult, Grace mins, Late rate/h, conditional Vehicle (`Plate`, `Make & Model`, `Odometer`, `Fuel %`, `Insurance Expiry`, `Tech Control Expiry`) OR Equipment (`Serial Number`), Amenities, Description | Add/Edit Unit modal open (`L2154..2269`) | Controlled state setters (`L2158..2273`) |
| `L2277` | `button` | `'Cancel'` / `'Annuler'` / `'إلغاء'` | Add/Edit Unit modal open | `() => setIsAddModalOpen(false)` |
| `L2286` | `AtriumButton:submit` | `unitToEdit ? venue_inv_btn_edit : venue_inv_btn_save` | Add/Edit Unit modal open | Submits `<form>` -> `upsertRentableUnit` |

---

## 5. Row and Bulk Actions
- **Catalog (`UniversalDataCollection`):** Inspect, Reserve (`BookingModal`), Edit & Delete & Bulk Delete (`runUndoBatch`) *(all write actions gated by `perms.canManageCatalogue`)*.

---

## 6. Detail Drawers and Inspectors
`KineticSlideOverInspector` (`L1907-2115`, `3` tabs + `holdToDelete` if `perms.canManageCatalogue`):
1. **`fiche` (`Fiche Espace` / `Space Specs`):** Specs, vehicle/gear identifiers, `'Reserve Space'` CTA, `InspectorNotesField` saving description (`updateRentableUnit(unit.id, { description })`).
2. **`planning` (`Planning` / `Schedule`):** Bookings referencing this unit.
3. **`rates` (`Tarifs` / `Rates`):** Hourly, daily, weekend mult, grace mins, currency *(label `'Devise'` hardcoded FR at `L2023`)*.

---

## 7. Modals and Popups
- Add/Edit Rentable Unit `KineticModalShell` (`L2119-2292`), `<BookingModal />` (`L2294`), `<KineticFilterModal />` (`L1895`).

---

## 8. Print and Export
- **Catalog CSV Export (`handleExportUnitsCSV`):** Exports `sortedUnits` via `downloadCsvSafe`. *(POS receipt printing delegated to `BoutiqueCaissePanel`.)*

---

## 9. States
- `SkeletonCollectionScreen`, `KineticEmptyStateMotion` per empty catalog/fleet/gear view.

---

## 10. Role Differences
- Uses `resolveBoutiquePermissions('rental_booking', ...)`:
  - `perms.canUseCaisse` gates `'caisse'` tab (`BoutiqueCaissePanel`); `perms.canViewSuppliers` gates `'fournisseurs'`.
  - `perms.canManageCatalogue` gates Add/Edit/Delete unit, Fleet/Gear add buttons, Coworking Create Pass form, and `rules` tab (`|| isExecutive`).
  - **Gap (`CONFIRMED`):** Fleet inspection form (`L1516-1539`), Gear `'Toggle Custody'` (`L1663`), Coworking `'-2h Session'` (`L1766`), Inspector `'Reserve Space'` (`L1988`), and `InspectorNotesField` (`L2097`) are **NOT gated** by `!isReadOnlyAuditor` or `perms.canManageCatalogue`, allowing `fleet_auditor` (`isReadOnlyAuditor: true`) to mutate asset logs, toggle gear custody, consume coworking hours, create bookings, and overwrite unit descriptions!

---

## 11. Vocabulary
- `44` hardcoded English/French strings in `cat_rental.json` (`L1478-2274`): almost the entire `fleet`, `gear`, `coworking`, and `rules` tabs (`Log Type`, `Odometer (km)`, `Fuel (%)`, `Save Log`, `Damage ledger:`, `Toggle Custody`, `Plan Name`, `Kind`, `Included Hours`, `Create Pass`, `-2h Session`, `Rule Name`, `Season Start/End`, `Save Pricing Rule`, `Template Name`, `Mode`, `Contract Body`, `Save Template`, `Late Rate /h (DZD)`, `Plate Number`, `Make & Model`, `Insurance Expiry`, `Tech Control Expiry`, `Serial Number`, plus French `'Devise'` at `L2023`).

---

## 12. What Each Control Does
- `Save Log` (`L1539`), `Toggle Custody` (`L1663`) -> **Data change (`REAL`)** (`recordRentalAssetCheckLog`).
- `Create Pass` (`L1720`), `-2h Session` (`L1766`) -> **Data change (`REAL`)** (`upsertRentalCoworkingSubscription`, `consumeRentalCoworkingHours`).
- `Save/Delete Pricing Rule` (`L1797,1824`), `Save/Delete Template` (`L1856,1879`), `Save Unit` (`L2152`) -> **Data change (`REAL`)**.
- `Reserve Space` (`L1988`) -> **UI state (`UI-ONLY`)** opening `BookingModal`.

---

## 13. Observations (Evaluation Only)
- **O-REN-INV-01 (Read-Only `fleet_auditor` Can Mutate Fleet/Gear/Coworking/Units):** `perms.canManageCatalogue` protects the catalog CRUD and coworking creation form, but Fleet `Save Log` (`L1539`), Gear `Toggle Custody` (`L1663`), Coworking `-2h Session` (`L1766`), `InspectorNotesField` (`L2097`), and Inspector `Reserve Space` -> `BookingModal` (`L1988`) execute even for `fleet_auditor` (`CONFIRMED`).
- **O-REN-INV-02 (Hardcoded English on Depth Tabs & Modal Vehicle Fields):** All depth workspace tabs (`fleet`, `gear`, `coworking`, `rules`) and vehicle/gear modal inputs render hardcoded English across FR/AR locales (`44` strings flagged in `cat_rental.json`) (`CONFIRMED`).
