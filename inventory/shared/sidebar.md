# Screen Sheet — Sidebar Navigation Rail & Workspace Switcher (Group 0)

## 1. Header
- **Category:** Shared across all 16 business categories (`CONFIRMED`: `src/components/layout/Sidebar.tsx:141,260-2350`)
- **Roles:** All authenticated roles (items filtered dynamically by `canAccessRoute` and vertical-specific role state — `CONFIRMED`: `src/components/layout/Sidebar.tsx:2467`)
- **Route / Screen Key:** Persistent chrome overlay/rail inside authenticated `AppShell` (`CONFIRMED`: `src/components/layout/Sidebar.tsx:2939-2972`)
- **Files:**
  - `src/components/layout/Sidebar.tsx` (`SidebarInner`, 3,307 lines; `13` interactive AST controls)
  - `src/components/layout/SidebarMembershipCard.tsx` (`138` lines; `1` interactive AST control)
  - `src/atrium/components/Shell/Sidebar.tsx` (`AtriumSidebar` UI shell primitive, `442` lines; provides brand pin toggle, edge pin button, dynamic nav button list)
- **How Reached:** Always mounted on desktop (`lg:static`); toggled via TopBar mobile hamburger button on viewports `< 1024px` (`TopBar.tsx:1180`, `isOpenMobile`) and hidden (`pointer-events-none`) in `isFocusMode` (`Sidebar.tsx:2956`).
- **What It Is For (1 line):** Primary category/role screen navigation rail with live pending badges, subscription tier card, and multi-business/multi-branch workspace switcher.

---

## 2. Layout
Regions rendered in order inside `Sidebar.tsx` + `AtriumSidebar` (`Sidebar.tsx:2942-3302`, `src/atrium/components/Shell/Sidebar.tsx:306-432`):
1. **Mobile Backdrop Scrim** (`Sidebar.tsx:2942-2947`) — full-viewport dark blurred scrim on mobile (`lg:hidden`) when `isOpenMobile && !isFocusMode`.
2. **Rail Header (`brandRow`)** (`src/atrium/components/Shell/Sidebar.tsx:326-343`, `Sidebar.tsx:2713-2716`) — `AtriumLogo` mark + `ATRIUM` wordmark clickable to toggle persistent pinned width.
3. **Grouped Navigation List (`<ul data-sb-list>`)** (`Sidebar.tsx:2469-2589,2687-2711`, `src/atrium/components/Shell/Sidebar.tsx:345-410`) — sliding hover pill (`magneticHl`), spring active indicator (`activeBlob`), up to 4 uppercase group headers (`PRINCIPAL`, context operations label, `GESTION`, `SYSTÈME`), or compact 2-group layout when visible items `<= 4` (`L2551`).
4. **Rail Edge Pin Toggle** (`src/atrium/components/Shell/Sidebar.tsx:421-431`) — circular chevron on rail border to pin/unpin width.
5. **Footer Slot (`footerContent`)** (`Sidebar.tsx:2845-2898`):
   - **Subscription Membership Card** (`SidebarMembershipCard.tsx:64-134`) — orbital artwork card showing current tier, headline, and quota/days subtitle.
   - **Business & Branch Switcher Trigger Button** (`Sidebar.tsx:2849-2896`) — displays active business brand tile, name, active branch label, and `ChevronUp`.
6. **Workspace & Branch Switcher Popover (`LivePopoverPanel`)** (`Sidebar.tsx:2974-3301`) — portaled popover (`width={324}`, `placement="top-start"`) listing active businesses, nested branch trees (when `bizBranches.length > 1`), per-item Edit/Archive icon buttons, `Add branch`, `Add business`, `Restore archived`, and `Manage branches`.

---

## 3. Data Shown
- **Unread / Pending Nav Item Badges** (`Sidebar.tsx:2624-2710`) — hidden when `0`; integer badge on matching `item.id`:
  - `tasks`: `tasksService.getOpenTaskCount({ businessId, branchId, category })` (`L2625-2632`) — reads local tasks cache/workspace (when `isTasksModuleEnabled(accountId)`).
  - `members`: `(members where status === 'Pending').length + (!hasRegistrationsItem ? (leads where status === 'Pending').length : 0)` (`L2633-2646`) — reads store state.
  - `registrations`: `(leads where status === 'Pending').length + (category === 'pos_inventory' ? parkedOrders.length : 0)` (`L2647-2648`) — reads store state.
  - `scheduler`: `(appointments where status === 'Booked').length` only when `category === 'appointment_service' || category === 'medical_clinic'` (`L2649-2652`) — reads store state.
