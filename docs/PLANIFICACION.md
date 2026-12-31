# Planificación en Tum

Planificación se organiza en cuatro páginas dentro de un submenú del sidebar.
El Gantt queda como la superficie de trabajo; la capacidad, el cumplimiento y el
calendario dejan de compartir su cabecera y sus modales.

## Navegación

En el sidebar, **Planificación** se despliega en:

- **Gantt** — `#/planificacion`
- **Carga** — `#/planificacion/carga`
- **Cumplimiento** — `#/planificacion/cumplimiento`
- **Calendario** — `#/planificacion/calendario`

El submenú se abre al entrar a Planificación y se cierra al salir de esas páginas.
Al hacer clic en **Planificación** desde otra sección se vuelve al Gantt.

## Gantt

Es la mesa de trabajo temporal del proyecto. Conserva:

- zoom por día, semana, mes y trimestre;
- salto a una fecha y navegación por periodo;
- ancho de columnas temporales;
- filtros por responsable, estado, etiqueta y sprint;
- ocultar completadas y ver solo tareas sin fechas;
- programar desde hoy y compactar el plan;
- arrastre, redimensión y edición de duración de barras;
- dependencias, ruta crítica, línea de hoy, fines de semana y edición de tareas.

Los antiguos botones **Cumplimiento**, **Carga** y **Calendario** salieron de esta
pantalla.

## Exportar, compartir e imprimir

El botón **Exportar y compartir** de la cabecera del Gantt abre un panel con:

- **PNG** — imagen de alta resolución del Gantt filtrado y del periodo visible.
- **PDF** — documento paginado con la misma lámina del Gantt.
- **CSV** — tareas filtradas con clave, título, tipo, estado, prioridad,
  responsable, puntos, inicio, fin, duración y sprint.
- **Abrir vista imprimible** — lámina limpia del proyecto con estilos de impresión.
- **Enlace de solo lectura** — un enlace temporal para compartir el Gantt sin
  permitir edición.

La vista imprimible interna está en `#/planificacion/imprimible`. La vista pública
usa `#/compartir/{token}` y muestra solo los datos del Gantt: proyecto, grupos,
tareas, fechas, estado y puntos. No incluye correos, descripciones, responsables
ni el resto de miembros del espacio.

El enlace de solo lectura:

- lo crea o revoca un editor del proyecto desde el mismo panel;
- usa un token aleatorio guardado como hash SHA-256 en `gantt_share_links`;
- caduca a los **30 días**;
- revoca automáticamente el enlace anterior cuando se crea uno nuevo;
- se puede imprimir desde la propia vista pública.

La migración nueva es `V48__gantt_share_links.sql`. Las rutas de gestión son
`GET`, `POST` y `DELETE /api/projects/{projectId}/gantt-share`; la lectura pública
es `GET /api/share/gantt/{token}`.

## Carga

La página de Carga muestra la capacidad y las tareas comprometidas por persona y
semana. Conserva la capacidad semanal editable, la advertencia de sobrecarga y las
columnas de comprometido y disponible. Incluye navegación por periodo y el botón
**Hoy** para volver al rango inicial.

## Cumplimiento

La página de Cumplimiento compara la fecha planificada al iniciar el sprint contra
la fecha real o el pronóstico. Muestra el avance, los indicadores de en plazo, en
riesgo y retrasado, y la tabla de desviaciones por tarea.

## Calendario

El calendario del equipo dejó de ser un modal y ahora es una página. Permite:

- registrar vacaciones y días no laborables;
- configurar la semana laboral;
- definir las horas laborables al día;
- consultar las ausencias registradas.

## Archivos principales

```text
FrontendReact/src/components/Gantt.tsx                  Gantt, Carga y Cumplimiento
FrontendReact/src/components/TeamCalendarPage.tsx       Calendario
FrontendReact/src/styles/planning.css
```

El backend no cambió: las páginas consumen los mismos endpoints de planificación y
calendario.
