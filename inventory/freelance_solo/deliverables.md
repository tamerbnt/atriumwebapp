# Screen Sheet — `freelance_solo`: Deliverables, Translation & Photography (`scheduler`)

## 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`), `subcontractor` (`L900`), and `lead_consultant` (`L928`).
- **Route / Screen Key:** `scheduler` (`CONFIRMED`: `src/App.tsx:1459-1460`).
- **File:** `src/components/screens/freelance/FreelanceDeliverablesView.tsx` (`2915L`; `88` AST interactive nodes).
- **How Reached:** Sidebar (`terminology.scheduler` / `'Deliverables'`, `Sidebar.tsx:633-637`), Home card `solo-projects` (`scheduler`), Clients inspector `'Manage Deliverables'`, or Proposal Convert -> `setScreen('scheduler')`.
- **What It Is For (1 line):** Multi-mode production workspace housing (1) Project Deliverables in Kanban or Collection layout with scope-creep tracking, (2) a Sworn Translation Register (`translationEntries`), and (3) a Photo Shoot Schedule & Watermarked Gallery Tracker (`photoShoots`).

---

## 2. Layout
1. **`ScreenHeaderBar` (`L1023-1090`):** Dynamic title & primary action synced to `workspaceTab`:
   - In `deliverables`: secondary `'Timer'` (`setScreen('analytics')`) & `'Project'` (`setIsAddProjectModalOpen`) buttons + primary `'New Deliverable'`.
   - In `translator`: primary `'New Translation Entry'`.
   - In `photo`: primary `'New Photo Shoot'`.
2. **Top Workspace Switcher (`BeadTabs`, `L1092-1104`):** `deliverables` | `translator` | `photo`.
3. **In `translator` tab (`L1116-1234`):** Card grid of `translationEntries` with `Bill` & `Delete` buttons.
4. **In `photo` tab (`L1236-1400`):** Card grid of `photoShoots` with `Bill`, `Delete`, inline `<select>` Gallery Stage transition guard (`canTransitionGalleryStage`), and optional `galleryUrl` display.
5. **In `deliverables` tab (`L1403-1890`):**
   - `ScreenKpiBanner` (`3` cards: `In Progress`, `Hours Logged`, `Scope Creep & Overruns`).
   - `ScreenPod` containing nested `BeadTabs` (`Kanban` vs `List`), `ScreenCollectionToolbar` (with project-delete icon button when `selectedProjectId !== 'all'`), conditional Bulk Bar (`selectedDeliverableIds.size > 0`), and either `UniversalDataCollection` (List/Grid) or `5`-column horizontal Kanban board (`Briefing`, `InProgress`, `ClientReview`, `RevisionsRequested`, `Approved`).
6. **Overlays:** `KineticFilterModal`, `KineticSlideOverInspector` (3 tabs: `details`, `hours`, `stage`), + **6 Modals**: Add Deliverable, Add Project, Edit Deliverable, Delete Deliverable, Delete Project, New Sworn Translation Entry, Schedule Photo Shoot.

---

## 3. Data Shown
- **Store Selectors (`FreelanceDeliverablesView.tsx`):** `freelanceProjects`, `freelanceClients`, `translationEntries`, `photoShoots`, `branches`, `currentBranch`.
- **KPIs (`deliverables` tab, `L789-807,1404-1460`):** `inProgressCount` (`stage==='InProgress'`), `totalLoggedHours / totalEstimatedHours ({hoursPct}%)`, `totalScopeCreepItems` (`loggedHours > estimatedHours`).
- **Collection Table Columns (`L584-706`):** `title` (Deliverable & Project + Client), `branch`, `stage` pill, `hours` (`logged/estimated` + progress bar, rose when `logged > estimated`), `dueDate`.
- **Translation Cards (`L1164-1230`):** `registerNumber`, `{sourceLanguage} → {targetLanguage}`, `status` (`invoiceId ? billed : logged`), `documentTitle`, `clientName · unitCount × unitRate = totalAmount`, `certificationKind`, `swornSealRef || issuedDate`.
- **Photo Shoot Cards (`L1284-1396`):** `shootDate · startTime–endTime`, `watermarkEnabled` badge, `shootTitle`, `clientName · location · packageFee`, `galleryStatus` dropdown (disables invalid transitions via `canTransitionGalleryStage`), `galleryUrl`.

