# Tum

Tum ordena, traza y da forma al trabajo antes de ejecutarlo. Es una aplicación multiusuario de seguimiento de proyectos: backlog, sprints, tablero e informes sobre una misma fuente de verdad en PostgreSQL.

La aplicación está separada en dos carpetas:

- [`FrontendReact`](FrontendReact) — React 19 + TypeScript + Vite.
- [`BackendJava`](BackendJava) — Spring Boot 3.5 + Spring Security + JPA + Flyway.
- PostgreSQL 17 como base de datos.

![Acceso a Tum](docs/acceso.png)

## Qué incluye

- Acceso con correo y contraseña, JWT de acceso y refresh token rotativo con revocación de sesiones. Las cuentas nuevas entran por invitación; no hay alta pública desde el login.
- Resumen del sprint: avance, puntos, trabajo personal, carga del equipo y actividad.
- Tablero con arrastrar y soltar, filtros, alta rápida y cierre de sprint.
- Backlog por sprint futuro y backlog general, con arrastre entre grupos e inicio de sprint.
- Informes: burndown, velocidad por sprint y distribución por estado.
- Ficha de tarea con título, descripción, estado, responsable, prioridad, puntos, sprint, etiquetas, comentarios y eliminación.
- Proyectos: crear, editar nombre/descripción/responsable, archivar y restaurar. La clave se mantiene al crear.
- Jerarquía: épicas, historias, tareas, errores y subtareas; las subtareas heredan el sprint de su tarea padre.
- Enlaces entre incidencias: se relaciona con, bloquea a y duplica a.
- Historial por incidencia: quién cambió qué, con valor anterior y nuevo.
- Clonar tareas y acciones masivas desde el backlog: mover de sprint, prioridad, responsable, clonar y eliminar.
- Roles por proyecto: **manager** y **miembro**. Los managers añaden personas, cambian roles y mantienen al menos un manager.
- Los miembros del proyecto editan su trabajo; el resto del espacio puede consultar el proyecto en modo lectura.
- Columnas de flujo configurables por proyecto: nombre, orden, estado de informe y límite WIP.
- Tableros **Scrum** y **Kanban** por proyecto; el Kanban muestra todo el trabajo en flujo continuo.
- Límites WIP visibles y aplicados al mover o crear tarjetas.
- Reglas de transición por matriz: si no hay reglas, el flujo es libre; si hay, solo se permiten las combinaciones marcadas.
- Swimlanes por épica o responsable dentro de cada columna.
- Versiones e hitos con fechas de inicio y entrega, y componentes por proyecto.
- Tipos de incidencia personalizados por proyecto, con un comportamiento base (`epic`, `story`, `task`, `bug`, `subtask`).
- Seguidores por tarea, menciones con `@Nombre` o `@correo`, campana de notificaciones y avisos por correo configurables.
- Adjuntos en tareas y comentarios: imágenes, PDF, texto, ZIP y documentos de Office, con límite de 10 MB por archivo.
- Edición y eliminación de comentarios por su autor; los managers también pueden eliminar comentarios.
- Varios espacios de trabajo por cuenta, con cambio y creación desde la barra lateral.
- Cuatro paletas de color persistentes para la aplicación.
- Plantillas de proyecto para Producto, Marketing y Soporte.
- Tareas recurrentes diarias, semanales o mensuales.
- Proyectos privados con visibilidad limitada a sus miembros.
- Roles por proyecto: manager, miembro, comentarista y lector.
- **CRM por espacio de trabajo**: el submenú CRM del sidebar agrupa Embudo, Cuentas, Contactos y Leads. Incluye directorio global de contactos, oportunidades con embudo, actividades y notas. Se activa por espacio, tiene roles CRM propios (responsable, vendedor y lector) y crea un proyecto vinculado al ganar una oportunidad. Ver [`docs/CRM.md`](docs/CRM.md).
- **Acceso para agentes al CRM**: tokens de servicio con permisos `crm:read` y `crm:write`, caducidad de 90 días, revocación inmediata y bitácora. Solo el propietario los administra desde Ajustes del espacio. Ver [`docs/CRM.md`](docs/CRM.md).
- **Tickets organizados por páginas**: el submenú Tickets del sidebar separa Bandeja, Reportes y Configuración. La Bandeja conserva filtros, presets y vistas guardadas; Configuración reúne categorías y respuestas rápidas. Ver [`docs/TICKETS.md`](docs/TICKETS.md).
- **Planificación organizada por páginas**: el submenú Planificación del sidebar separa Gantt, Carga, Cumplimiento y Calendario. El calendario del equipo deja de ser un modal y la capacidad y la línea base dejan de compartir la cabecera del Gantt. Ver [`docs/PLANIFICACION.md`](docs/PLANIFICACION.md).
- **Exportar y compartir el Gantt**: PNG, PDF y CSV desde el Gantt; enlace público de solo lectura con caducidad de 30 días y revocación; vista imprimible interna y pública. Ver [`docs/PLANIFICACION.md`](docs/PLANIFICACION.md).
- **Indicadores visuales de tareas**: vencidas, sin responsable, sin fechas, bloqueadas, dependencias incumplidas y sobrecarga en Tablero, Backlog, Gantt, Mi trabajo y la ficha de la tarea. Ver [`docs/INDICADORES-VISUALES.md`](docs/INDICADORES-VISUALES.md).
- **Trabajo agrupa las vistas de tareas**: Tablero, Backlog, Roadmap e Informes viven en un submenú colapsable, abierto por defecto. Las URLs no cambian; Planificación sigue como grupo hermano. Ver [`docs/TRABAJO.md`](docs/TRABAJO.md).
- **Resumen integral y personalizable**: la portada conserva Trabajo y añade señales de Planificación, Chat, Tickets y CRM. Cada persona puede mostrar, ocultar y reordenar sus ocho widgets; la selección se guarda en el servidor por persona y espacio. El bloque de Trabajo distingue proyectos Scrum y Kanban. Ver [`docs/RESUMEN.md`](docs/RESUMEN.md).
- La portada del login rota seis mini-animaciones del producto, una por semana; respeta `prefers-reduced-motion`.
- Autocompletado de menciones con `@` en el compositor de comentarios.
- Bandeja de notificaciones paginada, con archivo individual y archivo completo.
- Campos personalizados por proyecto: texto, número o lista de opciones.
- Ranking manual de tareas en backlog y tablero.
- Swimlanes horizontales reales por épica o responsable.
- Invitaciones pendientes visibles y revocables por managers.
- Invitaciones por correo para incorporar personas al proyecto y recuperación de contraseña mediante enlace temporal.
- Vista **Roadmap** con entregas, progreso y tareas sin versión.
- Filtros de tablero persistidos por proyecto y usuario en el navegador.
- Actualizaciones en tiempo real entre pestañas y usuarios mediante SSE, con sondeo de respaldo cada 20 segundos.
- Búsqueda global con `Ctrl K` y navegación por teclado.
- Tema claro y oscuro.

