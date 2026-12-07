# Screen Sheet — `project_milestone`: Sub-Panels & Modals (`ProjectGanttPanel`, `ProjectBillingPortalPanel`, `ProjectTimesheetsPanel`, `CcpSlipModal`, `MobilePhoneSimulator`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: imported inside `ProjectDirectionView.tsx`, `ProjectChefProjetView.tsx`, `ProjectComptaView.tsx`, `ProjectSuperviseurView.tsx`, and `WebsiteProjectTalentSignupPanel.tsx`).
- **Component Scope & Interactive Counts (`cat_project.json`):**
  1. **`ProjectGanttPanel.tsx`** (`434L`, `13` AST interactive nodes) — mounted on `'gantt'` tab in `ProjectDirectionView` (`L3044`) & `ProjectChefProjetView` (`L1649`).
  2. **`ProjectBillingPortalPanel.tsx`** (`886L`, `19` AST interactive nodes) — mounted on `'billing_portal'` (`ProjectDirectionView:3053`) & `'billing'` (`ProjectChefProjetView:1660`).
  3. **`ProjectTimesheetsPanel.tsx`** (`488L`, `15` AST interactive nodes) — mounted on `'timesheets'` (`ProjectDirectionView:3062`, `ProjectChefProjetView:1671`).
  4. **`CcpSlipModal.tsx`** (`353L`, `6` AST interactive nodes) — mounted in `ProjectComptaView` (`L2256`).
  5. **`MobilePhoneSimulator.tsx`** (`138L`, `2` AST interactive nodes) — mounted in `ProjectSuperviseurView` (`L1955`) & `WebsiteProjectTalentSignupPanel` (`L214`).
- **Total AST Interactive Nodes Reconciled:** `55` (`13 + 19 + 15 + 6 + 2`).
- **What Each Is For (1 line each):**
  - `ProjectGanttPanel`: Milestone creation, dependency tagging, and timeline bar schedule viewer with binary `0% <-> 100%` completion toggle.
  - `ProjectBillingPortalPanel`: Project currency/FX configurator, milestone partial-billing composer, Unified Invoicing/Payments ledger, and simulated Client BAT Approval Portal with revision-loop enforcement.
  - `ProjectTimesheetsPanel`: Team hour logging form, capacity/utilization KPIs & leaderboard, and recent time-log approval/deletion list.
  - `CcpSlipModal`: Algérie Poste SFP 01 A4 mandate preview, QR/Code128 verification artifact, PNG/SVG exporter, share sheet, and print confirmation trigger.
  - `MobilePhoneSimulator`: `390px` smartphone vs desktop frame toggle wrapper for previewing PWA field forms.

---

## 2. Layout
1. **`ProjectGanttPanel` (`L108-432`):** Header card (project window dates, overdue count, project filter select, `'+ Add Milestone'` toggle) -> collapsible Add Milestone `<form>` card -> EmptyState OR horizontal-scroll timeline table (`4` grid cols: Task, Dates, Timeline bar, Progress %).
2. **`ProjectBillingPortalPanel` (`L278-884`):** Header card (project selector, `'Billing'` vs `'Client Portal'` toggle buttons, FX bar with `DZD/EUR/USD` currency, FX rate, `'Apply FX'`, and `'Create Quote'` button) -> either:
   - **`subView === 'billing'` (`L413-656`):** Milestones Partial Billing card -> Unified Documents card -> conditional `UnifiedPaymentsLedgerPanel`.
   - **`subView === 'portal'` (`L658-829`):** Reviewer Name card -> 2-column grid of per-BAT approval/revision cards with inline decision history.
   - **Modals (`L833-882`):** `UnifiedInvoiceComposerModal`, `UnifiedInvoicePrintModal`, `UnifiedPaymentModal`.
