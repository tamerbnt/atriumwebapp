# Screen Sheet — `project_milestone`: Comptabilité & Finance (`ProjectComptaView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1355-1447`).
- **Roles:**
  - `direction` (solo/executive, rank 8): permitted on `pm_compta_payroll`, `pm_compta_ccp`, `pm_compta_expenses`, `pm_compta_stock`, `finance`, `shop` (`CONFIRMED`: `src/utils/roleCatalog.ts:569`).
  - `compta` (standard/medium, rank 5): permitted on `pm_compta_payroll`, `pm_compta_ccp`, `pm_compta_expenses`, `pm_compta_stock`, `clients`, `finance`, `shop`, `tasks`, `preferences` (`CONFIRMED`: `src/utils/roleCatalog.ts:631-641`, `src/utils/routePermissions.ts:183-186`).
  - `cfo_auditor` (large, rank 5, `isReadOnlyAuditor: true`): permitted on `pm_compta_payroll`, `pm_compta_ccp`, `pm_compta_expenses`, `pm_compta_stock`, `finance` (`CONFIRMED`: `src/utils/roleCatalog.ts:655-667`).
- **Route / Screen Keys (`src/App.tsx:1410-1418,1433-1435`):**
  - `pm_compta_payroll` / `finance` / `shop` (`initialTab="payroll"`)
  - `pm_compta_ccp` (`initialTab="ccp"`)
  - `pm_compta_expenses` (`initialTab="expenses"`)
  - `pm_compta_stock` (`initialTab="stock"`)
  - Internal `BeadTabs` also exposes `'receivables'` (client profitability & Unified Invoicing / Phase 6.2 Payments ledger; no top-level `pm_compta_*` route key).
- **Files:**
  - `src/components/screens/project/ProjectComptaView.tsx` (`2,458L`; `24` AST interactive nodes)
  - Embedded modal: `src/components/screens/project/CcpSlipModal.tsx` (detailed in `inventory/project_milestone/modals.md`), plus shared `UnifiedInvoicePrintModal`, `UnifiedPaymentModal`, `UnifiedPaymentsLedgerPanel`, `WmsBarcodePrintModal`, `ShareArtifactModal`, and `EntityAttachmentsPod`.
- **How Reached:** Sidebar (`nav_pm_compta_payroll`, `nav_pm_compta_ccp`, `nav_pm_compta_expenses`, `nav_pm_compta_stock`), Home `compta` action cards (`CoreBusinessHomeViews.tsx:756-838`), or Command Palette.
- **What It Is For (1 line):** Agency treasury, Algérie Poste CCP SFP 01 payroll slip generation & printing, audited expense reimbursement approvals, QR/barcode equipment stock tracking, and project P&L / client receivables collection.

---

## 2. Layout
1. **`OfflineRetryBanner`** (`L908-913`, shown across all tabs).
2. **`ScreenHeaderBar`** (`L915-999`): Dynamic title per `activeTab`, conditional secondary CTA (`'Export CSV'` on `ccp`, `'Asset Tags (50×30 / A4)'` on `stock` when non-empty), and primary CTA (`'Generate All CCP Slips'` when approved batches exist, else `'Export CCP CSV'`).
3. **`BeadTabs`** (`L1001-1033`, `5` tabs): `payroll` (approved batches badge), `ccp` (count), `expenses` (approved count), `stock` (count), `receivables` (`project_milestone` unified docs count).
4. **`TabTransitionPanel`** (`L1035-1862`):
   - Conditional **`ScreenKpiBanner`** (`L1059-1109`, 3 KPI cards, rendered ONLY on `displayTab === 'ccp' || displayTab === 'expenses'`).
   - **`ScreenPod`** (`L1111-1860`):
     - `payroll`: Header + `ListAdvancedMenuButton` -> Treasury Release banner card + list of `pmPayrollBatches` cards with per-batch `'Générer CCP'` CTA.
     - `ccp`: `ScreenCollectionToolbar` (Search, Print filter chips, Filter modal, View toggle, CSV Export) -> `UniversalDataCollection<PMCcpSlip>` (List/Grid, pins, sort, bulk `'Mark Printed'`, Inspector).
     - `expenses`: `ScreenCollectionToolbar` -> `UniversalDataCollection<PMExpense>` (List/Grid, pins, bulk approve/delete, receipt viewer, missing-receipt override modal, Inspector).
     - `stock`: `ScreenCollectionToolbar` -> `UniversalDataCollection<PMEquipmentStock>` (List/Grid, pins, bulk delete, WMS 50×30/A4 tag printer, Inspector with Auto-ID QR/barcode PNG/SVG/Share).
     - `receivables`: Per-project Profitability & Cash Collection cards grid -> `pm_depth_unified_docs_title` list (`Imprimer` & conditional Phase 2.5 `Encaisser (6.2)`) -> conditional `UnifiedPaymentsLedgerPanel`.
