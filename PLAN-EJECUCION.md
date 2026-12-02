# Plan de ejecución de Tum

Backlog cargado en el proyecto **TUM** y asignado al administrador.
Todos los sprints están en estado **futuro**; el Sprint 1 se inicia desde el backlog
cuando empiece el 1 de diciembre.

## Resumen

| Sprint | Fechas | Tema | Tareas | Puntos |
|---|---|---|---|---|
| 1 | 1–14 dic 2026 | Endurecer Tum | 8 | 25 |
| 2 | 15–28 dic 2026 | Colaboración | 6 | 23 |
| 3 | 29 dic 2026 – 11 ene 2027 | Planificación | 4 | 21 |
| 4 | 12–25 ene 2027 | Productividad | 4 | 23 |
| 5 | 26 ene – 8 feb 2027 | Calidad y privacidad | 3 | 16 |
| 6 | 9–22 feb 2027 | Plataforma | 1 | 13 |

**Total:** 26 tareas, **121 puntos**. Hay 4 épicas que agrupan el trabajo.

## Estado

- **29 nov 2026:** TUM-7 *Probar restauración completa desde el bucket OCI* completada.
  Se restauró `tum/base/TUM-20261129-231211.dump` y, tras el cierre, se repitió con
  `tum/base/TUM-20261129-231821.dump`. En ambas pruebas se restauraron 22 tablas en una
  base temporal y los conteos coincidieron con producción; la base temporal se eliminó.
- **29 nov 2026:** TUM-26 *Pruebas E2E con Playwright* completada. 14/14 pruebas en local:
  login, preferencias, tarea, tablero, swimlanes, invitación/aceptación, notificación,
  menciones, adjuntos, épicas, archivo, CSV, filtros JQL, renovación, recuperación y clave.
- **29 nov 2026:** TUM-6 *Configurar alertas externas de monitoreo* completada. El monitor
  envía correo al administrador al primer fallo, a la recuperación, al reinicio automático
  y si el disco supera el 85 %. Además, GitHub comprueba el health público cada 15 minutos
  desde fuera del servidor.
- **30 nov 2026:** TUM-10 *Definir política de contraseñas y bloqueo de cuentas* completada.
  Mínimo 10 caracteres con letra y número, bloqueo tras 5 fallos y cambio de contraseña
  desde la cuenta.
- **30 nov 2026:** TUM-28 *Cobertura de notificaciones, invitaciones y correo* completada.
  13 pruebas backend: notificaciones (asignación, lectura, lectura masiva, watch/unwatch),
  invitaciones (válida, token inválido, ya usada, permiso denegado), correo con/sin SMTP
  y refresh/revocación de sesiones.
- **30 nov 2026:** TUM-5 *Implementar refresh token y revocación de sesiones* completada.
  Access JWT con versión de sesión, refresh token de 30 días rotativo y con hash, refresh
  automático en el frontend, logout y cambio de contraseña con revocación total; migración V9.
- **30 nov 2026:** TUM-9 *Revisar y resolver las actualizaciones de Dependabot* completada.
  8 PR fusionados con CI verde (lucide, jjwt, checkout, setup-node, upload/download-artifact,
  build-push, login-action y grupo de actions setup-java/buildx/metadata). Se difirieron
  Spring Boot 4, temurin 25, node 26 y maven 26; Dependabot agrupa acciones/imágenes e ignora
  esos majors.
- **30 nov 2026:** TUM-11 *Enviar notificaciones por correo y preferencias* completada.
  Correo asíncrono para asignaciones, menciones, comentarios y cambios de estado, con
  preferencias por usuario (interruptor general y cuatro tipos) y migración V10.
- **30 nov 2026:** TUM-12 *Agregar adjuntos a tareas y comentarios* completada.
  Archivos hasta 10 MB, descarga autenticada, eliminación por autor o manager, volumen
  persistente, respaldo `TUM-adjuntos-*.tgz` y pruebas backend/E2E.
- **30 nov 2026:** TUM-13 *Permitir editar y eliminar comentarios* completada.
  Edición por autor, eliminación por autor o manager, marca de edición, limpieza de
  adjuntos del comentario y validación de permisos.
