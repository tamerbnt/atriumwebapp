# Screen Sheet — `pos_inventory`: Orders, Receipts, Carnet & Optical (`registrations`, `members`)

## 1. Header
- **Category:** `pos_inventory` (`CONFIRMED`: `src/components/screens/pos/PosOrdersView.tsx`).
- **Roles:** In `POS_ROLES`, `'registrations'` is allowed for `owner`, `cashier`, `waiter`, `kitchen`, `shift_supervisor`, `optician`, `branch_manager` (excluded for `stock_manager`, `central_buyer`, `hq_controller`). When `activePosRole === 'staff'`, `App.tsx:2155-2157` maps both `'registrations'` and `'members'` to `PosOrdersView`.
- **Route / Screen Key:** `registrations`, `members`.
- **Files:**
  - `src/components/screens/pos/PosOrdersView.tsx` (`2045L`; `22` direct AST interactive nodes)
  - `src/components/screens/pos/PosCarnetOpticalPanel.tsx` (`569L`; `29` direct AST interactive nodes)
- **What It Is For (1 line):** Multi-tab receipts & order journal covering completed POS sales (with 80mm thermal reprint, partial/full refunds, void PIN, official invoice issuance, deferred split payment), parked carts, customer Carnet debt ledger, and Optical Rx lab tracking.

---

## 2. Layout & 3. Data Shown
- **Top `BeadTabs` (`L840`):** `4` tabs: `'sales'` (`Ventes / Tickets`), `'parked'` (`Paniers en attente`), `'carnet'` (`Carnet Crédit` -> `PosCarnetOpticalPanel mode="carnet"`), `'optical'` (`Optique Rx` -> `PosCarnetOpticalPanel mode="optical"`).
- **Selectors:** `sales`, `parkedOrders`, `posCreditEntries`, `posOpticalPrescriptions`, `receiptConfig`, `branches`, `members`, `products`.
- **Live Receipt Config Usage (`CONFIRMED`):** Modal 80mm thermal receipt preview renders `receiptConfig.headerTitle`, `subHeader`, `address`, `phone`, `taxId`, `footerMessage`, `showCashier`, `showTaxBreakdown`, `showBarcode` (`PosOrdersView.tsx:1680-1795`).

---

## 4. Controls (`51` Direct AST Interactive Nodes Across 2 Files)

