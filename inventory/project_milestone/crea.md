# Screen Sheet — `project_milestone`: Créa Studio (`ProjectCreaView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1355-1447`).
- **Roles:**
  - `direction` (solo/executive, rank 8): permitted on `pm_crea_kanban`, `pm_crea_production`, `pm_crea_upload`, `pm_crea_briefs`, `registrations` (`CONFIRMED`: `src/utils/roleCatalog.ts:566`, `src/utils/routePermissions.ts:172-175`).
  - `crea` / `designer` (standard/medium, rank 4): permitted on `pm_crea_kanban`, `pm_crea_production`, `pm_crea_upload`, `pm_crea_briefs`, `registrations`, `tasks`, `preferences` (`CONFIRMED`: `src/utils/roleCatalog.ts:592-602`).
  - *(Note: `account_director`, `chef_projet`, `superviseur`, `rh`, `compta`, and `cfo_auditor` do NOT have `pm_crea_*` routes in `roleCatalog.ts`.)*
- **Route / Screen Keys (`src/App.tsx:1382-1391,1425-1426`):**
  - `pm_crea_kanban` / `registrations` (`initialTab="kanban"`)
  - `pm_crea_production` (`initialTab="production"`)
  - `pm_crea_upload` (`initialTab="upload"`)
  - `pm_crea_briefs` (`initialTab="briefs"`)
  - *(Declared prop union at `L75` includes `'demandes'`, which is never passed by `App.tsx`, has no `BeadTabs` option, and renders no content block.)*
- **Files:**
  - `src/components/screens/project/ProjectCreaView.tsx` (`1,757L`; `18` AST interactive nodes)
- **How Reached:** Sidebar (`nav_pm_crea_kanban`, `nav_pm_crea_production`, `nav_pm_crea_upload`, `nav_pm_crea_briefs`), Home `crea` action cards (`CoreBusinessHomeViews.tsx:396-520`), or Command Palette.
- **What It Is For (1 line):** Graphic design & pre-press workspace for tracking incoming POSM print orders in a 3-column Kanban, inspecting deliverables compliance (CMJN/300 DPI/+3mm bleed), uploading versioned BAT proofs with automatic header inspection, and viewing campaign KV briefs.

---

## 2. Layout
1. **No `OfflineRetryBanner`** mounted on live screen (`CONFIRMED` — `SkeletonKanbanPipeline` / `SkeletonCollectionScreen` only render offline UI during loading skeleton state `L786-818`).
2. **`ScreenHeaderBar`** (`L822-855`): Title (`Kanban` / `Production` / `Dépôt BAT` / `Briefs`) + primary CTA `'Déposer un BAT'` (hidden when `activeTab === 'upload'`).
3. **`BeadTabs`** (`L857-890`, `4` tabs): `kanban`, `production` (count badge), `upload`, `briefs` (count badge).
4. **`TabTransitionPanel`** (`L892-1544`):
   - Conditional **`ScreenKpiBanner`** (`L909-946`, 3 KPI cards, rendered ONLY on `displayTab === 'production'`).
   - **`kanban` (`L948-1125`):** `ScreenPod` header + `ListAdvancedMenuButton` -> 3-column board (`1. Reçus du Chef de Projet`, `2. En Revue CDP & Client`, `3. BAT Prêt Imprimeur`).
   - **`production` (`L1127-1295`):** `ScreenPod` with `ScreenCollectionToolbar` (Search, Status chips, Filter modal trigger, List/Grid toggle, CSV Export) -> `UniversalDataCollection<PMBatDeliverable>` -> `KineticFilterModal` (3 segmented sections).
   - **`upload` (`L1297-1510`):** Centered `max-w-3xl` `ScreenPod` card with `ListAdvancedMenuButton`, optional green upload success banner, and BAT pre-press inspection `<form>`.
   - **`briefs` (`L1512-1543`):** `ScreenPod` header + `ListAdvancedMenuButton` -> responsive grid (`1/2/3 cols`) of read-only project brief cards (`clientName`, `kvDeadline`, `title`, `scopeOfWork`).
5. **Overlay Drawers & Modals (`L1546-1754`):** `KineticSlideOverInspector<PMBatDeliverable>` + HD Preview `KineticModalShell`.

---

## 3. Data Shown
- **Store Slices (`L112-142`):** `pmProjects`, `pmPrintOrders`, `pmBatDeliverables`, `branches`, `businessConfig`. *(Live store data; no mock seed arrays.)*
- **Production KPI Banner (`L909-946`):**
  1. `Livrables BAT Conçus` (`pmBatDeliverables.length`, badge `${pending_review} en revue`, toggles `statusFilter` `'pending_review'`).
  2. `BAT Bons à Tirer Validés` (`approved` count, badge `'Prêts imprimeur'`, toggles `statusFilter` `'approved'`).
  3. Dark card: `Norme Déblocage Imprimerie` (`cmjnCompliantPct` % — percentage where `colorSpace === 'CMJN' && resolutionDpi >= 300`; defaults to `100%` when `pmBatDeliverables.length === 0`; badge `'CMJN · 300 DPI'`).
