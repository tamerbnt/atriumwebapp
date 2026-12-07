# Screen Sheet — Shared Backup, Restore, Offline Sync & Recovery (Group 0)

## 1. Header
- **Category:** Shared across all 16 business categories (`CONFIRMED`: `src/components/screens/SettingsScreen.tsx:2127-2345,2634-2758`, `src/components/common/OfflineRetryBanner.tsx`, `src/components/common/ErrorBoundary.tsx`, `src/lib/supabase/indexedDbVault.ts`, `src/lib/supabase/offlineQueue.ts`, `src/lib/supabase/syncCoordinator.ts`).
- **Roles:**
  - `SettingsScreen` `'cloud_backup'` tab & Restore Modal: Accessible to roles with Settings access (`canAccessRoute(..., 'settings')`).
  - `OfflineRetryBanner`: Shown on dashboards (`DashboardBentoFrame`), collections (`UniversalDataCollection`), skeletons (`StructuralSkeletons`), Project/Manufacturing/Boutique/Academy views for all roles whenever `isOffline` or `isTimedOut`.
  - `ErrorBoundary` Recovery Console: Root crash wrapper in `src/App.tsx` for all roles.
- **Route / Screen Key:** `settings` (`cloud_backup` tab & Restore Confirmation `Modal`), plus inline banners/crash boundary.
- **Files:**
  - `src/components/common/OfflineRetryBanner.tsx` (`88` lines; `1` AST interactive node)
  - *Cross-referenced files already/separately indexed:*
    - `src/components/screens/SettingsScreen.tsx` (`cloud_backup` tab `L2127-2345`, Restore Modal `L2634-2758`, handlers `L604-684` — indexed in `g0_settings.json`, documented here for backup/restore behavior)
    - `src/components/common/ErrorBoundary.tsx` (`181` lines — indexed in `g0_modals.json`, documented here for crash recovery & offline queue export)
    - `src/lib/supabase/indexedDbVault.ts` (`417` lines), `src/lib/supabase/offlineQueue.ts` (`1,217` lines), `src/lib/supabase/syncCoordinator.ts` (`1,541` lines), `src/utils/storageCacheMigration.ts` (`189` lines), `src/services/store.ts` (`validateBackupSnapshot` `L8311-8423`, `exportDatabase` `L31477-31491`, `importDatabase` `L31493+`).
- **How Reached:**
  - **Backup / Restore / Cloud Sync:** Settings -> `'Cloud & Backup'` (`cloud_backup`) tab -> `'Export JSON'` / `'Restore Backup'` / `'Sync Now'` / `'Audit Log'` / `'Payroll Migration Inspector & Backfill'`.
  - **Offline / Timeout Banner:** Automatically rendered when `isOffline === true || isTimedOut === true` (e.g., `networkMode === 'offline'` or slow network timeout).
  - **Crash Recovery Console:** Triggered automatically by React `componentDidCatch` on uncaught render errors.
- **What It Is For (1 line):** Full-workspace JSON snapshot export & checksummed schema-validated restore, offline IndexedDB/queue mutation buffering with optimistic conflict detection, live retry banners, and crash-safe queue preservation.

---

## 2. Layout
1. **Settings `'cloud_backup'` Tab (`SettingsScreen.tsx:2127-2345`, 3 Accordion Rows):**
   - **Row 1 — Cloud Sync (`#cloud_sync`):** Status summary (`Connected/Syncing/Offline/Local · lastSyncedAt`), inline `'Audit Log'` button + `'Sync Now'` button; body renders 3 status tiles (`Database: Active & Isolated`, `Live Updates: Active`, `Storage: Cloud active | Local storage`) + optional `syncErrorMessage` rose alert.
   - **Row 2 — JSON Backup & Restore (`#local_backup`):** Summary (`X business(es) · Y branches`), inline `'Export JSON'` `LiquidButton` + `'Restore Backup'` `LiquidButton` (triggers hidden `<input type="file">`); body renders `SettingsBackupStatsGrid` + optional `exportedStatus` green banner.
   - **Row 3 — Payroll Migration Inspector & Backfill (`#payroll_migration`):** Embeds `<PayrollMigrationDryRunPanel />` (see `inventory/shared/settings.md`).