![Resumen de Tum](docs/resumen.png)

## Arquitectura

```text
Tum/
  BackendJava/                 API REST
    src/main/java/com/tum/    auth, issues, sprints, project, crm, ticket, events, snapshot, seed
    src/main/resources/
      application.yml
      db/migration/           Flyway
      seed/demo.json          datos de demostración
    pom.xml
  FrontendReact/              SPA React
    src/
      components/             tablero, backlog, informes, ficha, acceso
      lib/api.ts              cliente de la API
      store/store.tsx         estado de sesión y acciones
      styles/
    vite.config.ts            proxy /api -> 127.0.0.1:4000
  database/                   scripts del PostgreSQL local
  docs/                       capturas
  .localdb/                   clúster local (no versionado)
```

## Requisitos

- Node 20.19 o superior.
- Java 21 y Maven 3.9 o superior.
- PostgreSQL 17. Los scripts incluidos usan los binarios instalados.

El proyecto se desarrolló con Node 24, Java 21, Maven 3.9.16 y PostgreSQL 17.11.

## Arranque rápido

### 1. Base de datos TUM

> En este equipo el esquema `tum` ya está creado, con las migraciones aplicadas y la demo cargada. Los pasos de esta sección sirven para recrear la instalación en otro equipo.

La base de desarrollo ya existe en el PostgreSQL local:

| Dato | Valor |
| --- | --- |
| Host | `127.0.0.1:5432` |
| Base | `TUM` |
| Usuario de la aplicación | `User_app` |
| Esquema | `tum` |

`User_app` puede conectarse, pero no puede crear el esquema. El rol se llama exactamente **`User_app`**, con mayúscula inicial. Ejecuta una vez el script como administrador (`postgres`):

```powershell
powershell -ExecutionPolicy Bypass -File .\database\crear-esquema-tum.ps1
```

El script pide la contraseña de `postgres` y crea el esquema `tum` con permisos para `User_app`. Si el administrador tiene otro nombre:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\crear-esquema-tum.ps1 -AdminUser "otro_admin"
```

También puedes ejecutar el SQL equivalente desde pgAdmin conectado a `TUM`:

```sql
CREATE SCHEMA IF NOT EXISTS tum;
GRANT USAGE, CREATE ON SCHEMA tum TO "User_app";
```

La configuración local está en `BackendJava/config/tum.properties` (no versionado). Si no existe, copia [`config/tum.properties.example`](BackendJava/config/tum.properties.example) y completa la contraseña. Spring Boot lo importa automáticamente al arrancar desde `BackendJava`.

Después de crear el esquema, arranca el backend. Flyway crea las tablas y, si la base está vacía, se carga la demo.

Si las tablas de la fase 1 (`issue_links`, `issue_history`) se crearon manualmente como administrador, ejecuta una vez:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\permisos-fase1.ps1
```

Esto concede a `User_app` lectura, escritura y truncado sobre esas dos tablas.

**Alternativa con el clúster local del proyecto:** renombra `BackendJava/config/tum.properties` y ejecuta [`database/start-db.ps1`](database/start-db.ps1). Ese clúster usa el puerto 5433 y queda aislado del PostgreSQL de SIH.

También puedes usar variables de entorno para apuntar a otra base; la tabla de configuración está más abajo. Flyway crea el esquema solo si el usuario tiene permiso `CREATE` sobre la base de datos.

### 2. Backend

```powershell
cd BackendJava
mvn spring-boot:run
```

Queda en `http://127.0.0.1:4000`. Comprueba `http://127.0.0.1:4000/api/health`.

Para compilar el jar:

```powershell
mvn -DskipTests package
java -jar target/tum-api-0.1.0.jar
```

### Ejecutar desde NetBeans

Abre `BackendJava` como proyecto Maven y usa **Run Project** (`F6`). El archivo [`nbactions.xml`](BackendJava/nbactions.xml) configura la acción para ejecutar:

```text
process-classes → spring-boot:run
```

No uses **Run File** (`Shift+F6`) sobre `TumApplication.java`: esa acción puede lanzar `exec:exec` sin compilar y produce `ClassNotFoundException: com.tum.TumApplication`. Si ya tienes las clases compiladas, Run File también encuentra la clase, pero Run Project es la forma recomendada.

Si aparece `ClassNotFoundException`, comprueba que exista:

```text
BackendJava/target/classes/com/tum/TumApplication.class
```

Si no existe, ejecuta desde `BackendJava`:

```powershell
mvn compile
```

Y vuelve a lanzar la aplicación. Antes de un **Clean and Build**, detén la aplicación que esté corriendo: el jar de `target` queda bloqueado por el proceso Java y Maven no puede borrarlo. Un clean interrumpido puede dejar `target/classes` vacío y provocar exactamente ese error de clase.

