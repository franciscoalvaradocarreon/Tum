#!/usr/bin/env bash
# Vigilancia básica: cada 5 minutos comprueba salud interna y sitio público.
# Tras 3 fallos consecutivos reinicia la aplicación. No toca SIH ni SIRVE.
set -euo pipefail

STATE=/opt/tum/monitor.state
LOG=/opt/tum/monitor.log

fail() {
  local count=0
  [ -f "$STATE" ] && count="$(cat "$STATE")"
  count=$((count + 1))
  echo "$count" > "$STATE"
  echo "$(date -Is) fallo=$count $1" >> "$LOG"
  if [ "$count" -ge 3 ]; then
    cd /opt/tum
    docker compose restart app >> "$LOG" 2>&1 || true
    echo "0" > "$STATE"
    echo "$(date -Is) reinicio por fallos consecutivos" >> "$LOG"
  fi
  exit 1
}

curl -fsS -m 5 http://127.0.0.1:18080/api/health >/dev/null || fail "health interno"
curl -fsS -m 10 https://tum.159.54.142.97.sslip.io/ >/dev/null || fail "sitio público"

echo "0" > "$STATE"
