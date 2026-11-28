#!/usr/bin/env bash
# Reconstruye el Caddyfile compartido tomando como base SIH + SIRVE
# que ya están dentro del contenedor, y añade Tum.
# Luego recarga por la API administrativa de Caddy.
set -euo pipefail

cd /opt/tum
HASH="$(grep '^BASIC_PASSWORD=' .secrets | cut -d= -f2- | xargs -r docker exec sih-ia-caddy-1 caddy hash-password --plaintext)"
SITIO_ACTUAL="$(grep '^SITIO=' /opt/sih/.env | cut -d= -f2-)"

docker exec sih-ia-caddy-1 cat /etc/caddy/Caddyfile | awk '/^# --- Tum/{exit} {print}' > /tmp/tum-caddy.new
cat >> /tmp/tum-caddy.new <<EOF
# --- Tum ------------------------------------------------------------------
tum.159.54.142.97.sslip.io {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "DENY"
		Referrer-Policy "strict-origin-when-cross-origin"
		Permissions-Policy "geolocation=(), microphone=(), camera=()"
		Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
	}
	@api path /api/*
	handle @api {
		reverse_proxy tum-app:8080
	}
	handle {
		basic_auth {
			tum ${HASH}
		}
		reverse_proxy tum-app:8080
	}
	log {
		output stdout
		format console
	}
}
EOF

docker run --rm -e "SITIO=${SITIO_ACTUAL}" \
  -v /tmp/tum-caddy.new:/etc/caddy/Caddyfile:ro \
  caddy:2-alpine caddy adapt --config /etc/caddy/Caddyfile --adapter caddyfile \
  > /tmp/tum-caddy.json

docker run --rm \
  -v /tmp/tum-caddy.json:/etc/caddy/config.json:ro \
  caddy:2-alpine caddy validate --config /etc/caddy/config.json >/dev/null

cp -a /opt/sih/Caddyfile "/opt/sih/Caddyfile.bak-$(date +%Y%m%d-%H%M)"
cat /tmp/tum-caddy.new > /opt/sih/Caddyfile

docker cp /tmp/tum-caddy.json sih-ia-caddy-1:/tmp/tum-caddy.json
docker exec sih-ia-caddy-1 wget -q -O /dev/null \
  --header='Content-Type: application/json' \
  --post-file=/tmp/tum-caddy.json \
  http://127.0.0.1:2019/load

echo "Caddy recargado con SIH, SIRVE y Tum"
