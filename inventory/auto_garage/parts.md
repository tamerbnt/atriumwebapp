# Auto Garage — Spare Parts Counter, POS, Purchasing & Warranties (`shop`)

## Header
- **Category:** `auto_garage`
- **Roles:** `gerant`, `mecanicien`, `reception_caisse`, `chef_atelier`, `reception`, `magasinier`, `branch_manager` (`App.tsx:1598-1599, 1607-1608, 1626-1627`). (`magasinier` also renders this view at `'dashboard'`). Excluded: `caisse`, `fleet_account_manager`.
- **Route / Screen Key:** `shop`
- **Files:** `src/components/screens/garage/AutoGaragePartsView.tsx` (L1–1983), `src/components/screens/garage/AutoGaragePurchasingPanel.tsx` (L1–541), shared `src/components/shared/boutique/BoutiqueCaissePanel.tsx`
- **How Reached:** Sidebar (`Pièces` / `Pièces PR` / `Sorties` for `reception` / `Demandes` for `mecanicien`), Home operational card (`gar-parts`).
- **Purpose:** Multi-mode spare parts workspace combining direct counter retail POS (`BoutiqueCaissePanel`), SKU catalog & bin management, supplier purchasing & BL goods receipts, and part warranty tracking.

## Layout
1. `ScreenHeaderBar`: Title `"Comptoir Pièces & Stock"`, secondary `"Commande Fournisseur"` button (if `perms.canViewSuppliers`), primary `"Nouvelle Référence"` button (if `perms.canManageCatalogue`).
2. `BeadTabs`: up to 4 role-gated tabs (`caisse` if `perms.canUseCaisse`, `catalog`, `purchasing` if `perms.canViewSuppliers`, `warranties` if `canViewSuppliers || isExecutive || chef_atelier`).
3. Active tab body: `<BoutiqueCaissePanel>` OR `<AutoGaragePurchasingPanel>` (`purchasing` / `warranties`) OR Parts Catalog (`ScreenKpiBanner` + read-only banner when `!perms.canManageCatalogue` + `ScreenCollectionToolbar` + `UniversalDataCollection`).
4. `KineticSlideOverInspector` (3 tabs: `fiche`, `stock`, `compat`).
5. Modals: Add/Edit Part (`L1464-1634`), Wholesale Supplier PO (`L1636-1819`), Bulk Restock (`L1821-1922`), `WmsBarcodePrintModal` (`40x25` default), `ShareArtifactModal` + 3 purchasing modals inside `AutoGaragePurchasingPanel` (New Supplier, Create PO, Receive BL).

## Controls & Modals Inventory (`GAR-PRT-*` `31` + `GAR-PUR-*` `26` = `57` nodes)
- **Catalog & Inspector (`GAR-PRT-*`):**
  - Header `"Commande Fournisseur"` (`L910`) -> opens wholesale PO modal (`poSupplierId`, `poPartId`, `poQuantity`, `poUnitCost`, optional `poBlNumber` for immediate BL stock receipt, Cancel `L1808`, Submit `L1811`).
  - Part Form Modal (`L1464-1634`): `LabelInput` SKU (`L1517`), `LabelSelect` Category (`L1528`: 6 categories `Freinage`, `Filtration`, `Suspension`, `Moteur`, `Électrique`, `Huiles & Fluides`), Name (`L1539`), Stock Qty (`L1551`), Min Threshold (`L1563`), Buying Price DZD (`L1577`), Selling Price DZD (`L1589`), Bin Location (`L1603`), Compatibility (`L1613`), Cancel (`L1625`), Submit (`L1628`).
  - Bulk Restock Modal (`L1821-1922`): Qty input (`L1850`), preview list, CSV export (`L1876`), Cancel (`L1892`), Confirm (`L1895`, increments stock `REAL`).
  - Inspector Tab `fiche`: Quick actions (`+5 Stock` & `Modifier` gated by `perms.canManageCatalogue`; `Étiquette`, `Épingler`), Warehouse card, Storage notes (`InspectorNotesField`), QR/Barcode + `"Étiquette 40×25"` (`L1449`) + `"Partager"` (`L1452`).
  - Inspector Tab `stock`: Stock valuation, Buying price & Unit margin (hidden if `!perms.canManageCatalogue`, `L1319-1329`), Coverage progress bar.
  - Inspector Tab `compat`: Compatibility vehicle list (`OE` badges).
- **Purchasing & Warranties Panel (`GAR-PUR-*`):**
  - `purchasing`: `"Nouveau Fournisseur"` (`L276`), `"Nouveau BC Fournisseur"` (`L279`), PO table with `"Réceptionner BL"` (`L416`).
    - New Supplier Modal (`L440-459`): Company Name*, Phone, City, Specialty, Cancel, Save (`addSupplier`).
    - Create PO Modal (`L461-495`): Supplier*, Spare Part*, Qty*, Unit Cost*, Warranty (months, default `'12'`), Cancel, Issue PO (`createPurchaseOrder`).
    - Goods Receipt (BL) Modal (`L497-537`): Supplier BL #*, Received By, items preview, Cancel, Confirm Stock Receipt (`receivePurchaseOrderWithBl` — activates part warranties & adds stock).
  - `warranties`: Read-only table showing `PO / BL`, `Supplier`, `Parts`, `Duration (mo.)`, `Expires`, `Status` (`Active` / `Expiring` / `Expired` / `No warranty`).

## Role Differences & Observations
- **Real Boutique RBAC Integration (`CONFIRMED`):** Uses `resolveBoutiquePermissions('auto_garage', ...)` (`L137-154`) to control `canUseCaisse`, `canManageCatalogue`, `canViewSuppliers`, buying price/margin visibility (`L221, 771, 1319, 1323`), and shows `readOnlyBanner` when `!canManageCatalogue`.
- **Disconnected Settings (`CONFIRMED`):** Part warranties in `warranties` tab use `po.warrantyMonths` (hardcoded default `12` at `L1700` & `AutoGaragePurchasingPanel.tsx:63`) and ignore `currentBusinessConfig.categorySettings?.warrantyDays` / `warrantyKm`.
- `19` hardcoded AST strings (`17` in `AutoGaragePartsView` + `2` in `AutoGaragePurchasingPanel`).
