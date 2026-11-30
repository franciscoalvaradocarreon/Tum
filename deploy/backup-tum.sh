#!/usr/bin/env bash
# Respaldo diario de la base TUM.
# - copia local: /opt/tum/respaldos, 14 días
# - copia fuera del servidor: bucket OCI sirve-sih-respaldos/tum/base, 30 días
set -euo pipefail

cd /opt/tum
BACKUP_DIR=/opt/tum/respaldos
ATTACH_DIR=/opt/tum/adjuntos
OCI=/home/ubuntu/oci-venv/bin/oci
REGION=mx-queretaro-1
BUCKET=sirve-sih-respaldos
PREFIX=tum/base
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

ATTACH_OUT=""
if [ -d "$ATTACH_DIR" ] && [ -n "$(find "$ATTACH_DIR" -type f -print -quit)" ]; then
  ATTACH_OUT="$BACKUP_DIR/TUM-adjuntos-$STAMP.tgz"
  tar -czf "$ATTACH_OUT" -C /opt/tum adjuntos
  chmod 600 "$ATTACH_OUT"
fi

FALLOS=0
if [ -x "$OCI" ]; then
  REMOTE="${PREFIX}/$(basename "$OUT")"
  if timeout 300 "$OCI" os object put --auth instance_principal --region "$REGION" \
      --bucket-name "$BUCKET" --file "$OUT" --force --name "$REMOTE" >/dev/null 2>&1; then
    echo "$(date -Is) subido al bucket: $REMOTE"
  else
    echo "$(date -Is) ERROR: no se pudo subir $REMOTE al bucket" >&2
    FALLOS=$((FALLOS + 1))
  fi

  if [ -n "$ATTACH_OUT" ]; then
    ATTACH_REMOTE="${PREFIX}/$(basename "$ATTACH_OUT")"
    if timeout 300 "$OCI" os object put --auth instance_principal --region "$REGION" \
        --bucket-name "$BUCKET" --file "$ATTACH_OUT" --force --name "$ATTACH_REMOTE" >/dev/null 2>&1; then
      echo "$(date -Is) adjuntos al bucket: $ATTACH_REMOTE"
    else
      echo "$(date -Is) ERROR: no se pudieron subir los adjuntos al bucket" >&2
      FALLOS=$((FALLOS + 1))
    fi
  fi

  LIMITE="$(date -u -d '30 days ago' +%Y-%m-%dT%H:%M:%SZ)"
  while read -r nombre; do
    [ -z "$nombre" ] && continue
    timeout 120 "$OCI" os object delete --auth instance_principal --region "$REGION" \
      --bucket-name "$BUCKET" --object-name "$nombre" --force >/dev/null 2>&1 || true
  done < <(timeout 180 "$OCI" os object list --auth instance_principal --region "$REGION" \
              --bucket-name "$BUCKET" --prefix "$PREFIX/" --all \
              --query "data[?\"time-created\"<='$LIMITE'].name" --raw-output 2>/dev/null \
              | tr -d '",[]' | tr ' ' '\n')
else
  echo "$(date -Is) AVISO: no existe el CLI de OCI; el respaldo quedó solo en el servidor" >&2
  FALLOS=$((FALLOS + 1))
fi

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'TUM-*.dump' -mtime +14 -delete
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'TUM-adjuntos-*.tgz' -mtime +14 -delete

echo "$(date -Is) respaldo=$OUT bytes=$(stat -c%s "$OUT") adjuntos=${ATTACH_OUT:-sin-adjuntos}"
exit "$FALLOS"
