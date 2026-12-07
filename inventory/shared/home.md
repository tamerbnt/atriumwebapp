# Screen Sheet — Category Home / Reception Hall (`home`) (Group 0)

## 1. Header
- **Category:** Shared entry hub across all 16 business categories (`CONFIRMED`: `src/components/screens/home/CategoryHomeRouter.tsx:58-106`)
- **Roles:** All authenticated roles (specialized non-executive views for `staff` in Core 4, `operateur` in `manufacturing_production`, and dynamic role-adapted configs in `project_milestone`, `medical_clinic`, `auto_garage`, `real_estate`, `legal_accounting`, `logistics_delivery`, `construction_contractor`, `agriculture_farming` — `CONFIRMED`: `*HomeViews.tsx`, `homeLocalization.ts:105-207`)
- **Route / Screen Key:** `home` (always index `0` in `Sidebar.tsx:2347`, fallback landing screen)
- **Files:**
  - Router & Adapters: `src/components/screens/home/CategoryHomeRouter.tsx` (`107L`), `src/components/screens/home/homeActivityAdapters.ts` (`1,598L`)
  - Vertical Compositions (`0` interactive HTML nodes directly; all compose shared Home primitives): `CoreServiceHomeViews.tsx` (`1,835L`), `CoreBusinessHomeViews.tsx` (`1,823L`), `ClinicalWorkshopHomeViews.tsx` (`1,470L`), `FieldAdvisoryHomeViews.tsx` (`1,470L`)
  - Shared Primitives (`22` interactive AST nodes): `HomeShell.tsx` (`394L`), `HomeHeroRow.tsx` (`51L`), `HomeSetupPod.tsx` (`195L`), `HomeAnchorCard.tsx` (`144L`), `HomeKioskCard.tsx` (`137L`), `HomeOperationalRow.tsx` (`86L`), `HomePreviewCard.tsx` (`350L`), `HomeLiveHistoryPod.tsx` (`215L`), `HomeKineticEventRow.tsx` (`333L`), `homeLocalization.ts` (`277L`), `homeTypes.ts`
- **How Reached:** Default initial screen after sign-in (`activeScreen: 'home'`), clicking `Home` in Sidebar (`nav_home`), or clicking `Home` ancestor segment in TopBar Breadcrumb (`TopBar.tsx`).
- **What It Is For (1 line):** Role- and vertical-tailored morning briefing hub presenting today's pulse, quick module jump cards, live chronological activity feed, and executive workspace setup checklist.

---

## 2. Layout
Unified 5-row vertical stack inside `HomeShell` (`DashboardBentoFrame` with offline/sync status shell — `HomeShell.tsx:210-320`):
1. **Welcome Header (`HomeShell.tsx:222-314`):** Compass icon tile, time-of-day greeting + user first name, hall title + `Business · Branch · Role` subtitle, optional `extraHeaderActions`, `Quick actions` dropdown `Menu` (`+` chevron button), and primary `'Dashboard'` CTA (`home-open-dashboard-btn`).
2. **Row 1 — Hero & Priority Pod (`HomeHeroRow.tsx`, `home-row-hero`):** Two-column bento grid (per-category split `CATEGORY_HOME_RATIO`: `36_64`, `38_62`, `40_60`, `42_58`, `44_56`, `45_55`) containing:
   - Left: Dark obsidian **`HomeAnchorCard`** (`eyebrow`, localized uppercase date, condensed hero metric/headline, summary, and 3-column bottom KPI strip).
   - Right (`priorityChildren`): Operational **`HomePreviewCard`** (plus a **`HomeKioskCard`** in staff/operator kiosk variants: `membership_session:staff`, `appointment_service:staff`, `pos_inventory:staff`, `education_cohort:staff`, `manufacturing_production:operateur`).
