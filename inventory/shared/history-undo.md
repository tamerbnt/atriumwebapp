# Screen Sheet — Shared History Scaffold & Undo Engine (Group 0)

## 1. Header
- **Category:** Shared across 10 vertical history views (`agriculture_farming`, `appointment_service`, `construction_contractor`, `education_cohort`, `freelance_solo`, `legal_accounting`, `logistics_delivery`, `manufacturing_production`, `medical_clinic`, `membership_session` via wrapper / `project_milestone`, `realestate`) and embedded directly in `StaffHistorySubView` (`CONFIRMED`: `grep` for `VerticalHistoryScaffold` and `EmbeddedUndoHistoryPanel`).
  - *Note:* `MembershipHistoryView` and `PosHistoryView` import `EmbeddedUndoHistoryPanel` / `useUndoHistory` or custom layouts; the 10 verticals (`LegalHistoryView`, `ProjectHistoryView`, `ContractorHistoryView`, `LogisticsHistoryView`, `RealEstateHistoryView`, `MedicalHistoryView`, `EducationHistoryView`, `FreelanceHistoryView`, `AgricultureHistoryView`, `ManufacturingHistoryView`) render `<VerticalHistoryScaffold>`.
- **Roles:** Accessible to roles permitted by each category's `*history` route in `canAccessRoute` (`CONFIRMED`: `src/utils/staffRules.ts`).
- **Route / Screen Key:** `<category>_history` / `history` (and `staff` `'annulations'` sub-tab via `StaffHistorySubView`).
- **Files:**
  - `src/components/common/history/VerticalHistoryScaffold.tsx` (`402` lines; `1` direct AST interactive node — `BeadTabs` — plus delegated `ScreenCollectionToolbar`, `UniversalDataCollection`, `KineticFilterModal`, `KineticSlideOverInspector`)
  - `src/components/ui/EmbeddedUndoHistoryPanel.tsx` (`432` lines; `9` AST interactive nodes)
  - `src/services/undoEngine.ts` (`737` lines; `0` JSX nodes; core in-memory command registry, batch coalescer, undo/redo executor, and toast bridge)
- **How Reached:** Navigating to any vertical History screen and switching between the `'Registre' / 'Records'` and `'Annulations' / 'Undos'` `BeadTabs` (or clicking the `'annulations'` status filter pill if exposed by caller), or opening Staff -> History -> `'Annulations'` tab (`CONFIRMED`: `VerticalHistoryScaffold.tsx:164-225`, `StaffHistorySubView.tsx`).
- **What It Is For (1 line):** Standardized history ledger and reversible-operation timeline (`Ctrl+Z` / 50-entry per-branch undo stack + redo) with category-scoped and facility-wide rollback filters.

---

## 2. Layout
1. **`VerticalHistoryScaffold.tsx` (`L198-399`):**
   - `ScreenHeaderBar` (`icon`, `title`, optional `primaryAction`).
   - `BeadTabs` (`2` options: `history` `'Registre'` with `totalItemCount ?? items.length` badge, and `annulations` `'Annulations'` with `moduleUndoAvailableCount` badge).
   - `TabTransitionPanel` (`skeleton`: `VerticalTabSkeleton`):
     - Conditional `ScreenKpiBanner` (`L245-253`, hidden on `annulations` tab): renders `kpiHeading` + `primaryCard`, `secondaryCard`, `darkCard`.
     - `ScreenPod` -> `ScreenCollectionToolbar` (passes `searchQuery`, `statusOptions` when not on `annulations`, `viewMode` toggle `list|grid` when not on `annulations`, `onExportCsv` when not on `annulations`, `activeChips`, filter button when `filterSections.length > 0`) -> inner `TabTransitionPanel` -> either `<EmbeddedUndoHistoryPanel>` (`displayHistoryTab === 'annulations'`) OR `<UniversalDataCollection>` (`pageSize={50}`, `hideToolbar`).
   - Overlays: `KineticFilterModal` (`L360-375`) and `KineticSlideOverInspector` (`L377-396`, `holdToDelete={false}`).
