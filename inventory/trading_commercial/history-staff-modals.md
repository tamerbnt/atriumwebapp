# Screen Sheet — `trading_commercial`: History (`history`), Staff (`staff`), & Shared B2B Modals

## PART A — History (`history` / `TradingHistoryView.tsx`)

### 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts`) for `gerant`, `comptable_daf`, `branch_depot_manager`, `credit_controller`.
- **Route / File:** `'history'` (`App.tsx:1551-1552`); `src/components/screens/trading/TradingHistoryView.tsx` (`351L`; `0` direct AST nodes — delegates to `VerticalHistoryScaffold`).
- **What It Is For:** Consolidated B2B commercial ledger merging `commercialDocs` (`sales_b2b`), `purchaseDocs` (`purchases_depot`), and `stockVouchers` (`purchases_depot`) alongside an embedded `trading_commercial` undo history panel.

### 2–12. Layout, Data, Controls & Observations (`TradingHistoryView`)
- **KPI Banner (`L217-243`):** `Ventes & Factures B2B` toggle (`salesCount docs`), `Achats & Bons Dépôt` toggle (`purchCount bons`), `Volume Commercial B2B` dark card (`salesVol` formatted with default `DZD` via `formatMoney(n)`), caption `{branch} · Trading Audit`.
- **Primary Header Action (`L212-216`):** Navigates to `'trading_sales'`. Note: `TradingHistoryView` passes `setScreen('trading_sales')`, which is permitted for all `4` roles that access `'history'` (`gerant`, `comptable_daf`, `branch_depot_manager`, `credit_controller`), though `credit_controller` is read-only.
- **CSV Export (`L319-324`):** `atrium-trading-history-YYYY-MM-DD.csv` (`Type, Doc #, Partner, Depot, Amount, Currency, Status, Date`).
- **Omissions & Currency Hardcoding:** `stockVouchers` fallback `currency: 'DZD'` (`L114`) and `formatMoney(n)` (`L241`) default to `'DZD'`; delivery rounds (`tradingDeliveryRounds`), B2B rep commissions (`tradingRepCommissions`), and SCF postings/cheques are excluded from `TradingHistoryView`.

---

## PART B — Staff & Sales Rep Commissions (`staff` / `TradingStaffView.tsx` & `TradingRepCommissionsPanel.tsx`)

### 1. Header
- **Category & Roles:** `trading_commercial`; allowed for `gerant`, `directeur_commercial`, `responsable_depot`, `branch_depot_manager` (`roleCatalog.ts`).
- **Route / Files:** `'staff'` (`App.tsx:1332`); `TradingStaffView.tsx` (`120L`; `0` direct AST nodes — wraps `StandardStaffScreen`) + `TradingRepCommissionsPanel.tsx` (`415L`; `12` direct AST interactive nodes).

### 2–12. Details & Controls
- **Staff Table Columns (`L14-102`):** `Commercial & Magasinier` (avatar + name + role), `Statut Présence` (live check-in today), `Contrat Commercial` (`CDI Permanent` vs `CDD / Mission`), `Téléphone`.
- **Rep Commissions Panel (`TradingRepCommissionsPanel.tsx` — `TRD-COM-001`..`TRD-COM-012`):**
  - Displays pending & posted commission accruals, summary KPI cards, `7`-column native table (`Rep | Date | Source Ref | Basis | Rate | Commission | Status`, `L255-261`), `+ Record Commission` (`L183`), and `Post to Payroll (N)` (`L191`, disabled when `pendingCommissions.length === 0`).
  - Modal (`L301-405`): Close (`L317`), Form (`L325` -> `recordTradingRepCommission`), Sales Rep `LabelSelect`, Linked Document `LabelSelect` (auto-populates `basisAmountDzd`), Basis (DZD)* `LabelInput[number]`, Rate (%)* `LabelInput[number]` (computes live preview commission), Date* `LabelInput[date]`, Notes `LabelInput`, Cancel, Save Commission.
  - All strings in `TradingRepCommissionsPanel` are trilingual (`L(en, fr, ar)`), though label `Basis (DZD)` hardcodes `'DZD'`/`'DA'`/`'دج'`.

---

## PART C — B2B Commercial Document Composer & Print Modals (`CommercialDocComposerModal.tsx` & `CommercialDocPrintModal.tsx`)

### 1. `CommercialDocComposerModal.tsx` (`907L`; `31` AST nodes — `TRD-DOC-001`..`TRD-DOC-031`)
- **Fields & Behavior:**
  - Header Close (`L492`), Doc Type (`devis | commande | bl | facture | avoir | retour`, `L502`), Sales Rep (`L514`), Linked Invoice (`avoir` mode, `L530`), Client (`L560`), Depot (`L588`), Issue Date (`L603`), Due Date (`L604`), Payment Method (`L607` — selecting cash auto-enables `isCashFiscalStampEnabled`), Payment Terms (`L632` — **defaults hardcoded `'30 jours'` at `L98`**).
  - Line Items Grid (`L669-765`): Add Line button, Product `LiveSelect`, Description `LabelInput`, Unit `LiveSelect`, Qty `number`, Unit Price HT `number`, TVA % `LiveSelect` (initial `defaultLineTva` comes from `useTaxRegimeContext()`, **NOTE: `L122` initial state hardcodes `19`, corrected by `useEffect` at `L165` when `isOpen` changes**), Discount % `number`, Remove Line button.
  - Advanced Accordion (`L773-803`): General Discount %, Guarantee Retention %, Fiscal Stamp 1% switch, Notes Top, Notes Bottom, Stamp & Signature switch.
  - Credit Over-Limit Manager Override Block (`L872-879`): Manager PIN `password` & Override Reason `LabelInput` verified by `evaluateClientCreditExposure`.
  - Footer (`L895-898`): Cancel, Save Draft (`handleSubmit('Draft')`), Validate (`handleSubmit('Validated')`).
  - **Persistence (`L415-470`):** Calls `allocateDocumentNumber(...)` + `createCommercialDoc` / `updateCommercialDoc` (`REAL`). Hardcodes `currency: "DZD"` at `L446`.

### 2. `CommercialDocPrintModal.tsx` (`433L`; `5` AST nodes — `TRD-PRT-001`..`TRD-PRT-005`)
- **Outputs:** A4 invoice/BL/devis layout with `7`-column line table (`N° | Désignation des Marchandises ou Prestations | Unité | Qté | P.U. HT | TVA | Montant HT`), amount-in-words (`Arrêtée la présente pièce...` FR + AR), IFU 0% legal notice, QR verification code, and `5` controls (`PNG` -> `downloadBlobFile`, `SVG` -> `downloadBlobFile`, `Partager` -> `ShareArtifactModal`, `Imprimer (Ctrl+P)` -> `window.print()`, Close). Contains `33` hardcoded French legal/invoice labels.

---

## Observations (Evaluation Only)
- **O-TRD-MOD-01 (`CommercialDocComposerModal` Defaults & Currency Hardcode):** `CommercialDocComposerModal.tsx:98,446` defaults `paymentTerms` to `'30 jours'` and writes `currency: 'DZD'` unconditionally, ignoring `businessConfig.categorySettings.defaultNetDays` and `requireLegalIdsOnFacture` (`CONFIRMED`).
- **O-TRD-HST-01 (`TradingHistoryView` Scope & Currency Default):** Merges `commercialDocs`, `purchaseDocs`, and `stockVouchers` only (excluding delivery rounds, commissions, and SCF cheques), while defaulting `stockVouchers` currency display to `'DZD'` (`TradingHistoryView.tsx:114`).
