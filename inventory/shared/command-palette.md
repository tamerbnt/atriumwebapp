# Screen Sheet — Enterprise Command Palette (`Ctrl+K` / `⌘K`) (Group 0)

## 1. Header
- **Category:** Shared across all 16 business categories (`CONFIRMED`: `src/components/modals/CommandPaletteModal.tsx:119`)
- **Roles:** All authenticated roles (search corpus respects active category and store state via `runEnterpriseSearch` — `CONFIRMED`: `src/components/modals/CommandPaletteModal.tsx:100,119`)
- **Route / Screen Key:** Global overlay modal (`isOpen` state managed in root `App.tsx`, initial query optionally prefilled from TopBar `Seek`)
- **Files:**
  - `src/components/modals/CommandPaletteModal.tsx` (`488` lines; `5` interactive AST controls, `1` modal container)
  - `src/components/layout/SearchResultPrimitives.tsx` (`282` lines; shared icon/tone/highlight helpers)
- **How Reached:**
  - Keyboard shortcut `Ctrl+K` / `⌘K` (in `App.tsx`).
  - Pressing Enter / Search submit in TopBar `Seek` (`TopBar.tsx:1261-1264`).
  - Clicking `'View all results (N)'` footer button inside `TopBarSearchDropdown` (`TopBarSearchDropdown.tsx:480-498`).
- **What It Is For (1 line):** Full-width keyboard-first global search modal for jumping to quick actions, category screens, and matching live operational records.

---

## 2. Layout
Rendered inside `KineticModalShell` (`maxWidthClass="max-w-2xl"`, `alignment="top"`, `zIndexClass="z-[9995]"`, `scrimClassName="bg-black/60"`) (`CommandPaletteModal.tsx:227-485`):
1. **Kinetic Search Input Bar (`L248-322`):** Magnifier icon (scales while typing), full-width combobox input (`role="combobox"`), conditional Clear button (`X`), and Close `Esc` pill button.
2. **Grouped Results Scrollbox (`#command-palette-listbox`, `role="listbox"`, `L325-449`):** Sections rendered in order when non-empty:
   - `Recent` (`recents`, only when `deferredQuery.trim()` is empty)
   - `Quick Actions` (`actions`, max `12`)
   - `Screens` (`screens`, max `15`)
   - `Category Data` (`data`, max `30`)
3. **Footer Shortcut & Index Status Bar (`L452-483`):** Keyboard hints (`↑↓ Navigate`, `↵ Open`, `⇧↵ Quick Action`), conditional partial-indexing counter (`indexedCount / totalSourceCount`), and right-aligned total match count (`⌘ <totalMatches>`).

---

## 3. Data Shown
- **Search Results (`CommandPaletteModal.tsx:104-147`):** Runs `runEnterpriseSearch(getGlobalState(), deferredQuery, { maxPerGroup: { actions: 12, screens: 15, data: 30 } })` — reads live store state + local storage search index.
- **Reactivity (`L77-96`):** Subscribes to `subscribeAtriumStore`, `subscribeSearchIndexProgress`, window `'storage'`, and `'atrium:tasks-updated'` events (`bumpSearchStorageRevision()`).
- **Per-Row Display (`L351-443`):** Entity tone-colored icon tile, highlighted title (`HighlightText`), optional `metaBadge` pill, highlighted `subtitle`, and optional trailing action button with tooltip (`getTrailingActionTooltip`).
- **Footer Metrics (`L472-482`):** `results.isPartialIndex` ratio (`indexedCount / totalSourceCount`) and `results.totalMatches` count.

---

## 4. Controls
*(Reconciles `1:1` with `g0_chrome.json` `5` interactive nodes + `1` modal container)*

| Loc | Element Type | Label / Key | Visible / Disabled | Action / Handler |
|---|---|---|---|---|
| `CommandPaletteModal.tsx:227` | `KineticModalShell` (container) | `ariaLabel`: `'Command Palette'` / `'Palette de commandes'` / `'لوحة الأوامر'` | When `isOpen === true` | Backdrop click or `Esc` calls `onClose` |
| `CommandPaletteModal.tsx:264` | `input` (`role="combobox"`) | `t('cmd_palette_placeholder', language)` | Auto-focused 50ms after open | `onChange` updates `query`, resets `selectedIndex(0)`, sets `isBusy` pulse (`240ms`); `onFocus`/`onBlur` toggle header highlight |
| `CommandPaletteModal.tsx:288` | `button` (Clear `X`) | `'Clear query'` / `'Effacer la recherche'` / `'مسح البحث'` | Visible only when `query.length > 0` | Clears `query` and refocuses input |
| `CommandPaletteModal.tsx:306` | `button` (`Esc`) | `Esc` (`title`: `'Close (Esc)'` / `'Fermer (Esc)'` / `'إغلاق (Esc)'`) | Always visible | `onClick={onClose}` |
| `CommandPaletteModal.tsx:357` | `div` (`role="option"`) | Dynamic result row (`match.doc.title`, `metaBadge`, `subtitle`) | One per item in `sections` | `onMouseEnter` sets `selectedIndex(rowIndex)`; `onClick` executes `match.doc.primaryAction` |
| `CommandPaletteModal.tsx:423` | `button` (Trailing verb) | `getTrailingActionTooltip(match, language)` | Visible only when `match.doc.trailingAction` exists | `stopPropagation()` + executes `match.doc.trailingAction.action` |

