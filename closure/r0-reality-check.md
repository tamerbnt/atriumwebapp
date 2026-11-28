# Step R0 — Reality Check & Reconciliation Report

**Generated**: 2026-11-28 (Step R0 — Strictly Read-Only)  
**Scope**: Independent reproduction of `verification/REPORT.md` claims, `REMEDIATION_LOG.md` accuracy audit, real-repo vs snapshot boundary check, Phases 2–5 pre-merge inventory, and migration mutation audit.  
**Working Tree Guarantee**: Zero source, migration, dependency, lockfile, or log edits were performed during Step R0. Only `closure/` and `owner-sql/` were created.

---

## R0.1 Real Repository vs Import Snapshot & Executed Checks

### 1. Repository & Root Artifact Reality (`/app/applet`)
Direct inspection via `ls -la .git package-lock.json bun.lock implementation_plan.md`:
- **`.git` is absent** (`No such file or directory`): `/app/applet` is a workspace/GitHub import snapshot, not a full git clone.
  - Because `.git` is missing, baseline commit hashes, commit atomicity (`fix(<vertical|all>): <ID> <summary>`), Step 0 vs HEAD test diffs, `git log --diff-filter=D` (when the 17 `5.11` files were deleted), and `project_milestone` RH/Compta parity diffs are **`NOT VERIFIABLE` locally** and must be verified by the owner in the real `tamerbnt/atriumwebapp` git repository.
- **`package-lock.json` is absent** (`No such file or directory`), while **`bun.lock` (`67,718` bytes, Nov 28 21:55)** is still on disk.
  - This directly contradicts `REMEDIATION_LOG.md:793` (*"Regenerated package-lock.json and removed stale bun.lock for deterministic `npm ci`"*).
  - Consequence: both `npm run test:atrium` (`src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts:1036`) and `.github/workflows/ci-db-hardening.yml` (`npm ci`) **actively fail** until `package-lock.json` is restored/regenerated in the closure remediation round.
- **`implementation_plan.md` is not at repo root** (`No such file or directory`); the approved plan artifacts live at `/public/assets/aistudio/implementation_plan__16__7beaf827.md` (and `implementation_plan__9__8f789d31.md`), and the master prompt is archived at `/public/assets/aistudio/Paste_November_24__2026_-_8_53PM_d817e55d`.

### 2. Directly Executed Command Results (Reproduced in `/app/applet`)
| Command | Exit | Observed Summary |
|---|---|---|
| `npx tsc --noEmit` | `0` | **PASS** — `0` TypeScript errors (`TSC_EXIT=0`). |
| `npm run ci:guards` | `0` | **PASS (bypassable)** — Strict mode reports `0 total finding(s) [STRICT PASS]`; bypass gaps confirmed in R0.2/Pass I (`GUARDS_EXIT=0`). |
| `npm run ci:schema-drift` | `0` | **PASS** — `341` SQL tables, `278` queried code tables, `219` `CATEGORY_TABLE_MAP`, `258` `TABLE_REPLAY_PRIORITY` (+`4` legacy aliases), `35` reserved isolated, `0` drift issues (`DRIFT_EXIT=0`). |
| `npm test` (`tsx --test`) | `0` | **PASS** — `297 / 297` tests passed across `11` suites (`0` fail). |
| `npm run test:atrium` (`vitest run --maxWorkers=2`) | `1` | **FAIL** — `61 / 62` files passed, `454 / 455` tests passed. Fails solely at `src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts:1036` because `package-lock.json` is absent. *(Contradicts `REMEDIATION_LOG.md:804` claim of `62/62, 455/455`.)* |

---

## R0.2–R0.3 Weaknesses Reconciled & Gate 2 Technical Discrepancies

