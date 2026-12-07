# Screen Sheet — `project_milestone`: Chef de Projet (`ProjectChefProjetView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1355-1447`).
- **Roles:**
  - `direction` (solo/executive, rank 8): permitted on `pm_cp_projects`, `pm_cp_catalog`, `pm_cp_orders`, `pm_cp_files` (rewritten -> `pm_cp_deliverables`), `pm_cp_deliverables`, `pm_cp_expenses`, `scheduler` (`CONFIRMED`: `src/utils/roleCatalog.ts:565`, `src/utils/routePermissions.ts:106-107,166-171`).
  - `account_director` (large, rank 6): permitted on `pm_cp_projects`, `pm_cp_catalog`, `pm_cp_orders`, `pm_cp_files` (-> `pm_cp_deliverables`), `pm_cp_deliverables`, `pm_cp_expenses` (`CONFIRMED`: `src/utils/roleCatalog.ts:651`).
  - `chef_projet` / `project_manager` (standard/medium, rank 5): permitted on `pm_cp_projects`, `pm_cp_catalog`, `pm_cp_orders`, `pm_cp_files` (-> `pm_cp_deliverables`), `pm_cp_deliverables`, `pm_cp_expenses`, `scheduler`, `clients`, `staff` *(Sidebar omits `staff` for `chef_projet` at `Sidebar.tsx:367-413`)* (`CONFIRMED`: `src/utils/roleCatalog.ts:586`).
- **Route / Screen Keys (`src/App.tsx:1369-1380,1423-1424`):**
  - `pm_cp_projects` / `scheduler` (`initialTab="portfolio"`)
  - `pm_cp_catalog` (`initialTab="catalog"`)
  - `pm_cp_orders` (`initialTab="orders"`)
  - `pm_cp_files` (rewritten -> `pm_cp_deliverables`) / `pm_cp_deliverables` (`initialTab="bat"`)
  - `pm_cp_expenses` (`initialTab="expenses"`)
  - Internal `BeadTabs` also expose `'gantt'`, `'billing'`, `'timesheets'` sub-tabs (no top-level `pm_cp_*` route key).
- **Files:**
  - `src/components/screens/project/ProjectChefProjetView.tsx` (`3,362L`; `32` AST interactive nodes)
  - Embedded depth panels (`gantt`, `billing`, `timesheets`): `ProjectGanttPanel.tsx`, `ProjectBillingPortalPanel.tsx`, `ProjectTimesheetsPanel.tsx` (detailed in `inventory/project_milestone/modals.md`).
- **How Reached:** Sidebar (`nav_pm_cp_projects`, `nav_pm_cp_catalog`, `nav_pm_cp_orders`, `nav_pm_cp_files`/`nav_pm_cp_deliverables`, `nav_pm_cp_expenses`), Home `chef_projet` action cards (`CoreBusinessHomeViews.tsx:247-395`), Command Palette, or `atrium:focus-entity` / QR Scan Bus (`ATRIUM:PMO:...`, `ATRIUM:BAT:...`).
- **What It Is For (1 line):** Operational workspace for project managers to track field budgets, manage POSM print catalog & orders, review BAT proofs, log project expenses, and coordinate Gantt milestones, billing/portal reviews, and timesheets.

---