2. **`EmbeddedUndoHistoryPanel.tsx` (`L123-428`):**
   - Top Sub-Toolbar Card (`L125-279`):
     - Header Row: Icon tile (`Undo2`), Title `'Undo & Rollback Log (Ctrl+Z)'`, Subtitle counter (`scopedAvailableCount` reversible in scope + optional `availableCount` total workspace), Scope toggle (`'This module'` vs `'Whole facility'`, hidden when `lockVerticalScope=true`), and `'Clear log'` danger-hover button (when `entries.length > 0`).
     - Filter Row: Horizontal Operation Type filter chips (`All`, `Create`, `Edit`, `Status`, `Delete`, `Bulk`), optional internal search input + Clear button (hidden when `externalSearchQuery` is provided by `VerticalHistoryScaffold`), Availability status chips (`All`, `Available`, `Undone`), and `{filteredEntries.length} / {scopedEntries.length}` counter.
   - Timeline Card List (`L310-425`) or `EmptyState` (`L282-308`).

---

## 3. Data Shown
- **History Ledger Tab (`VerticalHistoryScaffold`):** Renders caller-supplied `items`, `columns`, `primaryCard`/`secondaryCard`/`darkCard` KPIs, `statusOptions`, `filterSections`, and `inspectorConfig` from each category's store slice.
- **Undo Log Tab (`EmbeddedUndoHistoryPanel`, `src/services/undoEngine.ts:280-432`):**
  - Source: Module-level in-memory array `undoHistoryEntries` (`undoEngine.ts:280`), filtered via `useUndoHistory(businessId, branchId)` (`L712-736`).
  - **Storage Capacity (`undoEngine.ts:17,396-411`):** Hard cap `MAX_UNDO_HISTORY_PER_BRANCH = 50` entries per `(businessId, branchId)` pair, sorted descending by `createdAt`.
  - **Entry Row Metadata (`EmbeddedUndoHistoryPanel.tsx:330-379`):** Vertical display name (`getVerticalDisplayName`), Operation type (`getOperationDisplayName`), Relative timestamp (`Just now` / `Xs ago` / `Xm ago` / `Xh ago`), Exact time (`toLocaleTimeString`), optional `{affectedCount} items` when `> 1`, `'Undone'` green badge (`status === 'undone'`), `'Error'` red badge with `title={entry.lastError}` (`status === 'error'`), and `entry.summary` (strikethrough when undone).

---

## 4. Controls
*(All 10 AST-extracted interactive controls across the 2 UI files are indexed in `inventory/elements.csv` under `G0-HIS-*` with `unreconciled=0`.)*

### 4A. `VerticalHistoryScaffold.tsx` (`1` direct AST node)
| Loc | Tag / Type | Label (EN / FR / AR) | Visible / Disabled | Handler |
|---|---|---|---|---|
| `VerticalHistoryScaffold.tsx:202` | `BeadTabs` | `'Records'` / `'Registre'` / `'سجل العمليات'` \| `'Undos'` / `'Annulations'` / `'الإلغاءات'` | Always visible | `setSectionTab(next)`; if switching to `'history'` while `statusValue === 'annulations'`, resets `onStatusChange(statusOptions[0].value)` |

*(Toolbar search, status segmented filter, filter modal toggle, list/grid toggle, CSV export, sort, pin, and row click are delegated to `ScreenCollectionToolbar`, `UniversalDataCollection`, `KineticFilterModal`, and `KineticSlideOverInspector`.)*

