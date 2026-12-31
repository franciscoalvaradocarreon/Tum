# Plan de pruebas de Tum

> [!info] Propósito
> Definir los niveles de prueba, criterios de aceptación y evidencias que deben cumplirse antes de liberar una versión de Tum.
>
> Este plan se actualiza con cada liberación. La versión más reciente documentada es **v0.1.89**.

## 1. Alcance

El plan cubre:

- autenticación, sesiones y MFA;
- espacios, proyectos, roles y permisos;
- tablero, columnas, WIP y transiciones;
- backlog y sprints;
- tareas, jerarquía, enlaces, dependencias y adjuntos;
- Gantt, ruta crítica, solapamientos y ciclos;
- chat general y directo;
- tickets, SLA, categorías, agentes, fusiones, acciones masivas, respuestas rápidas, satisfacción y reportes;
- manual de usuario dentro de la aplicación;
- migraciones Flyway y despliegue;
- respaldo, restauración y monitoreo.

## 2. Entornos

| Entorno | Uso |
|---|---|
| Local | Desarrollo, pruebas backend y Playwright contra PostgreSQL/API local. |
| CI | Build, pruebas backend, QA de migraciones PostgreSQL 17 y E2E con base limpia. |
| Producción | Validación posterior al despliegue: versión, salud, login y smoke test. |

## 3. Niveles de prueba

| Nivel | Herramienta | Qué valida |
|---|---|---|
| Typecheck | `tsc --noEmit` | Tipos del frontend. |
| Build frontend | `npm run build` | Compilación Vite y empaquetado de estáticos. |
| Backend | `mvn test` | API, permisos, persistencia, seguridad y reglas de negocio. |
| QA de esquema | Flyway + PostgreSQL 17 | Aplicación de migraciones desde cero. |
| E2E | Playwright + Chromium | Flujos reales en navegador. |
| Seguridad | `security/probe_tum.py` y pruebas backend/E2E | Cabeceras, CORS, permisos, adjuntos, rate limit, SQLi, CSRF y MFA. |
| Operación | Scripts de `deploy/` | Backups, restauración, healthcheck y monitor. |

## 4. Criterios de liberación

Una versión solo se libera si cumple:

- [ ] `git status` sin cambios de código pendientes.
- [ ] `mvn test` en verde.
- [ ] `npx tsc --noEmit` en verde.
- [ ] `npm run build` correcto.
- [ ] Suite Playwright completa en verde en local o CI.
- [ ] QA de esquema Flyway en PostgreSQL 17 correcto.
- [ ] CI del tag en verde.
- [ ] Release de GHCR y JAR correcto.
- [ ] CD verifica `/api/version` con la versión esperada.
- [ ] `/api/health` responde `ok`.
- [ ] Smoke test de login y una pantalla principal.
- [ ] Tareas del sprint actual actualizadas en el tablero.
- [ ] Cada funcionalidad nueva tiene prueba Playwright nueva o justificación de prueba manual.
- [ ] Manual de usuario actualizado en `Manual/Usuario` y sincronizado en `FrontendReact/src/content/manual-usuario.md`.

## 5. Matriz de pruebas por módulo

### 5.1 Autenticación y seguridad

| Caso | Tipo | Resultado esperado |
|---|---|---|
| Login válido | E2E/API | Devuelve access token, refresh token y bootstrap. |
| Login inválido | API | `401` sin filtrar si el correo existe. |
| Refresh rotation | API | Rota el refresh token e invalida el anterior. |
| Logout | API/E2E | Revoca la sesión. |
| Cambio de contraseña | E2E | Invalida sesiones anteriores. |
| MFA TOTP | E2E/API | Desafío, activación y códigos de recuperación. |
| Rate limit | API | `429` al superar la cuota. |
| CORS/CSRF | Seguridad | Origen externo rechazado; cookie sola no modifica datos. |

### 5.2 Proyectos, tablero y backlog

| Caso | Tipo | Resultado esperado |
|---|---|---|
| Crear proyecto | API/E2E | Proyecto visible en la barra lateral. |
| Roles de proyecto | API | Manager/miembro/comentarista/lector aplican permisos. |
| Columnas y WIP | E2E | Columnas configurables y límite WIP respetado. |
| Mover tarjeta | E2E | Estado y columna actualizados. |
| Crear sprint | E2E | Sprint futuro visible en Backlog. |
| Iniciar/cerrar sprint | E2E | Solo un sprint activo; pendientes se reubican. |
| Acciones masivas | E2E | Varias tareas actualizadas. |

### 5.3 Tareas y dependencias