## 2. Layout
1. **`OfflineRetryBanner`** (`L1409-1414`, shown across all tabs).
2. **`ScreenHeaderBar`** (`L1416-1479`): Dynamic title per `activeTab`, secondary `'Scan Order / BAT'` button (`UniversalCameraScannerModal`), and primary `'Print Cart (N)'` CTA (hidden when `isNonPrintMode === true`).
3. **`BeadTabs`** (`L1481-1546`): Up to `8` tabs (`portfolio`, `gantt`, `billing`, `timesheets`, `catalog`, `orders`, `bat`, `expenses`; `catalog` and `orders` omitted when `isNonPrintMode === true`).
4. **`TabTransitionPanel`** (`L1548-2603`):
   - Conditional **`ScreenKpiBanner`** (`L1580-1632`, 3 cards, rendered ONLY on `displayTab === 'portfolio' || displayTab === 'bat'`).
   - **`ScreenPod`** (`L1634-2601`):
     - `portfolio`: Heading + `ListAdvancedMenuButton` -> conditional overrun/warning banner -> active project Field Expense Burn-Rate Control card + non-print trade toggle -> responsive grid (`1/2/3 cols`) of selectable `pmProjects` cards.
     - `gantt` / `billing` / `timesheets`: Mounted depth panels (`L1648-1684`).
     - `catalog`: `ScreenCollectionToolbar` + `UniversalDataCollection` (default `grid`, plus List view, `KineticFilterModal`, `KineticSlideOverInspector`).
     - `orders`: `ScreenCollectionToolbar` (includes `onExport`) + `UniversalDataCollection` (default `list`, selectable checkboxes, pins, bulk actions, Auto-ID QR/barcode in Inspector, `KineticFilterModal`, `KineticSlideOverInspector`).
     - `bat`: `ScreenCollectionToolbar` + `UniversalDataCollection` (default `grid`, selectable checkboxes, pins, bulk approve/delete, `KineticFilterModal`, `KineticSlideOverInspector`).
     - `expenses`: 12-col split (`7 cols` `ScreenCollectionToolbar` + `UniversalDataCollection` + Inspector | `5 cols` Field Purchase Declaration `<form>` card).
5. **Global Drawers & Modals (`L2605-3358`):** 3 `KineticFilterModal` instances, 4 `KineticSlideOverInspector` drawers, Print Cart Slide-Over Drawer, BAT Correction `KineticModalShell`, Receipt Image `KineticModalShell`, `UniversalCameraScannerModal`, and `ShareArtifactModal`.

---

## 3. Data Shown
- **Store Slices (`L225-277`):** `pmProjects`, `pmMilestones`, `pmCollateralCatalog`, `pmPrintOrders`, `pmBatDeliverables`, `pmExpenses`, `pmPayrollBatches`, `pmAttendances`, `pmTimesheets`, `pmClientPortalReviews`, `unifiedDocuments`, `unifiedPayments`, `staff`, `businessConfig`. *(All live store data; no hardcoded sample arrays.)*
- **Computed Metrics (`L527-580`):**
  - `selectedProjectProfitability` (`computeProjectRealProfitability`): Computes `realProfitDzd`, `alertLevel` (`ok | warning | overrun`), `budgetUtilizationPct`.
  - `burnRatePercent`: `Math.min(Math.round((totalExpensesSpent / (selectedProject?.maxFieldExpensesDzd || 1)) * 100), 100)`.
  - `isOverThreshold`: True if `burnRatePercent >= (budgetAlertThresholdPct ?? 85)` or `alertLevel !== 'ok'`.
  - `ScreenKpiBanner` (`L1580-1632`):
    1. `Supervised Projects` (`pmProjects.length`, emerald, jumps to `'portfolio'`).
    2. `Pending BAT & Print Orders` (`pendingBatCount` where `approvalStatus === 'pending_review'`, badge `pmPrintOrders.length orders`, terracotta, jumps to `'bat'`).
    3. Dark card: `Field Expenses Consumed` (`totalExpensesSpent` for `selectedProject` vs `fieldExpensesLimit` DZD, `burnRatePercent % consumed`).
- **Tables & Columns (`L1070-1369`):**
  - **`catalogColumns` (`4` cols):** `Support & Réf. POSM` (40x40 thumbnail, title, `sku · category`), `Format & Spécifications` (`dimensions`), `Coût Unitaire DZD` (`unitCostDzd` right), `Commande` (`+ Ajouter` button).
  - **`orderColumns` (`4` cols, default sort `orderNumber desc`, pinned first):** `Réf. Bon de Commande` (pin button, `orderNumber`, `projectTitle`, sortable), `Détails des Articles POSM` (first 2 items + overflow count), `Montant Impression` (`totalCostDzd`, sortable, right), `Statut Production` (badge pill: `sent_to_crea`, `bat_in_progress`, `bat_approved`, `in_print`/`sent_to_printer`, `delivered`/`printed`).
  - **`batColumns` (`3` cols, pinned first):** `Livrable BAT` (40x40 preview/fallback icon, `title`, `projectTitle · versionCode`), `Spécifications` (`colorSpace · resolutionDpi DPI · bleedMm mm`), `Statut` (badge pill: `approved | revision_requested | pending_review`).
  - **`expenseColumns` (`3` cols):** `Désignation` (`title`, `declaredByUserName · category`), `Montant DZD` (`amountDzd`, right), `Justificatif` (`Eye` button if `receiptPhotoUrl`).

