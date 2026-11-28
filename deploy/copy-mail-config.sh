#!/usr/bin/env bash
# Copia la configuración SMTP del SIH a Tum sin imprimir secretos.
set -euo pipefail

cd /opt/tum
cp -a .env ".env.bak-mail-$(date +%Y%m%d-%H%M)"

value() { grep "^$1=" /opt/sih/.env | cut -d= -f2-; }

sed -i '/^SPRING_MAIL_/d;/^MAIL_FROM=/d' .env

{
  printf 'SPRING_MAIL_HOST=%s\n' "$(value MAIL_HOST)"
  printf 'SPRING_MAIL_PORT=%s\n' "$(value MAIL_PORT)"
  printf 'SPRING_MAIL_USERNAME=%s\n' "$(value MAIL_USERNAME)"
  printf 'SPRING_MAIL_PASSWORD=%s\n' "$(value MAIL_PASSWORD)"
  printf 'SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH=true\n'
  printf 'SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE=true\n'
  printf 'MAIL_FROM=%s\n' "$(value MAIL_FROM)"
} >> .env

chmod 600 .env
echo "SMTP copiado del SIH a /opt/tum/.env"