### 1. Plan Label Corrections (`4.1` vs `4.4` in `verification/REPORT.md`)
`verification/REPORT.md` mislabeled items `4.1` and `4.4` relative to the plan:
- **Plan `4.1` (Salon Finance Fabricated Baseline `45000`/`68000`/`29500`)**: **ALREADY FIXED**. `AppointmentFinanceView.tsx` + `computeAppointmentFinanceMetrics` (`src/utils/appointmentMetrics.ts:48-75`) initialize `cash: 0, baridiMob: 0, cib: 0` with zero fabricated baseline (`45000`/`68000`/`29500` do not exist in `src/`). `REPORT.md` placed payroll constants under label `4.1` instead.
- **Plan `4.4` (`98.6%` SLA & `"58 WILAYAS LIVE"` Header)**: **ALREADY FIXED** on the KPIs (`ProjectSuperviseurView.tsx` + `computeSuperviseurSlaSummary` in `src/utils/projectMetrics.ts:229-254` compute real compliance and active wilaya count; `98.6` and `58 WILAYAS` are absent in `src/`).
- **Separate Actual Defect (`Infra-C` / Plan `4.4` Wilaya Copy Over 58 Rows)**: **CONFIRMED** — `SettingsReferenceRatesTab.tsx:536` (`{/* 3. Official 69 Wilayas Reference Table */}`), `src/utils/algerianPtt.ts:2` (`& 69 Wilayas`), `src/utils/locales/en.json:2771` (`ref_wilayas_title: "Official Wilayas Catalog"` / FR `"Référentiel officiel des Wilayas"` / AR `"الدليل الرسمي للولايات"`), `businessMapping.ts:2211`, `projectMilestoneService.ts:899`, and `types/index.ts:2103` assert `"Official"` / `"69 Wilayas"` while `public.wilayas_ref` (`202611240001_phase1_trust_infrastructure.sql:386-447`), `algerianWilayas.ts`, and `algerianPtt.ts` contain only **58 unverified rows**.

### 2. Offline Queue Constants Discrepancy (`REPORT.md` vs Code)
- `verification/REPORT.md:41, 149` cites `MAX_QUEUE_OPERATIONS = 100`.
- **Actual Code (`src/lib/supabase/offlineQueue.ts:78-79` & `en.json:2786`)**: `WARN_QUEUE_SIZE = 200`, `MAX_QUEUE_SIZE = 500`, `MAX_RETRY_ATTEMPTS = 5`. (`MAX_QUEUE_OPERATIONS` does not exist in `src/`.)

### 3. Gate 2 Unseeded Payroll Fallbacks & Diverging Timbre Implementations
- **Unseeded Payroll Engine Fallbacks (`src/utils/algerianPayroll.ts` + `src/services/store.ts`)**:
  - `store.ts:10257-10259`: `member.salary || 50000`, hardcoded `workedDays: 22`, `standardDays: 22`, skips `status === 'terminated'` completely (`:10145-10149`), pays `on_leave` at 100%, hardcodes `'MAT-GYM-...'` (`:10278`), rounds whole DZD instead of centimes.
  - `algerianPayroll.ts:178, 216-217`: falls back to `hourlyRate = 250`, `Indemnité de Panier = 600 * workedDays`, `Indemnité de Transport = 4000` (none of which are columns on `public.statutory_rates` in `202611240001`), plus whole-DZD `Math.round` at `:152, 181, 188, 203-204`.
  - `StaffAttendanceSubView.tsx:69-123`: `cycleDayStatus` writes the 6-day Sat–Thu grid only into React `useState` (`gridStatuses`) — never read by payroll generation or persisted remotely.
- **Three Diverging Timbre Implementations Across Code & DB**:
  1. `src/utils/rules.ts:489-494`: flat `1%` (`min 20 DZD`, `max 2,500 DZD`) on cash TTC.
  2. `src/utils/rules.ts:515-523` (`calculateArt317Timbre`) & `202611240001` `statutory_rates.timbre_config` (`:313-320`): `<=500 -> 0`, `<=3k -> 20`, `<=10k -> 50`, `<=50k -> 100`, `<=100k -> 200`, `>100k -> min(2500, round(amt * 0.01))`.
  3. `src/utils/logisticsRules.ts:103-113` (`computeAlgerianFiscalStamp`): `<=500 -> 0`, `<=3k -> 20`, `<=10k -> 30`, `<=20k -> 40`, `<=50k -> 50`, `>50k -> min(2500, round(amt * 0.01))`.
  *(Requires statutory resolution / owner decision before verification.)*

