#!/usr/bin/env bash
# Prepara la base TUM dentro del PostgreSQL del SIH.
# No imprime contraseÃƒÂ±as. Los secretos quedan en /opt/tum/.secrets (modo 600).
set -euo pipefail

cd /opt/tum

if [ ! -f .env ]; then
  DB_PASS="$(openssl rand -hex 24)"
  JWT_SECRET="$(openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c 48)"
  BASIC_PASS="$(openssl rand -base64 18 | tr -dc 'A-Za-z0-9' | head -c 16)"
  ADMIN_PASS="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 18)"

  cat > .env <<EOF
PORT=8080
SPRING_PROFILES_ACTIVE=prod
DATABASE_URL=jdbc:postgresql://sih-ia-db-1:5432/TUM?currentSchema=tum
DATABASE_USERNAME=tum_app
DATABASE_PASSWORD=${DB_PASS}
DATABASE_SCHEMA=tum
JWT_SECRET=${JWT_SECRET}
CORS_ORIGIN=https://tum.159.54.142.97.sslip.io
APP_FRONTEND_URL=https://tum.159.54.142.97.sslip.io
SEED_DEMO=false
APP_REGISTRATION_OPEN=false
APP_MAIL_EXPOSE_LINKS=false
TZ=America/Mexico_City
EOF
  chmod 600 .env

  cat > .secrets <<EOF
BASIC_USER=tum
BASIC_PASSWORD=${BASIC_PASS}
ADMIN_EMAIL=admin@tum.app
ADMIN_PASSWORD=${ADMIN_PASS}
ADMIN_NAME=Administrador Tum
EOF
  chmod 600 .secrets
fi

DB_ADMIN_USER="${DB_ADMIN_USER:-User_app}"
DB_PASS="$(grep '^DATABASE_PASSWORD=' .env | cut -d= -f2-)"

if ! docker exec sih-ia-db-1 psql -U "$DB_ADMIN_USER" -d postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname='tum_app'" | grep -q 1; then
  docker exec sih-ia-db-1 psql -U "$DB_ADMIN_USER" -d postgres -v ON_ERROR_STOP=1 \
    -c "CREATE ROLE tum_app LOGIN PASSWORD '${DB_PASS}';"
fi

if ! docker exec sih-ia-db-1 psql -U "$DB_ADMIN_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='TUM'" | grep -q 1; then
  docker exec sih-ia-db-1 createdb -U "$DB_ADMIN_USER" -O tum_app TUM
fi

docker exec sih-ia-db-1 psql -U "$DB_ADMIN_USER" -d TUM -v ON_ERROR_STOP=1 <<'SQL'
CREATE SCHEMA IF NOT EXISTS tum AUTHORIZATION tum_app;
GRANT ALL ON SCHEMA tum TO tum_app;
GRANT ALL PRIVILEGES ON DATABASE TUM TO tum_app;
SQL

docker exec -e PGPASSWORD="${DB_PASS}" sih-ia-db-1 \
  psql -h 127.0.0.1 -U tum_app -d TUM -tAc 'SELECT 1' >/dev/null

echo "Base TUM lista. Secretos en /opt/tum/.secrets"


