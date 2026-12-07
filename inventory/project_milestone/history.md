# Screen Sheet — `project_milestone`: Historique Projets & Agence (`ProjectHistoryView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1355,1436-1443`).
- **Roles:**
  - `direction` (`solo`, rank 8, `isExecutive: true`): permitted on `'history'`, linked in Sidebar (`Sidebar.tsx:355-359`, `roleCatalog.ts:570`).
  - `cfo_auditor` (`large`, rank 5, `isReadOnlyAuditor: true`): permitted on `'history'`, linked in Sidebar (`Sidebar.tsx:577-581`, `roleCatalog.ts:664`).
  - `chef_projet`, `crea`, `superviseur`, `rh`, `compta`, `account_director`: **blocked** (`App.tsx:1437-1443` renders `renderRestrictedFallback()`, `roleCatalog.ts:586-651`).
- **Route / Screen Key:** `history` (`src/App.tsx:1436-1443`).
- **Files:**
  - `src/components/screens/project/ProjectHistoryView.tsx` (`379L`; `0` direct AST interactive nodes in `cat_project.json`)
  - Delegated scaffold: `src/components/common/history/VerticalHistoryScaffold.tsx` (`402L`)
- **How Reached:** Sidebar `'Historique'` (`nav_history`, `Sidebar.tsx:355,577`), or Command Palette (`routePermissions.ts`). *(Not linked in `ProjectHomeView` cards.)*
- **What It Is For (1 line):** Read-only unified chronological ledger combining agency projects, BAT deliverables, expense declarations, and field missions alongside module undo history (`Annulations`).

---

## 2. Layout
Configured by `ProjectHistoryView` (`L237-377`) and rendered in order by `VerticalHistoryScaffold` (`L199-400`):
1. **`ScreenHeaderBar`** (`VerticalHistoryScaffold.tsx:200`, `ProjectHistoryView.tsx:238-244`): `History` icon, localized title (`'Historique Projets & Agence'`), and primary CTA `'Vue Projets'` (`setScreen('scheduler')`).
2. **`BeadTabs`** (`VerticalHistoryScaffold.tsx:202-225`): `'Registre'` (total records count) and `'Annulations'` (`moduleUndoAvailableCount` for `'project_milestone'` + `'settings'`).
3. **`TabTransitionPanel`** (`L227-358`):
   - **On `'history'` tab:**
     - **`ScreenKpiBanner`** (`L245-253`): 3 KPI cards (`Projets & Livrables BAT`, `Missions & Frais Terrain`, dark card `Volume Budgété & Dépenses`).
     - **`ScreenPod`** (`L255-356`): `ScreenCollectionToolbar` (Search, `Tous | Projets & BAT | Terrain & Frais` chips, Branch Filter modal toggle, List/Grid toggle, CSV export, Reset) -> `UniversalDataCollection<ProjectLedgerItem>` (`pageSize={50}`, no row selection/delete).
   - **On `'annulations'` tab:**
     - **`ScreenPod`** with `ScreenCollectionToolbar` (Search only; status chips, filter modal, view toggle, export, chips hidden) -> **`EmbeddedUndoHistoryPanel`** (`L304-311`).
4. **Overlays (`VerticalHistoryScaffold.tsx:360-396`):** Branch `KineticFilterModal` and Read-Only `KineticSlideOverInspector<ProjectLedgerItem>` (`holdToDelete={false}`).

---

## 3. Data Shown
- **Store Slices (`ProjectHistoryView.tsx:41-58`):**
  - `pmProjects` -> `group: 'proj_bat'`, `kindLabel: 'Projet'`, `amountDzd: budgetCapDzd`, `actorOrClient: clientName`, `dateStr: createdAt`
  - `pmBatDeliverables` -> `group: 'proj_bat'`, `kindLabel: 'BAT {versionCode}'`, `amountDzd: 0`, `actorOrClient: uploadedByCreativeName`, `dateStr: createdAt`
  - `pmExpenses` -> `group: 'field_exp'`, `kindLabel: 'Note de frais'`, `amountDzd`, `actorOrClient: declaredByUserName`, `dateStr: createdAt`
  - `pmMissions` -> `group: 'field_exp'`, `kindLabel: 'Mission terrain'`, `amountDzd: 0`, `actorOrClient: supervisorName`, `dateStr: startDate || createdAt`
  - Plus `branches` & `undoEntries` (`useUndoHistory`, `VerticalHistoryScaffold.tsx:155`). *(Live store records; omits `pmPrintOrders`, `pmPayrollBatches`, `pmCcpSlips`, `pmTimesheets`, `pmEquipmentStock`, and `unifiedDocuments`.)*
