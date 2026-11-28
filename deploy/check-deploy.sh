#!/usr/bin/env bash
set -u
cd /opt/tum
secret() { grep "^$1=" .secrets | cut -d= -f2-; }
BASIC_USER="$(secret BASIC_USER)"
BASIC_PASSWORD="$(secret BASIC_PASSWORD)"
ADMIN_EMAIL="$(secret ADMIN_EMAIL)"
ADMIN_PASSWORD="$(secret ADMIN_PASSWORD)"

BASIC_CODE="$(curl -sS -o /tmp/tum-index.html -w '%{http_code}' -u "${BASIC_USER}:${BASIC_PASSWORD}" https://tum.159.54.142.97.sslip.io/ || true)"
echo "basic=${BASIC_CODE}"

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
rm -f /tmp/tum-index.html