3. **Row 2 — Operational Modules Pod (`HomeOperationalRow.tsx`, `home-row-operations`):** 6-column responsive bento grid (`getCardSpanClass`, `L17-37`) displaying up to 4 vertical **`HomePreviewCard`** module cards (up to 3 live rows each).
4. **Row 3 — Live Daily Historique Pod (`HomeLiveHistoryPod.tsx`, `home-row-historique`):** Real-time searchable and chip-filterable chronological stream of `HomeKineticEventRow` expandable rows built from store data by `homeActivityAdapters.ts`.
5. **Row 4 — Executive Setup Pod (`HomeSetupPod.tsx`, `home-setup-pod` / `home-row-setup`):** Visible **only to executives** (`isExecutiveRole(effectiveRole) && isExecutiveRole(currentUser.role)`). Renders either 5 clickable configuration tiles with progress bar (`X/5 (%)`), or compact green completion banner (`5/5`) until dismissed (`progress.isDismissed`).

---

## 3. Data Shown
- **Hero Pulse (`HomeAnchorCard.tsx`):** Shows today's headline KPI/status (e.g. revenue/active count/pipeline/occupancy) + `stats` up to 3 values; computed live inside each `*HomeView` from Zustand store slices (`members`, `sales`, `checkIns`, `appointments`, `projects`, `workOrders`, etc.). Uses `formatHomeHeroDate(language)` (`ar-DZ` / `fr-FR` / `en-US`).
- **Operational Preview Cards (`HomePreviewCard.tsx`):** Show module title, numeric `count`, subtitle, up to 3 live preview rows (`items.slice(0, 3)` with status dot color `positive | warning | danger | neutral`, `primary`, `secondary`, `trailing`), and footer `'View all'` count summary.
- **Kiosk Card (`HomeKioskCard.tsx`, non-executive staff/operator views):** Highlighted launch panel showing metric value/label, sparkline backdrop, up to 3 queue items, and primary launch CTA (e.g., Turnstile Kiosk / Stylist Queue / POS Terminal / Instructor Roll Call / Machine Station).
- **Live Daily Historique (`HomeLiveHistoryPod.tsx` + `homeActivityAdapters.ts`):**
  - Aggregates recent records per category (e.g., `buildMembershipHistorique`: check-ins, leads, sales, classes, expired renewals; `buildProjectMilestoneHistorique`: projects, BATs, print orders, field missions, attendance, expenses, payroll batches).
  - Sorted descending by `sortKey` (`sortRecent`).
  - Default displays `initialLimit = 8` items; expandable via `'Show all (N)'`.
- **Workspace Setup Checklist (`HomeSetupPod.tsx`):** Reads `selectHomeSetupProgressFromState(s, setupOverrides)` -> `5` vertical-tailored setup steps (`completedCount`, `totalCount`, `percent`, `isComplete`, `isDismissed`).

---

## 4. Controls
*(Reconciles `1:1` with `g0_home_primitives.json` `22` interactive AST controls across `src/components/common/home/*.tsx`)*

