#!/usr/bin/env bash
# Restore a backup produced by backup.sh. WARNING: this replaces existing objects.
# Usage: ./scripts/restore.sh path/to/kolarkhosha_YYYYMMDD_HHMMSS.dump
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup-file.dump>" >&2
  exit 1
fi

FILE="$1"
PG_CONTAINER="${PG_CONTAINER:-kolarkhosha-postgres}"
PGUSER="${PGUSER:-kolarkhosha}"
PGDATABASE="${PGDATABASE:-kolarkhosha}"

if [ ! -f "$FILE" ]; then
  echo "error: backup file not found: $FILE" >&2
  exit 1
fi

if command -v pg_restore >/dev/null 2>&1 && [ -n "${DATABASE_URL:-}" ]; then
  PG_URL="${DATABASE_URL/postgresql+psycopg/postgresql}"
  pg_restore --clean --if-exists --no-owner --no-privileges -d "$PG_URL" "$FILE"
elif docker ps --format '{{.Names}}' | grep -qx "$PG_CONTAINER"; then
  docker exec -i "$PG_CONTAINER" pg_restore -U "$PGUSER" -d "$PGDATABASE" \
    --clean --if-exists --no-owner --no-privileges < "$FILE"
else
  echo "error: pg_restore not found and container '$PG_CONTAINER' is not running." >&2
  exit 1
fi

echo "Restore complete from: $FILE"