- **Kanban Columns (`L956-1123`):**
  - Col 1 (`sent_to_crea` print orders): `orderNumber`, `items.length support(s)`, `projectTitle`, item titles list, `'Créer le BAT →'` CTA.
  - Col 2 (`pending_review` BATs): preview/format icon, `title`, `versionCode`, `projectTitle`, `'manual / unverified'` flag if set.
  - Col 3 (`approved` BATs): preview/format icon, green `title` & `versionCode`, fixed subtitle `'Conforme CMJN 300 DPI · Prêt pour déblocage imprimeur.'`.
- **Production Table Columns (`batColumns`, `L435-529`, default sort `title asc`, pinned first):**
  1. `Fichier & Version BAT` (36x36 thumbnail/icon, `title`, pin badge, `versionCode · FILEFORMAT`, optional `manual / unverified`).
  2. `Campagne` (`projectTitle`, sortable).
  3. `Spécifications Imprimeur` (color badge `CMJN` emerald / non-CMJN red, `resolutionDpi DPI`, `+bleedMm mm`).
  4. `Statut Validation` (`getBatStatusBadge` pill).
- **Briefs Cards (`L1520-1541`):** `clientName`, `'Échéance KV: {kvDeadline}'`, `title`, `scopeOfWork` (`line-clamp-3`).

---

## 4. Controls
*(Reconciles `1:1` with `18` AST-extracted interactive nodes in `cat_project.json` for `ProjectCreaView.tsx`.)*

| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L857` | `BeadTabs` | `Project Crea Tabs` (`4` tabs) | Always visible | `setActiveTab(val)` *(shadowed if `initialTab` has higher priority in cascade — see §13)* |
| `L989` | `AtriumButton` | `'Créer le BAT →'` (per order in Col 1) | `kanban` Col 1 | Pre-selects `selectedOrderId` & `selectedProjectId`, navigates to `'upload'` (`data-guide-action="pm-advance-task"`) |
| `L1022` | `div` (`onClick`) | Pending-review BAT card | `kanban` Col 2 | Opens `KineticSlideOverInspector` via `handleSelectBat(bat)` |
| `L1081` | `div` (`onClick`) | Approved BAT card | `kanban` Col 3 | Opens `KineticSlideOverInspector` via `handleSelectBat(bat)` |
| `L1266` | `button` | `'Inspecter →'` (per grid card) | `production` grid view | `e.stopPropagation(); setSelectedPreviewBat(bat)` |
| `L1326` | `form` | BAT Upload & Pre-press Check Form | `upload` tab | `handleUploadSubmit` |
| `L1335` | `input` (`file`) | `accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.ai,.eps,.svg"` (`required`) | `upload` tab | `handleBatFileChange` -> validates (`'bat-deliverables'` bucket), runs `inspectBatFile(file)`, auto-fills title/format/colorSpace/DPI/bleed, builds raster preview |
| `L1377` | `LabelSelect` | `'Projet / Campagne'` (`pmProjects`) | `upload` tab | `setSelectedProjectId` |
| `L1389` | `LabelSelect` | `t('pm_depth_deliverable_kind_label')` | `upload` tab (`print_bat \| digital_asset \| software_build \| strategy_deck`) | `setDeliverableKind` |
| `L1414` | `LabelInput` | `"Nom du Fichier d'Exécution"` (`required`) | `upload` tab | `setArtworkTitle` |
| `L1425` | `FilterSelect` | `'Format Fichier'` (`pdf \| ai \| psd \| tiff \| png`) | `upload` tab | `setFileFormat` |
| `L1439` | `FilterSelect` | `'Espace Colorimétrique'` (`CMJN \| RVB`) | `upload` tab when `!isNonPrintMode` | `setColorSpace` |
| `L1448` | `LabelInput` (`number`) | `'Résolution (DPI)'` (`required`) | `upload` tab when `!isNonPrintMode` | `setResolutionDpi` |
| `L1476` | `LiveSwitch` | `'Fond Perdu & Traits de Coupe (+3mm)'` | `upload` tab when `!isNonPrintMode` | `setHasBleedIncluded` |
| `L1483` | `AtriumButton` (`submit`) | `'Valider la Conformité & Déposer le BAT'` | `upload`; **disabled** if `!batFile`, `!artworkTitle.trim()`, `isUploadingBat`, or (`!isNonPrintMode && (CMJN !== colorSpace \|\| DPI < 300 \|\| !hasBleedIncluded)`) | Uploads to Supabase `'bat-deliverables'` bucket -> `addPmBatDeliverable` -> optionally updates linked print order to `'bat_in_progress'` wrapped in `runUndoBatch` -> switches to `'production'` after `1.5s` |
| `L1669` | `InspectorWideButton` | `"Ouvrir l'Aperçu Haute Définition"` | BAT Inspector open | `setSelectedPreviewBat(bat)` |
| `L1702` | `button` (no `aria-label`) | Close `X` (HD Preview modal) | `selectedPreviewBat` truthy | `setSelectedPreviewBat(null)` |
| `L1742` | `button` | `'Fermer'` (HD Preview modal) | `selectedPreviewBat` truthy | `setSelectedPreviewBat(null)` |

