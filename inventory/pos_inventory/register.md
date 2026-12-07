# Screen Sheet — `pos_inventory`: Register, Floor KDS, Variants & Split Payment (`shop`, `PosRegisterView`)

## 1. Header
- **Category:** `pos_inventory` (`CONFIRMED`: `src/components/screens/pos/PosRegisterView.tsx:112`).
- **Roles:** Allowed on `'shop'` for `owner`, `cashier`, `waiter`, `shift_supervisor`, `stock_manager`, `optician`, `branch_manager` (`roleCatalog.ts:403-544`, plus `'staff'` via `App.tsx:2151-2152`). Also inspects `perms` via `resolveBoutiquePermissions('pos_inventory', ...)` (`L185`) and `activePosSubRole` (`cashier`, `waiter`, `kitchen`).
- **Route / Screen Key:** `shop` (and `dashboard` when `activePosRole === 'staff'`).
- **Files:**
  - `src/components/screens/pos/PosRegisterView.tsx` (`1686L`; `26` direct AST interactive nodes)
  - `src/components/screens/pos/PosTablesKdsPanel.tsx` (`635L`; `20` direct AST interactive nodes)
  - `src/components/screens/pos/PosSplitTipModal.tsx` (`634L`; `26` direct AST interactive nodes)
  - `src/components/screens/pos/PosVariantModifierModal.tsx` (`327L`; `8` direct AST interactive nodes)
  - Wraps shared `BoutiqueWorkspace` (`src/components/shared/boutique/BoutiqueWorkspace.tsx`).
- **What It Is For (1 line):** Multi-tab touch POS register featuring barcode/PLU scanning, variants/modifiers/weighted items, table floor plan & Kitchen Display (KDS), parked carts, split/tip/delivery checkout with cash session gating, thermal 80mm receipt branding & PNG/SVG/WhatsApp export.

---

## 2. Layout
1. **`BoutiqueWorkspace` Shell (`L1297-1327`):**
   - `headerSecondaryActions` (`L1176-1242`): F&B `LiveSegmentedControl` (`Cashier | Waiter | Kitchen` when `perms.canViewTablesKds`), Cash Drawer button/badge (`Open Drawer` -> `5000 DZD` quick open, or `Drawer Open`), `Last Ticket` button, Sound Mute/Unmute icon button.
   - `extraRegisterHeaderSlot` (`L1244-1285`): `FiscalDateWarningBanner` + Order Channel segmented bar (`Counter | Dine-In | Takeaway | Delivery`) + selected Table chip.
2. **Tabs inside `BoutiqueWorkspace` (`mappedInitialTab`):**
   - `'caisse'` (Register & Cart + Loyalty/Avoir lookup + Parked Carts).
   - `'tables_kds'` (`PosTablesKdsPanel`, gated by `perms.canViewTablesKds`): Floor Plan grid + Kitchen Display Queue cards (`pending`, `preparing`, `ready`, `served`).
   - `'receipt_settings'` (gated by `perms.canEditReceiptSettings`): Thermal 80mm Receipt Designer (`headerTitle`, `subHeader`, `phone`, `taxId`, `address`, `footerMessage`, toggles `showTaxBreakdown`, `showCashier`, `showBarcode`) + live 300px receipt preview with `StandardBarcodeSvg` + `IsoQrSvg`.
3. **Modals:** Custom Item Modal (`L1330-1388`), `PosVariantModifierModal`, `PosSplitTipModal`, Sale Success 80mm Receipt Modal (`L1485-1639`), and `ShareArtifactModal` (`L1643-1676`).

---

## 3. Data Shown
- **Selectors (`L141-165`):** `products`, `members`, `crmParties`, `crmPartyLinks`, `crmCredentials`, `rewardWallets`, `rewardsPolicy`, `staff`, `currentBranch`, `currentBusinessConfig`, `sales`, `receiptConfig`, `posCashSessions`, `posFloorTables`, `posKitchenOrders`, `activePosSubRole`.
- **Settings Used (`CONFIRMED`):** Reads `receiptConfig.headerTitle`, `subHeader`, `phone`, `taxId`, `address`, `footerMessage`, `showTaxBreakdown`, `showCashier`, `showBarcode` LIVE (`L1063-1137`, `L1505-1565`). Reads `currentBusinessConfig.defaultTvaRate` unless `taxContext.isZeroTva`. Does **NOT** read `categorySettings.openingCashFloatDzd` (Quick Open Drawer hardcodes `5000` at `L1203`!) or `categorySettings.allowNegativeStock` (`BoutiqueWorkspace` uses `wmsNegativeStockPolicy`).

---

## 4. Controls (`80` Direct AST Interactive Nodes Across 4 Files)

