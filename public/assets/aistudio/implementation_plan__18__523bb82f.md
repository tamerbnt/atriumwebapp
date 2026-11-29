# Atrium ERP & CRM — Phase 1 (Trust) Round 2 Closure Plan (Revised)

This plan establishes the sequenced, gated closure program to resolve every Phase 1 (Trust) blocker and defect without guessing statutory rules, without enabling unverified Phase 2–5 features in production, and without modifying applied database history blindly.

---

## Pre-Execution Stop & Owner Dependencies

**No code edits, lockfile generation, or SQL migration changes will begin until you supply all required preflight outputs and decisions:**

1. **Owner Preflight SQL Results (`01`, `02`, `03` + Storage Pattern Count)**:
   - Paste outputs from preflight read-only checks (`01`), schema introspection (`02`), staging behavior tests (`03`), and a new read-only query added to the owner pack counting existing rows in storage objects grouped by bucket and path-segment pattern (`account_id/business_id/branch_id/...` vs. legacy patterns).
   - **Conditional Migration Rule**: Depending on what `01`/`02` report for `202611260001` (Section 1 persistence) and `202611260002` (Step 7b payroll & attendance):
     - **Where unapplied**: Rewrite `202611260001` and `202611260002` cleanly inside explicit `BEGIN; ... COMMIT;` transactions so they **detect and report** duplicates/anomalies only and never `UPDATE` or rewrite historical financial rows.
     - **Where already applied**: Leave `202611260001` and `202611260002` untouched and ship **new additive corrective migrations** (with matching rollback scripts) only.
2. **Real Repository Lockfile Confirmation**: Confirm whether the real git repository actually lacks a lockfile or differs from this import snapshot. Do not generate a lockfile beforehand; if confirmed missing, generate one constrained strictly to **no major version upgrades** and **no package versions published within the last 14 days**.
3. **Git Restoration & Deletion Decisions (`5.11`)**:
   - Zero placeholders will be created for deleted files.
   - Only `ToastContainer` is approved for deletion. Exact git inspection and restore commands will be provided for **`GoogleOAuthGuideModal`** and **`MemberKineticRow`**, alongside a per-file static/test/barrel evidence table for the remaining 14 retired UI components for individual approval before any grouped deletion commit.
4. **Accountant Sign-Off Spec (`7b` / `4.1` / Timbre)**: Supply `closure/payroll-calculation-spec.md` with explicit statutory options; Step 7b write/backfill execution stays **OFF (`Gate 4` unapproved)**, while the **Step 7a Dry-Run Inspector stays reachable** in Settings for you to run exports and review collisions safely.

---

## 1. Overview & Architecture

```
+-----------------------------------------------------------------------------+
|                Gate R0 (Preflight Hold) -> Gate R1 -> Gate R2               |
+-----------------------------------------------------------------------------+
|  Layer 1: Full-Stack Phase 2-5 Quarantine (Prod: OFF | No Admin Override)  |
|   - Central Flag Policy: OFF in prod for ALL users (Dev or Migrated Staging)|
|   - UI + Routes: BiReports, 4 Settings Tabs, Unified* Modals, SCF/WMS, 3.1/2|
|   - Data Layer: Sync registration, Realtime listeners, Store hydration,     |
|                 Background scans, Offline queue writes for Phase 2-5 tables |
+-------------------------------------+---------------------------------------+
                                      |
                                      v
+-----------------------------------------------------------------------------+
|  Layer 2: Operational Integrity, Payroll & Cross-Tab Concurrency            |
|   - Zero acc_01 / staff_01 / stf_01 Fallbacks & Zero Monetary Defaults     |
|   - Unified Education Attendance + Persist-First Staff Weekly Attendance Grid|
|   - Strict Payroll: Hold leave/frozen/vacation/absent/half-day/join-exit    |
|   - Configurable Z-Report Variance Threshold + Web Locks / Broadcast Leader |
+-------------------------------------+---------------------------------------+
                                      |
                                      v
+-----------------------------------------------------------------------------+
|  Layer 3: Postgres Enforcement, Storage Path RLS & Guard Self-Tests         |
|   - Conditional Corrective Migrations + Statutory Rounding Column Migration |
|   - Storage Upload (MIME || Ext + Magic Bytes) Matched to Real Path Layout  |
|   - Real Postgres CI Execution + Ratcheted Guards & 12 Permanent Self-Tests|
+-----------------------------------------------------------------------------+
```

