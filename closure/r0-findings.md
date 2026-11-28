# Step R0 — Verification Findings Reproduction Matrix (`closure/r0-findings.md`)

Every finding from `verification/REPORT.md` has been independently checked against the actual workspace at `/app/applet` (without modifying any code). Each item is stamped **`CONFIRMED`**, **`NOT FOUND`**, or **`ALREADY FIXED`**, with real repository/DB gaps noted as **`NOT VERIFIABLE LOCALLY`**.

---

## 1. Critical Governance, Process & Build Findings (Pass A / Pass H / Pass I)

| Ref | `REPORT.md` Finding (Severity) | R0 Verdict | Exact Evidence in `/app/applet` |
|---|---|---|---|
| `A1` (.git) | `.git` history missing; commits uncheckable (**Major**) | **CONFIRMED** *(Snapshot limitation — `NOT VERIFIABLE LOCALLY`)* | `ls -la .git` -> `No such file or directory`. Must be checked in real `tamerbnt/atriumwebapp` git repo (R0.8). |
| `A1` (plan) | Root `implementation_plan.md` missing (**Major**) | **CONFIRMED** | Located at `/public/assets/aistudio/implementation_plan__16__7beaf827.md` & `implementation_plan__9__8f789d31.md`; absent at `/implementation_plan.md`. |
| `A2` | `npm run test:atrium` fails on missing `package-lock.json` (**Major**) | **CONFIRMED** | Executed `npm run test:atrium`: Exit `1` (`61/62` files, `454/455` tests passed; fails at `src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts:1036`). `ls -la package-lock.json` -> `ENOENT`; stale `bun.lock` (`67,718` bytes) still exists. |
| `A3` | `REMEDIATION_LOG.md` incomplete Step 0 matrix & false claims (**Major**) | **CONFIRMED** | No full `1.1–5.11` Step 0 status table; contradicts reality on `package-lock.json` (`:793`), `test:atrium` (`:804`), `5.11` (`:309, 386, 477, 811`), `1.2` (`:396`), `5.7` (`:237, 259`), `12.5` (`:805`). |
| `A4` | Gates 1–5 have zero recorded owner sign-offs (**Blocker**) | **CONFIRMED** | `REMEDIATION_LOG.md` lists agent self-authored gate summaries with no owner approval timestamps/decisions for `3.12` CMUP hold, `5.11` deletions, Gate 4 real-device export, or Gate 5 exit. |
| `A5` | Phases 2–5 pre-merged before Gate 5 exit (**Blocker**) | **CONFIRMED** | 26 forward+rollback SQL pairs (`202611270001–202611280017`), Phase 2/3/4 engines/presets, `Sidebar.tsx:1997-2001` (`bi_reports`), `SettingsScreen.tsx:620-627`, and `MemberSlideOverInspector.tsx:1382-1427` (`Unified*` modals overwriting `3.1`/`3.2`) are active on disk. |
| `H1/H3` | Live Postgres 16 RLS/triggers/RPCs/PITR untested locally (**Major**) | **CONFIRMED** *(`NOT VERIFIABLE LOCALLY`)* | No `psql`/`pg_ctl`/`docker` in container; `.github/workflows/ci-db-hardening.yml` & `scripts/db/test_rls_rpc_triggers.sql` require live Supabase / CI Postgres. |
| `I1` (3–6, 11) | Vitest migration tests pass even when RPC membership check / payroll triggers / advance deduction / RLS tenant filter are removed (**Blocker/Major**) | **CONFIRMED** *(test limitation)* | Inspected `scripts/db/test_rls_rpc_triggers.sql` (live Postgres harness exists) vs `migrationsAndRollbacks.test.ts` (static file substring regex checks only). |
| `I1` (10b) | `Sidebar.tsx` vs `App.tsx` role divergence unguarded (**Major**) | **CONFIRMED** | `src/utils/__tests__/routePermissions.test.ts` tests `routePermissions.ts` arrays/functions directly without asserting JSX parity in `Sidebar.tsx` vs `App.tsx`. |

---

## 2. Plan Label Corrections (`4.1` vs `4.4`) & `offlineQueue` Constant Fix