### 3. Frontend

En otra terminal:

```powershell
cd FrontendReact
npm install
npm run dev
```

Abre **http://127.0.0.1:5180**. Vite redirige `/api` al backend en el puerto 4000.

## Cuentas de demostración

Todas usan la contraseña **`tum2026`**:

| Cuenta | Correo | Rol |
| --- | --- | --- |
| Lucía Ferrer | `lucia@estudionorte.mx` | Producto |
| Mateo Rivas | `mateo@estudionorte.mx` | Frontend |
| Ana Ortega | `ana@estudionorte.mx` | Diseño |
| Iker Salas | `iker@estudionorte.mx` | Backend |
| Nerea Blanco | `nerea@estudionorte.mx` | QA |
| Diego Paz | `diego@estudionorte.mx` | Datos |

La pantalla de acceso permite entrar con la cuenta de prueba de Lucía o crear una cuenta nueva. Una cuenta nueva se une al espacio **Estudio Norte** y aparece en la lista de personas, pero entra **en modo lectura** hasta que un manager la añada a un proyecto.

## Modelo de datos

Migraciones en [`BackendJava/src/main/resources/db/migration`](BackendJava/src/main/resources/db/migration):

- `users`: cuenta, correo único, hash BCrypt, rol de trabajo y tono de avatar.
- `workspaces` y `workspace_members`: espacio compartido y pertenencia.
- `projects`: clave, nombre, descripción, responsable, contador de tareas, tipo de tablero y fecha de archivado.
- `project_members`: equipo por proyecto y rol (`manager` o `member`).
- `project_statuses`: columnas del flujo, orden, estado de informe y límite WIP.
- `project_status_transitions`: combinaciones permitidas entre columnas.
- `project_versions`: versiones e hitos con fechas y estado de entrega.
- `project_components`: componentes del proyecto.
- `project_issue_types`: tipos de incidencia configurables y su comportamiento base.
- `issue_watchers`: personas que siguen una tarea.
- `notifications`: avisos por mención, asignación, comentario o cambio de estado.
- `workspace_invitations`: invitaciones por correo con token y caducidad.
- `password_reset_tokens`: enlaces de recuperación de contraseña de un solo uso.
- `sprints`: fechas, estado, puntos comprometidos y cierre.
- `issues`: tarea, tipo (`epic`, `story`, `task`, `bug`, `subtask`), estado, columna de flujo, versión, componente, prioridad, puntos, responsable, creador, épica, padre y fechas.
- `labels` y `issue_labels`: etiquetas por espacio.
- `comments`: comentarios con autor y fecha.
- `issue_links`: relaciones entre incidencias.
- `issue_history`: cambios por campo, actor, valor anterior y nuevo.

Reglas que sostiene PostgreSQL:

- Correo único sin distinguir mayúsculas.
- Clave de proyecto única por espacio.
- Clave y número de tarea únicos por proyecto.
- Un solo sprint activo por proyecto, mediante índice parcial único.
- Una persona no puede repetirse en el equipo de un proyecto (`project_members`).
- Un proyecto conserva al menos un manager; el backend rechaza degradar o quitar al último.
- Una épica no tiene padre ni otra épica; una subtarea siempre tiene una tarea padre.
- Una incidencia no puede enlazarse consigo misma.
- Cada proyecto conserva al menos una columna de flujo; no se puede borrar una columna con tareas.
- El límite WIP se valida al mover o crear una incidencia en esa columna.
- Claves de tarea generadas con bloqueo de fila del proyecto para evitar colisiones entre usuarios.

El seed de demostración vive en [`BackendJava/src/main/resources/seed/demo.json`](BackendJava/src/main/resources/seed/demo.json) y se inserta con `DemoDataSeeder` si la tabla de usuarios está vacía.

## API