### 4B. `EmbeddedUndoHistoryPanel.tsx` (`9` AST nodes)
| Loc | Tag / Type | Label (EN / FR / AR) | Visible / Disabled | Handler |
|---|---|---|---|---|
| `EmbeddedUndoHistoryPanel.tsx:162` | `button` | `'This module'` / `'Ce module'` / `'هذا القسم'` | When `!lockVerticalScope` | `setScopeMode('vertical')` |
| `EmbeddedUndoHistoryPanel.tsx:173` | `button` | `'Whole facility'` / `'Tout l\'établissement'` / `'كامل المؤسسة'` | When `!lockVerticalScope` | `setScopeMode('facility')` |
| `EmbeddedUndoHistoryPanel.tsx:189` | `button` | `'Clear log'` / `'Vider l\'historique'` / `'مسح السجل'` | When `entries.length > 0` | `clearHistory()` -> clears all undo entries for `(businessId, branchId)` |
| `EmbeddedUndoHistoryPanel.tsx:209` | `button` (×6 map) | `All`, `Create`, `Edit`, `Status`, `Delete`, `Bulk` (`OP_FILTERS`) | Always visible | `setOpFilter(op)` |
| `EmbeddedUndoHistoryPanel.tsx:233` | `input[type=text]` | Placeholder `'Filter undo entries...'` / `'Filtrer les annulations...'` / `'بحث في الإلغاءات...'` | Only when `externalSearchQuery === undefined` | `setEffectiveSearch(e.target.value)` |
| `EmbeddedUndoHistoryPanel.tsx:241` | `button` | `aria-label="Clear filter search"` (hardcoded EN) | Only when `!usesExternalSearch && effectiveSearch` | `setEffectiveSearch('')` |
| `EmbeddedUndoHistoryPanel.tsx:258` | `button` (×3 map) | `'All'`, `'Available'`, `'Undone'` (`STATUS_FILTERS`) | Always visible | `setStatusFilter(st)` |
| `EmbeddedUndoHistoryPanel.tsx:383` | `button` | `Undo` / `Annuler` / `تراجع` | Per entry where `entry.status !== 'undone'`; disabled while `busyId === entry.id` | `await undoById(entry.id)` (`triggerUndoById`) |
| `EmbeddedUndoHistoryPanel.tsx:404` | `button` | `Redo` / `Rétablir` / `إعادة` | Per entry where `entry.status === 'undone' && entry.canRedo && entry.redo`; disabled while `busyId === entry.id` | `await redoById(entry.id)` (`triggerRedoById`) |

---

## 5. Row and Bulk Actions
- **Records Tab:** Row hover fan (`getFanActions`), detail bar (`getDetailActions`), row click & pin (`UniversalDataCollection`). No built-in bulk selection bar unless supplied via callers (scaffold omits `bulkCustomActions`).
- **Undos Tab:** Single-row `Undo` or `Redo` button per entry (`EmbeddedUndoHistoryPanel.tsx:382-420`). Bulk rollback is represented as single coalesced `operationType: 'bulk'` entries produced via `runUndoBatch()` (`undoEngine.ts:453-509`). No manual multi-select checkboxes inside `EmbeddedUndoHistoryPanel`.

---

## 6. Detail Drawers and Inspectors
- **`KineticSlideOverInspector` (`VerticalHistoryScaffold.tsx:377-396`):** Opens when `selectedItem !== null`. Supports prev/next navigation across `items`, caller-defined `tabs`, and `renderBody(it, tab)`. `holdToDelete` is explicitly forced `false` (`L392`).
- **`EmbeddedUndoHistoryPanel`:** No slide-over inspector; renders full entry metadata inline.

---

## 7. Modals and Popups
- **`KineticFilterModal` (`VerticalHistoryScaffold.tsx:360-375`):** Opens when `isFilterModalOpen && !isAnnulationsTab` and `filterSections.length > 0`. Provides `onResetFilters`.
- **Undo / Redo Toasts (`undoEngine.ts:13-16,414-429,560-656`):**
  - Action registration toast: `UNDO_TOAST_DURATION_MS = 6000`ms (or `0`ms sticky while `syncStatus === 'saving'`), `hasUndo: true`.
  - Undo executed toast: `type: 'info'`, title `'Action undone'` / `'Action annulée'` / `'تم التراجع'`, duration `2500`ms.
  - Undo error toast: `type: 'error'`, title `'Undo failed'` / `"Échec de l'annulation"` / `'تعذر التراجع'`, duration `3500`ms.
  - Redo executed toast: `type: 'success'`, title `'Action reapplied'` / `'Action rétablie'` / `'تمت الإعادة'`, `hasUndo: true`, duration `6000`ms.

---

## 8. Print and Export
- **`VerticalHistoryScaffold.tsx:280`:** Forwards `onExportCsv` to `ScreenCollectionToolbar` `onExport` ONLY while `!isSettledAnnulationsTab` (disabled/hidden on Undos tab).
- **`EmbeddedUndoHistoryPanel`:** No export or print controls for the in-memory undo log.

---

