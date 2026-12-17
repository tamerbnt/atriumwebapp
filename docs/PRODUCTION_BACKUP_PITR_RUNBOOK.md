# Production Backup & PITR Recovery Runbook

## Overview

Atrium ERP/CRM persists multi-tenant financial, operational, payroll, SCF accounting, and vertical depth records in PostgreSQL (Supabase). Disaster recovery relies on **Continuous Point-in-Time Recovery (PITR)** WAL archiving combined with encrypted daily logical dumps and scheduled automated restore verification drills.

## Backup Architecture

1. **Managed PITR (WAL Archiving)**:
   - Enabled in Supabase Production with RPO <= 2 minutes and 7-30 day PITR retention window.
   - Always verify PITR status before executing destructive schema upgrades or batch backfills.

2. **Automated Daily Logical Backups (`scripts/db/backup_postgres.sh`)**:
   - Executes `pg_dump --format=custom --no-owner --no-privileges` against the primary database.
   - Writes a `.sha256` digest beside every `.dump` artifact.
   - Enforces `RETENTION_DAYS` pruning (default `30` days; override to `90`+ for fiscal archive vaults).

3. **Weekly Restore Verification (`scripts/db/restore_drill.sh`)**:
   - Runs against an isolated ephemeral Postgres instance (`IS_FRESH_EPHEMERAL_DB=true`).
   - Checks SHA-256 digest before restore, inspects `HAS_EXISTING_TABLES`, runs `pg_restore --exit-on-error`, and asserts presence of `fn_enforce_optimistic_version()` and `WHERE (deleted_at IS NULL)` partial unique indexes.
   - Afterward, execute `scripts/db/test_rls_rpc_triggers.sql` to verify RLS isolation, optimistic locking, SCF balance guards, and vertical triggers.

## Emergency PITR Procedure

1. Identify the exact UTC incident timestamp (`YYYY-MM-DD HH:MM:SS+00`) from `immutable_audit_logs` or `scf_posting_failures`.
2. Enable maintenance kill-switches if isolating partial rollouts (`VITE_ATRIUM_ENABLE_PHASE2_5=false`).
3. Restore via Supabase Dashboard PITR or `restore_drill.sh` onto a clean branch/staging instance first to inspect row counts.
4. Promote restored instance and run `npm run ci:schema-drift` + `scripts/db/test_rls_rpc_triggers.sql`.