| Caso | Tipo | Resultado esperado |
|---|---|---|
| Crear tarea | E2E | Aparece en tablero/backlog. |
| Jerarquía épica/historia/subtarea | E2E | Relación visible y heredada. |
| Enlace `Bloquea a` | E2E/API | Flecha en Gantt y etiqueta Bloqueada. |
| Ciclo de dependencias | API | `400` y no se guarda el enlace. |
| Auto-reprogramación | E2E | La dependiente se desplaza después del nuevo fin. |
| Solapamiento | E2E | Aviso **Solapada** y **Solapa fechas**. |
| Ruta crítica | E2E/visual | Barras y flechas críticas resaltadas. |
| Flecha de dependencia | E2E | El Gantt dibuja la conexión y la etiqueta Bloqueada. |
| Adjuntos | E2E | Archivo dentro de límites y descarga autenticada. |

### 5.4 Planificación y estatus Implementada

| Caso | Tipo | Resultado esperado |
|---|---|---|
| Gantt con fechas | E2E | Barras en el periodo correcto. |
| Arrastrar barra | E2E | Fechas actualizadas y toast de confirmación. |
| Redimensionar por la izquierda | E2E | Cambia solo el inicio y conserva el vencimiento. |
| Redimensionar por la derecha | E2E | Cambia solo el fin y conserva el inicio. |
| Editar duración | E2E | Cambia el fin y conserva el inicio. |
| Zoom del Gantt | E2E | Cambia entre Día, Semana, Mes y Trimestre. |
| Salto de fecha | E2E | Ir a una fecha mueve la vista; Hoy la restablece. |
| Filtros del Gantt | E2E | Filtra por estado, oculta completadas y cambia el ancho. |
| Cabecera fija del Gantt | E2E | Meses y días siguen visibles al desplazar verticalmente. |
| Carga por persona y semana | E2E | La tabla muestra personas y semanas con tareas y puntos. |
| Sobrecarga | E2E | Las celdas que superan 20 pts u 8 tareas se marcan. |
| Comprometido | E2E | La columna resume puntos y tareas únicas por persona. |
| Capacidad vs asignado | E2E | La capacidad semanal es ajustable y Disponible resta lo comprometido. |
| Arrastrar entre personas | E2E | Una tarjeta soltada en otro carril cambia de responsable. |
| Vacaciones y no laborables | E2E | Se registran ausencias y días no laborables y aparecen en la lista. |
| Línea base y avance | E2E | El panel muestra avance, desviación e indicadores por tarea. |
| Tareas sin sprint/fechas | E2E | Un proyecto Kanban muestra sus tareas en Sin sprint y Sin fechas. |
| Deshacer/rehacer movimiento | E2E | Revertir y reaplicar el último cambio de sprint/columna. |
| Historial de fechas | E2E | Los cambios de inicio y vencimiento quedan registrados. |
| Programar desde hoy | E2E | Las tareas abiertas sin fechas reciben fechas. |
| Compactar plan | E2E | Se reduce el plan respetando dependencias y días laborables. |
| Detectar sin fechas | E2E | El botón Sin fechas indica el conteo y filtra la vista. |
| Semana laboral | E2E | Se marcan días laborables y se guarda la configuración. |
| Exportar Gantt a PNG | E2E | Descarga una imagen PNG válida del Gantt filtrado. |
| Exportar Gantt a PDF | E2E | Descarga un PDF válido y paginado. |
| Exportar tareas y fechas a CSV | E2E | Descarga CSV con fechas, responsable, puntos y sprint. |
| Enlace de solo lectura | API/E2E | Crea un enlace público, oculta datos sensibles y se revoca al eliminarlo. |
| Vista imprimible | E2E | Lámina del proyecto con botón de impresión y estilos de impresión sin navegación. |
| Indicadores visuales de tareas | E2E | Vencida, sin responsable, sin fechas, bloqueada, dependencia incumplida y sobrecarga se ven en Tablero, Backlog, Gantt y Mi trabajo. |
| Horas laborables al día | E2E | La jornada se guarda y se conserva al reabrir. |
| Recálculo por no laborables | API/E2E | Las fechas se desplazan al siguiente día laborable. |
| Mover tarea completa | E2E | Conserva la duración original. |
| Línea de Hoy | Visual | Usa la fecha local del navegador. |
| Sprints completos | E2E | Se colapsan y se pueden expandir. |
| Estatus Implementada | API/E2E | Columna final disponible y reportada como completada. |

### 5.5 Tickets

