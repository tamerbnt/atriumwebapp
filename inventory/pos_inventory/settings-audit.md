# Screen Sheet — `pos_inventory`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `pos_inventory`
Exposed in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1372-1433` across `categorySettings` (`src/types/index.ts:6618-6622`, defaults `businessConfig.ts:143-147`) and two sibling top-level POS config blocks:
1. **`categorySettings.openingCashFloatDzd`** (default `15000` DZD, step `500`) — `"Opening Cash Float (DZD)"` / `"Fond de caisse initial (DZD)"` (`L1374-1382`).
2. **`categorySettings.lowStockThreshold`** (default `10`, min `0`) — `"Low Stock Warning Threshold"` / `"Seuil alerte stock bas"` (`L1383-1390`).
3. **`categorySettings.allowNegativeStock`** (boolean toggle) — `"Allow Negative Stock"` / `"Autoriser stock négatif"` (`L1420-1431`).
4. **Sibling Field — `negativeVariancePinThresholdCentimes`** (UI input `negVariancePinThresholdDzd`, converted via `Math.round(val * 100)`, `L446, 1391-1405`) — `"Z-Report Negative Variance PIN Threshold (DZD)"`.
5. **Sibling Config — `receiptConfig.headerTitle` & `receiptConfig.footerMessage`** (`L452, 1406-1419`) — `"Thermal Receipt Header"` & `"Thermal Receipt Footer"`.

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any `pos_inventory` Runtime UI or Business Logic? | Verdict |
|---|---|---|---|---|
| `openingCashFloatDzd` | `SettingsBusinessFiscalTab.tsx:1381` | Yes (`businessConfig.ts`, setup progress) | **NO in POS.** `PosRegisterView.tsx:1203` hardcodes `handleQuickOpenCashDrawer(5000)`, `PosSplitTipModal.tsx:557` starts with empty manual float input, and `PosFinanceView.tsx:790` never prefills `openingFloatInput` from `openingCashFloatDzd`. (`medicalData.ts:905` uses the property name as a static seed on medical cash registers, unrelated to POS Settings). | **DISCONNECTED (`UI-ONLY` in POS)** |
| `lowStockThreshold` | `SettingsBusinessFiscalTab.tsx:1389` | Yes (`businessConfig.ts`, setup progress) | **NO in POS.** `PosInventoryView.tsx:122, 145, 191, 210, 230` hardcodes `reorderLevel = 5`, `PosHomeView` checks `reorderLevel ?? 5`, and `store.ts:37938` only checks the field name during CSV import parsing. | **DISCONNECTED (`UI-ONLY` config)** |
| `allowNegativeStock` | `SettingsBusinessFiscalTab.tsx:1427` | **NO** | **NO.** `BoutiqueWorkspace.tsx:292` enforces negative stock using `wmsNegativeStockPolicy` / warehouse config rather than `categorySettings.allowNegativeStock`. | **DISCONNECTED (`UI-ONLY` config)** |
| `negativeVariancePinThresholdCentimes` | `SettingsBusinessFiscalTab.tsx:446` | No (separate scalar) | **YES.** `PosFinanceView.tsx:145-149, 778-781, 1481-1484` reads `currentBusinessConfig.negativeVariancePinThresholdCentimes` to gate Z-Report closure behind `PinVerificationModal` when negative variance exceeds threshold. | **CONNECTED (`REAL` runtime effect)** |
| `receiptConfig.headerTitle` & `footerMessage` | `SettingsBusinessFiscalTab.tsx:452` | No (`updateReceiptConfig`) | **YES.** Live-rendered on thermal receipt preview, 80mm print modal, and PNG/SVG exports in `PosRegisterView.tsx:1064-1135, 1505-1565` and `PosOrdersView.tsx`. | **CONNECTED (`REAL` runtime effect)** |

---

## 3. Observations (Evaluation Only)
- **O-POS-SET-01 (`3/3` `categorySettings` Disconnected While `2/2` Sibling POS Settings Are Connected):** Every parameter stored inside `categorySettings` for `pos_inventory` (`openingCashFloatDzd`, `lowStockThreshold`, `allowNegativeStock`) is `UI-ONLY` in `pos/`, whereas the two top-level POS settings placed in the exact same settings panel (`negativeVariancePinThresholdCentimes` and `receiptConfig`) genuinely drive `PosFinanceView`, `PosRegisterView`, and `PosOrdersView` (`CONFIRMED`).
