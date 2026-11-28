#!/usr/bin/env bash
# Envía una invitación de prueba al mismo buzón configurado en el SIH.
set -euo pipefail

cd /opt/tum
secret() { grep "^$1=" .secrets | cut -d= -f2-; }
ADMIN_EMAIL="$(secret ADMIN_EMAIL)"
ADMIN_PASSWORD="$(secret ADMIN_PASSWORD)"
RECIPIENT="$(grep '^MAIL_USERNAME=' /opt/sih/.env | cut -d= -f2-)"

LOGIN="$(curl -sS -H 'Content-Type: application/json' \
  -d "{\"email\":\"${ADMIN_EMAIL}\",\"password\":\"${ADMIN_PASSWORD}\"}" \
  http://127.0.0.1:18080/api/auth/login)"
TOKEN="$(printf '%s' "$LOGIN" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
BOOT="$(curl -sS -H "Authorization: Bearer ${TOKEN}" http://127.0.0.1:18080/api/bootstrap)"
PROJECT_ID="$(printf '%s' "$BOOT" | sed -n 's/.*"projects":\[{"id":"\([^"]*\)".*/\1/p')"

if [ -z "$PROJECT_ID" ]; then
  echo "No se encontró el proyecto" >&2
  exit 1
fi

CODE="$(curl -sS -o /tmp/tum-invite.json -w '%{http_code}' \
  -H "Authorization: Bearer ${TOKEN}" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"${RECIPIENT}\",\"role\":\"member\"}" \
  "http://127.0.0.1:18080/api/projects/${PROJECT_ID}/invitations")"

sleep 2
echo "invitacion_http=${CODE}"
docker logs --since 2m tum-app 2>&1 | grep -E 'Correo enviado|No se pudo enviar' | tail -2 || true
rm -f /tmp/tum-invite.json
