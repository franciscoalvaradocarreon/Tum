# Trabajo en Tum

**Trabajo** es el grupo del sidebar que reúne las vistas del proyecto centradas en
la tarea. No fusiona sus contenidos: cada una conserva su propósito, su página y su
URL.

## Navegación

El grupo aparece después de **Resumen** y contiene:

- **Tablero** — `#/tablero`
- **Backlog** — `#/backlog`
- **Roadmap** — `#/roadmap`
- **Informes** — `#/informes`

El grupo inicia abierto para que el Tablero siga a un clic. Se puede colapsar con
el botón **Trabajo** y vuelve a abrirse al pulsarlo de nuevo. La vista activa se
marca dentro del submenú y cada opción cierra la navegación en móvil.

**Planificación** sigue siendo un grupo hermano, no un subgrupo de Trabajo: ahí
viven el tiempo, la capacidad, el cumplimiento y el calendario. **Chat**,
**Tickets** y **CRM** conservan su lugar y comportamiento.

## Qué aporta el agrupamiento

- El sidebar pasa de nueve entradas de primer nivel a seis: Resumen, Trabajo,
  Planificación, Chat, Tickets y CRM.
- Tablero, Backlog, Roadmap e Informes se leen como modos de mirar las mismas
  tareas: ejecución, prioridad, horizonte y medición.
- Las rutas existentes no cambian y no se tocó el backend.

## Archivo principal

```text
FrontendReact/src/components/Sidebar.tsx
```
