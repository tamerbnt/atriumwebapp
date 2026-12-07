# Screen Sheet — `freelance_solo`: Clients (`members`)

## 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`) and `lead_consultant` (`L928`).
- **Route / Screen Key:** `members` (`CONFIRMED`: `src/App.tsx:1455-1456`).
- **File:** `src/components/screens/freelance/FreelanceClientsView.tsx` (`1774L`; `24` AST interactive nodes).
- **How Reached:** Sidebar (`terminology.members` / `'Clients'`, `Sidebar.tsx:627-631`), Home operational card `solo-clients-fin` (`members`), or Command Palette (`members`).
- **What It Is For (1 line):** Freelance client CRM workspace managing retainer vs project-based accounts, hourly rates, one-click timer start & unbilled-time invoicing, Customer 360 links, and CR80 Smart Pass credentials.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L865-874`):** Title (`free_clients_crm_title`) + primary button `Add Client` (`free_clients_add_new`, `data-action="add-freelance-client"`).
2. **Conditional Batch Bar (`L876-946`):** Appears when `selectedClientIds.size > 0`.
3. **`ScreenKpiBanner` (`L948-986`):** `3` clickable/summary cards: `Active Clients` (emerald, toggles `activeretainer` filter), `Project Based` (terracotta, toggles `projectbased` filter), `Invoiced YTD` (dark card: `totalBilledEquiv` formatted `"{N} DZD"`, client count badge).
4. **`ScreenPod` (`L988-1117`):** `ScreenCollectionToolbar` (search, status filter, advanced filter popover trigger, List/Grid toggle, CSV Export, active filter chips) + `TabTransitionPanel` wrapping `UniversalDataCollection<FreelanceClient>`.
5. **Overlays:** `KineticFilterModal`, `KineticSlideOverInspector` (Profile / Projects / Unbilled / conditional CRM 360° tabs), Add/Edit Client modal, Delete Client modal (with Cascade Delete toggle), `ClientSmartPassModal` (single or batch).

---

## 3. Data Shown
- **Store Selectors (`L84-103`):** `freelanceClients`, `freelanceProjects`, `timeLogs`, `freelanceInvoices`, `branches`, `currentBranch`, `crmCredentials`.
- **Table Columns (`clientColumns`, `L511-635`):**
  1. `client` (`sortable`): Initial square, `name`, `company || Private Client`, `· CRM Linked` badge if `crmPartyId`.
  2. `branch` (`sortable`): Resolved branch pill.
  3. `status`: `ActiveRetainer` / `ProjectBased` / raw `status`.
  4. `rate` (`sortable`): `hourlyRate` formatted in `client.currency` + `/h` + optional `{monthlyRetainerHours}h Retainer`.
  5. `projects`: `{count} {t('free_nav_deliverables')}` (**missing locale key**).
  6. `unbilled`: `{hours}h · {amount}` if `unbilled.amount > 0`, else `0h`.
- **Sort & Filters:** Default client sort (`clientSortBy` / `clientSortDir`); pinned items pinned first (volatile `useState<Set<string>>`). Filterable by branch (`All` + per-branch counts), status (`all`, `activeretainer`, `projectbased`, `prospect`), and query.

---

## 4. Controls (`24` Direct AST Interactive Nodes + Shared Collection/Inspector Props — Reconciled)
- **Toolbar & Batch Bar (`L890-945`):**
  1. `L890` (`button`): Deselect all selected clients.
  2. `L897` (`button`): `Set Active Retainer` (`handleBatchSetRetainer` -> `runUndoBatch`).
  3. `L908` (`button`): `Set Project Based` (`handleBatchSetProject` -> `runUndoBatch`).
  4. `L919` (`button`): `CR80 Badges` (opens batch `ClientSmartPassModal`).
  5. `L933` (`button`): `Delete` (`handleBatchDelete` -> `runUndoBatch`, `cascade=false`).
- **Inspector Embedded Controls (`L1211, L1311`):**
  6. `L1211` (`button`): `Manage Deliverables` (`setScreen('scheduler')`, in Projects tab).
  7. `L1311` (`InspectorWideButton`): `Generate Invoice ({hours}h)` (`handleQuickBill`, in Unbilled tab).
- **Add / Edit Client Modal (`L1441-1617`, `14` interactive nodes):**
  8. `L1441` (`button`): Close modal `X`.
  9. `L1451` (`form`): Submit (`handleSubmitClient` — requires non-empty `name` & `email`).
  10. `L1453` (`LabelInput`): Full Name (`required`).
  11. `L1464` (`LabelInput`): Company.
  12. `L1477` (`LabelInput:email`): Email (`required`).
  13. `L1489` (`LabelInput:tel`): Phone.
  14. `L1503` (`LabelSelect`): Currency (`DZD (DA)`, `EUR (€)`, `USD ($)` — defaults to hardcoded `'DZD'`).
  15. `L1521` (`LabelInput:number`): Hourly Rate (defaults to hardcoded `3500`, ignores `categorySettings.defaultHourlyRate`).
  16. `L1531` (`LabelSelect`): Status (`ActiveRetainer`, `ProjectBased`, `Prospect`, `Archived`).
  17. `L1564` (`LabelInput:number`, conditional on `ActiveRetainer`): Monthly Retainer Hours.
  18. `L1577` (`LabelInput:number`, conditional on `ActiveRetainer`): Monthly Flat Fee.
  19. `L1596` (`LabelTextarea`): Notes.
  20. `L1608` (`Button`): Cancel.
  21. `L1611` (`Button:submit`): Save Changes / Create Client.
- **Delete Client Modal (`L1674-1694`, `3` interactive nodes):**
  22. `L1674` (`LiveSwitch`): Cascade Delete toggle (`deleteCascade`).
  23. `L1683` (`Button`): Cancel.
  24. `L1694` (`AtriumButton` danger): Delete (`deleteFreelanceClient(id, deleteCascade)`).

*(Plus `UniversalDataCollection` row hover/fan actions (`Details`, `Start Timer`, `Delete`), `DetailActions` (`Open`, `Start Timer`, `Edit`, `Quick Bill`, `Delete`), inline `customActions` (`Play` / `Bill`), Pin toggle, and Inspector Quick Actions + `Customer360Panel` + `ClientSmartPassModal`.)*

---

## 5. Row & Bulk Actions
- **Row Fan (`L436-463`):** `Details`, `Start Timer`, `Delete`.
- **Detail Actions (`L465-509`):** `Open`, `Start Timer`, `Edit`, optional `Quick Bill ({h}h)` when `unbilled.count > 0`, `Delete`.
- **Bulk Bar (`L876-946`):** Deselect, `Set Active Retainer`, `Set Project Based`, `CR80 Badges`, `Delete` (`cascade=false`).

---

## 6. Detail Drawers & Inspectors (`L1134-1415`)
`KineticSlideOverInspector<FreelanceClient>` with `3`–`4` tabs:
- `profile`: Quick Actions (`Start Timer`, `Edit`, `Smart Pass`, conditional `Quick Bill`), Contact Info (`email`, `phone`, `country · currency`, optional `crmPartyId`), Contract Terms (`hourlyRate`, `monthlyRetainerHours`).
- `projects`: Active project list (`stage` badge + logged/estimated hours) + `'Manage Deliverables'` link to `'scheduler'` + editable `InspectorNotesField` (`updateFreelanceClient(notes)`).
- `unbilled`: `InspectorBigStat` + unbilled logs list (up to 6 rows) + `'Generate Invoice'` wide button.
- `crm360` *(only if `isPhase2_5Enabled()`)*: `<Customer360Panel sourceVertical="freelance_solo" entityType="freelance_client" ... />`.

---

## 7. Modals & Toasts
- Add/Edit Client modal, Delete Confirmation modal (`alertdialog` with `deleteCascade` switch), `ClientSmartPassModal` (single or batch).
- Toasts: `startTimer` success toast (`L357`), `Quick Bill` error toast (`L373`), `Pinned`/`Unpinned` info toast (`L1066,L1075`, hardcoded EN), `Smart Pass` toast (`L1762`).

---

## 8. Print & Export
- **CSV Export (`L637-696`):** `atrium_freelance_clients_YYYY-MM-DD.csv`, `18` columns including `QR Token`, `Barcode EAN-13`, `RFID UID`, `NFC UID` (respects `sortedClients` filters).
- **Badge Print (`ClientSmartPassModal`):** CR80 PVC card generation from row or batch selection.

---

## 9. States & 10. Role Differences
- Shows `SkeletonCollectionScreen` while syncing if empty; empty state CTA opens Add Client modal.
- **Role Differences:** Zero internal RBAC checks inside `FreelanceClientsView.tsx` (`lead_consultant` and `owner` share identical full delete/cascade-delete/quick-bill capabilities).

---

## 11. Vocabulary & 12. Effect Trace
- **Confirmed Missing Locale Key (`3` occurrences, `L409,421,612`):** `t('free_nav_deliverables', language)` is absent from `en.json`, `fr.json`, and `ar.json` -> renders literal `'free_nav_deliverables'` (`CONFIRMED`).
- **Hardcoded Strings:** Pin/Unpin toasts (`'Pinned'`, `'Unpinned'`), `'Smart Pass'`, `'RETAINER VIP'`/`'CLIENT PROJET'` (`L1725`), `'Close modal'`, `'contact@company.com'`, `'Algeria'` default country, etc.
- **Effect Trace:** Create/Edit/Delete Client -> `store.ts` + Supabase `freelanceService` (**REAL**); Start Timer -> `startTimerAction` (**REAL**); Quick Bill -> `billUnbilledHours` (**REAL**); Smart Pass Bind/Revoke -> `upsertCrmCredential`/`revokeCrmCredential` (**REAL**); Pin state -> React `useState` (**VOLATILE**).

---

## 13. Observations (Evaluation Only)
- **O-FREE-CLI-01 (Missing Translation Key `free_nav_deliverables`):** Rendered visibly on every client row (`Projects` badge, `L612`) and row meta sublines (`L409,421`) (`CONFIRMED`).
- **O-FREE-CLI-02 (`defaultHourlyRate` & `businessConfig.currency` Ignored on Client Intake):** `handleOpenAddModal` (`L270-271`) hardcodes `currency: 'DZD'` and `hourlyRate: 3500` rather than reading `businessConfig.categorySettings.defaultHourlyRate` (`45`/`2500`/`6000`) or `businessConfig.currency` (`CONFIRMED`). Note also `handleSubmitClient` (`L319`) writes raw `formData` state into `selectedClient` even before async store sync (`minor UI divergence`).
- **O-FREE-CLI-03 (Unconverted `Invoiced YTD` Dark KPI & Missing Filter Section):** Dark KPI (`L980`) sums `totalBilledEquiv` using `freelanceInvoices` or `lifetimeBilled` formatted strictly with `' DZD'` even if clients bill in `EUR`/`USD` (`CONFIRMED`). And `pinnedClientIds` (`L137`) resets on navigation/reload (`VOLATILE`).