---

## 2. Key Technical Decisions & Functional States

### A. Existing Design Tokens & Functional States Only
All remediated interfaces reuse existing Atrium typography tokens, palette variables, tabular numeric utilities, borders, and layout primitives without introducing a parallel visual system. Additions are limited strictly to honest functional states:
- **Blocked Payroll Rows**: Staff rows missing a base salary, or matching hold conditions (mid-month hire/exit, unpaid leave, `on_leave`, `frozen`, `vacation`, or `absent_unjustified` / `half_day` attendance logs), enter a `"Manual calculation required"` / `"Blocked"` functional state preventing automated approval for those employees while unblocked active full-month employees calculate and approve normally.
- **Unverified Statutory & Timbre States**: Payroll, reference rate tables, statutory rounding parameters, and all three existing Timbre calculators render explicit unverified status notices with clear source metadata until accountant sign-off.
- **Disabled Phase 2 Entry Points & Empty Creation Inputs**: Member quick-payment (`3.1`) and invoice generation (`3.2`) buttons revert to their disabled `"Not available yet"` state; POS floats, Real Estate mandates, Trading commissions, Education transport forms, Gym walk-ins, and Salon chair prices open empty or business-config-backed with explicit validation feedback on submit.
- **Step 7a Dry-Run Accessibility**: The payroll dry-run inspector panel stays accessible inside Settings for owner read-only analysis and export, with the Step 7b write/backfill trigger kept disabled pending Gate 4 approval.
- **Localized EN / FR / AR Print & Receipt States**: Payslips and payroll views translate status badges, payment method enums (`cash`, `ccp`, `bank_transfer`), and all line items in English, French, and Arabic RTL using each slip's saved `rateSnapshot` percentages; print stylesheets force crisp white paper backgrounds, stack expanded detail drawers cleanly without overlap, suppress stray top bars, and preserve `80mm` and `A4` sheet framing.

### B. Full Phase 2–5 Quarantine (UI + Data Layer)
- **Strict Production Policy**: Phase 2–5 flags default to **OFF** in all production builds for **all users, with zero runtime admin override in production**. Only local development builds or an explicitly designated staging build where Phase 2–5 migrations are applied may enable them.
- **Complete Data-Layer Isolation**: Quarantine gates extend below components to prevent background writes, subscription errors, or stale queue entries against unapplied tables:
  - Skip sync coordinator table registration and realtime channel subscriptions for every Phase 2–5 table (`20261127*`–`20261128*`) when flags are OFF.
  - Guard store hydration loaders and periodic background scans (reminders, analytics rollups, specialty trade presets, SCF/WMS preloads) so none query or hydrate flagged tables when OFF.
  - Reject or bypass offline queue enqueues targeting quarantined tables so unapplied schema writes can never poison the offline mutation queue.
- **UI & Routing Quarantine**: Gate `bi_reports`, Settings tabs (`reminders`, `data_import`, `security_rbac`, `platform_governance`), `Unified*` payment/invoice modals, `ScfAccountingWorkspace`, `WmsWorkspace`, specialty trade presets, and Member billing actions (`3.1`/`3.2`); detach `rbacEngine` from route evaluation when OFF and verify identical baseline role-to-route outputs across every vertical.

### C. Cross-Tab Leader Election & Concurrency
- Coordinate multi-tab mutations (`offlineQueue`, `offlineQueue` quarantine, device sequence blocks, delta cursors, and primary store cache) using **Web Locks API** (with a **`BroadcastChannel` leader-election** protocol fallback where Web Locks is unavailable) paired with a **`storage` event listener** so only one active leader tab flushes offline mutations or reserves sequence blocks at a time while follower tabs refresh state cleanly.

### D. Repository Delivery & Git Restore Workflow
Because work executes against a workspace snapshot without `.git` history:
- Execution stops after each workstream / Gate and delivers clean unified diffs (`git apply`-ready patch sets) plus the exact changed file manifest so every unit applies directly as an atomic commit (`fix(<vertical|all>): <ID> <summary>`) in your real repository (or commits directly on a dedicated branch if git metadata is attached).
- Explicit real-repository git inspection and restore commands will be supplied for **`GoogleOAuthGuideModal`** and **`MemberKineticRow`** so you can recover both cleanly prior to any `5.11` deletion vote.

---