*(Plus `ScreenHeaderBar` `'Déposer un BAT'` CTA, `ListAdvancedMenuButton`, `ScreenKpiBanner` filter toggles, `ScreenCollectionToolbar`, `UniversalDataCollection` checkboxes/sort/actions, `KineticFilterModal`, and `KineticSlideOverInspector` header nav.)*

---

## 5. Row and Bulk Actions
- **Production Deliverables (`UniversalDataCollection`, `L1177-1212`):**
  - Bulk Selection Bar: `'Valider BAT'` (`batchReviewPmBatDeliverables(ids, 'approved')`) + Bulk Delete (`batchDeletePmBatDeliverables(ids)`).
  - Hover Fan (`getFanActions`): `'Aperçu'` (`setSelectedPreviewBat`), conditional `'Valider BAT'` (hidden if already `approved`), `'Épingler'`/`'Détacher'` (`handleTogglePin`).
  - Detail Bar (`getDetailActions`): `'Plein Écran'` (`setSelectedPreviewBat`), `'Valider BAT'` (`reviewPmBatDeliverable(id, 'approved')`).

---

## 6. Detail Drawers and Inspectors
**`KineticSlideOverInspector<PMBatDeliverable>` (`L1546-1678`):**
- Header: `title`, `projectTitle · versionCode`, `avatarText`, `fileFormat`, branch name, `getBatStatusBadge` pill, prev/next item navigation *(no delete button on inspector)*.
- Single Tab `'overview'` (`Fiche Pré-Presse` / `التفاصيل التقنية`):
  - Preview thumbnail image or format placeholder (`L1582-1600`).
  - `Actions Rapides` (`3` buttons, `L1602-1635`): `Valider BAT` (disabled if already `approved`), `Correction` (directly calls `reviewPmBatDeliverable(bat.id, 'revision_requested', 'Reprise traits de coupe / contraste requise.')` with fixed canned note!), `Plein Écran`.
  - `InspectorBigStat`: `${colorSpace} · ${resolutionDpi} DPI`, tone `'ok'` if `CMJN && >= 300`, else `'danger'`.
  - `Spécifications Pré-Presse` (`InspectorCard`, `L1645-1666`): `Campagne`, `Format`, `Espace Couleur`, `Résolution`, `pm_depth_revision_loops_label` (`revisionCount / maxRevisionLoops`), optional `Métadonnées`, `Directeur Créa`.
  - `InspectorWideButton`: `"Ouvrir l'Aperçu Haute Définition"`.

---

## 7. Modals and Popups
1. **`KineticFilterModal` (`production`, `L1283-1293`):**
   - `Statut Validation BAT`: `all | pending_review | approved | revision_requested`
   - `Format Fichier`: `All | pdf | ai | psd | tiff`
   - `Espace Colorimétrique`: `All | CMJN | RVB`
2. **HD Preview `KineticModalShell` (`L1680-1753`):** Shows `retainedPreviewBat` preview `<img>` (or master source URL/filename placeholder), `colorSpace · resolutionDpi DPI`, `Fond perdu : +bleedMm mm`, and `X` / `'Fermer'`.
3. **Toasts:** Pin/unpin info (`L396`), CSV export info (`L432`), invalid file warning (`L614`), missing tenant/branch error (`L658`), missing file/title warning (`L666`), invalid DPI warning (`L684`), upload failure error (`L703`), plus inline green `uploadSuccess` banner (`L1316-1324`).

---

## 8. Print and Export
- **BAT Deliverables CSV (`handleExportBatCsv`, `L408-433`):** Downloads `livrables_bat_crea_YYYY-MM-DD.csv` (`7` hardcoded French headers: `Livrable`, `Campagne`, `Format`, `Espace Couleur`, `Résolution DPI`, `Version`, `Statut BAT`), honoring active filters, search, and pinned sort (`sortedDeliverables`).
- **No Print Templates** directly in `ProjectCreaView`.

---

