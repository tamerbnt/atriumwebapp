# Screen Sheet — `membership_session`: History, Staff & Trainer Commissions, Lifecycle Modals

---

## Part A — Sales & Audit History (`history`)
### 1. Header
- **Category & Roles:** `membership_session`; allowed in `roleCatalog.ts:202-307` for `owner`, `club_manager`, `cashier_shop`, `branch_manager`, `hq_auditor` (`isReadOnlyAuditor: true`). *(Omitted for `'front_desk'`, `'coach'`, `'staff'`.)*
- **Route / Screen Key:** `history` (`CONFIRMED`: `src/App.tsx:2078-2079`).
- **File:** `src/components/screens/membership/MembershipHistoryView.tsx` (`983L`; `5` direct AST interactive nodes).
- **How Reached:** Sidebar `'History'`, Home `'Check-ins & History'` (`gym-history-main`), or Command Palette (`history`).
- **What It Is For (1 line):** Boutique POS sales ledger with refund/restock workflow, CSV export, and embedded Undo/Cancellation audit feed (`Annulations` filter).

### 2. Layout & Data Shown
- **Header (`ScreenHeaderBar`, `L537-545`):** Title `t('history_sales_ledger')` + Primary CTA `t('shop_title')` (`Boutique` -> `setScreen('shop')`).
- **KPI Banner (`ScreenKpiBanner`, `L548-598`):**
  1. `Tickets Encaissés` (valid non-voided sales count; click filters `'Paid'`).
  2. `Annulations & Remboursements` (count of voided sales + `'membership_session'`/`'settings'` `undoHistoryEntries`; click filters `'Annulations'`).
  3. Dark Card: `Recettes Boutique` (sums `totalRevenue` across valid `sales`; caption `'Bar, Équipements & Compléments'`).
- **Collection / Annulations Switch (`ScreenPod`, `L600-704`):**
  - When `statusFilter === 'Annulations'`: renders `<EmbeddedUndoHistoryPanel businessId={...} verticalFilter={['membership_session', 'settings']} />`.
  - Otherwise: `UniversalDataCollection` of `sales` (Customer/Walk-in, Payment Method, Date, Total Amount `DZD`, Status) + `KineticFilterModal` (Branch, Payment Method, Status) + `KineticSlideOverInspector` (`3` tabs: Overview, Items, Audit Trail) + Refund Modal (`L890-980`).
- **Excluded Slices (`CONFIRMED`):** Unlike `MembershipHomeView` (`gym-history-main` says `"Check-ins & History"`!), `MembershipHistoryView` renders **only POS `sales` and `undoHistoryEntries`**, omitting gate `memberCheckIns`, `walkInPasses`, and `unifiedPayments`.

### 3. Controls (`5` Direct AST Interactive Nodes — Reconciled)
| # | Line | Control | Location / Condition | Effect |
|---|---|---|---|---|
| 1 | `L530` | Toast dismiss `X` `button` | Floating toast banner (`refundSuccessToast`) | Clears `refundSuccessToast` (`UI-ONLY`). |
| 2 | `L805` | `'Process Refund & Restock Items'` `InspectorWideButton` | Inspector `'audit'` tab (`status !== 'Voided' && !== 'Refunded'`) | Opens Refund Modal (`UI-ONLY`; **no read-only auditor guard**). |
| 3 | `L935` | `'Reason *'` `LabelSelect` | Refund Modal (`5` **hardcoded English** reasons `L940-946`) | Sets `refundReason` (`UI-ONLY`). |
| 4 | `L952` | `'Cancel'` `AtriumButton` | Refund Modal | Closes Refund Modal (`UI-ONLY`). |
| 5 | `L955` | `'Confirm Refund'` `AtriumButton` | Refund Modal | Calls `refundSale(selectedSale.id, refundReason)`, sets local toast, clears selection (`REAL`). |

*CSV Export (`L380`):* `atrium-history-YYYY-MM-DD.csv` (`ID`, `Client`, `Items`, `Total`, `Method`, `Date`, `Status`; English headers).

---

## Part B — Staff Directory, Attendance, Payroll & Trainer Commissions (`staff`)
### 1. Header
- **Category & Roles:** `membership_session`; allowed in `roleCatalog.ts:202-307` for `owner`, `club_manager`, `branch_manager` (`canAccessStaff: true`).
- **Route / Screen Key:** `staff` (`CONFIRMED`: `src/App.tsx:2080-2081`).
- **Files:**
  - `src/components/screens/membership/MembershipStaffView.tsx` (`674L`; `1` direct AST interactive node — delegates CRUD/toolbar/pointage/payroll UI to `useStaffFoundation`, `StaffHeaderTray`, `StaffActionToolbar`, `StaffAttendanceSubView`, `StaffPayrollSubView`, `StaffInspectorDrawer`, `StaffModal`, `QuickPointageModal`)
  - `src/components/screens/membership/TrainerCommissionsPanel.tsx` (`301L`; `10` direct AST interactive nodes — mounted inside `payroll` sub-tab at `MembershipStaffView.tsx:620-627`)
- **How Reached:** Sidebar `'Staff & HR'` or Command Palette (`staff`).
- **What It Is For (1 line):** Club staff HR management covering directory, RFID/PIN attendance (`pointage`), Algerian payroll generation (`CNAS`/`IRG`), and coach/trainer PT commission ledger posting.

### 2. Controls (`1` Staff View + `10` Commissions Panel = `11` Direct AST Interactive Nodes — Reconciled)
- **`MembershipStaffView.tsx` (`1` Node):**
  1. `L386`: `BeadTabs` (`'directory'`, `'attendance'`, `'payroll'`). Enforces `foundation.canManagePayroll` / `canEditDirectory` permission checks inside `useStaffFoundation` (`L343+`).