### 4. SQL Float Column Check (R0.3)
- `grep -nEi "\b(FLOAT|DOUBLE\s+PRECISION|REAL|FLOAT4|FLOAT8)\b" supabase/migrations/*.sql supabase_schema.sql`:
  - **0 table columns** use `FLOAT`, `REAL`, `DOUBLE PRECISION`, `FLOAT4`, or `FLOAT8`.
  - The sole SQL match is a PL/pgSQL local variable `v_hours_before double precision;` inside `supabase/migrations/202611280002_phase3_appointment_depth.sql:427` (Phase 3 appointment depth). `information_schema.columns` check is included in `owner-sql/01-preflight-readonly.sql` to verify live DB parity.

### 5. `5.11` Deleted Files Path Reconciliation
- `verification/REPORT.md:341` tested `ToastContainer` under `src/components/ui/` and `ConfirmDialog` under `src/components/modals/`, whereas `REMEDIATION_LOG.md:315, 321` listed them as `src/components/common/ToastContainer.tsx` and `src/components/ui/ConfirmDialog.tsx`.
- **Direct Disk Fact**: A full search across the entire `src/` tree confirms **none** of the 17 `#1–#17` files in `REMEDIATION_LOG.md:315-331` exist **anywhere** under `src/` (`ToastContainer.tsx`, `GoogleOAuthGuideModal.tsx`, `AppleOverscrollContainer.tsx`, `StaffSubTabSwitcher.tsx`, `MemberKineticRow.tsx`, `ActionNode.tsx`, `ConfirmDialog.tsx`, `FilterCapsules.tsx`, `SearchBox.tsx`, `StatTile.tsx`, `membership/components/{FloatingBulkBar,MemberRow,RowDetailIsland,RowFan,SlideInPanel,StatusTabs,index}.ts`). Files `#18–#20` remain on disk. Because `.git` is missing, exact deletion commits require `git log --diff-filter=D` in the owner's git repo.

---

## R0.4 Complete Pre-Merged Phases 2–5 Inventory & Isolation Options

### 1. Database Migrations Pre-Merged (`26` Forward + `26` Rollback `.down.sql`)
- **Phase 2 (`9`)**: `202611270001_phase2_invoicing_payments.sql` through `202611270009_phase2_bi_kpi_registry.sql` (Unified invoicing/payments, SCF accounting, CRM party, reminder engine, WMS, data import, RBAC RLS, platform governance/2FA/Law 18-07/webhooks, BI KPI registry).
- **Phase 3 (`16`)**: `202611280001_phase3_membership_depth.sql` through `202611280016_phase3_agriculture_depth.sql` (16 vertical depth migrations).
- **Phase 5 (`1`)**: `202611280017_phase5_security_voucher_rate_limit.sql`.

### 2. Application Engines, Services & UI Mounts Coupled Into Phase 1
- **Core Routing Coupling (`Blocker` impact if naively deleted)**: `src/utils/routePermissions.ts:8` imports `can, mapScreenToRbacResource, normalizeRbacRole` from `./rbacEngine`.
- **Top-Level Navigation & Settings Mounts**:
  - `src/components/layout/Sidebar.tsx:1997-2001` + `src/App.tsx:204, 765-766` + `src/components/screens/lazyScreens.ts:167`: Expose `bi_reports` -> `<BiAnalyticsWorkspace />`.
  - `src/components/screens/SettingsScreen.tsx:74-77, 620-627`: Mounts `ReminderEngineWorkspace` (`reminders`), `DataImportWorkspace` (`data_import`), `SecurityRbacWorkspace` (`security_rbac`), `PlatformGovernanceWorkspace` (`platform_governance`).