## 9. States
- **Loading Skeleton (`L786-818`):** `SkeletonKanbanPipeline` (`columnsCount={4}` even though live board renders `3` columns) when `activeTab === 'kanban'`, else `SkeletonCollectionScreen` (`3` KPIs, `4` cols).
- **Empty State:** `UniversalDataCollection` in `'production'` renders `'Aucun livrable BAT'` + `'Déposer un BAT'` CTA -> switches to `'upload'`. Kanban columns & Briefs grid render empty grid boxes with no explicit `EmptyState` card when empty.
- **Upload Pre-press Warnings (`L1360-1413`):** Displays `verified` vs `manual / unverified` badge from `inspectBatFile`, lists unreadable header fields, and displays `pm_depth_non_print_upload_notice` banner when non-print mode active.

---

## 10. Role Differences
- Zero internal role checks (`ProjectCreaView` treats `direction` and `crea` identically).
- **Role Boundary Observation (`CONFLICT`):** Crea Studio actions (`L566, L594, L1198, L1607`) expose `'Valider BAT'` directly inside the Crea view, allowing the designer role to approve its own deliverables without switching to Chef de Projet.

---

## 11. Vocabulary
- **French-Dominant Hardcoding (`CONFIRMED`):** Only `3` `t()` calls (`L660, L1391, L1411, L1652`) across the entire 1,757-line file, plus `40` AST-flagged hardcoded strings.
- Almost all Kanban headers, table column titles (`batColumns`), FilterModal options, Upload labels/options/placeholders, Inspector keys/buttons (`'Fiche Pré-Presse'`, `'Actions Rapides'`, `'Plein Écran'`, `'Correction'`), EmptyState text, and Preview modal `'Fermer'` omit `isEn` (and in many cases `isAr`), staying French in EN/AR (`CONFIRMED`).

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `BeadTabs`, `'Créer le BAT →'`, Search, Filters, ViewMode, HD Preview, Inspector | UI state / Navigation | `UI-ONLY` | `ProjectCreaView.tsx:857,996,1130,1546,1680` |
| Kanban / Collection BAT `'Valider BAT'`, `'Correction'`, Bulk Approve/Delete | Data change | `REAL` (`reviewPmBatDeliverable`, `batchReviewPmBatDeliverables`, `batchDeletePmBatDeliverables`) | `ProjectCreaView.tsx:569,597,1201,1206,1612,1620` |
| Production `Pin` toggle (`L575`) | UI state | **`UI-ONLY`** (`pinnedBatIds` local `Set`) | `ProjectCreaView.tsx:214,389` |
| BAT Upload `<form>` Submit (`L1326`) | Data change | `REAL` (Supabase `'bat-deliverables'` upload + `addPmBatDeliverable` + optional `updatePmPrintOrderStatus('bat_in_progress')` in `runUndoBatch`) | `ProjectCreaView.tsx:653-777` |
| BAT CSV Export | Export | `LOCAL-ONLY` (`downloadCsvSafe`) | `ProjectCreaView.tsx:408-433` |

---

## 13. Observations (Evaluation Only)
- **O-PMCR-01 (`initialTab` Locks `BeadTabs` Cascade & Dead `'demandes'` Union, `CONFLICT`):** `L154-163` cascades `upload` -> `production` -> `briefs` -> `demandes` -> `kanban` with `|| initialTab === X`. Launching from `pm_crea_upload` (`initialTab="upload"`) locks all 4 tabs on `'upload'`; launching from `pm_crea_production` locks out `briefs`/`kanban`, etc. In addition, `'demandes'` (`L75, L161`) has no tab button and no rendered JSX section (`CONFIRMED`).
- **O-PMCR-02 (Extension Mapping Drops `'psd'` & `inspectBatFile` Extensions):** `FilterSelect` (`L1429-1435`) lists `'psd'` (and `<input type="file">` accepts `.eps`, `.svg`, `.jpg`), yet `L713` only maps `ai | tiff | png` and defaults everything else to `'pdf'`, appending `_vN.pdf` to PSD/EPS/SVG filenames (`CONFIRMED`).
- **O-PMCR-03 (`RVB` Option Immediately Disables Submit Without Inline Explanation):** Selecting `RVB` in `ColorSpace` (`L1445`) disables the submit button (`L1494`) silently without rendering an inline validation error explaining why submit is locked (`CONFIRMED`).
- **O-PMCR-04 (`inspectBatFile` Extension Can Mismatch Uploaded Skeleton & Bypassed Self-Approval):** `SkeletonKanbanPipeline` draws `4` columns while the live board renders `3`; Inspector `'Correction'` sends a hardcoded generic string `'Reprise traits de coupe / contraste requise.'` without allowing the designer to enter a note (`L1620-1624`); and `crea` has access to `'Valider BAT'` (`L566, L1198, L1607`) (`CONFIRMED`).
