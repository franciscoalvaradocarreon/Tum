#!/usr/bin/env bash
# Prueba que el Ãºltimo respaldo se pueda restaurar en una base temporal.
set -euo pipefail

cd /opt/tum
BACKUP_DIR=/opt/tum/respaldos
LATEST="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'TUM-*.dump' | sort | tail -1)"
TEST_DB="TUM_restore_test_$(date +%s)"

if [ -z "$LATEST" ]; then
  echo "No hay respaldos en $BACKUP_DIR" >&2
  exit 1
fi

cleanup() {
  docker exec sih-ia-db-1 dropdb -U User_app --if-exists "$TEST_DB" >/dev/null 2>&1 || true
}
trap cleanup EXIT

DB_PASS="$(grep '^DATABASE_PASSWORD=' .env | cut -d= -f2-)"

docker exec sih-ia-db-1 createdb -U User_app -O tum_app "$TEST_DB"
docker cp "$LATEST" sih-ia-db-1:/tmp/tum-restore-test.dump >/dev/null
docker exec -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
  pg_restore -U tum_app -d "$TEST_DB" --no-owner --no-acl /tmp/tum-restore-test.dump
docker exec sih-ia-db-1 rm -f /tmp/tum-restore-test.dump

USERS="$(docker exec -i -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
  psql -U tum_app -d "$TEST_DB" -tAc 'select count(*) from tum.users')"
PROJECTS="$(docker exec -i -e PGPASSWORD="$DB_PASS" sih-ia-db-1 \
  psql -U tum_app -d "$TEST_DB" -tAc 'select count(*) from tum.projects')"

if [ "$USERS" -lt 1 ] || [ "$PROJECTS" -lt 1 ]; then
  echo "Restauración incompleta: usuarios=$USERS proyectos=$PROJECTS" >&2
  exit 1
fi

echo "$(date -Is) restauración ok usuarios=$USERS proyectos=$PROJECTS archivo=$LATEST"

