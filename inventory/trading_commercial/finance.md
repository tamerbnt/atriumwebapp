# Screen Sheet — `trading_commercial`: Finance, Credit Aging & SCF (`trading_finance` / `finance`)

## 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts:934-1068`) for `gerant`, `comptable_daf`, `branch_depot_manager`, `purchasing_import_director`, `credit_controller` (`isReadOnlyAuditor: true`). Blocked for `commercial`, `magasinier`, `directeur_commercial`, `responsable_depot`.
- **Route / Screen Keys:** `'trading_finance'`, `'finance'` (`App.tsx:1549-1550`).
- **File:** `src/components/screens/trading/TradingFinanceView.tsx` (`1,251L`; `24` direct AST interactive nodes) + `UnifiedPaymentModal` + `UnifiedPaymentsLedgerPanel` + `ScfAccountingWorkspace`.
- **What It Is For (1 line):** B2B accounts receivable (`Factures`), 4-bucket credit aging (`0–30`, `31–60`, `61–90`, `>90d`), guarantee retention release (`Retenue de garantie`), cheques/drafts ledger, and Algerian SCF accounting workspace.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L532`):** Title (`t('trading_finance_title', 'Finances')`), `BeadTabs` switching `financeMode`: `'receivables' | 'scf'` (with pending SCF failure badge count, `L554`).
2. **When `financeMode === 'scf'`:** Renders `<ScfAccountingWorkspace />`.
3. **When `financeMode === 'receivables'`:**
   - **`ScreenKpiBanner` (`L583`):** Unpaid Receivables, Collected Volume, Supplier Payables, Held Guarantee Retentions.
   - **Aging Balance Pod (`L621-728`):** `4` clickable aging bucket filter buttons (`0–30d Courant`, `31–60d`, `61–90d`, `>90d Contentieux` at `L632, 656, 680, 704`).
   - **Invoices Pod (`L729-860`):** `ScreenCollectionToolbar` (Search, Filter modal, Status `All`/`Unpaid`/`Paid`, List/Grid toggle, CSV export `atrium-trading-finance-YYYY-MM-DD.csv`) + `UniversalDataCollection` (`L767`).
   - **Guarantee Retentions Pod (`L863-925`):** Native `<table>` (`6` cols: `Invoice`, `Client`, `Held`, `Released`, `Remaining`, Action `Libérer` / `Release` at `L906`).
   - **`UnifiedPaymentsLedgerPanel`:** Tracks cheques, traite drafts, and transfers.
4. **Slide-Over Inspector (`L945-1055`):** `3` tabs (`facture | lignes | reglement`) + `Encaisser cette facture` (`L1010`).
5. **Modals:**
   - Settlement Modal (`L1061-1138`) -> updates invoice `Paid` via `runUndoBatch` + `updateCommercialDoc` + decrements `B2bClient.outstandingBalance`.
   - Guarantee Retention Release Modal (`L1139-1215`) -> validates via `validateGuaranteeRetentionRelease` and persists `releaseGuaranteeRetention`.
   - `<UnifiedPaymentModal />` (cheque/traite workflow).

---

## 3. Data Shown & Computed Values
- **Selectors (`L74-88`):** `commercialDocs`, `b2bClients`, `b2bSuppliers`, `unifiedPayments`, `scfPostingFailures`, `branches`.
- **Aging Buckets (`L192-230`):** Computes `diffDays = floor((today - inv.date) / 864e5)` dynamically for unpaid invoices (`inv.type === 'facture' && inv.status !== 'Paid'`).

---

## 4–12. Controls, States, Role Differences & Findings
- **Interactive Controls (`24` AST nodes — `TRD-FIN-001`..`TRD-FIN-024`):**
  - Row fan `Encaisser` (`L457`) & `Chèque / Traite` (`L471`), `BeadTabs` (`L554`), `4` Aging bucket buttons (`L632-704`), Guarantee `Release` (`L906`), Inspector `Encaisser` (`L1010`), Settlement Modal (`L1075-1130`), Guarantee Modal (`L1152-1208`).
- **RBAC Gap (`CONFLICT`):** `TradingFinanceView.tsx` has **zero `isReadOnlyAuditor` or role checks**. `credit_controller` (`isReadOnlyAuditor: true`, allowed `'trading_finance'` in `roleCatalog.ts:1056`) sees and can execute invoice settlements (`Encaisser`), cheque/draft issuance, and guarantee retention releases (`Libérer`) (`CONFLICT`).
- **Hardcoded Strings (`31` AST items):** Settlement modal labels (`Mode de Règlement Encaissé *`, `N° Chèque / Référence Virement`, `Date d'Encaissement *`, `Valider l'Encaissement`), aging bucket subtitles (`Créances normales`, `Relance commerciale`, `Mise en demeure requise`, `Recouvrement forcé`), and `'DZD'`/`'DA'` labels in guarantee modal (`L1174`).

---

## 13. Observations (Evaluation Only)
- **O-TRD-FIN-01 (No Read-Only Auditor Guard for `credit_controller`):** `credit_controller` (`isReadOnlyAuditor: true`) has `'trading_finance'` in `allowedScreens` (`roleCatalog.ts:1062`), yet `TradingFinanceView.tsx` renders settlement, cheque/traite, and guarantee release actions without read-only gating (`CONFLICT`).
- **O-TRD-FIN-02 (Hardcoded French Settlement Form & Aging Subtitles):** Settlement modal and aging bucket sub-captions (`L632-704`, `L1101-1130`) contain `31` hardcoded French strings (`CONFIRMED`).
