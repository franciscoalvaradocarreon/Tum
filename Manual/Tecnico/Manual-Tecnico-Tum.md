---
title: Manual técnico de TUM
aliases:
  - Manual técnico Tum
  - Documentación de ingeniería Tum
tags:
  - tum
  - tecnico
  - arquitectura
  - operaciones
---

# Manual técnico de TUM

> [!info] Alcance
> Documentación de ingeniería basada en el código, esquemas Flyway, configuraciones de Spring Boot, Docker, workflows de GitHub Actions y scripts de operación incluidos en el repositorio. Lo que no puede verificarse en esos artefactos se marca como **`[PENDIENTE DE DOCUMENTAR]`**.
>
> Este documento está pensado para desarrolladores, ingenieros DevOps y soporte técnico.

## Contenido

1. [Visión general y arquitectura](#1-visión-general-y-arquitectura)
2. [Requisitos e instalación local](#2-requisitos-e-instalación-local)
3. [Modelo de datos](#3-modelo-de-datos)
4. [Documentación de API y lógica de negocio](#4-documentación-de-api-y-lógica-de-negocio)
5. [Despliegue y mantenimiento](#5-despliegue-y-mantenimiento)

---

# 1. Visión general y arquitectura

## 1.1 Propósito técnico del sistema

TUM es una aplicación web multiusuario para planificación y seguimiento de proyectos. Su núcleo funcional cubre:

- espacios de trabajo, proyectos y membresías;
- sprints, tablero Scrum/Kanban y backlog;
- jerarquía de incidencias, dependencias, comentarios, adjuntos e historial;
- planificación temporal con fechas y Gantt;
- chat general y mensajes directos;
- tickets de soporte con SLA, categorías, agentes, satisfacción y reportes;
- notificaciones, búsqueda global y preferencias de correo;
- autenticación con JWT, refresh tokens rotativos y MFA TOTP.

TUM es un **monolito modular**:

- el frontend es una SPA React/TypeScript construida con Vite;
- el backend es una aplicación Spring Boot que expone una API REST y sirve el frontend compilado en producción;
- PostgreSQL es la fuente de verdad;
- Flyway administra el esquema;
- la sincronización entre clientes se apoya en SSE con sondeo de respaldo.

## 1.2 Stack tecnológico

| Capa | Tecnología | Versión / referencia |
|---|---|---|
| Frontend | React | `^19.3.1` |
| Frontend | TypeScript | `^7.0.2` |
| Frontend | Vite | `^8.4.0` |
| Frontend | Playwright | `^1.65.1` |
| Backend | Java | 21 |
| Backend | Spring Boot | 3.5.16 |
| Backend | Spring Security / JPA / Validation | Starters de Spring Boot 3.5.16 |
| Backend | JJWT | 0.13.0 |
| Migraciones | Flyway | Incluida por Spring Boot; PostgreSQL soportado |
| Base de datos | PostgreSQL | 17 en local y CI; 17-alpine en el servicio compartido |
| Build backend | Maven | 3.9 en Dockerfile; 3.9.16 usado en el entorno documentado |
| Build frontend | Node | `>=20.19`; Docker usa Node 22 Alpine |
| Producción | Docker + GHCR | Imagen `ghcr.io/franciscoalvaradocarreon/tum` |
| Proxy | Caddy | Instancia compartida del servidor |
| Correo | SMTP | Configuración externa inyectada por entorno |

## 1.3 Diagrama de arquitectura

```mermaid
flowchart LR
    U[Usuario / navegador] -->|HTTPS| C[Caddy\nproxy compartido]
    C -->|SPA y API| A[tum-app\nSpring Boot 3.5 / Java 21]
    A -->|JDBC / Flyway| DB[(PostgreSQL 17\nbase TUM\nschema tum)]
    A -->|SSE / HTTP| U
    A -->|SMTP| MAIL[Servidor SMTP]
    A -->|escaneo opcional| AV[ClamAV]
    A -->|adjuntos| VOL[(Volumen\n/opt/tum/adjuntos)]
    A -->|imagen| GHCR[(GHCR)]
    A -->|respaldo| OCI[(Bucket OCI\nsirve-sih-respaldos)]
```

### Flujo de despliegue

```mermaid
flowchart LR
    DEV[Push / tag v*] --> CI[CI: build, tests, QA de esquema]
    DEV --> E2E[E2E: Playwright]
    TAG[Tag v*] --> REL[Release: imagen GHCR + JAR]
    REL --> CD[CD: SSH + docker compose]
    CD --> PROD[tum-app en producción]
    PROD --> VER[GET /api/version]
    PROD --> HEALTH[GET /api/health]
```

## 1.4 Estructura de directorios principal

```text
Tum/
├── BackendJava/
│   ├── src/main/java/com/tum/
│   │   ├── attachment/       adjuntos de tareas
│   │   ├── auth/             login, JWT, refresh, MFA
│   │   ├── chat/             chat general y directo
│   │   ├── common/           ApiException y manejo común
│   │   ├── config/           seguridad, CORS, configuración
│   │   ├── csv/              exportación/importación
│   │   ├── customfield/      campos personalizados
│   │   ├── events/           SSE y eventos de espacio
│   │   ├── filter/           filtros guardados
│   │   ├── invitation/       invitaciones
│   │   ├── issue/            incidencias, enlaces, comentarios
│   │   ├── notification/     notificaciones y preferencias
│   │   ├── project/          proyectos, estados, miembros, versiones
│   │   ├── ratelimit/        limitador por usuario/IP
│   │   ├── reset/            recuperación de contraseña
│   │   ├── retention/        retención de adjuntos
│   │   ├── seed/             datos de demostración
│   │   ├── snapshot/         DTOs y bootstrap
│   │   ├── sprint/           ciclos de sprint
│   │   ├── ticket/           tickets, categorías, SLA y reportes
│   │   ├── user/             usuarios
│   │   └── workspace/        espacios y membresías
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   ├── application-local.yml
│   │   └── db/migration/     V1 … V38
│   └── src/test/java/com/tum/ ApiIntegrationTest
├── FrontendReact/
│   ├── e2e/tum.spec.ts
│   ├── src/components/
│   ├── src/lib/
│   ├── src/store/
│   ├── src/styles/
│   ├── playwright.config.ts
│   └── package.json
├── deploy/
│   ├── docker-compose.yml
│   ├── .env.example
│   ├── backup-tum.sh
│   ├── restore-tum-test.sh
│   ├── check-backups.sh
│   ├── monitor-tum.sh
│   └── README.md
├── database/                 scripts de esquema/demo
├── docs/
├── Manual/
│   ├── Usuario/
│   └── Tecnico/
├── Dockerfile
├── .github/workflows/
└── README.md
```

## 1.5 Componentes de ejecución

| Componente | Responsabilidad |
|---|---|
| **React SPA** | Renderiza vistas, mantiene estado de sesión y consume `/api`. |
| **Spring Boot** | Autenticación, reglas de negocio, persistencia, SSE, correo y archivos. |
| **PostgreSQL** | Persistencia relacional y esquema versionado con Flyway. |
| **Flyway** | Aplica migraciones inmutables al arrancar. |
| **Caddy** | Termina TLS y enruta el dominio de Tum. |
| **SMTP** | Invitaciones, recuperación y notificaciones. |
| **ClamAV** | Escaneo opcional de adjuntos. |
| **GHCR** | Registro de imágenes Docker. |
| **OCI Object Storage** | Copia externa de respaldos. |

---

# 2. Requisitos e instalación local

## 2.1 Requisitos

### Software mínimo

| Requisito | Versión / nota |
|---|---|
| Node.js | `>=20.19`; el Dockerfile usa Node 22 Alpine. |
| npm | Incluido con Node; usar `npm ci` para reproducibilidad. |
| Java | 21. |
| Maven | Compatible con Spring Boot 3.5.16; el entorno documentado usa 3.9.16. |
| PostgreSQL | 17 en local y CI. |
| Docker | Solo si se ejecuta la imagen o se reproduce el entorno del servidor. |
| Navegador | Chromium/Firefox/WebKit modernos; Playwright usa Chromium en CI. |

### Dependencias Java relevantes

```xml
<parent>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-parent</artifactId>
  <version>3.5.16</version>
</parent>
<properties>
  <java.version>21</java.version>
  <jjwt.version>0.13.0</jjwt.version>
</properties>
```

El backend incluye:

- `spring-boot-starter-web`;
- `spring-boot-starter-data-jpa`;
- `spring-boot-starter-validation`;
- `spring-boot-starter-security`;
- `spring-boot-starter-mail`;
- `flyway-core` y `flyway-database-postgresql`;
- driver PostgreSQL;
- JJWT API/impl/Jackson.

### Dependencias frontend relevantes

```json
{
  "react": "^19.3.1",
  "react-dom": "^19.3.1",
  "vite": "^8.4.0",
  "typescript": "^7.0.2",
  "@playwright/test": "^1.65.1"
}
```

### Base de datos local

La configuración por defecto de `application.yml` apunta a:

```text
jdbc:postgresql://127.0.0.1:5433/tum
```

El entorno de desarrollo de este repositorio puede sobreescribirla mediante `BackendJava/config/tum.properties`:

```properties
# Ejemplo de ubicación; no versionar secretos
spring.datasource.url=jdbc:postgresql://127.0.0.1:5432/TUM?currentSchema=tum
spring.datasource.username=User_app
spring.datasource.password=***
```

> [!warning] No confundir
> El valor por defecto de `application.yml` (puerto 5433, base `tum`) no es necesariamente el mismo que usa el entorno local documentado (puerto 5432, base `TUM`, esquema `tum`). Verifica el archivo de configuración activo.

## 2.2 Variables de entorno

### Variables de aplicación

| Variable | Descripción | Ejemplo / formato | ¿Obligatoria? |
|---|---|---|---|
| `PORT` | Puerto HTTP del backend | `4000` local / `8080` contenedor | No; default `4000`. |
| `SPRING_PROFILES_ACTIVE` | Perfil de Spring | `local`, `prod` | No; default `local`. |
| `DATABASE_URL` | JDBC URL | `jdbc:postgresql://host:5432/TUM?currentSchema=tum` | No; hay default. En producción sí se define. |
| `DATABASE_USERNAME` | Usuario de base de datos | `tum_app` | No; default `tum`. |
| `DATABASE_PASSWORD` | Contraseña de base de datos | Secreto | No por default, pero necesaria para una BD protegida. |
| `DATABASE_SCHEMA` | Esquema por defecto | `tum` | No; default `public`. |
| `JWT_SECRET` | Clave HMAC del JWT | Cadena de al menos 32 caracteres | No por default; **obligatoria en producción**. |
| `JWT_TTL_HOURS` | Vida del access token | `12` | No; default `12`. |
| `REFRESH_TOKEN_TTL_DAYS` | Vida del refresh token | `30` | No; default `30`. |
| `CORS_ORIGIN` | Orígenes permitidos, separados por coma | `https://tum.example.com` | No; default local. |
| `APP_FRONTEND_URL` | URL usada en enlaces de correo | `https://tum.example.com` | No; default local. |
| `SEED_DEMO` | Carga datos de demostración | `true` / `false` | No; default `true`. |
| `DEMO_PASSWORD` | Contraseña de usuarios demo | Secreto local | No; default `tum2026`. |
| `ATTACHMENTS_DIR` | Directorio de adjuntos | `/app/attachments` | No; default `./adjuntos`. |
| `ATTACHMENT_MAX_BYTES` | Tamaño máximo por archivo | `10485760` (10 MB) | No; default 10 MB. |
| `MAIL_TIMEOUT_MS` | Timeout SMTP | `5000` | No. |
| `MAIL_FROM` | Remitente de correo | `no-reply@tum.app` | No; default. |
| `MALWARE_CLAMAV_ENABLED` | Activa escaneo ClamAV | `true` / `false` | No; default `false`. |
| `CLAMAV_HOST` | Host de ClamAV | `127.0.0.1` | No. |
| `CLAMAV_PORT` | Puerto de ClamAV | `3310` | No. |
| `CLAMAV_TIMEOUT_SECONDS` | Timeout de escaneo | `10` | No. |
| `RATE_LIMIT_ENABLED` | Activa limitador | `true` / `false` | No; default `true`. |
| `RATE_LIMIT_GENERAL_PER_MINUTE` | Límite general | `600` | No. |
| `RATE_LIMIT_WRITE_PER_MINUTE` | Límite de escritura | `120` | No. |
| `RATE_LIMIT_UPLOAD_PER_MINUTE` | Límite de subida | `30` | No. |
| `TZ` | Zona horaria del contenedor | `America/Mexico_City` | No; el Dockerfile define este valor. |
| `APP_VERSION` | Versión inyectada por build | `v0.1.88` | No; default `dev`. |
| `GIT_COMMIT` | Commit inyectado por build | SHA | No; default `desconocido`. |
| `BUILD_DATE` | Fecha inyectada por build | Texto UTC | No; default `desconocido`. |

### Variables SMTP

| Variable | Descripción | Ejemplo | ¿Obligatoria? |
|---|---|---|---|
| `SPRING_MAIL_HOST` | Servidor SMTP | `smtp.example.com` | Sí, para correo real. |
| `SPRING_MAIL_PORT` | Puerto SMTP | `587` | Sí, para correo real. |
| `SPRING_MAIL_USERNAME` | Usuario SMTP | Secreto | Depende del servidor. |
| `SPRING_MAIL_PASSWORD` | Contraseña SMTP | Secreto | Depende del servidor. |
| `SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH` | Autenticación SMTP | `true` | No. |
| `SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE` | STARTTLS | `true` | No. |

### Variables de despliegue (Docker/Compose)

| Variable | Descripción | Ejemplo | ¿Obligatoria? |
|---|---|---|---|
| `IMAGEN_APP` | Imagen que usa `docker compose` | `ghcr.io/.../tum:v0.1.88` | No; default `latest`. |
| `APP_REGISTRATION_OPEN` | Bandera de registro en el entorno desplegado | `false` | Definida en `.env.example`; su enforcement en la versión actual es **`[PENDIENTE DE DOCUMENTAR]`**. |
| `APP_MAIL_EXPOSE_LINKS` | Expone enlaces de recuperación en la API | `false` en producción | No; controla `app.mail.expose-links`. |

> [!important] Secretos
> `JWT_SECRET`, `DATABASE_PASSWORD`, `SPRING_MAIL_PASSWORD` y cualquier credencial de administrador no deben versionarse. En producción se leen desde `/opt/tum/.env` con permisos restringidos.

## 2.3 Levantar el backend en local

1. Verifica que PostgreSQL 17 esté en ejecución.
2. Crea el esquema si es la primera vez, siguiendo `README.md` y el script de `database/`.
3. Entra a `BackendJava`.
4. Ejecuta:

```bash
mvn spring-boot:run
```

El backend queda en:

```text
http://127.0.0.1:4000
```

Comprueba:

```bash
curl -fsS http://127.0.0.1:4000/api/health
```

Respuesta esperada:

```json
{"status":"ok"}
```

> [!warning] Base de datos
> Si Flyway falla, el backend no arranca. Revisa `DATABASE_URL`, usuario, contraseña, esquema y el historial de migraciones antes de reintentar.

## 2.4 Levantar el frontend en local

1. Entra a `FrontendReact`.
2. Instala dependencias reproducibles:

```bash
npm ci
```

3. Arranca Vite:

```bash
npm run dev
```

4. Abre:

```text
http://127.0.0.1:5180
```

Vite redirige `/api` al backend en `http://127.0.0.1:4000`.

## 2.5 Build de producción

### Backend

```bash
cd BackendJava
mvn -DskipTests package
java -jar target/tum-api-0.1.0.jar
```

### Frontend

```bash
cd FrontendReact
npm run build
```

`npm run build` ejecuta primero `tsc --noEmit` y luego `vite build`.

### Imagen completa

```bash
docker build -t tum:local .
```

El Dockerfile:

1. compila el frontend con Node 22;
2. compila el backend con Maven y Java 21;
3. copia el JAR y los estáticos a una imagen JRE 21 Alpine;
4. ejecuta como usuario `tum` (UID 1001);
5. aplica límites de memoria y `ExitOnOutOfMemoryError`;
6. expone el puerto `8080`.

## 2.6 Pruebas

### Backend

```bash
cd BackendJava
mvn test
```

Cubre autenticación, refresh tokens, roles, proyectos, jerarquía, enlaces, historial, columnas, WIP, versiones, componentes, transiciones, campos, CSV, dependencias, tareas recurrentes, notificaciones, adjuntos, MFA, rate limiting y seguridad.

### Frontend/E2E

```bash
cd FrontendReact
npx playwright test
```

Configuración relevante:

- `fullyParallel: false`;
- `workers: 1`;
- reintento en CI: `1`;
- traza en fallo;
- Chromium como proyecto por defecto.

### QA de esquema

El workflow de CI aplica las migraciones Flyway contra PostgreSQL 17 en un esquema limpio. La validación es una condición de merge.

---

# 3. Modelo de datos

## 3.1 Diagrama entidad-relación principal

```mermaid
erDiagram
    USERS ||--o{ WORKSPACE_MEMBERS : pertenece
    WORKSPACES ||--o{ WORKSPACE_MEMBERS : contiene
    WORKSPACES ||--o{ PROJECTS : agrupa
    PROJECTS ||--o{ PROJECT_MEMBERS : tiene
    USERS ||--o{ PROJECT_MEMBERS : participa
    PROJECTS ||--o{ SPRINTS : planifica
    PROJECTS ||--o{ PROJECT_STATUSES : configura
    PROJECTS ||--o{ ISSUES : contiene
    SPRINTS ||--o{ ISSUES : agrupa
    ISSUES ||--o{ COMMENTS : recibe
    ISSUES ||--o{ ATTACHMENTS : tiene
    ISSUES ||--o{ ISSUE_LINKS : origen
    ISSUES ||--o{ ISSUE_LINKS : destino
    ISSUES ||--o{ ISSUE_HISTORY : audita
    WORKSPACES ||--o{ TICKETS : recibe
    TICKETS ||--o{ TICKET_COMMENTS : recibe
    TICKETS ||--o{ TICKET_ATTACHMENTS : tiene
    TICKETS ||--o{ TICKET_HISTORY : audita
    WORKSPACES ||--o{ CHAT_MESSAGES : contiene
    USERS ||--o{ CHAT_MESSAGES : envía
    USERS ||--o{ REFRESH_TOKENS : posee
```

> El diagrama muestra las relaciones principales; las tablas de catálogo y configuración (`project_versions`, `project_components`, `project_issue_types`, `project_custom_fields`, `ticket_categories`, etc.) se omiten para mantener legibilidad.

## 3.2 Migraciones Flyway

El esquema se versiona en `BackendJava/src/main/resources/db/migration`.

| Versión | Cambio principal |
|---|---|
| V1 | Esquema inicial. |
| V2 | Un solo sprint activo. |
| V3–V9 | Miembros, fase uno, columnas, planificación, transiciones, cuentas, sesiones. |
| V10–V18 | Preferencias, adjuntos, comentarios editables, archivo de notificaciones, campos, ranking, filtros, privacidad, recurrencia. |
| V19–V22 | Intentos de login distribuidos, MFA, rate limits, fechas de planificación. |
| V23–V26 | Chat, adjuntos de chat, retención, lecturas de chat. |
| V27–V38 | Tickets, adjuntos, historial, notificaciones, SLA pausado, categorías, agentes, reparación de owner, duplicados, respuestas rápidas, satisfacción/etiquetas y estatus Implementada. |

Estado actual del repositorio: **38 migraciones**. La última es `V38__implemented_status.sql`.

## 3.3 Diccionario de datos

### `users`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | UUID | PK. |
| `email` | varchar | Identidad de login; único según esquema. |
| `name` | varchar | Nombre visible. |
| `password_hash` | varchar | Hash BCrypt. |
| `job_role` | varchar | Rol profesional mostrado. |
| `tone` | varchar | Tono visual del avatar. |
| `session_version` | int | Invalida sesiones al cambiar contraseña/seguridad. |
| `mfa_enabled` | boolean | Activa desafío MFA. |
| `mfa_secret` | varchar | Secreto TOTP almacenado en la tabla. **`[PENDIENTE DE DOCUMENTAR]`** el mecanismo exacto de protección en reposo. |

### `workspaces` y `workspace_members`

| Tabla | Columnas clave | Propósito |
|---|---|---|
| `workspaces` | `id`, `name`, `slug`, `ticket_counter` | Contenedor de proyectos, chat y tickets. `ticket_counter` genera claves `TCK-*`. |
| `workspace_members` | `workspace_id`, `user_id`, `role`, `support_agent` | Membresía y permiso de agente de soporte. |

Roles observados: `owner`, `member`. El permiso `support_agent` es independiente del rol y habilita ver todos los tickets.

### `projects`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | UUID | PK. |
| `workspace_id` | UUID | FK al espacio. |
| `project_key` | varchar | Prefijo de claves de incidencia. |
| `name`, `description` | varchar | Datos del proyecto. |
| `lead_id` | UUID | Responsable del proyecto. |
| `issue_counter` | int | Secuencia de incidencias. |
| `board_type` | varchar | `scrum` o `kanban`. |
| `private_project` | boolean | Visibilidad restringida a miembros. |
| `archived_at` | timestamptz | Archivo lógico. |

### `project_statuses` y `project_members`

| Tabla | Columnas clave | Propósito |
|---|---|---|
| `project_statuses` | `project_id`, `name`, `legacy_status`, `position`, `wip_limit` | Columnas configurables del tablero. `legacy_status` conecta la columna con el estado funcional. |
| `project_members` | `project_id`, `user_id`, `role` | Roles `manager`, `member`, `commenter`, `viewer`. |

Estados funcionales (`legacy_status`) observados:

```text
backlog, todo, progress, review, done, implemented
```

### `sprints`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | UUID | PK. |
| `project_id` | UUID | FK. |
| `name`, `theme` | varchar | Identificación. |
| `start_date`, `end_date` | timestamptz | Periodo. |
| `state` | varchar | `future`, `active`, `closed`. |
| `committed` | int | Puntos comprometidos. |
| `closed_at` | timestamptz | Fecha de cierre. |

Invariante: el proyecto mantiene como máximo un sprint activo.

### `issues`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | UUID | PK. |
| `project_id`, `sprint_id` | UUID | Pertenencia. |
| `issue_key` | varchar | Clave visible (`ATL-123`). |
| `title`, `description` | texto | Contenido. |
| `type` | varchar | `epic`, `story`, `task`, `bug`, `subtask`. |
| `status` | varchar | Estado funcional. |
| `priority` | varchar | `urgent`, `high`, `medium`, `low`. |
| `assignee_id`, `reporter_id` | UUID | Personas. |
| `points` | int | Estimación. |
| `epic_id`, `parent_id` | UUID | Jerarquía. |
| `column_id` | UUID | Columna del tablero. |
| `start_date`, `due_date` | date | Fechas de planificación (sin hora). |
| `recurrence`, `recurrence_next_at` | varchar/timestamptz | Tareas recurrentes. |
| `rank_position` | bigint | Orden manual. |
| `resolved_at` | timestamptz | Cierre. |

### `issue_links`, `issue_history`, `comments`, `attachments`

| Tabla | Columnas clave | Notas |
|---|---|---|
| `issue_links` | `source_id`, `target_id`, `link_type` | `relates`, `blocks`, `duplicates`; restricción única por origen/destino/tipo. |
| `issue_history` | `issue_id`, `actor_id`, `field`, `old_value`, `new_value` | Auditoría de cambios. |
| `comments` | `issue_id`, `author_id`, `body`, `edited_at` | Comentarios editables. |
| `attachments` | `issue_id`, `comment_id`, `uploaded_by`, `storage_key`, `deleted_at` | Metadatos; el binario vive fuera de la BD. Incluye cola de purga por retención. |

### `tickets`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | UUID | PK. |
| `workspace_id` | UUID | FK. |
| `ticket_key` | varchar | Clave `TCK-*`. |
| `requester_id`, `assignee_id` | UUID | Creador y responsable. |
| `issue_id` | UUID | Tarea vinculada opcional. |
| `category_id` | UUID | Categoría del catálogo. |
| `priority`, `status` | varchar | Prioridad y estado. |
| `sla_minutes` | int | SLA efectivo. |
| `due_at` | timestamptz | Vencimiento calculado. |
| `sla_notified_at`, `sla_warning_at` | timestamptz | Control de avisos sin duplicados. |
| `sla_paused_at`, `sla_paused_minutes` | timestamptz/int | Pausa del SLA. |
| `duplicate_of_id` | UUID | Ticket principal si es duplicado. |
| `satisfaction_rating`, `satisfaction_comment`, `satisfaction_at` | int/text/timestamptz | Encuesta. |
| `tags` | text | Etiquetas separadas por coma. |
| `custom_fields` | text | JSON serializado de campos personalizados. |

Tablas relacionadas:

- `ticket_comments`;
- `ticket_attachments`;
- `ticket_history`;
- `ticket_categories` (`workspace_id`, `parent_id`, `name`, `sla_minutes`, `active`);
- `ticket_canned_responses` (`workspace_id`, `title`, `body`).

### Chat, notificaciones y seguridad

| Tabla | Propósito |
|---|---|
| `chat_messages` | Mensajes generales y directos (`sender_id`, `recipient_id`, `deleted_at`). |
| `chat_attachments` | Adjuntos de mensajes. |
| `chat_reads` | Marca de lectura por usuario y peer; base de no leídos. |
| `notifications` | Bandeja, lectura y archivo. |
| `notification_preferences` | Preferencias por usuario. |
| `refresh_tokens` | Hash del refresh token, expiración y revocación. |
| `login_attempts` | Intentos distribuidos para bloqueo. |
| `mfa_recovery_codes` | Códigos de recuperación. |
| `password_reset_tokens` | Tokens temporales de recuperación. |
| `api_rate_limits` | Ventanas del limitador. |
| `saved_filters` | Filtros compartidos por proyecto. |
| `project_custom_fields`, `issue_custom_values` | Definición y valores de campos personalizados. |

## 3.4 Relaciones e invariantes

- Un usuario puede pertenecer a varios espacios.
- Un espacio tiene miembros con rol `owner` o `member`.
- Un proyecto pertenece a un espacio y tiene miembros con rol de proyecto.
- Un sprint pertenece a un proyecto; solo uno puede estar `active`.
- Una incidencia pertenece a un proyecto y puede tener sprint, épica, padre, columna, versión y componente.
- Una subtarea puede heredar el sprint del padre.
- Un enlace `blocks` no puede crear ciclos.
- Un ticket pertenece a un espacio; su visibilidad es creador, asignado o agente de soporte.
- Un ticket duplicado referencia un ticket principal y queda cerrado.
- La columna final `Implementada` usa el estado funcional `implemented` cuando está configurada con ese tipo.

---

# 4. Documentación de API y lógica de negocio

## 4.1 Convenciones

- Base URL local: `http://127.0.0.1:4000/api`.
- Producción: bajo el dominio de Tum, prefijo `/api`.
- Formato: JSON salvo adjuntos (`multipart/form-data`).
- Autenticación: `Authorization: Bearer <access_token>`.
- Fechas: ISO-8601; las fechas de planificación de tareas son `date` sin hora.
- Errores de negocio: `{"error":"mensaje"}`.

Códigos habituales:

| Código | Significado |
|---|---|
| `200` | Operación correcta. |
| `201` | Recurso creado. |
| `204` | Sin contenido (logout, eliminación). |
| `400` | Validación o regla de negocio. |
| `401` | No autenticado o token inválido. |
| `403` | Sin permiso sobre el recurso. |
| `404` | Recurso inexistente o no visible. |
| `409` | Conflicto (duplicado, correo, etc.). |
| `429` | Límite de peticiones. |
| `500` | Error no controlado. |

## 4.2 Autenticación

### Flujo principal

```mermaid
sequenceDiagram
    participant U as Usuario
    participant SPA as SPA
    participant API as Spring Boot
    participant DB as PostgreSQL

    U->>SPA: correo + contraseña
    SPA->>API: POST /api/auth/login
    API->>DB: verificar password_hash BCrypt
    alt MFA activo
        API-->>SPA: mfaRequired + mfaToken (5 min)
        SPA->>API: POST /api/auth/mfa/login
        API->>DB: validar TOTP / recovery code
        API-->>SPA: accessToken + refreshToken + bootstrap
    else Sin MFA
        API-->>SPA: accessToken + refreshToken + bootstrap
    end
```

### Endpoints de autenticación

| Método | Ruta | Propósito | Auth |
|---|---|---|---|
| `POST` | `/api/auth/register` | Registro de cuenta | Público; el despliegue configura registro cerrado. **`[PENDIENTE DE DOCUMENTAR]`** la política exacta de enforcement. |
| `POST` | `/api/auth/login` | Login | Público. |
| `POST` | `/api/auth/mfa/login` | Verificar desafío MFA | Público con `mfaToken`. |
| `POST` | `/api/auth/refresh` | Rotar refresh token | Público con refresh token. |
| `POST` | `/api/auth/logout` | Revocar sesión | Bearer. |
| `POST` | `/api/auth/forgot-password` | Solicitar recuperación | Público. |
| `POST` | `/api/auth/reset-password` | Consumir token de recuperación | Público. |
| `POST` | `/api/auth/change-password` | Cambiar contraseña | Bearer. |
| `GET` | `/api/auth/mfa` | Estado MFA | Bearer. |
| `POST` | `/api/auth/mfa/setup` | Generar secreto TOTP | Bearer. |
| `POST` | `/api/auth/mfa/enable` | Activar MFA | Bearer. |
| `POST` | `/api/auth/mfa/disable` | Desactivar MFA | Bearer. |

### Ejemplo de login

```bash
curl -sS -X POST http://127.0.0.1:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"lucia@estudionorte.mx","password":"***"}'
```

Respuesta normal:

```json
{
  "token": "eyJ...",
  "refreshToken": "...",
  "data": { "...": "BootstrapDto" },
  "mfaRequired": false,
  "mfaToken": null
}
```

Respuesta con MFA:

```json
{
  "token": null,
  "refreshToken": null,
  "data": null,
  "mfaRequired": true,
  "mfaToken": "eyJ..."
}
```

### JWT

- Algoritmo: HMAC firmado con `JWT_SECRET` (mínimo 32 caracteres recomendado).
- Claims: `sub` (userId), `workspaceId`, `email`, `ver` (sessionVersion), `iat`, `exp`, `jti`.
- Desafío MFA: incluye `purpose=mfa` y expira en 5 minutos.
- `session_version` invalida tokens emitidos antes de un cambio de contraseña o cierre global.
- Refresh token: almacenado como hash, rotativo y revocable.

### Autorización

| Nivel | Regla |
|---|---|
| Workspace | La membresía condiciona el acceso; `owner` administra personas/agentes. |
| Proyecto | `manager` administra; `member` edita; `commenter` comenta; `viewer` solo consulta. |
| Ticket | Visible para creador, asignado y agentes de soporte. |
| Endpoint | `SecurityConfig` exige autenticación salvo rutas públicas de auth, health, version, eventos e invitaciones. |

> [!warning] CSRF
> La API es stateless y usa Bearer; no hay autenticación por cookie de sesión. Las pruebas de seguridad verifican que una petición solo con cookies no modifica datos.

## 4.3 API principal

### Bootstrap y salud

| Método | Ruta | Propósito |
|---|---|---|
| `GET` | `/api/bootstrap` | Devuelve usuario, espacio, proyectos, miembros, sprints, incidencias, enlaces, historial y notificaciones. |
| `GET` | `/api/health` | Health check ligero. |
| `GET` | `/api/version` | Versión, commit, fecha y estado. |
| `GET` | `/api/events` | Stream SSE de eventos del espacio. |

### Proyectos y configuración

| Método | Ruta | Propósito |
|---|---|---|
| `POST` | `/api/projects` | Crear proyecto. |
| `PATCH` | `/api/projects/{projectId}` | Editar proyecto. |
| `POST` | `/api/projects/{projectId}/archive` | Archivar. |
| `POST` | `/api/projects/{projectId}/unarchive` | Restaurar. |
| `POST` | `/api/projects/{projectId}/members` | Añadir miembro. |
| `PATCH` | `/api/projects/{projectId}/members/{userId}` | Cambiar rol. |
| `DELETE` | `/api/projects/{projectId}/members/{userId}` | Quitar miembro. |
| `POST` | `/api/projects/{projectId}/statuses` | Crear columna. |
| `PATCH` | `/api/projects/{projectId}/statuses/{statusId}` | Editar columna. |
| `POST` | `/api/projects/{projectId}/statuses/reorder` | Reordenar columnas. |
| `PUT` | `/api/projects/{projectId}/transitions` | Definir matriz de transiciones. |
| `POST` | `/api/projects/{projectId}/versions` | Crear versión/entrega. |
| `POST` | `/api/projects/{projectId}/components` | Crear componente. |
| `POST` | `/api/projects/{projectId}/issue-types` | Crear tipo de incidencia. |
| `GET/POST` | `/api/projects/{projectId}/custom-fields` | Listar/crear campos personalizados. |
| `GET/POST` | `/api/projects/{projectId}/filters` | Filtros guardados. |

### Sprints e incidencias

| Método | Ruta | Propósito |
|---|---|---|
| `POST` | `/api/sprints` | Crear sprint. |
| `PATCH` | `/api/sprints/{id}` | Editar sprint. |
| `POST` | `/api/sprints/{id}/start` | Iniciar sprint. |
| `POST` | `/api/sprints/{id}/complete` | Completar sprint. |
| `POST` | `/api/issues` | Crear incidencia. |
| `PUT` | `/api/issues/{id}` | Actualizar incidencia. |
| `POST` | `/api/issues/{id}/move` | Mover de columna/sprint. |
| `POST` | `/api/issues/{id}/clone` | Clonar. |
| `DELETE` | `/api/issues/{id}` | Eliminar. |
| `POST` | `/api/issues/{id}/comments` | Comentar. |
| `PUT` | `/api/issues/{id}/comments/{commentId}` | Editar comentario. |
| `DELETE` | `/api/issues/{id}/comments/{commentId}` | Eliminar comentario. |
| `POST` | `/api/issues/{id}/rank` | Reordenar. |
| `POST` | `/api/issues/{issueId}/links` | Crear enlace/dependencia. |
| `DELETE` | `/api/issues/{issueId}/links/{linkId}` | Eliminar enlace. |
| `POST` | `/api/issues/{id}/attachments` | Subir adjunto. |
| `GET` | `/api/issues/{id}/attachments` | Listar adjuntos. |
| `GET` | `/api/issues/{id}/custom-values` | Valores personalizados. |
| `PUT` | `/api/issues/{id}/custom-values` | Guardar valores. |

### Chat

| Método | Ruta | Propósito |
|---|---|---|
| `GET` | `/api/chat` | Mensajes generales o directos. |
| `GET` | `/api/chat/unread` | Contadores de no leídos. |
| `POST` | `/api/chat/read` | Marcar conversación como leída. |
| `POST` | `/api/chat` | Enviar mensaje. |
| `POST` | `/api/chat/messages/{messageId}/attachments` | Adjuntar archivo. |
| `GET` | `/api/chat/attachments/{attachmentId}` | Descargar adjunto. |

### Tickets

| Método | Ruta | Propósito |
|---|---|---|
| `GET` | `/api/tickets` | Listar tickets visibles. |
| `POST` | `/api/tickets` | Crear ticket. |
| `PATCH` | `/api/tickets/{id}` | Actualizar ticket. |
| `POST` | `/api/tickets/{id}/comments` | Comentar. |
| `POST` | `/api/tickets/{id}/attachments` | Adjuntar. |
| `GET` | `/api/tickets/attachments/{attachmentId}` | Descargar. |
| `GET` | `/api/tickets/for-issue/{issueId}` | Tickets vinculados a una tarea. |
| `POST` | `/api/tickets/{id}/merge` | Fusionar duplicado. |
| `POST` | `/api/tickets/bulk` | Actualización masiva. |
| `POST` | `/api/tickets/{id}/satisfaction` | Calificar. |
| `GET` | `/api/tickets/reports` | Métricas. |
| `GET/POST` | `/api/ticket-categories` | Catálogo de categorías. |
| `GET/POST` | `/api/ticket-canned-responses` | Respuestas rápidas. |

### Ejemplo de creación de ticket

```bash
curl -sS -X POST http://127.0.0.1:4000/api/tickets \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "No puedo exportar el informe",
    "description": "El botón devuelve error 500.",
    "priority": "alta",
    "category": "Soporte"
  }'
```

### Ejemplo de enlace de dependencia

```bash
curl -sS -X POST http://127.0.0.1:4000/api/issues/$SOURCE_ID/links \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"targetId":"'$TARGET_ID'","type":"blocks"}'
```

La API rechaza con `400` si la relación crea un ciclo.

## 4.4 Módulos y lógica de negocio

### Autenticación y sesiones

| Componente | Responsabilidad |
|---|---|
| `AuthService` | Login, MFA, refresh, logout, cambio de contraseña, workspace activo. |
| `JwtService` | Emisión/validación de JWT y desafío MFA. |
| `RefreshTokenService` | Rotación y revocación de refresh tokens. |
| `LoginAttemptService` | Bloqueo temporal por correo/IP. |
| `MfaService` | TOTP y códigos de recuperación. |

Reglas:

- BCrypt con factor 12.
- Sesiones stateless; no hay `HttpSession`.
- El cierre de sesión invalida tokens de la versión actual.
- Cambiar contraseña incrementa la versión de sesión.
- Rate limit por usuario/IP; login limitado además por intentos fallidos.

### Proyectos y workflow

- Los estados del tablero son configurables; cada columna tiene `legacy_status`.
- La matriz de transiciones puede restringir movimientos.
- WIP se valida al crear/mover tarjetas.
- El proyecto debe conservar al menos un manager.
- `private_project` limita la visibilidad a miembros del proyecto.

### Incidencias y dependencias

- `blocks` se interpreta como “origen bloquea a destino”.
- El backend detecta ciclos mediante recorrido BFS del grafo de dependencias antes de insertar.
- El Gantt del frontend calcula la ruta crítica por duración + dependencias.
- El frontend reprograma dependientes directas al mover una predecesora.
- La UI marca solapamientos cuando `inicio_sucesora <= fin_predecesora`.

### Tickets

- Visibilidad: creador, asignado o `support_agent`.
- SLA por prioridad y sobrescritura por categoría.
- Horario laboral por defecto: lunes a viernes, 09:00–18:00, zona `America/Mexico_City`.
- Pausa automática en estado `En espera`; al reanudar se extiende el vencimiento.
- Avisos de SLA al 80 % y al vencer, sin duplicados mediante marcas en BD.
- La fusión copia comentarios al principal y cierra el duplicado.
- La satisfacción solo la registra el creador, una sola vez.
- Los reportes se calculan sobre los tickets visibles para el usuario.

### Chat y notificaciones

- Chat general y directo por espacio.
- No leídos por `chat_reads`.
- Adjuntos con límite y escaneo de malware.
- SSE notifica cambios; el cliente usa sondeo de respaldo.
- Las notificaciones se persisten en `notifications` y respetan preferencias.

## 4.5 Seguridad de la API

- CORS restringido por `CORS_ORIGIN`.
- CSP, `Referrer-Policy`, `X-Content-Type-Options` y `X-Frame-Options` configurados en Spring Security.
- Sin autenticación por cookies; solo Bearer para la API.
- Adjuntos: límite de 10 MB, tipos permitidos y rechazo de HTML/ejecutables; ClamAV opcional.
- Rate limiting en PostgreSQL para compartir cuotas entre instancias.
- Validación con Jakarta Validation en DTOs.
- Consultas JPA parametrizadas; la suite de seguridad prueba inyección SQL.

---

# 5. Despliegue y mantenimiento

## 5.1 Estrategia de despliegue

Producción usa una imagen Docker inmutable publicada en GHCR y un `docker-compose` en el servidor compartido.

```mermaid
flowchart TD
    A[Tag v*] --> B[Release workflow]
    B --> C[Build imagen linux/amd64]
    C --> D[Push GHCR]
    B --> E[Compilar frontend]
    E --> F[Incrustar estáticos]
    F --> G[JAR ejecutable]
    D --> H[CD workflow]
    H --> I[SSH al servidor]
    I --> J[scp docker-compose.yml]
    J --> K[docker compose pull app]
    K --> L[docker compose up -d --no-build app]
    L --> M[Verificar /api/version]
```

### Workflows

| Workflow | Función |
|---|---|
| `ci.yml` | Build frontend, pruebas backend, QA de esquema PostgreSQL 17, artefactos. |
| `e2e.yml` | Levanta PostgreSQL, backend y Vite; ejecuta Playwright. |
| `release.yml` | Construye imagen GHCR y JAR; publica GitHub Release; llama a CD. |
| `cd.yml` | Despliegue SSH, `docker compose pull/up`, verificación de versión y limpieza de imágenes. |
| `guardia-respaldos.yml` | Verifica la existencia/frescura de respaldos. |
| `uptime.yml` | Comprueba health y sitio público cada 15 minutos. |
| `dependency-review.yml` | Revisa dependencias nuevas en pull requests. |

### Variables/secretos de despliegue

| Secreto | Uso |
|---|---|
| `SSH_KEY` | Clave privada para el servidor. |
| `SSH_HOST` | Host del servidor. |
| `SSH_USER` | Usuario SSH. |

El workflow de CD usa la imagen:

```text
ghcr.io/franciscoalvaradocarreon/tum:<tag>
```

y mantiene `latest` apuntando a la versión desplegada.

## 5.2 Contenedor y runtime

`deploy/docker-compose.yml`:

- servicio `app`;
- contenedor `tum-app`;
- puerto interno `8080`, publicado en `127.0.0.1:18080`;
- `mem_limit: 300m`;
- `no-new-privileges:true`;
- volumen `/opt/tum/adjuntos:/app/attachments`;
- red externa `sih-ia_default`;
- healthcheck contra `/api/health`.

Dockerfile:

- build multi-stage;
- usuario no root `tum` (UID 1001);
- JRE 21 Alpine;
- `-Xmx160m`, `-XX:+ExitOnOutOfMemoryError`;
- frontend estático en `/app/static`;
- `TZ=America/Mexico_City`.

## 5.3 Operación

### Comandos habituales

```bash
# estado
cd /opt/tum && docker compose ps

# logs en vivo
docker logs -f tum-app

# últimas 200 líneas
docker logs --tail 200 tum-app

# reiniciar aplicación
cd /opt/tum && docker compose restart app

# actualizar imagen
cd /opt/tum && docker compose pull app && docker compose up -d --no-build app

# health local
curl -fsS http://127.0.0.1:18080/api/health

# versión desplegada
curl -fsS http://127.0.0.1:18080/api/version
```

### Verificación de despliegue

```bash
deploy/check-deploy.sh
```

El script comprueba la versión y el estado. **`[PENDIENTE DE DOCUMENTAR]`** el detalle exacto de todas sus validaciones.

## 5.4 Logs y monitoreo

| Recurso | Ubicación / comando |
|---|---|
| Logs de la aplicación | `docker logs tum-app`; rotación Docker `10m`, 3 archivos. |
| Log del monitor | `/opt/tum/monitor.log` |
| Log del respaldo | `/opt/tum/respaldos/backup.log` |
| Log de restauración | `/opt/tum/respaldos/restore-test.log` |
| Monitor | `/opt/tum/monitor-tum.sh` cada 5 minutos |
| Health interno | `/api/health` |
| Versión | `/api/version` |
| Uptime externo | GitHub Actions `uptime.yml` cada 15 minutos |
| Guardia de respaldos | GitHub Actions + `check-backups.sh` |

El monitor reinicia Tum tras **3 fallos consecutivos**, envía correo al administrador y alerta si el disco supera **85 %**.

## 5.5 Respaldos y restauración

| Elemento | Valor documentado |
|---|---|
| Respaldo local | `/opt/tum/respaldos/` |
| Retención local | 14 días |
| Copia externa | Bucket OCI `sirve-sih-respaldos`, prefijo `tum/base/` |
| Retención externa | 30 días |
| Autenticación OCI | `instance_principal` (sin claves en disco) |
| Respaldo diario | Cron 02:15 |
| Prueba de restauración | Semanal, domingo 02:30 |
| Adjuntos | `TUM-adjuntos-*.tgz` dentro del respaldo |

### Recuperar un respaldo del bucket

```bash
OCI=/home/ubuntu/oci-venv/bin/oci
$OCI os object get --auth instance_principal --region mx-queretaro-1 \
  --bucket-name sirve-sih-respaldos \
  --name tum/base/TUM-2026xxxx-xxxxxx.dump \
  --file /tmp/TUM-restaurar.dump
```

Después, restaurar en una base temporal con:

```bash
deploy/restore-tum-test.sh
```

> [!warning] Restauración en producción
> El procedimiento para promover una restauración a producción no está documentado en los scripts revisados. **`[PENDIENTE DE DOCUMENTAR]`**.

## 5.6 Troubleshooting técnico

### El backend no arranca

1. Revisa el log de arranque:

```bash
docker logs --tail 200 tum-app
```

2. Verifica variables de BD y conectividad.
3. Si falla Flyway, revisa `flyway_schema_history` y el checksum de la migración.
4. No edites migraciones ya aplicadas; crea una nueva versión Flyway.

### Flyway: migración fallida o checksum

Síntomas:

- `Migration ... failed`;
- `Validate failed: checksum mismatch`.

Acciones:

1. No modificar una migración aplicada.
2. Restaurar el archivo original desde Git.
3. Si la migración falló a medias, revisar la transacción y el estado del esquema.
4. Corregir con una migración nueva.

> [!warning] Producción
> No ejecutes `flyway clean` ni borres el esquema en producción.

### `401` en llamadas autenticadas

1. Verifica que el header sea `Authorization: Bearer <token>`.
2. Comprueba expiración del access token.
3. Usa `/api/auth/refresh` con el refresh token.
4. Si cambió la contraseña o se cerró la sesión global, el token anterior deja de ser válido.
5. Si el usuario tiene MFA, completa `/api/auth/mfa/login` antes de llamar endpoints protegidos.

### `429 Too Many Requests`

1. Revisa `api_rate_limits`.
2. Verifica `RATE_LIMIT_*`.
3. Espera la ventana o ajusta el límite si el tráfico legítimo lo requiere.
4. No desactives el limitador en producción sin justificación.

### Adjuntos rechazados

1. Revisa tamaño (`ATTACHMENT_MAX_BYTES`, default 10 MB).
2. Verifica el tipo MIME y la extensión.
3. Si ClamAV está habilitado, revisa `CLAMAV_*` y el log del servicio.
4. Comprueba permisos del directorio de adjuntos y espacio libre.

### Correos no enviados

1. Revisa configuración SMTP en el entorno.
2. Verifica que el usuario tenga preferencias activas.
3. Revisa el log de la aplicación.
4. Prueba el envío con `deploy/test-mail.sh` si está disponible en el entorno. **`[PENDIENTE DE DOCUMENTAR]`** sus parámetros exactos.

### Despliegue no actualiza la versión

1. Confirma que el tag fue creado y enviado:

```bash
git tag --list 'v0.1.*' --sort=-v:refname | head
git push origin <tag>
```

2. Revisa el workflow `Release` y `CD`.
3. Verifica `/api/version` en el servidor.
4. Revisa logs de `tum-app`.
5. Si el contenedor está unhealthy, inspecciona healthcheck y memoria.

### Rollback

El script de despliegue no documenta un rollback automático. Las imágenes están etiquetadas por versión en GHCR; un rollback manual requeriría fijar `IMAGEN_APP` a una versión anterior y ejecutar `docker compose up -d`. **`[PENDIENTE DE DOCUMENTAR]`** el procedimiento oficial, validaciones y política de rollback.

---

## Apéndice A. Archivos de referencia

| Tema | Archivo |
|---|---|
| Configuración Spring | `BackendJava/src/main/resources/application.yml` |
| Seguridad y CORS | `BackendJava/src/main/java/com/tum/config/SecurityConfig.java` |
| JWT | `BackendJava/src/main/java/com/tum/auth/JwtService.java` |
| Migraciones | `BackendJava/src/main/resources/db/migration/` |
| Docker | `Dockerfile` |
| Compose producción | `deploy/docker-compose.yml` |
| Variables de despliegue | `deploy/.env.example` |
| Operación y respaldos | `deploy/README.md` |
| CI/CD | `.github/workflows/` |
| Pruebas backend | `BackendJava/src/test/java/com/tum/ApiIntegrationTest.java` |
| Pruebas E2E | `FrontendReact/e2e/tum.spec.ts` |

## Apéndice B. Convenciones de mantenimiento

- Cada cambio de esquema requiere una nueva migración Flyway inmutable.
- No usar `ddl-auto=update`; la configuración usa `validate`.
- Los DTOs de entrada usan Jakarta Validation.
- Las reglas de autorización se aplican en backend, no solo en la UI.
- Los logs no deben incluir secretos, hashes ni tokens.
- Los cambios de contrato de API deben reflejarse en el manual técnico y en las pruebas.

---

*Fin del manual técnico.*