- **First-Run Mission Dots** (`Sidebar.tsx:2673-2684,2707`) — `guideController.getPendingNavIds()` (`missionPending`), computed from onboarding guide store.
- **Membership Card Telemetry** (`SidebarMembershipCard.tsx:39-52`) — `resolveMembershipUpgradeContext(...)` computes `sidebarKicker`, `headlinePrefix`, `headlineAccentWord`, `sidebarSubtitle`, `accentHex`, `haloPalette`, `isExpiredOrGrace` from `subscription`, `businesses`, `branches`, `devices`, `staff`.
- **Switcher Header & List** (`Sidebar.tsx:2718-2726,2776-2785,2993-3223`):
  - Active business `displayName || name` and branch `name` (fallback `'Main Branch'` / `'Siège Principal'` / `'المقر الرئيسي'`).
  - Active businesses filtered by `getActiveBusinesses(businesses)`; per-business branches filtered by `getActiveBranches(branches, biz.id)`. Single-branch businesses display branch name/address inline; multi-branch businesses display `"${count} branches"` plus indented branch list showing `br.name · br.code` and `br.address`.
  - Archived count badge inside `"Restore archived (${archivedSwitcherCount})"` computed from `getArchivedBusinesses(businesses).length + getArchivedBranches(branches).length`.

---

## 4. Controls
*(Every interactive node from `g0_chrome.json` plus `AtriumSidebar` internal controls)*