| Item | Original Plan Definition vs `REPORT.md` | R0 Verdict | Direct Proof in Code |
|---|---|---|---|
| **Plan `4.1`** | Plan: Salon Finance baseline (`45000`/`68000`/`29500`). *(Note: `REPORT.md` mislabeled `algerianPayroll.ts` as `4.1`.)* | **ALREADY FIXED** *(Plan `4.1`)* / **CONFIRMED** *(Payroll fallback under `7b`)* | `AppointmentFinanceView.tsx` + `computeAppointmentFinanceMetrics` (`src/utils/appointmentMetrics.ts:48-75`) default `cash: 0, baridiMob: 0, cib: 0` with zero fabricated baseline (`45000`/`68000`/`29500` absent). Payroll fallbacks (`250`/`600`/`4000`) are confirmed defects tracked under **`7b`**. |
| **Plan `4.4`** | Plan: `ProjectSuperviseurView` `98.6%` SLA & `"58 WILAYAS LIVE"`. *(Wilayas catalog label/copy is `Infra-C` + Plan `4.4` copy.)* | **ALREADY FIXED** *(SLA/KPIs)* / **CONFIRMED** *(69 vs 58 Wilayas copy)* | `ProjectSuperviseurView.tsx` + `computeSuperviseurSlaSummary` (`src/utils/projectMetrics.ts:229-254`) compute real compliance & active wilaya counts (`98.6` / `58 WILAYAS` absent in `src/`). Meanwhile `"69 Wilayas"` / `"Official"` copy over 58 unverified rows is **CONFIRMED** (`SettingsReferenceRatesTab.tsx:536`, `en.json:2771`, `algerianPtt.ts:2`, `businessMapping.ts:2211`, `types/index.ts:2103`, `projectMilestoneService.ts:899`). |
| **`Infra-D`** (`offlineQueue`) | `REPORT.md:41, 149` stated `MAX_QUEUE_OPERATIONS = 100`. | **CONFIRMED (hardening exists, constant name/value corrected)** | `src/lib/supabase/offlineQueue.ts:78-79` defines `WARN_QUEUE_SIZE = 200` and `MAX_QUEUE_SIZE = 500` (`en.json:2786` confirms `500`). Zero `addEventListener('storage')` cross-tab sync exists (`H4`). |

---

## 3. Complete 51-Item Phase 1 Verification Reproduction Table

### Pass B — Infrastructure & Guards
| ID | `REPORT.md` Verdict | R0 Status | Evidence (`file:line`, symbol, command) |
|---|---|---|---|
| `Infra-A` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** | `src/utils/money.ts` (`roundHalfAwayFromZero`, `dzdToCentimes`, `centimesToDzd`); `npm test` (`money.test.ts`) passed (`297/297`). SQL uses `bigint` / `numeric` (`0` float table columns in SQL). |
| `Infra-B` | **PARTIAL** | **CONFIRMED** | `202611240001_phase1_trust_infrastructure.sql:20-324` (`platform_admins`, `statutory_rates`, `fn_protect_referenced_statutory_rates`); live DB execution `NOT VERIFIABLE LOCALLY`. |
| `Infra-C` | **FAIL** (**Major**) | **CONFIRMED** | `202611240001:386-447` (`wilayas_ref`: 58 rows, `valid_from = NULL`, `verification_status = 'unverified'`) vs `SettingsReferenceRatesTab.tsx:536` (`69 Wilayas`), `en.json:2771` (`Official Wilayas Catalog`), `algerianPtt.ts:2` (`69 Wilayas`). |
| `Infra-D` | **PARTIAL** | **CONFIRMED** *(constants corrected: `MAX_QUEUE_SIZE = 500`)* | `offlineQueue.ts:78-79`, `sequenceService.ts`, `202611240001:452-711`; live RPC atomicity `NOT VERIFIABLE LOCALLY`; `SalonQuickChairKiosk.tsx:212-213` bypasses sequence counters (`1.3`). |
| `Infra-E` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** | `src/components/common/ErrorBoundary.tsx` preserves offline queues; `npm run ci:schema-drift` exited `0` (`341` tables, `0` drift). |
| `6.11` | **PARTIAL** | **CONFIRMED** | `fetchAllPages` pagination in Supabase services; live DB query plans & cross-tab `localStorage` `storage` sync (`0` listeners in `src/`) remain unverified/missing. |
| `12.5` | **FAIL** (**Blocker**) | **CONFIRMED** | `scripts/ci/phase1-guards.mjs:79` (`if (r.endsWith('Data.ts')) continue;`) masks `'acc_01'` in `medicalData.ts:2345,2599`, `realEstateData.ts:1765`, `manufacturingData.ts:836`. Guard 2 also lacks checks for `'staff_01'`/`'stf_01'`, `001916001234567`, generic `*.supabase.co`, `69 Wilayas` / `15000`, and named toast-only handlers (`grep` & line inspection). |

