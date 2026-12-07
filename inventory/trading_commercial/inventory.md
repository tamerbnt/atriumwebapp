# Screen Sheet — `trading_commercial`: Multi-Depot Stock & WMS (`trading_inventory` / `shop`)

## 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts:934-1068`) for `gerant`, `commercial`, `magasinier`, `directeur_commercial`, `responsable_depot`, `branch_depot_manager`, `purchasing_import_director`. Blocked for `comptable_daf` and `credit_controller`.
- **Route / Screen Keys:** `'trading_inventory'`, `'shop'` (`App.tsx:1543-1544`).
- **Files:** `src/components/screens/trading/TradingInventoryView.tsx` (`1,450L`; `12` direct AST interactive nodes) + `src/components/screens/trading/StockMovementModal.tsx` (`480L`; `15` direct AST interactive nodes) + `WmsWorkspace` (`common/wms/WmsWorkspace.tsx`) + `WmsBarcodePrintModal`.
- **What It Is For (1 line):** Multi-warehouse stock balance by depot, inter-depot transfer/entry/exit vouchers (`Bon d'Entrée`, `Bon de Sortie`, `Transfert Inter-Dépôt`), WMS lot/DLC control, and EAN-13/Auto-ID barcode scanning & printing.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L651-670`):** Title (`t('trading_inventory_title', 'Stocks')`), secondary CTA `+ Nouveau Dépôt` (`L661`), primary CTA `+ Mouvement de Stock` (`StockMovementModal`).
2. **`BeadTabs` (`L672`):** `subTab`: `'stock_state' | 'vouchers' | 'wms'` (note: `wms` pod is gated by `isPhase2_5Enabled()`).
3. **`ScreenKpiBanner` (`L702`):** Depot valuation, alert SKUs (`stockAlertOnly` filter), voucher counts.
4. **`ScreenPod` Depots Hub (`L742-820`):** Horizontal tile selector: `'all'` (`Tous / GLOBAL` with total valuation, `L767`) + one button per `warehouse` showing `code`, `name`, `city`, and depot valuation (`L792`).
5. **`ScreenPod` Collection / WMS (`L822-1127`):**
   - When `wms`: renders `<WmsWorkspace />`.
   - When `stock_state`: `UniversalDataCollection` per product with depot-specific stock via `getProductStockInDepot` + CSV export (`atrium-trading-stock-YYYY-MM-DD.csv`) + Barcode label print triggers.
   - When `vouchers`: `UniversalDataCollection` of `stockVouchers` + CSV export (`atrium-trading-vouchers-YYYY-MM-DD.csv`).
6. **Two Slide-Over Inspectors:**
   - Product Inspector (`L1144`, tabs `'stock' | 'valorisation' | 'mouvements'`, with `InspectorWideButton` `Enregistrer un mouvement de stock` at `L1232`).
   - Voucher Inspector (`L1292`, tabs `'bon' | 'trajet' | 'articles'`).
7. **Modals:**
   - Inline New Depot Modal (`L1384-1445`).
   - `<StockMovementModal />` (`480L`).
   - `<WmsBarcodePrintModal />`.

---

## 3. Data Shown & Computed Values
- **Selectors (`L79-93`):** `products`, `warehouses`, `stockVouchers`, `branches`, `currentBusiness`, `currentBranch`.
- **Scan Bus & Deep Focus (`L129-180`):** Registers every product's `[barcode, sku, id]` with `scanBus` (`vertical: 'trading_commercial'`); subscribes to hardware/camera barcode scans (`subscribeScanBus`) and `atrium:focus-entity` custom events to auto-open `Product` inspector.
- **Persistence:** `createWarehouseDepot` (`L95`) in `TradingInventoryView`; `createStockVoucher` in `StockMovementModal`.

---

## 4–12. Controls, Modals, States, Vocabulary & Effect Trace
- **`TradingInventoryView.tsx` (`12` AST nodes — `TRD-INV-001`..`TRD-INV-012`):**
  - `L661` `+ Nouveau Dépôt`, `L672` `BeadTabs` (`stock_state`/`vouchers`/`wms`), `L767` All Depots tile, `L792` per-depot tile, `L1232` Inspector movement shortcut, `L1400-1431` New Depot form (`Code Dépôt *`, `Nom du Dépôt / Hangar *`, `Adresse Logistique`, `Ville`, `Annuler`, `Créer le Dépôt`).
- **`StockMovementModal.tsx` (`15` AST nodes — `TRD-STK-001`..`TRD-STK-015`):**
  - Close (`L241`), Form (`L252`), Direction `LiveSegmentedControl` (`entree` | `sortie` | `transfert`, `L258`), Source/Concerned Depot `LabelSelect` (`L297`), Target Depot `LabelSelect` (conditional on `transfert`, `L310`), Reason `LabelSelect` (`L325`), Date `LabelInput[date]` (`L346`), Operator `LabelInput` (`L356`), Add Item button (`L370`), Article `LabelSelect` (`L391`), Qty `LabelInput[number]` (`L406`), Remove Item button (`L416`, disabled if `items.length <= 1`), Observations `LabelInput` (`L445`), Cancel (`L463`), Submit (`L472`).
- **Missing Locale Key (`CONFIRMED`):** `t('trading_inventory_sections', ...)` at `TradingInventoryView.tsx:676` is missing from `en.json`, `fr.json`, and `ar.json` (renders inline ternary fallback).
- **Hardcoded Strings:** `33` in `TradingInventoryView.tsx` (depot modal labels/city default `'Alger'`, inspector button/titles) + `5` in `StockMovementModal.tsx`.
- **RBAC:** Neither `TradingInventoryView` nor `StockMovementModal` imports `resolveBoutiquePermissions` or checks `isReadOnlyAuditor`.

---

## 13. Observations (Evaluation Only)
- **O-TRD-INV-01 (Missing Locale Key & Unlocalized Depot Form):** `trading_inventory_sections` (`TradingInventoryView.tsx:676`) is absent from all three locale files (`en/fr/ar.json`), and the inline New Depot modal (`L1384-1435`) plus `Product` inspector action (`L1232`) contain `33` hardcoded French strings (`CONFIRMED`).
- **O-TRD-INV-02 (No `categorySettings` Reading in Stock Alerts):** `TradingInventoryView` evaluates product alert thresholds per product (`reorderLevel`) and never reads `trading_commercial` `categorySettings`.
