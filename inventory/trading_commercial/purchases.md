# Screen Sheet — `trading_commercial`: Purchases & Goods Receiving (`trading_purchases` / `scheduler`)

## 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts:934-1068`) for `gerant`, `magasinier`, `responsable_depot`, `comptable_daf`, `branch_depot_manager`, `purchasing_import_director`. Blocked for `commercial`, `directeur_commercial`, and `credit_controller`.
- **Route / Screen Keys:** `'trading_purchases'`, `'scheduler'` (`App.tsx:1541-1542`).
- **File:** `src/components/screens/trading/TradingPurchasesView.tsx` (`1,018L`; `14` direct AST interactive nodes) + embeds `CommercialDocPrintModal`.
- **What It Is For (1 line):** Supplier purchase order (`PO`), goods receipt (`BR`), and supplier invoice (`Facture Fournisseur`) ledger with one-click dock receiving into depot stock.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L553`):** Title (`t('trading_purchases_title', 'Achats')`), Primary CTA `+ Nouvelle Commande (PO)` opening the inline PO modal (`isPoModalOpen`).
2. **`BeadTabs` (`L564`):** `activeTab` (`'all' | 'po' | 'br' | 'facture_fournisseur'`).
3. **`ScreenKpiBanner` (`L588`):** `Total Achats TTC`, `Commandes en attente (PO)`, `Réceptions validées (BR)`.
4. **`ScreenPod` (`L630`):** `ScreenCollectionToolbar` (Search, `KineticFilterModal` with Branch/Status, List/Grid toggle, CSV export `atrium-trading-purchases-YYYY-MM-DD.csv`) + `UniversalDataCollection`.
5. **Slide-Over Inspector (`L785`):** Tabs `'commande' | 'lignes' | 'reception'`, including `InspectorWideButton` `Réceptionner à quai` (`L847`).
6. **Inline Modal (`L899-1015`):** `Nouvelle Commande d'Achat Fournisseur (PO)`.
7. **Print Modal (`L103`):** `CommercialDocPrintModal` using `commercialDocFromPurchase(doc)` adapter (`L129-173`).

---

## 3. Data Shown & Computed Values
- **Selectors (`L69-86`):** `purchaseDocs`, `b2bSuppliers`, `warehouses`, `products`, `branches`, `currentBusiness`, `currentBranch`.
- **Metrics (`L175+`):** `totalPurchasesTtc`, `pendingPoList` (`type === 'po' && status === 'Ordered'`), `receivedBrList` (`type === 'br' || status === 'Received'`).

---

## 4–12. Controls, Modals, States, Role Differences & Vocabulary
- **Interactive Controls (`14` AST nodes — `TRD-PUR-001`..`TRD-PUR-014`):**
  - Row fan actions: `Print` (`L482` -> converts PurchaseDoc to CommercialDocument and opens `CommercialDocPrintModal`), `Receive at Dock` (`L497` -> `receivePurchaseDoc(doc.id)`).
  - `BeadTabs` (`L564`) -> switches `PurchaseTab`.
  - Inspector `Receive at Dock` (`L847` -> `receivePurchaseDoc(doc.id)`).
  - Inline PO Creation Modal (`L916-1006`): Close (`L916`), Form (`L927` -> `handleCreatePo` -> `createPurchaseDoc`), Supplier `LabelSelect` (`L929`), Destination Depot `LabelSelect` (`L935`), Expected Delivery `LabelInput[date]` (`L943`), Notes / Weighing slip `LabelInput` (`L949`), Item `LabelSelect` (`L961`), Ordered Qty `LabelInput[number]` (`L988`), Cancel (`L1003`), Submit `Valider la Commande (PO)` (`L1006`).
- **Missing Multi-Line PO Controls:** Unlike `CommercialDocComposerModal` or `StockMovementModal`, `poItems` state (`L113-125`) initializes as a single-item array and the inline PO form (`L960-1000`) renders no "+ Add Line" button (`setPoItems([{ ...it, orderedQty: q }])` overwrites to a `1`-line array on quantity change!). Also `isReadOnlyAuditor` is not imported or checked anywhere in `TradingPurchasesView`.
- **Hardcoded Strings:** `21` AST hardcoded French strings (PO modal title/labels/buttons, default `"Virement bancaire"` & `"30 jours"`, hardcoded TVA `19` fallback on initial item `L122`).

---

## 13. Observations (Evaluation Only)
- **O-TRD-PUR-01 (Single-Line PO Form Constraint & Missing TVA/Price Edit Controls):** `TradingPurchasesView.tsx:960-1000` provides no button to add or remove purchase order lines and no input to override `unitCostHt` or `tvaPercent` (locked to `products[0]?.cost?.amount || 1000` and `19%`, calling `setPoItems([{ ...it, ... }])` which replaces the list with `1` item).
- **O-TRD-PUR-02 (`21` Hardcoded French Strings & No Read-Only Auditor Guard):** `TradingPurchasesView.tsx` has `21` hardcoded French UI strings in the PO modal and omits `resolveBoutiquePermissions` / `isReadOnlyAuditor` (`CONFIRMED`).
