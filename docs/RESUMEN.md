# Resumen en Tum

El Resumen es la portada del espacio de trabajo. Conserva el detalle de Trabajo y
añade una lectura breve de Planificación, Chat, Tickets y CRM.

## Alcance

Hay que distinguir dos niveles:

- **Trabajo y Planificación** pertenecen al **proyecto activo**.
- **Chat, Tickets y CRM** pertenecen al **espacio de trabajo**.

Cada tarjeta del pulso muestra a qué proyecto o espacio pertenece.

## Trabajo

El bloque principal se adapta al tipo de tablero del proyecto:

- **Scrum:** muestra el sprint activo, su avance en puntos, las tareas sin asignar
  y el próximo sprint.
- **Kanban:** muestra el flujo continuo del proyecto, las tareas terminadas,
  abiertas, puntos completados y pendientes. No depende de que exista un sprint.

El bloque **Carga del equipo** también usa las tareas abiertas del flujo Kanban
cuando el proyecto no es Scrum. **Mi trabajo** y **Actividad** siguen disponibles
para ambos tipos de tablero.

## Pulso del espacio

Después del bloque de Trabajo hay cuatro tarjetas:

- **Planificación:** próximo vencimiento, cumplimiento contra la línea base y
  tareas que requieren atención (vencidas o en riesgo). Abre el Gantt.
- **Chat:** total sin leer, separación entre general y directos, y primeras
  conversaciones directas pendientes. Abre el chat.
- **Tickets:** abiertos, vencidos y cumplimiento de SLA de los tickets visibles.
  Abre la Bandeja.
- **CRM:** pipeline abierto, oportunidades abiertas y leads activos. Abre el
  Embudo. Si el CRM no está activado o la cuenta no tiene acceso, muestra un
  estado explícito en lugar de una tarjeta vacía.

Cada tarjeta enlaza a su módulo; los datos se consultan con los endpoints
existentes de chat, reportes de tickets y CRM. Si una consulta falla, la tarjeta
muestra que no hay datos disponibles y las demás siguen funcionando.

## Archivos principales

```text
FrontendReact/src/components/Overview.tsx
FrontendReact/src/styles/overview.css
```
