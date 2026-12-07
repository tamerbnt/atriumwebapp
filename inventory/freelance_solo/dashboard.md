# Screen Sheet — `freelance_solo`: Dashboard (`dashboard`)

## 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`) and `lead_consultant` (`L928`). Denied for `subcontractor` and `external_accountant`.
- **Route / Screen Key:** `dashboard` (`CONFIRMED`: `src/App.tsx:1451-1452`).
- **File:** `src/components/screens/freelance/FreelanceDashboardView.tsx` (`524L`; `3` AST interactive nodes).
- **How Reached:** Sidebar `'Dashboard'` (`Sidebar.tsx:621-625`), FreelanceHomeView Dashboard CTA / Hero Anchor (`dashboard`), or Command Palette (`dashboard`).
- **What It Is For (1 line):** Executive solo-practice KPI cockpit summarizing unbilled pipeline value, effective hourly yield, active billable hours, revenue/expense 6-month trend, revenue mix donut, Auto-Entrepreneur statutory ceiling pod, live timer status, and project progress bars.

---

## 2. Layout
Single-column scrolling dashboard composed of `ScreenPod` sections (`L181-522`):
1. **`ScreenHeaderBar` (`L183-216`):** Title (`free_dash_title`) + subtitle + 2 secondary actions: `Latest Invoice` (`Receipt` button) and Live Timer Start/Stop toggle button.
2. **Row 1 — `ScreenPod` KPI Grid (`L263-336`, `grid-cols-1 md:grid-cols-2 lg:grid-cols-4`):** `4` KPI / Widget cards (`Unbilled Revenue`, `Effective Hourly Rate`, `Auto-Entrepreneur Ceiling`, `Active Hours Logged`).
3. **Row 2 — `ScreenPod` Charts Grid (`L340-390`, `lg:grid-cols-12`):** `7`-col `AreaTrendChart` (Revenue & Expenses over Jan–Jun) + `5`-col `DonutChart` (Retainer vs Project Revenue Breakdown).
4. **Row 3 — `ScreenPod` Operations Grid (`L394-510`, `lg:grid-cols-12`):** `6`-col Focus Timer Live Status card (`L396-454`) + `6`-col Active Project Scopes progress card (`L457-508`).
5. **Embedded Modal (`L513-520`):** `InvoicePreviewModal` (opened when clicking `Latest Invoice`).

---

## 3. Data Shown
- **Store Selectors (`L49-65`):** `freelanceClients`, `freelanceProjects`, `timeLogs`, `freelanceInvoices`, `freelanceExpenses`, `freelanceAeConfigs`, `activeTimer`, `selectedBranchName`.
- **KPI Computations (`L75-156`):**
  1. `Unbilled Revenue`: sum of `(log.durationSeconds / 3600) * log.rateAtMoment` where `isBillable && !isInvoiced` (`KpiSparkCard`, `currency="DZD"` hardcoded `L277`).
  2. `Effective Hourly Rate`: `Math.round(paidRevenue / totalLoggedHours)` (`0` when no hours) (`KpiMetricInverseCard`, `currency="DZD"` hardcoded `L298`).
  3. `Auto-Entrepreneur` Pod (`L301-334`): calls `evaluateAutoEntrepreneurTurnover({ invoices, expenses, configs })`; renders utilization `%`, `collectedTurnoverDzd`, `remainingHeadroomDzd`, and `free_depth_ae_unverified_warn` badge if unverified.
  4. `Active Hours Logged` (`KpiProgressCard`, `L325-334`): `totalLoggedHours` against target `Math.max(100, estimatedProjectHours)` (badge `"{projects.length} proj"`).
- **Charts (`L125-156`):**
  - `AreaTrendChart` (`L345-363`): Groups paid invoices by `issueDate` month vs expenses across `['Jan','Feb','Mar','Apr','May','Jun']` (`DZD` hardcoded `L350`) — **all real data outside Jan–Jun 2026 or using non-DZD mixes is dropped/summed un-converted**.
  - `DonutChart` (`L367-387`): `Retainers` (`ActiveRetainer` lifetimeBilled) vs `Fixed Projects` (paid non-retainer invoices); center `Paid Revenue`, `currency="DZD"` hardcoded `L382`.
- **Active Project Scopes (`L457-508`):** First `5` `freelanceProjects` showing title, `clientName`, `{loggedHours}/{estimatedHours}h` progress bar (`<= 8` cols).

---

