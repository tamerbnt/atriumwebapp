# Screen Sheet — `pos_inventory`: Inventory, Variants, BOM & WMS (`scheduler`, `PosInventoryView`)

## 1. Header
- **Category:** `pos_inventory` (`CONFIRMED`: `src/components/screens/pos/PosInventoryView.tsx:37`).
- **Roles:** Allowed on `'scheduler'` for `owner`, `shift_supervisor`, `stock_manager`, `branch_manager`, and `central_buyer` (`roleCatalog.ts:403-544`, plus `'staff'` via `App.tsx:2153-2154`). **Missing Role Gate (`CONFLICT`):** Neither `cashier` nor `optician` has `'scheduler'` in `allowedScreens`, while `App.tsx:2153` lets `'staff'` open `PosInventoryView`. Inside `PosInventoryView`, `perms.canManageCatalogue` gates Add/Edit/Cost (`L82, 290-301, 314`) and `perms.canViewSuppliers && isPhase2_5Enabled()` gates the `'WMS / FEFO'` tab (`L247`).
- **Route / Screen Key:** `scheduler`.
- **Files:** `src/components/screens/pos/PosInventoryView.tsx` (`657L`; `26` direct AST interactive nodes) + wraps `BoutiqueWorkspace` & `WmsWorkspace` (`Phase 2.5`).
- **What It Is For (1 line):** Product catalogue & stock management workspace with SKU/EAN-13 barcodes, PLU scale weights, expiry dates, product variants, recipe BOM ingredient links, batch barcode label printing (`WmsBarcodePrintModal`), and WMS/FEFO multi-lot tracking.

---

## 2. Layout & 3. Data Shown
- Renders `BoutiqueWorkspace` (`initialTab="catalogue"`) with optional `'WMS / FEFO'` vertical tab (`WmsWorkspace`) and `'Print Labels'` toolbar button (`L259`).
- **Selectors (`L52-64`):** `products`, `currentBranch`, `currentBusinessConfig`, `activePosRole`, `activePosSubRole`, `rbacMatrix`.
- **Settings Disconnection (`CONFIRMED`):**
  - Default Reorder Level (`L122, 145, 191, 210, 230`) hardcodes `5` rather than reading `currentBusinessConfig.categorySettings?.lowStockThreshold` (`10`).
  - Currency values (`price`, `cost`, variant pricing `L206-207, 226-227, 383, 396, 507`) hardcode `'DZD'`/`'DA'`.
  - Negative stock enforcement delegates to `BoutiqueWorkspace` (`wmsNegativeStockPolicy`), ignoring `categorySettings.allowNegativeStock`.

---

## 4. Controls (`26` Direct AST Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L259` | `'Print Labels'` / `'Étiquettes'` | `AtriumButton` | When `products.length > 0` | Sets `barcodePrintTargets` (first 24 SKUs) opening `WmsBarcodePrintModal` (`UI-ONLY`). |
| 2 | `L314` | Product form (`<form>`) | `form` | Add/Edit Product modal | Validates & dispatches `addProduct` / `updateProduct` (`REAL`). |
| 3 | `L315` | Product name | `LabelInput` | Product modal | Sets `formName` (`UI-ONLY`). |
| 4 | `L327` | Category (`Beverage`, etc.) | `LabelSelect` | Product modal | Sets `formCategory` (`UI-ONLY`). |
| 5 | `L343` | Sales Unit (`pcs`, `kg`, etc.) | `LabelSelect` | Product modal | Sets `formUnit` (`UI-ONLY`). |
| 6 | `L360` | `SKU` | `LabelInput` | Product modal | Sets `formSku` (`UI-ONLY`). |
| 7 | `L371` | `EAN-13 Barcode` | `LabelInput` | Product modal | Sets `formBarcode` (`UI-ONLY`). |
| 8 | `L383` | `Retail Price TTC (DA)` | `LabelInput:number` | Product modal | Sets `formPrice` (`UI-ONLY`). |
| 9 | `L396` | `Cost Price HT (DA)` | `LabelInput:number` | Product modal & `!isStaff` | Sets `formCost` (`UI-ONLY`). |
| 10 | `L411` | `Initial Stock` | `LabelInput:number` | Product modal | Sets `formStock` (`UI-ONLY`). |
| 11 | `L423` | `Reorder Threshold` | `LabelInput:number` | Product modal (defaults `'5'`) | Sets `formReorder` (`UI-ONLY`). |
| 12 | `L437` | `Scale PLU Code` | `LabelInput` | Product modal | Sets `formPluCode` (`UI-ONLY`). |
| 13 | `L447` | `Expiry Date` | `LabelInput:date` | Product modal | Sets `formExpiryDate` (`UI-ONLY`). |
| 14 | `L458` | Weighted (`Balance`) checkbox | `input:checkbox` | Product modal | Toggles `formIsWeighted` (`UI-ONLY`). |
| 15 | `L474` | `'+ Add Variant'` | `button` | Product modal | Appends row to `formVariants` (`UI-ONLY`). |
| 16–19 | `L496, 507, 520, 535` | Variant Label (`text`), Price (`DA` `number`), Qty (`number`), Remove `×` (`button`) | `input` ×3 + `button` | Per variant row | Updates/removes item in `formVariants` (`UI-ONLY`). |
| 20 | `L553` | `'+ Add Ingredient'` | `button` | Product modal | Appends BOM link to `formRecipeBom` (`UI-ONLY`). |
| 21–24 | `L577, 598, 603, 619` | Ingredient `<select>` + `<option>` (`L598`), Quantity (`L603`), Remove `×` (`L619`) | `select` + `option` + `input` + `button` | Per BOM row | Updates/removes ingredient in `formRecipeBom` (`UI-ONLY`). |
| 25 | `L631` | `action_cancel` | `Button` | Product modal | Closes modal (`UI-ONLY`). |
| 26 | `L639` | `'Save Changes'` / Create | `Button:submit` | Product modal | Submits product form (`REAL` via `addProduct`/`updateProduct`). |

---

## 5–13. States, Roles, Print/Export & Observations
- **Print (`L259` -> `WmsBarcodePrintModal`):** Prints thermal/adhesive barcode labels for up to `24` products.
- **O-POS-INV-01 (Reorder Threshold & Allow-Negative-Stock Disconnected):** Form default reorder is `'5'` (`L145`) and fallback reorder is `5` (`L122, 191, 210, 230`), ignoring `categorySettings.lowStockThreshold` (`10`), while `BoutiqueWorkspace` uses `wmsNegativeStockPolicy` instead of `categorySettings.allowNegativeStock` (`CONFIRMED`).
- **O-POS-INV-02 (Hardcoded `DZD` & `Cost Price` Gating):** Product creation/update hardcodes `currency: 'DZD'` (`L206-207, 226-227`) and variant placeholder `'DA'` (`L507`).
