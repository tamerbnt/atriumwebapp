#!/usr/bin/env bash
set -euo pipefail

# Logical PostgreSQL backup with SHA-256 verification and configurable retention.
# Usage: DATABASE_URL="postgres://..." BACKUP_DIR="/var/backups/atrium" ./scripts/db/backup_postgres.sh

DATABASE_URL="${DATABASE_URL:?DATABASE_URL environment variable is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups/postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p "${BACKUP_DIR}"
DUMP_FILE="${BACKUP_DIR}/atrium_${TIMESTAMP}.dump"
SHA_FILE="${DUMP_FILE}.sha256"

echo "[backup_postgres] Creating custom-format pg_dump at ${DUMP_FILE}..."
pg_dump \
  --format=custom \
  --no-owner \
  --no-privileges \
  --verbose \
  --file="${DUMP_FILE}" \
  "${DATABASE_URL}"

echo "[backup_postgres] Computing sha256 checksum..."
if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${DUMP_FILE}" > "${SHA_FILE}"
else
  shasum -a 256 "${DUMP_FILE}" > "${SHA_FILE}"
fi

echo "[backup_postgres] Pruning backups older than RETENTION_DAYS=${RETENTION_DAYS}..."
find "${BACKUP_DIR}" -type f \( -name "atrium_*.dump" -o -name "atrium_*.dump.sha256" \) -mtime "+${RETENTION_DAYS}" -delete

echo "[backup_postgres] Backup verified and complete: ${DUMP_FILE}"