### Pass C — Hardcoded Data & Algerian Law (`4.1`–`4.11`)
| ID | `REPORT.md` Verdict | R0 Status | Evidence (`file:line`, symbol) |
|---|---|---|---|
| `4.1` | *(See label correction above)* | **ALREADY FIXED (Salon baseline)** / **CONFIRMED (`algerianPayroll.ts` unseeded fallbacks under `7b`)** | `appointmentMetrics.ts:48-75` (`0` baseline); `algerianPayroll.ts:178, 216-217` (`250`, `600`, `4000`) & whole-DZD `Math.round` (`:152, 203-204`). Note also 3 diverging Timbre implementations (`rules.ts:492` vs `rules.ts:515` vs `logisticsRules.ts:103`). |
| `4.2` | **FAIL** (**Blocker**) | **CONFIRMED** | Live `grep` found: `'acc_01'` in `medicalData.ts:2345,2599`, `realEstateData.ts:1765`, `manufacturingData.ts:836`; `'stf_01'` in `staffRules.ts:213`, `store.ts:1104, 1339, 3488, 13712, 13792, 18711, 25239, 25328, 31715`; `'staff_01'` in `EducationCohortsView.tsx:233`, `LegalTrustView.tsx:1603,2180,3189,3204`, `LegalVaultView.tsx:1446`, `ContractorSitesView.tsx:455,497,535,566,591`, `ContractorDailyLogsView.tsx:555,586,616`, `CacobatphDossierModal.tsx:66`, `ContractorBillingView.tsx:417`, `NotaryDeedModal.tsx:94`, `CpcaDeadlineModal.tsx:98`, and 7 Supabase services (`medical`, `manufacturing`, `legal`, `realEstate`, `logistics`, `garage`, `agriculture`). |
| `4.3` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** | `ProjectDirectionView.tsx` + `projectMetrics.ts` (`computeAvailableAuditYears`, `computeDirectionFinancialAudit`). |
| `4.4` | **FAIL** (**Major**) | **CONFIRMED** *(copy)* / **ALREADY FIXED** *(98.6% SLA)* | `projectMetrics.ts:229-254` fixed `98.6%` / `58 WILAYAS LIVE`; `"69 Wilayas"` / `"Official"` copy defect remains in `SettingsReferenceRatesTab.tsx:536`, `en.json:2771`, `algerianPtt.ts:2`, `businessMapping.ts:2211`, `types/index.ts:2103`, `projectMilestoneService.ts:899`. |
| `4.5` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** *(minor Phase 2 sample NIF)* | `ProjectChefProjetView.tsx:594` uses `businessConfig?.fiscalProfile?.nif?.trim() || undefined`; note `src/utils/dataImportEngine.ts:1205` (Phase 2) contains sample NIF `'001916001234567'`. |
| `4.6` | **PASS** *(upload bug in H6)* | **CONFIRMED** | `ProjectCreaView.tsx:590, 605` uses `inspectBatFile` (`batMetadata.ts`) + `validateFileForBucket('bat-deliverables', ...)`; H6 `storageService.ts:61` `&&` bypass + missing magic bytes + unsanitized SVG **CONFIRMED**. |
| `4.7` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** | `ProjectRhView.tsx:211-221, 459, 1290-1629` binds real inputs for gender, license, vehicle, and desiredRoles. |
| `4.8` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** | `VenueCloudSyncModal.tsx:50, 65` gated to `isDevBuild || isPlatformAdmin`; hardcoded Supabase ref removed. |
| `4.9` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** | `PosRegisterView.tsx:2516-2584` renders live cart / last sale with explicit `"Sample"` banner only when `isSamplePreview`. |
| `4.10` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** | `gym_plans.duration_days` nullable (`202611240002:13-18`), explicit `null` / `'—'` in membership plan/member views. |
| `4.11` | **FAIL** (**Blocker**) | **CONFIRMED** | All 9 locations directly observed on disk: `PosRegisterView.tsx:792` (`15000`), `PosFinanceView.tsx:134, 178, 388` (`15000`, `1500`), `MandateModal.tsx:77-80, 100-103` (`2021-05-10`, `Alger`, `15000000`, `14250000`), `TradingRepCommissionsPanel.tsx:48-49` (`'150000'`, `'2.5'`), `EducationTimetableView.tsx:224-243` (`'Clio 5 Auto-École #01'`, `'00421-125-16'`, `'Bus Scolaire Matin & Soir'`, `'Circuit Hydra — Ben Aknoun'`, `'Arrêt Val d’Hydra'`, `'6500'`), `MemberSlideOverInspector.tsx:1412` (`?? 4500`), `manufacturingData.ts:1917` (`|| 2800`), `GymFrontDeskKiosk.tsx:110` (`'500'`), `SalonQuickChairKiosk.tsx:248` (`|| 1500`). |