## 3. Sequenced Workstream Order & Gate Checkpoints

### Stage 0 — Owner Preflight & Repo Audit Package (Before Gate R1)
- Update the owner SQL pack with a read-only storage query counting existing objects per bucket by path segment pattern (`array_length` and prefix structure).
- Deliver the exact git restore commands for `GoogleOAuthGuideModal` and `MemberKineticRow`, plus the 14-file `5.11` evidence table.
- **Hard Wait**: Pause completely until you paste SQL pack results `01`, `02`, `03` (+ storage pattern counts) and confirm lockfile status in the real repository.

---

### Stage 1 — Phase 1 Blockers First (`Gate R1` Stop)

Every remaining `Blocker` finding is remediated first, each backed by failing-before / passing-after tests:

1. **Lockfile & Packaging Check (Conditional)**
   - Only if confirmed absent in your real repo: generate a clean `package-lock.json` enforcing zero major version bumps and zero packages published in the last 14 days, and retire the stale Bun lockfile so the full Vitest migration check passes.

2. **Full Data-Layer & UI Phase 2–5 Quarantine (`A5`, `3.1`, `3.2`)**
   - Enforce production-OFF flags (no production admin toggle) across sync/realtime registration, store hydration, background scans, offline queue guards, `routePermissions` (`rbacEngine` detached), Settings tabs, `bi_reports`, `Unified*` modals, SCF/WMS views, and specialty presets; return `3.1` & `3.2` to honest `"Not available yet"` while keeping the Step 7a Dry-Run Inspector reachable.

3. **Tenant & Actor Fallback Removal (`4.2`)**
   - Remove every `'acc_01'` fallback from Medical, Real Estate, and Manufacturing runtime paths, and every `'staff_01'` / `'stf_01'` fallback from store actions, Education cohorts, Legal trust/vault & modals, Contractor views/modals, and all 7 Supabase services—enforcing fail-closed missing-actor errors.

4. **Hardcoded Financial & Form Defaults Removal (`4.11`)**
   - Strip hardcoded monetary/date/entity defaults across all 9 identified components (POS drawers `15000`/`1500`, Mandates `15000000`/`14250000`/`Alger`/`2021-05-10`, Trading commissions `150000`/`2.5`, Education transport routes/vehicles/`6500`, Member quick-pay `4500`, Manufacturing hourly cost `2800`, Gym walk-in `500`, Salon kiosk `1500`) and enforce field validation.

5. **Education Attendance Unification & Sync (`1.2`)**
   - Eliminate split `eduQuickAttendance` state so kiosk roll-call and roster views share `eduAttendance`, remove `'stf_01'`, and sync `unlockEduSessionAttendance` undo/redo remotely to the attendance service.

6. **Payroll & Attendance Overhaul (`7b`, `4.1`)**
   - **Step A (Persist Grid First)**: Wire `StaffAttendanceSubView` weekly day toggles (`cycleDayStatus`) to persistent append-only `staff_attendance_logs` in the store and Supabase before payroll blocking queries rely on attendance records.
   - **Step B (Zero Defaults & Complete Holds)**: Remove `50000`, `250`, `600`, `4000`, and fixed `22/22` worked/standard days. Block employees with missing base salaries; warn on unset optional rates/allowances (reading ceilings from `statutory_rates`). Hold employees who joined/left mid-month, have unpaid leave, hold `on_leave` / `frozen` / `vacation` status, or have `absent_unjustified` / `half_day` attendance logs inside the pay period under `"manual calculation required"`.
   - **Step C (Rounding Parameter & Conditional Migration + Spec)**: Add an additive migration (or conditional rewrite if `202611260002` is unapplied per preflight) adding `rounding_mode` / statutory rounding parameter flagged `unverified` on rate sets and `calculation_version` on new payroll runs while leaving legacy slips untouched. Switch new auto-generated matricules to a per-business sequential `MAT-NNNN` sequence. Keep Step 7b backfill OFF and deliver `closure/payroll-calculation-spec.md`.

7. **CI Guards, Ratchets & Permanent Self-Tests (`12.5`, Probe `12`)**
   - Remove the blanket `*Data.ts` exemption in CI guards; add detectors for named toast-only handlers, `'staff_01'`/`'stf_01'`, sample NIF `'001916001234567'`, generic `*.supabase.co` URLs, `"69 Wilayas"` / `"58 WILAYAS"` / `"Official"` copy, known numeric creation defaults (`15000`, `50000`, `4500`, etc.), and hardcoded JSX copy.
   - Add monotonic **guard ratchets** (preventing any regression in catch-swallowing, `as any` count, or warning counts) and promote all **12 verification mutation probes** into automated self-test suites that run on every CI build so planted defects reliably fail.

