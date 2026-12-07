# Screen Sheet — Top Bar Header, Search Lens, Timer & Account Menu (Group 0)

## 1. Header
- **Category:** Shared across all 16 business categories (`CONFIRMED`: `src/components/layout/TopBar.tsx:303,615-1165`)
- **Roles:** All authenticated roles (account menu items `Settings` vs `Preferences`, `Tasks` footer link, and breadcrumb behavior adapt via `canAccessRoute` and active vertical role state — `CONFIRMED`: `src/components/layout/TopBar.tsx:328-330,1336,1479-1499`)
- **Route / Screen Key:** Persistent top application header inside authenticated `AppShell` (`CONFIRMED`: `src/components/layout/TopBar.tsx:1169-1555`)
- **Files:**
  - `src/components/layout/TopBar.tsx` (`1,559` lines; `14` interactive AST controls + `11`-item `Menu`)
  - `src/components/layout/TopBarSearchDropdown.tsx` (`517` lines; `3` interactive AST controls)
  - `src/components/layout/TaskDropdown.tsx` (`901` lines; `8` interactive AST controls)
  - `src/components/layout/SearchResultPrimitives.tsx` (`282` lines; shared icon/highlight/group helpers; `0` interactive controls)
- **How Reached:** Always rendered at the top of the workspace unless hidden by `isFocusMode` or collapsed (`toggleTopBarCollapsed` / `isTopBarAutoHide`).
- **What It Is For (1 line):** Persistent header housing responsive navigation breadcrumbs, freelance/scheduler stopwatch widget, live enterprise search bar with dropdown, Auto-ID hardware scanner trigger, personal task checklist popover, notification center trigger, and user account menu.

---

## 2. Layout
Three flex zones inside `<header data-guide-target="topbar-root">` (`TopBar.tsx:1169-1547`):
1. **Left Zone (`L1174-1190`):**
   - Mobile Drawer Toggle (`lg:hidden` hamburger button, `L1175`).
   - Interactive Breadcrumb Navigation (`nav[aria-label="Breadcrumb"]`, `L565-611`) — up to 3 segments (`Home` -> Role/Section -> Selected Member/Subscreen).
2. **Center Zone (`L1193`):**
   - `TopBarTimerWidget` (`L147-223`) — rendered when `!isProjectMilestone && (activeTimer.isRunning || isFreelance)`.
3. **Right Controls Zone (`L1196-1545`):**
   - Inline expanding `Seek` search pill (`L1200-1265`) paired with portaled `TopBarSearchDropdown` (`L1266-1280`).
   - Header Collapse chevron (`L1286-1295`, hidden `< sm`).
   - Universal Auto-ID Scanner button (`L1298-1313`).
   - Current User Tasks button (`L1317-1330`) with badge + portaled `TaskDropdown` (`L1332-1337`).
   - Notification Bell button (`L1342-1352`) with badge + portaled `NotificationDropdown` (`L1354-1357`).
   - Account Menu (`@atrium/core` `Menu`, `L1362-1542`) displaying avatar initial + first name + ChevronDown.

---

## 3. Data Shown
- **Breadcrumbs (`TopBar.tsx:615-1165`):** Resolves trail dynamically using `resolveSharedScreenMeta()` (`L848-1137`):
  - `project_milestone`: `Home` -> Active PM Role Label (clicking clears sub-screen / goes to role primary screen) -> Sub-screen (`pm_dir_projects`, etc.).
  - Member Inspection (`selectedMember !== null` on `members`/`registrations`): `Home` -> `members` label -> `selectedMember.fullName`.
  - Default: `Home` -> active screen label (`nav_*` keys, `terminology` overrides, or trilingual inline maps).
