# Tickets en Tum

Los tickets de soporte se organizan en tres páginas dentro de un submenú del sidebar.
El objetivo es que la pantalla de trabajo diaria no cargue también la administración
del catálogo ni los indicadores.

## Navegación

En el sidebar, **Tickets** se despliega en:

- **Bandeja** — `#/tickets`
- **Reportes** — `#/tickets/reportes`
- **Configuración** — `#/tickets/configuracion`

El submenú se abre al entrar a Tickets y se cierra al salir de esas páginas.
Al hacer clic en **Tickets** desde otra sección se vuelve a la Bandeja.

## Bandeja

Es el lugar de trabajo del día a día. Conserva:

- búsqueda de tickets;
- filtros por estado, prioridad, categoría, responsable, creador, fechas y SLA vencido;
- presets **Todos**, **Mis tickets**, **Sin asignar** y **Vencidos**;
- vistas guardadas en el navegador;
- selección múltiple y acciones masivas;
- lista y detalle del ticket, con SLA, campos, etiquetas, adjuntos, historial,
  satisfacción, comentarios y compositor.

El botón **Respuestas rápidas** del compositor abre un selector para insertar una plantilla
en el comentario. La administración de esas plantillas vive en Configuración.

## Reportes

La antigua ventana de reportes ahora es una página con los indicadores de los tickets
visibles para la cuenta:

- total, abiertos, vencidos y resueltos;
- cumplimiento de SLA;
- resolución media;
- satisfacción y número de respuestas;
- distribución por estado, prioridad y categoría.

El botón **Actualizar** vuelve a consultar los indicadores.

## Configuración

Reúne dos catálogos del espacio:

- **Categorías** para clasificar y filtrar tickets.
- **Respuestas rápidas** para reutilizar textos en comentarios.

Ambos permiten crear y eliminar registros. Los cambios se reflejan de inmediato en la
Bandeja. Las respuestas rápidas se insertan desde el compositor de cualquier ticket.

## Archivos principales

```text
FrontendReact/src/components/Tickets.tsx                  Bandeja
FrontendReact/src/components/tickets/TicketReportsPage.tsx
FrontendReact/src/components/tickets/TicketSettingsPage.tsx
FrontendReact/src/styles/tickets.css
```

El backend de tickets no cambió: estas páginas consumen los mismos endpoints de siempre.
