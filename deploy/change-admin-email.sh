#!/usr/bin/env bash
# Cambia el correo del administrador y actualiza las credenciales locales.
set -euo pipefail
cd /opt/tum

TARGET="${1:?uso: change-admin-email.sh correo@dominio.com}"

docker exec -i sih-ia-db-1 psql -U User_app -d TUM -v ON_ERROR_STOP=1 -v email="$TARGET" <<'SQL'
UPDATE tum.users SET email = :'email' WHERE email = 'admin@tum.app';
DELETE FROM tum.workspace_invitations
WHERE email = :'email' AND accepted_at IS NULL;
SQL

sed -i "s/^ADMIN_EMAIL=.*/ADMIN_EMAIL=${TARGET}/" .secrets
sed -i "s/admin@tum.app/${TARGET}/g" credenciales.txt

echo "Correo del administrador actualizado"
