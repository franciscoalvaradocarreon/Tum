#!/usr/bin/env bash
# Comprueba que el respaldo más reciente de TUM existe, es reciente y es legible.
set -euo pipefail

MAX_HORAS="${1:-48}"
BACKUP_DIR=/opt/tum/respaldos
LATEST="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'TUM-*.dump' | sort | tail -1)"

if [ -z "$LATEST" ]; then
  echo "No hay respaldos en $BACKUP_DIR" >&2
  exit 1
fi

AGE_SECONDS=$(( $(date +%s) - $(stat -c %Y "$LATEST") ))
AGE_HOURS=$(( AGE_SECONDS / 3600 ))
SIZE="$(stat -c %s "$LATEST")"

if [ "$AGE_HOURS" -gt "$MAX_HORAS" ]; then
  echo "El respaldo más reciente tiene $AGE_HOURS h (máximo $MAX_HORAS h): $LATEST" >&2
  exit 1
fi
if [ "$SIZE" -lt 1024 ]; then
  echo "El respaldo está vacío o es demasiado pequeño: $LATEST" >&2
  exit 1
fi

docker cp "$LATEST" sih-ia-db-1:/tmp/tum-guard.dump >/dev/null
docker exec sih-ia-db-1 pg_restore --list /tmp/tum-guard.dump >/dev/null
docker exec sih-ia-db-1 rm -f /tmp/tum-guard.dump

echo "OK respaldo=$LATEST edad=${AGE_HOURS}h bytes=$SIZE"
