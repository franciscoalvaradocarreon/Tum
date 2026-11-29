#!/usr/bin/env bash
# Respaldo diario de la base TUM. Conserva 14 dÃ­as.
set -euo pipefail

cd /opt/tum
BACKUP_DIR=/opt/tum/respaldos
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

DB_PASS="$(grep '^DATABASE_PASSWORD=' .env | cut -d= -f2-)"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/TUM-$STAMP.dump"

docker exec -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
  pg_dump -U tum_app -d TUM --format=custom --no-owner --no-acl > "$OUT"

docker cp "$OUT" sih-ia-db-1:/tmp/tum-backup-check.dump >/dev/null
docker exec sih-ia-db-1 pg_restore --list /tmp/tum-backup-check.dump >/dev/null
docker exec sih-ia-db-1 rm -f /tmp/tum-backup-check.dump
chmod 600 "$OUT"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'TUM-*.dump' -mtime +14 -delete

echo "$(date -Is) respaldo=$OUT bytes=$(stat -c%s "$OUT")"

