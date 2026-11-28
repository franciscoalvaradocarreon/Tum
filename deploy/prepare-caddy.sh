#!/usr/bin/env bash
# Añade el sitio de Tum al Caddy compartido.
# El Caddyfile está montado de solo lectura, así que hay que recrear Caddy.
set -euo pipefail

cd /opt/tum

if grep -q '^tum\.159\.54\.142\.97\.sslip\.io' /opt/sih/Caddyfile; then
  echo "La ruta de Tum ya está en el Caddyfile"
  exit 0
fi

HASH="$(grep '^BASIC_PASSWORD=' .secrets | cut -d= -f2- | xargs -r docker exec sih-ia-caddy-1 caddy hash-password --plaintext)"

cp -a /opt/sih/Caddyfile "/opt/sih/Caddyfile.bak-$(date +%Y%m%d-%H%M)"
cat >> /opt/sih/Caddyfile <<EOF

# --- Tum ------------------------------------------------------------------
tum.159.54.142.97.sslip.io {
	encode zstd gzip
	basic_auth {
		tum ${HASH}
	}
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "DENY"
		Referrer-Policy "strict-origin-when-cross-origin"
		Permissions-Policy "geolocation=(), microphone=(), camera=()"
		Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
	}
	reverse_proxy tum-app:8080
	log {
		output stdout
		format console
	}
}
EOF

docker run --rm -e "SITIO=$(grep '^SITIO=' /opt/sih/.env | cut -d= -f2-)" \
  -v /opt/sih/Caddyfile:/etc/caddy/Caddyfile:ro \
  caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile >/dev/null

cd /opt/sih
docker compose up -d --no-deps --force-recreate caddy
sleep 2
docker network connect proxy sih-ia-caddy-1 2>/dev/null || true

echo "Caddy recreado con tum.159.54.142.97.sslip.io"
