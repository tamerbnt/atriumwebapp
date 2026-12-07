# Screen Sheet — `freelance_solo`: Time Tracker (`analytics`)

## 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`), `subcontractor` (`L900`), and `lead_consultant` (`L928`).
- **Route / Screen Key:** `analytics` (`CONFIRMED`: `src/App.tsx:1453-1454`).
- **File:** `src/components/screens/freelance/FreelanceTimeTrackerView.tsx` (`1810L`; `37` AST interactive nodes).
- **How Reached:** Sidebar (`t('nav_solo_timetracker')`, `Sidebar.tsx:639-643`), Home Priority Card / Quick Action `solo-timer` (`analytics`), Deliverables header `Timer` CTA, or Command Palette (`analytics`).
- **What It Is For (1 line):** Live stopwatch/Pomodoro sprint timer paired with a manual timesheet logger, billable/invoiced status tracker, and one-click batch invoicing of unbilled client hours.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L863-872`):** Title (`free_time_title`) + primary button `Manual Time Entry` (`free_time_btn_manual`, `data-action="add-manual-time"`).
2. **Hero Live Focus Timer Widget (`ScreenPod`, `L875-1072`):** Dark obsidian card (`bg-[var(--hero)]`) showing live status dot, Pomodoro indicator, large `HH:MM:SS` readout (`activeTimer.elapsedSeconds`), active metadata (`startedAt`, `sourceDeviceId`), transport buttons (`Start` or `Resume`/`Pause` + `Stop & Save` + `Discard`), and pre-start selector strip (`Client`, `Project`, `Task`, `Billable` switch, `Pomodoro (25m)` switch).
3. **`ScreenKpiBanner` (`L1074-1115`):** `3` cards (`Billable Ratio %` emerald filter toggle `invoiced`, `Total Hours Logged` terracotta filter toggle `unbilled`, `Unbilled Total` dark card with log count).
4. **Timesheet `ScreenPod` (`L1117-1282`):** `ScreenCollectionToolbar` (plus conditional extra button `Quick Bill ({unbilledHours}h)` when `unbilledLogs.length > 0`) + conditional dark Batch Bar (`selectedLogIds.size > 0`: Deselect, `Batch Bill`, `Batch Delete`) + `UniversalDataCollection<TimeLogEntry>` (List/Grid).
5. **Overlays (`L1284-1806`):** `KineticFilterModal`, `KineticSlideOverInspector` (`session` / `billing` / `actions`), Manual Time Entry modal, Edit Time Log modal, Delete Confirmation modal.

---

## 3. Data Shown
- **Store Selectors (`L89-99`):** `timeLogs`, `freelanceClients`, `freelanceProjects`, `branches`, `currentBranch`, plus `activeTimer` (`useTimerState()`).
- **KPIs (`L365-374`):** `billableRatio = round((billableSeconds / totalSecondsAll) * 100)` (`100` if 0 logs), `totalSecondsAll / 3600`, `unbilledHours` (`isBillable && !isInvoiced`).
- **Table Columns (`L588-716`):**
  1. `date` (`sortable`)
  2. `client` (`clientName` + `projectTitle`, `sortable`)
  3. `branch` (branch pill, `sortable`)
  4. `task` (`taskDescription`, optional midnight-split badge, optional `deliverableTitle`)
  5. `duration` (`formatDuration(durationSeconds)`, `sortable`)
  6. `rate` (`{rateAtMoment}/h`, `sortable`)
  7. `status` (Locked Invoiced / Unbilled / Non-Billable, `sortable`)
- **Sort & Filters:** Default sort `'date'` desc; filterable by `branchFilter`, `clientFilter`, `statusFilter` (`all`, `unbilled`, `invoiced`, `non_billable`), and search query.

---

## 4. Controls (`37` Direct AST Interactive Nodes — Reconciled)
- **Live Timer Hero (`L940-1067`, `10` nodes):**
  1. `L940` (`button`, when `!isRunning`): `Start Timer` (`handleStartFocusTimer`; if no clients navigates to `'members'`, if no projects navigates to `'scheduler'`).
  2. `L955` (`button`, when paused): `Resume` (`resumeTimer`).
  3. `L967` (`button`, when running & unpaused): `Pause` (`pauseTimer`).
  4. `L979` (`button`, when running): `Stop & Save` (`stopTimer`).
  5. `L991` (`button`, when running): `Discard / Reset` (`resetTimer`).
  6. `L1010` (`LabelSelect`, when `!isRunning`): Client selector (cascades first project).
  7. `L1027` (`LabelSelect`, when `!isRunning`): Project selector (filtered to client).
  8. `L1040` (`LabelInput`, when `!isRunning`): Task description.
  9. `L1052` (`LiveSwitch`, when `!isRunning`): Billable toggle (`isBillable`).
  10. `L1060` (`LiveSwitch`, when `!isRunning`): Pomodoro 25m toggle (`isPomodoro`).
- **Toolbar, Batch Bar & Inspector (`L1138-1427`, `5` nodes):**
  11. `L1138` (`button` extraTrailing): `Quick Bill ({unbilledHours}h)` -> bills **first unbilled log's client only (`unbilledLogs[0].clientId`)** and jumps to `'shop'`.
  12. `L1181` (`button`): Deselect all selected logs.
  13. `L1190` (`button`): `Batch Bill` (`handleBatchBillSelected` -> bills unique clients in selected unbilled billable logs).
  14. `L1200` (`button`): `Batch Delete` (deletes non-invoiced selected logs via `runUndoBatch`).
  15. `L1427` (`InspectorWideButton`, in `actions` tab when `!entry.isInvoiced`): `Delete` trigger (`setLogToDelete(entry)`).
- **Manual Time Entry Modal (`L1507-1633`, `11` nodes):**
  16. `L1507` (`button`): Close `X`.
  17. `L1516` (`form`): Submit (`handleManualLogSubmit`).
  18. `L1517` (`LabelSelect`, searchable): Client (`*`).
  19. `L1533` (`LabelSelect`, searchable): Project (`*`).
  20. `L1557` (`LabelInput`): Task Summary (`required`).
  21. `L1572` (`LabelInput:number`, `min=0`): Hours (default `2`).
  22. `L1586` (`LabelInput:number`, `min=0, max=59`): Minutes (default `30`).
  23. `L1602` (`LabelInput:date`): Date.
  24. `L1621` (`LiveSwitch`): Billable toggle.
  25. `L1630` (`Button`): Cancel.
  26. `L1633` (`Button:submit`): Save.
- **Edit Time Log Modal (`L1660-1745`, `9` nodes):**
  27. `L1660` (`button`): Close `X`.
  28. `L1669` (`form`): Submit (`handleEditLogSubmit`).
  29. `L1670` (`LabelInput`): Task Summary (`required`).
  30. `L1684` (`LabelInput:number`, `min=0`): Hours.
  31. `L1698` (`LabelInput:number`, `min=0, max=59`): Minutes.
  32. `L1714` (`LabelInput:date`): Date.
  33. `L1733` (`LiveSwitch`): Billable toggle.
  34. `L1742` (`Button`): Cancel.
  35. `L1745` (`Button:submit`): Save.
- **Delete Log Modal (`L1787-1790`, `2` nodes):**
  36. `L1787` (`Button`): Cancel.
  37. `L1790` (`AtriumButton` danger): Delete (`deleteTimeLog`).

---

## 5–8. Row Actions, Inspector, Modals & Export
- **Invoiced Lock Guard (`CONFIRMED`):** Invoiced logs (`entry.isInvoiced === true`) correctly hide Edit/Delete row fan actions (`L522`), detail actions (`L554,L574`), collection `onEdit`/`onDelete` (`L1271-1274`), Inspector Edit/Delete actions (`L1401,L1425`), and `handleBatchDeleteLogs` filters them out (`L279`).
- **Inspector (`L1300-1487`):** `session` (client/project/date/midnight split/milestone/locked banner), `billing` (rate × duration + `Quick Bill` action), `actions` (`Edit`, `Quick Bill`, `Delete`).
- **CSV Export (`L330-363`):** `atrium-timesheet-YYYY-MM-DD.csv` (`11` columns; `Billable` & `Status` hardcoded English `'Yes'`/`'No'` and `'Invoiced'`/`'Unbilled'`/`'Non-billable'`).

---

## 9. States & 10. Role Differences
- **Skeleton:** Renders `SkeletonCollectionScreen` while syncing if `timeLogs` empty.
- **Role Differences (`CONFLICT`):** `subcontractor` has `'analytics'` allowed, **no internal RBAC guard exists**, so:
  - `subcontractor` sees client hourly billing rates (`rateAtMoment`), can click `Quick Bill` (`L1143`) -> `setScreen('shop')` (blocked by `roleCatalog.ts:900`), and can click `Start Timer` when `clients.length === 0` (`L378`) -> redirects to forbidden `'members'` (`<AccessRestrictedView />`).
  - `handleBatchBillSelected` (`L306-328`) calls `billUnbilledHours(cId, 0)` without checking `activeFreelanceRole` AND converts **all unbilled billable logs for each represented client** (`billUnbilledHours`), rather than only the checked row IDs!

---

## 11. Vocabulary & 12. Effect Trace
- Hardcoded `'· Pomodoro'`, `'Close'`, CSV status strings (`'Yes'`/`'No'`), `'Default Client'`, fallback rate `85` & `'EUR'` (`L430-431`).
- **Effect Trace:** `Start/Pause/Resume/Stop/Reset` -> `store.ts` timer micro-store + Supabase (`REAL`); `Manual/Edit/Delete Log` -> `store.ts` + Supabase (`REAL`); `Quick Bill` / `Batch Bill` -> creates `FreelanceInvoice` + marks all unbilled logs for those clients invoiced (`REAL`).

---

## 13. Observations (Evaluation Only)
- **O-FREE-TIME-01 (`defaultHourlyRate` & `businessConfig.currency` Ignored + Batch Bill Scope Mismatch):** `handleManualLogSubmit` (`L430-431`) and `stopTimerAction` (`store.ts:5182`) fall back to hardcoded `rateAtMoment: 85` and `currency: 'EUR'` instead of `categorySettings.defaultHourlyRate` / `businessConfig.currency`. Additionally, `handleBatchBillSelected` (`L324`) bills *all* unbilled logs belonging to the selected logs' clients (`billUnbilledHours(cId)`), even unselected logs for the same client (`CONFIRMED`).
- **O-FREE-TIME-02 (`subcontractor` Rate Exposure & Restricted Redirects):** `subcontractor` can view billing rates, batch-bill clients, and trigger `setScreen('shop')`/`setScreen('members')` redirects (`L378,L450`), all routes disallowed in `roleCatalog.ts:900` (`CONFLICT`). Note also `stopTimerAction` silently discards sessions shorter than `10` seconds (`store.ts:5179`) without showing a warning toast in UI.
- **O-FREE-TIME-03 (Toolbar Quick Bill Only Targets First Client):** Extra button `L1143` displays global `{unbilledHours}h` summed across *all* clients, yet calls `handleBillClientUnbilled(unbilledLogs[0].clientId)` (`unbilledLogs[0]`'s client only), causing a mismatch between label hours and generated invoice (`CONFIRMED`).
