#!/usr/bin/env bash
# Back up the PostgreSQL database in custom format with retention cleanup.
# Works with local pg_dump (using DATABASE_URL or PG* env vars) or falls back
# to pg_dump inside the Docker container named by PG_CONTAINER.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$SCRIPT_DIR/../../backups}"
RETAIN_DAYS="${RETAIN_DAYS:-7}"
UPLOAD_DIR="${UPLOAD_DIR:-$SCRIPT_DIR/../uploads}"
PG_CONTAINER="${PG_CONTAINER:-kolarkhosha-postgres}"
PGUSER="${PGUSER:-kolarkhosha}"
PGDATABASE="${PGDATABASE:-kolarkhosha}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d_%H%M%S)"
FILE="$BACKUP_DIR/kolarkhosha_${STAMP}.dump"

if command -v pg_dump >/dev/null 2>&1 && [ -n "${DATABASE_URL:-}" ]; then
  PG_URL="${DATABASE_URL/postgresql+psycopg/postgresql}"
  pg_dump --format=custom --no-owner --no-privileges --file "$FILE" "$PG_URL"
elif docker ps --format '{{.Names}}' | grep -qx "$PG_CONTAINER"; then
  docker exec "$PG_CONTAINER" pg_dump -U "$PGUSER" -d "$PGDATABASE" \
    --format=custom --no-owner --no-privileges > "$FILE"
else
  echo "error: pg_dump not found and container '$PG_CONTAINER' is not running." >&2
  echo "Install PostgreSQL client tools or set DATABASE_URL / PG_CONTAINER." >&2
  exit 1
fi

# Uploaded seller/profile media lives on disk; archive it alongside the DB dump.
MEDIA_FILE=""
if [ -d "$UPLOAD_DIR" ] && [ -n "$(ls -A "$UPLOAD_DIR" 2>/dev/null)" ]; then
  MEDIA_FILE="$BACKUP_DIR/kolarkhosha_media_${STAMP}.tar.gz"
  tar -czf "$MEDIA_FILE" -C "$UPLOAD_DIR" .
  echo "Media backup written: $MEDIA_FILE"
fi

# Prune backups older than RETAIN_DAYS.
find "$BACKUP_DIR" -maxdepth 1 -name 'kolarkhosha_*.dump' -mtime +"$RETAIN_DAYS" -delete
find "$BACKUP_DIR" -maxdepth 1 -name 'kolarkhosha_media_*.tar.gz' -mtime +"$RETAIN_DAYS" -delete

echo "Backup written: $FILE"