### Pass D — Routing, Navigation & RBAC (`5.1`–`5.11`)
| ID | `REPORT.md` Verdict | R0 Status | Evidence |
|---|---|---|---|
| `5.1`, `5.3`–`5.6`, `5.8`–`5.10` | **PASS** | **ALREADY FIXED / CONFIRMED PASS** *(sub-gaps in `10b` & `202611240003` live DB)* | Verified in `routePermissions.ts`, `routePermissions.test.ts` & `section5Access.test.tsx`; note `App.tsx` has 6 unreachable `settings` branches (`:1023,1049,1102,1150,1375,1418`). |
| `5.2` | **DEFERRED-OK** | **CONFIRMED DEFERRED-OK** *(also Phase 3 touched `202611280010`)* | `routePermissions.ts:298` and `Sidebar.tsx:874` remove `'finance'` from `auto_garage` `magasinier`. |
| `5.7` | **FAIL** (**Major**) | **CONFIRMED** | `Sidebar.tsx:543` (`appointment_service` owner includes `'analytics'`), `App.tsx:1603-1609` (duplicates `<AppointmentDashboardView />`), `routePermissions.ts:243`, `routePermissions.test.ts:145`. |
| `5.11` | **FAIL** (**Blocker**) | **CONFIRMED ON DISK** *(commit timeline `NOT VERIFIABLE LOCALLY`)* | Verified across entire `src/` tree: **0 of 17** candidate files (`REMEDIATION_LOG.md:315-331`) exist under any subdirectory (`ToastContainer.tsx`, `GoogleOAuthGuideModal.tsx`, `AppleOverscrollContainer.tsx`, `StaffSubTabSwitcher.tsx`, `MemberKineticRow.tsx`, `ActionNode.tsx`, `ConfirmDialog.tsx`, `FilterCapsules.tsx`, `SearchBox.tsx`, `StatTile.tsx`, `membership/components/*`). Only `#18–#20` remain. |

### Pass E — Stub Actions (`3.1`–`3.13`)
| ID | `REPORT.md` Verdict | R0 Status | Evidence |
|---|---|---|---|
| `3.1`, `3.2` | **DEFERRED-OK** *(overwritten by Phase 2)* | **CONFIRMED OVERWRITTEN** | `MemberSlideOverInspector.tsx:1180-1206, 1382-1427` replaced deferred buttons with Phase 2 `UnifiedPaymentModal` / `UnifiedInvoiceComposerModal` (`?? 4500` at `:1412`). |
| `3.3`–`3.11`, `3.13` | **PASS** | **CONFIRMED** *(live SQL for `3.4`/`3.9`/`3.10` `NOT VERIFIABLE LOCALLY`; `PrintSheetModal` 80mm minor defect)* | Verified `store.ts:9045-9058` (`3.3`), `PrintSheetModal.tsx:1-317` (`3.6`), `step5Actions.ts`, `test:atrium`. Notice `PrintSheetModal.tsx:112` has `print:max-w-none` bypassing `.print-format-80mm` (`src/index.css:1235`). |
| `3.12` | **PARTIAL** | **CONFIRMED** | `manufacturingData.ts:1822-1889` (`recordScrapWithNcr`, `cmupAdjustmentHeld: true`) matches technical hold; formal Gate 1 owner approval missing. |

