# Screen Sheet — `membership_session`: Home (`home`)

## 1. Header
- **Category:** `membership_session` (`CONFIRMED`: `src/components/screens/home/CoreServiceHomeViews.tsx:78-622`).
- **Roles:** All `7` category roles in `roleCatalog.ts:202-307` (`owner`, `front_desk`, `coach`, `club_manager`, `cashier_shop`, `branch_manager`, `hq_auditor`) (`CONFIRMED`). Store legacy union also allows `'staff'` via `activeMembershipRole` (`src/App.tsx:2045`).
- **Route / Screen Key:** `home` (`CONFIRMED`: `src/components/screens/home/CategoryHomeRouter.tsx:66`).
- **Files:**
  - `src/components/screens/home/CoreServiceHomeViews.tsx` (`MembershipHomeView`, `L78-622`; `0` direct AST interactive nodes — delegates to shared `HomeShell`, `HomeHeroRow`, `HomeAnchorCard`, `HomeKioskCard`, `HomeOperationalRow`, `HomePreviewCard`, `HomeLiveHistoryPod`, `HomeSetupPod`)
  - `src/components/screens/home/homeActivityAdapters.ts` (`buildMembershipHistorique`, `L93-229`)
- **How Reached:** Default post-login screen, Sidebar `'Home'` link, TopBar breadcrumb root, or Command Palette (`home`).
- **What It Is For (1 line):** Role-branched club cockpit showing active/expiring member alerts, pending inquiries, today's group sessions, recent gate check-ins, club shop stock, live activity timeline, and onboarding setup progress.

---

## 2. Layout
Fixed 4-row vertical bento layout inside `HomeShell` (`testId="home-membership-staff"` when `role === 'staff'`, `testId="home-membership-owner"` otherwise):
1. **Header (`HomeShell`):** Greeting + role subtitle (`roleKey={role}`) + `Quick actions` dropdown (`2` items for `'staff'`, `3` items for `'owner'`) + Dashboard CTA (`dashboardTarget="dashboard"`, label `'Front Desk Kiosk'` for `'staff'`).
2. **Row 1 — `HomeHeroRow` (`CATEGORY_HOME_RATIO.membership_session`):**
   - Left (`HomeAnchorCard` -> `targetScreen="dashboard"`): Club/Reception readiness headline, dynamic summary sentence, and `3` KPI stats.
   - Right Priority Card (`HomePreviewCard`):
     - If `role === 'staff'`: `'Inscriptions & Accueil'` (`id: 'gym-leads'`, `targetScreen: 'website'`, calls `openWebsiteInboxAction('inquiries')`).
     - Otherwise: `'Planning & Séances'` (`id: 'gym-schedule'`, `targetScreen: 'scheduler'`).
3. **Row 2 — `HomeOperationalRow`:**
   - If `role === 'staff'` (`'Staff Workspaces'`, `3` cards):
     1. `HomeKioskCard` (`id: 'gym-front-desk'`, `targetScreen: 'dashboard'` -> `GymFrontDeskKiosk`).
     2. `HomePreviewCard` (`id: 'gym-members'`, `targetScreen: 'members'`).
     3. `HomePreviewCard` (`id: 'gym-schedule-staff'`, **hardcoded `targetScreen: 'dashboard'`** instead of `'scheduler'`).
   - Otherwise (`'Club Workspaces'`, `4` cards):
     1. `gym-members-main` (`members`)
     2. `gym-leads-main` (`website` via `openWebsiteInboxAction('inquiries')`)
     3. `gym-shop-main` (`shop`)
     4. `gym-history-main` (`history`)
4. **Row 3 — `HomeLiveHistoryPod`:** Activity stream from `buildMembershipHistorique()` (`4` filter chips: `checkin`, `lead`, `sale`, `class`).
5. **Row 4 — `HomeSetupPod`:** Rendered for **both** `'staff'` (`L434`) and `'owner'` (`L619`) despite code comment `// STAFF ROLE HOME (4-Row without executive Row 4)` (`L288`).

---

