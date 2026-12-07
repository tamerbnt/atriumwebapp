# Screen Sheet — `freelance_solo`: Home (`home`)

## 1. Header
- **Category:** `freelance_solo` (`CONFIRMED`: `src/components/screens/home/CoreBusinessHomeViews.tsx:1263-1560`).
- **Roles:** All `4` category roles (`owner`, `subcontractor`, `external_accountant`, `lead_consultant`) (`CONFIRMED`: `src/utils/roleCatalog.ts:871-931`).
- **Route / Screen Key:** `home` (`CONFIRMED`: `src/App.tsx:1318`, `src/components/screens/home/CategoryHomeRouter.tsx:83`).
- **Files:**
  - `src/components/screens/home/CoreBusinessHomeViews.tsx` (`FreelanceHomeView`, `L1263-1560`; `0` direct AST interactive nodes — delegates to shared `HomeShell`, `HomeHeroRow`, `HomeAnchorCard`, `HomeOperationalRow`, `HomePreviewCard`, `HomeLiveHistoryPod`, `HomeSetupPod`)
  - `src/components/screens/home/homeActivityAdapters.ts` (`buildFreelanceHistorique`, `L673-762`)
- **How Reached:** Default post-login screen, Sidebar `'Home'` link (`Sidebar.tsx:2347-2349`), TopBar breadcrumb root, or Command Palette (`home`).
- **What It Is For (1 line):** Solo practitioner & consultancy studio cockpit surfacing live timer state, unpaid/overdue invoice totals, preview cards across the 5 studio modules, a chronological activity stream, and onboarding setup progress.

---

## 2. Layout
Fixed 4-row vertical bento layout inside `HomeShell` (`L1392-1558`, `data-testid="home-freelance"`):
1. **Header (`HomeShell`):** Greeting + role subtitle (`roleKey={role}`) + `Quick actions` dropdown (`3` actions + `'New Task'` if Tasks enabled) + `'Dashboard'` header CTA (`dashboardTarget="dashboard"`).
2. **Row 1 — `HomeHeroRow` (`CATEGORY_HOME_RATIO.freelance_solo` split):**
   - Left (`HomeAnchorCard`): Dark hero card (`'FREELANCE STUDIO'` / `'STUDIO FREELANCE'` / `'العمل الحر'`) -> clicking navigates to `'analytics'` when `timerPreview.isRunning`, else `'dashboard'`.
   - Right (`HomePreviewCard` `tone="brown"`): Priority card `'Time Logs'` (`id: 'solo-timelogs'`, `targetScreen: 'analytics'`).
3. **Row 2 — `HomeOperationalRow` (`'Studio Spaces'` / `'Espaces Studio Solo'` / `'أقسام المكتب'`):** `4` `HomePreviewCard` cards:
   - `solo-projects` (`scheduler`)
   - `solo-invoices` (`shop`)
   - `solo-proposals` (`registrations`)
   - `solo-clients-fin` (`members`) — title mentions Finance & subtitle counts `expenses.length`, yet routes strictly to `members` (Clients), not `finance`.
4. **Row 3 — `HomeLiveHistoryPod`:** Chronological stream from `buildFreelanceHistorique()` (`4` filter chips: `time`, `invoice`, `proposal`, `project`).
5. **Row 4 — `HomeSetupPod`:** Studio checklist rendered for executive roles.

---

## 3. Data Shown
- **Store Selectors (`L1276-1295`):** `activeFreelanceRole || 'owner'`, `currency` (`'EUR'` fallback), `branchName` (`'Studio Solo'` fallback), `clients`, `projects`, `timeLogs`, `invoices`, `proposals`, `expenses`, and `timerPreview` (`isRunning`, `projectTitle`, `elapsedMinutes`).
- **Computed KPI (`L1298-1304`):** `unpaidTotal = sum(invoices where status === 'Sent' || status === 'Overdue')` *(naive sum across currencies formatted with workspace `currency`)*.
- **Anchor Card Headline (`L1403-1439`):** `"{M} MIN LIVE"` if timer running, else `"{N} OVERDUE INVOICE(S)"`, else `"{N} OPEN INVOICE(S)"`, else `"{N} ACTIVE PROJECT(S)"`, else `"STUDIO READY"`. Footer stats: `Unpaid` (`status !== 'Paid'`), `Projects` (`projects.length`), `Unbilled` (`timeLogs` with `!isInvoiced`).
- **Preview Cards:**
  - `solo-timelogs` (`analytics`): `timeLogs.slice(0, 3)`; count = `timeLogs.length`; countLabel = `"{unbilled} unbilled"`.
  - `solo-projects` (`scheduler`): `projectRows` (`projects.slice(0, 4)`), trailing `formatMoney(p.budget, p.currency || currency)`.
  - `solo-invoices` (`shop`): `invoiceRows` (`invoices.slice(0, 4)`), countLabel = `formatMoney(unpaidTotal, currency)`.
  - `solo-proposals` (`registrations`): `proposalRows` (`proposals.slice(0, 3)`), countLabel = `"{Pending} pending"`.
  - `solo-clients-fin` (`members`): `clientRows` (`clients.slice(0, 3)`), countLabel = `"{clients.length} clients"`, subtitle displays `${expenses.length} notes de frais`.