### 4A. `PosRegisterView.tsx` (`26` Direct Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L945` | `shop_field_store_title` | `LabelInput` | `receipt_settings` tab | `updateReceiptConfig({ headerTitle })` (`REAL`). |
| 2 | `L954` | `shop_field_tagline` | `LabelInput` | `receipt_settings` tab | `updateReceiptConfig({ subHeader })` (`REAL`). |
| 3 | `L964` | `shop_field_phone` | `LabelInput` | `receipt_settings` tab | `updateReceiptConfig({ phone })` (`REAL`). |
| 4 | `L973` | `shop_field_tax_id` | `LabelInput` | `receipt_settings` tab | `updateReceiptConfig({ taxId })` (`REAL`). |
| 5 | `L983` | `shop_field_address` | `LabelInput` | `receipt_settings` tab | `updateReceiptConfig({ address })` (`REAL`). |
| 6 | `L992` | `shop_field_footer` | `LabelInput` | `receipt_settings` tab | `updateReceiptConfig({ footerMessage })` (`REAL`). |
| 7 | `L1010` | `shop_toggle_tax` | `LiveSwitch` | `receipt_settings` tab | `updateReceiptConfig({ showTaxBreakdown })` (`REAL`). |
| 8 | `L1026` | `shop_toggle_cashier` | `LiveSwitch` | `receipt_settings` tab | `updateReceiptConfig({ showCashier })` (`REAL`). |
| 9 | `L1042` | `shop_toggle_barcode` | `LiveSwitch` | `receipt_settings` tab | `updateReceiptConfig({ showBarcode })` (`REAL`). |
| 10 | `L1179` | Sub-role (`cashier`/`waiter`/`kitchen`) | `LiveSegmentedControl` | `perms.canViewTablesKds` | Calls `setActivePosSubRole` + switches tab (`REAL` store pref). |
| 11 | `L1200` | `'Open Drawer'` | `AtriumButton` | When `!openCashSession` | Opens cash drawer with hardcoded `5000` float (`REAL`). |
| 12 | `L1220` | `'Last Ticket'` | `AtriumButton` | When `lastCompletedSale` set | Reopens receipt modal (`UI-ONLY`). |
| 13 | `L1230` | Sound mute toggle | `button` | Always in header | Toggles `soundEnabled` beep (`UI-ONLY`). |
| 14 | `L1250` | Order channel (`counter`/`dine_in`/`takeaway`/`delivery`) | `LiveSegmentedControl` | `perms.canViewTablesKds` | Sets `orderChannel` (`UI-ONLY`). |
| 15 | `L1269` | Clear table chip `×` | `button` | When `selectedTable` set | Clears `selectedTableId` & `activeKitchenOrderId` (`UI-ONLY`). |
| 16 | `L1335` | Custom Item form | `form` | Custom item modal | Calls `handleAddCustomItem` (`UI-ONLY` adds line). |
| 17 | `L1336` | `shop_custom_name` | `LabelInput` | Custom item modal | Updates `customItemName` (`UI-ONLY`). |
| 18 | `L1348` | `shop_custom_price` | `LabelInput:number` | Custom item modal | Updates `customItemPrice` (`UI-ONLY`). |
| 19 | `L1360` | `shop_custom_category` | `LabelInput` | Custom item modal | Updates `customItemCategory` (`UI-ONLY`). |
| 20 | `L1372` | `action_cancel` | `Button` | Custom item modal | Closes Custom item modal (`UI-ONLY`). |
| 21 | `L1380` | `shop_custom_btn_add` | `Button:submit` | Custom item modal | Submits custom item (`UI-ONLY`). |
| 22 | `L1571` | `PNG` | `Button` | Receipt modal | Renders & downloads thermal receipt PNG (`LOCAL-ONLY`). |
| 23 | `L1590` | `SVG` | `Button` | Receipt modal | Exports thermal receipt SVG (`LOCAL-ONLY`). |
| 24 | `L1612` | `Share` | `Button` | Receipt modal | Opens `ShareArtifactModal` (`UI-ONLY`). |
| 25 | `L1621` | `shop_btn_print` | `Button` | Receipt modal | Calls `window.print()` (`Print`). |
| 26 | `L1630` | `shop_btn_new_order` | `Button` | Receipt modal | Clears `completedSale` (`UI-ONLY`). |