### 4A. `PosOrdersView.tsx` (`22` Direct Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L645` | `'Ticket Thermique 80mm'` | `button` | Sale row fan action | Sets `selectedSaleForReceipt(s)` opening thermal print modal (`UI-ONLY`). |
| 2 | `L660` | `'Refund / Avoir'` | `button` | Sale row fan action | Sets `selectedSaleForRefund(s)` opening refund modal (`UI-ONLY`). |
| 3 | `L749` | `'Reprendre'` | `button` | Parked cart row fan | `resumeParkedOrder(po.id); setScreen('shop')` (`REAL` + `Navigation`). |
| 4 | `L764` | `'Supprimer le ticket'` | `button` | Parked cart row fan | `deleteParkedOrder(po.id)` (`REAL`, no confirm modal). |
| 5 | `L840` | Mode `BeadTabs` (`sales`/`parked`/`carnet`/`optical`) | Tab strip | Always visible | Sets `activeSubTab` (`UI-ONLY`). |
| 6 | `L1473` | `'Imprimer Ticket Thermique 80mm'` | `InspectorWideButton` | Sale Inspector | Opens 80mm receipt modal (`UI-ONLY`). |
| 7 | `L1480` | `'Issue Official Invoice'` | `InspectorWideButton` | Sale Inspector | Opens unified invoice modal (`UI-ONLY`). |
| 8 | `L1486` | `'Record Split / Deferred Payment'` | `InspectorWideButton` | Sale Inspector | Opens unified payment modal (`UI-ONLY`). |
| 9 | `L1519` | `'Imprimer Ticket 80mm'` | `InspectorWideButton` | Sale Inspector | Opens 80mm receipt modal (`UI-ONLY`). |
| 10 | `L1604` | `'Reprendre en Caisse'` | `InspectorWideButton` | Parked Inspector tab 1 | Resumes parked order + redirects `'shop'` (`REAL` + `Navigation`). |
| 11 | `L1635` | `'Reprendre en Caisse'` | `InspectorWideButton` | Parked Inspector tab 2 | Resumes parked order + redirects `'shop'` (`REAL` + `Navigation`). |
| 12 | `L1743` | `action_cancel` | `Button` | Thermal receipt modal | Closes receipt modal (`UI-ONLY`). |
| 13 | `L1746` | `'PNG'` | `Button` | Thermal receipt modal | Downloads thermal PNG (`LOCAL-ONLY`). |
| 14 | `L1765` | `'SVG'` | `Button` | Thermal receipt modal | Downloads thermal SVG (`LOCAL-ONLY`). |
| 15 | `L1784` | `'Partager'` | `Button` | Thermal receipt modal | Opens `ShareArtifactModal` (`UI-ONLY`). |
| 16 | `L1793` | `'Imprimer Ticket 80mm'` | `Button` | Thermal receipt modal | Calls `window.print()` (`Print`). |
| 17–19 | `L1878, 1890, 1904` | `-` / qty `<input:number>` / `+` | `button` / `input` | Refund modal per item | Adjusts `refundQuantities[key]` within `[0, remaining]` (`UI-ONLY`). |
| 20 | `L1942` | `'Motif de retour'` | `LabelInput` | Refund modal | Sets `refundReason` (`UI-ONLY`). |
| 21 | `L1954` | `action_cancel` | `Button` | Refund modal | Closes refund modal (`UI-ONLY`). |
| 22 | `L1962` | `'Valider le Remboursement'` | `AtriumButton` | Refund modal (disabled if total qty <= 0) | Calls `refundSale(...)` (`REAL`). |

### 4B. `PosCarnetOpticalPanel.tsx` (`29` Direct Interactive Nodes)
- **Carnet Mode (`L172-386`):** `L172` `'Record Charge / Repayment'`, `L261` `'Collect Payment'`, `L290` `<form>`, `L291` Entry Type (`charge` / `repayment`), `L304` Customer picker, `L325` Customer Name, `L335` Phone, `L346` Amount (DA), `L358` Payment Method, `L372` Notes, `L382` Cancel, `L385` `'Save Entry'` (`recordPosCarnetEntry`, `REAL`).
- **Optical Mode (`L411-561`):** `L411` `'New Optical Rx'`, `L483` Advance Lab Stage button (`measured` -> `ordered_lab` -> `edging` -> `ready` -> `delivered`, `upsertOpticalPrescription` `REAL`), `L510` `<form>` (`L512` Patient Name, `L522` Phone, `L533-540` OD/OS Sphere/Cyl/Axis, `L543` PD mm, `L544` Frame, `L545` Lens Type, `L547` Optometrist, `L557` Cancel, `L560` `'Save Prescription'` `REAL`).

---

## 5–13. Row/Bulk Actions, Print/Export, Role Differences & Observations
- **CSV Exports & Void PIN:** `PosOrdersView` includes bulk selection/delete (`batchDeleteSales`) and `voidPosSaleWithPin` with `PinVerificationModal`.
- **O-POS-ORD-01 (No Internal RBAC Guard):** Zero `usePermissionContext` or `isReadOnlyAuditor` checks exist in `PosOrdersView` or `PosCarnetOpticalPanel`. Roles like `kitchen` or `waiter` (allowed `'registrations'` in `POS_ROLES`) can access Refunds, Carnet ledger entries, Optical prescriptions, and Bulk Delete (`CONFIRMED`).
- **O-POS-ORD-02 (Thermal Print Uses `receiptConfig` Header & Hardcoded FR Fan Labels):** Fan button labels `'Ticket Thermique 80mm'`, `'Refund / Avoir'`, `'Supprimer le ticket'` (`L645-764`) and `14` AST hardcoded strings leak across EN/AR locales.