- **Stopwatch Widget (`TopBar.tsx:147-223`):** Displays status dot (`--ok-fg` pulse or `--atr-warn` paused), `formatDuration(activeTimer.elapsedSeconds)` tabular timer, and `activeTimer.clientName` (up to `120px` truncate).
- **Tasks Badge Count (`TopBar.tsx:367-397`):** `openUserTasksCount` (`0` hidden, `1..9`, `'9+'`) computed by `resolveUserCurrentTasks(...)` (`TaskDropdown.tsx:58-183`) combining personal assigned tasks + unassigned team pool tasks (`assignees.length === 0`) filtered by active `businessId` & `branchId`, excluding `cancelled`/`deleted`/`archived`. Reads `tasksService.loadWorkspace()` (seeds demo workspace if missing when `seedIfMissing: true`!).
- **Unread Notifications Badge Count (`TopBar.tsx:293,1344`):** `selectUnreadNotificationCountFromState` (`0` hidden, `1..9`, `'9+'`), reading `s.notifications`.
- **`TopBarSearchDropdown` Groups (`TopBarSearchDropdown.tsx:113-138`):** Live `runEnterpriseSearch(getGlobalState(), deferredQuery, { maxPerGroup: { actions: 4, screens: 5, data: 8 } })`:
  - Sections rendered in order: `Recent` (only when query empty), `Quick Actions`, `Screens`, `Category Data`.
  - Shows per-group count badge, matched substring highlight (`HighlightText`), `metaBadge` (tone-colored pill), `subtitle`, and footer indexing progress (`indexedCount / totalSourceCount`) + `'View all results (N)'`.
- **`TaskDropdown` Data (`TaskDropdown.tsx:299-363,587-861`):**
  - Header displays actor initial badge, `'Tasks · <firstName>'`, and counters (`'<openCount> remaining'` + optional `' · <doneTodayCount> done'`).
  - Task rows sort by `done` -> assigned to me -> `PRIORITY_WEIGHT` (`urgent:4, high:3, normal:2, low:1`) -> `dueAt`, stabilized in `stableOrderRef` while dropdown remains open so toggling checkboxes doesn't jump rows under cursor.
  - Row shows title, priority dot (`rose-500` / `--brand-accent` / `emerald-500` / `--text-3`), due chip (`Overdue` / `HH:MM` / `MM-DD` / `Today`), `'Pool'` badge if unassigned, and expandable checklist progress (`doneSteps / total`).

---

## 4. Controls

### 4A. `TopBar.tsx` Controls (`14` AST nodes + `11` Menu Items)
| Loc / ID | Element Type | Label / Key | Visible / Disabled | Action / Handler |
|---|---|---|---|---|
| `TopBar.tsx:162` | `button` | `topbar_tt_view_timer` (`formatDuration(elapsedSeconds)`) | When `!isProjectMilestone && activeTimer.isRunning` | `setScreen(isFreelance ? 'analytics' : 'scheduler')` |
| `TopBar.tsx:175` | `button` (Play) | `topbar_tt_resume_timer` | When `activeTimer.isRunning && activeTimer.isPaused` | `resumeTimer()` |
| `TopBar.tsx:186` | `button` (Pause) | `topbar_tt_pause_timer` | When `activeTimer.isRunning && !activeTimer.isPaused` | `pauseTimer()` |
| `TopBar.tsx:197` | `button` (Square) | `topbar_tt_stop_timer` | When `activeTimer.isRunning` | `stopTimer()` |
| `TopBar.tsx:210` | `button` (Clock) | `topbar_btn_start_timer` | When `!isProjectMilestone && isFreelance && !activeTimer.isRunning` | `setScreen('analytics')` (or `'scheduler'`) |
| `TopBar.tsx:596` | `button` (Breadcrumb segments) | `node.label` (`Home`, role label, or parent list) | When not last breadcrumb item | `node.onClick` (navigates back to Home / Role Root / clears `selectedMember(null)`) |
| `TopBar.tsx:1175` | `button` | `aria-label="Toggle mobile navigation menu"` | `lg:hidden` (viewports `< 1024px`) | `onToggleMobileMenu` |
| `TopBar.tsx:1200` | `Seek` | `'Search...'` / `'Rechercher...'` / `'بحث...'` | Only when `onOpenCommandPalette` prop provided | `onChange`, `onFocusChange` (opens `TopBarSearchDropdown`), `onArrowNavigate` (up/down), `onEnterKey` (primary or `Shift+Enter` trailing), `onEscapeKey`, `onSearch` (opens `CommandPaletteModal` with query) |
| `TopBar.tsx:1286` | `LiveIconButton` | `'Collapse'` / `'Réduire'` / `'طي الشريط'` (`aria-label`: `'Collapse header'`) | `hidden sm:inline-flex` | `toggleTopBarCollapsed()` |
| `TopBar.tsx:1298` | `LiveIconButton` | `'Universal Scanner (QR / Barcode / NFC / RFID)'` (`aria-label`: `'Open universal Auto-ID scanner'`) | Always | `setIsUniversalScannerOpen(true)` |
| `TopBar.tsx:1317` | `LiveIconButton` | `'Current tasks'` / `'Tâches en cours'` / `'المهام الحالية'` (`aria-label`: `'Open current tasks menu'`) | Always; shows `openUserTasksCount` badge | `toggleTasksMenu` |
| `TopBar.tsx:1342` | `LiveIconButton` | `'Notifications'` / `'الإشعارات'` (`aria-label`: `'Open notifications menu'`) | Always; shows `unreadNotificationCount` badge | `toggleNotifications` |
| `TopBar.tsx:1362` | `Menu` (`@atrium/core`) | `aria-label="Account menu"` | Always | `onOpenChange` closes other dropdowns |
| `TopBar.tsx:1511` | `LiveButton` (Menu trigger) | `` `Operator: ${currentUser.fullName} (${currentUser.role})` `` | Always | Opens Account `Menu` |