### 4B. `PosTablesKdsPanel.tsx` (`20` Direct Interactive Nodes)
1. `L166` `'Add Table'` (`Button`) -> opens Add Table modal (`UI-ONLY`).
2. `L205` Floor table tile (`button`) -> assigns table / loads KDS order (`UI-ONLY`).
3. `L412` `'Start Prep'` (`Button`) -> `onUpdateKdsStatus(id, 'preparing')` (`REAL`).
4. `L422` `'Ready'` (`Button`) -> `onUpdateKdsStatus(id, 'ready')` (`REAL`).
5. `L433` `'Served'` (`Button`) -> `onUpdateKdsStatus(id, 'served')` (`REAL`).
6. `L442` `'Edit / Add'` (`Button`) -> loads KDS order back to register (`UI-ONLY`).
7. `L451` `'Move'` (`Button`) -> opens Transfer Table modal (`UI-ONLY`).
8. `L471` `'Settle / Split'` (`Button`) -> opens `PosSplitTipModal` (`UI-ONLY`).
9. `L482` `'Void Ticket (Manager PIN)'` (`button`) -> opens `PinVerificationModal` then `onVoidKdsOrder` (`REAL`).
10–16. `L511` Add Table form (`Code` `L513`, `Seats` `L524`, `Display Label` `L536`, `Floor Zone` `L547`, `Cancel` `L558`, `Create Table` `L561` -> `upsertPosFloorTable` `REAL`).
17–20. `L574` Transfer Table form (`Target Free Table` `L578`, `Cancel` `L595`, `Confirm Transfer` `L598` [disabled when `!targetTableId`] -> `transferPosOrderTable` `REAL`).

### 4C. `PosSplitTipModal.tsx` (`26` Direct Interactive Nodes)
1. `L233` Order Channel segmented (`counter`/`dine_in`/`takeaway`/`delivery`).
2–4. `L256, L267, L277` Delivery inputs (`Delivery Address`, `Courier / Driver`, `Delivery Fee (DA)`).
5–6. `L302, L317` Tip quick pills (`0`, `100`, `200`, `500 DA`) & custom tip `number` input.
7–8. `L353, L365` Settlement Mode (`Single | Split`) & Single payment method (`Cash | Card | BaridiMob | Avoir | Carnet`).
9–10. `L396, L404` `'Exact Cash'` button & `shop_amount_tendered_input`.
11–12. `L428, L446` Split mode (`Equal | By Items | Custom`) & Split count quick buttons (`2`, `3`, `4`).
13–19. `L480` Per-share method `<select>` with `<option>`s `L497` Cash, `L498` Card, `L499` BaridiMob, `L501` Avoir (`walletBalanceDzd`), `L503` Carnet + `L508` custom share amount `<input>`.
20–21. `L557, L566` Quick Drawer Open inline float input & `'Open Drawer'` button (`openPosCashSession`, `REAL` when cash drawer closed).
22–24. `L583, L592, L604` Cashier `<LabelSelect>`, Customer Phone `<LabelInput:tel>`, Notes `<LabelInput>`.
25–26. `L616` Cancel & `L619` Complete Sale (`processSale` + `commitRewardRedemption` + optional `recordCrmWalletEntry` / `settlePosKitchenOrder`, `REAL`; disabled if unbalanced split or cash without open session).

### 4D. `PosVariantModifierModal.tsx` (`8` Direct Interactive Nodes)
1–8. `L159` `<form>`, `L174` Variant pill selector buttons, `L223` Modifier option buttons, `L254` `Net Weight (kg)`, `L268` `Quantity`, `L280` `Kitchen / prep note`, `L316` `Cancel`, `L319` `Add to Order` (`UI-ONLY` appends item to register cart).

---

## 5–12. Modals, Print/Export, Role Differences, Vocabulary & Effect Trace
- **Print & Export (`L1571-1621`):** Thermal 80mm receipt uses `useResolvedPrintTemplate('pos_ticket', 'receipt')` merged with live `receiptConfig`, plus PNG (`renderCardOrLabelPngBlob`), SVG (`exportCompositeCardSvgMarkup`), WhatsApp/QR `ShareArtifactModal`, and `window.print()`.
- **Role Differences (`CONFIRMED`):** Uses `perms` (`canUseCaisse`, `canViewTablesKds`, `canEditReceiptSettings`) and `canPerformPosActionBySubRole(activePosSubRole, 'send_to_kitchen')`.
- **Hardcoded Currency:** `'DA'` / `'DZD'` strings appear in `PosSplitTipModal` (`L277, 302, 501`) and `'5000'` float fallback (`PosRegisterView.tsx:1203`).

---

## 13. Observations (Evaluation Only)
- **O-POS-REG-01 (Quick Drawer Hardcodes `5000 DZD` Over Configured `openingCashFloatDzd`):** `PosRegisterView.tsx:1203` calls `handleQuickOpenCashDrawer(5000)` instead of `currentBusinessConfig.categorySettings?.openingCashFloatDzd ?? 15000`, contradicting the Settings input (`SettingsBusinessFiscalTab.tsx:1380`).
- **O-POS-REG-02 (Thermal Receipt Branding Is Truly Connected):** Unlike `categorySettings` scalars, `receiptConfig` (`headerTitle`, `footerMessage`, toggles) written in Settings (`SettingsBusinessFiscalTab.tsx:452`) is live-rendered in `PosRegisterView.tsx:1063-1137, 1505-1565` and `PosOrdersView.tsx`.