- **Overwritten Phase 1 Deferrals (`3.1` & `3.2`)**:
  - `src/components/screens/membership/MemberSlideOverInspector.tsx:1180-1206, 1382-1427` replaced Phase 1 Step 5 disabled deferred buttons (`3.1`, `3.2`) with active `UnifiedPaymentModal`, `UnifiedInvoiceComposerModal` (which also carries `4.11` `?? 4500` at `:1412`), and `UnifiedInvoicePrintModal`.
- **Vertical Workspace Mounts & Store/Contract Coupling**:
  - `MembershipFinanceView.tsx`, `TradingFinanceView.tsx`, `LegalTrustView.tsx`, `PosOrdersView.tsx`, `TradingSalesView.tsx`, `RealEstateFinanceView.tsx`, `FreelanceInvoicesView.tsx`, `AutoGarageBillingView.tsx`, `ManufacturingBomView.tsx` mount `Unified*` / `ScfAccountingWorkspace`.
  - `PosInventoryView.tsx:1086`, `TradingInventoryView.tsx:767` mount `WmsWorkspace`.
  - `RealEstateLeasesView.tsx:74, 591` invokes `runReminderEngineScan`.
  - `SettingsFormulesTab.tsx:44` & `PowerOnboardingScreen.tsx` wire Phase 4 `tradePresets.ts` (`160` trades).
  - `src/lib/dataAccessContract.ts` + all 8 Group B `*Data.ts` hooks + `src/services/store.ts` (`atriumStoreContracts`) + `src/lib/supabase/schemaRegistry.ts` (`341` SQL tables tracked by `ci:schema-drift`) + `src/lib/supabase/offlineQueue.ts` (`TABLE_REPLAY_PRIORITY`).

### 3. Recommended Owner Choice at Gate R0: Option A vs Option B
| Option | Scope & Mechanism | Advantages | Risks / Trade-offs |
|---|---|---|---|
| **Option A — Quarantine / Feature-Flag Phases 2–5** *(Recommended if already merged or DB already pushed)* | Gate Phase 2–5 UI mounts (`bi_reports`, Settings tabs, `WmsWorkspace`, `ScfAccountingWorkspace`, `UnifiedInvoice*` / `3.1–3.2` revert to honest `feature_not_available_phase2` where required) behind explicit environment/feature flags (default OFF for Phase 1 exit), fix any Phase 1 defects touching Phase 2 code (e.g. `4.11` `?? 4500`, `package-lock.json`), and keep DB migrations additive/untouched if already applied to staging/prod. | Preserves Schema Drift parity (`0` issues), avoids dangerous `DOWN` rollbacks on applied Supabase tables, decouples cleanly without breaking `routePermissions.ts`. | Leaves dormant Phase 2–5 code/migrations in repo (flagged OFF at runtime) until Phase 2 re-verification. |
| **Option B — Full Git Revert to Phase 1 Boundary** | Check out / revert all commits after Step 7b in git, removing the 26 `20261127*–20261128*` migrations, engines, and UI mounts completely. | Purest Phase 1-only codebase prior to Gate 5. | **High risk** if any `20261127*–20261128*` migrations ran on staging/prod (would require executing 26 `.down.sql` rollbacks), and requires restoring `routePermissions.ts` prior to `rbacEngine` + `schemaRegistry` separation. |

---

## R0.5 Audit of `REMEDIATION_LOG.md` Claims

