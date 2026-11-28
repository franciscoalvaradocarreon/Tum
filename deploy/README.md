# Despliegue de Tum en el servidor compartido

Servidor: `159.54.142.97`  
Dominio: `https://tum.159.54.142.97.sslip.io`  
Modo: **staging público con registro cerrado**. Se entra directamente al login de Tum,
como en SIH y SIRVE.

## Arquitectura

```text
Caddy :80/:443
  ├── SIH
  ├── SIRVE
  └── tum.159.54.142.97.sslip.io
        └── tum-app :8080
              └── sih-ia-db-1 / base TUM / esquema tum
```

No se crea otro PostgreSQL ni otro proxy. Tum reutiliza el contenedor de base del SIH con una base separada y se conecta a la red `sih-ia_default`.

## Archivos

- `Dockerfile`: JRE 21 + jar + frontend compilado.
- `docker-compose.yml`: contenedor `tum-app`, red externa del SIH, límite de 300 MB.
- `.env.example`: variables que deben copiarse a `/opt/tum/.env`.

## Construcción local

La imagen se construye en GitHub Actions al publicar un tag `v*`. Para construirla a mano:

```powershell
docker build -t tum:local .
```

## Publicación

```powershell
git tag -a v0.1.0 -m "Primera versión desplegable"
git push origin v0.1.0
```

El workflow `Release` construye la imagen para `linux/amd64` y la publica en GHCR.
En el servidor:

```bash
cd /opt/tum
docker compose pull
docker compose up -d
```

`/opt/tum` solo necesita `docker-compose.yml` y `.env` si se usa la imagen de GHCR.

## Acceso

No hay basic auth. Se llega directo a la pantalla de login de Tum.

- El **registro público está cerrado**: las cuentas nuevas entran por invitación.
- Los enlaces de recuperación no se devuelven en la API porque todavía no hay SMTP.
- Las credenciales del administrador están en `/opt/tum/credenciales.txt` (modo `600`).

## Caddy

`update-caddy.sh` reconstruye el bloque de Tum tomando como base SIH + SIRVE desde el
contenedor y recarga Caddy por su API administrativa, sin recrear el contenedor.

No uses `docker cp` sobre `/etc/caddy/Caddyfile`: el archivo está montado como `:ro` y Docker
falla con `device or resource busy`.

## Datos iniciales

El despliegue arranca con `SEED_DEMO=false`. No crea usuarios ni proyectos de demostración.
El espacio `estudio-norte` y el administrador se crean una sola vez; las credenciales quedan en
`/opt/tum/credenciales.txt` con permisos `600`.

## Correo

Tum usa el mismo SMTP que el SIH. La configuración se copia desde `/opt/sih/.env` con
`copy-mail-config.sh` y no se imprime en pantalla.

El correo real está activo: invitaciones y recuperación de contraseña envían un mensaje.
La API no devuelve enlaces de desarrollo (`APP_MAIL_EXPOSE_LINKS=false`).

## Operación

```bash
# estado
cd /opt/tum && docker compose ps

# registros
docker logs -f tum-app

# reiniciar
cd /opt/tum && docker compose restart app

# actualizar imagen
cd /opt/tum && docker compose pull && docker compose up -d
```

## Respaldo de la base TUM

```bash
docker exec -e PGPASSWORD="$(grep '^DATABASE_PASSWORD=' /opt/tum/.env | cut -d= -f2-)" \
  sih-ia-db-1 pg_dump -U tum_app -d TUM -Fc > /opt/tum/TUM-$(date +%Y%m%d-%H%M).dump
```

No ejecutes `docker compose down -v` en el proyecto del SIH: borraría también la base de Tum.