3. **`ProjectTimesheetsPanel` (`L111-486`):** `4`-card KPI grid -> `3`-col split grid: Left `'Log Time'` `<form>` + Right Utilization Leaderboard card & Recent Logs list (`slice(0, 20)`).
4. **`CcpSlipModal` (`L62-351`):** `KineticModalShell` (`max-w-3xl`, `isPrintModal`) -> Non-print toolbar (`PNG`, `SVG`, `Partager`, `Print (A4)`, `X`) -> Yellow SFP 01 A4 form preview (`useResolvedPrintTemplate('pm_ndf', 'receipt')` header, legal IDs, beneficiary/amount box, CCP number/key box, amount in French & Arabic words, IsoQrSvg + Code128 barcode) -> Footer compliance note & Close button -> nested `ShareArtifactModal`.
5. **`MobilePhoneSimulator` (`L27-136`):** Viewport Control Bar (`Mobile` | `Desktop` mode toggle) -> either `390px` smartphone frame with static status bar (`time`, dynamic island, `5G` / Wi-Fi / Battery icons) + scrollable `{children}` + home bar, or plain desktop `<ScreenPod>` card.

---

## 3. Data Shown
- **`ProjectGanttPanel`:** `projects`, `milestones`, computed `buildGanttTimelineItems` (`windowStart`, `windowEnd`, `totalDays`, `overdueCount`, per-item `progressPct`, `leftPct`, `widthPct`, `isOverdue`), optional `amountDzd` & dependency title (`Link2`). *(Live store slices passed via props.)*
- **`ProjectBillingPortalPanel`:**
  - Store slices (`L72-79`): `unifiedDocuments`, `unifiedPayments`, `currentUser`.
  - Props (`L50-53`): `projects`, `milestones`, `deliverables`, `portalReviews`.
  - Computed via `projectDepth.ts` (`L98-129,445`): `projectCurrency`, `projectFxRate`, `projectDocs` (`isUnifiedDocumentLinkedToProject`), `projectPayments`, `invoiceability` (`milestoneTotalDzd`, `alreadyInvoicedDzd`, `remainingBillableDzd`, `eligible`).
- **`ProjectTimesheetsPanel`:** Props `projects`, `milestones`, `staff`, `timesheets`; computed `computeTeamUtilization(timesheets, 40)`: `totalLoggedHours`, `overallUtilizationPct`, `overallBillabilityPct`, `totalBillableHours`, `totalLaborCostDzd`, leaderboard `rows`, and `timesheets.slice(0, 20)`. *(Note: KPIs, leaderboard, and logs compute over global `timesheets` prop rather than filtering by `effectiveProject`.)*
- **`CcpSlipModal`:** Prop `slip: PMCcpSlip`, `currentBusiness`, `currentBusinessConfig?.fiscalProfile`, `ccpTemplate = useResolvedPrintTemplate('pm_ndf', 'receipt')`, `legalIdLines`, `slipVerifyUrl` (`ATRIUM:CCP:{ccpNumber}:{transactionReference}`).
- **`MobilePhoneSimulator`:** Formatted local `currentTime`, `title`, `subtitle`, and arbitrary `{children}`.

---

## 4. Controls
*(Reconciles `1:1` with all `55` AST-extracted interactive nodes across the 5 files in `cat_project.json`.)*