| ID / Loc | Element Type | Label / Key | Visible / Disabled Conditions | Action / Handler |
|---|---|---|---|---|
| `src/atrium/components/Shell/Sidebar.tsx:328` | `button` (`s.brand`) | `ATRIUM` + logo (`aria-label`: Collapse/Expand sidebar) | Always visible when `brand` prop set | `handleBrandClick` -> `togglePin()` (`onOpenChange` + `ShellContext`) |
| `src/atrium/components/Shell/Sidebar.tsx:376` | `button[]` (`s.item`) | Dynamic per category/role (all 16 verticals in `Sidebar.tsx:216-2344`) | Filtered by `canAccessRoute(category, permState, item.id)` (`L2467`) | `onSelect(id)` -> `preloadScreen`, `onCloseMobile?.()`, `setScreen(target)`, `guideController.maybeStartMissionForNav` |
| `src/atrium/components/Shell/Sidebar.tsx:421` | `button` (`s.edge`) | Chevron (`aria-label`: Collapse/Expand sidebar) | Always visible | `togglePin()` (`L262`) |
| `SidebarMembershipCard.tsx:69` | `button` (`data-membership-card`) | `${ctx.sidebarTitle} · ${ctx.sidebarSubtitle}` | Always visible in rail footer | `handleClick()` -> `onOpenUpgrade?.()` or `openDesktopUpgradeModalAction(ctx.bottleneckReason)` |
| `Sidebar.tsx:2849` | `button` (`clientSwitcherRef`) | `${clientBrandName} · ${clientBranchLabel}` | Always visible in rail footer | `onClick={() => setClientMenuOpen(prev => !prev)}` |
| `Sidebar.tsx:2943` | `div` (backdrop) | Mobile drawer scrim (`aria-label` missing) | Visible when `isOpenMobile && !isFocusMode` (`lg:hidden`) | `onClick={onCloseMobile}` |
| `Sidebar.tsx:2974` | `LivePopoverPanel` | `'Your businesses & branches'` / `'Vos commerces et succursales'` / `'المنشآت والفروع'` | Open when `clientMenuOpen === true` | `onRequestClose={() => setClientMenuOpen(false)}` |
| `Sidebar.tsx:3011` | `button` (`role="menuitemradio"`) | Business row (`bizName`, `branchSubtitle`) | One per entry in `activeSwitcherBusinesses` | Switches active business (`requestFacilitySwitch` to single branch, `isMainBranch`, or index 0) or closes menu if unchanged |
| `Sidebar.tsx:3061` | `button` (icon `Edit3`) | `'Edit business'` / `'Modifier l’établissement'` / `'تعديل المنشأة'` | Visible only when `isExecutiveOwner` (`L3059`) | Closes switcher + `openTenantLifecycleModal({ mode: 'edit_business', businessId: biz.id })` |
| `Sidebar.tsx:3073` | `button` (icon `Archive`) | `'Archive or delete'` / `'Archiver ou supprimer'` / `'أرشفة أو حذف المنشأة'` | Visible only when `isExecutiveOwner` (`L3059`) | Closes switcher + `openTenantLifecycleModal({ mode: 'delete_or_archive', entityType: 'business', businessId: biz.id })` |
| `Sidebar.tsx:3099` | `button` (`role="menuitemradio"`) | Branch row (`br.name · br.code`, `br.address`) | Rendered only when `bizBranches.length > 1` (`L3093`) | Calls `requestFacilitySwitch({ businessId: biz.id, branchId: br.id, source: 'global' })` and closes switcher |
| `Sidebar.tsx:3151` | `button` (icon `Edit3`) | `'Edit branch'` / `'Modifier la succursale'` / `'تعديل الفرع'` | Visible when `bizBranches.length > 1 && isExecutiveOwner` | Closes switcher + `openTenantLifecycleModal({ mode: 'edit_branch', businessId: biz.id, branchId: br.id })` |
| `Sidebar.tsx:3167` | `button` (icon `Archive`) | `'Archive branch'` / `'Archiver la succursale'` / `'أرشفة أو حذف الفرع'` | Visible when `bizBranches.length > 1 && isExecutiveOwner` | Closes switcher + `openTenantLifecycleModal({ mode: 'delete_or_archive', entityType: 'branch', businessId: biz.id, branchId: br.id })` |
| `Sidebar.tsx:3194` | `button` (`role="menuitem"`) | `'Add branch'` / `'Ajouter une succursale'` / `'إضافة فرع'` | Visible per business when `isExecutiveOwner` | Closes switcher + `openTenantLifecycleModal({ mode: 'create_branch', businessId: biz.id })` |
| `Sidebar.tsx:3228` | `button` (`role="menuitem"`) | `'Add business'` / `'Ajouter un commerce'` / `'إضافة منشأة'` | Visible at bottom when `isExecutiveOwner` | Closes switcher + `openTenantLifecycleModal({ mode: 'create_business' })` |
| `Sidebar.tsx:3253` | `button` (`role="menuitem"`) | `'Restore archived (N)'` / `'Archives (N)'` / `'الأرشيف (N)'` | Visible when `isExecutiveOwner && archivedSwitcherCount > 0` | Closes switcher + `openTenantLifecycleModal({ mode: 'restore_archived' })` |
| `Sidebar.tsx:3278` | `button` (`role="menuitem"`) | `'Manage branches'` / `'Gérer les succursales'` / `'إدارة الفروع'` | Visible when `canOpenBusinessSettings` (`canAccessRoute(..., 'settings')`) | Closes switcher + `openSettingsTab('branches_devices')` |

### Category Navigation Composition Summary (16 Categories — Verified `Sidebar.tsx:216-2344, 2381-2467`)
- **Universal prepends:** `home` (`t('nav_home')`) inserted at index `0` (`L2347`).
- **Universal tail injections (before `settings`):**
  - `staff` (`Staff`/`Équipe`/`الفريق`) when `category !== 'project_milestone' && canAccessStaffScreen(category, effectiveRole)` (`L2381`).
  - `tasks` (`t('nav_tasks')`) when `isTasksModuleEnabled(accountId) && canAccessRoute(..., 'tasks')` (`L2400`).
  - `website` (`t('nav_website')` or scoped `'Website · Signups'`) when `isWebsitesModuleEnabled(accountId) && canAccessRoute(..., 'website')` (`L2420`).
  - `bi_reports` (`t('phase2_bi_nav')`) when `isPhase2_5Enabled() && canAccessRoute(..., 'bi_reports')` (`L2448`).
- **Keyboard shortcuts:** `Escape` collapses/unpins `AtriumSidebar` (`src/atrium/components/Shell/Sidebar.tsx:184-201`).

---

## 5. Row and Bulk Actions
- Each business row in the workspace switcher contains nested inline icon buttons (`Edit business`, `Archive or delete`) on hover/display (`Sidebar.tsx:3060-3090`).
- Each multi-branch sub-row contains inline icon buttons (`Edit branch`, `Archive branch`) (`Sidebar.tsx:3150-3185`). No bulk bar exists.