| Loc | File | Element Type | Label | Visible / Disabled | Action / Handler |
|---|---|---|---|---|---|
| `L270` | `HomeShell.tsx` | `Menu` (`@atrium/core`) | `strings.quickActions` | When `menuItems.length > 0` (`quickActions` + auto `'New Task'` if tasks enabled & accessible) | Executes selected `action.onClick()` or `openQuickTaskModalAction()` |
| `L275` | `HomeShell.tsx` | `AtriumButton` (outline) | `'Quick actions'` / `'Actions rapides'` / `'إجراءات سريعة'` | Menu trigger for `L270` | Opens quick actions dropdown |
| `L292` | `HomeShell.tsx` | `AtriumButton` (primary) | `'Dashboard'` / `'Tableau de bord'` / `'لوحة القيادة'` (or `dashboardLabel`) | When `dashboardTarget !== null` | `handleOpenDashboard` (`onNavigateDashboard?.()` or `setScreenAction(dashboardTarget)`) |
| `L134` | `HomeAnchorCard.tsx` | `button` | `{cardBody}` (entire hero obsidian card) | Rendered as `<button>` only when `targetScreen \|\| onNavigate`; plain `<div>` otherwise | `handleClick()` -> `onNavigate?.()` or `setScreenAction` + `setActivePmSubScreenAction` |
| `L117` | `HomeKioskCard.tsx` | `AtriumButton` (primary) | `{config.ctaLabel}` | Always on kiosk variant cards | `handleLaunch()` -> `config.onNavigate?.()` or `setScreenAction(config.targetScreen)` |
| `L114` | `HomePreviewCard.tsx` | `button` | Card header (icon, title, count, subtitle) | Always inside `HomePreviewCard` | `navigate()` -> `config.onNavigate` or `setScreenAction(targetScreen)` |
| `L151` | `HomePreviewCard.tsx` | `button` (north-east circle) | `'Open <title>'` / `'Ouvrir <title>'` / `'فتح <title>'` | Always inside `HomePreviewCard` header | `navigate()` |
| `L172` | `HomePreviewCard.tsx` | `button` (preview row item) | `{row.primary}` + optional `{row.secondary}` + `{row.trailing}` | Up to `3` rows when `config.items.length > 0` | `row.onClick?.()` else `navigate()` |
| *(L219)* | `HomePreviewCard.tsx` | *(EmptyState secondary CTA)* | `{config.emptyCtaLabel}` | When `config.items.length === 0` (card footer hidden) | `config.onEmptyAction \|\| navigate` |
| `L243` | `HomePreviewCard.tsx` | `button` (footer link) | `config.viewAllLabel \|\| strings.viewAll` | Hidden when `config.items.length === 0` | `navigate()` |
| `L293` | `HomePreviewCard.tsx` (`HomeCompactStrip`) | `button` (`home-strip-${id}`) | Horizontal compact card (`title`, `count`, `subtitle`, `statusText`) | Only when view uses `HomeCompactStrip` | `navigate()` |
| `L99` | `HomeLiveHistoryPod.tsx` | `input[type="search"]` | `'Search by name, ref or status…'` (`home-historique-search`) | Always | `setSearchQuery(e.target.value)` filters title, subtitle, statusLabel, categoryBadge, actorOrBranch |
| `L111` | `HomeLiveHistoryPod.tsx` | `AtriumButton` (outline) | `'Reset'` / `'Réinitialiser'` / `'إعادة ضبط'` | Visible only when `activeFilter !== 'all' \|\| searchQuery.trim().length > 0` | `resetFilters()` |
| `L132` | `HomeLiveHistoryPod.tsx` | `button[role="tab"]` | `{chip.label} {chip.count}` (`All` + category filters with count > 0) | Visible when `filterChips.length > 1` | `setActiveFilter(chip.id)` |
| *(L179)* | `HomeLiveHistoryPod.tsx` | *(EmptyState CTA)* | `'Clear filters'` / `'Effacer les filtres'` / `'مسح الفلاتر'` | When filtered events list is empty & filters active | `resetFilters()` |
| `L192` | `HomeLiveHistoryPod.tsx` | `AtriumButton` (outline) | `'Show all (N)'` / `'Show fewer'` | Visible when `filteredEvents.length > initialLimit` (`8`) | `setShowAll(prev => !prev)` |
| `L166` | `HomeKineticEventRow.tsx` | `div` (clickable row header) | Event summary (`title`, `categoryBadge`, `subtitle`, `status`, `metric`, `time`, `actor/branch`) | Per visible event | `onToggleExpand(event.id)` |
| `L229` | `HomeKineticEventRow.tsx` | `button` (hover action fan, up to `3`) | `{act.label}` | Hidden on `< sm`; revealed on row hover (`event.actions`) | `stopPropagation()` + `act.onClick()` |
| `L255` | `HomeKineticEventRow.tsx` | `button` (expand chevron) | `{event.title}` | Per visible event row | `stopPropagation()` + `onToggleExpand(event.id)` |
| `L312` | `HomeKineticEventRow.tsx` | `AtriumButton` (outline) | `event.ctaLabel \|\| 'Open'` | Inside expanded detail drawer when `hasNavigation` | `handleNavigate()` (`event.onNavigate` or `setScreenAction`) |
| `L79` | `HomeSetupPod.tsx` | `AtriumButton` (outline) | `'Edit in Settings'` / `'Modifier dans Paramètres'` / `'تعديل في الإعدادات'` | Executive only, when `progress.isComplete && !progress.isDismissed` | `openSettingsTabAction('business_fiscal')` |
| `L88` | `HomeSetupPod.tsx` | `AtriumButton` (ghost) | `'Dismiss'` / `'Masquer'` / `'إخفاء'` | Executive only, when `progress.isComplete && !progress.isDismissed` | `atriumActions.dismissSetupBanner()` |
| `L114` | `HomeSetupPod.tsx` | `AtriumButton` (outline) | `'Edit in Settings'` | Executive only, when `!progress.isComplete` | `openSettingsTabAction('business_fiscal')` |
| `L138` | `HomeSetupPod.tsx` | `button` (`home-setup-step-${step.id}`) | Step tile (`1..5`, badge `'Configured'`/`'Action needed'`, `title`, `description`, `actionLabel`) | Executive only, when `!progress.isComplete` | Runs `onStepAction?.(step.id)`; if not intercepted (`!== true`), `openSettingsTabAction(step.targetTab, step.targetSection ?? null)` |

