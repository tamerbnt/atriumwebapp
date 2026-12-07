# Screen Sheet — `pos_inventory`: Customers, Loyalty & Carnet CRM (`clients`, `PosClientsView`)

## 1. Header
- **Category:** `pos_inventory` (`CONFIRMED`: `src/components/screens/pos/PosClientsView.tsx:25`).
- **Roles:** Allowed on `'clients'` for `owner`, `cashier`, `shift_supervisor`, `optician`, `branch_manager` (`roleCatalog.ts:403-544`, plus `'staff'` at `App.tsx:2158-2159`). Excluded for `waiter`, `kitchen`, `stock_manager`, `central_buyer`, `hq_controller`.
- **Route / Screen Key:** `clients`.
- **Files:** `src/components/screens/pos/PosClientsView.tsx` (`372L`; `3` direct AST interactive nodes + wraps `VerticalClientsWorkspace`).
- **What It Is For (1 line):** POS customer directory tracking VIP/Loyalty/Carnet/Optical segments, Smart Pass QR credentials, manual +100 loyalty point grants (PIN-protected when enabled), Carnet debt repayment, and optical Rx lab progress.

---

## 2. Layout & 3. Data Shown
- Wraps `VerticalClientsWorkspace` (`tableName="pos_customers"`, `sourceVertical="pos_inventory"`, `entityType="member"`) with `5` role tabs (`VIP`, `Fidelite`, `Carnet`, `Optique`, `Standard`), `5` columns (`Customer`, `Segment`, `Health & RFM`, `Carnet Balance`, `Branch`), and `3` KPI cards (`Active POS Customers`, `Carnet Open Balances`, `Total Carnet Outstanding`).
- **Custom Domain Quick Action (`L155-166`):** `'+100 Points'` triggers `PinVerificationModal` if `rewardsPolicy.manualGrantPinRequired`, then `ensurePartyForEntity` + `manualRewardGrant({ units: 100 })` + `upsertClient({ loyaltyPoints })` (`REAL`).

---

## 4. Controls (`3` Direct AST Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L245` | `'Payment / Charge DZD'` (`posRepayInput`) | `LabelInput:number` | Inspector `POS & Carnet` tab | Sets `repayTargetId(client.id)` & `repayAmount` (`UI-ONLY`). |
| 2 | `L258` | `'Pay'` / `'Encaisser'` | `Button` | Inspector `POS & Carnet` tab | Calls `recordPosCarnetEntry({ entryType: 'repayment' })` + decrements `client.balanceCentimes` (`REAL`). |
| 3 | `L331` | Optical Rx row | `InspectorListItem` | Inspector `POS & Carnet` tab when `clientRxList.length > 0` | Advances `rx.labStatus` (`measured` -> `ordered_lab` -> `edging` -> `ready` -> `delivered`) via `upsertOpticalPrescription` (`REAL`). |

---

## 5–13. States, Role Differences & Observations
- **O-POS-CLI-01 (Hardcoded `DZD` & French Payment Note):** Row formatter and inspector stats hardcode `'DZD'` (`L145, 178, 233, 247`), and repayment writes hardcoded `'Règlement depuis fiche client'` (`L273`). Clicking an optical Rx list item (`L339`) advances lab status immediately with no confirmation or status indicator toast.
- **O-POS-CLI-02 (Customer Matching Falls Back to Name Lowercase):** Sales and optical prescriptions match by `client.fullName.trim().toLowerCase()` (`L183-189, 212-225`), risking collisions across homonym customers.
