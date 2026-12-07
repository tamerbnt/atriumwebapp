# Screen Sheet — `membership_session`: Executive Dashboard (`dashboard`)

## 1. Header
- **Category:** `membership_session` (`CONFIRMED`: `src/components/screens/membership/MembershipDashboardView.tsx:41`).
- **Roles:** In `roleCatalog.ts:202-307`, `dashboard` is in `allowedScreens` for `owner`, `front_desk`, `club_manager`, `branch_manager`, and `hq_auditor` (`isReadOnlyAuditor: true`). **Routing Conflict:** `App.tsx:2045-2046` renders `GymFrontDeskKiosk` **only** when `activeMembershipRole === 'staff'`; `front_desk` and all other allowed roles receive `MembershipDashboardView` (`App.tsx:2061`).
- **Route / Screen Key:** `dashboard` (`CONFIRMED`: `src/App.tsx:2045-2061`).
- **Files:**
  - `src/components/screens/membership/MembershipDashboardView.tsx` (`480L`; `1` direct AST interactive node)
  - `src/selectors/coreVerticals.ts` (`selectMembershipDashboard`, `L97-260`)
- **How Reached:** Sidebar `'Dashboard'` (`owner`, `front_desk`, `club_manager`, `branch_manager`, `hq_auditor`), TopBar switcher, Home Anchor CTA, or Command Palette (`dashboard`).
- **What It Is For (1 line):** Club executive analytics cockpit showing 30-day revenue, MRR & active members, attendance curve, membership tier mix, retention/freeze metrics, and court occupancy.

---

## 2. Layout
4-pod grid inside `DashboardBentoFrame` (`L205-478`, single primary header CTA in `headerSlot`):
1. **Header Slot (`L215-225`):** Single `AtriumButton` (`+ New member`).
2. **Pod 1 — `DashboardPod` (KPIs, `colSpan=12`, `L228-281`):** `3`-card `KpiHeroRow` (`30d Club Revenue`, `MRR`, `Active Members` with delta % badge).
3. **Pod 2 — `DashboardPod` (Floor Activity & Live Gate, `colSpan=7`, `L284-338`):** Multi-hour attendance `SparklineChart` + `ProgressGauge` (`Today's Check-ins` vs dynamic floor capacity) + `StatTile` (`Peak` count & hour).
4. **Pod 3 — `DashboardPod` (Subscription Mix, `colSpan=5`, `L341-416`):** Donut `DistributionChart` of members per plan tier + top `3` ranked tier rows (`RankedItemRow`).
5. **Pod 4 — `DashboardPod` (Retention, Freeze & Courts, `colSpan=12`, `L419-475`):** `3`-column strip of `StatTile` cards:
   - `Retention Rate (%)` + active auto-renew count
   - `Frozen Passes` + expired/past-due count
   - `Courts Occupancy` (`courtBookingsThisWeek` & total weekly booked revenue)

---

## 3. Data Shown
- **Selector (`selectMembershipDashboard`, `coreVerticals.ts:97-260`):**
  - `revenue30d` & `prevRevenue30d`: summed from `sales` + `unifiedDocuments` + fallback paid amounts; `sparklineRevenue` across days.
  - `mrr`: calculated from active members' linked `plans` (`price.amount` / duration normalized to 30d).
  - `activeMembers` & `activeDelta`: current active count vs prior baseline.
  - `todayCheckIns`, `peakHourLabel`, `peakCount`, `capacityTarget = Math.max(40, ...)` *(hardcoded floor `40`; ignores `categorySettings.studioCapacity`)*, `attendanceSeries`.
  - `planSlices`: top plans distribution + member counts.
- **Depth Card Metrics (`MembershipDashboardView.tsx:58-120`):**
  - `freezeStats` via `computeRetentionAndFreezeMetrics({ members, freezeLogs })`.
  - `courtSummary`: filters `rentableUnits` via `isGymCourtOrResourceUnit` and sums active/confirmed `rentalBookings` (`paidAmount || totalAmount`) matching current week.
- **Currency Hardcoding (`CONFIRMED`):** Lines `L254, 272, 466, 468` pass hardcoded `currency="DZD"` / `'DZD'` strings instead of workspace `businessConfig.currency`.

---

## 4. Controls (`1` Direct AST Interactive Node)
| Control | Type | Location | Visible / Enabled | Effect |
|---|---|---|---|---|
| `"Nouveau membre"` / `"New member"` / `"عضو جديد"` | `AtriumButton` | Header slot (`L215-225`) | Always visible & enabled (even for `hq_auditor`!) | Calls parent `onAddMember()` to open Member creation modal (`Navigation` / Modal open). |

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- None directly inside `MembershipDashboardView.tsx` (strictly read-only visual bento pods except the Header Add Member CTA).

---

## 9. States & 10. Role Differences
- **Loading / Offline / Error (`L190-214`):** Shows `<SkeletonDashboardGym />` when `isSyncing && members.length === 0 && sales.length === 0 && checkIns.length === 0` (`isTimedOut` and `onRetry={retryCloudSync}` passed through `DashboardBentoFrame`).
- **Role Differences (`CONFIRMED`):** Zero internal role checks inside `MembershipDashboardView.tsx`. `hq_auditor` (`isReadOnlyAuditor: true`) sees and can click `+ New member` (`onAddMember`). Meanwhile `front_desk` (`allowedScreens` includes `'dashboard'`) is routed here instead of `GymFrontDeskKiosk` because `App.tsx:2045` only routes `activeMembershipRole === 'staff'` to Kiosk (`CONFLICT`).

---

## 11. Vocabulary & 12. Effect Trace
- Uses `localizeText(language, fr, en, ar)` & `getDashboardPodTitle('membership', ..., language)` for all labels. Currency unit `'DZD'` is hardcoded at `L254, 272, 466, 468`.
- **Effect Trace:** Header CTA (`L215`) triggers `onAddMember` (`UI-ONLY` modal open, no read-only guard); retry callbacks invoke `retryCloudSyncAction` (`REAL`).

---

## 13. Observations (Evaluation Only)
- **O-MEM-DSH-01 (`front_desk` Routed Away From Kiosk & Unprotected `hq_auditor` Mutation CTA):** `MembershipDashboardView` provides no role guard on `onAddMember` (`L215`), exposing member creation to read-only `hq_auditor` (`roleCatalog.ts:294`). Furthermore, `App.tsx:2045` checks `activeMembershipRole === 'staff'` (not `'front_desk'`), causing `front_desk` receptionists to land on this executive BI screen instead of `GymFrontDeskKiosk` (`CONFLICT`).
- **O-MEM-DSH-02 (Hardcoded `DZD` & Ignored `studioCapacity` Setting):** Revenue KPIs and Courts revenue sublabels hardcode `'DZD'` regardless of business currency, and `selectMembershipDashboard` (`coreVerticals.ts:137-156`) uses a hardcoded `40` capacity baseline instead of reading `categorySettings.studioCapacity` (`45` default).
