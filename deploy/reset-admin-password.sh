#!/usr/bin/env bash
# Restablece la contraseña del administrador y deja las credenciales en el servidor.
set -euo pipefail

cd /opt/tum
EMAIL="$(grep '^ADMIN_EMAIL=' .secrets | cut -d= -f2-)"
NEW_PASS="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 18)"
HASH="$(docker exec sih-ia-caddy-1 caddy hash-password --plaintext "$NEW_PASS")"

docker exec -i sih-ia-db-1 psql -U User_app -d TUM -v ON_ERROR_STOP=1 \
  -v email="$EMAIL" -v hash="$HASH" <<'SQL'
UPDATE tum.users SET password_hash = :'hash' WHERE email = :'email';
SQL

sed -i "s/^ADMIN_PASSWORD=.*/ADMIN_PASSWORD=${NEW_PASS}/" .secrets
sed -i "s|^Aplicación: .*|Aplicación: ${EMAIL} / ${NEW_PASS}|" credenciales.txt

echo "Contraseña del administrador restablecida"
