# Atrium Phase 1 Closure — Owner SQL Verification Pack (`owner-sql/`)

These SQL scripts are for the repository/database owner to run against **Production (Read-Only)** and **Staging (Schema Inspection + Rolled-Back Behavior Tests)**.

**Never run `02` or `03` against Production.** Only run `01-preflight-readonly.sql` on Production.

---

## Execution Order & Target Environments

| Script | Target Environment | Purpose | Mutates Data? |
|---|---|---|---|
| `01-preflight-readonly.sql` | **Production** *(or Staging)* | PII-free pre-migration data anomaly & schema readiness checks (`acc_01`, duplicate `edu_attendance`, missing `salon_chair_stations.started_at`, duplicate `staff_payroll_runs`, unlogged POS refunds, distinct `staff.role` tokens, float columns, `NULL` plan quotas, reference table verification counts, applied `schema_migrations`, and `storage.objects` counts grouped by bucket & path pattern). | **NO** (`SELECT` only, zero DML/DDL) |
| `02-schema-introspection.sql` | **Staging ONLY** *(after Phase 1 migrations `202611180001`–`202611260002` applied)* | Inspects check constraints, partial unique indexes, immutability/append-only triggers, RLS policies, `SECURITY DEFINER` RPC definitions/grants, and `storage.buckets`/`storage.objects` policies. | **NO** (`SELECT` catalog queries only) |
| `03-staging-behavior-tests.sql` | **Staging ONLY** *(never Production)* | Runs transactional (`BEGIN; ... ROLLBACK;`) behavior assertions using isolated test UUIDs and `SET LOCAL ROLE authenticated` + simulated JWT claims across sequence RPCs, `log_access_denied_event`, `gym_record_check_in`, `edu_attendance` unique index, `pos_z_reports` immutability, `pos_refund_with_stock` / undo, `staff_attendance_logs` append-only, `approve_payroll_run`, and cross-tenant RLS denial. | **NO net changes** (wrapped strictly in `BEGIN; ... ROLLBACK;` with synthetic IDs) |

---

## How to Run (Supabase SQL Editor or `psql`)

### Option 1: Supabase Dashboard SQL Editor
1. Open the target project (**Production** for `01`; **Staging** for `02` and `03`).
2. Paste the contents of one script at a time into **SQL Editor** and click **Run**.
3. Note: In `01-preflight-readonly.sql` and `02-schema-introspection.sql`, there are multiple `SELECT` statements separated by semicolons — Supabase SQL Editor returns either the final result tab or per-statement tabs depending on editor version; if your SQL Editor only displays the last statement, run each numbered block (`Query 1`, `Query 2`, ...) individually and copy each result table.

### Option 2: `psql` CLI (Recommended — prints every result cleanly)
```bash
# 1. Production (Read-Only Preflight):
psql "$PROD_READONLY_DATABASE_URL" -v ON_ERROR_STOP=1 -f owner-sql/01-preflight-readonly.sql > preflight_prod_output.txt

# 2. Staging (Schema Introspection):
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f owner-sql/02-schema-introspection.sql > introspection_staging_output.txt

# 3. Staging (Transactional Behavior Tests — auto-ROLLBACK):
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f owner-sql/03-staging-behavior-tests.sql > behavior_staging_output.txt
```

---

## Privacy & Safety Guarantees
- **`01-preflight-readonly.sql`** selects only table/column names, counts, UUID IDs, role tokens, and timestamps — **zero** names, emails, phones, NIF/RC/NSS numbers, bank accounts, or salaries.
- All queries referencing optional Phase 1 trust columns/tables (`rate_set_id`, `run_type`, `statutory_rates`, `wilayas_ref`, `platform_admins`) guard with `to_regclass(...)` or `information_schema` so `01-preflight-readonly.sql` runs cleanly whether Phase 1 migrations have been applied or not.
- Paste the outputs back into this session at **Gate R0** before any remediation PRs or DB migration adjustments proceed.