---

## 5. Row and Bulk Actions
- `HomeKineticEventRow` supports expandable spring accordion drawer (`detailCols` 3-column summary + optional `notes` + navigation CTA) and up to 3 staggered hover fan buttons (`event.actions`, hidden on `< sm` mobile).
- No multi-row selection or bulk action bar.

---

## 6. Detail Drawers and Inspectors
- Inline row accordion inside `HomeKineticEventRow.tsx:277-326` driven by `Sp` spring (`TUNES.rowExpand`) with `320ms` unmount delay.

---

## 7. Modals and Popups
- `HomeShell` `Quick actions` dropdown (`Menu`, `L270`), plus delegated creation modals invoked via quick actions (e.g. `openQuickTaskModalAction`, `onAddMember`, etc., passed per vertical view).

---

## 8. Print and Export
- None on Home screen.

---

## 9. States
- **Offline / Syncing Banner:** Handled by outer `DashboardBentoFrame` (`HomeShell.tsx:210-217`) passing `isOffline={networkMode === 'offline'}`, `isSyncing`, `lastSyncedAt`, `onRetry={retryCloudSync}`.
- **Empty Module Cards (`HomePreviewCard.tsx:217-232`):** Renders animated `KineticEmptyStateMotion` + `EmptyState` with category-specific empty copy and navigation button; suppresses card footer.
- **Empty Historique (`HomeLiveHistoryPod.tsx:174-188`):** Compact `EmptyState` (`'No recorded activity matches your filter.'`) with `'Clear filters'` button when filtered.
- **Setup Complete (`HomeSetupPod.tsx:47-100`):** Collapses 5-tile pod into single green banner (`5/5`); persists dismissal via `dismissSetupBanner()`.

---

## 10. Role Differences
- **Setup Pod Gate (`HomeSetupPod.tsx:39-45`):** Completely hidden (`return null`) unless both `effectiveRole` and `currentUser` pass `isExecutiveRole(...)`.
- **Non-Executive Kiosk Cards:** Shown specifically in `CoreServiceHomeViews.tsx` (`staff` role in Membership, Appointment, POS, Education) and `ClinicalWorkshopHomeViews.tsx` (`operateur` role in Manufacturing).
- **Multi-Role Views:** `project_milestone`, `medical_clinic`, `auto_garage`, `real_estate`, `manufacturing_production`, `legal_accounting`, `logistics_delivery`, `construction_contractor`, and `agriculture_farming` swap cards, quick actions, dashboard target, and `homeActivityAdapters` filters per active role.

---

## 11. Vocabulary
- **`t()` Keys in Home Primitives:** `0` (`home` directory primitives use `homeLocalization.ts` `l3(language, fr, en, ar)` helper — `0` locale JSON key calls).
- **Incomplete Role Map (`CONFIRMED` — `homeLocalization.ts:105-207`):**
  - `getHomeRoleDisplayLabel` defines explicit labels for `membership_session`, `appointment_service`, `pos_inventory`, `education_cohort`, `project_milestone`, `auto_garage`, `real_estate`, `manufacturing_production`, `legal_accounting`, `logistics_delivery`, `construction_contractor`, and `agriculture_farming` — **but omits** `rental_booking`, `freelance_solo`, `trading_commercial`, and `medical_clinic`! All roles in those 4 categories fall back to generic `'Active Workspace'` / `'Espace Actif'` / `'مساحة العمل'`.