#### Account Menu Dropdown Items (`TopBar.tsx:1375-1509`)
1. `lock` — `'Switch Staff'` / `'Changer Agent'` / `'تبديل المستخدم'` (`'Quick PIN switch'`) -> `openFastSwitch()`
2. `lock_session` — `phase2_sec_lock_now` (`'Lock Session'`) / `phase2_sec_lock_now_desc` -> `atriumActions.lockActiveSession('manual_lock')`
3. `wizard` — `'Setup Wizard'` / `'Assistant Début'` / `'إعداد النشاط'` -> `openOnboarding()`
4. `voucher` — `'Redeem Key'` / `'Code Licence'` / `'تفعيل قسيمة'` -> `onOpenVoucherModal?.()`
5. `autohide` — `'Auto-hide'` / `'Pin Bar'` (`Masquage auto` / `Fixer barre` / `إخفاء تلقائي` / `إظهار الشريط`) -> `toggleTopBarAutoHide()`
6. `focus_mode` — `focus_mode_label` / `focus_mode_exit` (`· ⌘⇧F`) -> `setFocusMode(!isFocusMode)` + focuses `#main-content-scroll`
7. `fullscreen` — `'Fullscreen'` / `'Exit Full'` (`Plein écran` / `Réduire`) -> `document.documentElement.requestFullscreen()` / `exitFullscreen()`
8. `language-cycle` — `topbar_language_menu` (`FR -> EN -> AR`) -> `setLanguage(nextLang, false)`
9. `density-toggle` — `topbar_density_menu` (`Compact` / `Standard` / `Comfortable`) -> cycles `compact -> default -> comfortable -> compact`
10. `settings` OR `preferences` — `settings_title` (if `canOpenSettings`, `setScreen('settings')`) OR `nav_preferences` (if `canOpenPreferences`, `setScreen('preferences')`); both hidden if neither accessible
11. *(separator +)* `logout` (danger) — `'Sign Out'` / `'Déconnexion'` / `'خروج'` (subtitle `currentUser.email`) -> `logout()`