2. **Restore Database Confirmation Modal (`SettingsScreen.tsx:2634-2758`):**
   - Amber warning banner (`'Caution: State Overwrite'`).
   - Validation summary card (`Backup Export Date`, `Primary Business`, `Schema / Checksum` `v{schemaVersion} · fnv1a-...`, `Total Records`, `Members / Contacts`, and top 8 non-zero entity count pills).
   - Optional schema/timestamp warnings box (`pendingBackupMeta.validation.warnings`).
   - Footer: `'Cancel'` (`Button`) + `'Confirm & Restore Database'` (`AtriumButton` danger).
3. **`OfflineRetryBanner.tsx` (`L44-86`):**
   - Amber alert bar (`role="alert"`, `aria-live="polite"`) with status icon (`WifiOff` / `AlertCircle`), status title (`'Offline Mode active'` or `'Cloud Sync Delayed'`), subtitle (`'— Displaying cached local data'`), optional `'Cached at HH:MM'` clock badge, and optional `'Retry Now'` / `'Syncing...'` button (`1.5s` spam lockout).
4. **`ErrorBoundary.tsx` (`L80-175`):**
   - Dark centered modal card with warning icon, `'recovery_console_title'`, `'recovery_console_desc'`, preserved offline queue card (showing `pendingCount` + `quarantinedCount` when `> 0`), error message box, and 3 stacked buttons (`Reload`, conditional `Export Offline Queue`, `Reset Volatile Cache`).

---

## 3. Data Shown & Persistence Architecture
- **JSON Full Backup (`store.ts:31477-31491`, `exportDatabase`):** Serializes entire `globalState` after stripping sensitive fields (`owner2faVerifier` from `securityPolicyByBusiness` and calling `scrubPlatformSecretsForBackup()`), tagging `storageVersion: ATRIUM_STORAGE_VERSION`, `exportedAt`, and `version: 'atrium_v2_full'`.
- **Backup Pre-Flight Validator (`store.ts:8311-8423`, `validateBackupSnapshot`):**
  - Verifies JSON object structure and presence of `account` (object), `businesses` (array), and `branches` (array).
  - Computes 32-bit FNV-1a checksum (`fnv1a-xxxxxxxx`), counts 18 entity arrays, and flags schema version mismatches or missing `exportedAt` as warnings.
- **IndexedDB Vault (`indexedDbVault.ts:10-377`):**
  - Database `atrium_unified_vault_v1` (v1) with 3 object stores: `branch_slices` (`${branchId}::${sliceKey}` indexed by `branchId`), `cursors` (`${branchId}::${table}` monotonic ISO cursors), and `meta`.
  - Non-destructively seeds from legacy `localStorage` (`readLegacyLocalStorageSlice`), debounces writes (`550ms`), and evicts inactive branch memory slices on switch (`evictBranchFromMemoryCache`).
- **Offline Mutation Queue (`offlineQueue.ts:100-1217`):**
  - Stored in `atrium_offline_mutation_queue_v1` and `atrium_offline_quarantine_v1` (`localStorage`).
  - Capacity thresholds: `WARN_QUEUE_SIZE = 200`, `MAX_QUEUE_SIZE = 500` (throws `OfflineQueueCapacityError` at 500 to block silent drops).
  - Exponential backoff (`BASE_BACKOFF_MS = 2_000` -> `MAX_BACKOFF_MS = 60_000`, `MAX_RETRY_ATTEMPTS = 5`); moves failed/non-retryable SQL (`22P02`, `23502/3/5`, `42501`, `PGRST202/204`) items to quarantine; replays in strict dependency & `TABLE_REPLAY_PRIORITY` order; emits `ConcurrencyConflictEvent` on `40001` / `CONFLICT_STALE_VERSION`.
- **Storage Cache Migration (`storageCacheMigration.ts:3-188`):**
  - Idempotent migrator (`atrium_storage_schema_version_v1 = 2`) migrating legacy `atrium_app_state_v1`/`v2` into `atrium_erp_desktop_v2` and unwrapping `{ items: [...] }` envelopes across Group A/B vertical caches.
