#!/usr/bin/env bash
set -euo pipefail

TMP="$(mktemp)"
crontab -l 2>/dev/null | grep -vE '(backup-tum\.sh|restore-tum-test\.sh|monitor-tum\.sh)' > "$TMP" || true

cat >> "$TMP" <<'CRON'
15 2 * * * /opt/tum/backup-tum.sh >> /opt/tum/respaldos/backup.log 2>&1
30 2 * * 0 /opt/tum/restore-tum-test.sh --bucket >> /opt/tum/respaldos/restore-test.log 2>&1
*/5 * * * * /opt/tum/monitor-tum.sh >> /opt/tum/monitor.log 2>&1
CRON

crontab "$TMP"
rm -f "$TMP"
crontab -l | grep -E 'tum/(backup|restore|monitor)'