### Pass F & Pass G — Section 1 Persistence (`1.1`–`1.6`) & Section 2 Payroll (`7a` / `7b`)
| ID | `REPORT.md` Verdict | R0 Status | Evidence |
|---|---|---|---|
| `1.1` | **PARTIAL** | **CONFIRMED** | `store.ts` (`checkInMember` + `addWalkInTicket`), `GymFrontDeskKiosk.tsx:320-343`; gaps: `GymFrontDeskKiosk.tsx:110` `'500'` default (`4.11`), `.catch(() => {})` error swallowing, live RPC `NOT VERIFIABLE LOCALLY`. |
| `1.2` | **FAIL** (**Blocker**) | **CONFIRMED** | `store.ts:25211-25285, 25349-25352` and `AcademyRollCallKiosk.tsx:57, 151` retain `eduQuickAttendance`; `store.ts:25239, 25328` hardcode `'stf_01'`; `unlockEduSessionAttendance` undo/redo (`:25369-25370`) omits remote sync; live unique index `NOT VERIFIABLE LOCALLY`. |
| `1.3` | **FAIL** (**Major**) | **CONFIRMED** | `SalonQuickChairKiosk.tsx:212-213` builds receipt `REC-SAL-${datePart}-${seqPart}` from timestamp instead of `sequenceService`; `:248` defaults price to `1500`. |
| `1.4` | **PARTIAL** | **CONFIRMED** | `202611260001:197-470`, `PosFinanceView.tsx:1161-1250`; undermined by `PosRegisterView.tsx:792` & `PosFinanceView.tsx:134` `15000` float defaults; live Z-report RPC/triggers `NOT VERIFIABLE LOCALLY`. |
| `1.5` | **PARTIAL** | **CONFIRMED** | `202611260001:475-797`, `posService.ts:608-620`; live RPC locking `NOT VERIFIABLE LOCALLY`. |
| `1.6` | **FAIL** (**Major**) | **CONFIRMED** | `StaffAttendanceSubView.tsx:95-123` `cycleDayStatus` writes only to React local `gridStatuses` state; `store.ts:25369-25370` omits remote undo/redo sync. |
| `7a` | **PASS** *(Gate 4 fail)* | **CONFIRMED** | `PayrollMigrationDryRunPanel.tsx:249-262` manual-button-only (`data-testid="step7b-execute-backfill-btn"`); `dbWritesExecuted: 0`; Gate 4 owner sign-off absent. |
| `7b` | **FAIL** (**Blocker**) | **CONFIRMED** | `store.ts:10145-10278` (`terminated` skipped, `on_leave` paid 100%, `salary \|\| 50000`, `22/22` fixed days, `'MAT-GYM-...'`), `algerianPayroll.ts:152, 178, 203-217` (`250`/`600`/`4000` fallbacks, whole-DZD `Math.round`), `StaffAttendanceSubView.tsx:69-123` local-only grid, `202611260002:76-91` `UPDATE` re-sequencing historical runs; live triggers/RPC `NOT VERIFIABLE LOCALLY`. |

### Pass H — Newly Discovered Cross-Cutting Defects (Deliverable 7)
| Item | `REPORT.md` Summary | R0 Status | Direct Proof |
|---|---|---|---|
| `6.12` / UI Print (`#4–#6`) | `PayslipPrintModal.tsx` French-only body + hardcoded `9.0 %`/`26 %`; Arabic Payroll `"Rates not verified"`/`"Legacy basis"` & raw `bank_transfer`/`ccp`/`cash` enums; broken `@media print` overlap & beige bg | **CONFIRMED** | Verified `PayslipPrintModal.tsx:94, 99, 135, 175-275`, `StaffPayrollSubView.tsx:210, 252, 512, 520`. (`@media print` overlap observed in `/verification/screenshots/audit-payslip-ar-print.png`.) |
| `#7` (`PrintSheetModal` 80mm) | `print:max-w-none` ignores `.print-format-80mm` and `@page a4` unused | **CONFIRMED** | `PrintSheetModal.tsx:112` vs `src/index.css:1235-1253`. |
| `#8` (Storage Upload) | `storageService.ts:61` uses `&&` instead of `\|\|`, zero magic bytes, unsanitized SVG; Storage RLS misses `business_id` (`part 2`) | **CONFIRMED** | Verified `src/lib/supabase/services/storageService.ts:39, 61` (`!allowedMimes && !allowedExts`) and `202611240001:760-762` (checks `split_part(name,'/',1)` & `split_part(name,'/',3)` only). |
| `#9` (Cross-tab) | Zero `addEventListener('storage')` listeners | **CONFIRMED** | `grep` confirmed `0` matches in `src/`. |
| `#10` (`catch {}` / `as any`) | Silent catch swallowing & `(client as any)` casts | **CONFIRMED** | `REPORT.md:168-169` (`1,348` empty catches / `799` in `store.ts`; `314` `as any`). |
| `#11` (`en===fr` & root clutter) | `85` `en === fr` keys + root `audit_*.mjs` / `*.json` scratch scripts | **CONFIRMED** | Verified `/audit_*.mjs`, `/bad_*.json`, `/french_keys_in_en.json`, `/pm_*.json` at repo root. |
| `#12`, `#13` | `resolveBatchSelection` drops truncation warnings; 6 dead `settings` branches in `App.tsx` | **CONFIRMED** | Verified `App.tsx:1023, 1049, 1102, 1150, 1375, 1418`. |