---

## 6. Detail Drawers and Inspectors
- None.

---

## 7. Modals and Popups
- Opens **`LivePopoverPanel`** (`Sidebar.tsx:2974-3301`) anchored to `clientSwitcherRef.current`.
- Delegates lifecycle modals via `openTenantLifecycleModal(...)`: modes `create_business`, `edit_business`, `create_branch`, `edit_branch`, `delete_or_archive`, `restore_archived` (rendered in root `App.tsx` via `TenantLifecycleModal`).
- `SidebarMembershipCard` delegates to `DesktopUpgradeModal` via `openDesktopUpgradeModalAction` (or `onOpenUpgrade` prop).

---

## 8. Print and Export
- None.

---

## 9. States
- **Focus mode (`isFocusMode`):** Rail collapses off-interaction (`pointer-events-none`, `L2956`) and hover expansion is blocked (`src/atrium/components/Shell/Sidebar.tsx:215`).
- **Hover overlay:** 120ms hover enter delay, 200ms leave delay, locked open (`holdOpen={clientMenuOpen || guideWantsSidebarOpen}`, `L2968`) while switcher popover or onboarding guide targets sidebar.
- **Loading / Idle Preloading:** Preloads category screen chunks via `requestIdleCallback` or 150ms `setTimeout` (`L2591-2605`) and per-item chunk on hover/pointerdown (`L2619`).
- **Long list:** Switcher popover constrains vertical height (`max-h-[75vh] overflow-y-auto`, `L2980`). Nav list scrolls inside rail container.

---

## 10. Role Differences
- **Executive Owner (`isExecutiveOwner === true`, `L2728-2752`):** Sees `Edit business`, `Archive or delete` business, `Edit branch`, `Archive branch`, `Add branch`, `Add business`, and `Restore archived (N)` inside switcher (`L3059,3149,3192,3227,3252`).
- **Non-Executive Roles:** Switcher becomes read-only selector of accessible businesses/branches (`Manage branches` still shown if `canAccessRoute(..., 'settings')`, `L2786-2815,3277`).
- **Navigation Items by Category Role:**
  - `project_milestone`: 6 distinct role branches (`direction`, `chef_projet`, `crea`, `superviseur`, `rh`, `compta`) (`L217-461`), plus non-print trade overrides (`isNonPrintProjectPreset(currentBusiness)` checks `'consulting'` -> renames labels/icons such as `Deliverables`, `Reports`).
  - Other 15 categories construct explicit base lists filtered afterwards by `canAccessRoute` (`L2467`), plus role overrides (e.g., `construction_contractor` swaps menu for `chef_chantier`/`macon_ouvrier`, `auto_garage` builds specific submenus for `mecanicien_chef` vs `comptable`, `legal_accounting` branches on `collaborateur`/`stagiaire`, etc.).

---

## 11. Vocabulary
- Mixed translation sources (`CONFIRMED`):
  - `t()` keys (`42` unique keys in `Sidebar.tsx`, `0` missing locales across `en/fr/ar`, e.g. `nav_home`, `nav_history`, `nav_settings`, `nav_pm_*`, `nav_tasks`, `nav_website`, `phase2_bi_nav`).
  - Heavy use of `terminology.*` store overrides (over ~50 navigation items substitute `terminology.members`, `terminology.shop`, `terminology.scheduler`, `terminology.finance`, `terminology.staff`).
  - Inline trilingual ternaries (`language === 'ar' ? ... : language === 'fr' ? ... : ...`) for `Staff`, `Workspace` switcher items (`L2981-3297`), group labels (`PRINCIPAL`, `GESTION`, `SYSTÈME`), and several category nav items (`L463-2344`).
  - Hardcoded aria-label / fallback English inside `AtriumSidebar` (`src/atrium/components/Shell/Sidebar.tsx:66,333,427`: `'Main navigation'`, `'Collapse sidebar'`, `'Expand sidebar'`).

---

## 12. What Each Control Does