**>>> STOP AT GATE R1**: Present full diffs/file lists, test outputs (`before` vs. `after`), and guard self-test proofs for your written Gate R1 approval before proceeding to Stage 2.

---

### Stage 2 — Remaining Major / Partial Items, Security, Sync & Polish (`Gate R2` Stop)

1. **Conditional `202611260001` & `202611260002` Settlement + SQL Test Execution**
   - Execute the preflight-determined path: clean `BEGIN/COMMIT` detect-only rewrite if unapplied, or new additive corrective migrations if applied.
   - Rename Vitest migration substring checks honestly to **`staticMigrationLint`** (`static migration lint`), and verify CI runs the real PostgreSQL transactional suite (`test_rls_rpc_triggers.sql`) against PostgreSQL 16 covering membership checks, payroll immutability triggers, advance deductions, RLS isolation, and quarantine boundaries.

2. **Salon Non-Fiscal Ticket Block & Configurable Z-Report Threshold (`1.3`, `1.4`, `1.1`)**
   - Add corrective migration support extending sequence counters and device sequence blocks for non-fiscal **`salon_ticket`**, wiring `SalonQuickChairKiosk` to sequential offline-safe block allocation (`SAL-...`) and removing timestamp IDs.
   - Persist the Z-report negative cash variance PIN threshold (defaulting to `-500 DZD` on explicit config seed, editable per business in Settings) instead of a fixed constant.
   - Replace `.catch(() => {})` on Gym check-in/undo and critical persistence paths with explicit error surfacing, and display non-blocking truncation/missing-ID alerts on `resolveBatchSelection` exports (`3.7`/`3.13`).

3. **Multi-Tab Leader Sync (`H4`)**
   - Implement Web Locks / `BroadcastChannel` leader coordination + `storage` listener synchronization across offline queues, quarantine, sequence blocks, and cached workspace state.

4. **Routing Parity & Dead Code Cleanup (`5.7`, Probe `10b`)**
   - Remove the duplicate `analytics` route for `appointment_service` owners across navigation, routing, permissions, and golden tests; remove the 6 unreachable Settings switch branches; add automated `Sidebar` vs. `App` cross-navigation parity assertions (`10b`) failing CI immediately if navigation and route guards ever diverge.

5. **Bilingual Print, Locale Cleanup & Wilaya/Timbre Honesty (`6.12`, `3.6`, `Infra-C`, `4.4`)**
   - Localize `PayslipPrintModal` across EN/FR/AR with proper RTL mirroring and dynamic `rateSnapshot` percentages; localize `"Rates not verified"`, `"Legacy basis"`, and all payment method enums in `StaffPayrollSubView`; translate the remaining 85 identical EN/FR locale entries and clean up root scratch files safely.
   - Fix payroll `@media print` overlapping rows, beige page canvas bleed, and stray header artifacts; fix `PrintSheetModal` thermal `.print-format-80mm` & `@page a4` enforcement.
   - Replace `"69 Wilayas"` / `"Official"` labels with localized `"Wilaya reference list (unverified)"`, and annotate all 3 Timbre schedules with unverified source notes without altering calculation logic.

6. **Upload Validation & Matched Storage RLS (`H6`)**
   - Fix `validateFileForBucket` (`!mimeAllowed || !extAllowed`), enforce binary header magic-byte checks (PDF/PNG/JPEG/TIFF/WebP) + active script blocking on SVGs, and ship an additive Storage RLS migration aligned with the verified object path structure from your preflight query (`split_part` matching `account_id`, `business_id`, `branch_id` without orphaning existing objects).

7. **Honest Log Reconciliation**
   - Update `REMEDIATION_LOG.md` strictly with verified test outputs, explicit Stage/Gate status, and `UNRELEASED` / `UNVERIFIED` tags on all Phase 2–5 items.

**>>> STOP AT GATE R2**: Deliver Stage 2 patches/file lists, full command proofs, updated owner SQL verification queries, headless browser EN/FR/AR print screenshots, and final closure package for your Gate 5 sign-off review.