### 4A. `ProjectGanttPanel.tsx` (`13/13`)
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L136` | `LabelSelect` | `t('pm_depth_filter_project')` | Always (`'all'` + `projects`) | `setFilterProjectId` (+ calls `onSelectProjectId(val)` & `setMsProjectId(val)` if `val !== 'all'`) |
| `L155` | `AtriumButton` | `t('pm_depth_add_milestone')` | Disabled if `projects.length === 0` | Toggles `showAddMilestone` |
| `L171` | `form` | New Milestone Form | `showAddMilestone && projects.length > 0` | `handleAddMilestoneSubmit` |
| `L181` | `LabelSelect` | `t('pm_depth_project_label')` | Form open | `setMsProjectId` |
| `L190` | `LabelInput` | `t('pm_depth_milestone_title')` | Form open (`required`) | `setMsTitle` |
| `L206` | `LabelSelect` | `t('pm_depth_milestone_phase')` | Form open (`7` phases) | `setMsPhase` |
| `L223` | `LabelInput` (date) | `t('pm_dir_field_start_date')` | Form open | `setMsStartDate` |
| `L232` | `LabelInput` (date) | `t('pm_dir_field_end_date')` | Form open (`required`) | `setMsTargetDate` |
| `L242` | `LabelInput` (number) | `t('pm_depth_milestone_amount')` | Form open | `setMsAmountDzd` |
| `L252` | `LabelSelect` | `t('pm_depth_depends_on')` | Form open (`None` + milestones of `msProjectId`) | `setMsDependsOnId` |
| `L268` | `AtriumButton` | `'Annuler'` / `'Cancel'` / `'إلغاء'` | Form open | `setShowAddMilestone(false)` |
| `L276` | `AtriumButton` (submit) | `t('pm_depth_save_milestone')` | Form open | Submits form -> `onUpsertMilestone` |
| `L332` | `button` (per milestone row) | `aria-label` `'Complete {title}'` / `'Mark {title} pending'` | Milestone row | `onApproveMilestonePartial(msObj.id, msObj.isCompleted ? 0 : 100)` |

### 4B. `ProjectBillingPortalPanel.tsx` (`19/19`)
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L301` | `LabelSelect` | `t('pm_depth_project_label')` | `activeProject` exists | `handleProjectChange` |
| `L314` | `button` | `t('pm_depth_tab_billing')` (`projectDocs.length`) | Always | `setSubView('billing')` |
| `L326` | `button` | `t('pm_depth_tab_portal')` (`projectDeliverables.length`) | Always | `setSubView('portal')` |
| `L352` | `LabelSelect` | `t('pm_depth_currency_label')` (`DZD`, `EUR`, `USD`) | Always | `setFxDraftCurrency` + resets `fxDraftRate` to default |
| `L371` | `LabelInput` (number) | `t('pm_depth_fx_rate_label')` | **Disabled** when `fxDraftCurrency === 'DZD'` | `setFxDraftRate` |
| `L382` | `AtriumButton` | `t('pm_depth_apply_fx')` | Always | `updatePmProjectConfig(activeProject.id, { currency, fxRateToDzd })` |
| `L398` | `AtriumButton` | `t('pm_depth_create_quote_btn')` | `isPhase2_5Enabled()` | `handleOpenQuoteComposer` -> opens `UnifiedInvoiceComposerModal` (`devis`) |
| `L488` | `input` (number, `0..100`) | `Approved percent for {ms.title}` | `subView === 'billing'`, per milestone | `setPartialDraftPctById` |
| `L503` | `AtriumButton` | `t('pm_depth_validate_partial_btn')` | `subView === 'billing'`, per milestone | `approvePmMilestonePartial(ms.id, currentPct)` |
| `L512` | `AtriumButton` | `t('pm_depth_bill_milestone_btn')` | `subView === 'billing' && isPhase2_5Enabled()`, **disabled** if `!invoiceability.eligible` | `handleBillMilestone(ms)` -> opens `UnifiedInvoiceComposerModal` (`facture`) |
| `L594` | `AtriumButton` | `'Émettre Officiel'` / `'Issue Official'` / `'إصدار رسمي'` | `doc.status === 'Draft'` | `issueUnifiedDocument(doc.id)` |
| `L603` | `AtriumButton` | `'Imprimer'` / `'Print'` / `'طباعة'` | Per unified doc | `setPrintDoc(doc)` (`UnifiedInvoicePrintModal`) |
| `L616` | `AtriumButton` | `'Encaisser (6.2)'` / `'Collect (6.2)'` | `isPhase2_5Enabled() && status !== 'Draft' && docType === 'facture' && balanceDueCentimes > 0` | `setPaymentDoc(doc)` (`UnifiedPaymentModal`) |
| `L627` | `AtriumButton` | `'Avoir'` / `'Credit Note'` / `'إشعار دائن'` | `doc.status !== 'Draft' && doc.docType === 'facture'` *(not gated by `isPhase2_5Enabled`)* | `createCreditNoteForDocument(doc.id, 'Ajustement facturation projet')` |
| `L678` | `LabelInput` | `t('pm_depth_portal_reviewer')` | `subView === 'portal'` | `setPortalReviewerName` |
| `L759` | `LabelTextarea` | `t('pm_depth_portal_comment_label')` | `subView === 'portal'`, per BAT card | `setPortalCommentsById` |
| `L771` | `AtriumButton` | `t('pm_depth_portal_approve_btn')` | `subView === 'portal'`, per BAT card | `handlePortalAction(bat, 'approved')` |
| `L780` | `AtriumButton` | `t('pm_depth_portal_revision_btn')` | `subView === 'portal'`, per BAT card | `handlePortalAction(bat, 'revision_requested')` |
| `L790` | `AtriumButton` | `t('pm_depth_portal_override_btn')` | `subView === 'portal' && atLimit` (`revCount >= maxLoops`) | `handlePortalAction(bat, 'override_granted')` |