- **Live Historique (`homeActivityAdapters.ts:673-762`):** First `8` timeLogs (`categoryKey: 'time'` -> `'analytics'`), `6` invoices (`'invoice'` -> `'shop'`), `6` proposals (`'proposal'` -> `'registrations'`), `6` projects (`'project'` -> `'scheduler'`). Omits `freelanceExpenses`, `translationEntries`, `photoShoots`, `freelanceClientContracts`.

---

## 4. Controls
*(Zero direct AST interactive nodes in `CoreBusinessHomeViews.tsx`; shared Home chrome tracked under `G0-HOM-*` in `elements.csv`.)*
- **Quick Actions (`L1368-1387`):**
  1. `'Time Tracker'` / `'Chronomètre & Temps'` / `'مؤقت العمل'` -> `setScreenAction('analytics')`
  2. `'Invoices'` / `'Factures clients'` / `'الفواتير'` -> `setScreenAction('shop')`
  3. `'Proposals'` / `'Devis & Propositions'` / `'عروض الأسعار'` -> `setScreenAction('registrations')`
- **Dashboard Header CTA (`L1395`):** `dashboardTarget="dashboard"`.

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- Clicking any preview card or row calls `setScreenAction(targetScreen)`. `HomeLiveHistoryPod` expands inline with an `'Open'` button. No drawers, modals, print, or CSV export on Home.

---

## 9. States & 10. Role Differences
- **Empty:** Each `HomePreviewCard` renders localized empty state + CTA when empty.
- **Role Differences:** Reads `role = s.activeFreelanceRole || 'owner'` **only** for `HomeShell` and `HomeSetupPod` (`L1393,1557`); performs **zero role filtering** on `quickActions`, hero anchor, preview cards, or `buildFreelanceHistorique`.

---

## 11. Vocabulary & 12. Effect Trace
- Uses `l3(language, fr, en, ar)` exclusively.
- **Confirmed Bug (`L1543`):** English parameter of `l3(...)` contains hardcoded French string: `` `${expenses.length} notes de frais` `` (`CONFIRMED`).
- **Effect Trace:** All interactive triggers navigate (`UI-ONLY` via `setScreenAction`).

---

## 13. Observations (Evaluation Only)
- **O-FREE-HOME-01 (Role-Agnostic Targets Expose Forbidden Screens):** `FreelanceHomeView` renders identical `quickActions`, Dashboard header CTA, Hero Anchor (`dashboard`/`analytics`), Operational cards (`scheduler`, `shop`, `registrations`, `members`), and Historique links to all `4` roles:
  - `subcontractor` (`allowedScreens: ['home','scheduler','analytics','tasks','preferences']`, `roleCatalog.ts:900`) is shown `Dashboard`, Quick Actions `Invoices` (`shop`) & `Proposals` (`registrations`), Hero Anchor (`dashboard` when timer stopped), Operational cards `Invoices` (`shop`), `Proposals` (`registrations`), `Clients & Finance` (`members`), and invoice/proposal Historique links — all route to `<AccessRestrictedView />` (`CONFLICT`).
  - `external_accountant` (`allowedScreens: ['home','shop','finance','history','preferences']`, `roleCatalog.ts:914`) is shown `Dashboard`, Quick Actions `Time Tracker` (`analytics`) & `Proposals` (`registrations`), Hero Anchor (`dashboard` or `analytics`), Priority `Time Logs` (`analytics`), Operational cards `Projects` (`scheduler`), `Proposals` (`registrations`), `Clients` (`members`), and time/proposal/project Historique links — none are in `allowedScreens` (`CONFLICT`). Moreover, no card on Home navigates directly to `'finance'`; the card titled `'Clients & Finance'` routes to `'members'` (`CONFIRMED`).
- **O-FREE-HOME-02 (Mixed-Currency Summation & French Leak in EN):** `unpaidTotal` (`L1301`) linearly sums invoice totals across `DZD`, `EUR`, and `USD` without conversion and formats with `currency`. Line `L1543` passes `'notes de frais'` as the English label (`CONFIRMED`).