- **`ScreenKpiBanner` (`L246-271`):**
  1. `Projets & Livrables BAT`: `stats.projBatCount`, badge `{n} dossiers`, toggles `statusFilter === 'proj_bat'`.
  2. `Missions & Frais Terrain`: `stats.fieldExpCount`, badge `{n} opérations`, toggles `statusFilter === 'field_exp'`.
  3. Dark card `Volume Budgété & Dépenses`: `formatMoney(stats.totalVolume)` (sums project budget caps + expense amounts), badge `{totalCount} opérations`, caption `{branchName} · NCH Audit Trail`.
- **Columns (`L187-234`, default sort `date desc`, pinned first):**
  1. `Opération & Projet` (sortable `title`; `title`, `{kindLabel} · {code}`)
  2. `Client / Responsable` (`actorOrClient`, `subtitle`)
  3. `Montant & Date` (sortable `amount`; `formatMoney(amountDzd)` or `'—'`, `toLocaleDateString()`)
  4. `Statut` (raw `it.status` string)
- **Filters (`L158-173,284-292,325-337`):**
  - Status segmented bar: `'all'`, `'proj_bat'`, `'field_exp'`.
  - Filter modal: `'Branche'` (`'All'` + distinct resolved branch names `stats.branchOptions` with counts).
  - Search: matches `title`, `subtitle`, `code`, `actorOrClient`, `kindLabel`.

---

## 4. Controls
`ProjectHistoryView.tsx` has **`0` AST interactive nodes** (`cat_project.json`). All controls come from `VerticalHistoryScaffold.tsx`:

| Location | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `ProjectHistoryView:240` (`Scaffold:200`) | `ScreenHeaderBar` CTA | `'Vue Projets'` / `'Projects Hub'` / `'لوحة المشاريع'` | Always | `setScreen('scheduler')` |
| `Scaffold:202` | `BeadTabs` | `'Registre'` (`totalCount`), `'Annulations'` (`moduleUndoAvailableCount`) | Always | `setSectionTab` + resets `statusValue` to `'all'` if needed |
| `ProjectHistoryView:246,254` (`Scaffold:246`) | `ScreenKpiBanner` cards (2) | `'Projets & Livrables BAT'`, `'Missions & Frais Terrain'` | `displayHistoryTab !== 'annulations'` | Toggles `statusFilter` between `'proj_bat'` / `'field_exp'` and `'all'` |
| `Scaffold:257` | `ScreenCollectionToolbar` | Search, `all\|proj_bat\|field_exp` chips (hidden on `annulations`), Filter button (when branches > 0 & not `annulations`), List/Grid toggle (hidden on `annulations`), Export CSV (`onExportCsv`, hidden on `annulations`), Reset | Always | Updates state, opens filter modal, exports CSV |
| `Scaffold:313` | `UniversalDataCollection` | Column sort headers (`title`, `amount`), Pin toggle per row, Row click / Detail button (`'Détails'`), Page controls (`pageSize=50`) | `displayHistoryTab !== 'annulations'` | Sorts rows, toggles local `pinnedIds`, opens Inspector |
| `Scaffold:361` | `KineticFilterModal` | `'Branche'` tiles (`'All'` + branch names), Reset | `isFilterModalOpen && !isAnnulationsTab && stats.branchOptions.length > 0` | `setBranchFilter`, `onResetFilters` |
| `Scaffold:304` | `EmbeddedUndoHistoryPanel` | Search sync, Undo/restore actions on available entries | `displayHistoryTab === 'annulations'` | Executes store undo actions on `project_milestone` / `settings` entries |

---

## 5. Row and Bulk Actions
- **Bulk Actions:** None (`onSelectionChange` / checkboxes not wired).
- **Row Fan Actions (`L322-324`):** Single action `'Détails'` (`Eye`) -> `setSelectedItem(it)`.
- **Pin Toggle (`L301-309`):** Updates local `pinnedIds` `Set<string>` (`UI-ONLY`).

---

## 6. Detail Drawers and Inspectors
- **Read-Only `KineticSlideOverInspector<ProjectLedgerItem>` (`VerticalHistoryScaffold.tsx:377-396`, `ProjectHistoryView.tsx:358-375`):**
  - `holdToDelete={false}` (cannot delete records from History).
  - Prev/Next navigation across `sortedItems`.
  - Single overview body (`'Détails opération'`): `Catégorie` (`kindLabel`), `Référence` (`code`, mono), `Client / Intervenant` (`actorOrClient`), `Contexte` (`subtitle || '—'`), `Montant` (`formatMoney(amountDzd)` or `'—'`, mono), `Date` (`new Date(dateStr).toLocaleString()`, mono).

---

## 7. Modals and Popups
1. **`KineticFilterModal`** (`VerticalHistoryScaffold.tsx:361-375`): Branch tiles filter (`stats.branchOptions`).
2. **Toasts:** None generated directly by `ProjectHistoryView.tsx`.