### 4B. `TopBarSearchDropdown.tsx` Controls (`3` AST nodes)
| Loc | Element Type | Label | Action / Handler |
|---|---|---|---|
| `TopBarSearchDropdown.tsx:359` | `div` (`role="option"`) | Match row (`title`, `metaBadge`, `subtitle`) | `onMouseEnter` highlights; `onClick` -> `executeSearchNavigationAction(match.doc.primaryAction)` |
| `TopBarSearchDropdown.tsx:422` | `button` | `getTrailingActionTooltip(match, language)` | Conditional when `match.doc.trailingAction` exists; runs secondary action (`inspect`, `edit`, `sell`, `new_task`, `complete_task`, `print`, `run`) |
| `TopBarSearchDropdown.tsx:480` | `button` | `'View all results (N)'` + `⌘K` | Visible when `onOpenCommandPalette` set; closes dropdown & opens `CommandPaletteModal(query)` |

### 4C. `TaskDropdown.tsx` Controls (`8` AST nodes)
| Loc | Element Type | Label | Action / Handler |
|---|---|---|---|
| `TaskDropdown.tsx:611` | `button` | `'All'` / `'Toutes'` / `'الكل'` | `playSelectionSound(); setFilterMode('all')` |
| `TaskDropdown.tsx:626` | `button` | `'Active'` / `'À faire'` / `'الحالية'` | `playSelectionSound(); setFilterMode('open')` |
| `TaskDropdown.tsx:695` | `div` (`role="button"`) | Task row (`task.title`, due chip, priority dot) | Click / `Enter` / `Space` toggles task `done` <-> `todo` (`tasksService.updateTaskStatus`) |
| `TaskDropdown.tsx:708` | `motion.span` (`role="checkbox"`) | Animated check icon inside task row | Visual/ARIA checkbox mirroring `isDone` (handled by parent `L695` row click) |
| `TaskDropdown.tsx:785` | `button` | `'Show checklist'` / `'Afficher les étapes'` / `'عرض الخطوات'` (`done/total`) | Only when `task.checklist.length > 0`; `toggleExpanded(task.id)` |
| `TaskDropdown.tsx:824` | `button` | `{step.label}` | Visible when task checklist expanded; `tasksService.toggleChecklistItem` + `atrium-task-updated` event |
| `TaskDropdown.tsx:866` | `button` | `'New task'` / `'Nouvelle tâche'` / `'مهمة جديدة'` | Closes dropdown + `openQuickTaskModal()` |
| `TaskDropdown.tsx:880` | `button` | `'All tasks'` / `'Toutes les tâches'` / `'كل المهام'` | Visible when `canOpenTasksScreen`; `setScreen('tasks')` + closes dropdown |

---

## 5. Row and Bulk Actions
- `TopBarSearchDropdown` rows (`L359,422`): Primary row click executes default navigation/action; trailing verb icon button (or `Shift+Enter`) executes secondary verb.
- `TaskDropdown` rows (`L695,785,824`): Toggle complete, expand nested checklist, toggle individual sub-step. No bulk actions.

---

## 6. Detail Drawers and Inspectors
- None.

---

## 7. Modals and Popups
- `TopBarSearchDropdown` (`L1266`) — portaled listbox (`data-atr-search-dropdown="true"`, max height `480px`), `ArrowUp/Down`, `Enter`, `Shift+Enter`, `Esc`.
- `TaskDropdown` (`L1332`) — portaled Framer Motion spring popover (`width: 396px`, `zIndex: 99999`), closes on outside `pointerdown` or `Escape`.
- `NotificationDropdown` (`L1354`) — see `inventory/shared/notifications.md`.
- Account `Menu` (`L1362`) — `@atrium/core` floating menu, closes on `Escape` or outside click.
- `UniversalCameraScannerModal` (`L1548-1553`) — mounted conditionally when `isUniversalScannerOpen` is true.

---

## 8. Print and Export
- None.

---

## 9. States
- **Empty `TaskDropdown` (`L647-669`):** Shows green success card `'All caught up for now'` / `'Aucune tâche en attente'` / `'لا توجد مهام حالية'`.
- **Empty `TopBarSearchDropdown` (`L320-335`):** Shows Search icon tile + `'No matching results'` + multilingual keyword hint.
- **Indexing (`L457-464`):** Footer shows `'Indexing X / Y...'` during chunked enterprise search index warmup.
- **Navigation auto-close (`L538-544`):** `activeScreen` change closes all popovers (`userMenuOpen`, `networkMenuOpen`, `notificationsOpen`, `tasksOpen`, `searchOpen`).
- **Focus mode (`L400-406`):** Force-closes all popovers when `isFocusMode` activates.