## 9. States
- **Initial Skeleton / Loading (`VerticalHistoryScaffold.tsx:172-196`):** Uses `useSkeletonLoading`; renders `SkeletonCollectionScreen` (`kpiCount=3`) with `isOffline`, `isTimedOut`, and `onRetry={onRetrySync || retry}` when `items.length === 0` or `networkMode === 'force_skeleton'`.
- **Tab / View Switching (`L227-243,292-302`):** Renders `VerticalTabSkeleton` (`collection_table` or `collection_grid`) inside `TabTransitionPanel`.
- **Empty Undo Log (`EmbeddedUndoHistoryPanel.tsx:282-308`):** Renders `EmptyState` (`'No matching undo operations'`) with optional `'Reset filters'` primary action when `hasFiltersActive` is true (note: the empty-state reset button appears in `EmptyState` props rather than an inline JSX button; when external search is active, `setEffectiveSearch('')` forwards to `onExternalSearchChange`).

---

## 10. Role Differences
- `VerticalHistoryScaffold` and `EmbeddedUndoHistoryPanel` contain **zero** internal role checks; access is enforced purely by route/screen visibility in parent views (`canAccessRoute`) or `lockVerticalScope` prop (`StaffHistorySubView` locks scope to `'staff'`, `EmbeddedUndoHistoryPanel.tsx:79`).

---

## 11. Vocabulary
- **0 `t()` Calls (`CONFIRMED`):** Both components use inline `isAr ? ... : isEn ? ... : ...` ternaries (`l3()` helper) plus `undoEngine` helpers (`getVerticalDisplayName`, `getOperationDisplayName`, `getUndoButtonLabel`, `getRedoButtonLabel`).
- **Hardcoded String (`CONFIRMED`):** `EmbeddedUndoHistoryPanel.tsx:245` has `aria-label="Clear filter search"` hardcoded in English.
- **Settings Cross-Inclusion:** Even when `scopeMode === 'vertical'`, `EmbeddedUndoHistoryPanel.tsx:82` and `VerticalHistoryScaffold.tsx:159` include `entry.vertical === 'settings'` entries alongside the active vertical unless `vertical === 'staff'` or `lockVerticalScope` is true.

---

## 12. What Each Control Does

| Control | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `BeadTabs` (`Records` \| `Undos`) | UI state | `UI-ONLY` | `VerticalHistoryScaffold.tsx:204-210` |
| `This module` / `Whole facility` scope buttons | UI state | `UI-ONLY` | `EmbeddedUndoHistoryPanel.tsx:164,175` |
| `Clear log` button | Data change (in-memory log) | `LOCAL-ONLY` (clears volatile RAM `undoHistoryEntries`, no confirmation modal) | `EmbeddedUndoHistoryPanel.tsx:191`, `undoEngine.ts:690-701` |
| Op type & Status filter chips / Search input / Clear search | UI state | `UI-ONLY` | `EmbeddedUndoHistoryPanel.tsx:212,236,243,261` |
| Row `Undo` button | Data change | `REAL` / `LOCAL-ONLY` (executes captured `entry.undo()`, restores store slice & calls `syncCoordinator` / `restoreRow` depending on originating action; in-memory undo stack is lost on reload) | `EmbeddedUndoHistoryPanel.tsx:386-393`, `undoEngine.ts:539-602` |
| Row `Redo` button | Data change | `REAL` / `LOCAL-ONLY` (executes captured `entry.redo()`) | `EmbeddedUndoHistoryPanel.tsx:407-414`, `undoEngine.ts:604-660` |

---

## 13. Observations (Evaluation Only)
- **O-HIS-01 (Volatile In-Memory Undo Stack):** `undoHistoryEntries` in `src/services/undoEngine.ts:280` is stored strictly in a module-level JavaScript array with no `localStorage` or `IndexedDB` persistence (`CONFIRMED`). Refreshing the browser clears the entire Undo/Redo log across all modules and Staff History, while `Settings` Undo entries silently appear inside vertical History Undos tabs (`EmbeddedUndoHistoryPanel.tsx:82`).
- **O-HIS-02 (Instant Unconfirmed `Clear log` Button):** Clicking `'Clear log'` (`EmbeddedUndoHistoryPanel.tsx:189-198`) immediately invokes `clearUndoHistory(businessId, branchId)` (`undoEngine.ts:690-701`) without any confirmation dialog or hold gesture (`CONFIRMED`).
- **O-HIS-03 (Split Adoption Across Verticals):** 10 of 16 categories' History screens use `VerticalHistoryScaffold`, while older/bespoke verticals (`membership_session` `MembershipHistoryView`, `pos_inventory` `PosHistoryView`, etc.) maintain separate implementations (`CONFIRMED`: `grep` for `VerticalHistoryScaffold`).
