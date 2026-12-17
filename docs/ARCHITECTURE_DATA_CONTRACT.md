# Atrium Architecture & Canonical Data Contract

## 1. Multi-Tenant Ownership & Traceability Envelope

Every tenant-owned table in `public` carries a strict hierarchy & audit envelope enforced via RLS, triggers, and client `buildTraceEnvelope()`:

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE`
- `business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE`
- `branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE`
- `staff_id uuid`, `updated_by_staff_id uuid`, `device_id text`
- `version integer NOT NULL DEFAULT 1` (guarded by `fn_enforce_optimistic_version()` raising SQLSTATE `40001` `CONFLICT_STALE_VERSION` on concurrent stale updates)
- `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`, `deleted_at timestamptz`

## 2. RLS & Server-Derived Actor Identity

- All operational tables enforce `ENABLE ROW LEVEL SECURITY` scoped by `public.get_auth_account_id()` and `public.can_access_branch(branch_id)`.
- Privileged mutations (`SECURITY DEFINER` RPCs) derive caller identity server-side via `public.get_auth_account_id()` and `public.get_auth_staff_id()` with `SET search_path = public, pg_temp`.
- Non-owner Express authorization resolves staff membership through `public.staff.auth_user_id`.

## 3. Shared Platform Spine & Cross-Cutting Engines

- **Unified Documents & Treasury**: `unified_documents`, `unified_payments`, `unified_payment_allocations`, atomic RPCs `issue_unified_document`, `record_unified_payment_with_allocations`, `transition_cheque_traite_status`.
- **SCF Double-Entry Accounting**: `scf_chart_of_accounts`, `scf_fiscal_years`, `scf_accounting_periods`, `journal_entries`, `journal_lines`, `scf_posting_failures`.
- **Unified CRM 360 & Rewards**: `crm_parties`, `crm_party_links`, `crm_wallets`, `crm_credentials`, `reward_policies`..`reward_referrals`, append-only `reward_ledger_entries`.
- **WMS, Approvals, Governance, BI & Vertical Depth**: `wms_*`, `platform_*`, `bi_*`, `rbac_role_permissions`, `security_workspace_policies`, `tasks*`, `sites*`, `email_*`, `card*`, plus 16 isolated vertical domains (`CATEGORY_TABLE_MAP`).

## 4. Schema Governance & CI Drift Contract

- Canonical forward schema lives in `/supabase/migrations/202612070001_squashed_baseline.sql`.
- Intentionally deferred / child / partitioned vertical staff slices are documented in `src/lib/supabase/schemaRegistry.ts` (`DOCUMENTED_RESERVED_TABLES`, `LEGACY_QUEUE_TABLE_ALIASES`).
- `scripts/ci/schema-drift-check.mjs` (`npm run ci:schema-drift`) validates 100% parity between SQL migrations, `CATEGORY_TABLE_MAP`, `TABLE_REPLAY_PRIORITY`, `featureFlags.ts`, and service `.from()` / `.rpc()` callers.