- **ErrorBoundary Queue Preservation (`ErrorBoundary.tsx:23-26`):** `clearVolatileCachePreservingQueue` clears only `atrium_app_state_v2` / `v1` while leaving `atrium_offline_mutation_queue_v1`, `atrium_offline_quarantine_v1`, and `atrium_client_device_id_v1` intact.

---

## 4. Controls
*(All 1 AST-extracted control in `OfflineRetryBanner.tsx` is indexed in `inventory/elements.csv` under `G0-BCK-*` with `unreconciled=0`. Settings `'cloud_backup'` & Restore Modal controls are indexed under `G0-SET-*`.)*

### 4A. `OfflineRetryBanner.tsx` (`1` AST node)
| Loc | Tag / Type | Label | Visible / Disabled | Handler |
|---|---|---|---|---|
| `OfflineRetryBanner.tsx:73` | `button[type=button]` | `'Retry Now'` / `'Syncing...'` (hardcoded EN) | Visible when `isOffline \|\| isTimedOut` and `onRetry` prop provided; disabled while `isRetrying` (`1.5s` lockout) | `handleRetry()` -> awaits `onRetry()` |

### 4B. Settings Cloud & Backup Controls (Cross-ref from `SettingsScreen.tsx`)
- `#cloud_sync`: `'Audit Log'` (`setIsAuditLogOpen(true)`), `'Sync Now'` (`syncWithSupabase()`, disabled while `isSyncing`).
- `#local_backup`: `'Export JSON'` (`handleExportDataBackup()`), `'Restore Backup'` (`fileInputRef.current?.click()` -> hidden `<input type="file">` -> `handleFileSelected()`).
- Restore Confirmation `Modal`: `'Cancel'`, `'Confirm & Restore Database'` (`handleConfirmRestore()` -> `importDatabase(pendingBackupContent)`).

---

## 5. Row and Bulk Actions
- None in `OfflineRetryBanner` or Restore Confirmation Modal. (Offline queue inspection/retry APIs exist programmatically in `offlineQueue.ts` — `retryQuarantinedMutation`, `dismissQuarantinedMutation`, `clearOfflineQueue`, `clearQuarantinedMutations` — without a dedicated user-facing Quarantine Queue UI screen.)

---

