# Screen Sheet — `freelance_solo`: Proposals & Client Contracts (`registrations`)

## 1. Header
- **Category & Roles:** `freelance_solo`; allowed in `roleCatalog.ts` for `owner` (`L887`) and `lead_consultant` (`L928`).
- **Route / Screen Key:** `registrations` (`CONFIRMED`: `src/App.tsx:1457-1458`).
- **File:** `src/components/screens/freelance/FreelanceProposalsView.tsx` (`2261L`; `59` AST interactive nodes).
- **How Reached:** Sidebar (`terminology.registration` / `'Proposals'`, `Sidebar.tsx:645-649`), Home card `solo-proposals` or Quick Action `solo-proposal` (`registrations`), or Command Palette (`registrations`).
- **What It Is For (1 line):** Commercial proposal pipeline with one-click conversion into active projects/deliverables, paired with a preset-driven Client Contract builder (MSA, NDA, IP release) and electronic signature lock.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L915-941`):** Dynamic icon, title (`free_prop_title` vs `free_depth_tab_contracts`), and primary CTA (`New Proposal` vs `New Contract`).
2. **Workspace `BeadTabs` (`L943-952`):** `proposals` | `contracts`.
3. **In `contracts` tab (`L964-1101`):** `2`-col card grid of `clientContracts` with rendered text preview, `Sign & Lock` & `Delete` buttons (when `draft`), and cryptographic signature metadata (`signerName`, `signatureHash`) when `signed`.
4. **In `proposals` tab (`L1104-1348`):**
   - `ScreenKpiBanner` (`Pending Review`, `Active Pipeline`, `Won Contracts Value` — latter two format un-converted sums via `formatCurrencyAmount(n, 'EUR')`).
   - `ScreenPod` containing `ScreenCollectionToolbar`, conditional Bulk Bar (`selectedProposalIds.size > 0`), and `UniversalDataCollection<FreelanceProposal>` (List/Grid).
5. **Overlays (`L1351-2258`):** `KineticFilterModal`, `KineticSlideOverInspector` (`summary`, `scope`, `terms`), + **5 Modals**: Draft Proposal, Edit Proposal Scope & Terms, Delete Proposal Confirmation, New Client Contract, Sign & Lock Contract.

---

## 3. Data Shown
- **Store Selectors (`L88-107`):** `freelanceProposals`, `freelanceClients`, `contractTemplates`, `clientContracts`, `account`, `branches`, `currentBranch`.
- **KPIs (`proposals`, `L309-324,1105-1156`):** `draftOrPendingProposals.length`, `pipelineValue` (sum of `Pending.proposedBudget`), `wonValue` (sum of `Accepted.proposedBudget`).
- **Table Columns (`L530-653`):** `title` (title + `clientName · clientCompany`), `branch`, `budget` (`proposedBudget`, `pricingModel · estimatedTimelineWeeks wks`), `status` (`Signed & Active` / `Declined` / `Pending`), `validUntil`.
- **Contracts (`L1014-1096`):** `contractNumber`, status badge (`Signed` lock or `Draft`), `title`, `clientName · effectiveDate · contractValue`, `<pre>` rendered body, signature audit footer (`signerName`, `signatureHash`).

---

## 4. Controls (`59` Direct AST Interactive Nodes — Reconciled)
- **Workspace & Contracts (`L943-1070`, `5` nodes):** `L943` (`BeadTabs`), `L973` (`New Contract` pod CTA), `L1002` (Empty state `New Contract`), `L1056` (`Sign & Lock` per draft contract), `L1070` (`Delete` per draft contract).
- **Proposals Bulk Bar (`L1210-1243`, `4` nodes):** Deselect (`L1210`), `Mark Accepted` (`L1217`), `Mark Declined` (`L1230`), `Delete` (`L1243`).
- **Inspector Embedded (`L1491`):** `InspectorWideButton` `Convert to Project` (in `terms` tab when `Pending`).
- **Modal 1 — Draft Proposal (`L1591-1763`, `16` nodes):** Close `X` (`L1591`), `form` (`L1600`), Client Contact (`L1602`), Company (`L1614`), Email (`L1626`, placeholder `'contact@company.com'`), Engagement Title (`L1639`), Executive Summary (`L1651`), `+ Add Item` button (`L1666`), Scope Item input (`L1678`), Remove Scope Item (`L1689`), Currency (`L1703`, default `EUR` / or state), Budget (`L1718`), Est. Weeks (`L1731`), Valid Until (`L1748`), Cancel (`L1760`), Save Proposal (`L1763`).
- **Modal 2 — Edit Proposal Scope (`L1804-1995`, `15` nodes):** Close `X` (`L1804`), `form` (`L1813`), Contact (`L1815`), Company (`L1828`), Proposal Title (`L1841`), Executive Overview (`L1858`), `+ Add Item` (`L1878`), Scope Item input (`L1894`), Remove Scope Item (`L1911`), Currency (`L1929`), Budget (`L1947`), Est. Weeks (`L1963`), Valid Until (`L1980`), Cancel (`L1992`), Save Changes (`L1995`). *(Note: `pricingModel` & `clientEmail` are omitted from Edit Proposal form UI even though present on state & submitted.)*
- **Modal 3 — Delete Proposal (`L2044-2047`, `2` nodes):** Cancel (`L2044`), Confirm Delete (`L2047`).
- **Modal 4 — New Client Contract (`L2083-2191`, `11` nodes):** Close `X` (`L2083`), `form` (`L2092`), Client (`L2094`), Template (`L2107`), Contract Title (`L2121` — **missing key `free_prop_field_title`**), Effective Date (`L2133`), Contract Value (`L2144`), Currency (`L2155` — **missing key `common_currency`**), Scope Summary (`L2170` — **missing key `free_prop_scope_items`**), Cancel (`L2188`), Save Contract (`L2191`).
- **Modal 5 — Sign & Lock Contract (`L2218-2250`, `5` nodes):** Close `X` (`L2218`), `form` (`L2227`), Signer Full Name (`L2236`), Cancel (`L2247`), Sign & Lock (`L2250`).

---

## 5–8. Row Actions, Inspector, Modals & Export
- **Row Fan & Detail Actions (`L464-528`):** `Details`/`Open`, `Edit`, `Convert to Project` (`Pending` only in detail bar; custom quick icon renders on *all* rows at `L1328-1336`!), `Delete`.
- **Inspector (`L1366-1571`):** `summary` (Quick Actions: `Convert to Project`, `Edit`, `Decline`; BigStat; Client contact), `scope` (Scope bullet list + editable Overview notes), `terms` (Budget, Pricing Model, Timeline, Valid Until, `Convert to Project` button).
- **CSV Export (`L655-690`):** `atrium_freelance_proposals_YYYY-MM-DD.csv` (`12` columns, Proposals only; Contracts have no export or print).

---

## 9. States & 10. Role Differences
- `SkeletonCollectionScreen` on `proposals` tab only when empty & syncing; Contracts tab skips skeleton loader (`L888`).
- **Role Differences:** Zero internal RBAC checks between `owner` and `lead_consultant` (both can delete proposals/contracts, convert proposals -> projects, and lock contracts).

---

## 11. Vocabulary & 12. Effect Trace
- **Missing Locale Keys (`3` unique keys flagged in `cat_freelance.json`):** `free_prop_field_title` (`L2123`), `common_currency` (`L2157`), `free_prop_scope_items` (`L2172`) all missing across `en.json`, `fr.json`, `ar.json` -> render raw translation key IDs in the Contract modal (`CONFIRMED`).
- **Hardcoded Strings:** `'Close'`, `'contact@company.com'`, `'Remove item'`, `'Studio Provider'`, `'Client'`.
- **Effect Trace:** Create/Edit/Delete/Batch Status Proposal -> `store.ts` + Supabase (`REAL`); Convert Proposal -> `convertProposalToProject` creates client (if missing) + project + deliverables + sets `Accepted` (`REAL`, navigates to `'scheduler'`); Create/Sign/Delete Contract -> `store.ts` + Supabase (`REAL`); Pinning -> volatile `useState`.

---

## 13. Observations (Evaluation Only)
- **O-FREE-PROP-01 (`3` Missing Locale Keys in New Contract Modal):** `free_prop_field_title` (`L2123`), `common_currency` (`L2157`), and `free_prop_scope_items` (`L2172`) have no entries in any locale file, displaying raw key strings to users in EN/FR/AR (`CONFIRMED`).
- **O-FREE-PROP-02 (Unconverted Multi-Currency KPI Sums & Ungated Convert Action):** `Active Pipeline` (`L1134`) and `Won Contracts Value` (`L1149`) sum `proposedBudget` across mixed currencies (`DZD`/`EUR`/`USD`) and format with `'EUR'` (`CONFIRMED`). Row `customActions` (`L1328-1336`) exposes the `Convert to Project` icon on **already Accepted or Declined** proposals as well (`Pending` check is only in `getProposalDetailActions` and Inspector).
- **O-FREE-PROP-03 (`Draft`/`Edit` Proposal Modal Omits `pricingModel` Selector & `Edit` Omits `clientEmail`):** Although `formData.pricingModel` and `editFormData.pricingModel` are passed on submit, neither modal renders a `LabelSelect` control for `pricingModel` (always stays default `'Fixed'` or existing value) (`CONFIRMED`).