| Caso | Tipo | Resultado esperado |
|---|---|---|
| Crear ticket | E2E | Clave `TCK-*` e historial. |
| Visibilidad | E2E/API | Solo creador, responsable o agente. |
| Filtros y vistas | E2E | Filtros y vista guardada funcionan. |
| Categorías | E2E | Categoría obligatoria y SLA por categoría. |
| Asignación | E2E | Aviso por chat y correo si aplica. |
| SLA y pausa | API | Vencimiento y pausa en En espera. |
| Adjuntos e historial | E2E | Archivos y eventos visibles. |
| Fusión de duplicados | E2E | Comentarios copiados y duplicado cerrado. |
| Acciones masivas | E2E | Actualización de varios tickets. |
| Respuestas rápidas | E2E | Plantillas creadas y usadas. |
| Satisfacción | E2E | Solo creador, una vez, 1–5. |
| Etiquetas y campos | E2E | Etiquetas y canal se guardan en el ticket. |
| Reportes | E2E/API | Métricas sobre tickets visibles. |
| Pausa SLA | E2E | El ticket muestra `pausado` en En espera y lo pierde al reanudar. |
| Agentes de soporte | API | Ven toda la cola. |

### 5.6 Chat y manual

| Caso | Tipo | Resultado esperado |
|---|---|---|
| Chat general/directo | E2E | Mensajes visibles. |
| Adjuntos | E2E | Archivo enviado. |
| Convertir mensaje en tarea | E2E | Modal con título precargado. |
| No leídos | API | Contador y limpieza al leer. |
| Manual de usuario | E2E | Se abre con el icono **?**, muestra índice, buscador y sección Introducción. |

## 6. Historial de liberaciones recientes

| Versión | Cambios principales | Estado |
|---|---|---|
| v0.1.84 | Satisfacción, reportes y etiquetas de tickets. | Producción verificada. |
| v0.1.85 | Colapso de sprints completos en Gantt. | Producción verificada. |
| v0.1.86 | Estatus Implementada, dependencias y ajustes de planificación. | Producción verificada. |
| v0.1.87 | Corrección de conteo de columnas y liberación de Implementada. | Producción verificada. |
| v0.1.88 | Ruta crítica, solapamientos y detección de ciclos. | Producción verificada. |
| v0.1.89 | Manual de usuario dentro de la aplicación. | Pendiente de verificación post-despliegue. |

> Las versiones y cambios se basan en los tags y commits del repositorio. La verificación post-despliegue se realiza contra `/api/version` y `/api/health`.

## 7. Evidencias

| Evidencia | Ubicación |
|---|---|
| Resultados backend | `BackendJava/target/surefire-reports/` |
| Resultados Playwright | `FrontendReact/test-results/` y `playwright-report/` |
| Artefactos CI | GitHub Actions |
| Versión desplegada | `GET /api/version` |
| Salud | `GET /api/health` |
| Logs de despliegue | GitHub Actions CD |
| Logs de aplicación | `docker logs tum-app` |
| Respaldos | `/opt/tum/respaldos/` |

## 8. Pruebas manuales de aceptación

Antes de cerrar una liberación, una persona distinta de quien implementó debe comprobar:

1. Login y carga del espacio.
2. Abrir una tarea y guardar un cambio.
3. Mover una tarjeta.
4. Abrir el Gantt y ver una dependencia.
5. Abrir **Tickets** y crear uno.
6. Abrir el **Manual de usuario** desde **?**.
7. Cerrar y volver a abrir la aplicación.

## 9. Riesgos y pendientes

- La prueba de no leídos se retiró de Playwright por inestabilidad en CI; se validó por API localmente. **`[PENDIENTE DE DOCUMENTAR]`** si se reincorpora como prueba backend estable.
- El rollback de producción no tiene procedimiento automatizado documentado. **`[PENDIENTE DE DOCUMENTAR]`**.
- La verificación de las políticas exactas de respaldo/restauración en producción se basa en scripts y documentación de `deploy/`; validar con operaciones.
- Algunos flujos de configuración de proyecto tienen etiquetas variables por proyecto; confirmar en la interfaz antes de documentar un nombre fijo.

## 10. Checklist operativo

El procedimiento completo está en [`CHECKLIST-LIBERACION.md`](CHECKLIST-LIBERACION.md).

## 11. Responsables

| Actividad | Responsable |
|---|---|
| Implementación | Equipo de desarrollo |
| Revisión funcional | Producto / soporte |
| Verificación de despliegue | DevOps |
| Aceptación de liberación | Responsable de producto |

---

*Última actualización: v0.1.89. Suite Playwright local: 49/49.*