### 4C. `ProjectTimesheetsPanel.tsx` (`15/15`)
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L160` | `form` | `t('pm_depth_ts_log_title')` | Always | `handleSubmit` -> `onRecordTimesheet` |
| `L173` | `LabelSelect` | `t('pm_depth_project_label')` | Always | `setProjectId` |
| `L184` | `LabelSelect` | `t('pm_depth_milestone_optional')` | `projectMilestones.length > 0` | `setMilestoneId` |
| `L199` | `LabelSelect` | `t('pm_depth_ts_staff_member')` | `staff.length > 0` | `handleStaffSelect` |
| `L209` | `LabelInput` | `t('pm_depth_ts_staff_member')` | `staff.length === 0` (`required`) | `setCustomStaffName` |
| `L221` | `LabelInput` (date) | `t('pm_depth_ts_date')` | Always | `setWorkDate` |
| `L230` | `LabelInput` (number) | `t('pm_depth_ts_hours')` | Always (`required`) | `setHoursWorked` |
| `L240` | `LabelInput` (number) | `t('pm_depth_ts_cost_rate')` | Always | `setHourlyCostDzd` |
| `L249` | `LabelInput` (number) | `t('pm_depth_ts_bill_rate')` | Always | `setHourlyBillDzd` |
| `L260` | `LabelInput` (number) | `t('pm_depth_ts_daily_capacity')` | Always | `setCapacityHours` |
| `L270` | `LabelInput` | `t('pm_depth_ts_task_summary')` | Always (`required`) | `setTaskSummary` |
| `L295` | `LiveSwitch` | `t('pm_depth_ts_billable_toggle')` | Always (default `true`) | `setBillable` |
| `L302` | `AtriumButton` (submit) | `t('pm_depth_ts_submit')` | **Disabled** if `!effectiveProject \|\| !taskSummary.trim()` | Submits `handleSubmit` |
| `L455` | `button` (per entry row) | `'Valider'` / `'Approve'` (`aria-label`) | `ts.approvalStatus !== 'approved'` (up to 20 shown) | `onApproveTimesheet(ts.id)` |
| `L466` | `button` (per entry row) | `aria-label="Delete timesheet {taskSummary}"` | Always on listed entries (max 20) | `onDeleteTimesheet(ts.id)` |

### 4D. `CcpSlipModal.tsx` (`6/6`)
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L89` | `AtriumButton` | `'PNG'` | Modal open | Renders QR+Code128 label & downloads `ccp-{ccpNumber}.png` |
| `L108` | `AtriumButton` | `'SVG'` | Modal open | Exports composite SVG & downloads `ccp-{ccpNumber}.svg` |
| `L127` | `AtriumButton` | `'Partager'` / `'مشاركة'` | Modal open | `setShareOpen(true)` (`ShareArtifactModal`) |
| `L135` | `AtriumButton` | `t('common_print') (A4)` | Modal open | `onMarkPrinted(slip.id)` + `window.print()` |
| `L143` | `button` | `""` (`X` icon) | Modal open | `onClose()` |
| `L323` | `button` | `t('common_close')` | Modal open | `onClose()` |