---

## 4. Controls (`88` Direct AST Interactive Nodes — Complete Breakdown, Reconciled)
- **Header & Workspace Tabs (`4` nodes):** `L1043` (`Timer` button -> `analytics`), `L1052` (`Project` button -> opens Add Project modal), `L1092` (`BeadTabs` workspace switcher), `L1464` (`BeadTabs` Kanban/Collection layout switcher).
- **Translator Workspace (`L1125-1220`, `4` node templates):** `L1125` (`Add Translation`), `L1152` (Empty state `Add Translation`), `L1203` (`Bill Entry` per card when `!entry.invoiceId`), `L1213` (`Delete Entry` per card).
- **Photography Workspace (`L1245-1385`, `6` node templates):** `L1245` (`Add Shoot`), `L1272` (Empty state `Add Shoot`), `L1326` (`Bill Shoot` per card when `!shoot.invoiceId`), `L1336` (`Delete Shoot` per card), `L1354` (`<select>` Gallery Stage), `L1377` (`<option>` per stage).
- **Deliverables Toolbar & Bulk Bar (`L1496-1585`, `6` nodes):** `L1496` (Delete selected project trash button), `L1540` (Deselect), `L1547` (`In Progress` batch), `L1558` (`Client Review` batch), `L1569` (`Approved` batch), `L1580` (`Delete` batch).
- **Kanban Card Controls (`L1755-1865`, `5` templates):** `L1755` (Card title -> opens Inspector), `L1810` (`Log Time` -> `startTimerForDeliverable`), `L1824` (`Edit` modal trigger), `L1843` (`Delete` modal trigger), `L1859` (`FilterSelect` stage dropdown).
- **Inspector Stage Tab (`L2012`):** `5` Stage buttons inside `STAGES.map(...)`.
- **Modal 1 — Add Deliverable (`L2100-2176`, `10` nodes):** Close `X` (`L2100`), `form` (`L2109`), Target Project (`LabelSelect` `L2110`), Title (`L2123`), Notes (`L2135`), Est Hours (`L2146`), Due Date (`L2159`), Cancel (`L2173`), Submit (`L2176`).
- **Modal 2 — Add Project (`L2202-2333`, `13` nodes):** Close `X` (`L2202`), `form` (`L2211`), Client (`L2213`), Pricing Model (`Fixed`/`Hourly`/`Retainer`, `L2228`), Title (`L2247`), Notes (`L2259`), Currency (`DZD`/`EUR`/`USD`, `L2270`), Budget (`L2288`), Est Hours (`L2301`), Deadline (`L2318`), Cancel (`L2330`), Submit (`L2333`).
- **Modal 3 — Edit Deliverable (`L2360-2432`, `9` nodes):** Close `X` (`L2360`), `form` (`L2369`), Title (`L2370`), Notes (`L2383`), Est Hours (`L2395`), Due Date (`L2413`), Cancel (`L2429`), Submit (`L2432`).
- **Modal 4 — Delete Deliverable (`L2477-2480`, `2` nodes):** Cancel (`L2477`), Confirm Delete (`L2480`).
- **Modal 5 — Delete Project (`L2539-2542`, `2` nodes):** Cancel (`L2539`), Confirm Delete (`L2542`).
- **Modal 6 — New Sworn Translation Entry (`L2578-2733`, `16` nodes):** Close `X` (`L2578`), `form` (`L2587`), Client (`L2588`), Doc Title (`L2601`), Source Lang (`L2612`), Target Lang (`L2622`), Cert Kind (`sworn_official`/`certified_copy`/`apostille_prep`/`standard`, `L2632`), Pricing Unit (`page`/`word`/`fixed`, `L2649`), Unit Count (`L2663`, disabled if `fixed`), Unit Rate (`L2675`), Currency (`L2686` — uses missing key `common_currency`), Issued Date (`L2702`), Seal Ref (`L2713`), Cancel (`L2730`), Submit (`L2733`).
- **Modal 7 — Schedule Photo Shoot (`L2759-2900`, `16` nodes):** Close `X` (`L2759`), `form` (`L2779`), Client (`L2781`), Title (`L2794`), Shoot Date (`L2806`), Start Time (`L2817`), End Time (`L2828`), Package Name (`L2841`), Package Fee (`L2850`), Currency (`L2861` — uses missing key `common_currency`), Location (`L2877`), Gallery URL (`L2886`), Cancel (`L2897`), Submit (`L2900`, **disabled** when `phOverlapCheck.hasConflict`).

