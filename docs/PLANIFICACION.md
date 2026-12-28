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