## 4. Controls (`3` AST Interactive Elements — Reconciled)
1. `L195` (`AtriumButton` in Header): Label `{t('free_dash_latest_invoice', language)}`. Disabled if `freelanceInvoices.length === 0`. Opens `InvoicePreviewModal` with `freelanceInvoices[0]`.
2. `L204` (`AtriumButton` in Header): Label `Stop Timer` (`activeTimer.isRunning`) or `Start Timer`. Calls `stopTimer()` or `startTimer(client.id, client.name, project.id, project.title, 'Design Sprint', ...)` (falls back to `'c1'`, `'Default Client'`, `'p1'`, `'Main Project'` when empty; disabled if `!activeTimer.isRunning && clients.length === 0 && projects.length === 0`).
3. `L316` (`AtriumButton` in AE KPI Card): Label `{t('free_depth_ae_config_btn', language)}`. Navigates via `setScreen('finance')`.

*(Shared interactive cards inside `InvoicePreviewModal` are documented in `history-staff-modals.md` and `elements.csv` under `FREE-MOD-*`.)*

---

## 5–9. Row Actions, Drawers, Modals, Print/Export, States
- **Modals:** `InvoicePreviewModal` (`L513-520`) supports Print / PNG / SVG / Share / Mark Paid.
- **Loading/Empty/Error:** Renders `SkeletonDashboard` when `showSkeleton && projects.length === 0 && invoices.length === 0`; shows empty project hint when `freelanceProjects.length === 0` (`L472-475`).

---

## 10. Role Differences
- `roleCatalog.ts` allows `dashboard` for `owner` and `lead_consultant`. Inside `FreelanceDashboardView.tsx`, **zero internal role checks** exist:
  - `lead_consultant` (`allowedScreens` **excludes `'finance'`** per `roleCatalog.ts:928`) is shown the `Auto-Entrepreneur` pod button (`L316`) which calls `setScreen('finance')` -> routes to `<AccessRestrictedView />` (`CONFLICT`), and also sees `stopTimer`/`startTimer` even if `lead_consultant` prefers read/overview.

---

## 11. Vocabulary & 12. Effect Trace
- Uses `t('free_dash_*')` plus inline `isAr/isFr` ternary strings and hardcoded English literals `'Jan'..'Jun'`, `'Active'`, `'Idle'`, `'proj'`, `'Task'`, `'h/wk'`, `'Free'`, `'Unverified'`/`'Verified'`, `'Default Client'`, `'Main Project'`, `'Design Sprint'`, `currency="DZD"` (`5` strings flagged by extractor in `cat_freelance.json`).
- **Effect Trace:**
  1. `L195` (`Latest Invoice`): **UI state** (`setPreviewInvoice`, `UI-ONLY`).
  2. `L204` (`Start/Stop Timer`): **Data change (`REAL`)** via `startTimer`/`stopTimerAction` (updates `timerMicroState` + IndexedDB + Supabase `active_timer` & `time_logs` when `totalSeconds >= 10`).
  3. `L316` (`AE Config`): **Navigation** (`setScreen('finance')`).

---

## 13. Observations (Evaluation Only)
- **O-FREE-DASH-01 (`currency="DZD"` Hardcoded & Multi-Currency Mixing):** `KpiSparkCard`, `KpiMetricInverseCard`, `AreaTrendChart`, and `DonutChart` (`L277,298,350,382`) all hardcode `currency="DZD"` while `paidRevenue` and `unbilledRevenue` sum raw multi-currency (`EUR`/`USD`/`DZD`) numbers without applying `fxRateToDzd` (`FreelanceHomeView` vs `FreelanceFinanceView` vs `FreelanceDashboardView` all display different units/figures for identical invoices).
- **O-FREE-DASH-02 (`lead_consultant` AE Config Dead-End & Hardcoded Chart Window):** Clicking `'Configure AE'` (`L316`) routes `lead_consultant` to `'finance'` which is excluded from `lead_consultant.allowedScreens` (`roleCatalog.ts:928`, `CONFLICT`). Additionally, `AreaTrendChart` (`L125-134`) only buckets `Jan`–`Jun` (month indices `0..5`), silently ignoring H2 (Jul–Dec) activity (`CONFIRMED`).
- **O-FREE-DASH-03 (`freelance` Category Settings Ignored on Dashboard):** Dashboard computes zero metrics using `defaultHourlyRate`, `taxReservePercent`, or `invoicePaymentTermsDays`.