Todas las rutas requieren `Authorization: Bearer <token>`, salvo autenticación, salud y `GET /api/events`, que se autentica con un ticket SSE de un uso.

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/api/health` | Estado del backend |
| `POST` | `/api/auth/register` | Crear cuenta (cerrado en el despliegue actual) |
| `POST` | `/api/auth/login` | Iniciar sesión |
| `POST` | `/api/auth/refresh` | Rotar el refresh token |
| `POST` | `/api/auth/logout` | Revocar la sesión y el refresh token |
| `GET` | `/api/bootstrap` | Espacio completo: usuario, miembros, proyectos, sprints, tareas, enlaces e historial |
| `POST` | `/api/projects` | Crear proyecto |
| `PATCH` | `/api/projects/{id}` | Editar nombre, descripción y responsable |
| `POST` | `/api/projects/{id}/archive` | Archivar proyecto (manager) |
| `POST` | `/api/projects/{id}/unarchive` | Restaurar proyecto (manager) |
| `POST` | `/api/projects/{id}/statuses` | Crear columna de flujo (manager) |
| `PATCH` | `/api/projects/{id}/statuses/{statusId}` | Editar nombre, estado de informe o WIP (manager) |
| `POST` | `/api/projects/{id}/statuses/reorder` | Reordenar columnas (manager) |
| `DELETE` | `/api/projects/{id}/statuses/{statusId}` | Eliminar columna vacía (manager) |
| `PUT` | `/api/projects/{id}/transitions` | Reemplazar reglas de transición (manager) |
| `POST` | `/api/projects/{id}/versions` | Crear versión (manager) |
| `PATCH` | `/api/projects/{id}/versions/{versionId}` | Editar versión (manager) |
| `DELETE` | `/api/projects/{id}/versions/{versionId}` | Eliminar versión (manager) |
| `POST` | `/api/projects/{id}/components` | Crear componente (manager) |
| `PATCH` | `/api/projects/{id}/components/{componentId}` | Editar componente (manager) |
| `DELETE` | `/api/projects/{id}/components/{componentId}` | Eliminar componente (manager) |
| `POST` | `/api/projects/{id}/issue-types` | Crear tipo personalizado (manager) |
| `PATCH` | `/api/projects/{id}/issue-types/{typeId}` | Editar tipo (manager) |
| `DELETE` | `/api/projects/{id}/issue-types/{typeId}` | Eliminar tipo (manager) |
| `POST` | `/api/projects/{id}/invitations` | Invitar por correo (manager) |
| `GET` | `/api/invitations/{token}` | Consultar invitación (público) |
| `POST` | `/api/invitations/{token}/accept` | Aceptar invitación (público) |
| `POST` | `/api/issues/{id}/watch` | Seguir tarea |
| `DELETE` | `/api/issues/{id}/watch` | Dejar de seguir |
| `POST` | `/api/notifications/{id}/read` | Marcar aviso leído |
| `POST` | `/api/notifications/read-all` | Marcar todos leídos |
| `POST` | `/api/auth/forgot-password` | Solicitar recuperación |
| `POST` | `/api/auth/reset-password` | Cambiar contraseña con token |
| `POST` | `/api/issues` | Crear tarea, épica o subtarea |
| `PUT` | `/api/issues/{id}` | Actualizar la ficha completa de una tarea |
| `POST` | `/api/issues/{id}/move` | Mover entre sprint/backlog y estado |
| `POST` | `/api/issues/{id}/clone` | Clonar una incidencia |
| `POST` | `/api/issues/{id}/links` | Enlazar con otra incidencia |
| `DELETE` | `/api/issues/{id}/links/{linkId}` | Quitar enlace |
| `POST` | `/api/issues/{id}/comments` | Comentar |
| `DELETE` | `/api/issues/{id}` | Eliminar tarea |
| `POST` | `/api/sprints` | Crear sprint |
| `POST` | `/api/sprints/{id}/start` | Iniciar sprint |
| `POST` | `/api/sprints/{id}/complete` | Cerrar sprint y activar el siguiente |
| `POST` | `/api/projects/{id}/members` | Añadir a una persona al proyecto (manager) |
| `PATCH` | `/api/projects/{id}/members/{userId}` | Cambiar rol (manager) |
| `DELETE` | `/api/projects/{id}/members/{userId}` | Quitar del proyecto (manager) |
| `POST` | `/api/events/ticket` | Ticket de un uso para abrir el flujo SSE |
| `GET` | `/api/events?ticket=…` | Flujo SSE de cambios del espacio |

Las mutaciones devuelven el espacio completo actualizado y publican un evento SSE. El cliente vuelve a pedir el bootstrap, de modo que dos navegadores ven el cambio sin recargar. El sondeo cada 20 segundos queda como respaldo si el flujo SSE se cae.

## Configuración

El perfil `local` está activo por defecto (`SPRING_PROFILES_ACTIVE=local`) y carga la configuración del entorno local en este orden:

1. `BackendJava/config/tum.properties` (importado por `application-local.yml`, ignorado por git).
2. Variables de entorno.
3. Valores por defecto de `application.yml`.

El archivo [`tum.properties.example`](BackendJava/config/tum.properties.example) contiene la plantilla para la base TUM. El perfil `test` usa H2 en memoria y no toca TUM.

| Variable / propiedad | Valor local |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `local` |
| `DATABASE_URL` | `jdbc:postgresql://127.0.0.1:5432/TUM?currentSchema=tum` |
| `DATABASE_USERNAME` | `User_app` |
| `DATABASE_PASSWORD` | contraseña local de `User_app` |
| `DATABASE_SCHEMA` | `tum` |
| `PORT` | `4000` |
| `JWT_SECRET` | secreto de desarrollo (cámbialo fuera de local) |
| `JWT_TTL_HOURS` | `12` |
| `REFRESH_TOKEN_TTL_DAYS` | `30` |
| `CORS_ORIGIN` | `http://127.0.0.1:5180` |
| `SEED_DEMO` | `true` |
| `DEMO_PASSWORD` | `tum2026` |