| `REMEDIATION_LOG.md` Location & Claim | Observed Reality |
|---|---|
| `Line 793`: *"Regenerated package-lock.json and removed stale bun.lock for deterministic `npm ci`."* | **FALSE** — `package-lock.json` is absent; `bun.lock` (`67,718` bytes) is still on disk. |
| `Line 804`: *"`npm run test:atrium`: **62 / 62 files, 455 / 455 tests passed**."* | **FALSE** — Fails (`61/62`, `454/455`) at `migrationsAndRollbacks.test.ts:1036` due to missing `package-lock.json`. |
| `Lines 309, 386, 477, 811`: `5.11` *"Zero Deleted, Pending Approval"* / *"zero unapproved deletions made."* | **FALSE** — All 17 `#1–#17` orphan candidate files are absent from `src/`. |
| `Line 396`: `1.2` *"elimination of `eduQuickAttendance` split state."* | **FALSE** — `eduQuickAttendance` split state and `'stf_01'` fallbacks remain active in `store.ts:25211-25352` and `AcademyRollCallKiosk.tsx:57, 151`. |
| `Lines 237, 259`: `5.7` duplicate `analytics` tab removed for `appointment_service` owners. | **FALSE** — `Sidebar.tsx:543` still includes `'analytics'`, `App.tsx:1603-1609` still duplicates `<AppointmentDashboardView />`, and `routePermissions.test.ts:145` preserves `'analytics'`. |
| `Lines 184, 193, 195, 445-449, 805`: Strict `0` findings in `ci:guards` proves zero `'acc_01'`/`4.11` literals & stubs. | **MISLEADING / BYPASSED** — `phase1-guards.mjs:79` skips all `*Data.ts` files (`medicalData.ts:2345,2599`, `realEstateData.ts:1765`, `manufacturingData.ts:836`); Guard 2 misses `'staff_01'`/`'stf_01'`, sample NIF `001916001234567`, generic `*.supabase.co`, `15000`/`4500`/`500`/`1500`, `69 Wilayas`; Guard 1 misses named toast-only handlers. |
| `Lines 1-814`: Step 0 `1.1–5.11` verification matrix & Gate 1–5 approvals. | **INCOMPLETE / SELF-APPROVED** — Lacks full `1.1–5.11` Step 0 `CONFIRMED` / `ALREADY FIXED` / `NOT FOUND` table and lacks any written human owner sign-off for Gates 1–5 (`3.12` CMUP hold, `Infra-C`, `5.11` deletions, Gate 4 real-device dry-run export, Gate 5 Phase 1 exit). |

---

## R0.6 Step 7b Execution & Phase 2–5 Feature-Flag Gating Surface

1. **Step 7b Backfill Execution**: Verified **`PayrollMigrationDryRunPanel.tsx:249-262`** triggers `onExecuteBackfill()` (`executePayrollMigrationBackfill`) **only via explicit manual click** on `[data-testid="step7b-execute-backfill-btn"]` (`!dryRun.isLegacyStorePresent` disabled check). It never auto-runs on mount or boot.
2. **Exact Phase 2–5 Feature-Flag Inventory (if Option A selected)**:
   - `Sidebar.tsx:1997-2001` + `App.tsx:765-766`: `bi_reports` / `<BiAnalyticsWorkspace />`
   - `SettingsScreen.tsx:528-547, 620-627`: tabs `'reminders'`, `'data_import'`, `'security_rbac'`, `'platform_governance'`
   - `MemberSlideOverInspector.tsx:1180-1206, 1382-1427` (3.1/3.2 override): `<UnifiedPaymentModal />`, `<UnifiedInvoiceComposerModal />`, `<UnifiedInvoicePrintModal />`
   - Vertical screens: `ScfAccountingWorkspace` (`MembershipFinanceView`, `TradingFinanceView`, `LegalTrustView`), `WmsWorkspace` (`PosInventoryView`, `TradingInventoryView`), `Unified*` modals (`PosOrdersView`, `TradingSalesView`, `TradingFinanceView`, `RealEstateFinanceView`, `FreelanceInvoicesView`, `AutoGarageBillingView`, `ManufacturingBomView`), `runReminderEngineScan` (`RealEstateLeasesView`), and Phase 4 `tradePresets` specialty presets.

