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
- Las credenciales del administrador están en `/opt/tum/credenciales.txt` (modo `600`).

## Archivos que viven en el servidor

Solo lo necesario para operar:

```text
/opt/tum/
├── .env                 configuración y secretos (600)
├── .secrets             credenciales de administración (600)
├── credenciales.txt     acceso del administrador (600)
├── docker-compose.yml
├── backup-tum.sh        respaldo diario
├── restore-tum-test.sh  prueba semanal de restauración
├── check-backups.sh     guardia de respaldos
├── monitor-tum.sh       vigilancia cada 5 minutos
├── monitor.log
├── monitor.state
└── respaldos/
```

Los scripts `change-admin-email.sh`, `reset-admin-password.sh` y `update-caddy.sh` viven en el
repositorio; se suben solo cuando se van a usar y se retiran después. No son parte de la
aplicación ni del despliegue automático.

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
`copy-mail-config.sh` y no se imprime en pantalla. Las notificaciones de asignación,
mención, comentario y cambio de estado se envían según las preferencias de cada usuario.
Los adjuntos se guardan en `/opt/tum/adjuntos` (montado en `/app/attachments`) y se incluyen
en el respaldo diario como `TUM-adjuntos-*.tgz`.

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

## CI/CD

Workflows en `.github/workflows/`:

- `ci.yml`: frontend, backend, QA de migraciones en PostgreSQL 17.
- `release.yml`: imagen GHCR + JAR y llama a CD.
- `cd.yml`: despliegue SSH, `docker compose pull/up` y verificación de `/api/version`.
- `guardia-respaldos.yml`: comprueba el último respaldo con `check-backups.sh`.
- `.github/dependabot.yml`: actualizaciones semanales.

Secretos del repositorio:

- `SSH_KEY` (clave privada)
- `SSH_HOST`
- `SSH_USER`

## Respaldo y monitoreo

Cron instalado en el servidor:

```text
15 2 * * *   respaldo diario de TUM, retención 14 días
30 2 * * 0   prueba de restauración semanal desde el bucket
*/5 * * * *  vigilancia de salud y sitio público
```

- Respaldos locales: `/opt/tum/respaldos/`, retención **14 días**.
- Copia fuera del servidor: bucket OCI `sirve-sih-respaldos`, prefijo **`tum/base/`**, retención **30 días**.
- La autenticación del bucket usa la identidad de la instancia (`instance_principal`); no hay claves en disco.
- La guardia comprueba que el respaldo local exista, sea legible y **también esté en el bucket**.
- Logs: `/opt/tum/respaldos/backup.log`, `restore-test.log` y `/opt/tum/monitor.log`.
- El monitor reinicia Tum tras 3 fallos consecutivos.
- El monitor envía correo al administrador al primer fallo, al recuperarse, al reiniciar y si el disco supera el 85 %.
- **Uptime Tum** en GitHub comprueba cada 15 minutos el health público desde fuera del servidor; si falla, GitHub notifica al propietario del repositorio.
- El contenedor tiene healthcheck contra `/api/health`.

## Restaurar desde el bucket

Si el servidor se perdió, el respaldo está en OCI:

```bash
OCI=/home/ubuntu/oci-venv/bin/oci
$OCI os object get --auth instance_principal --region mx-queretaro-1 \
  --bucket-name sirve-sih-respaldos \
  --name tum/base/TUM-20261129-210002.dump \
  --file /tmp/TUM-restaurar.dump
```

Después se copia a un servidor nuevo y se restaura en una base temporal con
`restore-tum-test.sh`.

## Seguridad de acceso

- Login limitado a 10 solicitudes por minuto por IP y ruta.
- Recuperación: 5 por minuto.
- Invitaciones: 10 por minuto.
- Tras 5 intentos fallidos, el correo/IP queda bloqueado 15 minutos.
- El registro público está cerrado.
- Los tokens de servicio CRM se crean solo desde Ajustes del espacio (propietario), se guardan como hash SHA-256, caducan a los 90 días por defecto, se revocan de inmediato y solo pueden usar rutas `/api/crm`; su uso queda en la tabla `crm_service_token_audit`.
- La sesión usa un JWT de acceso y un refresh token de 30 días; al cerrar sesión se revocan ambos.
- Las contraseñas nuevas requieren 10 caracteres, letra y número.
- El cambio de contraseña está en el botón de llave del pie de la barra lateral.

El correo del administrador se cambia con el script del repositorio:

```powershell
scp -i $env:USERPROFILE\.ssh\sih_oracle_ed25519 deploy\change-admin-email.sh ubuntu@159.54.142.97:/opt/tum/
ssh -i $env:USERPROFILE\.ssh\sih_oracle_ed25519 ubuntu@159.54.142.97 "cd /opt/tum && ./change-admin-email.sh correo@dominio.com && rm -f change-admin-email.sh"
```

No ejecutes `docker compose down -v` en el proyecto del SIH: borraría también la base de Tum.