El frontend usa `VITE_API_URL` si necesita apuntar a otro origen. En desarrollo se deja vacío y funciona el proxy de Vite.

Para la base TUM, la contraseña de `User_app` se toma de `config/tum.properties`. No subas ese archivo al repositorio.

## Pruebas

Las pruebas de integración usan H2 en memoria con el perfil `test`, así que no necesitan PostgreSQL ni Docker:

```powershell
cd BackendJava
mvn test
```

Cubren autenticación, bootstrap, roles por proyecto, invitación, rechazo de edición para quien no pertenece al proyecto, promoción de rol, protección del último manager, alta/edición/archivo de proyectos, épicas, subtareas, enlaces, historial, clonado, columnas configurables, tablero Kanban, límites WIP, versiones, componentes y reglas de transición. El frontend se comprueba con:

```powershell
cd FrontendReact
npx tsc --noEmit
npm run build
```

## Despliegue actual

Tum está publicado como **staging** en:

`https://tum.159.54.142.97.sslip.io`

Comparte el PostgreSQL del SIH con una base separada (`TUM`, esquema `tum`). El registro público está cerrado y las cuentas nuevas entran por invitación. La imagen se construye con GitHub Actions y se publica en GHCR.

Las credenciales del administrador no están en el repositorio. En el servidor están en:

`/opt/tum/credenciales.txt` (modo `600`)

La guía de operación está en [`deploy/README.md`](deploy/README.md).

El plan de ejecución cargado en Tum está en [`PLAN-EJECUCION.md`](PLAN-EJECUCION.md).

## GitHub Actions

- **CI**: compila frontend, ejecuta pruebas del backend y valida las migraciones V1–V8 en PostgreSQL 17.
- **Release**: publica la imagen `ghcr.io/franciscoalvaradocarreon/tum` y adjunta el JAR ejecutable.
- **CD**: despliega el tag en `/opt/tum` y verifica `/api/version`.
- **Guardia de respaldos**: revisa cada día que el último respaldo de TUM exista, sea reciente y se pueda leer.
- **Dependabot**: actualizaciones semanales de Maven, npm, Docker y acciones.

