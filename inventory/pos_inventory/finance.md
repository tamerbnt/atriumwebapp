# Screen Sheet — `pos_inventory`: Finance, Cash Drawer & Z-Report (`finance`, `PosFinanceView`)

## 1. Header
- **Category:** `pos_inventory` (`CONFIRMED`: `src/components/screens/pos/PosFinanceView.tsx`).
- **Roles:** Allowed on `'finance'` for `owner`, `cashier`, `shift_supervisor`, `branch_manager`, and `hq_controller` (`isReadOnlyAuditor: true`). **RBAC Gap (`CONFLICT`):** Zero `usePermissionContext` / `isReadOnlyAuditor` guards inside `PosFinanceView.tsx`; `hq_controller` can open drawers, record/delete cash movements, and issue Z-Reports.
- **Route / Screen Key:** `finance`.
- **Files:** `src/components/screens/pos/PosFinanceView.tsx` (`1490L`; `17` direct AST interactive nodes).
- **What It Is For (1 line):** Cash register shift & petty-cash expense ledger with opening float entry, cash/card/BaridiMob Z-Report variance calculation, manager PIN escalation above configurable negative variance threshold, and 80mm Z-Report print history.

---

## 2. Layout & 3. Data Shown
- **Header + Drawer Control Banner (`L675-825`):** Open/Close cash drawer controls (`openingFloatInput`, `actualCashInput`), real-time expected vs actual cash variance readout, expense journal KPIs (`ScreenKpiBanner`), `ScreenCollectionToolbar` + `UniversalDataCollection` for `posCashMovements`/`expenses`, Expense Creation Modal (`L1161-1240`), Z-Report Archive & Print Modal (`L1291-1485`), and `PinVerificationModal` (`L1481-1486`).
- **Settings Connection (`CONFIRMED`):**
  - `negativeVariancePinThresholdCentimes` (`SettingsBusinessFiscalTab.tsx:446, 1392-1404`) **IS CONNECTED** in `PosFinanceView.tsx:145-149, 778-781, 1481-1484`! When cash variance deficit exceeds threshold, closing triggers `PinVerificationModal` before calling `closePosCashSessionAndIssueZReport`.
  - However, `openingFloatInput` default does **NOT** prefill from `categorySettings.openingCashFloatDzd`.

---

## 4. Controls (`17` Direct AST Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L642` | `'Delete entry'` | `button` | Expense row fan | Calls `handleDeleteExpense` -> `deletePosCashMovement` (`REAL`, no confirm). |
| 2 | `L682` | `'Open Cash Drawer'` | `AtriumButton` | In drawer card | Calls `handleOpenDrawerSession` -> `openPosCashSession` (`REAL`). |
| 3 | `L692` | `'Close Drawer & Issue Z'` | `AtriumButton` | Disabled when `isClosingZ` | Evaluates variance vs `negativeVariancePinThresholdCentimes`; prompts PIN or closes Z-Report (`REAL`). |
| 4 | `L790` | Opening Float (`DZD`) | `input:number` | Disabled if `Boolean(openSession)` | Sets `openingFloatInput` (`UI-ONLY`). |
| 5 | `L809` | Actual Cash Count (`DA réel`) | `input:number` | When drawer open | Sets `actualCashInput` (`UI-ONLY`). |
| 6 | `L1121` | `'Éditer le Rapport Z de Clôture'` | `InspectorWideButton` | Inside Expense Inspector | Closes inspector & opens Z-Report modal (`UI-ONLY`). |
| 7 | `L1161` | Expense form | `form` | Expense Modal | Calls `handleAddExpense` -> `addPosCashMovement` (`REAL`). |
| 8–12 | `L1167, 1179, 1190, 1207, 1220` | `Payee`, `Amount (DZD)`, `Category` (`LabelSelect`), `Payment Method` (`LabelSelect`), `Notes / Receipt Ref` | Inputs/Selects | Expense Modal | Updates modal draft fields (`UI-ONLY`). |
| 13–14 | `L1231, 1234` | `action_cancel` (`Button`) & `'Record Expense'` (`Button:submit`) | Buttons | Expense Modal | Cancels or submits expense (`REAL`). |
| 15 | `L1291` | `'View / Reprint'` | `Button` | Per archived Z-Report row | Sets `activeZReportId` & opens Z-Report modal (`UI-ONLY`). |
| 16–17 | `L1444, 1447` | `'Close'` & `'Print Z-Report 80mm'` | `Button` ×2 | Inside Z-Report Modal | Closes or calls `reprintPosZReport(rep.id); window.print()` (`REAL` + `Print`). |

---

## 5–13. Print/Export, Role Differences & Observations
- **O-POS-FIN-01 (Variance Threshold Connected; Opening Float Default Disconnected):** `PosFinanceView.tsx:145-149, 778-781` enforces `currentBusinessConfig.negativeVariancePinThresholdCentimes` via `PinVerificationModal` (`CONFIRMED`), while `openingFloatInput` ignores `categorySettings.openingCashFloatDzd`.
- **O-POS-FIN-02 (Missing `isReadOnlyAuditor` Guard & `DZD` Hardcoding):** `hq_controller` (`isReadOnlyAuditor: true`) receives `'finance'` in `roleCatalog.ts:539` with full mutation access inside `PosFinanceView` (`23` hardcoded strings & literal `'DZD'`/`'DA'` labels).
