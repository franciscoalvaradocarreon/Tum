#!/usr/bin/env bash
# Prueba de restauración completa en una base temporal.
#   ./restore-tum-test.sh           usa el último respaldo local
#   ./restore-tum-test.sh --bucket  baja el último respaldo del bucket OCI
set -euo pipefail

cd /opt/tum
BACKUP_DIR=/opt/tum/respaldos
OCI=/home/ubuntu/oci-venv/bin/oci
REGION=mx-queretaro-1
BUCKET=sirve-sih-respaldos
PREFIX=tum/base
TEST_DB="TUM_restore_test_$(date +%s)"
TMP_DUMP="/tmp/tum-restore-$TEST_DB.dump"
ORIGEN="local"

if [ "${1:-}" = "--bucket" ]; then
  ORIGEN="bucket"
  REMOTE="$("$OCI" os object list --auth instance_principal --region "$REGION" \
    --bucket-name "$BUCKET" --prefix "$PREFIX/" --all \
    --query 'data[].name' --raw-output 2>/dev/null \
    | tr -d '",[]' | tr ' ' '\n' | grep '^tum/base/.*\.dump$' | sort | tail -1)"
  if [ -z "$REMOTE" ]; then
    echo "No hay respaldos en el bucket" >&2
    exit 1
  fi
  "$OCI" os object get --auth instance_principal --region "$REGION" \
    --bucket-name "$BUCKET" --name "$REMOTE" --file "$TMP_DUMP" >/dev/null
  LATEST="$TMP_DUMP"
  ETIQUETA="$REMOTE"
else
  LATEST="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'TUM-*.dump' | sort | tail -1)"
  ETIQUETA="$LATEST"
  if [ -z "$LATEST" ]; then
    echo "No hay respaldos en $BACKUP_DIR" >&2
    exit 1
  fi
fi

cleanup() {
  docker exec sih-ia-db-1 dropdb -U User_app --if-exists "$TEST_DB" >/dev/null 2>&1 || true
  rm -f "$TMP_DUMP"
}
trap cleanup EXIT

DB_PASS="$(grep '^DATABASE_PASSWORD=' .env | cut -d= -f2-)"

docker exec sih-ia-db-1 createdb -U User_app -O tum_app "$TEST_DB"
docker cp "$LATEST" sih-ia-db-1:/tmp/tum-restore-test.dump >/dev/null
docker exec -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
  pg_restore -U tum_app -d "$TEST_DB" --no-owner --no-acl /tmp/tum-restore-test.dump
docker exec sih-ia-db-1 rm -f /tmp/tum-restore-test.dump

TABLES="$(docker exec -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
  psql -U tum_app -d "$TEST_DB" -tAc \
  "select table_name from information_schema.tables where table_schema='tum' and table_type='BASE TABLE' order by table_name")"

COMPARADAS=0
for tabla in $TABLES; do
  PROD="$(docker exec -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
    psql -U tum_app -d TUM -tAc "select count(*) from tum.\"$tabla\"")"
  REST="$(docker exec -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
    psql -U tum_app -d "$TEST_DB" -tAc "select count(*) from tum.\"$tabla\"")"
  if [ "$PROD" != "$REST" ]; then
    echo "Diferencia en $tabla: producción=$PROD restaurado=$REST" >&2
    exit 1
  fi
  COMPARADAS=$((COMPARADAS + 1))
done

echo "$(date -Is) restauración ok origen=$ORIGEN tablas=$COMPARADAS archivo=$ETIQUETA"