| Control | Effect Type | Real Marker | Evidence |
|---|---|---|---|
| Brand Logo Pin Button | UI state | `UI-ONLY` | `src/atrium/components/Shell/Sidebar.tsx:276-282,328` (toggles rail `pinned` width / `ShellContext`) |
| Edge Pin Chevron | UI state | `UI-ONLY` | `src/atrium/components/Shell/Sidebar.tsx:262-274,421` |
| Navigation Menu Items (`onSelect`) | Navigation | `UI-ONLY` | `Sidebar.tsx:2607-2617` (`setScreen(target)` updates `activeScreen` in store + triggers guide check) |
| Mobile Backdrop Click | UI state | `UI-ONLY` | `Sidebar.tsx:2945` (`onCloseMobile`) |
| `SidebarMembershipCard` Button | Navigation / UI state | `UI-ONLY` | `SidebarMembershipCard.tsx:56-62` (`openDesktopUpgradeModalAction`) |
| Switcher Trigger Button | UI state | `UI-ONLY` | `Sidebar.tsx:2855` (`setClientMenuOpen`) |
| Switch Business Row | Data change (context switch) | `LOCAL-ONLY` (or confirmed dialog) | `Sidebar.tsx:3029-3034` (`requestFacilitySwitch` updates active business/branch in store or opens `WorkspaceSwitchConfirmModal`) |
| Switch Branch Row | Data change (context switch) | `LOCAL-ONLY` (or confirmed dialog) | `Sidebar.tsx:3110-3115` (`requestFacilitySwitch`) |
| Edit Business / Branch / Archive / Create / Restore Buttons | UI state (opens lifecycle modal) | `UI-ONLY` | `Sidebar.tsx:3067,3079,3157,3173,3201,3235,3260` (`openTenantLifecycleModal`) |
| `Manage branches` Button | Navigation | `UI-ONLY` | `Sidebar.tsx:3285` (`openSettingsTab('branches_devices')`) |

---

## 13. Observations (Evaluation Only)
- **Bug / Key Mismatch in `OPS_GROUP_LABELS` (`CONFLICT` — `Sidebar.tsx:2509-2535`):** `OPS_GROUP_LABELS` defines keys `'membership_club'`, `'contractor_project'`, and `'agri_farm'`, whereas `normalizeBusinessCategory()` (`staffRules.ts`) produces canonical IDs `'membership_session'`, `'construction_contractor'`, and `'agriculture_farming'`. Because `construction_contractor` and `agriculture_farming` do not match any key in `OPS_GROUP_LABELS`, line `2535` falls back to `OPS_GROUP_LABELS.membership_session` — rendering **`CLUB` / `النادي`** as the section group heading in Construction Contractor and Agriculture & Farming! Notice `'membership_session'` matches only because it is both explicitly mapped and the fallback.
- **Role/Nav Parity Drift Across Categories (`CONFIRMED` — `Sidebar.tsx` vs `TopBar.tsx`):**
  - `construction_contractor` `chef_chantier` nav list (`Sidebar.tsx:2003-2029`) omits `'finance'`, whereas `TopBar.tsx:1042-1046` maps `'finance'` for `construction_contractor` to `'Equipment'`.
  - `Sidebar.tsx:1887` (`trading_commercial`) labels `'members'` via inline `'Directory'` / `'Contacts'`, while `TopBar.tsx:969` uses `t('nav_trading_directory')`.
  - `Sidebar.tsx:1615` (`legal_accounting` `expert_comptable`) labels `'members'` `'Mandates'` / `'Mandats Clients'`, while `TopBar.tsx:1012` labels `'members'` in `legal_accounting` as `'Clients'` (`'Clients & Dossiers'`).
  - Duplicate nav builders: `Sidebar.tsx:113` accepts `onOpenVoucherModal` prop which is never read inside `SidebarInner`.
- **Accessibility / Mixed Locales (`CONFIRMED`):**
  - Mobile backdrop scrim (`Sidebar.tsx:2943`) is a clickable `<div>` with no keyboard handler or ARIA label.
  - `AtriumSidebar` (`src/atrium/components/Shell/Sidebar.tsx:333,427`) hardcodes English `aria-label` strings (`'Collapse sidebar'`, `'Expand sidebar'`) regardless of active language (`fr`/`ar`).
  - Badge counts in `Sidebar.tsx:2633-2652` read from `leads`, `members`, `appointments`, `parkedOrders` synchronously across re-renders rather than branch-filtering `parkedOrders` (unlike `tasksService.getOpenTaskCount`).
