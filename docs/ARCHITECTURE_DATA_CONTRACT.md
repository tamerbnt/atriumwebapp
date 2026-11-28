# Atrium ERP & CRM — Data Access Architecture & Consolidation Contract (Section 9)

## 1. Group A vs. Group B Split

Atrium spans 16 industry verticals sharing unified tenant, RBAC, SCF accounting, CRM, invoicing, WMS, and reminder infrastructure, while persisting domain state across two historical client state patterns:

### Group A — Centralized Reactive Store (`src/services/store.ts`)
- **Verticals**: `membership_session`, `appointment_service`, `pos_inventory`, `project_milestone`, `rental_booking`, `education_cohort`, `freelance_solo`, `trading_commercial`
- **Cross-Cutting Core**: `businesses`, `branches`, `business_configs`, `category_formules`, `staff`, payroll & attendance, `unified_documents` / `unified_payments`, `crm_parties`, `journal_entries`, `wms_*`, `bi_*`.
- **Storage**: Persisted via `atrium_erp_desktop_v2` (offline cache) + Supabase RPC/service sync + `syncCoordinator`.

### Group B — Vertical-Local Domain Hooks (`src/components/screens/*/*Data.ts`)
- **Verticals**: `medical_clinic` (`medicalData.ts`), `auto_garage` (`garageData.ts`), `real_estate` (`realEstateData.ts`), `manufacturing_production` (`manufacturingData.ts`), `legal_accounting` (`legalData.ts`), `logistics_delivery` (`logisticsData.ts`), `construction_contractor` (`contractorData.ts`), `agriculture_farming` (`agricultureData.ts`).
- **Storage**: Cached locally per entity family via `useIdlePersist` (`atrium_<vertical>_*_v2` registered in `src/config/localStorageRegistry.ts`), hydrated on mount and realtime updates via Supabase domain services.

---

## 2. Unified Data Access Contract (`src/lib/dataAccessContract.ts`)

Both Group A slices and Group B hooks converge onto a single `DataAccessContract<T>` interface (`createCollectionContract`):

- `list(predicate?)`: Reads current active items synchronously from client memory.
- `get(id)`: Returns single record by ID.
- `create(item, options?)`: Assigns deterministic client UUID if missing, applies branch/tenant scoping, optimistically prepends to collection, registers symmetric Undo/Redo entry (`registerUndoEntry`), and persists remotely (or enqueues offline via `syncCoordinator.mutateOrQueueUpsert`).
- `update(id, patchOrUpdater, options?)`: Applies optimistic update, preserves before/after snapshots for Undo/Redo, and flushes/queues upsert.
- `delete(id, options?)`: Removes record optimistically, registers Undo/Redo restore hook, and invokes `syncCoordinator.softDeleteRow`.
- `hydrate(remoteRows)`: Merges Supabase query results cleanly while preserving un-synced local mutations.
- `subscribe(listener)`: Emits reactive updates on any local mutation or remote hydration.

### Incremental Migration Status
- **Migrated Slices**:
  - Group B `construction_contractor`: `btp_safety_incidents` (`reportSafetyIncident`, `resolveSafetyIncident`) wired via `createCollectionContract` in `src/components/screens/contractor/contractorData.ts`.
  - Group B `legal_accounting`: `legal_invoices` (`createFeeInvoice` / `markFeeInvoicePaid`) wired via `createCollectionContract` in `src/components/screens/legal/legalData.ts`.
  - Remaining Group B hooks share identical `registerUndoEntry` + `useIdlePersist` + `syncCoordinator` primitives and can adopt `createCollectionContract` entity-by-entity without big-bang rewrites.

---

## 3. Versioned Browser Cache Migration (`src/utils/storageCacheMigration.ts`)

- All `localStorage` keys are strictly registered in `src/config/localStorageRegistry.ts` and enforced by `npm run ci:guards`.
- Browser cache acts strictly as an **offline resilience & fast-boot cache**, never the long-term source of truth when Supabase is configured.
- `runStorageCacheMigrations()` executes idempotently on store initialization, bumping to `CURRENT_STORAGE_CACHE_VERSION = 2` (`atrium_storage_schema_version_v1`), collapsing legacy aliases (`atrium_app_state_v1`/`v2`), and unwrapping legacy `{ items: [...] }` envelopes cleanly.

---

## 4. Automated Schema-Drift & Table Coverage CI (`scripts/ci/schema-drift-check.mjs`)

- Run locally via `npm run ci:schema-drift` and in CI (`Enterprise CI & DB Hardening` workflow).
- Verifies:
  1. Every table referenced in `.from(...)`, `fetchTable(...)`, `fetchTenantTableRows(...)`, `mutateOrQueueUpsert(...)`, `softDeleteRow(...)`, `CATEGORY_TABLE_MAP`, and active `TABLE_REPLAY_PRIORITY` exists in SQL (`supabase_schema.sql` + `supabase/migrations/*.sql`, accounting for `ALTER TABLE ... RENAME TO`).
  2. Every `CATEGORY_TABLE_MAP` entry has either active service coverage in `src/lib/supabase/services/*.ts` or is explicitly documented in `src/lib/supabase/schemaRegistry.ts` (`DOCUMENTED_RESERVED_TABLES`).
  3. All registered-but-isolated vertical tables (`btp_safety_incidents`, `agri_cold_storage`, `agri_stock_items`, `legal_invoices`, etc.) have active UI/service usage.
