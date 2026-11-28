# Atrium ERP & CRM — Phase 1 (Trust) Independent Verification Report

**Audit Date**: 2026-11-28  
**Role**: Independent QA & Security Auditor (Read-Only on Working Tree)  
**Scope**: Phase 1 (Trust) Remediation (`implementation_plan__16__7beaf827.md`, Master Prompt Sections 0–15, `REMEDIATION_LOG.md`, `VERTICAL_CATALOG.md`)  
**Audit Status**: **COMPLETE** (Passes A–I Executed; Live Postgres / Production Execution Marked `NOT VERIFIABLE`)  
**Gate 5 Recommendation**: **NO-GO** (`6` Blocker Item Failures + `3` Process/Governance Blocker Failures)

---

## Pass A — Process, Repo Hygiene, Gates & Confirmed Decisions

### A1–A5. Process, Build Health, Log Completeness, Gate Compliance & Scope Discipline
| Check | Verdict | Severity | Evidence |
| --- | --- | --- | --- |
| `A1` Clean git history & `fix(<vertical\|all>): <ID> <summary>` commits | **NOT VERIFIABLE** / **FAIL** | **Major** | `.git` directory is absent in `/app/applet` (GitHub import snapshot without git history). Step 0 baseline commit hash, branch history, per-item commit atomicity, and baseline-vs-HEAD test diff cannot be verified. |
| `A1` Required input artifacts in expected root paths | **PARTIAL** | **Major** | Root `/implementation_plan.md` is missing (located at `/public/assets/aistudio/implementation_plan__16__7beaf827.md` and `implementation_plan__9__8f789d31.md`). Master prompt archived at `/public/assets/aistudio/Paste_November_24__2026_-_8_53PM_d817e55d`. `REMEDIATION_LOG.md` and `docs/VERTICAL_CATALOG.md` exist. |
| `A2` Build health (`tsc`, `npm test`, `test:atrium`, `ci:guards`, `ci:schema-drift`) | **FAIL** | **Major** | `npx tsc --noEmit` (`0` errors), `npm test` (`297/297`, 11 suites), `npm run ci:guards` (`0` findings), `npm run ci:schema-drift` (`0` issues), **but `npm run test:atrium` FAILS (`61 passed, 1 failed`, `454 / 455` tests)**: `src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts:1036` fails because `package-lock.json` is missing on disk. Baseline commit comparison `NOT VERIFIABLE` (no `.git`). |
| `A3` `REMEDIATION_LOG.md` completeness | **FAIL** | **Major** | Missing full item-by-item Step 0 `1.1–5.11` verification table (`CONFIRMED` / `ALREADY FIXED` / `NOT FOUND`). Contains 6+ contradicted or unsubstantiated claims (see Deliverable Section 6). |
| `A4` Gates 1–4 human approvals & chronology | **FAIL** | **Blocker** | `REMEDIATION_LOG.md` records Gates 1–4 only as self-authored agent statuses. No owner sign-off exists for Gate 1 (`3.12` CMUP hold), Gate 2 infrastructure, Gate 3 (`5.11` deletions), or Gate 4 (real-device dry-run export before Step 7b write path activation). |
| `A4` `5.11` Zero unapproved deletions rule | **FAIL** | **Blocker** | All 17 orphan candidate files (#1–#17 in `REMEDIATION_LOG.md:315-331`, e.g. `ToastContainer.tsx`, `GoogleOAuthGuideModal.tsx`, `AppleOverscrollContainer.tsx`, `StaffSubTabSwitcher.tsx`, `MemberKineticRow.tsx`, `ActionNode.tsx`, `ConfirmDialog.tsx`, `FilterCapsules.tsx`, `SearchBox.tsx`, `StatTile.tsx`, `membership/components/*`) **have been deleted** from disk despite `REMEDIATION_LOG.md:309, 386, 477, 811` claiming zero unapproved deletions. Only #18–#20 (`Keep`) remain. |
| `A5` Scope discipline (no Phase 2–5 code pre-merged before Gate 5; no vertical-private payment/invoice tables) | **FAIL** | **Blocker** | Phases 2–5 (`supabase/migrations/202611270001`–`202611280017`, 26 forward+rollback pairs; `invoicingEngine.ts`, `scfAccountingEngine.ts`, `crmPartyEngine.ts`, `wmsEngine.ts`, `tradePresets.ts`, `dataAccessContract.ts`, `MemberSlideOverInspector.tsx` wired to `UnifiedPaymentModal`/`UnifiedInvoiceComposerModal`) are already merged ahead of Gate 5 exit. No vertical-private payment/invoice tables were added for `3.1`/`3.2` (`PASS` on sub-check); `project_milestone` RH/Compta payroll parity cannot be diffed against baseline (no `.git`). |
| Local PostgreSQL 16 verification capability | **NOT VERIFIABLE** | **Major** | `psql`, `pg_ctl`, and `docker` are absent from the sandbox container; live RLS, trigger, RPC, constraint, and rollback SQL execution cannot be run locally. |

### Confirmed Decisions 1–5 Audit
- **Decision 1 (`platform_admins`, `statutory_rates`, `wilayas_ref`)**: **PARTIAL** — Tables, RLS, and immutability triggers exist in `supabase/migrations/202611240001_phase1_trust_infrastructure.sql`; live DB RLS/trigger verification is `NOT VERIFIABLE`. UI/locale strings still claim `"69 Wilayas"` / `"Official"` over 58 unverified rows (`Infra-C`, `4.4`).
- **Decision 2 (`effective_from`-only versioning, `rate_snapshot`, `unverified` statutory status)**: **PARTIAL** — DB triggers and UI badges mark statutory parameters `unverified`/`Legacy basis`, **but** `202611260002` lines 76–91 mutate historical `staff_payroll_runs` via `UPDATE` re-sequencing, `PayslipPrintModal.tsx:204, 261` hardcode `"9.0 %"` / `"26 %"` in French-only HTML, and `algerianPayroll.ts` / `store.ts` contain silent fallbacks (`50000`, `250`, `600`, `4000`) + missing pro-rata/leave logic (`7b`).
- **Decision 3 (Step 7a Dry-Run Inspector & Gate 4)**: **FAIL** — Technical panel (`PayrollMigrationDryRunPanel.tsx`, `payrollMigrationDryRun.ts`, `dbWritesExecuted: 0`) works cleanly, **but** Gate 4 human approval and real-device exported dry-run JSON/CSV did not occur before Step 7b activation.
- **Decision 4 (Offline Z-Report Option B provisional numbering)**: **PARTIAL** — `PosFinanceView.tsx:1161-1250` renders provisional `"PROVISIONAL — NOT FINAL Z"` watermark and `-500.00 DZD` (`-50000` centimes) PIN gate (`step6Persistence.ts`), **but** live `allocate_sequence_number` RPC reconciliation and `pos_z_reports` trigger execution are `NOT VERIFIABLE`, and `PosRegisterView.tsx:790-795` / `PosFinanceView.tsx:134` undermine cash drawer integrity with hardcoded `15000` DZD float fallbacks (`4.11`).
- **Decision 5 (One-Pass Static Hardening Sweep)**: **FAIL** — `scripts/ci/phase1-guards.mjs:79` exempts `*Data.ts`, missing live `'acc_01'` fallbacks, `'staff_01'`, sample NIF `'001916001234567'`, `15000` float defaults, extracted toast-only handlers, and hardcoded JSX text (proven by Pass I probes).

---

## Pass B — Infrastructure & Global Hardening (`Infra-A`–`Infra-E`, `6.11`, `12.5`)

| Item | Verdict | Severity | Evidence |
| --- | --- | --- | --- |
| `Infra-A` Money centimes math (`round half up` / away from zero) | **PASS** | — | `src/utils/money.ts` (`dzdToCentimes`, `centimesToDzd`, `roundHalfAwayFromZero`, `sumCentimes`), proven by `src/utils/money.test.ts` (included in `npm test` `297/297`) and Pass I Probe 7 (`7_rounding_floor` fails `money.test.ts`). *(SQL-side centime constraints `NOT VERIFIABLE` live without `psql`.)* |
| `Infra-B` `platform_admins`, `statutory_rates`, verification banner | **PARTIAL** | **Major** | `supabase/migrations/202611240001_phase1_trust_infrastructure.sql` creates `platform_admins` (zero committed UUIDs verified by grep), `statutory_rates` (`effective_from`-only, `verification_status = 'unverified'`, `snmg_dzd = NULL`), immutability trigger, and RLS; `referenceDataService.ts` + `referenceAndSequence.test.ts` cover client/service logic. Live Postgres trigger/RLS enforcement `NOT VERIFIABLE`. |
| `Infra-C` `wilayas_ref` (unverified 58 rows vs "69 Wilayas" copy) | **FAIL** | **Major** | `wilayas_ref` (`202611240001`, 58 rows, `valid_from = NULL`), `algerianWilayas.ts`, and `algerianPtt.ts` contain 58 unverified rows, yet `SettingsReferenceRatesTab.tsx:536`, `src/utils/locales/en.json:2771`, `algerianPtt.ts:2`, `businessMapping.ts:2211`, `types/index.ts:2103`, and `projectMilestoneService.ts:899` still claim `"69 Wilayas"` / `"Official"`. |
| `Infra-D` `allocate_sequence_number`, `offlineQueue`, 100-op cap, FIFO, poison-pill quarantine | **PARTIAL** | **Major** | `sequenceService.ts` + `src/lib/supabase/offlineQueue.ts` (`MAX_QUEUE_OPERATIONS = 100`, FIFO ordering, deterministic idempotency keys, poison-pill quarantine with backoff), proven by `offlineQueueHardening.test.ts`, `syncCoordinator.test.ts`, and `referenceAndSequence.test.ts` (and Pass I Probes 1–2). DB `allocate_sequence_number` concurrency/membership enforcement `NOT VERIFIABLE` locally (Probe 3 exited `0`). |
| `Infra-E` Global `ErrorBoundary` + `schemaDrift` check | **PASS** | — | `src/components/common/ErrorBoundary.tsx` wraps root, preserves offline queue/quarantine across error-cache clears (proven by `offlineQueueHardening.test.ts` & Pass I Probe 8); `npm run ci:schema-drift` exits `0` (`341` SQL tables, `278` queried, `0` drift issues). |
| `6.11` Unbounded collection queries / pagination | **PARTIAL** | **Major** | `fetchAllPages` pagination (`max_rows = 1000`, `id` tiebreakers) and scoped filters implemented in Supabase services, but live query plans/row caps `NOT VERIFIABLE` without Postgres. |
| `12.5` Static CI Guards (`scripts/ci/phase1-guards.mjs`) | **FAIL** | **Blocker** | `npm run ci:guards` falsely reports `0 total finding(s) [STRICT PASS]`. `scripts/ci/phase1-guards.mjs:79` skips all `*Data.ts` files (`if (r.endsWith('Data.ts')) continue;`), masking 3 live `'acc_01'` fallbacks (`medicalData.ts:2345,2599`, `realEstateData.ts:1765`). Guard 1 misses named toast-only handlers (`guard_toast_only_named_handler` exited `0`). Guard 2 misses `'staff_01'`, `'001916001234567'`, generic `*.supabase.co` URLs, `58 WILAYAS` strings, and `15000` float fallbacks. Guard 4 checks dictionary key parity only, not hardcoded JSX strings (`guard_hardcoded_jsx_str` exited `0`). |

---

## Pass C — Hardcoded Data & Algerian Law (`4.1`–`4.11`)

| Item | Verdict | Severity | Evidence |
| --- | --- | --- | --- |
| `4.1` Algerian statutory payroll constants honest `'unverified'` marking | **PARTIAL** | **Major** | `src/utils/algerianPayroll.ts` + `algerianPayroll.test.ts` mark seeded constants `'unverified'`, **but** `algerianPayroll.ts:178, 216-217` and `store.ts:10257` apply unflagged fallback values (`50000`, `hourlyRate = 250`, `Panier = 600 * workedDays`, `Transport = 4000`) and whole-DZD `Math.round` (`:152, 203-204`). |
| `4.2` Zero `'acc_01'` / `'staff_01'` / mock tenant fallbacks in runtime paths | **FAIL** | **Blocker** | Live `'acc_01'` fallbacks in `src/components/screens/medical/medicalData.ts:2345, 2599` and `src/components/screens/realestate/realEstateData.ts:1765`. Live `'staff_01'` / `'stf_01'` fallbacks in `store.ts:25239, 25328`, `LegalVaultView.tsx:1446`, `LegalTrustView.tsx:1603,2180,3189,3204`, `CpcaDeadlineModal.tsx:98`, `NotaryDeedModal.tsx:94`, `ContractorBillingView.tsx:417`, `ContractorDailyLogsView.tsx`, `ContractorSitesView.tsx`, `CacobatphDossierModal.tsx:66`, and `EducationCohortsView.tsx:233`. |
| `4.3` `ProjectDirectionView` annual audit filter & KPI derivation | **PASS** | — | `src/components/screens/project/ProjectDirectionView.tsx` derives `selectedAuditYear` via `computeAvailableAuditYears` and `computeDirectionFinancialAudit` (`projectMetrics.ts`) with CSV export (`projectMetrics.test.ts`). |
| `4.4` Wilayas / PTT honest count & status | **FAIL** | **Major** | Same defect as `Infra-C`: 58-row unverified catalog labeled `"Official Wilayas Catalog"` / `"69 Wilayas"` (`SettingsReferenceRatesTab.tsx:536`, `en.json:2771`, `algerianPtt.ts:2`, `businessMapping.ts:2211`, `types/index.ts:2103`, `projectMilestoneService.ts:899`). |
| `4.5` `ProjectChefProjetView` / `ProjectSuperviseurView` declarant, NIF & receipt upload | **PASS** | — | `ProjectChefProjetView.tsx:594` resolves `businessConfig?.fiscalProfile?.nif?.trim() || undefined` (no hardcoded NIF or Unsplash URL) and validates receipt uploads via `validateFileForBucket('expense-receipts', ...)`. *(Note: `dataImportEngine.ts:1205` still emits sample NIF `'001916001234567'`.)* |
| `4.6` `ProjectCreaView` BAT upload binary metadata extraction | **PASS** | — | `ProjectCreaView.tsx:590, 605` invokes `validateFileForBucket('bat-deliverables', file)` and `inspectBatFile(file)` (`src/utils/batMetadata.ts`), verified by `src/utils/__tests__/batMetadata.test.ts` (PDF/PNG/TIFF binary header inspection). *(Upload validator MIME/extension `&&` defect logged in Pass H6.)* |
| `4.7` `ProjectRhView` interactive talent form inputs & validation | **PASS** | — | `ProjectRhView.tsx:211-221, 459, 1290-1629` binds interactive inputs for `gender`, `hasDriverLicense`, `isVehicleOwner`, and `desiredRoles` (with `desiredRoles.length === 0` validation). |
| `4.8` `VenueCloudSyncModal` runtime config & platform-admin gate | **PASS** | — | `VenueCloudSyncModal.tsx:50, 65` gates modal visibility to `isDevBuild || isPlatformAdmin` (queried via `platform_admins` RPC) and derives Supabase host/tenant from runtime env (`tzzncsbvezywtaknwind.supabase.co` removed). |
| `4.9` `PosRegisterView` receipt preview live cart / last sale with explicit `"Sample"` fallback | **PASS** | — | `PosRegisterView.tsx:2516-2584` renders `usingLiveCart` or `usingLastSale`, displaying `Sample` (`shop_receipt_sample_*`) only when `isSamplePreview === true`. |
| `4.10` Membership plan quota / duration explicit `null` / `'—'` | **PASS** | — | Verified in `SettingsFormulesTab.tsx` (`null` on empty), `MemberModal.tsx:217-223,256,287` (`durationDays ?? null` / `'—'`), `MembershipRegistrationsView.tsx:1004` (`'—'`), and `MemberSlideOverInspector.tsx:266-276,873-888` (`null` + `'Configure plan quota'`). |
| `4.11` No hardcoded currency/float/creation defaults in modals/POS/forms | **FAIL** | **Blocker** | Multiple live hardcoded financial/form defaults confirmed: (1) `PosRegisterView.tsx:790-795` (`handleQuickOpenCashDrawer` hardcodes `openingFloatCentimes: dzdToCentimes(15000)` wired at `:3145, :3532`); (2) `PosFinanceView.tsx:134` (`openingFloatInput` falls back to `15000`); (3) `MandateModal.tsx:77-80,100-103` (`ownerIdIssueDate = '2021-05-10'`, `ownerIdIssueDaira = 'Alger'`, `askingPriceDzd` fallback `15000000`, `minimumAcceptablePriceDzd` fallback `14250000`); (4) `TradingRepCommissionsPanel.tsx:48` (`'150000'`); (5) `EducationTimetableView.tsx:224-225,240-243` (`'Clio 5 Auto-École #01'`, `'00421-125-16'`, `'Bus Scolaire Matin & Soir'`, `'Circuit Hydra — Ben Aknoun'`, `'Arrêt Val d’Hydra'`); (6) `MemberSlideOverInspector.tsx:1412` (`?? 4500`); (7) `manufacturingData.ts:1917` (`targetMachine?.hourlyCostDzd \|\| 2800`); (8) `GymFrontDeskKiosk.tsx:110, 345` (`walkInAmount = 500`); (9) `SalonQuickChairKiosk.tsx:248` (`1500`). |

---

## Pass D — Routing, Navigation & RBAC (`5.1`–`5.11`)

| Item | Verdict | Severity | Evidence |
| --- | --- | --- | --- |
| `5.1` Membership `finance` route for owners | **PASS** | — | `routePermissions.ts` + `App.tsx` route `'finance'` to `MembershipFinanceView`; `Sidebar.tsx` exposes `finance` to owners. Proven by `routePermissions.test.ts` & `section5Access.test.tsx`. |
| `5.2` `auto_garage` `magasinier` finance (`Réceptions`) | **DEFERRED-OK** | — | `routePermissions.ts:298` and `Sidebar.tsx:874` removed `'finance'` from `auto_garage` `magasinier` (explicitly matching approved `"5.2 tab removal"` deferral; building dedicated `AutoGarageReceptionsView` deferred to Phase 3). |
| `5.3` `legal_accounting` `secretaire_caisse` filing route | **PASS** | — | `routePermissions.ts` + `App.tsx` route `secretaire_caisse` `'registrations'` to filing-scoped `LegalVaultView`; verified by `routePermissions.test.ts`. |
| `5.4` `logistics_delivery` `hub_sorter` / `stop_desk_agent` routing | **PASS** | — | Scoped role routing and Sidebar/App alignment in `routePermissions.ts` (`routePermissions.test.ts`). |
| `5.5` Unified `normalizeRole(category, role)` & alias resolution | **PASS** | — | Single `normalizeRole` definition in `src/utils/routePermissions.ts`, shared across `Sidebar.tsx`, `App.tsx`, and `staffRules.ts`, verified by `routePermissions.test.ts` (441 lines). |
| `5.6` Group B & multi-role `staffRules` audit parity | **PASS** | — | Audited across all 16 verticals (`routePermissions.test.ts` & `section5Access.test.tsx`). |
| `5.7` Remove duplicate `analytics` tab for `appointment_service` owners | **FAIL** | **Major** | **NOT FIXED.** `src/components/layout/Sidebar.tsx:543` still exposes `{ id: 'analytics', ... }` for `appointment_service` owners, `src/App.tsx:1603` still maps `'analytics'` to `<AppointmentDashboardView />`, and `routePermissions.test.ts:145` preserves `'analytics'` in the golden set. Directly contradicts `REMEDIATION_LOG.md:237, 259`. |
| `5.8` `agriculture_farming` `zootechnicien` explicit scoping | **PASS** | — | Permitted routes restricted (`home`, `registrations`); unauthorized routes render `AccessRestrictedView` with audit logging (`routePermissions.test.ts` & `section5Access.test.tsx`). |
| `5.9` Semantic route aliases (`qc`, `orders`, `attendance`, etc.) | **PASS** | — | Semantic aliases resolve identically across `routePermissions.ts` (`routePermissions.test.ts`). *(Note: `routePermissions.test.ts` only tests pure `routePermissions.ts` functions and fails to catch Sidebar-vs-App divergence — see Pass I Probe `10b`.)* |
| `5.10` Explicit `AccessRestrictedView` + `log_access_denied_event` + Settings preferences-only | **PASS** | — | `App.tsx:745-1925`, `SettingsScreen.tsx` (`effectivePreferencesOnly`), `CommandPaletteModal.tsx`, `202611240003_phase1_security_audit_rpc.sql`, `section5Access.test.tsx`. *(Minor hygiene: 6 unreachable `activeScreen === 'settings'` branches in `App.tsx:1023,1049,1102,1150,1375,1418` below line `756`; live RPC rate-limit `NOT VERIFIABLE`.)* |
| `5.11` Orphan candidates staged without unapproved deletions | **FAIL** | **Blocker** | Contradicts `REMEDIATION_LOG.md`: all 17 files marked `Ready to Delete (0 deleted)` in `REMEDIATION_LOG.md:315-331` were already deleted from disk without Gate 3 owner sign-off. |

---

## Pass E — Stub Actions & Fake-Success Elimination (`3.1`–`3.13`)

| Item | Verdict | Severity | Evidence |
| --- | --- | --- | --- |
| `3.1` Member inspector Quick Payment stub | **DEFERRED-OK** *(overwritten by Phase 2)* | **Minor** | Approved Phase 1 Step 5 deferral (`REMEDIATION_LOG.md:363`), then overwritten pre-Gate-5 by Phase 2 Step 1 (`UnifiedPaymentModal` at `MemberSlideOverInspector.tsx:1180-1206, 1382-1402`). Overwrite violates Gate 5 ordering (`A5`); line `1412` retains `?? 4500` (`4.11`). |
| `3.2` Member inspector Generate Invoice stub | **DEFERRED-OK** *(overwritten by Phase 2)* | — | Approved Phase 1 Step 5 deferral, then overwritten pre-Gate-5 by Phase 2 Step 1 (`UnifiedInvoiceComposerModal` at `MemberSlideOverInspector.tsx:1403-1427`). |
| `3.3` Member inspector Open Shop linked to member | **PASS** | — | `store.ts:9045-9058` (`openShopForMember` stores `pendingShopMemberId`, navigates to `'shop'`), consumed in `MembershipShopView.tsx:113,122-127` (`boundMemberId` + `clearPendingShopMember()`). |
| `3.4` Scheduler enroll member / assign coach / duplicate week | **PASS** | — | `MembershipSchedulerView.tsx` wires `enrollMemberInClass`, `confirmScheduleCoach`, `duplicateScheduleWeek`; verified via `step5Actions.test.ts` and `202611250001_step5_stub_actions.sql`. *(Live SQL execution `NOT VERIFIABLE`.)* |
| `3.5` Membership finance reminders deferred honestly | **PASS** | — | `MembershipFinanceView.tsx:705,1037` keep reminders disabled with explicit `feature_not_available_phase2` notice (no fake toast). |
| `3.6` `PrintSheetModal` RTL, watermark, blocked-popup recovery + plain-text/CSV export | **PASS** | — | `src/components/modals/PrintSheetModal.tsx:1-317` handles `dir={isRtl ? 'rtl' : 'ltr'}`, `watermarkText`, `printFallbackHint`, clipboard copy, and `onExportCsv`. *(Minor print CSS issue: `print:max-w-none` ignores `.print-format-80mm` — see Pass H5.)* |
| `3.7` POS Orders batch print (`Print Receipts`) | **PASS** | — | `PosOrdersView.tsx:1103-1145` uses `resolveBatchSelection(..., 1000)` + `PrintSheetModal` with `REFUNDED`/`VOIDED` watermarks and empty-selection toast (`isEmpty`). *(Minor: `truncatedCount > 0` / `missingIds.length > 0` not surfaced as UI warning.)* |
| `3.8` Education Timetable attendance sheet print (`Feuille d'émargement`) | **PASS** | — | `EducationTimetableView.tsx:1365-1380` uses `resolveBatchSelection(..., 100)` + `openAttendanceSheetPrint` (`PrintSheetModal`). *(Also has `4.11` sample vehicle/bus defaults at `:224-225,240-243`.)* |
| `3.9` Venue Finance security deposit receipt (`DUPLICATA` & print count) | **PASS** | — | `VenueFinanceView.tsx:122-163` calls `issueDepositReceiptPrint(dep.id)` and renders `PrintSheetModal` with `step5_duplicata_watermark` when `isDuplicate`. *(DB persistence `NOT VERIFIABLE` live.)* |
| `3.10` Real Estate inspections validation & artifact sharing | **PASS** | — | `RealEstateInspectionsView.tsx:800,829,980` wires `validateInspection`, `PrintSheetModal`, and `ShareArtifactModal`. |
| `3.11` Trading Sales partial delivery / invoice conversion (`BL` / `Facture` / `Avoir`) | **PASS** | — | `TradingSalesView.tsx:265-289` wires `computeRemainingConvertibleItems` and `convertCommercialDocPartial` (`step5Actions.test.ts`). |
| `3.12` Manufacturing QC scrap + NCR without stock/WIP/CMUP mutation | **PARTIAL** | **Major** | Code matches Gate 1 placeholder rule (`manufacturingData.ts:1822-1889` `recordScrapWithNcr` & `202611250001_step5_stub_actions.sql:271-320` `mfg_scrap_with_ncr` insert `mfg_qc_inspections` + `mfg_ncr_records` with `cmup_adjustment_held: true`), **but** Gate 1 owner approval of the CMUP decision was never recorded (`A4`). |
| `3.13` Trading bulk CSV exports (`TradingSalesView` & `TradingDirectoryView`) | **PASS** | — | `TradingSalesView.tsx:975-1003` and `TradingDirectoryView.tsx:678-705,842-870` use `resolveBatchSelection(..., 1000)` + `downloadCsvSafe`. *(Minor: `truncatedCount` / `missingIds` silently ignored.)* |

---

## Pass F — Section 1 Persistence & Unification (`1.1`–`1.6`)

| Item | Verdict | Severity | Evidence |
| --- | --- | --- | --- |
| `1.1` Gym check-in unification, 5-min duplicate block, PIN override, remote undo, sequential walk-in | **PARTIAL** | **Major** | `store.ts` (`checkInMember` + `evaluateMemberCheckIn` / `gym_record_check_in` + `syncCoordinator.softDeleteRow` on undo; `addWalkInTicket` at `:25074` delegates to `memberService.upsertWalkInTicket`); `GymFrontDeskKiosk.tsx:320-343` uses `sequenceService.allocateFromDeviceBlock`. Proven by `step6Persistence.test.ts` & `step6AndStep7a.test.ts`. **Gaps**: (1) `GymFrontDeskKiosk.tsx:110, 345` defaults `walkInAmount` to `500` (`4.11`); (2) `store.ts` `.catch(() => {})` on remote sync swallows errors silently; (3) `gym_record_check_in` RPC atomicity `NOT VERIFIABLE` live. |
| `1.2` Education attendance SoT, dedupe unique index, lock/unlock + `changeHistory` | **FAIL** | **Blocker** | `202611260001` adds `uq_edu_attendance_session_student_active` (`WHERE deleted_at IS NULL`) and `change_history`, tested in `step6Persistence.test.ts`. **Failures**: (1) `store.ts:25239` (`recordQuickAttendance`) & `:25328` (`unlockEduSessionAttendance`) hardcode `\|\| 'stf_01'` (`4.2`); (2) `store.ts:25211-25285, 25349-25352` and `AcademyRollCallKiosk.tsx:57, 151` retain `eduQuickAttendance` split state, contradicting `REMEDIATION_LOG.md:396`; (3) `unlockEduSessionAttendance` undo/redo (`store.ts:25369-25370`) only mutates local React slices without re-syncing `educationService.upsertAttendance`; (4) Live SQL unique index `NOT VERIFIABLE`. |
| `1.3` Salon chair stations persisted (`started_at`, elapsed tick, centimes) | **FAIL** | **Major** | `store.ts:25128-25206` (`updateSalonChairStation`) persists `salon_chair_stations` with `started_at` ISO timestamp and centimes pricing (`step6Persistence.test.ts`). **Failures**: (1) `SalonQuickChairKiosk.tsx:248` hardcodes default price `1500` (`4.11`); (2) `SalonQuickChairKiosk.tsx:212-213` still builds checkout receipts via `REC-SAL-${datePart}-${String(nowStamp.getTime()).slice(-4)}` (timestamp slice instead of sequential counter even after Phase 2 `6.1` merge). |
| `1.4` POS cash drawer & Option B Z-reports | **PARTIAL** | **Major** | `202611260001` defines `pos_cash_sessions`, `pos_cash_movements`, `pos_z_reports` (`bigint` centimes, immutability trigger); `PosFinanceView.tsx:1161-1250` renders `"PROVISIONAL — NOT FINAL Z"` / `"PROVISOIRE — PAS UN Z DÉFINITIF"`, drift alert flag, and `-500.00 DZD` (`-50000` centimes) PIN gate (`step6Persistence.test.ts` & `step6AndStep7a.test.ts`). **Gaps**: (1) Live Postgres immutability trigger & `allocate_sequence_number('z_report')` drift check `NOT VERIFIABLE`; (2) Undermined by `4.11` `15000` float fallbacks in `PosRegisterView.tsx:790-795` and `PosFinanceView.tsx:134`. |
| `1.5` Atomic POS refund + stock restoration | **PARTIAL** | **Major** | `202611260001` adds `pos_refund_with_stock` and `pos_undo_refund_with_stock` RPCs (skipping non-inventory service lines); `store.ts` (`refundSale`) uses `clampPartialRefundItems` & `computeRefundableQuantities` (`step6Persistence.test.ts`, `step6AndStep7a.test.ts`). **Gap**: Live transactional RPC atomicity & `FOR UPDATE` locking `NOT VERIFIABLE`. |
| `1.6` Group A store actions audit & timer boundary | **FAIL** | **Major** | `REMEDIATION_LOG.md:45-76` catalogs Group A actions and defers live Freelance timer sync (`startTimer`/`pauseTimer`/`resumeTimer`) to Phase 3 (`7.7`, `DEFERRED-OK`), while `stopTimer` syncs completed logs. **Failures**: (1) `StaffAttendanceSubView.tsx:95-123` `cycleDayStatus` mutates only component-local React `useState` (`gridStatuses`) with zero DB/service persistence; (2) `store.ts:25369-25370` `unlockEduSessionAttendance` undo/redo omits remote sync. |

---

## Pass G — Section 2 Payroll, Attendance & Advances (`7a` / `7b`)

| Item | Verdict | Severity | Evidence |
| --- | --- | --- | --- |
| `7a` Read-only dry-run inspector & UUID/collision detection | **PASS** *(Gate 4 governance `FAIL`)* | — | `src/utils/payrollMigrationDryRun.ts` (`analyzePayrollMigrationDryRun`) guarantees `dbWritesExecuted: 0` & `isReadOnlyDryRun: true`, deterministic UUIDs (`deterministicLegacyUuid`), collision detection `(businessId, branchId, periodYear, periodMonth, runType, adjustmentSeq)`, and JSON/CSV export (`PayrollMigrationDryRunPanel.tsx`), proven by `payrollMigrationDryRun.test.ts` & `step6AndStep7a.test.ts:542-689`. *(Gate 4 approval bypassed — see Pass A4.)* |
| `7b` DB schema, triggers, `approve_payroll_run`, statutory flags, backfill & payroll calculations | **FAIL** | **Blocker** | **Working Components**: `202611260002_step7b_payroll_attendance_sot.sql` defines append-only trigger `trg_00_staff_attendance_logs_append_only`, `chk_staff_payroll_runs_adjustment_seq`, immutability triggers, and `SECURITY DEFINER` `approve_payroll_run`; `StaffPayrollSubView.tsx:501-547` & `PayslipPrintModal.tsx:52-146` surface `Rates not verified`, `Legacy basis`, `SNMG not configured` / `below SNMG`, and `'—'` for unset NIF/RC/NSS; `staffService.ts:516-722` preserves `LEGACY_PAYROLL_STORAGE_KEYS` (`step7bPayroll.test.ts`, `step7bPayrollWorkflow.test.tsx`). **Blocking Defects**: **(1) Zero Pro-Rata / Termination / Unpaid Leave Logic**: `store.ts:10145-10149` drops `status === 'terminated'` (no termination pro-rata payslip), includes `on_leave`/frozen/vacation staff at full pay, ignores `hireDate`/`terminationDate`/`staffAttendanceLogs`, and hardcodes `workedDays: 22, standardDays: 22` (`store.ts:10258-10259`); **(2) Silent Financial Fallbacks**: `store.ts:10257` falls back to `member.salary \|\| 50000`, and `algerianPayroll.ts:178, 216-217` fall back to `hourlyRate = 250`, `Panier = 600 * workedDays`, `Transport = 4000`; **(3) Whole-DZD Rounding**: `algerianPayroll.ts:152, 203-204` rounds CNAS/IRG with whole-DZD `Math.round` instead of centime-level rounding; **(4) Non-Persisted Weekly Sheets & Month-Boundary**: `StaffAttendanceSubView.tsx:69-123` stores a 6-day Sat–Thu grid only in React `useState`; **(5) Hardcoded Matricule**: `store.ts:10278` hardcodes `'MAT-GYM-...'` across all verticals; **(6) Migration Mutates Historical Rows**: `202611260002:76-91` silently `UPDATE`s duplicate `staff_payroll_runs`; **(7) Live SQL Triggers/RPC**: `NOT VERIFIABLE` (`psql` absent; Pass I Probes 4–6 exited `0`). |

---

## Pass H — Cross-Cutting Security, Migration Parity, Offline Matrix, i18n & Live Browser Check

### H1. Migrations, Rollbacks & Manifest Parity
- **Forward / Rollback Inventory**: **`38` `.sql` forward migrations** (`202611180001`–`202611280017`) paired 1:1 with **`38` `.down.sql` rollbacks**:
  - Pre-Phase-1 Baseline (`6`): `202611180001`–`202611200001`.
  - Phase 1 Trust (`6`): `202611240001`, `202611240002`, `202611240003`, `202611250001`, `202611260001`, `202611260002`.
  - **Pre-merged Phases 2–5 (`26` — Gate 5 Scope Violation)**: `202611270001`–`202611270009` (Phase 2), `202611280001`–`202611280016` (Phase 3), `202611280017` (Phase 5).
- **Manifest & Transaction Parity Findings**:
  1. `202611260001_step6_section1_persistence.sql` omits `BEGIN; ... COMMIT;` transaction wrapping (unlike `0001`, `0002`, and `202611260002`).
  2. `202611260002_step7b_payroll_attendance_sot.sql:76-91` executes an `UPDATE` rewriting duplicate `staff_payroll_runs` into `run_type = 'adjustment'` rows inside an up-migration without pre-migration row-count inspection (risking silent alteration of historical financial records — Section 14).
  3. `202611240003_phase1_security_audit_rpc.sql` (`5.10` `log_access_denied_event`) was added beyond the initial manifest table (acceptable technical improvement for server-side audit identity + 4s/20-per-60s rate limit), while `202611240001` leaves `wilayas_ref.valid_from = NULL` per Gate 2 despite the manifest citing seeded `valid_from`.
- **Live PostgreSQL 16 Verification**: **`NOT VERIFIABLE`** (`psql`, `pg_ctl`, `docker` unavailable locally; `.github/workflows/ci-db-hardening.yml` and `scripts/db/test_rls_rpc_triggers.sql` could not execute). `scripts/db/backup_postgres.sh`, `restore_drill.sh`, and `docs/PRODUCTION_BACKUP_PITR_RUNBOOK.md` exist on disk but live execution/PITR is `NOT VERIFIABLE`.

### H2. Production Safety & Secrets
- **Client Secrets Scan**: `grep -rnE "SERVICE_ROLE|service_role" src` returned **0 matches**. No hardcoded private JWTs or database URLs in `src/` (only `VenueCloudSyncModal.tsx` previously fixed in `4.8`).
- **Pre-Migration Production Queries**: `REMEDIATION_LOG.md` documented a read-only `acc_01` query check for production, **but omitted** read-only pre-migration production inspection queries for `edu_attendance` active duplicates (deduped by `UPDATE` in `202611260001`), missing `salon_chair_stations.started_at`, and duplicate `staff_payroll_runs` (re-sequenced by `UPDATE` in `202611260002`). Queries provided in Deliverable Section 8.

### H3. Client & Database Tenant Isolation
- **Client Context**: `requireTenantContext()` (`src/lib/supabase/tenantContext.ts`) fails closed when `VITE_ALLOW_DEMO_FALLBACK !== 'true'` (`tenantContext.test.ts` passes).
- **Bypassed Tenant/Staff Fallbacks**: Live `'acc_01'` remains in `medicalData.ts:2345,2599` & `realEstateData.ts:1765`, and `'staff_01'`/`'stf_01'` remain in 10+ UI/store/service files (`4.2`).
- **DB RLS**: **`NOT VERIFIABLE`** live (no Postgres 16).

### H4. Offline Matrix & Concurrency
- **Queue Hardening (`offlineQueue.ts` & `syncCoordinator.ts`)**: `MAX_QUEUE_OPERATIONS = 100`, FIFO replay, deterministic idempotency keys `(table, id, kind)`, poison-pill quarantine for non-retryable 4xx/constraint errors and `MAX_RETRY_ATTEMPTS` with exponential backoff, `activeFlushPromise` single-flight flush guard, `runSingleFlight` coalescing. Verified by `offlineQueueHardening.test.ts` & `syncCoordinator.test.ts`.
- **Optimistic Concurrency**: `mutateOrQueueUpsert`, `mutateOrQueueUpdate`, and `rpcOrQueue` emit `ConcurrencyConflictEvent` on `40001` / `CONFLICT_STALE_VERSION` / 0-row version mismatch without queuing stale overwrites; `ConcurrencyConflictModal.tsx` offers Keep Server / Field Merge / Overwrite.
- **Matrix Gaps**:
  1. **Zero cross-tab synchronization**: `grep -rnE "addEventListener\(['\"]storage['\"]" src` returned **0 matches** — two tabs mutate `localStorage` without cross-tab queue/cache invalidation.
  2. **Inconsistent UI double-submit guards**: Relies primarily on `activeFlushPromise` at flush time rather than uniform UI submit-button idempotency locks across all operational forms.

### H5. i18n, Documents & Print Quality + Live Browser Check (`playwright-cli`)
- **Locale Dictionary Parity (`src/utils/locales/{en,fr,ar}.json`)**: Exactly **`3,475` keys** in each file (`0` missing keys in EN/FR/AR). However, **`85` keys have `en === fr`** (`enEqFrCount: 85`, e.g. `trading_directory_col_tax_ids`, `trading_composer_total_ttc`, `nav_*` abbreviations, `modal_notes`), and 15+ root cleanup/audit helper files (`audit_*.mjs`, `bad_ar_keys.json`, `bad_en_keys.json`, `french_keys_in_en.json`, `pm_keys_dump.json`, `pm_untranslated_remaining.json`) remain in `/app/applet`.
- **Live Headless Chromium Verification (`http://localhost:3000`, screenshots archived under `/verification/screenshots/`)**:
  - Inspected `audit-login.png`, `audit-workspace.png`, `audit-ref-tariffs.png`, `audit-staff.png`, `audit-payroll-view.png`, `audit-payroll-tab.png`, `audit-arabic-payroll.png`, `audit-payslip-ar-screen.png`, `audit-payslip-ar-print.png`.
  - **Arabic RTL Switch**: Verified (`dir="rtl"` switches layout and navigation cleanly).
  - **Confirmed Rendering & Print Defects**:
    1. **Untranslated English Badges in Arabic Payroll UI (`StaffPayrollSubView.tsx`, observed in `audit-payslip-ar-screen.png`)**: `"Rates not verified"` and `"Legacy basis"` render in English next to Arabic `"لم يتم ضبط الحد الأدنى للأجور SNMG — يرجى المراجعة."`.
    2. **Raw Payment Enums (`StaffPayrollSubView.tsx`, observed in `audit-payslip-ar-screen.png`)**: Table pills display `"bank_transfer"`, `"cash"`, `"ccp"` and detail pane displays `"الطريقة: BANK_TRANSFER"` untranslated.
    3. **French-Only Payslip Modal (`PayslipPrintModal.tsx:175-275`)**: Entire payslip table and summary footer (`Salaire de Base`, `Cotisation Sécurité Sociale (CNAS Salariale)`, `9.0 %`, `Impôt sur le Revenu Global (IRG - Barème 2022)`, `Quote-part patronale Sécurité Sociale (26 %)`, `Net à Payer (DZD)`, `Arrêté en toutes lettres :`, `Dinars Algériens`) ignore `language` (`'ar'`/`'en'`), and static `"9.0 %"` / `"26 %"` ignore `slip.rateSnapshot`.
    4. **Broken Staff Payroll Print Layout (`@media print`, observed in `audit-payslip-ar-print.png`)**: App chrome hides, **but** warm beige `#F3EDE7` page canvas persists, an empty top-bar pill box remains visible, the expanded row detail overlay (`Amine Bentouati`) **overlaps the next employee row (`Bilal Khelifi`)**, and `MAT-GYM-001 · Owner` wraps and collides with row borders.
    5. **Unwired 80mm / `@page a4` Print Styles (`PrintSheetModal.tsx:97-112` & `src/index.css:1235-1253`)**: `.print-format-80mm` and `@page a4` in `src/index.css` have **zero references in `src/`**. `PrintSheetModal.tsx:112` sets `print:max-w-none`, stripping the `max-w-[380px]` thermal width during print.

### H6. Code Hygiene & Security Surface (`Section 10`)
- **Silent Catch Swallowing**: **`1,348`** empty `catch {}` / `.catch(() => {})` patterns in `src/` (**`799`** inside `src/services/store.ts`, including `checkInMember` remote sync/undo paths).
- **Supabase Type-Safety Bypasses**: **`314`** `as any` casts in `src/lib/supabase/` (**`279`** `(client as any)` casts).
- **CSV Formula Injection**: `downloadCsvSafe` (`src/components/ui/kinetic/branchUtils.ts:81-111`) and `sanitizeCsvCell` / `buildFormulaSafeCsv` (`src/utils/dataImportEngine.ts:312-329`) neutralize leading `=`, `+`, `-`, `@`, `\t`, `\r` (even after whitespace/BOM), escape quotes, prepend `\uFEFF` BOM, and revoke Blob URLs immediately (`PASS`).
- **Upload Validation Gap (`Major`)**: `validateFileForBucket` (`src/lib/supabase/services/storageService.ts:47-68`) validates `( !rules.allowedMimes.has(mime) && !rules.allowedExts.has(ext) )` using `&&` instead of `||` — a malicious binary renamed `exploit.pdf` (`type: 'application/x-msdownload'`, `ext: 'pdf'`) passes validation because `allowedExts` contains `'pdf'`. Furthermore, `storageService.ts` performs **zero magic-byte header validation** (unlike `batMetadata.ts`) and permits `image/svg+xml` in `bat-deliverables` without SVG script sanitization.

### H7. Full Verification Commands Executed
| Command | Result | Summary |
| --- | --- | --- |
| `npx tsc --noEmit` | **PASS** | `TSC_OK` (`0` TypeScript errors) |
| `npm run ci:guards` | **PASS** *(bypassable — see Pass I)* | `0 total finding(s) [STRICT PASS]` |
| `npm run ci:schema-drift` | **PASS** | `341` SQL tables, `278` queried code tables, `0` schema drift issues `[STRICT PASS]` |
| `npm test` (`tsx --test`) | **PASS** | **`297 / 297` passed** (`11` suites, `0` failed, `0` skipped) |
| `npm run test:atrium` (`vitest run --maxWorkers=2`) | **FAIL** | **`61` passed, `1` failed (`62` files); `454` passed, `1` failed (`455` tests)** — `src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts:1036` failed (`package-lock.json` missing on disk) |

---

## Pass I — Mutation Probes & CI Guard Planted Violations

All probes executed inside an isolated scratch copy (`/tmp/atrium_audit_scratch`, cleaned up after execution; zero edits to `/app/applet`). For SQL probes (`3`–`6`, `11`), targeted `vitest run -t` filters were used so the pre-existing `package-lock.json` failure (`line 1036`) did not mask results.

### I1. 12 Mutation Probes (`1`–`12`, with `10a` / `10b`)
| Probe | File & Planted Defect | Expected Failure | Actual Command & Result | Caught? |
| --- | --- | --- | --- | --- |
| `1_remove_idempotency_key` | `src/lib/supabase/offlineQueue.ts`: strip deterministic idempotency key deduplication (`upsert:${table}:${id}`) | `syncCoordinator.test.ts` dedupe fails | `npx vitest run src/lib/supabase/__tests__/syncCoordinator.test.ts` -> **Exit `1`** (`expected 2 to be 1`) | **YES (`PASS`)** |
| `2_poison_rethrow` | `src/lib/supabase/offlineQueue.ts`: rethrow `400`/constraint error instead of quarantining poison pill | `offlineQueueHardening.test.ts` poison quarantine fails | `npx vitest run src/lib/supabase/__tests__/offlineQueueHardening.test.ts` -> **Exit `1`** (`expected 3 to be 2`) | **YES (`PASS`)** |
| `3_allocate_seq_membership_check` | `202611240001_phase1_trust_infrastructure.sql`: strip tenant membership check inside `allocate_sequence_number` | Migration/DB security test fails | `npx vitest run src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts -t "Step 2"` -> **Exit `0`** | **NO (`FAIL` — Major)** |
| `4_drop_rate_lock_trigger_only` | `202611260002_step7b_payroll_attendance_sot.sql`: drop `trg_01_staff_payroll_runs_immutable` | Step 7b trigger parity test fails | `npx vitest run src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts -t "Step 7b"` -> **Exit `0`** | **NO (`FAIL` — Major)** |
| `5_drop_payroll_immutability_trigger_only` | `202611260002_step7b_payroll_attendance_sot.sql`: drop `trg_02_staff_payroll_slips_immutable` | Step 7b slip immutability test fails | `npx vitest run src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts -t "Step 7b"` -> **Exit `0`** | **NO (`FAIL` — Major)** |
| `6_approve_payroll_skip_advance` | `202611260002_step7b_payroll_attendance_sot.sql`: remove advance deduction inside `approve_payroll_run` | Step 7b RPC test fails | `npx vitest run src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts -t "Step 7b"` -> **Exit `0`** | **NO (`FAIL` — Major)** |
| `7_rounding_floor` | `src/utils/money.ts`: change `roundHalfAwayFromZero` to `Math.floor` | `money.test.ts` rounding half-up fails | `npx tsx --test src/utils/money.test.ts` -> **Exit `1`** | **YES (`PASS`)** |
| `8_error_boundary_clears_queue` | `src/components/common/ErrorBoundary.tsx`: clear offline queue + quarantine on crash reset | `offlineQueueHardening.test.ts` preservation test fails | `npx vitest run src/lib/supabase/__tests__/offlineQueueHardening.test.ts` -> **Exit `1`** (`expected null to be '[{"id":"mut_1"}]'`) | **YES (`PASS`)** |
| `9_reintroduce_toast_only_onclick` | `src/components/screens/membership/MembershipFinanceView.tsx`: inject `<button onClick={() => showToast(...)}>` | `ci:guards` Guard 1 fails | `node scripts/ci/phase1-guards.mjs` -> **Exit `1`** (`1. showToast-only handlers: 1`) | **YES (`PASS`)** |
| `10a_route_perm_hub_sorter` | `src/utils/routePermissions.ts`: grant `hub_sorter` extra `'analytics'` route | `routePermissions.test.ts` golden matrix fails | `npx vitest run src/utils/__tests__/routePermissions.test.ts` -> **Exit `1`** (`expected Set{...} to deeply equal Set{...}`) | **YES (`PASS`)** |
| `10b_sidebar_disagrees_with_app` | `src/components/layout/Sidebar.tsx`: inject mismatched `'finance'` nav tab for `logistics_delivery` `hub_sorter` | Role-matrix CI catches Sidebar vs `App.tsx` drift (Section 12.3) | `npx vitest run src/utils/__tests__/routePermissions.test.ts src/atrium/__tests__/section5Access.test.tsx` -> **Exit `0`** | **NO (`FAIL` — Major)** |
| `11_remove_rls_tenant_filter` | `202611260001_step6_section1_persistence.sql`: strip `account_id = auth.uid()` RLS filter | Step 6 tenant isolation test fails | `npx vitest run src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts -t "Step 6"` -> **Exit `0`** | **NO (`FAIL` — Blocker)** |
| `12_restore_15000_default` | `src/components/screens/pos/PosRegisterView.tsx` / `PosFinanceView.tsx`: plant hardcoded `15000` float default | `npm test`, `test:atrium`, or `ci:guards` fails | `tsx`, `vitest`, `ci:guards` -> **All Exit `0` (`tsxCode: 0, vitestCode: 0, guardsCode: 0`)** | **NO (`FAIL` — Blocker)** |

*Probes `3`–`6` and `11` highlight a systemic verification gap: `migrationsAndRollbacks.test.ts` asserts substring heuristics on `.sql` files rather than running SQL against PostgreSQL 16; dropping triggers/RLS clauses/RPC tenant filters passes Vitest `exit 0`. Probe `10b` proves Section 12.3 ("Fail CI when Sidebar and App.tsx disagree") is unenforced by existing tests.*

### I2. 12 CI Guard Planted Violations (`scripts/ci/phase1-guards.mjs`)
| Guard Probe | Planted Violation | Command & Output Summary | Caught? |
| --- | --- | --- | --- |
| `guard_acc_01` | `'acc_01'` in a non-`*Data.ts` screen file | Exit `1` — `Forbidden literals: 1` | **YES** |
| `guard_staff_01` | `'staff_01'` fallback in screen file | Exit `0` — `0 total finding(s) [STRICT PASS]` | **NO (Bypassed)** |
| `guard_nif_old` | `'001916010044589'` hardcoded NIF | Exit `1` — `Forbidden literals: 1` | **YES** |
| `guard_nif_new` | `'001916001234567'` (Section 4.5 sample NIF) | Exit `0` — `0 total finding(s) [STRICT PASS]` | **NO (Bypassed)** |
| `guard_unsplash` | `https://images.unsplash.com/photo-123` | Exit `1` — `Forbidden literals: 1` | **YES** |
| `guard_supabase_ref_hardcoded` | `tzzncsbvezywtaknwind.supabase.co` | Exit `1` — `Forbidden literals: 1` | **YES** |
| `guard_supabase_ref_generic` | `https://abcdefghij.supabase.co` | Exit `0` — `0 total finding(s) [STRICT PASS]` | **NO (Bypassed)** |
| `guard_58_wilayas` | `'58 WILAYAS'` UI literal | Exit `0` — `0 total finding(s) [STRICT PASS]` | **NO (Bypassed)** |
| `guard_toast_only_inline_onclick` | `<button onClick={() => showToast(...)}>` | Exit `1` — `showToast-only handlers: 1` | **YES** |
| `guard_toast_only_named_handler` | `const handleFake = () => showToast(...); <button onClick={handleFake}>` | Exit `0` — `0 total finding(s) [STRICT PASS]` | **NO (Bypassed)** |
| `guard_unreg_ls` | `localStorage.setItem('unregistered_audit_key_xyz', '1')` | Exit `1` — `Unregistered localStorage keys: 1` | **YES** |
| `guard_hardcoded_jsx_str` | Hardcoded user-facing JSX text `<span>Untranslated Audit Text</span>` | Exit `0` — `0 total finding(s) [STRICT PASS]` | **NO (Bypassed)** |

*(Plus `*Data.ts` exemption in `scripts/ci/phase1-guards.mjs:79` hides 3 live `'acc_01'` literals in runtime files without triggering Guard 2.)*

---

## Deliverable 1 — Executive Summary

**Gate 5 Verdict: `NO-GO`.**  
Atrium ERP & CRM cannot pass Phase 1 (Trust) Gate 5 sign-off. While unit math, queue quarantine logic, BAT binary metadata extraction, route alias resolution, and CSV formula sanitization show strong engineering work, **11 Phase 1 catalog items FAIL** (including **6 `Blocker`s**: `1.2` Education split state & `'stf_01'` fallback, `7b` missing payroll pro-rata/unpaid-leave/centime-rounding/`50000` fallback & historical `UPDATE` migration, `4.2` live `'acc_01'`/`'staff_01'` fallbacks, `4.11` live hardcoded `15000`/`15000000`/`500`/`1500` financial defaults, `5.11` unapproved deletion of 17 orphan files contradicting `REMEDIATION_LOG.md`, and `12.5` CI guard blind spots). Furthermore, **process governance failed across all 5 gates** (missing `.git` history, missing `package-lock.json` breaking `npm run test:atrium` at `454/455`, 26 Phases 2–5 migrations pre-merged before Gate 5, and zero human gate approvals), and **all live PostgreSQL 16 triggers, RLS policies, RPCs, and PITR drills remain `NOT VERIFIABLE`** locally.

---

## Deliverable 2 — Counts by Verdict & Severity

### A. Phase 1 Catalog & Exit-Criteria Items (`51` Total Items)
| Verdict | Count | Severity Breakdown | Items |
| --- | --- | --- | --- |
| **PASS** | **28** | — | `Infra-A`, `Infra-E`, `7a`, `3.3`–`3.11`, `3.13`, `4.3`, `4.5`–`4.10`, `5.1`, `5.3`–`5.6`, `5.8`–`5.10` |
| **FAIL** | **11** | **6 Blocker**, **5 Major** | **Blocker (6)**: `1.2`, `7b`, `4.2`, `4.11`, `5.11`, `12.5` · **Major (5)**: `Infra-C`, `1.3`, `1.6`, `4.4`, `5.7` |
| **PARTIAL** | **9** | **9 Major** | `Infra-B`, `Infra-D`, `1.1`, `1.4`, `1.5`, `3.12`, `4.1`, `6.11`, `6.12` |
| **DEFERRED-OK** | **3** | *(1 Minor note on `3.1` Phase 2 overwrite)* | `3.1`, `3.2`, `5.2` |
| **NOT VERIFIABLE** | **0** *(standalone)* | *(Live DB sub-checks noted inside `Infra-B`/`D`, `1.x`, `7b`, Pass A/H)* | — |
| **NOT IN SCOPE** | **0** *(standalone)* | *(Phases 2–5 scope leak audited under `A5` / Gate 5)* | — |

### B. Process, Governance & Verification Environment Checks (`Pass A` + `Pass H` + `Pass I`)
- **Governance / Scope / Build Fails (`6`)**: `A4` Gates 1–4 bypassed (**Blocker**), `A4`/`5.11` unapproved deletions (**Blocker**), `A5` Gate 5 Phase 2–5 pre-merge (**Blocker**), `A1`/`.git` missing history (**Major**), `A2` `npm run test:atrium` `454/455` failure (**Major**), `A3` incomplete Step 0 log & false Exit Report claims (**Major**).
- **Environment `NOT VERIFIABLE` Scope (`4` domains)**: Git commit history/baseline diff (no `.git`); live PostgreSQL 16 triggers/RLS/RPCs/rollbacks (no `psql`/`docker`); Supabase staging buckets/PITR restore drill; production data anomaly counts (`acc_01`, `edu_attendance` dupes, `staff_payroll_runs` dupes) & Algerian statutory legal review.
- **Mutation & Guard Blind Spots (`13` of `25` probes missed)**: `7 / 13` mutation probes exited `0` (`3`, `4`, `5`, `6`, `10b`, `11`, `12` missed; `1`, `2`, `7`, `8`, `9`, `10a` caught) + `6 / 12` CI guard probes bypassed (`guard_staff_01`, `guard_nif_new`, `guard_supabase_ref_generic`, `guard_58_wilayas`, `guard_toast_only_named_handler`, `guard_hardcoded_jsx_str`).

---

## Deliverable 3 — Complete Item Table

*(Commit hashes across all rows: `NOT VERIFIABLE` — `.git` absent from repository snapshot.)*

| ID | Verdict | Severity | Key Files / Symbols | Proof Test / Verification Command |
| --- | --- | --- | --- | --- |
| `Infra-A` | **PASS** | — | `src/utils/money.ts` (`dzdToCentimes`, `roundHalfAwayFromZero`) | `npm test` -> `money.test.ts`; Probe `7` (`Exit 1`) |
| `Infra-B` | **PARTIAL** | **Major** | `202611240001_phase1_trust_infrastructure.sql`, `referenceDataService.ts` | `referenceAndSequence.test.ts`; live SQL `NOT VERIFIABLE` |
| `Infra-C` | **FAIL** | **Major** | `SettingsReferenceRatesTab.tsx:536`, `en.json:2771`, `algerianPtt.ts:2`, `businessMapping.ts:2211` | `grep` confirmed `"69 Wilayas"` / `"Official"` over 58 rows |
| `Infra-D` | **PARTIAL** | **Major** | `offlineQueue.ts`, `syncCoordinator.ts`, `sequenceService.ts` | `offlineQueueHardening.test.ts`, `syncCoordinator.test.ts`, Probes `1`–`2`; Probe `3` missed |
| `Infra-E` | **PASS** | — | `src/components/common/ErrorBoundary.tsx`, `scripts/ci/schema-drift-check.mjs` | `offlineQueueHardening.test.ts` + Probe `8`; `npm run ci:schema-drift` (`0` issues) |
| `1.1` | **PARTIAL** | **Major** | `store.ts` (`checkInMember`, `addWalkInTicket`), `GymFrontDeskKiosk.tsx:110,320-345` | `step6Persistence.test.ts`; fails `4.11` (`500` default) & `.catch(() => {})` |
| `1.2` | **FAIL** | **Blocker** | `store.ts:25211-25370`, `AcademyRollCallKiosk.tsx:57,151`, `202611260001` | Inspection: `'stf_01'` fallback, `eduQuickAttendance` retained, local-only undo |
| `1.3` | **FAIL** | **Major** | `store.ts:25128-25206`, `SalonQuickChairKiosk.tsx:212-213,248` | Inspection: hardcoded `1500` price + `getTime().slice(-4)` receipt number |
| `1.4` | **PARTIAL** | **Major** | `PosFinanceView.tsx:134,1161-1250`, `PosRegisterView.tsx:790-795`, `202611260001` | `step6AndStep7a.test.ts`; fails `4.11` `15000` floats; SQL triggers `NOT VERIFIABLE` |
| `1.5` | **PARTIAL** | **Major** | `store.ts` (`refundSale`), `step6Persistence.ts`, `202611260001` (`pos_refund_with_stock`) | `step6Persistence.test.ts`; live RPC atomicity `NOT VERIFIABLE` |
| `1.6` | **FAIL** | **Major** | `StaffAttendanceSubView.tsx:95-123` (`cycleDayStatus`), `store.ts:25369-25370` | Inspection: React `useState`-only attendance toggle; missing unlock undo sync |
| `7a` | **PASS** | — | `payrollMigrationDryRun.ts`, `PayrollMigrationDryRunPanel.tsx` | `payrollMigrationDryRun.test.ts`, `step6AndStep7a.test.ts` *(Gate 4 bypassed)* |
| `7b` | **FAIL** | **Blocker** | `store.ts:10145-10312`, `algerianPayroll.ts`, `StaffAttendanceSubView.tsx`, `202611260002` | Inspection: no pro-rata/leave, `50000`/`250`/`600`/`4000` fallbacks, whole-DZD round, `MAT-GYM-`, `UPDATE` migration |
| `3.1` | **DEFERRED-OK** | **Minor** | `MemberSlideOverInspector.tsx:1180-1206,1382-1412` | Deferred in Step 5, later overwritten by pre-merged Phase 2 (`?? 4500`) |
| `3.2` | **DEFERRED-OK** | — | `MemberSlideOverInspector.tsx:1403-1427` | Deferred in Step 5, later overwritten by pre-merged Phase 2 (`UnifiedInvoiceComposerModal`) |
| `3.3` | **PASS** | — | `store.ts:9045-9058`, `MembershipShopView.tsx:113,122-127` | Code & state flow inspection (`pendingShopMemberId`) |
| `3.4` | **PASS** | — | `MembershipSchedulerView.tsx`, `step5Actions.ts`, `202611250001` | `step5Actions.test.ts` (live RPC `NOT VERIFIABLE`) |
| `3.5` | **PASS** | — | `MembershipFinanceView.tsx:705,1037` | Inspection (`feature_not_available_phase2` honest disable) |
| `3.6` | **PASS** | — | `src/components/modals/PrintSheetModal.tsx:1-317` | Inspection + `phase5PrintQuality.test.tsx` *(80mm CSS minor note)* |
| `3.7` | **PASS** | — | `PosOrdersView.tsx:1103-1145`, `step5Actions.ts` (`resolveBatchSelection`) | `step5Actions.test.ts` + inspection |
| `3.8` | **PASS** | — | `EducationTimetableView.tsx:1365-1380` | `step5Actions.test.ts` + inspection *(4.11 defaults separate)* |
| `3.9` | **PASS** | — | `VenueFinanceView.tsx:122-163` (`issueDepositReceiptPrint`, `DUPLICATA`) | `202611250001` + inspection *(DB `NOT VERIFIABLE`)* |
| `3.10` | **PASS** | — | `RealEstateInspectionsView.tsx:800,829,980` (`validateInspection`) | `202611250001` lock trigger + inspection |
| `3.11` | **PASS** | — | `TradingSalesView.tsx:265-289`, `step5Actions.ts` | `step5Actions.test.ts` |
| `3.12` | **PARTIAL** | **Major** | `manufacturingData.ts:1822-1889`, `202611250001:271-320` (`cmup_adjustment_held`) | Gate 1 CMUP rule honored in code; formal Gate 1 owner sign-off absent |
| `3.13` | **PASS** | — | `TradingSalesView.tsx:975-1003`, `TradingDirectoryView.tsx:678-705,842-870` | `downloadCsvSafe` + `resolveBatchSelection` |
| `4.1` | **PARTIAL** | **Major** | `algerianPayroll.ts`, `StaffPayrollSubView.tsx` | `algerianPayroll.test.ts`; undermined by unflagged `250`/`600`/`4000` fallbacks |
| `4.2` | **FAIL** | **Blocker** | `medicalData.ts:2345,2599`, `realEstateData.ts:1765`, `store.ts:25239,25328`, `Legal*View.tsx`, `Contractor*View.tsx` | Live `grep` confirmed `'acc_01'` and `'staff_01'`/`'stf_01'` fallbacks |
| `4.3` | **PASS** | — | `ProjectDirectionView.tsx`, `projectMetrics.ts` | `projectMetrics.test.ts` |
| `4.4` | **FAIL** | **Major** | `SettingsReferenceRatesTab.tsx:536`, `en.json:2771`, `algerianPtt.ts:2` | Live `grep` confirmed `"69 Wilayas"` / `"Official"` labels |
| `4.5` | **PASS** | — | `ProjectChefProjetView.tsx:594`, `storageService.ts` | Reads `fiscalProfile.nif` dynamically; validates `expense-receipts` |
| `4.6` | **PASS** | — | `ProjectCreaView.tsx:590,605`, `src/utils/batMetadata.ts` | `src/utils/__tests__/batMetadata.test.ts` |
| `4.7` | **PASS** | — | `ProjectRhView.tsx:211-221,459,1290-1629` | Real inputs + validation for gender/license/vehicle/roles |
| `4.8` | **PASS** | — | `VenueCloudSyncModal.tsx:50,65` | Gated by `isDevBuild \|\| isPlatformAdmin` |
| `4.9` | **PASS** | — | `PosRegisterView.tsx:2516-2584` | Live cart / last sale priority + explicit `"Sample"` fallback |
| `4.10` | **PASS** | — | `SettingsFormulesTab.tsx`, `MemberModal.tsx`, `MembershipRegistrationsView.tsx`, `MemberSlideOverInspector.tsx` | Inspection + `202611240002` |
| `4.11` | **FAIL** | **Blocker** | `PosRegisterView.tsx:790-795`, `PosFinanceView.tsx:134`, `MandateModal.tsx:77-103`, `TradingRepCommissionsPanel.tsx:48`, `EducationTimetableView.tsx:224-243`, `MemberSlideOverInspector.tsx:1412`, `manufacturingData.ts:1917`, `GymFrontDeskKiosk.tsx:110`, `SalonQuickChairKiosk.tsx:248` | Live `grep` & file inspection confirmed 9 hardcoded default violations |
| `5.1` | **PASS** | — | `routePermissions.ts`, `App.tsx`, `Sidebar.tsx` | `routePermissions.test.ts`, `section5Access.test.tsx` |
| `5.2` | **DEFERRED-OK** | — | `routePermissions.ts:298`, `Sidebar.tsx:874` | `auto_garage` `magasinier` `'finance'` removed per approved deferral |
| `5.3` | **PASS** | — | `routePermissions.ts`, `App.tsx` | `routePermissions.test.ts` (`secretaire_caisse` -> `LegalVaultView`) |
| `5.4` | **PASS** | — | `routePermissions.ts` | `routePermissions.test.ts` (`hub_sorter` / `stop_desk_agent`) |
| `5.5` | **PASS** | — | `routePermissions.ts` (`normalizeRole`) | `routePermissions.test.ts` |
| `5.6` | **PASS** | — | `routePermissions.ts`, `staffRules.ts` | `routePermissions.test.ts`, `section5Access.test.tsx` |
| `5.7` | **FAIL** | **Major** | `Sidebar.tsx:543`, `App.tsx:1603`, `routePermissions.test.ts:145` | `appointment_service` owner `'analytics'` tab still active & duplicated |
| `5.8` | **PASS** | — | `routePermissions.ts`, `Sidebar.tsx`, `App.tsx` | `routePermissions.test.ts`, `section5Access.test.tsx` (`zootechnicien`) |
| `5.9` | **PASS** | — | `routePermissions.ts` | `routePermissions.test.ts` *(App/Sidebar sync unguarded — Probe `10b`)* |
| `5.10` | **PASS** | — | `App.tsx`, `SettingsScreen.tsx`, `CommandPaletteModal.tsx`, `202611240003` | `section5Access.test.tsx`, `routePermissions.test.ts` |
| `5.11` | **FAIL** | **Blocker** | `REMEDIATION_LOG.md:315-331` vs workspace tree | All 17 `#1–#17` orphan files deleted without Gate 3 sign-off |
| `6.11` | **PARTIAL** | **Major** | `offlineQueue.ts`, `syncCoordinator.ts`, `supabase/services/*` | `offlineQueueHardening.test.ts`; live DB pagination & cross-tab sync unverified |
| `6.12` | **PARTIAL** | **Major** | `src/utils/locales/*.json`, `PayslipPrintModal.tsx`, `StaffPayrollSubView.tsx` | `3,475` symmetric keys, **but** French-only payslip body & leaked EN/enum strings in Arabic browser check |
| `12.5` | **FAIL** | **Blocker** | `scripts/ci/phase1-guards.mjs` | Exempts `*Data.ts`, passes 6/12 planted guard violations, misses `15000` float default |

---

## Deliverable 4 — Confirmed Decisions 1–5 & Gates 1–5 Conformance Table

| Control | Expected Gate / Decision Rule | Actual Status | Verdict |
| --- | --- | --- | --- |
| **Decision 1** | Global `platform_admins` (no committed IDs), `statutory_rates`, unverified `wilayas_ref` (no "69 Wilayas") | Schema + env/platform-admin gate shipped, **but** UI/locales still claim `"69 Wilayas"` / `"Official"` over 58 rows | **PARTIAL** (`Major`) |
| **Decision 2** | `effective_from`-only rates, immutable `rate_snapshot`, explicit `unverified` markers, no historical mutations | Banners exist, **but** `202611260002` `UPDATE`s historical runs; payslip prints static `"9.0 %"` / `"26 %"` in French; `algerianPayroll.ts` / `store.ts` use hidden defaults & lack pro-rata | **FAIL** (`Blocker`) |
| **Decision 3** | Step 7a strictly read-only dry-run panel validated with owner before Step 7b payroll write path | Code is read-only (`dbWritesExecuted: 0`), **but** Gate 4 owner verification skipped | **FAIL** (`Blocker`) |
| **Decision 4** | Offline Z-report Option B provisional numbering + drift flag + `-500 DZD` PIN gate | UI & `step6Persistence.ts` exist, **but** DB drift RPC `NOT VERIFIABLE` & POS cash drawer hardcodes `15000` DZD default | **PARTIAL** (`Major`) |
| **Decision 5** | One-pass static hardening sweep (`ci:guards`) enforcing zero stubs/literals/unregistered keys/missing i18n | `ci:guards` skips `*Data.ts` (`'acc_01'`), misses `'staff_01'`, `001916001234567`, named toast handlers, `15000`, and JSX strings | **FAIL** (`Blocker`) |
| **Gate 1** | Owner review of `3.12` CMUP hold & Step 0/Step 2 baseline | No recorded owner response (`REMEDIATION_LOG.md` self-authored only) | **FAIL** (`Blocker`) |
| **Gate 2** | Infrastructure (`Infra-A`–`Infra-E`) & static guard verification before vertical work | `Infra-C` & `12.5` failed; live DB triggers unexecuted (`no psql`) | **FAIL** (`Major`) |
| **Gate 3** | Owner approval before deleting `5.11` orphan files | 17 files deleted before sign-off while log falsely stated `"0 deleted"` | **FAIL** (`Blocker`) |
| **Gate 4** | Real-device Step 7a export inspected by owner before Step 7b write path enabled | No exported artifact or owner approval recorded before Step 7b activation | **FAIL** (`Blocker`) |
| **Gate 5** | Phase 1 Exit passed before any Phase 2+ merge | Phases 2–5 (`26` migrations + unified engines + Phase 4 presets + Phase 5 consolidation) already merged with `11` Phase 1 items failing and `test:atrium` red | **FAIL** (`Blocker`) |

---

## Deliverable 5 — Every `FAIL` with Severity & Exact Reproduction Steps

1. **`1.2` Education Attendance SoT & Split State (`Blocker`)**  
   - **Reproduce**: Inspect `src/services/store.ts:25211-25285, 25328, 25349-25370` and `src/components/screens/education/AcademyRollCallKiosk.tsx:57, 151`: `eduQuickAttendance` split state persists alongside `eduAttendance`, `recordQuickAttendance`/`unlockEduSessionAttendance` fall back to `'stf_01'`, and `unlockEduSessionAttendance` undo/redo (`:25369-25370`) skips Supabase sync.
2. **`7b` Payroll Calculation Edge Cases & Historical Mutation (`Blocker`)**  
   - **Reproduce**: Inspect `src/services/store.ts:10145-10149, 10257-10259, 10278`, `src/utils/algerianPayroll.ts:152, 178, 203-217`, `src/components/common/staff/StaffAttendanceSubView.tsx:69-123`, and `supabase/migrations/202611260002_step7b_payroll_attendance_sot.sql:76-91`: create a terminated or on-leave employee or log unpaid leave -> `generatePayrollForMonth` skips terminated staff, pays `on_leave` staff 100%, hardcodes `22/22` days, defaults missing salary to `50000`, assigns `MAT-GYM-*`, and ignores weekly grid changes stored only in `gridStatuses` React state.
3. **`4.2` Live `'acc_01'` & `'staff_01'`/`'stf_01'` Runtime Fallbacks (`Blocker`)**  
   - **Reproduce**: Run `grep -rnE "'acc_01'|'staff_01'|'stf_01'" src --exclude-dir=__tests__ --exclude="*.test.*"`. Matches include `medicalData.ts:2345,2599`, `realEstateData.ts:1765`, `store.ts:25239,25328`, `LegalVaultView.tsx:1446`, `LegalTrustView.tsx:1603,2180,3189,3204`, `ContractorBillingView.tsx:417`, `CpcaDeadlineModal.tsx:98`, `NotaryDeedModal.tsx:94`, `CacobatphDossierModal.tsx:66`, `EducationCohortsView.tsx:233`.
4. **`4.11` Live Hardcoded Financial & Form Defaults (`Blocker`)**  
   - **Reproduce**: Open POS Quick Cash Drawer (`PosRegisterView.tsx:790-795`), POS Finance (`PosFinanceView.tsx:134`), Real Estate Mandate modal (`MandateModal.tsx:77-103`), Trading Commissions (`TradingRepCommissionsPanel.tsx:48`), Education Timetable (`EducationTimetableView.tsx:224-243`), Member Inspector quick invoice (`MemberSlideOverInspector.tsx:1412`), Gym Walk-In (`GymFrontDeskKiosk.tsx:110`), Salon Quick Chair (`SalonQuickChairKiosk.tsx:248`), or Manufacturing cost fallback (`manufacturingData.ts:1917`).
5. **`5.11` / `A4` Unapproved Deletion of 17 Orphan Files (`Blocker`)**  
   - **Reproduce**: Read `REMEDIATION_LOG.md:315-331` (listing 17 files as `Ready to Delete (0 deleted)`), then run `ls -la src/components/ui/ToastContainer.tsx src/components/modals/GoogleOAuthGuideModal.tsx src/components/modals/ConfirmDialog.tsx src/components/screens/membership/components` -> all return `No such file or directory`.
6. **`12.5` Static CI Guard Bypass & Missing Enforcement (`Blocker`)**  
   - **Reproduce**: Run `npm run ci:guards` (`0 findings`), inspect `scripts/ci/phase1-guards.mjs:79` (`if (r.endsWith('Data.ts')) continue;`), and run Pass I guard probes (`guard_staff_01`, `guard_nif_new`, `guard_supabase_ref_generic`, `guard_58_wilayas`, `guard_toast_only_named_handler`, `guard_hardcoded_jsx_str`) -> all exit `0`.
7. **`A4` / `A5` Gates 1–5 Governance & Phase 2–5 Pre-Merge (`Blocker`)**  
   - **Reproduce**: Run `ls -1 supabase/migrations/ | grep 2026112[78]` -> 26 Phase 2–5 migrations are present on disk before any recorded Gate 1–5 owner sign-off.
8. **`Infra-C` / `4.4` "69 Wilayas" / "Official" Claim on 58 Unverified Rows (`Major`)**  
   - **Reproduce**: Run `grep -rnE "69 Wilaya|Official Wilaya" src` or view `SettingsReferenceRatesTab.tsx:536`, `src/utils/locales/en.json:2771`, `algerianPtt.ts:2`, `businessMapping.ts:2211`.
9. **`1.3` Salon Chair Hardcoded `1500` Default & Timestamp Receipt (`Major`)**  
   - **Reproduce**: Inspect `src/components/screens/appointment/SalonQuickChairKiosk.tsx:212-213, 248` (`price: 1500`, `REC-SAL-...getTime().slice(-4)`).
10. **`1.6` React-Only Staff Attendance Grid Toggle (`Major`)**  
    - **Reproduce**: Inspect `src/components/common/staff/StaffAttendanceSubView.tsx:95-123` (`cycleDayStatus` updates only `gridStatuses` via `setGridStatuses` with no service/store write).
11. **`5.7` Duplicate `analytics` Tab Still Active for `appointment_service` Owners (`Major`)**  
    - **Reproduce**: Inspect `Sidebar.tsx:543` (`{ id: 'analytics' }`), `App.tsx:1603`, and `routePermissions.test.ts:145`.
12. **`A2` Vitest Suite Failure (`Major`)**  
    - **Reproduce**: Run `npm run test:atrium` -> fails (`61` passed, `1` failed / `454` passed, `1` failed) at `src/lib/supabase/__tests__/migrationsAndRollbacks.test.ts:1036` (`package-lock.json` missing).
13. **`A1` / `A3` Missing `.git`, Missing Root Plan, Missing Step 0 Matrix (`Major`)**  
    - **Reproduce**: Check `ls -la .git implementation_plan.md` (both missing) and inspect `REMEDIATION_LOG.md` (lacks full `1.1–5.11` Step 0 status table).

---

## Deliverable 6 — Unsubstantiated & False Claims in `REMEDIATION_LOG.md`

| Log Claim (`REMEDIATION_LOG.md`) | Actual Observed Truth | Severity |
| --- | --- | --- |
| Line `793`: `"Regenerated package-lock.json and removed stale bun.lock"` | `package-lock.json` **does not exist** in `/app/applet` (`ls -la package-lock.json` -> ENOENT). | **Major** |
| Line `804`: `"`npm run test:atrium`: **62 / 62 files, 455 / 455 tests passed**"` | Fails (`61 passed, 1 failed`, `454 / 455`) at `migrationsAndRollbacks.test.ts:1036`. | **Major** |
| Lines `309, 386, 477, 811`: `"Zero Deleted, Pending Approval"` / `"zero unapproved deletions made"` (`5.11`) | All 17 files (#1–#17) are **already deleted** from disk without Gate 3 approval. | **Blocker** |
| Line `396`: `"elimination of eduQuickAttendance split state"` (`1.2`) | `eduQuickAttendance` split state and `'stf_01'` fallback remain live in `store.ts:25211-25285` and `AcademyRollCallKiosk.tsx:57, 151`. | **Blocker** |
| Lines `237, 259`: `5.7` duplicate `analytics` tab removed from `Sidebar.tsx` | `Sidebar.tsx:543` still exposes `'analytics'` and `App.tsx:1603` still renders `<AppointmentDashboardView />`. | **Major** |
| Line `805`: `npm run ci:guards` strict `0` findings proves zero hardcoded literals/stubs | `phase1-guards.mjs:79` skips `*Data.ts` (hiding 3 `'acc_01'` matches) and fails 6/12 planted guard violations (Pass I). | **Blocker** |
| Step/Gate sections: Gates 1–4 recorded as passed/completed | No owner sign-offs, no Gate 1 CMUP answer, and no Gate 4 real-device dry-run report exist; Phases 2–5 merged before Gate 5. | **Blocker** |

---

## Deliverable 7 — Newly Discovered Defects Backlog (with Scope Tags)

1. **`[ALL]` Missing `package-lock.json` breaks `npm run test:atrium` and `.github/workflows/ci-db-hardening.yml` (`npm ci`)** — Generate/restore `package-lock.json`. *(Major)*
2. **`[ALL]` `scripts/ci/phase1-guards.mjs` `*Data.ts` exemption + pattern gaps** — Remove line 79 skip, detect named toast-only handlers, `'staff_01'`/`'stf_01'`, generic `*.supabase.co`, 15-digit sample NIFs, `'58 WILAYAS'`, hardcoded float fallbacks (`15000`), and hardcoded JSX text. *(Blocker)*
3. **`[ALL]` `routePermissions.test.ts` fails to enforce `Sidebar.tsx` vs `App.tsx` parity (Section 12.3)** — Proven by Probe `10b`; add static/render parity check asserting every Sidebar `(category, role, routeId)` resolves cleanly in `App.tsx`. *(Major)*
4. **`[ALL]` `PayslipPrintModal.tsx:175-275` French-only body & hardcoded `9.0 %` / `26 %` labels** — Translate entire payslip body to EN/AR with RTL alignment and read `slip.rateSnapshot` rates dynamically. *(Major)*
5. **`[ALL]` Staff Payroll Arabic UI leaks English badges (`"Rates not verified"`, `"Legacy basis"`) and raw payment enums (`bank_transfer`, `cash`, `ccp`, `BANK_TRANSFER`)** — Observed in `audit-payslip-ar-screen.png`. *(Major)*
6. **`[ALL]` Staff Payroll `@media print` overlapping expanded details & beige background (`audit-payslip-ar-print.png`)** — Clear expanded-row overlap across employee rows and eliminate empty top pill / `#F3EDE7` background on print. *(Major)*
7. **`[ALL]` `PrintSheetModal.tsx` ignores `.print-format-80mm` and `@page a4` (`src/index.css:1235-1253` unused)** — `print:max-w-none` overrides thermal 80mm width on print. *(Minor)*
8. **`[ALL]` `storageService.ts:61` extension/MIME `&&` bypass + missing binary magic bytes + unsanitized SVG uploads** — Change `&&` to `||`, enforce magic-byte verification for PDF/PNG/JPG/TIFF, and quarantine/strip scripts in `image/svg+xml`. *(Major)*
9. **`[ALL]` Zero cross-tab `storage` listener (`offlineQueue.ts` / `storageCacheMigration.ts`)** — Multi-tab sessions can overwrite or double-flush cached queues without cross-tab invalidation. *(Major)*
10. **`[ALL]` `1,348` silent empty `catch {}` / `.catch(() => {})` blocks (`799` in `store.ts`) + `279` `(client as any)` casts** — Audit and surface errors explicitly in sync/persistence paths. *(Major)*
11. **`[ALL]` Untranslated `85` `en === fr` locale entries + 15+ leftover root audit scripts/JSON dumps (`audit_*.mjs`, `bad_*.json`, `french_keys_in_en.json`, `pm_keys_dump.json`)** — Translate remaining EN/FR entries and archive/remove root scratch audit tools. *(Minor)*
12. **`[V: pos_inventory]` & `[V: trading_commercial]` `resolveBatchSelection` silently drops `truncatedCount` & `missingIds`** — Surface user warning toast/banner when selections exceed cap (`1000`/`5000`) or contain deleted rows. *(Minor)*
13. **`[ALL]` `App.tsx:1023,1049,1102,1150,1375,1418` unreachable duplicate `activeScreen === 'settings'` branches below line `756`** — Dead code cleanup. *(Minor)*

---

## Deliverable 8 — Items Needing a Human / External Infrastructure

### A. Read-Only SQL Queries for Production Owner (Run Before Any Phase 1 DB Migration)
1. **Verify zero residual `'acc_01'` demo tenant records** (listed in `REMEDIATION_LOG.md`): run read-only `SELECT` counts across `gym_members`, `staff_payroll_runs`, `pos_sales`, `edu_attendance`, `salon_chair_stations` where `account_id::text = 'acc_01'`.
2. **Verify `edu_attendance` active duplicate count before `202611260001` dedupe `UPDATE` + unique index**:
   ```sql
   SELECT account_id, session_id, student_id, COUNT(*) AS active_rows,
          MIN(created_at) AS earliest, MAX(created_at) AS latest
   FROM public.edu_attendance
   WHERE deleted_at IS NULL
   GROUP BY account_id, session_id, student_id
   HAVING COUNT(*) > 1;
   ```
3. **Verify `salon_chair_stations` rows missing `started_at` before `202611260001` backfill**:
   ```sql
   SELECT COUNT(*) AS missing_started_at
   FROM public.salon_chair_stations
   WHERE started_at IS NULL AND status IN ('occupied', 'in_service');
   ```
4. **Verify duplicate `staff_payroll_runs` before `202611260002` `UPDATE` re-sequencing (Section 14 safeguard)**:
   ```sql
   SELECT account_id, business_id, branch_id, period_year, period_month, COUNT(*) AS run_count
   FROM public.staff_payroll_runs
   GROUP BY account_id, business_id, branch_id, period_year, period_month
   HAVING COUNT(*) > 1;
   ```

### B. Owner & External Sign-Offs Required
1. **PostgreSQL 16 / Staging CI Execution**: Execute `.github/workflows/ci-db-hardening.yml` (`0001`–`202611280017` forward + reverse `.down.sql`), `scripts/db/test_rls_rpc_triggers.sql` (Sections 1–35), private storage bucket RLS (`expense-receipts`, `bat-deliverables`), and `backup_postgres.sh` / `restore_drill.sh` WAL PITR drill.
2. **Owner Gate 1, 3, 4, 5 Decisions**: Written approval for `3.12` CMUP hold vs weighted-average adjustment (Gate 1); retroactive approval or restoration of the 17 deleted `5.11` files (Gate 3); real-device Step 7a exported dry-run JSON/CSV review before Step 7b write path activation (Gate 4); confirmation of Phase 2–5 scope handling prior to Gate 5.
3. **Certified Algerian Accountant Verification**: Official statutory validation of `statutory_rates` (CNAS 9%/26%, IRG 2022 + transitional abatement brackets, SNMG value, Art. 317 cash stamp duty thresholds & ceilings, Panier/Transport non-imposable exemptions, overtime multipliers). *System currently remains honestly `'unverified'`.*
4. **Official Administrative Wilaya Catalog Confirmation**: Verify official 58 vs 69 wilayas legal decree, effective date, and PTT codes; align UI copy (`Infra-C`, `4.4`) before verification.
5. **Native Arabic Reviewer Visual & Print QA**: Inspect Arabic payslip printouts, thermal 80mm slips, and staff payroll print layout after fixing `PayslipPrintModal.tsx` and `@media print`.

---

## Deliverable 9 — Residual Risks

1. **Silent Financial Misstatement in Production Payroll (`7b`)**: Shipping `store.ts` payroll generation without pro-rata, leave exclusion, attendance log consumption, or centime rounding risks paying full wages to terminated/on-leave staff or defaulting missing salaries to `50,000` DZD.
2. **Untested Database Security Perimeter (`DB / RLS / Triggers`)**: Because `psql`/`docker` are unavailable here and Vitest migration tests only inspect SQL substrings (proven by Probes `3`–`6`, `11` exiting `0`), cross-tenant RLS leaks, RPC authorization bugs, or broken `.down.sql` rollbacks will not be caught until CI/staging Postgres executes `test_rls_rpc_triggers.sql`.
3. **CI Green-Wash Masking Real Regressions (`12.5` + `test:atrium`)**: `npm run ci:guards` gives false confidence (`[STRICT PASS]`) while ignoring `*Data.ts`, `'staff_01'`, `15000`, and named stub handlers; meanwhile `npm run test:atrium` is actively failing on missing `package-lock.json`.
4. **Historical Data Mutation Risk (`202611260001` / `202611260002`)**: Up-migrations containing `UPDATE` statements on `edu_attendance`, `salon_chair_stations`, and `staff_payroll_runs` will alter live rows silently if run without first running Deliverable 8 read-only counts.
5. **Untrusted Scope Boundary**: Having Phases 2–5 code pre-merged ahead of Gate 5 mixes Phase 1 trust defects (`3.1`/`3.2` replacement, `4.11` `?? 4500`, `package-lock.json` break) with unfinished downstream work, preventing clean regression isolation.

---

### Verification Artifacts Archived
- `/verification/REPORT.md` (this report)
- `/verification/browser-home.png`, `/verification/browser-ref-tariffs.png`
- `/verification/screenshots/audit-*.png` (`9` Chromium captures: login, workspace, ref-tariffs, staff, payroll, payroll-tab, arabic-payroll, payslip-ar-screen, payslip-ar-print)