## 3. Data Shown
- **Store Selectors (`L94-108`):** `role = s.activeMembershipRole || 'owner'`, `currency` (`'DZD'` fallback), `branchName` (`'Club'` fallback), `members`, `leads`, `schedule`, `products`, `staff`, `checkIns`, `sales`.
- **Expiring Threshold (`L110-114`):** `isMemberExpiringSoon` checks `diffMs >= 0 && diffMs <= 7 * 86400000` (hardcoded `7` days; ignores `categorySettings.rfidExpiryWarningDays`).
- **KPIs & Cards (`L116-249`):** `activeCount`, `expiringCount` (`isMemberExpiringSoon || status === 'Expired'`), `pendingLeadsCount`, `nextExpiringMember` (nearest upcoming expiry), prioritized top-4 `memberRows`, `leadRows` (4), `scheduleRows` (3), `shopRows` (3, formats each product in `p.price?.currency || currency`), `checkInRows` (3). *(Unused selector: `staffRows` computed at `L215-227` is never passed to any card in `MembershipHomeView`.)*
- **Live Historique (`homeActivityAdapters.ts:93-229`):** Merges first `8` check-ins (`'checkin'` -> `'history'`), `6` leads (`'lead'` -> `'website'`), `6` sales (`'sale'` -> `'shop'`), and `6` classes (`'class'` -> `'scheduler'`). Omits court bookings, member freeze logs, trainer commissions, and unified invoices.

---

## 4. Controls
*(Zero direct AST interactive nodes in `CoreServiceHomeViews.tsx`; shared Home chrome tracked under `G0-HOM-*` in `elements.csv`.)*
- **Quick Actions (`L267-286`):**
  1. `add-member`: invokes `onAddMember()` callback or `setScreenAction('members')`
  2. `add-lead`: invokes `onAddLead()` callback or `openWebsiteInboxAction('inquiries')`
  3. `open-scheduler` (omitted via `slice(0, 2)` for `'staff'`): `setScreenAction('scheduler')`

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- Card/row clicks trigger `onNavigate` / `setScreenAction(targetScreen)` (`L370, 577` override `targetScreen: 'website'` with `openWebsiteInboxAction('inquiries')`). `HomeLiveHistoryPod` expands inline with an `'Open'` button. No drawers, bulk bars, print, or export on Home.

---

## 9. States & 10. Role Differences
- **Empty:** Empty preview cards render localized empty title & CTA (`onAddMember`, `onAddLead`, or navigation CTA).
- **Role Differences (`L289`):** Strictly binary: `role === 'staff'` vs everything else (`'owner'`). `front_desk`, `coach`, `club_manager`, `cashier_shop`, `branch_manager`, and `hq_auditor` all fall through to the full `'owner'` branch.

---

## 11. Vocabulary & 12. Effect Trace
- Trilingual `l3(language, fr, en, ar)` used throughout.
- **Effect Trace:** All interactive controls perform `UI-ONLY` navigation or open parent callbacks (`onAddMember` / `onAddLead`).

---

## 13. Observations (Evaluation Only)
- **O-MEM-HOME-01 (`staff` vs `front_desk` Role Mismatch & Broken `staff` Links):** `roleCatalog.ts:202-307` defines `front_desk` (`staff` is not in `MEMBERSHIP_ROLES`, only mapped by legacy fallback), so `front_desk` never sees the staff Front Desk Home view. Conversely, when `role === 'staff'` (`App.tsx:2045-2059` only permits `home`, `dashboard`, `members`), Home exposes:
  - Priority card `gym-leads` (`website`) & Quick Action `add-lead` (`openWebsiteInboxAction('inquiries')`), which are blocked by `App.tsx:2056-2057` (`AccessRestrictedView`).
  - Operational card `gym-schedule-staff` titled `'Classes & Schedule'` showing class items yet pointing to `targetScreen: 'dashboard'` (Front Desk Kiosk).
  - Historique links to `'history'`, `'website'`, and `'scheduler'`, all of which route `'staff'` to `<AccessRestrictedView />`.
  - Meanwhile comment on `L288` states `"without executive Row 4"`, yet `<HomeSetupPod roleKey={role} />` is still rendered at `L434`.
- **O-MEM-HOME-02 (Forbidden Targets Exposed to Restricted Category Roles):** `coach` (`allowedScreens: ['home','scheduler','members','analytics','tasks','preferences']`), `cashier_shop` (`['home','shop','members','history','preferences']`), and `hq_auditor` (`['home','dashboard','analytics','finance','history','preferences']`) all fall into the `owner` branch (`L440`) and receive cards/quick actions targeting `dashboard`, `website`, `shop`, `scheduler`, `members`, and `history` that trigger `<AccessRestrictedView />` for disallowed roles (`CONFLICT`).
- **O-MEM-HOME-03 (Dead `staffRows` Selector & Hardcoded `7`-Day Window):** `staffRows` (`L215-227`) is memoized from `selectCurrentStaffFromState` and never rendered. ExpiringSoon checks `7` days (`L113`) rather than `categorySettings.rfidExpiryWarningDays` (`5`).
