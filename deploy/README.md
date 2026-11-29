# Despliegue de Tum en el servidor compartido

Servidor: `159.54.142.97`  
Dominio: `https://tum.159.54.142.97.sslip.io`  
Modo: **staging pÃºblico con registro cerrado**. Se entra directamente al login de Tum,
como en SIH y SIRVE.

## Arquitectura

```text
Caddy :80/:443
  â”œâ”€â”€ SIH
  â”œâ”€â”€ SIRVE
  â””â”€â”€ tum.159.54.142.97.sslip.io
        â””â”€â”€ tum-app :8080
              â””â”€â”€ sih-ia-db-1 / base TUM / esquema tum
```

No se crea otro PostgreSQL ni otro proxy. Tum reutiliza el contenedor de base del SIH con una base separada y se conecta a la red `sih-ia_default`.

## Archivos

- `Dockerfile`: JRE 21 + jar + frontend compilado.
- `docker-compose.yml`: contenedor `tum-app`, red externa del SIH, lÃ­mite de 300 MB.
- `.env.example`: variables que deben copiarse a `/opt/tum/.env`.

## ConstrucciÃ³n local

La imagen se construye en GitHub Actions al publicar un tag `v*`. Para construirla a mano:

```powershell
docker build -t tum:local .
```

## PublicaciÃ³n

```powershell
git tag -a v0.1.0 -m "Primera versiÃ³n desplegable"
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

- El **registro pÃºblico estÃ¡ cerrado**: las cuentas nuevas entran por invitaciÃ³n.
- Los enlaces de recuperaciÃ³n no se devuelven en la API porque todavÃ­a no hay SMTP.
- Las credenciales del administrador estÃ¡n en `/opt/tum/credenciales.txt` (modo `600`).

## Archivos que viven en el servidor

Solo lo necesario para operar:

```text
/opt/tum/
â”œâ”€â”€ .env                 configuraciÃ³n y secretos (600)
â”œâ”€â”€ .secrets             credenciales de administraciÃ³n (600)
â”œâ”€â”€ credenciales.txt     acceso del administrador (600)
â”œâ”€â”€ docker-compose.yml
â”œâ”€â”€ backup-tum.sh        respaldo diario
â”œâ”€â”€ restore-tum-test.sh  prueba semanal de restauraciÃ³n
â”œâ”€â”€ check-backups.sh     guardia de respaldos
â”œâ”€â”€ monitor-tum.sh       vigilancia cada 5 minutos
â”œâ”€â”€ monitor.log
â”œâ”€â”€ monitor.state
â””â”€â”€ respaldos/
```

Los scripts `change-admin-email.sh`, `reset-admin-password.sh` y `update-caddy.sh` viven en el
repositorio; se suben solo cuando se van a usar y se retiran despuÃ©s. No son parte de la
aplicaciÃ³n ni del despliegue automÃ¡tico.

## Caddy

`update-caddy.sh` reconstruye el bloque de Tum tomando como base SIH + SIRVE desde el
contenedor y recarga Caddy por su API administrativa, sin recrear el contenedor.

No uses `docker cp` sobre `/etc/caddy/Caddyfile`: el archivo estÃ¡ montado como `:ro` y Docker
falla con `device or resource busy`.

## Datos iniciales

El despliegue arranca con `SEED_DEMO=false`. No crea usuarios ni proyectos de demostraciÃ³n.
El espacio `estudio-norte` y el administrador se crean una sola vez; las credenciales quedan en
`/opt/tum/credenciales.txt` con permisos `600`.

## Correo

Tum usa el mismo SMTP que el SIH. La configuraciÃ³n se copia desde `/opt/sih/.env` con
`copy-mail-config.sh` y no se imprime en pantalla.

El correo real estÃ¡ activo: invitaciones y recuperaciÃ³n de contraseÃ±a envÃ­an un mensaje.
La API no devuelve enlaces de desarrollo (`APP_MAIL_EXPOSE_LINKS=false`).

## OperaciÃ³n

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
- `cd.yml`: despliegue SSH, `docker compose pull/up` y verificaciÃ³n de `/api/version`.
- `guardia-respaldos.yml`: comprueba el Ãºltimo respaldo con `check-backups.sh`.
- `.github/dependabot.yml`: actualizaciones semanales.

Secretos del repositorio:

- `SSH_KEY` (clave privada)
- `SSH_HOST`
- `SSH_USER`

## Respaldo y monitoreo

Cron instalado en el servidor:

```text
15 2 * * *   respaldo diario de TUM, retenciÃ³n 14 dÃ­as
30 2 * * 0   prueba de restauraciÃ³n semanal en base temporal
*/5 * * * *  vigilancia de salud y sitio pÃºblico
```

- Respaldos locales: `/opt/tum/respaldos/`, retenciÃ³n **14 dÃ­as**.
- Copia fuera del servidor: bucket OCI `sirve-sih-respaldos`, prefijo **`tum/base/`**, retenciÃ³n **30 dÃ­as**.
- La autenticaciÃ³n del bucket usa la identidad de la instancia (`instance_principal`); no hay claves en disco.
- La guardia comprueba que el respaldo local exista, sea legible y **tambiÃ©n estÃ© en el bucket**.
- Logs: `/opt/tum/respaldos/backup.log`, `restore-test.log` y `/opt/tum/monitor.log`.
- El monitor reinicia Tum tras 3 fallos consecutivos.
- El contenedor tiene healthcheck contra `/api/health`.

## Restaurar desde el bucket

Si el servidor se perdiÃ³, el respaldo estÃ¡ en OCI:

```bash
OCI=/home/ubuntu/oci-venv/bin/oci
$OCI os object get --auth instance_principal --region mx-queretaro-1 \
  --bucket-name sirve-sih-respaldos \
  --name tum/base/TUM-20261129-210002.dump \
  --file /tmp/TUM-restaurar.dump
```

DespuÃ©s se copia a un servidor nuevo y se restaura en una base temporal con
`restore-tum-test.sh`.

## Seguridad de acceso

- Login limitado a 10 solicitudes por minuto por IP y ruta.
- RecuperaciÃ³n: 5 por minuto.
- Invitaciones: 10 por minuto.
- Tras 5 intentos fallidos, el correo/IP queda bloqueado 15 minutos.
- El registro pÃºblico estÃ¡ cerrado.

El correo del administrador se cambia con el script del repositorio:

```powershell
scp -i $env:USERPROFILE\.ssh\sih_oracle_ed25519 deploy\change-admin-email.sh ubuntu@159.54.142.97:/opt/tum/
ssh -i $env:USERPROFILE\.ssh\sih_oracle_ed25519 ubuntu@159.54.142.97 "cd /opt/tum && ./change-admin-email.sh correo@dominio.com && rm -f change-admin-email.sh"
```

No ejecutes `docker compose down -v` en el proyecto del SIH: borrarÃ­a tambiÃ©n la base de Tum.