---

## 8. Print and Export
- **CSV Export (`L346-352`):** Downloads `atrium-projects-history-YYYY-MM-DD.csv` with `6` English-only headers (`['Type', 'Title', 'Owner/Client', 'Amount DZD', 'Status', 'Date']`), honoring current search, filters, pin sort, and sorting (`sortedItems`).
- **Print Templates:** None.

---

## 9. States
- **Skeleton Loading (`VerticalHistoryScaffold.tsx:172-196`):** Shows `SkeletonCollectionScreen` (`kpiCount=3`) when `showSkeleton && ((totalCount === 0) || networkMode === 'force_skeleton')` and passes `isSyncing`, `networkMode`, `isSyncTimeout`, `lastSyncedAt`, and `retryCloudSync` down to `UniversalDataCollection`.
- **Empty (`L354-355`):** `'Aucune opération agence'` / `'Les projets, BAT, missions et frais apparaîtront ici.'`

---

## 10. Role Differences
- Only `direction` (`isExecutive: true`) and `cfo_auditor` (`isReadOnlyAuditor: true`) can access `'history'` (`App.tsx:1437-1443`). All other 6 roles hit `renderRestrictedFallback()`.
- No internal differentiation exists between `direction` and `cfo_auditor` inside `ProjectHistoryView` (`CONFIRMED`); `'Annulations'` tab (`EmbeddedUndoHistoryPanel`) is equally visible to both roles.

---

## 11. Vocabulary
- Uses inline trilingual `l3(ar, fr, en)` helper (`L63`) with `0` `t()` keys (`cat_project.json`).
- **Hardcoded / Mixed Strings (`CONFIRMED`):** `'dossiers'` (`L248`), `'opérations'` (`L256`), `'NCH Audit Trail'` (`L270`), raw enum `it.status` strings (`L229`), and English-only CSV headers (`L349`) are untranslated across locales.

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `'Vue Projets'` header CTA (`L240-244`) | Navigation | `UI-ONLY` (`setScreen('scheduler')`) | `ProjectHistoryView.tsx:243` |
| `BeadTabs`, KPI cards, Status segmented bar, Branch filter, Search, Sort, ViewMode, Inspector | UI state | `UI-ONLY` | `VerticalHistoryScaffold.tsx:202-395` |
| Row Pin toggle | UI state | **`UI-ONLY`** (`pinnedIds` React `Set`, lost on reload) | `ProjectHistoryView.tsx:70,301-309` |
| CSV Export (`L346-352`) | Export | `LOCAL-ONLY` (`downloadCsvSafe`) | `ProjectHistoryView.tsx:346-352` |
| `'Annulations'` tab (`EmbeddedUndoHistoryPanel`) | Data change | `REAL` (delegates undo execution to `undoEngine`) | `VerticalHistoryScaffold.tsx:304-311` |

---

## 13. Observations (Evaluation Only)
- **O-PMHI-01 (`'Vue Projets'` CTA Navigates `cfo_auditor` to Restricted Route, `CONFLICT`):** `ProjectHistoryView.tsx:243` routes `'Vue Projets'` unconditionally to `setScreen('scheduler')`. Per `roleCatalog.ts:664`, `'scheduler'` is not in `cfo_auditor.allowedScreens`, so clicking the primary CTA as `cfo_auditor` hits a restricted route instead of a permitted view (`CONFIRMED`).
- **O-PMHI-02 (Audit Ledger Omits Print Orders, Payroll Batches, CCP Slips, Timesheets, Equipment & Invoices):** Although titled `'Historique Projets & Agence'` with `'NCH Audit Trail'`, `allItems` only aggregates 4 of 10+ `pm*` agency stores (`pmProjects`, `pmBatDeliverables`, `pmExpenses`, `pmMissions`), omitting financial disbursements (`pmPayrollBatches`, `pmCcpSlips`), print orders (`pmPrintOrders`), and invoices (`unifiedDocuments`) (`L75-138`) (`CONFIRMED`).
- **O-PMHI-03 (`totalVolume` Dark KPI Adds Project Caps & Field Expenses Together):** `stats.totalVolume` (`L143`) sums `budgetCapDzd` and `amountDzd` linearly, mixing planned revenue/budget caps with expense outflows into a single number (`CONFIRMED`).
- **O-PMHI-04 (Branch Filter Matches Display Name Instead of Branch ID & `Annotations` Exposed to Read-Only Auditor):** Filtering by `bName` (`L146,164`) instead of `branchId` risks collisions if branches share names, and `VerticalHistoryScaffold` renders the mutable `'Annulations'` tab (`EmbeddedUndoHistoryPanel`) for `cfo_auditor` (`CONFIRMED`).
