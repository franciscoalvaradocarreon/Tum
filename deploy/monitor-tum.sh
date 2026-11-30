#!/usr/bin/env bash
# Vigilancia de Tum cada 5 minutos:
#   - salud interna y sitio público;
#   - alerta por correo al primer fallo y al recuperarse;
#   - reinicio tras 3 fallos consecutivos;
#   - aviso si el disco pasa del 85 %.
set -euo pipefail

STATE=/opt/tum/monitor.state
ALERT_STATE=/opt/tum/monitor.alert
DISK_STATE=/opt/tum/monitor.disk
LOG=/opt/tum/monitor.log
ALERT=/opt/tum/alert-tum.py

log() {
  echo "$(date -Is) $*" >> "$LOG"
}

send_alert() {
  local subject="$1" body="$2"
  python3 "$ALERT" "$subject" "$body" >> "$LOG" 2>&1 || log "no se pudo enviar la alerta: $subject"
}

fail() {
  local count=0
  local reason="$1"
  [ -f "$STATE" ] && count="$(cat "$STATE")"
  count=$((count + 1))
  echo "$count" > "$STATE"
  log "fallo=$count $reason"

  if [ ! -f "$ALERT_STATE" ] || [ "$(cat "$ALERT_STATE")" != "1" ]; then
    echo "1" > "$ALERT_STATE"
    send_alert "Tum: servicio con fallos" \
      "Tum detectó un fallo ($reason) a las $(date -Is).
Fallos consecutivos: $count.
Revisa: /opt/tum/monitor.log y docker logs tum-app."
  fi

  if [ "$count" -ge 3 ]; then
    cd /opt/tum
    docker compose restart app >> "$LOG" 2>&1 || true
    echo "0" > "$STATE"
    log "reinicio por fallos consecutivos"
    send_alert "Tum: reinicio automático" \
      "Tum acumuló $count fallos consecutivos y reinició la aplicación a las $(date -Is).
Revisa /opt/tum/monitor.log."
  fi
  exit 1
}

curl -fsS -m 5 http://127.0.0.1:18080/api/health >/dev/null || fail "health interno"
curl -fsS -m 10 https://tum.159.54.142.97.sslip.io/ >/dev/null || fail "sitio público"

echo "0" > "$STATE"
if [ -f "$ALERT_STATE" ] && [ "$(cat "$ALERT_STATE")" = "1" ]; then
  echo "0" > "$ALERT_STATE"
  log "servicio recuperado"
  send_alert "Tum: servicio recuperado" \
    "Tum volvió a responder a las $(date -Is). El health interno y el sitio público están en línea."
fi

DISK="$(df -P / | awk 'NR==2 {gsub("%", "", $5); print $5}')"
if [ "$DISK" -ge 85 ]; then
  if [ ! -f "$DISK_STATE" ]; then
    touch "$DISK_STATE"
    log "disco al $DISK%"
    send_alert "Tum: disco al $DISK%" \
      "El disco del servidor está al $DISK% a las $(date -Is). Revisa /opt/tum/respaldos y docker image prune."
  fi
elif [ -f "$DISK_STATE" ]; then
  rm -f "$DISK_STATE"
  send_alert "Tum: disco normalizado" "El uso del disco volvió por debajo del 85 % a las $(date -Is)."
fi