- **Keyboard Shortcuts (`L195-221`):**
  - `ArrowDown` / `ArrowUp`: Cycles `selectedIndex` modulo `flatMatches.length` and scrolls row into view (`L154-158`).
  - `Enter`: Executes `primaryAction` on `flatMatches[selectedIndex]`.
  - `Shift+Enter`: Executes `trailingAction` (falls back to `primaryAction` if none).
  - `Escape`: Calls `onClose()`.
  - *Note:* `e.isComposing` guard prevents accidental navigation during IME composition (Arabic/French accents).

---

## 5. Row and Bulk Actions
- Primary click / `Enter` runs `executeSearchNavigationAction(match.doc.primaryAction, match.doc, { onOpenVoucherModal, onOpenMemberModal, onClose })` (`L160-178`).
- Trailing verb button / `Shift+Enter` runs `trailingAction` (`inspect`, `edit`, `sell`, `new_task`, `complete_task`, `print`, `run`) (`L180-190`). No bulk selection exists.

---

## 6. Detail Drawers and Inspectors
- None (selecting an inspectable record delegates to the destination screen/modal via `searchExecutor`).

---

## 7. Modals and Popups
- Uses `KineticModalShell` (`L227`) with `scrimClassName="bg-black/60"`.
- May trigger `VoucherModal` or `MemberModal` through `onOpenVoucherModal` / `onOpenMemberModal` callbacks passed from `App.tsx` (`L160-167`).

---

## 8. Print and Export
- None.

---

## 9. States
- **Empty / No Match State (`L330-333`):** Renders `t('cmd_palette_no_results', language)` + quoted query (`"${query}"`).
- **Closed Optimization (`L106-118`):** Returns zero-cost empty object without indexing when `isOpen === false`.
- **Re-open State Reset (`L68-75`):** Syncs `query` to `initialQuery || ''`, resets `selectedIndex` to `0`, clears busy flag, and focuses input.
- **Partial Indexing (`L472-476`):** Displays progressive indexed count while background indexer finishes large datasets.

---

## 10. Role Differences
- Visibility of screens, actions, and category entities inside `runEnterpriseSearch` follows the global state's active category and role permissions (`App.tsx` + `enterpriseSearchEngine`). The modal component itself has no explicit role checks.

---

## 11. Vocabulary
- **`t()` Keys (`2` unique, `0` missing locales):**
  - `cmd_palette_placeholder` (`Search commands, clients, orders... (Ctrl+K)` / `Rechercher une action, écran, client, commande... (Ctrl+K)` / `ابحث عن إجراء، عميل، طلب، فاتورة... (Ctrl+K)`)
  - `cmd_palette_no_results` (`No matching commands found` / `Aucune commande correspondante` / `لم يتم العثور على إجراءات مطابقة`)
- **Inline EN/FR/AR Ternaries:** Dialog `ariaLabel`, Clear/Close titles, footer hint labels (`Navigate`, `Open`, `Quick Action`), and `SearchResultPrimitives.tsx` group headers (`Recent`, `Quick Actions`, `Screens`, `Category Data`).
- **Hardcoded Text:** `Esc` badge text (`L318`) and `'Ctrl+K'` inside `cmd_palette_placeholder`.

---

## 12. What Each Control Does

| Control | Effect Type | Real Marker | Evidence |
|---|---|---|---|
| Search Input (`combobox`) | UI state | `UI-ONLY` | `CommandPaletteModal.tsx:276-283` (`setQuery`, triggers `useDeferredValue` search) |
| Clear Button | UI state | `UI-ONLY` | `CommandPaletteModal.tsx:290-293` (`setQuery('')`) |
| Close Button (`Esc`) / Modal Dismiss | UI state | `UI-ONLY` | `CommandPaletteModal.tsx:229,308` (`onClose`) |
| Result Option Row | Navigation / Action | `UI-ONLY` (or delegated write in `searchExecutor` e.g. task complete) | `CommandPaletteModal.tsx:169-178,367` (`executeSearchNavigationAction`) |
| Trailing Action Button | Navigation / Delegated action | `UI-ONLY` (or delegated action in `searchExecutor`) | `CommandPaletteModal.tsx:180-190,429` (`executeSearchNavigationAction`) |

---

## 13. Observations (Evaluation Only)
- **Visual Consistency Across Search Surfaces (`CONFIRMED`):** Shares `SearchResultPrimitives.tsx` (`HighlightText`, `getGroupHeaderMeta`, `getToneTileClasses`) with `TopBarSearchDropdown.tsx`, though `CommandPaletteModal.tsx:398-403` uses Tailwind utility badge classes (`bg-amber-500/14`, `bg-blue-500/12`) whereas `TopBarSearchDropdown.tsx:397-402` uses semantic CSS tokens (`--warn-bg`, `--info-bg`).
- **Screen-Reader Shortcut Hinting (`CONFIRMED`):** Footer displays `(Ctrl+K)` in `cmd_palette_placeholder` and `↑↓ / ↵ / ⇧↵` visually regardless of OS/mobile viewport (`⇧↵` hidden on `< sm`, `L466`).