### 4E. `MobilePhoneSimulator.tsx` (`2/2`)
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L60` | `button` | `t('pm_sim_mobile_mode')` | Always | `setMode('mobile')` |
| `L74` | `button` | `t('pm_sim_desktop_mode')` | Always | `setMode('desktop')` |

---

## 5. Row and Bulk Actions
- None of the 5 sub-panels/modals implement checkboxes or bulk selection bars; all actions are per-item inline buttons (`Complete/Pending` milestone, `Validate %` / `Bill`, `Issue` / `Print` / `Collect` / `Credit Note`, `Approve` / `Delete` timesheet).

---

## 6. Detail Drawers and Inspectors
- None of the 5 sub-components mount Slide-Over Inspectors.

---

## 7. Modals and Popups
- **`CcpSlipModal`** is itself a `KineticModalShell` (`L62`) and nests **`ShareArtifactModal`** (`L334`).
- **`ProjectBillingPortalPanel`** mounts **`UnifiedInvoiceComposerModal`** (`L835`), **`UnifiedInvoicePrintModal`** (`L859`), and **`UnifiedPaymentModal`** (`L865`) when `isPhase2_5Enabled()` is true.
- **`MobilePhoneSimulator`** is rendered inside a modal in `ProjectSuperviseurView.tsx:1955` and inline inside `WebsiteProjectTalentSignupPanel.tsx:214`.

---

## 8. Print and Export
- **`CcpSlipModal` (`L89-142`):**
  - **A4 Print:** `printable-document print-format-a4` Algérie Poste SFP 01 mandate, honoring `useResolvedPrintTemplate('pm_ndf', 'receipt')` legal IDs & accent color, ISO QR verification URL, and Code128 barcode.
  - **PNG / SVG Downloads:** `ccp-{ccpNumber}.png` / `ccp-{ccpNumber}.svg` via `autoIdEngine`.
- **`ProjectBillingPortalPanel` (`L603,859`):** Printable A4/Thermal Unified Invoice via `UnifiedInvoicePrintModal`.

---

## 9. States
- **Empty:**
  - `ProjectGanttPanel` (`L284-295`): `EmptyState` (`t('pm_depth_gantt_empty_title')`) when zero projects/milestones match.
  - `ProjectBillingPortalPanel`: EmptyState when `!activeProject` (`L259-275`), `projectMilestones.length === 0` (`L431`), `projectDocs.length === 0` (`L543`), or `projectDeliverables.length === 0` (`L690`).
  - `ProjectTimesheetsPanel`: EmptyState leaderboard (`L335`) & empty text (`L387`) when `timesheets.length === 0`.
- **Error:** `ProjectBillingPortalPanel` stores per-BAT revision limit block errors in `portalErrorById` (`L243,752`).
- **Truncation:** `ProjectTimesheetsPanel` silently truncates recent entries at `.slice(0, 20)` (`L393`) and `ProjectBillingPortalPanel` truncates client portal history at `.slice(0, 4)` (`L807`).

---

## 10. Role Differences
- None of these 5 components check `activePmRole` or read-only flags internally (`CONFIRMED`). Access control depends solely on whether parent containers mount them (e.g., `ProjectDirectionView` mounts Gantt & Timesheets on `gantt`/`timesheets` tabs even for `account_director`).

---

## 11. Vocabulary
- **`ProjectGanttPanel`:** `17` `t()` keys (`0` missing) + `3` AST-flagged hardcoded strings (English `aria-label` at `L334`).
- **`ProjectBillingPortalPanel`:** `24` `t()` keys (`0` missing) + `5` hardcoded strings (French reason `'Ajustement facturation projet'` at `L634` and `'Jalon: ... (valide)'` at `L216`).
- **`ProjectTimesheetsPanel`:** `16` `t()` keys (`0` missing) + `2` hardcoded strings (English `aria-label` at `L457,468`).
- **`CcpSlipModal`:** `16` `t()` keys (`0` missing) + `3` hardcoded strings (`'Partager'` lacks EN branch at `L133`; PNG/SVG subtitle uses `'DA'`).
- **`MobilePhoneSimulator`:** `3` `t()` keys (`0` missing) + `1` hardcoded string (`'5G'` badge).

---

## 12. What Each Control Does

| Component / Control | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `ProjectGanttPanel`: Add Milestone (`L171`) & Toggle Completion (`L332`) | Data change | `REAL` (`upsertPmMilestone`, `approvePmMilestonePartial`) | `ProjectGanttPanel.tsx:81,340` |
| `ProjectGanttPanel`: Project filter (`L136`), Show Add toggle (`L155`) | UI state | `UI-ONLY` | `ProjectGanttPanel.tsx:141,160` |
| `ProjectBillingPortalPanel`: Apply FX (`L382`) | Data change | `REAL` (`updatePmProjectConfig`) | `ProjectBillingPortalPanel.tsx:387` |
| `ProjectBillingPortalPanel`: Validate Partial % (`L503`) | Data change | `REAL` (`approvePmMilestonePartial`) | `ProjectBillingPortalPanel.tsx:507` |
| `ProjectBillingPortalPanel`: Create Quote (`L398`), Bill Milestone (`L512`), Issue Official (`L594`), Collect Payment (`L616`), Credit Note (`L627`) | Data change | `REAL` (`UnifiedInvoiceComposerModal`, `issueUnifiedDocument`, `UnifiedPaymentModal`, `createCreditNoteForDocument`) | `ProjectBillingPortalPanel.tsx:403,517,598,621,632,835-880` |
| `ProjectBillingPortalPanel`: Client Portal Approve / Request Revision / Override (`L771,780,790`) | Data change | `REAL` (`submitClientPortalDeliverableReview`) | `ProjectBillingPortalPanel.tsx:236` |
| `ProjectBillingPortalPanel`: Project selector (`L301`), SubView toggle (`L314,326`), `%` input (`L488`), Reviewer & Comments drafts (`L678,759`) | UI state | `UI-ONLY` | `ProjectBillingPortalPanel.tsx:89-149` |
| `ProjectTimesheetsPanel`: Log Time (`L160`), Approve (`L455`), Delete (`L466`) | Data change | `REAL` (`recordPmTimesheet`, `approvePmTimesheet`, `deletePmTimesheet`) | `ProjectTimesheetsPanel.tsx:91,458,469` |
| `CcpSlipModal`: `'Print (A4)'` (`L135`) & `ShareArtifactModal` print callback (`L344`) | Print + Data change | `REAL` + `LOCAL-ONLY` (`onMarkPrinted(slip.id)` then `window.print()`) | `CcpSlipModal.tsx:54-59` |
| `CcpSlipModal`: `'PNG'` (`L89`), `'SVG'` (`L108`) | Export | `LOCAL-ONLY` (`downloadBlobFile`) | `CcpSlipModal.tsx:103,122` |
| `CcpSlipModal`: `'Partager'`, Close buttons | UI state | `UI-ONLY` | `CcpSlipModal.tsx:131,144,324` |
| `MobilePhoneSimulator`: `'Mobile'` / `'Desktop'` toggle (`L60,74`) | UI state | `UI-ONLY` | `MobilePhoneSimulator.tsx:62,76` |

---

## 13. Observations (Evaluation Only)
- **O-PMMOD-01 (`ProjectGanttPanel` Dependency Prerequisite & Partial Progress Not Enforced):** Selecting `dependsOnMilestoneId` renders a `<Link2>` badge, yet `L339` lets users toggle any milestone to `100%` complete regardless of prerequisite status, and Gantt only supports binary `0% <-> 100%` (`partialPct` editing requires `ProjectBillingPortalPanel`) (`CONFIRMED`).
- **O-PMMOD-02 (`ProjectBillingPortalPanel` Local State Drift, Ungated `'Avoir'`, & Unauthenticated Portal Override):**
  1. `fxDraftCurrency`, `fxDraftRate`, and `portalReviewerName` (`L98-102,145`) sync on dropdown change (`handleProjectChange`) but not when `selectedProjectId` changes from parent props.
  2. `'Avoir'` (`createCreditNoteForDocument`, `L627`) is **not gated behind `isPhase2_5Enabled()`** (unlike Quotes, Milestone Billing, and Payments), applies immediately without confirmation, is offered on already credited/voided `'facture'` docs, and hardcodes `'Ajustement facturation projet'` in French (`L634`).
  3. Any internal user viewing the `'Client Portal'` sub-view can overwrite `PortalReviewer`, approve BATs, or invoke `'Override Limit'` (`override_granted`, `L790`) directly without role restriction or confirmation (`CONFIRMED`).
- **O-PMMOD-03 (`ProjectTimesheetsPanel` Stale Milestone ID on Project Switch, Silent `hours <= 0` Failure, & Unfiltered Global Logs):**
  1. Switching `TsProject` (`L177`) does not clear `milestoneId`, allowing a submission to link a milestone from a different project.
  2. Submit button (`L308`) remains enabled when `hoursWorked <= 0`, while `handleSubmit` (`L86`) aborts silently with no validation feedback.
  3. Both KPIs (`utilization`) and Recent Logs (`timesheets.slice(0, 20)`) reflect all projects mixed together (`timesheets` beyond 20 entries are unreachable) (`CONFIRMED`).
- **O-PMMOD-04 (`CcpSlipModal` Optimistically Marks Printed & Untranslated `'Partager'`):** Clicking `'Imprimer (A4)'` (`L54`) triggers `markPmCcpSlipPrinted` unconditionally before the browser print dialog finishes, and `'Partager'` (`L133`) falls back to French in EN mode (`CONFIRMED`).
