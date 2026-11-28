#!/usr/bin/env bash
# Crea el espacio limpio y el administrador de Tum. No imprime contraseñas.
set -euo pipefail

cd /opt/tum
secret() { grep "^$1=" .secrets | cut -d= -f2-; }

ADMIN_EMAIL="$(secret ADMIN_EMAIL)"
ADMIN_PASSWORD="$(secret ADMIN_PASSWORD)"
ADMIN_NAME="$(secret ADMIN_NAME)"
BASIC_USER="$(secret BASIC_USER)"
BASIC_PASSWORD="$(secret BASIC_PASSWORD)"

docker exec -i sih-ia-db-1 psql -U User_app -d TUM -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO tum.workspaces (name, slug)
VALUES ('Estudio Norte', 'estudio-norte')
ON CONFLICT (slug) DO NOTHING;
SQL

REGISTER_CODE="$(curl -sS -o /tmp/tum-register.json -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d "{\"name\":\"${ADMIN_NAME}\",\"email\":\"${ADMIN_EMAIL}\",\"password\":\"${ADMIN_PASSWORD}\"}" \
  http://127.0.0.1:18080/api/auth/register)"

if [ "$REGISTER_CODE" = "201" ]; then
  TOKEN="$(sed -n 's/.*"token":"\([^"]*\)".*/\1/p' /tmp/tum-register.json)"
elif [ "$REGISTER_CODE" = "409" ]; then
  curl -sS -o /tmp/tum-login.json \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"${ADMIN_EMAIL}\",\"password\":\"${ADMIN_PASSWORD}\"}" \
    http://127.0.0.1:18080/api/auth/login
  TOKEN="$(sed -n 's/.*"token":"\([^"]*\)".*/\1/p' /tmp/tum-login.json)"
else
  echo "No se pudo registrar el administrador (HTTP ${REGISTER_CODE})" >&2
  exit 1
fi

if [ -z "$TOKEN" ]; then
  echo "No se obtuvo token de sesión" >&2
  exit 1
fi

curl -sS -o /tmp/tum-project.json \
  -H "Authorization: Bearer ${TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{"key":"TUM","name":"Tum","description":"Seguimiento de proyectos","boardType":"scrum"}' \
  http://127.0.0.1:18080/api/projects || true

cat > credenciales.txt <<EOF
Tum
URL: https://tum.159.54.142.97.sslip.io
Basic auth: ${BASIC_USER} / ${BASIC_PASSWORD}
Aplicación: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}
EOF
chmod 600 credenciales.txt
rm -f /tmp/tum-register.json /tmp/tum-login.json /tmp/tum-project.json

echo "Administrador y proyecto inicial listos. Credenciales en /opt/tum/credenciales.txt"