## 6. Detail Drawers and Inspectors
- None. (Backup validation metadata is previewed inside `SettingsScreen`'s Restore Confirmation `Modal`.)

---

## 7. Modals and Popups
- **Restore Database Modal (`SettingsScreen.tsx:2634-2758`):** Opens after selecting a valid JSON backup via `#local_backup`. Displays checksum, schema version, record counts, and warnings before executing `importDatabase`.
- **Audit Log Viewer Modal (`SettingsScreen.tsx:2761-2764`):** Opened from `'Audit Log'` button in `#cloud_sync` (`AuditLogViewerModal.tsx`).
- **Concurrency Conflict Modal (`ConcurrencyConflictModal.tsx`):** Opened globally via `syncCoordinator` when offline replay or optimistic update encounters stale `version` (`40001` / `CONFLICT_STALE_VERSION`). Documented in `inventory/shared/modals.md`.
- **Toasts (`SettingsScreen.tsx:618-680`, `store.ts:31496-31502`):** Export success (`'Backup Exported'`), Export failure (`'Export Failed'`), Invalid Backup (`'Invalid Backup File'`), Restoration failure (`'Restoration Failed'`).

---

## 8. Print and Export
- **Full Database Backup JSON (`SettingsScreen.tsx:604-624`):** Downloads `atrium_full_backup_{business}_{YYYY-MM-DD}.json` using `exportDatabase()`.
- **ErrorBoundary Queue Export (`ErrorBoundary.tsx:46-61`):** Downloads `atrium-offline-queue-{timestamp}.json` containing `pending` + `quarantined` mutations.
- **No Print Templates.**

---

## 9. States
- **Offline / Delayed Banner (`OfflineRetryBanner.tsx:25,58`):** Returns `null` when both `!isOffline && !isTimedOut`; distinguishes `'Offline Mode active'` vs `'Cloud Sync Delayed'`.
- **Sync Error (`SettingsScreen.tsx:2244-2253`):** Renders rose warning card with `syncErrorMessage`.
- **Exported/Restored Confirmation (`SettingsScreen.tsx:2307-2316`):** Green `CheckCircle2` banner auto-cleared after `4000ms`.
- **Quarantined Phase 2–5 Guard (`offlineQueue.ts:763-768,1013-1020`, `syncCoordinator.ts:718-720`):** Blocks or defers sync/enqueue when feature flags quarantine a table or RPC.

---

## 10. Role Differences
- `OfflineRetryBanner`, `ErrorBoundary`, `indexedDbVault`, `offlineQueue`, and `syncCoordinator` have **no** role differentiation.
- `SettingsScreen` backup & cloud controls rely on Settings screen route/UI permissions (`canOpenSettings`).

---

## 11. Vocabulary
- **Hardcoded English Strings (`CONFIRMED`):**
  - `OfflineRetryBanner.tsx:58-82`: `'Offline Mode active'`, `'Cloud Sync Delayed'`, `'— Displaying cached local data'`, `'Cached at'`, `'Syncing...'`, `'Retry Now'` are **100% hardcoded English** with no FR/AR translations or `t()` calls, even when rendered inside Arabic RTL or French UI.
  - `SettingsScreen.tsx:620-677`: Export/Restore toast titles/messages and `exportedStatus` (`'Complete database JSON backup downloaded successfully!'`, `'Database restored successfully from backup!'`) are hardcoded English.

---

## 12. What Each Control Does

| Control | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `Retry Now` (`OfflineRetryBanner`) | Data sync / Callback | `REAL` (invokes parent `onRetry` callback, e.g., `retryCloudSyncAction` / `flushOfflineQueue`) | `OfflineRetryBanner.tsx:27-38,73-83` |
| `Sync Now` (`SettingsScreen #cloud_sync`) | Data sync | `REAL` (`syncWithSupabase()`) | `SettingsScreen.tsx:2184` |
| `Export JSON` (`SettingsScreen #local_backup`) | Export | `REAL` (`exportDatabase()` reads full workspace state, strips secrets, downloads JSON) | `SettingsScreen.tsx:604-632`, `store.ts:31477-31491` |
| `Restore Backup` + `Confirm & Restore Database` | Data change | `REAL` (`validateBackupSnapshot` + `importDatabase` replaces `globalState` and syncs storage) | `SettingsScreen.tsx:634-683,2751`, `store.ts:31493+` |
| `Reload` / `Export Queue` / `Reset Volatile Cache` (`ErrorBoundary`) | Recovery / Export / Cache reset | `REAL` (reloads page / downloads queue snapshot / clears `atrium_app_state_v1/v2` while preserving queue) | `ErrorBoundary.tsx:42-72` |

---

## 13. Observations (Evaluation Only)
- **O-BCK-01 (`OfflineRetryBanner` Unlocalized English Text):** Every string in `OfflineRetryBanner.tsx:58-82` (`Offline Mode active`, `Cloud Sync Delayed`, `— Displaying cached local data`, `Cached at`, `Retry Now`, `Syncing...`) is hardcoded in English (`CONFIRMED`), creating mixed-language alerts across French and Arabic screens (`Project*`, `Manufacturing*`, `AcademyRollCallKiosk`, `DashboardBentoFrame`, `UniversalDataCollection`).
- **O-BCK-02 (No Dedicated Quarantine / Offline Queue Inspector UI During Normal Operation):** While `offlineQueue.ts` tracks `quarantinedCount`, `MAX_QUEUE_SIZE = 500`, and exports `getQuarantinedMutations()`, `retryQuarantinedMutation()`, and `dismissQuarantinedMutation()`, queue snapshot export only surfaces inside the crash `ErrorBoundary` (`ErrorBoundary.tsx:148-159`), with no dedicated queue/quarantine management UI in `SettingsScreen` `'cloud_backup'` tab (`CONFIRMED`).
- **O-BCK-03 (Backup Export/Restore Toast & Status Copy Hardcoded EN):** `SettingsScreen.tsx:618-680` emits English-only toast/banner feedback regardless of active language.
