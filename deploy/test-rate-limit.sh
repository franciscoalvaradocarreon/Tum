#!/usr/bin/env bash
set -euo pipefail
for i in 1 2 3 4 5 6; do
  code="$(curl -sS -o /dev/null -w '%{http_code}' \
    -H 'Content-Type: application/json' \
    -H 'X-Forwarded-For: 203.0.113.77' \
    -d '{"email":"rate-test@example.com","password":"incorrecta"}' \
    http://127.0.0.1:18080/api/auth/login)"
  echo "intento $i -> $code"
done