- **`TrainerCommissionsPanel.tsx` (`10` Nodes):**
  1. `L131`: `'Post to Payroll'` `Button` (`post-trainer-commissions-btn`, visible when `pendingCommissions.length > 0`) -> calls `postTrainerCommissionsToPayroll(pendingIds, activeDraftRun?.id)` (`REAL`).
  2. `L142`: `'Record Commission'` `Button` (`add-trainer-commission-btn`) -> opens modal (`UI-ONLY`).
  3. `L233`: Modal Close `X` `button` (`UI-ONLY`).
  4. `L241`: `form` (`onSubmit=handleRecord`) -> calculates commission in centimes & calls `recordTrainerCommission` (`REAL`).
  5. `L242`: `'Coach / Trainer'` `LabelSelect` -> sets `staffId`.
  6. `L249`: `'Session / Pack Label'` `LabelInput` (required) -> sets `sourceLabel`.
  7. `L258`: `'Gross Revenue (DZD)'` `LabelInput` (number, default `'5000'`) -> sets `grossDzd`.
  8. `L266`: `'Rate (%)'` `LabelInput` (number, default `'15'`) -> sets `ratePct` *(ignores any global setting; manual percent entry)*.
  9. `L288`: `'Cancel'` `Button` -> closes modal.
  10. `L291`: `'Save Commission'` submit `Button` (disabled if `!staffId && staffList.length === 0`) -> submits form (`REAL`).

---

## Part C — Member Lifecycle Modals (`MemberLifecycleModals.tsx`)
### 1. Header
- **Opened From:** `MemberSlideOverInspector.tsx:486-523` & `MembershipMembersView.tsx`.
- **File:** `src/components/screens/membership/MemberLifecycleModals.tsx` (`866L`; `19` direct AST interactive nodes across `4` exported modals).
- **Exports:**
  1. `MemberFreezeModal` (`L186`): Freeze (`daysRequested` default `'14'`, `feeDzd` default `'0'`, recent-checkin active override checkbox + >=5 char reason) or Resume subscription (`freezeMemberSubscription` / `resumeMemberSubscription`).
     - **Policy Enforcement (`L28`):** Calls `previewSubscriptionFreeze` which checks `DEFAULT_FREEZE_POLICY.maxFreezeDaysPerCycle = 30` (`membershipDepth.ts:16`) — **hardcoded constant `30` days; does NOT read `categorySettings.maxFreezeDaysPerYear`**!
  2. `MemberPlanSwitchModal` (`L490`): Mid-cycle prorated plan switch (`targetPlanId` dropdown + prorated credit/difference card via `previewPlanSwitchProration`) -> calls `switchMemberPlanMidCycle`.
  3. `MemberSessionRefundModal` (`L677`): Refund unused sessions (`sessionsCount`, `adminFeeDzd`) with refund calculation (`previewUnusedSessionsRefund`) -> calls `refundMemberUnusedSessions`.
  4. `MemberQrPassModal` (`L829`): Thin wrapper over `<ClientSmartPassModal />` (`0` direct HTML buttons; handles `upsertCrmCredential` & `revokeCrmCredential`).

### 2. Controls (`19` Direct AST Interactive Nodes — Reconciled)
- `MemberFreezeModal` (`8`): `L217` Close `button`, `L227` `form`, `L258` Freeze Days `LabelInput`, `L266` Admin Fee `LabelInput`, `L317` Override `checkbox`, `L333` Override Reason `LabelInput`, `L395` Cancel `Button`, `L398` Confirm Freeze/Resume submit `Button`.
- `MemberPlanSwitchModal` (`5`): `L519` Close `button`, `L529` `form`, `L530` Target Plan `LabelSelect`, `L586` Cancel `Button`, `L589` Apply Plan Switch submit `Button`.
- `MemberSessionRefundModal` (`6`): `L709` Close `button`, `L719` `form`, `L721` Sessions Count `LabelInput`, `L729` Admin Fee `LabelInput`, `L786` Cancel `Button`, `L789` Confirm Refund submit `Button`.

---

## 13. Observations (Evaluation Only)
- **O-MEM-HST-01 (Read-Only Auditor Mutation, `shop` Route Conflict, Hardcoded Reasons, Missing Check-Ins):**
  - `MembershipHistoryView` lets `hq_auditor` (`isReadOnlyAuditor: true`) open and execute `'Process Refund & Restock Items'` (`L805, 955`), while its header CTA links to `'shop'` which is blocked for `hq_auditor` (`roleCatalog.ts:303`) (`CONFLICT`).
  - Home card `gym-history-main` (`CoreServiceHomeViews.tsx:604`) labels `'history'` as `"Check-ins & History"` / `"Dernières entrées au club"`, yet `MembershipHistoryView` renders POS product `sales` only and displays zero `memberCheckIns`.
  - Refund reason dropdown options (`L940-946`) and CSV headers (`L382`) are hardcoded English, and `'Annulations'` KPI filter mixes `'settings'` undo entries into the list (`L95`).
- **O-MEM-MOD-01 (`maxFreezeDaysPerYear` Hardcoded Constant Match):** `MemberFreezeModal` reads `DEFAULT_FREEZE_POLICY.maxFreezeDaysPerCycle = 30` from `membershipDepth.ts:16` rather than `businessConfig.categorySettings.maxFreezeDaysPerYear` (`CONFIRMED`).
- **O-MEM-STF-01 (Hardcoded `DZD` in Commissions & Missing Global Commission Rate Link):** `TrainerCommissionsPanel` hardcodes `DZD` (`L125, 192, 284`) and defaults rate to `'15'` rather than reading any business configuration (`CONFIRMED`).