5. **Global Overlays (`L1865-2454`):** `3` `KineticFilterModal` panels, `3` `KineticSlideOverInspector` drawers (`PMCcpSlip`, `PMExpense`, `PMEquipmentStock`), `CcpSlipModal`, Receipt `KineticModalShell`, Missing-Receipt Override `KineticModalShell`, `UnifiedInvoicePrintModal`, conditional `UnifiedPaymentModal`, `WmsBarcodePrintModal`, and `ShareArtifactModal`.

---

## 3. Data Shown
- **Store Slices (`L162-203`):** `pmProjects`, `pmMilestones`, `pmPrintOrders`, `pmPayrollBatches`, `pmCcpSlips`, `pmExpenses`, `pmAttendances`, `pmTimesheets`, `pmEquipmentStock`, `unifiedDocuments`, `unifiedPayments`, `branches`. *(Live store data; no mock seed arrays.)*
- **`ScreenKpiBanner` (`ccp` / `expenses`, `L1059-1109`):**
  1. `Bordereaux CCP Émis`: `pmCcpSlips.length`, badge `${printedCount} imprimés`, jumps to `'ccp'`.
  2. `Remboursements DG Validés`: `approvedExpensesCount`, badge `/ ${pmExpenses.length} reçus`, jumps to `'expenses'`.
  3. Dark card: `Volume Mandats CCP SFP 01`: `totalCcpVolume` DZD, badge `POSTE ALGÉRIE · ${approvedBatches} lots`.
- **`ccpColumns` (`L623-729`, default sort `beneficiary asc`, pinned first):** `Bénéficiaire Animateur` (Pin button, `beneficiaryName`, `wilayaName · transactionReference`, sortable), `Compte CCP & Clé`, `Montant Net DZD` (sortable, right), `Statut Mandat` (`Bordereau Imprimé` | `À Imprimer (SFP 01)`), `SFP 01` (`Mandat` red button).
- **`expenseColumns` (`L731-820`, pinned first):** `Désignation & Déclarant` (`title`, `Par {declaredByUserName} ({declaredByRole}) · {projectTitle}`), `Catégorie`, `Montant DZD`, `Fiscalité` (`pm_depth_missing_receipt_short` red | `Facture NIF` green | `Reçu simple`), `Justificatif` (`Eye` button if `receiptPhotoUrl`).
- **`stockColumns` (`L822-870`, pinned first):** `Code Actif & Désignation` (`assetCode`, `title`, `Affecté à : {currentCustodianName || 'Agence'}`), `Coût Acquisition` (`acquisitionCostDzd`), `État Actif` (`in_stock` | `deployed_on_mission` | `in_maintenance` | `decommissioned`).
- **`receivables` Project P&L Cards (`L1716-1776`, via `computeProjectRealProfitability`):** `invoicedRevenueDzd`, `collectedCashDzd`, `totalRealCostDzd`, `realProfitDzd (realMarginPct%)`. *(Renders all `pmProjects` unconditionally.)*

---

## 4. Controls
*(Reconciles `1:1` with `24` AST-extracted interactive nodes in `cat_project.json` for `ProjectComptaView.tsx`.)*

| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L635` | `button` | `aria-label="Pin"` (per slip row) | `ccp` list view | `e.stopPropagation(); handleTogglePinSlip(slip)` |
| `L713` | `button` | `'Mandat'` (per slip row) | `ccp` list view | `e.stopPropagation(); setSelectedSlip(slip)` (`CcpSlipModal`) |
| `L805` | `button` | `aria-label="Inspecter le scan"` | `expenses` list view when `exp.receiptPhotoUrl` truthy | `e.stopPropagation(); setSelectedReceiptUrl(exp.receiptPhotoUrl)` |
| `L946` | `button` | `'Export CSV'` | Header secondary action when `activeTab === 'ccp'` | `handleExportCcpCsv()` + `emitGuideAction('pm_export_report')` |
| `L957` | `button` | `'Asset Tags (50×30 / A4)'` | Header secondary action when `activeTab === 'stock' && filteredStock.length > 0` | Opens `WmsBarcodePrintModal` for all `filteredStock` items |
| `L1001` | `BeadTabs` | `Project Compta Sub-Tabs` (`5` tabs) | Always | `setActiveTab(val)` *(shadowed if `initialTab` precedes target in cascade — see §13)* |
| `L1146` | `button` | `'Generate All Slips ➔'` / `'Générer Tous les Bordereaux CCP ➔'` | `payroll` when any batch has `approved_by_direction` | `handleGenerateAllCcpBatch()` -> loops batches in `runUndoBatch`, calls `generatePmCcpSlipsForBatch`, switches to `'ccp'` |
| `L1207` | `button` | `'Générer CCP'` (per batch card) | `payroll` when `batch.status !== 'ccp_generated'` | `generatePmCcpSlipsForBatch(batch.id)` |
| `L1355` | `button` | `'Mandat'` (per slip card) | `ccp` grid view | `e.stopPropagation(); setSelectedSlip(slip)` |
| `L1821` | `button` | `'Print'` / `'Imprimer'` / `'طباعة'` | `receivables` doc row | `setPrintDoc(doc)` (`UnifiedInvoicePrintModal`) |
| `L1833` | `button` | `'Collect (6.2)'` / `'Encaisser (6.2)'` | `receivables` doc row when `isPhase2_5Enabled() && status !== 'Draft' && docType === 'facture' && balanceDueCentimes > 0` | `setPaymentDoc(doc)` (`UnifiedPaymentModal`) |
| `L1991` | `InspectorWideButton` | `'Ouvrir & Imprimer Mandat SFP 01'` | `PMCcpSlip` Inspector open | `setSelectedSlip(slip)` |
| `L2040` | `InspectorWideButton` | `t('pm_depth_override_approve_btn')` or `'Valider le Remboursement'` | `PMExpense` Inspector when `status === 'pending_direction_approval'` | Opens Override Modal if `missingReceiptFlagged`, else `approvePmExpense(exp.id)` |
| `L2057` | `InspectorWideButton` | `'Inspecter Scan Justificatif'` | `PMExpense` Inspector when `exp.receiptPhotoUrl` truthy | `setSelectedReceiptUrl(exp.receiptPhotoUrl)` |
| `L2166` | `AtriumButton` | `'PNG'` | `PMEquipmentStock` Inspector | Generates & downloads `actif-{assetCode}.png` |
| `L2187` | `AtriumButton` | `'SVG'` | `PMEquipmentStock` Inspector | Generates & downloads `actif-{assetCode}.svg` |
| `L2208` | `AtriumButton` | `'Share'` / `'Partager'` / `'مشاركة'` | `PMEquipmentStock` Inspector | `setShareEquipment(eq)` (`ShareArtifactModal`) |
| `L2216` | `AtriumButton` | `'Print 50×30 / A4'` / `'Imprimer 50×30 / A4'` | `PMEquipmentStock` Inspector | Opens `WmsBarcodePrintModal` for single asset |
| `L2285` | `button` | `aria-label="Fermer"` (Receipt modal) | `selectedReceiptUrl` truthy | `setSelectedReceiptUrl(null)` |
| `L2308` | `button` | `'Fermer'` / `'إغلاق'` (Receipt modal) | `selectedReceiptUrl` truthy | `setSelectedReceiptUrl(null)` |
| `L2338` | `button` | `aria-label="Fermer"` (Override modal) | `overrideExpenseId` truthy | `setOverrideExpenseId(null)` |
| `L2351` | `LabelTextarea` | `t('pm_depth_override_reason_label')` | `overrideExpenseId` truthy | `setOverrideReason` |
| `L2360` | `button` | `'Cancel'` / `'Annuler'` / `'إلغاء'` (Override modal) | `overrideExpenseId` truthy | `setOverrideExpenseId(null)` |
| `L2367` | `button` | `t('pm_depth_override_confirm_btn')` | Override modal; **disabled** if `overrideReason.trim().length < 5` | `approvePmExpense(overrideExpenseId, overrideReason.trim())` |

*(Plus `ScreenHeaderBar` primary CTA, `ScreenKpiBanner` toggles, `ListAdvancedMenuButton`, `ScreenCollectionToolbar`, `UniversalDataCollection` checkboxes/actions, `KineticFilterModal`, and `KineticSlideOverInspector` header nav.)*

---

## 5. Row and Bulk Actions
- **CCP Slips (`L1301-1334`):** Bulk `'Marquer Imprimés'` (`batchMarkPmCcpSlipsPrinted`), Fan `'Mandat'`, Detail `'Imprimer SFP 01'`.
- **Expenses (`L1432-1517`):**
  - Bulk Bar: `'Valider Remboursement'` (`batchApprovePmExpenses` — **bypasses missing-receipt override**!) + Bulk Delete (`batchDeletePmExpenses`).
  - Fan: Conditional `'Valider'` (if `pending_direction_approval`, triggers override modal when flagged), Conditional `'Reçu'` (if `receiptPhotoUrl`).
  - Detail: `'Détails'`, Conditional `'Valider'`, Conditional `'Reçu'`.
- **Equipment Stock (`L1620-1677`):**
  - Bulk Delete (`batchDeletePmEquipmentStock`).
  - Fan: `'Stock'` (`'in_stock'`), `'SAV'` (`'in_maintenance'`).
  - Detail: `'Mettre en Stock'`, `'Envoyer en SAV'`, `'Étiquette 50×30 / A4'`.

---

## 6. Detail Drawers and Inspectors
1. **`KineticSlideOverInspector<PMCcpSlip>` (`L1952-1998`):** `amountDzd` BigStat (`amountInWordsFr` caption), `Coordonnées Postales Algérie Poste` KV card (`Bénéficiaire`, `N° Compte CCP`, `Clé`, `Wilaya`, `Référence`), and `'Ouvrir & Imprimer Mandat SFP 01'` CTA.
2. **`KineticSlideOverInspector<PMExpense>` (`L2000-2074`):** `holdToDelete` -> `batchDeletePmExpenses`. `amountDzd` BigStat, `Audit Justificatif` KV card (`Campagne`, `Déclarant`, `NIF`, `Statut`), `Actions Comptables` (conditional Approve/Override & View Receipt), and `EntityAttachmentsPod` (`pm_project`).
3. **`KineticSlideOverInspector<PMEquipmentStock>` (`L2076-2254`):** `holdToDelete` -> `batchDeletePmEquipmentStock`. `Actions Statut Matériel` (`En Stock`, `Déployé`, `Maintenance`), `acquisitionCostDzd` BigStat, `Traçabilité Immobilisation` KV card, Auto-ID QR/Code128 card (`PNG`, `SVG`, `Share`, `Print 50×30 / A4`), and conditional `Historique Mouvements` list.

---

## 7. Modals and Popups
1. **3 `KineticFilterModal` Panels (`L1865-1949`):** CCP `Statut Impression` (`all | to_print | printed`), Expense `Validation Direction` (`all | pending_direction_approval | approved_by_direction`), Stock `Catégorie Matériel` (`all | counter_desk | display_stand | sound_system | uniforms/uniform`).
2. **`CcpSlipModal` (`L2256-2265`):** Official SFP 01 mandate preview + print trigger calling `markPmCcpSlipPrinted`.
3. **Receipt Viewer `KineticModalShell` (`L2267-2319`):** `<img>` + `X` + `'Fermer'`.
4. **Missing-Receipt Override `KineticModalShell` (`L2321-2385`):** Enforces `>=5` chars in `overrideReason` before approving a missing-receipt expense.
5. **`UnifiedInvoicePrintModal` (`L2387-2391`) & `UnifiedPaymentModal` (`L2393-2410`):** Triggered from `'receivables'` tab (`paymentDoc` passes FX-normalized DZD amount `round(balanceDue * fxRate)`).
6. **`WmsBarcodePrintModal` (`L2412-2418`) & `ShareArtifactModal` (`L2420-2454`):** Single or batch equipment 50×30 / A4 label print + shareable Auto-ID card.
7. **Toasts:** CSV export info toast (`L458`) + store toasts inside batch/slip/expense/equipment mutations.

---

## 8. Print and Export
- **CCP SFP 01 CSV (`handleExportCcpCsv`, `L431-459`):** Downloads `bordereaux_ccp_sfp01_YYYY-MM-DD.csv` (`8` hardcoded French headers), honoring search, print filter, and pin sort (`sortedSlips`).
- **Mandat CCP SFP 01 Print (`CcpSlipModal`, `L2256`):** Printable Algérie Poste mandate.
- **Unified Invoice Print (`UnifiedInvoicePrintModal`, `L2387`):** Printable client invoices/quotes linked to `project_milestone`.
- **Asset Barcode Labels (`WmsBarcodePrintModal`, `L2412`):** `50x30` / `A4` printable QR+barcode tags (`ATRIUM:ASSET:{code}:{qr}`) + per-asset `PNG` / `SVG` downloads (`L2166-2207`).

---

## 9. States
- **Skeleton (`L879-899`):** `OfflineRetryBanner` + `SkeletonFinanceAudit` when `showSkeleton && ((pmPayrollBatches.length === 0 && pmCcpSlips.length === 0) || networkMode === 'force_skeleton')`.
- **Empty States:** `payroll` renders just the Treasury card with empty batch list; `receivables` renders `t('pm_depth_no_docs_desc')` paragraph when no `project_milestone` unified docs exist; collections delegate empty states to `UniversalDataCollection`.
- **Phase 2.5 Feature Flag (`isPhase2_5Enabled()`):** Conditionally shows `'Collect (6.2)'` payment button (`L1829`) and `UnifiedPaymentsLedgerPanel` (`L1851`).

---

## 10. Role Differences
- `ProjectComptaView` contains **zero internal role or `isReadOnlyAuditor` checks** (`CONFIRMED`).
- Consequently, `cfo_auditor` (`isReadOnlyAuditor: true`, permitted on `pm_compta_payroll`, `pm_compta_ccp`, `pm_compta_expenses`, `pm_compta_stock`, `finance` in `roleCatalog.ts:655-667`) sees and can execute **all mutating finance & stock actions** (`Générer CCP`, `batchApprovePmExpenses`, `batchDeletePmExpenses`, `approvePmExpense`, `updatePmEquipmentStatus`, `batchDeletePmEquipmentStock`, `UnifiedPaymentModal` receipt creation) whenever not blocked by the `initialTab` lock (`CONFIRMED`).

---

## 11. Vocabulary
- **French-Dominant Hardcoding (`CONFIRMED`):** `10` `t()` keys (`0` missing keys) + `42` AST-flagged hardcoded strings.
- Filter modals (`L1865-1949`), Inspectors (`L1952-2254`), batch cards (`L1187-1215`), `'Mandat'` / `'Générer CCP'` / `'Marquer Imprimés'` / `'Valider'` / `'Reçu'` / `'Export CSV'`, and CSV column headers stay in French across EN and AR modes.

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `BeadTabs`, Search, Filter modals, ViewMode, Inspectors, Print Modals | UI state / Navigation | `UI-ONLY` | `ProjectComptaView.tsx:1001,1865,1952` |
| `'Générer CCP'` / `'Générer Tous les Bordereaux CCP'` (`L1146, L1207`) | Data change | `REAL` (`generatePmCcpSlipsForBatch` wrapped in `runUndoBatch` for batch all -> creates `PMCcpSlip` records & marks batch `ccp_generated`) | `ProjectComptaView.tsx:461-483,1209` |
| Slip `'Mandat'` print confirm / Bulk `'Marquer Imprimés'` | Data change | `REAL` (`markPmCcpSlipPrinted`, `batchMarkPmCcpSlipsPrinted`) | `ProjectComptaView.tsx:1305,2262` |
| Expense Approve / Override Approve / Bulk Approve / Bulk Delete | Data change | `REAL` (`approvePmExpense`, `batchApprovePmExpenses`, `batchDeletePmExpenses`) | `ProjectComptaView.tsx:1436,1441,1466,2372` |
| Equipment Status (`Stock`/`Déployé`/`SAV`) & Delete | Data change | `REAL` (`updatePmEquipmentStatus`, `batchDeletePmEquipmentStock`) | `ProjectComptaView.tsx:1621,1639,2098,2112` |
| Client Invoice `'Encaisser (6.2)'` (`L1833`) | Data change | `REAL` (`UnifiedPaymentModal` creates unified payment & updates invoice balance) | `ProjectComptaView.tsx:2394-2409` |
| Slip / Expense / Stock `Pin` toggles | UI state | **`UI-ONLY`** (`pinnedSlipIds`, `pinnedExpenseIds`, `pinnedStockIds` local `Set`s) | `ProjectComptaView.tsx:267,280,292` |
| CCP CSV, SFP 01 Print, Invoice Print, Barcode Print, Asset PNG/SVG | Export / Print | `LOCAL-ONLY` (`downloadCsvSafe`, `downloadBlobFile`, print modals) | `ProjectComptaView.tsx:452,2182,2203,2256,2387,2412` |

---

## 13. Observations (Evaluation Only)
- **O-PMCO-01 (`initialTab` Locks `BeadTabs` Cascade, `CONFLICT`):** `L219-228` cascades `ccp` -> `expenses` -> `stock` -> `receivables` -> `payroll` via `|| initialTab === X`. From `pm_compta_ccp` (`initialTab="ccp"`), **no other tab can be opened** via `BeadTabs` or KPI toggles; from `pm_compta_expenses` (`expenses`), only `'ccp'` can override it while `'payroll'`, `'stock'`, and `'receivables'` are locked out (`CONFIRMED`).
- **O-PMCO-02 (`cfo_auditor` Read-Only Role Can Mutate Financial & Stock Records, `CONFLICT`):** `roleCatalog.ts:655-667` flags `cfo_auditor` with `isReadOnlyAuditor: true` while granting `pm_compta_payroll`, `pm_compta_ccp`, `pm_compta_expenses`, `pm_compta_stock`, and `finance`; `ProjectComptaView` does not guard any write actions for `cfo_auditor` (`CONFIRMED`).
- **O-PMCO-03 (Bulk Expense Approval Bypasses Missing-Receipt Override Check):** Single-row expense approval (`L1462, L1497, L2047`) enforces a `>=5`-char override reason when `missingReceiptFlagged` is true, whereas Bulk `'Valider Remboursement'` (`L1436`) calls `batchApprovePmExpenses` unconditionally (`CONFIRMED`).
- **O-PMCO-04 (Per-Batch `'Générer CCP'` Excludes `approved` / `pending` Check & Does Not Wrap in `runUndoBatch`):** Unlike `'Generate All'` (`L462`), per-batch button visibility (`L1206`: `batch.status !== 'ccp_generated'`) also appears on `'pending_direction_approval'` batches, and triggers `generatePmCcpSlipsForBatch` directly without `runUndoBatch` (`CONFIRMED`).