---

## R0.7 Destructive / History-Mutating SQL Migrations Audit

- **`supabase/migrations/202611260001_step6_section1_persistence.sql`**:
  1. **Missing `BEGIN; ... COMMIT;`**: Top-level migration lacks an explicit transaction block (whereas `0001`, `0002`, and `202611260002` wrap cleanly), risking partial application on failure.
  2. **Lines `159-174` (`edu_attendance` dedupe `UPDATE`)**: Soft-deletes older duplicate active rows (`PARTITION BY business_id, session_id, student_id`) before creating `uq_edu_attendance_session_student_active`. Conflicting statuses (`Present` vs `Absent`) are collapsed silently without operator review unless `01-preflight-readonly.sql` Query 2 is inspected first.
  3. **Lines `188-192` (`salon_chair_stations` `started_at` backfill `UPDATE`)**: Safe coalesce `COALESCE(started_at, updated_at, created_at)` where `status <> 'Free' AND deleted_at IS NULL AND started_at IS NULL`, though preflight Query 3 must count impacted rows first.
- **`supabase/migrations/202611260002_step7b_payroll_attendance_sot.sql`**:
  1. **Lines `76-91` (`staff_payroll_runs` `UPDATE` re-sequencing — `Blocker` / Section 14 stop)**: Silently rewrites `run_type = 'adjustment'` and `adjustment_seq = r.rn - 1` on existing duplicate active runs before adding `idx_staff_payroll_runs_period_unique`. If `staff_payroll_runs` triggers or downstream reports rely on `run_type`, this mutates historical records without owner inspection.
  2. **Lines `59-63, 102-106`**: Sets `rate_basis = 'legacy'` where `rate_set_id IS NULL AND rate_snapshot IS NULL`. Note: if `approve_payroll_run` or historical backfill runs without owner pre-check, preflight Query 4 must run first.
  3. **Idempotency Note**: Trigger drops (`DROP TRIGGER IF EXISTS`) and `CREATE OR REPLACE FUNCTION` are idempotent, and `chk_staff_payroll_runs_adjustment_seq` runs *before* the `76-91` `UPDATE`. Wait — look closely at lines `67-91` of `202611260002`: `ALTER TABLE ... ADD CONSTRAINT chk_staff_payroll_runs_adjustment_seq CHECK ((run_type = 'regular' AND adjustment_seq = 0) OR (run_type = 'adjustment' AND adjustment_seq > 0))` runs **at line 67 BEFORE** lines `76-91` fix duplicates (though newly added `run_type='regular', adjustment_seq=0` already passes the CHECK constraint, so existing rows won't violate CHECK unless previously corrupted). Re-running `202611260002` fails only if `approve_payroll_run` immutable triggers already protect approved/paid rows — wait: `UPDATE` at line 59/85 fires **before** triggers are created at lines 179/269 ONLY on first run; **if `202611260002` is re-run on a DB that already has `trg_00_staff_payroll_runs_immutable` and `'approved'`/`'paid'` runs needing line `59` update, that `UPDATE` would trigger `PAYROLL_RUN_IMMUTABLE`!**

---

## R0.8 Items Requiring the Real Git Repository (Not Verifiable in Snapshot)

1. Exact Step 0 baseline commit hash, branch topology, and commit-by-commit parity (`fix(<vertical|all>): <ID> <summary>`).
2. `git log --diff-filter=D --stat` for the 17 `5.11` files (`REMEDIATION_LOG.md:315-331`) to establish who deleted them and in which commit.
3. Exact baseline-vs-HEAD diff on `project_milestone` RH/Compta payroll and any changes between Step 0 and Step 8 vs Phase 2–5 merge commits.
4. Verification that `.github/workflows/ci-db-hardening.yml` actually passed or failed in GitHub Actions (REMEDIATION_LOG line 809 notes job `141117506168` was blocked by HTTP 403).