---

## 12. What Each Control Does

| Control | Effect Type | Real Marker | Evidence |
|---|---|---|---|
| Quick Actions `Menu` Item | Navigation / UI state (depends on action) | `UI-ONLY` | `HomeShell.tsx:167-198` (`onSelect` / `openQuickTaskModalAction`) |
| `Dashboard` CTA Button | Navigation | `UI-ONLY` | `HomeShell.tsx:200-206,295` (`setScreenAction('dashboard')` or vertical override) |
| `HomeAnchorCard` | Navigation | `UI-ONLY` | `HomeAnchorCard.tsx:44-55` (`setScreenAction` + `setActivePmSubScreenAction`) |
| `HomeKioskCard` Launch CTA | Navigation | `UI-ONLY` | `HomeKioskCard.tsx:16-22,120` (`setScreenAction`) |
| `HomePreviewCard` Header / Arrow / View All / Row / Compact Strip | Navigation | `UI-ONLY` | `HomePreviewCard.tsx:90-99,177-183,281-290` (`setScreenAction` / `row.onClick`) |
| `HomeLiveHistoryPod` Search / Chip Tabs / Reset / Show All | UI state | `UI-ONLY` | `HomeLiveHistoryPod.tsx:102,114,138,195` |
| `HomeKineticEventRow` Expand / Hover Fan / Open CTA | UI state / Navigation | `UI-ONLY` | `HomeKineticEventRow.tsx:129-140,167,233,258,315` |
| `HomeSetupPod` Step Tile / `Edit in Settings` | Navigation | `UI-ONLY` | `HomeSetupPod.tsx:82,117,145-150` (`openSettingsTabAction`) |
| `HomeSetupPod` `Dismiss` Banner | Data change | `LOCAL-ONLY` (or store persisted) | `HomeSetupPod.tsx:91` (`atriumActions.dismissSetupBanner()`) |

---

## 13. Observations (Evaluation Only)
- **Missing Role Subtitles on 4 Categories (`CONFLICT` — `homeLocalization.ts:105-207`):** Although `medical_clinic`, `rental_booking`, `freelance_solo`, and `trading_commercial` pass role keys via `HomeShell`, `getHomeRoleDisplayLabel` contains zero `switch` cases for any of those 4 categories, displaying generic `'Active Workspace'` in the header subtitle for doctors, nurses, solo freelancers, rental managers, and B2B traders.
- **Role-Aware Filter Divergence in `homeActivityAdapters.ts` (`CONFIRMED`):** Some adapters filter sensitive revenue events for staff roles (e.g., `buildMembershipHistorique` hides `'sale'` for `'staff'`; `buildEducationHistorique` hides `'tuition'` for `'staff'`; `buildGarageHistorique` hides `'billing'` for `'mecanicien'`/`'magasinier'`), whereas others (such as `buildVenueHistorique` deposits or `buildTradingHistorique` financials) include all financial events without role filtering.
- **Synthetic Sort Keys (`CONFIRMED` — `homeActivityAdapters.ts:196,327,348,499,516,820,859`):** Several adapters use static prefix strings like `'2026-99-parked'`, `'2026-00-stock'`, `'2026-05-bat'` as `sortKey` values instead of actual ISO timestamps, so chronological ordering in the `'All'` feed groups items artificially by hardcoded priority rather than actual occurrence time.
- **No Unhandled Keyboard Activation on Clickable `div` (`CONFIRMED` — `HomeKineticEventRow.tsx:166-169`):** Clicking the outer row `<div>` expands the drawer, whereas keyboard users must tab specifically to the small expand chevron `<button>` (`L255`) because the outer `<div>` has no `tabIndex` or `onKeyDown`.
