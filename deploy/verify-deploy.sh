#!/usr/bin/env bash
set -u
cd /opt/tum
docker ps --filter name=tum-app --format '{{.Status}}'
docker inspect tum-app --format '{{if .State.Health}}health={{.State.Health.Status}}{{else}}sin-health{{end}}'
bash check-deploy.sh
echo '--- monitor'
./monitor-tum.sh
echo "monitor=$?"
echo '--- cron'
crontab -l | grep -E 'tum/(backup|restore|monitor)'
echo '--- respaldos'
ls -lh respaldos/*.dump | tail -2