---

## 5–8. Bulk Actions, Inspector, Print & Export
- **Inspector (`L1910-2080`):** 3 tabs (`Details`: `Start Timer`, `Edit`, Project/Client/DueDate, editable `InspectorNotesField`; `Hours`: Progress bar + Logged/Est hours; `Workflow`: 5 stage selector buttons).
- **CSV Export (`L708-739`):** `atrium_freelance_deliverables_YYYY-MM-DD.csv` (`10` columns; `Completed` hardcoded French `'Oui'`/`'Non'`). Translation & Photography tabs have no CSV export or Print view.

---

## 9. States & 10. Role Differences
- **Subcontractor Access (`CONFIRMED CONFLICT`):** `subcontractor` is granted `'scheduler'` (`roleCatalog.ts:900`), yet `FreelanceDeliverablesView.tsx` enforces **zero RBAC checks**:
  - `subcontractor` can **create/delete Projects**, **delete Deliverables**, **create & bill Sworn Translation Entries** (auto-generating Invoices while `shop` is forbidden!), and **schedule & bill Photo Shoots** (`CONFLICT`).
- No `loading` skeleton is shown when switching to `translator` or `photo` (`L1007`).

---

## 11. Vocabulary & 12. Effect Trace
- **Missing Locale Key (`2` occurrences, `L2688,L2863`):** `t('common_currency', language)` does not exist in any locale JSON -> displays `'common_currency'` in Translation & Photo modals (`CONFIRMED`).
- **Hardcoded Strings (`10` flagged in `cat_freelance.json`):** `'Source Lang'`, `'Target Lang'`, `'Issued Date'`, `'Gallery URL'`, `'Deliverable layout'`, `'Kanban'`, `'Close'`, `'Oui'`/`'Non'`, `'Working sprint'`, `pinnedDeliverableIds` toast `'Pinned'`/`'Unpinned'`.
- **Effect Trace:** Add/Edit/Delete Deliverable & Stage -> `store.ts` + Supabase (`REAL`); Add/Delete Project -> `store.ts` + Supabase (`REAL`); Add/Bill/Delete Translation -> `upsertTranslationEntry`/`billTranslationEntry`/`deleteTranslationEntry` (`REAL`); Upsert/Bill/Delete Shoot -> `upsertPhotoShoot`/`billPhotoShoot`/`deletePhotoShoot` (`REAL`); Start Timer -> `startTimerAction` (`REAL`); Pinning -> volatile `useState`.

---

## 13. Observations (Evaluation Only)
- **O-FREE-DELIV-01 (`subcontractor` Full Destructive & Billing Access + Missing `common_currency` Key):** `subcontractor` has unrestricted ability to delete projects/deliverables and trigger `billTranslationEntry` / `billPhotoShoot` (creating invoices on a hidden `shop` module) (`CONFLICT` with `roleCatalog.ts:900`). Both depth modals render literal `'common_currency'` (`L2688,L2863`) (`CONFIRMED`).
- **O-FREE-DELIV-02 (Photo Shoot `galleryUrl` Is Non-Clickable Text & No Edit Modal for Sub-Verticals):** `shoot.galleryUrl` renders as a plain `<span>` with an `ExternalLink` icon (`L1388`) rather than a clickable link, and neither Sworn Translations nor Photo Shoots have Edit drawers/modals (only create, bill, or delete) (`CONFIRMED`).
- **O-FREE-DELIV-03 (`freelanceProjects` Default Currency `'DZD'` vs `freelanceClients` / `Invoices` `'EUR'`):** `newProjectData` (`L264-265`) defaults to `'DZD'` (`budget: 150000`), creating currency inconsistencies when proposals (`'EUR'`), clients (`'DZD'`), and invoices (`'EUR'`) interact.