---

## 10. Role Differences
- `TopBar` checks `canOpenSettings` and `canOpenPreferences` (`L328-329`); lower-privilege roles lose the Settings menu item and fall back to `'Preferences'` (`L1479-1499`) or neither.
- `TaskDropdown` hides `'All tasks'` footer button when `!isTasksModuleEnabled(accountId)` or `!canAccessRoute(..., 'tasks')` (`L1336`, `TaskDropdown.tsx:879`).
- `TopBar` center stopwatch hides unconditionally on `project_milestone` (`L1193`), shows always for `freelance_solo`, and shows only when actively running for other categories (`L151`).
- Breadcrumbs branch by vertical (`L615-1165`) and active sub-role (`activePmRole`, etc.).

---

## 11. Vocabulary
- **Keys (`TopBar.tsx`):** `71` unique `t()` keys (`0` missing in `en`/`fr`/`ar`, e.g. `topbar_*`, `pm_role_*`, `pm_screen_*`, `nav_*`, `focus_mode_*`, `phase2_sec_lock_now*`).
- **Hardcoded Attributes (`CONFIRMED`):**
  - `TopBar.tsx:566`: `aria-label="Breadcrumb"` (EN only)
  - `TopBar.tsx:1182`: `aria-label="Toggle mobile navigation menu"` (EN only)
  - `TopBar.tsx:1294`: `aria-label="Collapse header"` (EN only, despite trilingual `title` on `L1293`)
  - `TopBar.tsx:1312`: `aria-label="Open universal Auto-ID scanner"` (EN only, despite trilingual `title` on `L1305`)
  - `TopBar.tsx:1327`: `aria-label="Open current tasks menu"` (EN only, `TaskDropdown.tsx:421` even matches that exact EN `aria-label` in its outside-click selector!)
  - `TopBar.tsx:1350`: `aria-label="Open notifications menu"` (EN only, `NotificationDropdown.tsx:74` also relies on matching that EN `aria-label`!)
  - `TopBar.tsx:1374`: `aria-label="Account menu"` (EN only)
- **Inline Ternaries:** `TopBarSearchDropdown.tsx`, `TaskDropdown.tsx` (`L()` helper), `SearchResultPrimitives.tsx`, and `TopBar.tsx` account menu use inline EN/FR/AR ternaries instead of locale JSON keys.

---

## 12. What Each Control Does

