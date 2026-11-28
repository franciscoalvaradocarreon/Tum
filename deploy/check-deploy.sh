#!/usr/bin/env bash
set -u
cd /opt/tum
secret() { grep "^$1=" .secrets | cut -d= -f2-; }
ADMIN_EMAIL="$(secret ADMIN_EMAIL)"
ADMIN_PASSWORD="$(secret ADMIN_PASSWORD)"

ROOT_CODE="$(curl -sS -o /tmp/tum-index.html -w '%{http_code}' https://tum.159.54.142.97.sslip.io/ || true)"
echo "root=${ROOT_CODE}"

LOGIN="$(curl -sS -H 'Content-Type: application/json' \
  -d "{\"email\":\"${ADMIN_EMAIL}\",\"password\":\"${ADMIN_PASSWORD}\"}" \
  https://tum.159.54.142.97.sslip.io/api/auth/login || true)"
TOKEN="$(printf '%s' "$LOGIN" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
echo "token_length=${#TOKEN}"

if [ -n "$TOKEN" ]; then
  BOOT="$(curl -sS -H "Authorization: Bearer ${TOKEN}" https://tum.159.54.142.97.sslip.io/api/bootstrap || true)"
  PROJECTS="$(printf '%s' "$BOOT" | grep -o '"key":"[^"]*"' | tr '\n' ' ' || true)"
  echo "login=ok projects=${PROJECTS:-ninguno}"
else
  echo "login=failed"
fi

REGISTER_CODE="$(curl -sS -o /tmp/tum-register.html -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Prueba","email":"prueba@tum.app","password":"prueba2026"}' \
  https://tum.159.54.142.97.sslip.io/api/auth/register || true)"
echo "registro=${REGISTER_CODE}"

FORGOT="$(curl -sS -H 'Content-Type: application/json' \
  -d "{\"email\":\"${ADMIN_EMAIL}\"}" \
  https://tum.159.54.142.97.sslip.io/api/auth/forgot-password || true)"
echo "forgot_devlink=$(printf '%s' "$FORGOT" | grep -c devLink || true)"

sed -i '/^Basic auth:/d' credenciales.txt
rm -f /tmp/tum-index.html /tmp/tum-register.html