- **1 dic 2026:** TUM-14 *Autocompletar menciones `@`*, TUM-15 *Paginar y archivar
  notificaciones* y TUM-16 *Administrar invitaciones pendientes* completadas.
  Menciones con teclado; bandeja paginada con archivo individual/masivo; invitaciones
  pendientes revocables por managers.
- **1 dic 2026:** TUM-18 *Panel de épicas y jerarquía visual* completada.
  Vista de épicas en Roadmap con progreso, historias, subtareas, puntos, estado,
  responsable y grupo de tareas sin épica.
- **1 dic 2026:** TUM-17 *Campos personalizados por proyecto*, TUM-19 *Ranking manual
  en backlog y tablero* y TUM-20 *Swimlanes horizontales reales* completadas.
  Campos de texto/número/lista con valores por tarea; orden persistente editable desde
  backlog y tablero; filas horizontales por épica o responsable.
- Sprint 1: **7 de 7 tareas completadas**, 22 de 22 puntos. TUM-8 *Rotación de secretos*
  se trasladó al Sprint 7.
- Sprint 2: **6 de 6 tareas completadas**, 23 de 23 puntos.
- Sprint 3: **4 de 4 tareas completadas**, 21 de 21 puntos.
- **2 dic 2026:** TUM-21 *Dependencias y bloqueos*, TUM-22 *Edición masiva*,
  TUM-23 *Importar y exportar CSV* y TUM-24 *Filtros tipo JQL y filtros compartidos*
  completadas. Bloqueos visibles en tarjetas y ficha; edición masiva de tipo y puntos;
  CSV de ida y vuelta; filtros guardados por proyecto.
- Sprint 4: **5 de 5 tareas completadas**, 26 de 26 puntos.
- **2 dic 2026:** TUM-29 *Proyectos privados y roles viewer/commenter* y TUM-27
  *Auditoría de accesibilidad y móvil* completadas. Visibilidad privada, roles de
  lectura y comentario, formulario móvil sin desbordes y prueba de viewport.
- Sprint 5: **3 de 3 tareas completadas**, 16 de 16 puntos.
- **2 dic 2026:** TUM-30 *Soporte para varios espacios de trabajo* y TUM-31
  *Opciones de colores de aplicación* completadas. Cambio y creación de espacios
  desde la barra lateral; cuatro paletas persistentes.
- Sprint 6: **3 de 3 tareas completadas**, 19 de 19 puntos.
- **2 dic 2026:** TUM-25 *Plantillas de proyecto y tareas recurrentes* completada.
  Presets de Producto, Marketing y Soporte; repetición diaria, semanal o mensual
  con generación automática de la siguiente tarea.

## Sprint 1 — Endurecer Tum

- Implementar refresh token y revocación de sesiones.
- Configurar alertas externas de monitoreo.
- Probar restauración completa desde el bucket OCI.
- Rotar secretos de Tum y documentar el procedimiento.
- Revisar y resolver las actualizaciones de Dependabot.
- Definir política de contraseñas y bloqueo de cuentas.
- Cobertura de notificaciones, invitaciones y correo.
- Pruebas E2E con Playwright.

## Sprint 2 — Colaboración

- Enviar notificaciones por correo y preferencias.
- Agregar adjuntos a tareas y comentarios.
- Permitir editar y eliminar comentarios.
- Autocompletar menciones `@`.
- Paginar y archivar notificaciones.
- Administrar invitaciones pendientes.

## Sprint 3 — Planificación

- Campos personalizados por proyecto.
- Panel de épicas y jerarquía visual.
- Ranking manual en backlog y tablero.
- Swimlanes horizontales reales.

## Sprint 4 — Productividad

- Dependencias y bloqueos entre tareas.
- Edición masiva de tareas.
- Importar y exportar CSV.
- Filtros tipo JQL y filtros compartidos.

## Sprint 5 — Calidad y privacidad

- Auditoría de accesibilidad y móvil.
- Proyectos privados y roles viewer/commenter.
- Plantillas de proyecto y tareas recurrentes.

## Sprint 6 — Plataforma

- Soporte para varios espacios de trabajo.

## Épicas

1. Endurecer Tum para producción.
2. Completar colaboración.
3. Acercar Tum a Jira.
4. Calidad y mantenimiento.