| Control | Effect Type | Real Marker | Evidence |
|---|---|---|---|
| Timer View / Open Button | Navigation | `UI-ONLY` | `TopBar.tsx:164,212` (`setScreen('analytics'\|'scheduler')`) |
| Timer Resume / Pause / Stop | Data change | `LOCAL-ONLY` (or `REAL` via store timer action — see store) | `TopBar.tsx:179,190,201` (`resumeTimer`, `pauseTimer`, `stopTimer`) |
| Breadcrumb Link | Navigation | `UI-ONLY` | `TopBar.tsx:601` (`setScreen` / `setActivePmSubScreen` / `selectMember(null)`) |
| Mobile Nav Toggle | UI state | `UI-ONLY` | `TopBar.tsx:1180` (`onToggleMobileMenu`) |
| Seek Input + Search Dropdown | Navigation / UI state | `UI-ONLY` | `TopBar.tsx:1200-1279`, `TopBarSearchDropdown.tsx:218,234` |
| Collapse Header Button | UI state | `LOCAL-ONLY` | `TopBar.tsx:1291` (`toggleTopBarCollapsed`) |
| Universal Scanner Button | UI state | `UI-ONLY` | `TopBar.tsx:1303` (`setIsUniversalScannerOpen(true)`) |
| Tasks Menu Toggle | UI state | `UI-ONLY` | `TopBar.tsx:1324` (`toggleTasksMenu`) |
| Task Filter (`All`/`Active`) & Checklist Expand | UI state | `UI-ONLY` | `TaskDropdown.tsx:614,629,788` |
| Task Checkbox & Sub-step Toggle | Data change | `PARTIAL` (`REAL` cache + Supabase queue in `tasksService`, scoped local event) | `TaskDropdown.tsx:454,476` (`tasksService.updateTaskStatus` / `toggleChecklistItem`) |
| Task Footer `New task` / `All tasks` | UI state / Navigation | `UI-ONLY` | `TaskDropdown.tsx:871,884` (`openQuickTaskModal` / `setScreen('tasks')`) |
| Notifications Menu Toggle | UI state | `UI-ONLY` | `TopBar.tsx:1348` (`toggleNotifications`) |
| Account Menu: Switch Staff / Lock / Wizard / Voucher / Focus / Fullscreen | UI state / Navigation | `UI-ONLY` | `TopBar.tsx:1381,1388,1395,1402,1425,1442` |
| Account Menu: Auto-hide / Language Cycle / Density Toggle | Data change | `LOCAL-ONLY` | `TopBar.tsx:1413,1457,1471` (`toggleTopBarAutoHide`, `setLanguage`, `setDensity`) |
| Account Menu: Settings / Preferences / Sign Out | Navigation / Data change | `LOCAL-ONLY` / `UI-ONLY` | `TopBar.tsx:1486,1496,1507` |

---

## 13. Observations (Evaluation Only)
- **Dead / Unused State & Handlers in `TopBar.tsx` (`CONFIRMED`):**
  - `networkMenuOpen`, `setNetworkMenuOpen` (`L335`), `networkMenuRef` (`L418`), `toggleNetworkMenu` (`L440`), `userButtonRef` (`L417`), `toggleUserMenu` (`L426`), `setNetworkMode` (`L96`), and `setSystemDefaultLanguage` (`L95`) are declared/imported and updated inside mutual-exclusion blocks (`L498,522,540,1208,1231,1242,1369`) but **no network switcher button or popover exists in the JSX**. Unused icon imports (`Cloud`, `CloudOff`, `Database`, `Radio`, `Laptop`, `TrendingUp`, `Award`, `BookOpen`, `Activity`, `Shield`, etc.) remain from an earlier cloud-mode control.
- **Outside-Click Coupling to Hardcoded EN `aria-label` (`CONFIRMED`):**
  - `TaskDropdown.tsx:421` (`!target.closest('button[aria-label="Open current tasks menu"]')`) and `NotificationDropdown.tsx:74` (`!target.closest('button[aria-label="Open notifications menu"]')`) depend on the hardcoded English `aria-label`s in `TopBar.tsx:1327,1350`; localizing those `aria-label` attributes without replacing the selector with refs/`data-testid` would break toggle-off behavior.
- **Hidden Demo Seeding Side Effect on Header Mount (`CONFIRMED` — `TopBar.tsx:370-382`):**
  - Computing the task badge counter on mount calls `resolveUserCurrentTasks(..., seedIfMissing: typeof window !== 'undefined')`, which invokes `tasksService.loadWorkspace(...)` with seeding enabled even if the user never opened the tasks menu.
- **Display Name Edge Case (`CONFIRMED` — `TopBar.tsx:1521`):**
  - Account menu button `aria-label` reads `` `Operator: ${currentUser.fullName} (${currentUser.role})` `` using `currentUser` even when switched into an `actingStaffSession` (whose first name and avatar are displayed at `L1525,1528,1532`).
- **Route Label Drift (`CONFIRMED`):**
  - `TopBar.tsx:969-1055` maintains an independent `switch (cat)` screen-name mapping that diverges in wording from `Sidebar.tsx` (e.g., `construction_contractor` `'finance'` mapped to `'Equipment'` in `TopBar.tsx:1042` while omitted in `chef_chantier` sidebar; `legal_accounting` `'members'` `'Clients'` in `TopBar` vs `'Mandates'` for `expert_comptable` in `Sidebar`).