---

## 4. Controls
*(Reconciles `1:1` with `32` AST-extracted interactive nodes in `cat_project.json` for `ProjectChefProjetView.tsx`.)*

| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L1134` | `AtriumButton` | `'Ajouter'` / `'Add'` / `'إضافة'` (per catalog row) | `catalog` list view | `e.stopPropagation(); handleAddToCart(item)` |
| `L1165` | `button` | `aria-label={isPinned ? 'Unpin' : 'Pin'}` (per order row) | `orders` list view | `e.stopPropagation(); handleTogglePinOrder(order)` |
| `L1354` | `button` | `aria-label="Voir le justificatif"` (per expense row) | `expenses` list view when `exp.receiptPhotoUrl` truthy | `e.stopPropagation(); setSelectedReceiptUrl(exp.receiptPhotoUrl)` |
| `L1458` | `AtriumButton` | `'Scan Order / BAT'` / `'Scanner Bon / BAT'` | Header (`always`) | `setIsScannerOpen(true)` |
| `L1481` | `BeadTabs` | `Project Chef de Projet Sections` (`6` or `8` tabs) | Always (`catalog`/`orders` hidden if `isNonPrintMode`) | `setActiveTab(val)` *(shadowed if `initialTab` has higher precedence in cascade — see §13)* |
| `L1732` | `button` | `t('pm_depth_preset_non_print_on/off')` | `portfolio` when `selectedProject` truthy | `updatePmProjectConfig(selectedProject.id, { isNonPrintPreset: !isNonPrintMode })` |
| `L1806` | `button` | Project card selector (`p.title`, per project) | `portfolio` grid | `setSelectedProjectId(p.id)` |
| `L1969` | `AtriumButton` | `'Order'` / `'Commander'` / `'طلب'` (per catalog card) | `catalog` grid view | `e.stopPropagation(); handleAddToCart(item)` |
| `L2331` | `button` | `'Revision'` / `'Demander Révision'` (per BAT card) | `bat` grid view | `setActiveBatId(bat.id); setIsCorrectionModalOpen(true)` |
| `L2344` | `button` | `'Approve'` / `'Valider BAT'` (per BAT card) | `bat` grid view | `handleApproveBat(bat.id)` (`data-guide-action="pm-approve"`) |
| `L2497` | `form` | Field Purchase Declaration form | `expenses` right column | `handleDeclarePurchase` |
| `L2498` | `LabelInput` | `PurchaseTitle` (`required`) | `expenses` | `setPurchaseTitle` |
| `L2508` | `LabelInput` (`number`) | `PurchaseAmount` (`required`) | `expenses` | `setPurchaseAmount` |
| `L2519` | `FilterSelect` | Category (`materials \| catering \| transport`) | `expenses` | `setPurchaseCategory` |
| `L2549` | `input` (`file`) | `accept="image/jpeg,image/png,image/webp,application/pdf"` | `expenses` | `handlePurchaseReceiptChange` (validates against `'expense-receipts'` bucket, previews images) |
| `L2575` | `AtriumButton` (`submit`) | `'Submit to Project'` / `'Déclarer & Imputer au Projet'` | `expenses`; **disabled** when `isUploadingReceipt` | Submits `handleDeclarePurchase` (`data-guide-action="pm-expense"`) |
| `L2747` | `InspectorWideButton` | `'+ Ajouter au Bon de Commande Print'` | Catalog Inspector open | `handleAddToCart(item)` |
| `L2846` | `AtriumButton` | `'PNG'` | Print Order Inspector open | Renders & downloads composite Auto-ID label `.png` |
| `L2866` | `AtriumButton` | `'SVG'` | Print Order Inspector open | Exports & downloads composite Auto-ID `.svg` |
| `L2886` | `AtriumButton` | `'Share'` / `'Partager'` / `'مشاركة'` | Print Order Inspector open | `setSharePrintOrder(order)` (`ShareArtifactModal`) |
| `L3034` | `InspectorWideButton` | `'Afficher Scan du Justificatif'` | Expense Inspector when `exp.receiptPhotoUrl` truthy | `setSelectedReceiptUrl(exp.receiptPhotoUrl)` |
| `L3066` | `button` | `aria-label="Fermer"` (Print Cart header close) | `isCartOpen` | `setIsCartOpen(false)` |
| `L3118` | `button` | `'-'` (per cart line) | `isCartOpen` | `handleUpdateQuantity(id, -1)` *(clamped to min `1`, never removes item)* |
| `L3127` | `button` | `'+'` (per cart line) | `isCartOpen` | `handleUpdateQuantity(id, +1)` |
| `L3135` | `button` | `aria-label="Supprimer"` (per cart line) | `isCartOpen` | `handleRemoveFromCart(id)` |
| `L3156` | `AtriumButton` | `'Transmettre au Studio Créa pour BAT ➔'` | `isCartOpen`; **disabled** when `cartItems.length === 0` | `handleTransmitToCrea()` |
| `L3191` | `button` | `aria-label="Fermer"` (BAT Correction modal) | `isCorrectionModalOpen` | `setIsCorrectionModalOpen(false)` |
| `L3201` | `LabelTextarea` | `CorrectionNote` | `isCorrectionModalOpen` | `setCorrectionNote` |
| `L3214` | `AtriumButton` | `'Annuler'` / `'إلغاء'` | `isCorrectionModalOpen` | `setIsCorrectionModalOpen(false)` |
| `L3222` | `AtriumButton` | `'Envoyer au Studio Créa'` | `isCorrectionModalOpen` *(no disabled check on empty `correctionNote`!)* | `handleRequestRevision()` -> `reviewPmBatDeliverable(id, 'revision_requested', correctionNote)` |
| `L3248` | `button` | `aria-label="Fermer"` (Receipt Viewer modal) | `selectedReceiptUrl` truthy | `setSelectedReceiptUrl(null)` |
| `L3271` | `button` | `'Fermer'` / `'إغلاق'` (Receipt Viewer modal) | `selectedReceiptUrl` truthy | `setSelectedReceiptUrl(null)` |

*(Plus `ScreenHeaderBar` Scan & Cart buttons, `ScreenKpiBanner` cards, `ListAdvancedMenuButton`, `ScreenCollectionToolbar` controls, `UniversalDataCollection` controls, `KineticFilterModal`, `KineticSlideOverInspector` nav/delete controls, `UniversalCameraScannerModal`, and `ShareArtifactModal`.)*

---

## 5. Row and Bulk Actions
- **Catalog (`L1917-1932`):** Fan action `'Ajouter'` & Detail action `'Ajouter au Panier'` -> `handleAddToCart`.
- **Print Orders (`L2066-2106`):**
  - Bulk Bar: `'Marquer Livré'` (`batchUpdatePmPrintOrderStatus(ids, 'delivered')`) + Bulk Delete (`batchDeletePmPrintOrders(ids)`).
  - Fan & Detail Actions: `'Imprimeur'` (`'in_print'`), `'Livré'` (`'delivered'`).
- **BAT Deliverables (`L2223-2269`):**
  - Bulk Bar: `'Valider BAT'` (`batchReviewPmBatDeliverables(ids, 'approved')`) + Bulk Delete (`batchDeletePmBatDeliverables(ids)`).
  - Fan & Detail Actions: `'Valider BAT'` (`handleApproveBat`), `'Demander Révision'` (opens `isCorrectionModalOpen`).
- **Expenses (`L2395-2434`):**
  - Bulk Bar: Bulk Delete (`batchDeletePmExpenses(ids)`).
  - Fan Actions: `'Reçu'` (only when `receiptPhotoUrl` truthy).
  - Detail Actions: `'Détails'` (`setInspectedExpense`), `'Reçu'` (when `receiptPhotoUrl` truthy).

---

## 6. Detail Drawers and Inspectors
1. **`KineticSlideOverInspector<PMCollateralItem>` (`L2696-2754`):** Preview `<img>`, `unitCostDzd` `InspectorBigStat`, `Fiche Technique POSM` (`SKU`, `Catégorie`, `Dimensions`, `Matière`), and `+ Ajouter au Bon de Commande Print` wide button.
2. **`KineticSlideOverInspector<PMPrintOrder>` (`L2756-2899`):** `holdToDelete` -> `batchDeletePmPrintOrders`. Body: Quick Actions (`Imprimeur`, `Livré`, `Pin` local), `totalCostDzd` `InspectorBigStat`, `Articles commandés` line items list, and **`Étiquette Suivi Commande Print`** card featuring live `IsoQrSvg`, `StandardBarcodeSvg` (`code128`), `PNG`, `SVG`, and `Partager` buttons.
3. **`KineticSlideOverInspector<PMBatDeliverable>` (`L2901-2995`):** `holdToDelete` -> `batchDeletePmBatDeliverables`. Body: Preview image (or file format placeholder), Quick Actions (`Valider BAT`, `Corrections`, `Pin` local), `Spécifications Prépresse` (`Espace Couleur`, `Résolution`, `Fond Perdu`, `Format / Version`, `Graphiste`), and **`EntityAttachmentsPod`** (`entityType="pm_project"`, `entityId={bat.projectId || bat.id}`).
4. **`KineticSlideOverInspector<PMExpense>` (`L2997-3050`):** `holdToDelete` -> `batchDeletePmExpenses`. Body: `amountDzd` `InspectorBigStat`, `Détails Justificatif` (`Catégorie`, `Déclarant`, `NIF`, `Statut`), conditional `Afficher Scan du Justificatif` button, and **`EntityAttachmentsPod`** (`entityType="pm_project"`, `entityId={exp.id}`).
5. **Print Cart Slide-Over Drawer (`L3053-3171`):** Custom `role="dialog"` slide-over panel showing `selectedProject?.title`, cart item list (unit cost, `-` / qty / `+` / delete), `Total Estimé HT`, and `'Transmettre au Studio Créa pour BAT ➔'` primary button (`allocateDocumentNumber('pm_bat', ..., 'BAT')` -> `addPmPrintOrder` -> closes cart & switches to `'orders'`).

---

## 7. Modals and Popups
1. **3 Filter Modals (`KineticFilterModal`, `L2606-2693`):** Catalog `Catégorie POSM` (`all|stand|pos_display|banner|apparel`), Orders `Statut Production` (`all|sent_to_crea|bat_in_progress|in_print|delivered`), BAT `Statut Validation` (`all|pending_review|approved|revision_requested`). *(Note: Filter modal option labels in Orders & BAT are hardcoded French, e.g. `'Transmis Créa'`, `'En Attente'`, ignoring `isEn`/`isAr`!)*
2. **BAT Correction `KineticModalShell` (`L3174-3227`):** `CorrectionNote` textarea, `'Annuler'`, `'Envoyer au Studio Créa'` (allows submitting blank string without validation!).
3. **Receipt Image `KineticModalShell` (`L3230-3282`):** Renders `retainedReceiptUrl` `<img>`, `X`, `'Fermer'`.
4. **`UniversalCameraScannerModal` (`L3284-3322`):** Scans `ATRIUM:PMO:<orderNumber>` / `ATRIUM:BAT:<id>` / raw IDs -> switches tab (`'orders'` or `'bat'`) and opens corresponding Inspector. *(Silent no-op if a scanned `pm_collateral` SKU or unknown code is scanned from this modal, whereas the toast only fires on `foundOrder`, not `foundBat`.)*
5. **`ShareArtifactModal` (`L3324-3358`):** Shares verification link, SVG, and PNG for `sharePrintOrder`.
6. **Toasts:** Add-to-cart info toast (`L593`), missing tenant/branch errors (`L620, L701`), invalid receipt file warning (`L677`), missing title/amount warning (`L710`), receipt upload error (`L735`), inline green `purchaseSuccessMessage` banner (`L761`, 3s timeout), CSV export info toast (`L884`), and scanner match success toast (`L3302`).

---

## 8. Print and Export
- **Print Orders CSV (`handleExportOrdersCsv`, `L873-885`):** `commandes_print_YYYY-MM-DD.csv` (`6` columns: `'N° Commande'`, `'Projet'`, `'Nombre Articles'`, `'Montant Total DZD'`, `'Statut'`, `'Verification Link'`), honors active search, status filter, and pin sort (`sortedOrders`).
- **Auto-ID Composite Card PNG & SVG (`L2846-2885`):** Exportable per print order inside `PMPrintOrder` Inspector (`bon-print-{orderNumber}.png` / `.svg`) with QR verification URL + Code128 barcode + hardcoded `'Bon de Commande Print'` footer.
- **No direct Print stylesheet/modal** inside `ProjectChefProjetView` (invoices/quotes print lives in `ProjectBillingPortalPanel`).

---

## 9. States
- **Skeleton (`L1378-1403`):** `OfflineRetryBanner` + `SkeletonCollectionScreen` (3 KPIs, 4 cols) when `showSkeleton && ((pmProjects.length === 0 && pmPrintOrders.length === 0) || networkMode === 'force_skeleton')`.
- **Tab & View-Mode Transitions (`L421-426, L1548, L1895, L2035, L2198, L2381`):** Smooth `TabTransitionPanel` morph transitions for tabs and list/grid views.
- **Empty / Warning States:** Print Cart renders compact `EmptyState` when `cartItems` empty; Portfolio renders overrun/warning alert banner when `alertLevel !== 'ok'`; Expense form shows amber NIF missing-receipt hint (`t('pm_depth_missing_receipt_hint')`) + `FiscalDateWarningBanner` (`today`).

---

## 10. Role Differences
- `ProjectChefProjetView` contains **no internal role checks** (`direction`, `account_director`, and `chef_projet` see identical tabs and controls).
- Workspace adaptation comes solely from `isNonPrintMode` (`isNonPrintProjectPreset(tradeId, currentSelectedProject?.isNonPrintPreset)`), which hides `'catalog'`, `'orders'`, `'Print Cart'`, and rewrites `'bat'` tab title to `t('pm_depth_nav_deliverables')`.

---

## 11. Vocabulary
- **Mixed `t()`, Inline Trilingual Branches, and French Hardcodes (`CONFIRMED`):**
  - `12` `t()` calls (`0` missing locale keys) + `30` AST-flagged hardcoded strings.
  - Several areas omit `isEn` (falling back to French in English mode) or stay French-only in all modes:
    - Order Filter Modal options (`L2657-2660`: `'Transmis Créa'`, `'BAT en cours'`, `"Chez l'Imprimeur"`, `'Livré'`), BAT Filter Modal options (`L2687-2689`: `'En Attente'`, `'Validés'`, `'Corrections'`).
    - Catalog availability `detailCol3` (`L924`: `'Sur mesure'`/`'Standard'` in EN), Cart drawer unit label / `'Total Estimé HT :'` / `'Transmettre au Studio Créa pour BAT ➔'` (`L3114, L3151, L3166`), Inspectors (`'Fiche Technique POSM'`, `'Actions rapides'`, `'Contrôle Qualité BAT'`, `'Spécifications Prépresse'`, `'Détails Justificatif'`, `'Pièces jointes...'`, `'Pin'`/`'Unpin'`, `'Voir le justificatif'`, `'Épingler'`/`'Désépingler'`).
    - Purchase category tooltips (`L2527, L2532, L2537`) fall back to French in English mode.

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `BeadTabs`, project selector card, `Seek`, `FilterModal`, `ViewMode`, Scanners, Modals | UI state / Navigation | `UI-ONLY` | `ProjectChefProjetView.tsx:1481,1806,2606` |
| Non-print preset toggle (`L1732`) | Data change | `REAL` (`updatePmProjectConfigAction` -> store + Supabase) | `ProjectChefProjetView.tsx:287,1735` |
| Print Cart `-`/`+`/Remove + Drawer (`L582-611, L3118-3142`) | UI state | `UI-ONLY` (local `cartItems` array until transmitted) | `ProjectChefProjetView.tsx:364,582` |
| `'Transmettre au Studio Créa pour BAT ➔'` (`L3156`) | Data change | `REAL` (`allocateDocumentNumber('pm_bat')` + `addPmPrintOrderAction` -> store + Supabase) | `ProjectChefProjetView.tsx:615-650` |
| Order Print/Deliver/Delete & BAT Approve/Revise/Delete | Data change | `REAL` (`batchUpdatePmPrintOrderStatus`, `batchDeletePmPrintOrders`, `reviewPmBatDeliverable`, `batchReviewPmBatDeliverables`, `batchDeletePmBatDeliverables`) | `ProjectChefProjetView.tsx:652-666,2070,2227` |
| Order & BAT `Pin` toggles (`L1165, L2796, L2969`) | UI state | **`UI-ONLY`** (`pinnedOrderIds` & `pinnedBatIds` in local `Set`) | `ProjectChefProjetView.tsx:388,401,855,864` |
| Expense Declaration Submit (`L2497`) | Data change | `REAL` (uploads receipt to Supabase `'expense-receipts'` bucket + `addPmExpenseAction`) | `ProjectChefProjetView.tsx:696-768` |
| Order CSV, Auto-ID PNG/SVG, Share | Export / UI | `LOCAL-ONLY` (`downloadCsvSafe`, `downloadBlobFile`, `ShareArtifactModal`) | `ProjectChefProjetView.tsx:873,2846,2866,2886` |

---

## 13. Observations (Evaluation Only)
- **O-PMCP-01 (`initialTab` Locks `BeadTabs` Cascade, `CONFLICT`):** `L316-331` computes `rawTab` with `activePmSubScreen === X || initialTab === X` in fixed priority (`gantt` > `billing` > `timesheets` > `catalog` > `orders` > `bat` > `expenses` > `portfolio`). Whenever `initialTab` is passed by `App.tsx` (every `pm_cp_*` route except `portfolio` / `scheduler`), switching via `BeadTabs` to any lower-priority tab fails because `initialTab` remains truthy (`CONFIRMED` — e.g., from `pm_cp_catalog` (`initialTab="catalog"`), clicking `orders`, `bat`, `expenses`, or `portfolio` leaves `rawTab === 'catalog'`).
- **O-PMCP-02 (No Validation on BAT Revision Note):** Clicking `'Envoyer au Studio Créa'` (`L3222`) invokes `handleRequestRevision` (`L659`) with no check for empty `correctionNote`, allowing a BAT deliverable to be moved to `'revision_requested'` with `""` (`CONFIRMED`).
- **O-PMCP-03 (`Print Cart` Allows Order with Missing/Wrong Project If Non-Print or Switched):** `cartItems` holds only `{ item, quantity }` (`L130`), while `handleTransmitToCrea` binds the whole cart to whichever `selectedProject` is active on the `'portfolio'` tab at transmission time without a project switcher inside the Cart Drawer (`L3076-3083`) (`CONFIRMED`). Also, the Expense tab has no project switcher either — expenses always bind to `selectedProject` (`L749`), which can silently drift if no project was selected (`pmProjects[0]`).
- **O-PMCP-04 (Volatile Pins & French Filter Modals):** `pinnedOrderIds` and `pinnedBatIds` reset on reload; Order & BAT `KineticFilterModal` option labels (`L2657-2660, L2687-2689`) and Inspectors omit English translations (`CONFIRMED`).
- **O-PMCP-05 (`Sidebar.tsx` vs `roleCatalog.ts` `staff` Discrepancy, `CONFLICT`):** `roleCatalog.ts:586` explicitly permits `staff` for `chef_projet`, yet `Sidebar.tsx:367-413` does not include `'staff'` in the `chef_projet` nav tree (`CONFIRMED`).
