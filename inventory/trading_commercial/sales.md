# Screen Sheet — `trading_commercial`: B2B Sales, POS Caisse & Delivery Rounds (`trading_sales` / `registrations`)

## 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts:934-1068`) across `gerant`, `commercial`, `magasinier`, `directeur_commercial`, `responsable_depot`, `comptable_daf`, `branch_depot_manager`, `credit_controller` (`isReadOnlyAuditor: true`). Blocked only for `purchasing_import_director`.
- **Route / Screen Keys:** `'trading_sales'`, `'registrations'` (`App.tsx:1539-1540`).
- **File:** `src/components/screens/trading/TradingSalesView.tsx` (`1,981L`; `42` direct AST interactive nodes) + embeds `BoutiqueCaissePanel`, `CommercialDocComposerModal`, `CommercialDocPrintModal`, `UnifiedInvoiceComposerModal`, `UnifiedInvoicePrintModal`.
- **What It Is For (1 line):** Multi-mode commercial sales workspace combining quick B2B/counter Caisse (`BoutiqueCaissePanel`), full B2B document lifecycle (`Devis`, `Commande`, `BL`, `Facture`, `Avoir`), field delivery-round reconciliation (`Tournées`), and DGI unified invoicing.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L853-928`):** Title (`t('trading_sales_title', 'Ventes')`), top actions (hidden when `perms.isReadOnlyAuditor || salesMode === 'caisse'`): `Unified Document` (`L877`), `New Devis` (`L890`), `New BL` (`L898`), plus Primary CTA `New Invoice` (`handleCreateNew('facture')`), and `BeadTabs` switching `salesMode` (`'caisse' | 'documents' | 'rounds'`, `L911`). Note: `useGuideEnsureTab` runs on `'trading_sales'`.
2. **Mode `'caisse'`:** Renders `<BoutiqueCaissePanel />` (shared boutique checkout wired to wholesale products, `b2bClients`/`members`, and `perms`).
3. **Mode `'rounds'` (`L949-1068`):** Field Delivery Rounds (`Tournées de Livraison B2B`) pod with `+ Créer une Tournée` (`L964`, hidden if `isReadOnlyAuditor`) and table (`8` cols, `L1007-1017`).
4. **Mode `'documents'` (`L1070-1610`):**
   - Document-type `BeadTabs` (`L1070`: `'all'`, `'devis'`, `'commande'`, `'bl'`, `'facture'`, `'avoir'`).
   - **`ScreenKpiBanner` (`L1093`):** Clickable KPI cards (Net Facturé TTC / Encours / Devis / BLs).
   - **`ScreenPod` (`L1129-1401`):** `ScreenCollectionToolbar` (Search, Filter modal trigger, Status filter/chips, View toggle `list`/`grid`, CSV export) + `UniversalDataCollection` with multi-select bulk actions (`Download CSV`, status actions gated by `!isReadOnlyAuditor`) and row fan actions.
   - **Unified Billing Ledger Pod (`L1554-1612`):** Secondary card grid/list for `unifiedDocuments` where `sourceVertical === 'trading_commercial' || docType === 'facture'`, with `Issue` (`L1582`), `Credit Note` (`L1591`), and `Print` (`L1599`) buttons.
5. **Slide-Over Inspector (`L1418-1550`) & 3 Embedded Inline Modals:**
   - Inspector tabs: `'overview' | 'items' | 'reglement'`, including Convert CTA (`Convertir en BL` / `Facturer ce BL` at `L1492`, `L1541`).
   - Partial Conversion Modal (`L1618-1710`).
   - New Delivery Round Modal (`L1711-1822`).
   - Reconcile & Close Delivery Round Modal (`L1823-1940`).

---

## 3. Data Shown & Computed Values
- **Selectors (`L128-149`):** `commercialDocs`, `unifiedDocuments`, `tradingDeliveryRounds`, `b2bClients`, `members`, `products`, `staffList`, `branches`, `activeTradingRole`, `rbacMatrix`.
- **RBAC (`L164-170`):** Calls `resolveBoutiquePermissions('trading_commercial', ...)` (`perms.isReadOnlyAuditor` is `true` for `credit_controller`).
- **Delivery Rounds Table Columns (`L1010-1017`):** `N° Tournée`, `Chauffeur / Rep`, `Date & Véhicule`, `Arrêts`, `Attendu`, `Encaissé`, `Statut`, `[Action]`.
- **Partial Conversion Modal Table Columns (`L1659-1663`):** `Article`, `Total`, `Déjà conv.`, `Reliquat`, `Qté à convertir`.
- **Commercial Docs Export (`L533` / `L1240`):** `atrium-trading-sales-YYYY-MM-DD.csv` & `atrium-commercial-docs-selection-YYYY-MM-DD.csv` via `downloadCsvSafe`.

---

## 4–12. Controls, Modals, Row Actions, States & Vocabulary
All `42` direct AST interactive nodes in `TradingSalesView.tsx` are catalogued under `TRD-SAL-001`..`TRD-SAL-042` in `inventory/elements.csv`:
- **Row Fan Actions (`L738-810`):** `Print` (`setPrintDoc`), `Edit` (`!isReadOnlyAuditor`), `Partial Convert` (`!isReadOnlyAuditor`), `Issue Credit Note` (`!isReadOnlyAuditor`), `Delete` (`!isReadOnlyAuditor` -> `deleteCommercialDoc`).
- **Header & Mode Controls (`L877-1070`):** Unified Document modal trigger (`L877`), New Devis (`L890`), New BL (`L898`), `BeadTabs` (`caisse`/`documents`/`rounds`, `L911`), New Round (`L964`), Reconcile/Details (`L1051`), Doc Type `BeadTabs` (`L1070`).
- **Inspector & Unified Docs (`L1492-1599`):** Quick Convert (`L1492`, `L1541`), Issue Unified (`L1582`), Credit Note Unified (`L1591`), Print Unified (`L1599`).
- **Partial Convert Modal (`L1632-1701`):** Close, `LabelSelect` Target Doc Type, per-row quantity `input[type=number]`, Cancel, Submit (`convertCommercialDocPartial` -> `REAL`).
- **New Delivery Round Modal (`L1721-1814`):** Close, `form` (`handleCreateRound`), Chauffeur/Commercial `LabelSelect`, Date `LabelInput[date]`, Vehicle `LabelInput`, `Add Stop` button, dynamic per-stop Client `LabelSelect`, Expected Cash (DA) `LabelInput[number]`, Remove stop button, Notes `LabelInput`, Cancel, Submit (`createTradingDeliveryRound` -> `REAL`).
- **Reconcile Round Modal (`L1836-1931`):** Close, per-stop Collected (DA) `LabelInput[number]`, Stop Status `LabelSelect`, Rep Commission Rate (%) `LabelInput[number]`, Close button, Save Stops (`updateTradingDeliveryRound` -> `REAL`), Close Round (`completeTradingDeliveryRound` with computed basis points -> `REAL`).
- **RBAC Compliance (`CONFIRMED`):** `TradingSalesView` consistently checks `perms.isReadOnlyAuditor` across `~19` locations (`L752-1930`), hiding creation, edit, delete, conversion, round creation/closing, and unified document mutations for `credit_controller`. Note that `magasinier` and `responsable_depot` are NOT flagged `isReadOnlyAuditor` by `resolveBoutiquePermissions` (unless explicitly denied in `rbacMatrix`), so warehouse roles on `trading_sales` have full Devis/Invoice/Credit-Note buttons too.
- **Hardcoded Strings (`53` AST items):** Delivery round tables, partial convert table headers, inspector conversion labels (`Convertir en BL`, `Facturer ce BL`), and round modal labels are hardcoded French (with partial EN/AR ternaries on Unified buttons and `BeadTabs`).

---

## 13. Observations (Evaluation Only)
- **O-TRD-SAL-01 (Multi-Modal Document + Caisse + Delivery Round Architecture):** `TradingSalesView` implements full `isReadOnlyAuditor` gating (`~19` checks) and embeds `BoutiqueCaissePanel`, `CommercialDocComposerModal`, `CommercialDocPrintModal`, `UnifiedInvoiceComposerModal`, `UnifiedInvoicePrintModal`, partial item conversion, and multi-stop cash delivery round reconciliation (`CONFIRMED`).
- **O-TRD-SAL-02 (`53` Hardcoded French Strings in Rounds, Partial Conversion & Inspector):** `TradingSalesView.tsx` has `53` hardcoded strings (FR-only column headers for Rounds & Partial Conversion, FR-only conversion action labels, and FR-only round modal labels) rendered unconditionally in English and Arabic UI modes (`CONFIRMED`).
