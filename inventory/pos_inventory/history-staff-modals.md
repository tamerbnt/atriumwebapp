# Screen Sheet — `pos_inventory`: History (`history`), Staff (`staff`), & Wrapper Notes

## PART A — History (`history` / `PosHistoryView.tsx`)

### 1. Header
- **Category & Roles:** `pos_inventory`; allowed in `POS_ROLES` for `owner`, `branch_manager`, `hq_controller` (`roleCatalog.ts:413,505,539`).
- **Route / File:** `history` (`App.tsx:2183-2184`); `src/components/screens/pos/PosHistoryView.tsx` (`751L`; `1` direct AST interactive node).
- **What It Is For:** Chronological stock movement audit ledger (`Sale`, `Restock`, `Return`, `Damage`, `Adjustment`) + embedded `pos_inventory` undo log.

### 2–12. Layout, Data, Controls, Print/Export & States
- **KPI Banner (`L446-473`):** `Stock In (+)` emerald toggle, `Stock Out (-)` terracotta toggle, `Net Movement Delta` dark card (`netUnitsDelta` u., adjustment count, current branch name).
- **Toolbar & Table (`L476-632`):** Search (`product`, `reason`, `createdBy`, `branch`), Type chips (`All`, `Sales`, `Restock`, `Adjust`, `Undos`), `KineticFilterModal` (Branch tiles, Movement Type tiles, Direction segmented), List/Grid toggle, CSV export (`atrium-stock-movements-YYYY-MM-DD.csv` with EN headers except translated Branch), `UniversalDataCollection` (`50`/page, sortable by `date`, `product`, `type`, `qty`, `branch`).
- **Inspector (`L646-747`):** `3` tabs (`Overview`, `Audit Trail`, `Actions`) with `1` direct AST node: `L716` `InspectorWideButton` (`'Imprimer Fiche Mouvement'` -> `window.print()`, `Print`). Quick Actions inside tab 3 print & export CSV.
- **Undo Scope (`L74-82`):** `posUndoCount` includes `'settings'` entries (`e.vertical === 'pos_inventory' || e.vertical === 'settings'`), while `<EmbeddedUndoHistoryPanel vertical="pos_inventory" />` (`L504`) filters only `'pos_inventory'` entries (`CONFLICT`).

### 13. Observations (`PosHistoryView`)
- **O-POS-HST-01 (Scope Coverage & Undo Count Mismatch):** `PosHistoryView` shows only `stockMovements` (omitting `posCashSessions` Z-Reports, `posCarnetEntries`, and `sales` voids, which live in Finance/Orders), and its `Undos` chip counter includes `'settings'` entries filtered out of the panel (`L78 vs L504`).

---

## PART B — Staff (`staff` / `PosStaffView.tsx`)

- **Category & Roles:** `pos_inventory`; `owner`, `shift_supervisor`, `branch_manager` (`roleCatalog.ts:403,465,498`). Route `staff` (`App.tsx:1332`); `PosStaffView.tsx` (`137L`; `0` direct AST nodes — wraps `StandardStaffScreen`).
- **Columns (`L13-125`):** `Cashier / Store Staff` (name + role), `Shift Status` (live check-in today), `Assigned Register` (`assignedRegisterId` or `Floating`), `Cash Float Ceiling` (`maxCashFloatLimit` or `Standard`), `Phone`.

---

## PART C — Shared `BoutiqueWorkspace` Wrapper (`src/components/shared/boutique/BoutiqueWorkspace.tsx`)
- Used by both `PosRegisterView` and `PosInventoryView` (`pos_inventory`), plus `MembershipShopView` / `GymFrontDeskKiosk` and `AppointmentServicesView` / `SalonQuickChairKiosk`. Tracked centrally under shared UI inventory (`elements.csv`), while all vertical-specific modals/tabs/extensions (`PosVariantModifierModal`, `PosSplitTipModal`, `PosTablesKdsPanel`, `PosInventoryView` product/BOM modal) are indexed under `POS-*`.