Para que CD y la guardia funcionen, el repositorio necesita los secretos:

- `SSH_KEY`: clave privada con acceso a `ubuntu@159.54.142.97`;
- `SSH_HOST`: `159.54.142.97`;
- `SSH_USER`: `ubuntu`.

El tag se publica con:

```powershell
git tag -a v0.1.6 -m "Descripción"
git push origin v0.1.6
```

## Pruebas E2E

La suite de Playwright cubre login, preferencias de correo, creación de tarea, tablero,
swimlanes, invitación y aceptación, notificación y archivo, adjuntos, épicas, campos
personalizados, ranking, CSV, filtros JQL, paletas de color, edición y eliminación de
comentarios, autocompletado de menciones, renovación de sesión, recuperación, cambio de
contraseña, viewport móvil y el flujo CRM (cuentas, contactos, leads, oportunidades y roles).

```powershell
cd FrontendReact
npm run e2e
```

Requiere el backend en `http://127.0.0.1:4000` y el frontend en
`http://127.0.0.1:5180` con los datos demo. En GitHub corre con PostgreSQL 17 y Chromium
en el workflow **E2E (Playwright)**. No se ejecuta contra producción.

## Seguridad y alcance

Esta versión es una base funcional multiusuario, no un producto listo para producción:

- El JWT de acceso se guarda en `sessionStorage`; el refresh token también, y se rota en cada uso. Al cerrar sesión se incrementa la versión de sesión y se revocan todos los refresh tokens del usuario.
- El registro público está cerrado en el despliegue; las cuentas nuevas entran por invitación. En local se puede abrir con `APP_REGISTRATION_OPEN=true`.
- Todos los miembros del espacio pueden **ver** todos los proyectos; solo los miembros del proyecto pueden editarlo. Los managers gestionan el equipo; nadie puede dejar el proyecto sin manager.
- Las columnas se pueden mover libremente si no hay reglas; con reglas, el backend rechaza las transiciones no marcadas.
- El estado de informe mantiene los informes existentes cuando una columna se renombra o se añade otra.
- Las versiones agrupan tareas para el roadmap; una tarea puede quedar sin versión.
- Los tickets SSE son de un uso y duran 60 segundos; viajan por la URL porque `EventSource` no envía cabeceras. En producción conviene HTTPS y, si hay varias instancias, un bus compartido.
- Rate limiting por IP y ruta en login, recuperación e invitaciones; bloqueo de 15 minutos tras 5 intentos fallidos.
- Las contraseñas nuevas requieren al menos 10 caracteres, una letra y un número; el cambio se hace desde el botón de llave del pie de la barra lateral.
- Respaldos diarios de TUM: 14 días en el servidor y 30 días en el bucket OCI `sirve-sih-respaldos/tum/base`.
- Prueba semanal de restauración y guardia diaria que verifica también la copia del bucket.
- Healthcheck del contenedor, vigilancia cada 5 minutos con alerta por correo, reinicio automático tras 3 fallos y comprobación externa desde GitHub cada 15 minutos.
- El `JWT_SECRET`, la contraseña de la base y la contraseña de demostración deben cambiarse antes de exponer la aplicación.
- Los tokens de servicio CRM solo autentican rutas del CRM, nunca administran ajustes, miembros o roles, no borran registros, se guardan como hash SHA-256, caducan y cada uso queda en bitácora.
- El SMTP es el mismo del SIH; invitaciones y recuperación envían correo real. La API no devuelve el enlace de desarrollo.
- El registro público está cerrado; las altas nuevas entran por invitación.
- Las invitaciones caducan a los 7 días y los enlaces de recuperación a la hora.
- Las notificaciones internas pueden enviarse también por correo; cada persona elige asignaciones, menciones, comentarios y cambios de estado desde **Preferencias de correo**.
- Las acciones masivas se aplican de una en una desde el cliente; si una falla, el resto puede haberse aplicado.

