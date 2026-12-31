# Indicadores visuales de tareas

Las señales de riesgo viven en **Tablero**, **Backlog**, **Gantt**, **Mi trabajo**
y en la ficha de la tarea. Se calculan en el navegador con los datos del proyecto
y no cambian el estado ni las fechas de una tarea.

Solo se muestran en tareas abiertas. Una tarea terminada conserva su historial sin
ruido visual.

| Indicador | Regla |
|---|---|
| **Vencida** | La tarea abierta tiene fecha de vencimiento anterior a hoy. |
| **Sin responsable** | La tarea abierta no tiene `assignee`. |
| **Sin fechas** | La tarea abierta no tiene inicio ni vencimiento. |
| **Bloqueada** | La tarea abierta tiene al menos una predecesora `blocks` que sigue abierta. |
| **Dependencia incumplida** | La tarea abierta tiene inicio y una predecesora abierta termina ese mismo día o después. El trabajo empieza antes de que termine su bloqueo. |
| **Sobrecarga** | La tarea abierta está fechada y su responsable supera en alguna semana **20 pts u 8 tareas solapadas**. Es el mismo umbral de **Carga**. |

## Dónde se ven

- **Tarjetas del Tablero**: chips con icono y texto.
- **Backlog, Gantt y Mi trabajo**: iconos compactos con `title` y texto accesible;
  el Gantt conserva las etiquetas textuales de **Bloqueada** y **Dependencia**.
- **Ficha de la tarea**: detalle con el dato que dispara cada señal y, para los
  bloqueos, el enlace a la tarea predecesora.

El detalle de una señal también está en su `title`: puede incluir los días
transcurridos desde el vencimiento, las claves de las predecesoras o el umbral de
sobrecarga.

## Implementación

- Cálculo: `FrontendReact/src/lib/issueSignals.ts`.
- Presentación: `FrontendReact/src/components/IssueSignals.tsx`.
- Estilos: `FrontendReact/src/styles/signals.css`.
- Prueba E2E: `e2e/tum.spec.ts` → «muestra indicadores visuales de riesgo en las vistas de trabajo».

La sobrecarga usa el límite predeterminado de **Carga** (20 pts u 8 tareas por
semana). El ajuste manual de capacidad de esa pantalla no modifica las señales de
las demás vistas.