Para producción: cambia secretos, mantén el registro cerrado, sirve el frontend bajo HTTPS detrás de un proxy que enrute `/api`, configura SMTP propio si no quieres compartir el del SIH, y revisa CORS, respaldos y límites de peticiones.

## Datos y reinicio

Para reiniciar la demo sobre TUM:

```powershell
powershell -ExecutionPolicy Bypass -File .\database\reset-tum.ps1
# detén y vuelve a arrancar el backend
```

El script vacía las tablas del esquema `tum`; Flyway conserva su historial y el seed se ejecuta al reiniciar.

Los scripts `start-db.ps1`, `stop-db.ps1` y `reset-db.ps1` son para el clúster local alternativo del puerto 5433. No detengas el PostgreSQL de SIH con ellos.

## Verificación realizada

- `mvn -DskipTests package` y arranque de Spring Boot contra PostgreSQL 17.
- Migraciones Flyway V1, V2, V3, V4, V5, V6, V7 y V8 aplicadas en el esquema `tum` de la base `TUM`.
- Demo cargada en TUM: 6 usuarios, 3 proyectos, 8 sprints y 52 tareas.
- `mvn test`: 34 pruebas (31 de integración en H2 + 3 unitarias de correo) para autenticación, refresh token, revocación de sesiones, roles, invitación, permisos, proyectos, jerarquía, enlaces, historial, clonado, columnas, WIP, versiones, componentes, transiciones, tipos personalizados, campos personalizados, ranking, dependencias, CSV, filtros compartidos, tareas recurrentes, notificaciones, preferencias de correo, adjuntos, comentarios editables, invitaciones pendientes, recuperación, cabeceras de seguridad, CSRF, inyección SQL, límite de intentos compartido, MFA TOTP, malware en adjuntos, rate limiting general, CRM y EmailService.
- Login, registro, carga del espacio, creación y edición de tareas, comentarios, movimiento en tablero y backlog, y ciclo de sprint probados en navegador.
- Proyectos: alta, renombrado, archivado y restauración probados en navegador.
- Épica, historia, subtarea, enlace y clonado probados en la ficha; el historial muestra los cambios.
- Acciones masivas de prioridad, responsable, sprint, clonado y eliminación desde el backlog.
- Columnas: alta, cambio de WIP, tablero Kanban, swimlanes y arrastre entre columnas probados en navegador.
- Roadmap: versión, componente y asignación de una tarea a la entrega probados en navegador.
- Tipos personalizados, menciones, seguimiento, invitación por enlace y recuperación probados por API e integración.
- Una cuenta nueva entra en solo lectura; al añadirla desde el modal de equipo, la otra pestaña habilita la edición sin recargar (SSE).
- Invitación de prueba enviada con el SMTP compartido del SIH y registrada en los logs como «Correo enviado».
- SIH v1.1.42 corrigió el rebote a `/login` al seleccionar escuela; verificado en producción.
- Sin errores de consola en escritorio ni en móvil.
- `npm run build` del frontend correcto.

## Diseño

Tum viene de ordenar, trazar y dar orden antes de ejecutar. La interfaz se apoya en una mesa de dibujo: papel cálido, grafito, una marca de T-square y trazos rojos de lápiz. Las claves de tarea van en mono, las barras de avance llevan marcas de medida y el burndown se dibuja como un gráfico trazado a mano.

- **Producto**: planificación y seguimiento para estudios pequeños.
- **Carácter**: medido, exacto, sin prisa.
- **Mundo**: plano, regla, T y lápiz rojo.
- **Momentos**: la cabecera del sprint y el burndown.
- **Firma**: las claves en mono y las marcas sobre cada medida.

![Tablero de Tum](docs/tablero.png)
