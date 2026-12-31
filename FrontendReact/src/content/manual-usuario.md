---
title: Manual de usuario de Tum
aliases:
  - Manual Tum
  - Guía de usuario Tum
tags:
  - tum
  - manual
  - producto
---

# Manual de usuario de Tum

> [!info] Sobre este manual
> Este manual describe las funciones disponibles en la interfaz de Tum y está pensado para leerse en Obsidian. Las capturas provienen del entorno de demostración; los nombres, proyectos y tareas de ejemplo pueden variar en tu espacio.
>
> Cuando un detalle de la interfaz o de un flujo no puede confirmarse con las pantallas o el comportamiento documentado, se indica con **`[PENDIENTE DE DEFINIR]`** en lugar de suponerlo.

## Contenido

1. [Introducción](#1-introducción)
2. [Primeros pasos y acceso](#2-primeros-pasos-y-acceso)
3. [Módulos y funcionalidades](#3-módulos-y-funcionalidades)
   - [3.1 Espacios de trabajo](#31-espacios-de-trabajo)
   - [3.2 Proyectos y equipo](#32-proyectos-y-equipo)
   - [3.3 Resumen](#33-resumen)
   - [3.4 Tablero](#34-tablero)
   - [3.5 Backlog y sprints](#35-backlog-y-sprints)
   - [3.6 Tareas y su detalle](#36-tareas-y-su-detalle)
   - [3.7 Planificación y Gantt](#37-planificación-y-gantt)
   - [3.8 Roadmap](#38-roadmap)
   - [3.9 Chat](#39-chat)
   - [3.10 Tickets](#310-tickets)
   - [3.11 Informes](#311-informes)
   - [3.12 Notificaciones, búsqueda y preferencias](#312-notificaciones-búsqueda-y-preferencias)
4. [Preguntas frecuentes y solución de problemas](#4-preguntas-frecuentes-y-solución-de-problemas)

---

# 1. Introducción

## 1.1 Bienvenida

Tum es una aplicación para organizar el trabajo de un equipo en un solo lugar. Permite pasar de una idea o solicitud a una tarea planificada, ejecutarla en un tablero, comunicar avances y revisar resultados.

Con Tum puedes:

- organizar el trabajo en **espacios** y **proyectos**;
- planificar **sprints** y mover trabajo entre **Backlog**, **Tablero** y **Planificación**;
- crear tareas, historias, errores, épicas y subtareas;
- asignar responsables, fechas, prioridades, etiquetas y campos personalizados;
- conversar en un **Chat** general o por mensaje directo;
- registrar solicitudes de soporte mediante **Tickets**;
- revisar el avance en **Resumen** e **Informes**.

## 1.2 Qué problema resuelve

Tum evita depender de varias herramientas separadas para responder preguntas como:

- ¿Qué estamos haciendo este sprint?
- ¿Quién tiene asignada cada tarea?
- ¿Qué está bloqueado?
- ¿Qué se entregó y qué sigue pendiente?
- ¿Qué solicitudes de soporte están abiertas?
- ¿Cómo va el equipo?

## 1.3 Lo que necesitas para empezar

- Un navegador actualizado.
- Una cuenta de Tum.
- Pertenecer a un espacio de trabajo.
- Idealmente, pertenecer a uno o más proyectos.

> [!important] Cuentas
> Las cuentas nuevas entran por invitación. Tum no muestra un registro público desde la pantalla de acceso.

## 1.4 Conceptos básicos

| Concepto | Qué significa |
|---|---|
| **Espacio de trabajo** | Contenedor principal. Agrupa proyectos, personas, chat y tickets. |
| **Proyecto** | Agrupación de trabajo con su propio tablero, backlog, sprints y equipo. |
| **Tarea** | Unidad de trabajo. Puede ser épica, historia, tarea, error o subtarea. |
| **Sprint** | Periodo de trabajo con inicio y fin. |
| **Backlog** | Trabajo que todavía no está comprometido en un sprint. |
| **Columna** | Estado del flujo del tablero. Se configura por proyecto. |
| **Ticket** | Solicitud de soporte general del espacio, separada de los proyectos. |

---

# 2. Primeros pasos y acceso

## 2.1 Iniciar sesión

**Objetivo:** entrar a Tum con tu cuenta.

1. Abre la dirección de Tum que te proporcionó tu equipo.
2. En el campo **Correo**, escribe tu correo.
3. En el campo **Contraseña**, escribe tu contraseña.
4. Haz clic en **Entrar**.

**Resultado esperado:** Tum abre el **Resumen** del espacio de trabajo activo.

> [!tip] Consejo
> Si trabajas en más de un espacio, usa el selector de espacio en la esquina superior izquierda para cambiar de uno a otro.

![Pantalla de acceso a Tum](imagenes/acceso.png)

## 2.2 Recuperar la contraseña

**Objetivo:** restablecer tu contraseña si no puedes entrar.

1. En la pantalla de acceso, haz clic en la opción de recuperación de contraseña.
2. Escribe el correo de tu cuenta.
3. Envía la solicitud.
4. Abre el enlace que recibas y define una nueva contraseña.
5. Vuelve a la pantalla de acceso e inicia sesión con la nueva contraseña.

**Resultado esperado:** puedes entrar con la contraseña nueva.

> [!warning] Advertencia
> El enlace de recuperación es temporal. Si no lo usas a tiempo, solicita uno nuevo.
>
> El remitente y el asunto exacto del correo dependen de la configuración de correo de tu organización. **`[PENDIENTE DE DEFINIR]`**

## 2.3 Conocer la pantalla principal

Al entrar, Tum muestra una barra lateral y una barra superior.

### Barra lateral

Incluye:

- selector del **espacio de trabajo**;
- **Resumen**;
- **Tablero**;
- **Backlog**;
- **Roadmap**;
- **Planificación**;
- **Chat**;
- **Tickets**;
- **Informes**;
- lista de **Proyectos**;
- accesos inferiores a preferencias, ayuda y perfil. El icono **?** abre este manual dentro de Tum.

### Barra superior

Incluye:

- ruta de la pantalla actual;
- icono de **notificaciones**;
- icono de **personas** o equipo;
- buscador global **Buscar**;
- botón **Nueva tarea**.

> [!tip] Atajo
> Puedes abrir la búsqueda global con **Ctrl K** desde la mayoría de las pantallas.

## 2.4 Cambiar de espacio de trabajo

**Objetivo:** trabajar con otro espacio sin cerrar sesión.

1. Haz clic en el selector de espacio de la esquina superior izquierda.
2. Elige el espacio deseado.

**Resultado esperado:** la barra lateral, los proyectos y el Resumen cambian al espacio seleccionado.

## 2.5 Cerrar sesión

**Objetivo:** salir de tu cuenta de forma segura.

1. Abre el menú de tu perfil, en la parte inferior de la barra lateral.
2. Elige **Cerrar sesión**.

**Resultado esperado:** vuelves a la pantalla de acceso.

> [!tip] Equipos compartidos
> Si usas una computadora compartida, cierra sesión al terminar. También puedes usar las opciones de seguridad de la cuenta para cerrar sesiones en otros dispositivos.

---

# 3. Módulos y funcionalidades

## 3.1 Espacios de trabajo

### 3.1.1 Entender el espacio de trabajo

El espacio es el nivel más alto de Tum. Agrupa:

- personas;
- proyectos;
- chat;
- tickets;
- categorías y respuestas rápidas de soporte.

Un proyecto pertenece a un espacio. Los tickets también son del espacio, aunque pueden vincularse a tareas de cualquier proyecto del mismo espacio.

### 3.1.2 Ver o editar el nombre del espacio

**Objetivo:** identificar o renombrar el espacio.

1. Abre el menú del espacio en la barra lateral.
2. Entra a **Ajustes del espacio** o a la opción equivalente de administración. **`[PENDIENTE DE DEFINIR]`**
3. Revisa el campo **Nombre del espacio**.
4. Si tienes permiso, edita el nombre y haz clic en **Guardar**.

**Resultado esperado:** el nombre actualizado aparece en la barra lateral.

> [!warning] Permisos
> Solo el propietario del espacio puede administrar personas, agentes de soporte y la eliminación del espacio.

## 3.2 Proyectos y equipo

### 3.2.1 Crear un proyecto

**Objetivo:** crear un contenedor de trabajo nuevo.

1. En la sección **Proyectos** de la barra lateral, haz clic en el botón **+**.
2. Escribe el nombre del proyecto.
3. Completa la descripción, si corresponde.
4. Elige la plantilla o el tipo de tablero disponibles. **`[PENDIENTE DE DEFINIR]`**
5. Confirma la creación.

**Resultado esperado:** el proyecto aparece en la lista lateral y abre su tablero.

> [!tip] Plantillas
> Tum incluye plantillas de Producto, Marketing y Soporte. La disponibilidad de cada plantilla puede variar según la versión y el espacio. **`[PENDIENTE DE DEFINIR]`**

### 3.2.2 Abrir un proyecto

1. Haz clic en el nombre del proyecto en la barra lateral.
2. Usa las pestañas o el menú para moverte entre **Resumen**, **Tablero**, **Backlog**, **Roadmap**, **Planificación**, **Informes** y demás vistas.

### 3.2.3 Administrar las personas del proyecto

**Objetivo:** dar acceso al proyecto y definir qué puede hacer cada persona.

1. Abre el proyecto.
2. Entra a **Equipo** o al panel de miembros. **`[PENDIENTE DE DEFINIR]`**
3. Elige una persona del espacio que aún no esté en el proyecto.
4. Asígnale un rol.
5. Guarda el cambio.

**Roles del proyecto:**

| Rol | Uso principal |
|---|---|
| **Manager** | Administra el proyecto, personas, columnas y configuración. |
| **Miembro** | Crea y edita trabajo del proyecto. |
| **Comentarista** | Puede comentar, pero no modificar el trabajo. |
| **Lector** | Solo consulta. |

**Resultado esperado:** la persona aparece en el equipo con el rol elegido.

> [!warning] Regla de managers
> El proyecto debe conservar al menos un **Manager**. Si intentas quitar al último, Tum lo impide.

### 3.2.4 Invitar a una persona por correo

**Objetivo:** incorporar a alguien que todavía no tiene acceso.

1. Abre el panel de equipo del proyecto o del espacio.
2. En **Invitar por correo**, escribe el correo.
3. Elige el rol si la pantalla lo solicita.
4. Haz clic en **Invitar**.

**Resultado esperado:** la invitación queda pendiente hasta que la persona la acepte.

> [!note] Invitaciones pendientes
> Un manager puede ver y revocar invitaciones pendientes desde el mismo panel.

### 3.2.5 Crear un proyecto privado

**Objetivo:** limitar la visibilidad del proyecto a sus miembros.

1. Al crear o editar el proyecto, activa la opción de proyecto privado. **`[PENDIENTE DE DEFINIR]`**
2. Agrega a las personas que deben tener acceso.
3. Guarda.

**Resultado esperado:** el proyecto deja de ser visible para el resto del espacio.

## 3.3 Resumen

### 3.3.1 Revisar el estado del sprint

**Objetivo:** saber cómo va el trabajo del sprint actual.

1. Haz clic en **Resumen** en la barra lateral.
2. Revisa la tarjeta del sprint actual:
   - puntos completados;
   - puntos restantes;
   - puntos en curso;
   - tareas sin asignar.
3. Consulta **Mi trabajo**, **Actividad** y **Carga del equipo**.

**Resultado esperado:** obtienes una visión rápida del avance y de lo que requiere atención.

![Resumen del espacio](imagenes/resumen.png)

> [!tip] Buen momento para revisarlo
> Usa **Resumen** al comenzar la semana y antes de la reunión diaria o del cierre de sprint.

### 3.3.2 Abrir una tarea desde Mi trabajo

1. En **Mi trabajo**, localiza la tarea.
2. Haz clic en su título o clave.
3. Revisa o edita el detalle.

### 3.3.3 Abrir el tablero desde el Resumen

1. Haz clic en **Ver tablero**.
2. Se abre el **Tablero** del proyecto activo.

## 3.4 Tablero

### 3.4.1 Entender el tablero

El tablero muestra las tareas de un sprint o proyecto organizadas en columnas.

Las columnas habituales son:

```text
Por hacer → En curso → En revisión → Listo → Implementada
```

> [!note] Nombres variables
> Las columnas se configuran por proyecto. Algunos proyectos pueden llamar **Implementado** a la columna final. **`[PENDIENTE DE DEFINIR]`** si tu proyecto usa otro nombre.

### 3.4.2 Crear una tarea desde el tablero

**Objetivo:** agregar trabajo al sprint sin salir del tablero.

1. Abre **Tablero**.
2. En la columna **Por hacer**, haz clic en **+ Añadir tarea** o en el botón **+** del encabezado de la columna.
3. Escribe el título.
4. Completa los campos disponibles.
5. Confirma.

**Resultado esperado:** la tarjeta aparece en la columna seleccionada.

> [!tip] Alta rápida
> Si solo escribes el título, puedes completar responsable, puntos, etiquetas y fechas después desde el detalle de la tarea.

### 3.4.3 Mover una tarjeta entre columnas

**Objetivo:** actualizar el estado del trabajo.

1. Arrastra la tarjeta de una columna a otra.
2. Suelta cuando la columna de destino esté resaltada.

**Resultado esperado:** la tarea cambia de estado y de columna.

> [!warning] Límite WIP
> Si una columna tiene un límite WIP, Tum puede impedir que agregues más tarjetas de las permitidas. Respeta el límite o mueve trabajo existente antes de agregar otro.

### 3.4.4 Cambiar el estado desde el detalle

1. Abre la tarjeta.
2. En el campo de estado, elige la nueva columna.
3. El cambio se guarda automáticamente.

### 3.4.5 Filtrar el tablero

**Objetivo:** concentrarte en un subconjunto del trabajo.

1. Usa el selector **Todo el equipo** para filtrar por responsable.
2. Usa **Toda prioridad** para filtrar por prioridad.
3. Usa **Sin swimlanes** para cambiar la agrupación visual.
4. Ajusta los filtros adicionales disponibles.

**Resultado esperado:** el tablero muestra solo las tarjetas que cumplen el filtro.

> [!tip] Filtros guardados
> Tum conserva filtros de tablero por proyecto y usuario en el navegador.

### 3.4.6 Usar swimlanes

1. En el selector de swimlanes, elige agrupar por **épica** o por **responsable**.
2. Revisa cada carril horizontal.

**Resultado esperado:** las tarjetas se agrupan dentro de cada columna según el criterio elegido.

### 3.4.7 Reasignar una tarea arrastrando

1. Agrupa el tablero **Por responsable**.
2. Arrastra una tarjeta desde su carril actual.
3. Suéltala sobre el encabezado del carril de otra persona.

**Resultado esperado:** la tarea cambia de responsable y aparece en el carril de destino. Si la sueltas en **Sin responsable**, queda sin asignar.

### 3.4.8 Deshacer y rehacer un movimiento

**Objetivo:** revertir el último cambio de sprint o de columna de una tarea.

1. Abre la tarea.
2. En **Historial**, haz clic en **Deshacer**.
3. Para recuperar el movimiento, haz clic en **Rehacer**.

**Resultado esperado:**

- **Deshacer** devuelve la tarea a su sprint, columna y estado anteriores;
- **Rehacer** vuelve a aplicar el movimiento;
- el historial registra quién realizó el cambio y cuándo;
- si después haces otro movimiento, el historial de rehacer anterior se invalida.

### 3.4.9 Configurar columnas

**Objetivo:** adaptar el flujo del proyecto.

1. En el tablero, haz clic en **Columnas**.
2. Agrega una columna con **+** o edita una existente.
3. Define:
   - nombre;
   - estado de reporte;
   - orden;
   - límite WIP.
4. Guarda.

**Resultado esperado:** la columna aparece en el orden configurado.

> [!important] Columna Implementada
> Para distinguir “Listo” de “ya está en producción”, el proyecto puede tener una columna final **Implementada** con estado de reporte `implemented`. Si tu proyecto ya tiene una columna llamada **Implementado** configurada como “Listo”, revisa con tu administrador cuál deben usar para no duplicar la etapa final. **`[PENDIENTE DE DEFINIR]`**

### 3.4.10 Configurar transiciones

1. Haz clic en **Transiciones**.
2. Marca las combinaciones de estados permitidas.
3. Guarda.

**Resultado esperado:** si hay reglas, solo se permiten las transiciones marcadas. Si no hay reglas, el flujo es libre.

### 3.4.11 Cambiar entre Scrum y Kanban

1. En el tablero, haz clic en **Cambiar a Kanban** o **Cambiar a Scrum**.
2. Confirma el cambio si se solicita.

**Resultado esperado:** el tablero cambia de modo. Kanban muestra el flujo continuo; Scrum se organiza por sprint.

### 3.4.12 Finalizar un sprint

**Objetivo:** cerrar el periodo de trabajo actual.

1. Abre el **Tablero** del sprint activo.
2. Haz clic en **Finalizar sprint**.
3. Revisa el resumen y confirma.

**Resultado esperado:** el sprint se cierra y el trabajo pendiente queda disponible para el siguiente sprint o el backlog.

> [!warning] Antes de finalizar
> Revisa las tareas sin terminar y decide si se mueven al siguiente sprint o vuelven al backlog. Tum puede solicitar esa decisión. **`[PENDIENTE DE DEFINIR]`**

### 3.4.13 Editar la descripción del sprint

1. En el encabezado del sprint, haz clic en el lápiz junto al nombre. **`[PENDIENTE DE DEFINIR]`**
2. Escribe la descripción.
3. Guarda.

## 3.5 Backlog y sprints

### 3.5.1 Entender el Backlog

El **Backlog** contiene:

- épicas;
- backlog general;
- sprints futuros;
- el sprint activo;
- trabajo sin sprint.

### 3.5.2 Crear un sprint

**Objetivo:** preparar el siguiente periodo de trabajo.

1. Abre **Backlog**.
2. Haz clic en **+ Crear sprint**.
3. Revisa el nombre y las fechas propuestas.
4. Confirma.

**Resultado esperado:** aparece un nuevo sprint en estado futuro.

### 3.5.3 Mover tareas entre backlog y sprint

1. Localiza la tarea.
2. Arrástrala al sprint o al grupo **Backlog**.
3. Suelta.

**Resultado esperado:** la tarea cambia de grupo.

> [!tip] Ordenar
> Puedes usar los controles de subir y bajar para ajustar el orden manual de las tareas.

### 3.5.4 Iniciar un sprint

1. Abre el sprint futuro.
2. Haz clic en la acción para **Iniciar sprint**.
3. Confirma.

**Resultado esperado:** el sprint pasa a ser el activo y aparece en el tablero.

### 3.5.5 Buscar y filtrar en el Backlog

1. Escribe en el campo de filtro, por ejemplo:

```text
status:todo priority:high label:api
```

2. Presiona **Enter**.
3. Opcionalmente, guarda el filtro con **Guardar filtro**.
4. Usa **Filtros guardados** para recuperarlo después.

**Resultado esperado:** el backlog muestra solo las tareas que coinciden.

![Backlog y sprints](imagenes/backlog.png)

### 3.5.6 Acciones masivas en el Backlog

1. Selecciona una o varias tareas con sus casillas.
2. Elige una acción:
   - mover de sprint;
   - cambiar prioridad;
   - cambiar responsable;
   - clonar;
   - eliminar.
3. Confirma si se solicita.

**Resultado esperado:** la acción se aplica a todas las tareas seleccionadas.

> [!warning] Eliminación
> Eliminar una tarea es una acción destructiva. Revisa la selección antes de confirmar.

## 3.6 Tareas y su detalle

### 3.6.1 Crear una tarea

**Objetivo:** registrar trabajo nuevo.

1. Haz clic en **Nueva tarea** en la barra superior o en **+ Añadir tarea** dentro de una columna.
2. Escribe el **Título**.
3. Completa la descripción.
4. Define:
   - tipo;
   - estado;
   - prioridad;
   - responsable;
   - puntos;
   - sprint;
   - fechas.
5. Guarda.

**Resultado esperado:** la tarea aparece en el tablero, backlog y planificación según sus fechas y sprint.

### 3.6.2 Abrir y editar una tarea

1. Haz clic en una tarjeta o en el título de una tarea.
2. En el panel de detalle, edita el campo que necesites.
3. Los cambios se guardan automáticamente.

> [!tip] El historial
> Los cambios importantes quedan registrados en **Historial** con quién los hizo y el valor anterior y nuevo.

### 3.6.3 Crear una jerarquía

Tipos disponibles:

- **Épica**;
- **Historia**;
- **Tarea**;
- **Error**;
- **Subtarea**.

**Objetivo:** relacionar trabajo de distinto nivel.

1. Abre una épica o una tarea.
2. Usa la acción para crear una **Historia** o **Subtarea**.
3. Completa el título y guarda.

**Resultado esperado:** la nueva tarea aparece anidada en la jerarquía.

> [!note] Herencia
> Las subtareas heredan el sprint de su tarea padre. **`[PENDIENTE DE DEFINIR]`** si tu proyecto personalizó esta regla.

### 3.6.4 Asignar responsable, prioridad y puntos

1. Abre la tarea.
2. En **Responsable**, elige una persona.
3. En **Prioridad**, elige **Urgente**, **Alta**, **Media** o **Baja**.
4. En **Puntos**, selecciona la estimación.

**Resultado esperado:** la tarjeta muestra el responsable y los puntos; el Resumen y los Informes se actualizan.

Los cambios de fecha de inicio y vencimiento también quedan en el **Historial** con la persona y el momento del cambio.

### 3.6.5 Definir fechas de planificación

1. Abre la tarea.
2. En **Fecha de inicio**, selecciona el día de inicio.
3. En **Fecha de vencimiento**, selecciona el día de fin.
4. Cierra el detalle o guarda.

**Resultado esperado:** la tarea aparece en el Gantt.

> [!warning] Fechas
> La fecha de fin no debe ser anterior a la fecha de inicio.

### 3.6.6 Relacionar tareas

En **Enlaces** puedes usar:

- **Se relaciona con**;
- **Bloquea a**;
- **Duplica a**.

**Objetivo:** dejar explícita la relación entre dos tareas.

1. Abre la tarea de origen.
2. En **Tipo de enlace**, elige el tipo.
3. En **Tarea para enlazar**, elige la otra tarea.
4. Haz clic en **Enlazar**.

**Resultado esperado:** el enlace aparece en la sección **Enlaces** de ambas tareas.

### 3.6.7 Crear una dependencia

**Objetivo:** indicar que una tarea no debe empezar hasta que otra termine.

1. Abre la tarea que **bloquea**.
2. En **Enlaces**, elige **Bloquea a**.
3. Selecciona la tarea que depende de ella.
4. Haz clic en **Enlazar**.

**Resultado esperado:**

- el Gantt muestra una flecha de la predecesora a la sucesora;
- la sucesora muestra **Bloqueada** mientras la predecesora está abierta;
- si las fechas se solapan, se muestra la advertencia de solapamiento.

> [!warning] No se puede crear un ciclo
> Si la relación genera un ciclo, Tum muestra un mensaje y no guarda el enlace.

### 3.6.8 Comentar y mencionar

1. Abre la tarea.
2. Escribe en el campo de comentario.
3. Para mencionar a alguien, escribe **@** y selecciona a la persona.
4. Haz clic en **Comentar**.

**Resultado esperado:** el comentario aparece y la persona mencionada recibe una notificación.

> [!tip] Edición
> El autor del comentario puede editarlo o eliminarlo. Los managers también pueden eliminar comentarios.

### 3.6.9 Adjuntar archivos

1. Abre la tarea.
2. En la sección de adjuntos, haz clic en **Adjuntar archivo**.
3. Selecciona un archivo permitido.
4. Espera a que termine la carga.

**Resultado esperado:** el archivo queda disponible para las personas con acceso.

> [!warning] Límite
> Tum acepta imágenes, PDF, texto, CSV, ZIP y documentos de Office, con un límite de **10 MB** por archivo. El tipo exacto permitido puede variar según la configuración. **`[PENDIENTE DE DEFINIR]`**

### 3.6.10 Seguir una tarea

1. Abre la tarea.
2. Activa **Seguir** o el icono de seguimiento.
3. Revisa la campana de notificaciones cuando haya cambios.

**Resultado esperado:** recibes novedades de la tarea sin tener que abrirla.

### 3.6.11 Crear una tarea recurrente

1. Abre la tarea.
2. En **Recurrencia**, elige diaria, semanal o mensual.
3. Guarda.

**Resultado esperado:** Tum crea la siguiente ocurrencia según la recurrencia configurada.

> [!note] Reglas exactas
> La hora de generación y el comportamiento en días no laborables son **`[PENDIENTE DE DEFINIR]`**.

### 3.6.12 Usar campos personalizados

1. Abre la tarea de un proyecto que tenga campos personalizados.
2. En la sección de campos, completa:
   - texto;
   - número;
   - lista de opciones.
3. Guarda.

**Resultado esperado:** los valores se conservan en la tarea y pueden usarse en filtros. **`[PENDIENTE DE DEFINIR]`** si tu proyecto aún no tiene campos configurados.

## 3.7 Planificación y Gantt

### 3.7.1 Entender el Gantt

**Planificación** muestra las tareas con fechas en una línea de tiempo.

Cada barra representa una tarea. Los fines de semana se sombrean y la línea vertical marca **Hoy**.

La cabecera con los meses y los días permanece visible mientras te desplazas hacia abajo por el Gantt.

> [!note] Proyectos Kanban
> Aunque el proyecto no use sprints, sus tareas aparecen agrupadas en **Sin sprint**. Las que todavía no tienen fechas se muestran como **Sin fechas** y puedes abrirlas para planificarlas.

![Planificación con dependencias](imagenes/planificacion.png)

### 3.7.2 Ajustar fechas arrastrando una barra

**Objetivo:** reprogramar una tarea sin editar el formulario.

1. Abre **Planificación**.
2. Coloca el cursor sobre una barra.
3. Arrastra la barra a la izquierda o derecha.
4. Suelta.

**Resultado esperado:** la tarea se mueve el número de días arrastrados y se guarda.

> [!tip] Teclado
> También puedes seleccionar una barra y usar las flechas **←** y **→** para moverla un día.

### 3.7.3 Cambiar solo la fecha de inicio

**Objetivo:** ampliar o reducir una tarea desde su borde izquierdo sin mover el final.

1. Abre **Planificación**.
2. Coloca el cursor sobre el **borde izquierdo** de una barra. Aparece una guía de arrastre.
3. Arrastra hacia la izquierda para adelantar el inicio o hacia la derecha para retrasarlo.
4. Suelta.

**Resultado esperado:**

- cambia solo la **fecha de inicio**;
- la **fecha de vencimiento** se conserva;
- no puedes mover el inicio más allá del vencimiento;
- aparece el aviso **Inicio actualizado**.

> [!tip] Mover toda la tarea
> Para mover la tarea completa, arrastra desde el centro de la barra. Para cambiar solo el inicio, arrastra desde el borde izquierdo. Al mover la tarea completa se conserva su duración.

### 3.7.4 Cambiar solo la fecha de fin

**Objetivo:** ampliar o reducir una tarea desde su borde derecho sin mover el inicio.

1. Abre **Planificación**.
2. Coloca el cursor sobre el **borde derecho** de una barra. Aparece una guía de arrastre.
3. Arrastra hacia la derecha para extender el fin o hacia la izquierda para adelantarlo.
4. Suelta.

**Resultado esperado:**

- cambia solo la **fecha de vencimiento**;
- la **fecha de inicio** se conserva;
- el fin no puede quedar antes del inicio;
- aparece el aviso **Fin actualizado**.

### 3.7.5 Cambiar la duración directamente

**Objetivo:** modificar los días de una tarea sin moverla de su fecha de inicio.

1. Abre **Planificación**.
2. Pasa el cursor sobre una barra.
3. Haz clic en el indicador de duración, por ejemplo **5d**, a la derecha de la barra.
4. Escribe la nueva duración en días.
5. Presiona **Enter** o haz clic en **Guardar**.

**Resultado esperado:**

- la **fecha de inicio** se conserva;
- la **fecha de vencimiento** se recalcula;
- aparece el aviso **Duración actualizada**;
- la nueva duración se refleja en el ancho de la barra.

> [!note] Rango
> La duración debe ser de al menos 1 día y como máximo 365 días. La validación exacta puede variar. **`[PENDIENTE DE DEFINIR]`**

### 3.7.6 Crear una tarea con fechas desde el Gantt

1. Usa **Nueva tarea** o **+ Añadir tarea**.
2. Define **Fecha de inicio** y **Fecha de vencimiento**.
3. La nueva tarea aparece en la planificación.

### 3.7.7 Ver dependencias

Si existe una relación **Bloquea a**, el Gantt dibuja una flecha.

- La tarea que bloquea es el origen.
- La tarea dependiente es el destino.
- Si la predecesora está abierta, la dependiente muestra **Bloqueada**.

### 3.7.8 Resaltar la ruta crítica

La ruta crítica se calcula automáticamente.

1. Asegúrate de que las tareas tengan fechas.
2. Crea dependencias **Bloquea a**.
3. Abre **Planificación**.

**Resultado esperado:** las barras y flechas de la cadena de mayor duración se resaltan. Arriba aparece el aviso de ruta crítica.

> [!note] Alcance
> La ruta crítica actual considera duración y dependencias. No considera todavía fines de semana, festivos ni capacidad de personas.

### 3.7.9 Advertencia de solapamiento

Si una tarea dependiente empieza antes o el mismo día en que termina su predecesora:

- la tarea muestra **Solapada** en el Gantt;
- el detalle del enlace muestra **Solapa fechas**.

> [!tip] Corregir
> Mueve la tarea dependiente o ajusta sus fechas hasta que empiece después del fin de la predecesora.

### 3.7.10 Reprogramación automática

Al mover una predecesora:

1. Sus dependientes directas se desplazan para comenzar el día siguiente al nuevo fin.
2. Se conserva la duración de cada dependiente.
3. Si una dependiente no tiene fechas, no se mueve.

> [!note] Dependencias en cascada
> La reprogramación actual aplica a dependientes directas. La cascada de varios niveles es **`[PENDIENTE DE DEFINIR]`** o puede no estar disponible en tu versión.

### 3.7.11 Contraer sprints completos

1. En el Gantt, localiza el encabezado de un sprint.
2. Haz clic en la flecha.
3. El sprint se contrae; las tareas se ocultan.
4. Vuelve a hacer clic para expandirlo.

**Resultado esperado:** los sprints con todas sus tareas terminadas se contraen automáticamente para priorizar lo pendiente.

### 3.7.12 Navegar, cambiar el zoom y saltar a una fecha

**Objetivo:** ajustar la escala temporal y mover la vista a otro periodo.

1. En **Planificación**, usa los botones **Día**, **Semana**, **Mes** o **Trimestre** para cambiar la escala.
2. Usa las flechas **Periodo anterior** y **Periodo siguiente** para desplazarte.
3. Para ir a una fecha concreta, selecciona la fecha en **Ir a fecha**. La vista se mueve al instante.
4. Usa **Hoy** para volver al periodo actual.

**Resultado esperado:** el ancho de los días, las barras y la cabecera se ajustan a la escala elegida; la vista se centra en la fecha buscada.

> [!tip] Detalle por escala
> **Día** muestra más espacio por fecha. **Semana**, **Mes** y **Trimestre** comprimen la línea de tiempo para ver un periodo más amplio. En Mes y Trimestre se ocultan los números de día para evitar ruido visual.

> [!note] Zona horaria
> La línea de **Hoy** usa la fecha local del navegador. Si tu equipo trabaja en otra zona horaria, revisa la fecha con tu administrador.

### 3.7.13 Filtrar, ocultar completadas y ajustar el ancho

**Objetivo:** concentrarte en las tareas y el periodo que necesitas revisar.

1. En **Planificación**, usa los filtros **Responsable**, **Estado**, **Etiqueta** y **Sprint**.
2. Activa **Ocultar completadas** para retirar del Gantt las tareas con estado final.
3. Usa **Ancho de columnas temporales** para elegir **Compacto**, **Normal** o **Amplio**.
4. Limpia los filtros volviendo a **Todos** en cada selector.

**Resultado esperado:** el Gantt muestra solo las tareas que coinciden y conserva el ancho de tiempo elegido.

> [!tip] Combinar filtros
> Puedes combinar responsable, estado, etiqueta y sprint. Si el resultado queda vacío, Tum muestra **Sin tareas planificadas**.

### 3.7.14 Registrar vacaciones y días no laborables

**Objetivo:** descontar ausencias del equipo al planificar.

1. Abre **Planificación**.
2. Haz clic en **Calendario**.
3. Elige **Vacaciones** o **Día no laborable**.
4. Selecciona la persona y el rango **Desde / Hasta**.
5. Agrega una nota opcional y pulsa **Registrar**.

**Resultado esperado:** la ausencia aparece en **Ausencias registradas** y se conserva para las siguientes sesiones.

> [!note] Permisos
> Solo la persona propietaria del espacio puede registrar **días no laborables** o vacaciones de otra persona. Cada integrante puede registrar sus propias vacaciones. **`[PENDIENTE DE DEFINIR]`** si se amplían los permisos.

### 3.7.15 Configurar la semana laboral y recalcular fechas

**Objetivo:** indicar qué días son laborables para el espacio.

1. Abre **Planificación → Calendario**.
2. En **Semana laboral**, marca los días que se trabajan.
3. Define **Horas laborables al día**.
4. Pulsa **Guardar semana**.

**Resultado esperado:**

- los días desmarcados se tratan como no laborables;
- la jornada diaria se guarda para el espacio;
- las fechas de tareas que caen en días no laborables se recalculan automáticamente;
- lo mismo ocurre al registrar un **Día no laborable**.

> [!note] Permisos
> Solo la persona propietaria del espacio puede cambiar la semana laboral.

### 3.7.16 Revisar cumplimiento y desviación

**Objetivo:** comparar lo planificado al iniciar el sprint contra lo que está pasando.

1. Abre **Planificación**.
2. Haz clic en **Cumplimiento**.
3. Revisa el porcentaje de avance y los indicadores **En plazo**, **En riesgo** y **Retrasado**.
4. En la tabla compara **Planificada**, **Real / pronóstico**, **Desviación** y **Estado** por tarea.

La **línea base** se guarda al iniciar un sprint. Si cambias fechas después, la comparación sigue usando las fechas originales.

**Criterios:**

- **En plazo:** tarea terminada en la fecha base o antes.
- **En riesgo:** tarea abierta con vencimiento en los próximos 3 días.
- **Retrasado:** tarea abierta con vencimiento vencido o tarea terminada después de la fecha base.

### 3.7.17 Ver la carga por persona y semana

**Objetivo:** revisar cuántas tareas y puntos tiene cada persona en las semanas visibles.

1. Abre **Planificación**.
2. Haz clic en **Carga**.
3. Revisa la tabla **Carga por persona y semana**.

Cada celda muestra:

- número de tareas activas esa semana;
- puntos sumados de esas tareas;
- un fondo resaltado cuando hay carga.

Los filtros del Gantt también afectan la tabla. Una tarea que abarca varias semanas aparece en cada semana con la que se solapa.

La columna **Comprometido** resume los puntos únicos y las tareas de la persona en las semanas visibles. La columna **Disponible** resta esos puntos de la capacidad total del periodo; si queda negativa, se marca como sobrecarga.

**Capacidad:** ajusta **Capacidad / semana** en puntos. Por defecto son **20 pts**. La tabla compara lo asignado con esa capacidad.

**Sobrecarga:** una celda se marca cuando la persona supera la capacidad semanal configurada o **8 tareas** en una semana. En ese caso:

- aparece el aviso **Sobrecarga detectada**;
- la celda se resalta;
- se muestra la etiqueta **Sobrecarga**.

> [!note] Alcance
> La tabla usa las tareas con fecha de inicio y vencimiento. Las tareas sin fechas no se incluyen.

### 3.7.18 Programar desde hoy, compactar y detectar tareas sin fechas

**Programar desde hoy:** asigna fechas a las tareas abiertas que no tienen inicio ni vencimiento, respetando la semana laboral y los días no laborables.

**Compactar plan:** recoloca las tareas abiertas para reducir huecos, respetando dependencias **Bloquea a** y días laborables.

**Sin fechas (N):** el botón muestra cuántas tareas no tienen fechas y filtra el Gantt para verlas.

**Resultado esperado:** las fechas actualizadas quedan registradas en el historial y el plan respeta las dependencias y el calendario del espacio.

### 3.7.19 Exportar, compartir e imprimir el Gantt

**Objetivo:** llevar el plan fuera de la pantalla o compartirlo para consulta.

1. Abre **Planificación → Gantt**.
2. Haz clic en **Exportar y compartir**.
3. Elige **PNG**, **PDF** o **CSV** para descargar. Los archivos respetan los filtros y el periodo visible del Gantt.
4. Usa **Abrir vista imprimible** para revisar la lámina del proyecto y después **Imprimir o guardar PDF**.
5. Para compartir, pulsa **Crear enlace**, copia la dirección y envíala. Quien la reciba verá el Gantt de solo lectura sin iniciar sesión.

El enlace caduca a los 30 días. Solo quien puede editar el proyecto puede crearlo o revocarlo. Al crear un enlace nuevo, el anterior deja de funcionar.

> [!note] Vista pública
> La vista compartida no muestra correos, descripciones, responsables ni otros miembros del espacio. Tampoco permite editar el proyecto.

**Resultado esperado:** los archivos descargados conservan tareas, fechas y estados; el enlace público abre una versión de solo lectura y puede revocarse desde el mismo panel.

### 3.7.20 Leer los indicadores de riesgo de una tarea

Las tareas abiertas pueden mostrar pequeños indicadores con icono y texto en el Tablero, y con icono y detalle al pasar el cursor en el Backlog, el Gantt y Mi trabajo.

- **Vencida:** la fecha de vencimiento ya pasó.
- **Sin responsable:** la tarea no tiene responsable asignado.
- **Sin fechas:** falta la fecha de inicio y la de vencimiento.
- **Bloqueada:** una tarea que la bloquea sigue abierta.
- **Dependencia incumplida:** la tarea empieza antes de que termine una predecesora que sigue abierta.
- **Sobrecarga:** su responsable supera en alguna semana 20 puntos u 8 tareas solapadas, el mismo umbral de Carga.

Abre la ficha de la tarea para leer el detalle de cada indicador. Las tareas terminadas no muestran estos avisos.

**Resultado esperado:** puedes distinguir de un vistazo qué tareas requieren atención y por qué.

## 3.8 Roadmap

### 3.8.1 Revisar entregas y versiones

**Objetivo:** ver el trabajo agrupado por versión o entrega.

1. Abre **Roadmap**.
2. Revisa la lista de versiones.
3. Observa:
   - fechas de inicio y entrega;
   - progreso;
   - tareas vinculadas;
   - tareas sin versión.

**Resultado esperado:** puedes comunicar qué viene y qué está fuera de una entrega.

### 3.8.2 Crear una versión o entrega

1. En **Roadmap** o en la configuración de planificación, usa la acción para crear una versión. **`[PENDIENTE DE DEFINIR]`**
2. Escribe el nombre.
3. Define fecha de inicio y fecha de entrega.
4. Guarda.

## 3.9 Chat

### 3.9.1 Enviar un mensaje al espacio

**Objetivo:** comunicar algo a todo el equipo.

1. Abre **Chat**.
2. Selecciona **General**.
3. Escribe el mensaje.
4. Presiona **Enviar mensaje** o la flecha de envío.

**Resultado esperado:** el mensaje aparece en el canal general y el resto del equipo puede verlo.

![Chat general](imagenes/chat.png)

### 3.9.2 Enviar un mensaje directo

1. En **Conversaciones**, elige a una persona.
2. Escribe el mensaje.
3. Envía.

**Resultado esperado:** la conversación directa aparece en la lista y el destinatario recibe el mensaje.

### 3.9.3 Revisar mensajes no leídos

- Los mensajes no leídos muestran un contador junto a la conversación.
- Al abrir la conversación, el contador se limpia.

> [!note] Actualización
> El chat actualiza los no leídos periódicamente. Si acabas de recibir un mensaje, puede tardar unos segundos en reflejarse.

### 3.9.4 Adjuntar un archivo al chat

1. Abre una conversación.
2. Haz clic en el icono de adjuntar.
3. Selecciona el archivo.
4. Envía.

**Resultado esperado:** el archivo aparece junto al mensaje.

### 3.9.5 Convertir un mensaje en tarea

1. Localiza el mensaje.
2. Haz clic en **Convertir mensaje en tarea**.
3. Revisa el título propuesto en el modal.
4. Completa los datos y confirma.

**Resultado esperado:** se crea una tarea con el contenido del mensaje.

## 3.10 Tickets

### 3.10.1 Entender los tickets

Los tickets son solicitudes generales del espacio. No pertenecen a un proyecto, aunque pueden vincularse a una tarea.

### 3.10.2 Crear un ticket

**Objetivo:** registrar una solicitud.

1. Abre **Tickets**.
2. Haz clic en **Nuevo ticket**.
3. Escribe el **Asunto**.
4. Completa la descripción.
5. Elige **Prioridad** y **Categoría**.
6. Haz clic en **Crear ticket**.

**Resultado esperado:** se crea un ticket con clave `TCK-*` y registro en el historial.

![Bandeja de tickets](imagenes/tickets.png)

### 3.10.3 Quién puede ver un ticket

Un ticket es visible para:

- quien lo creó;
- la persona asignada;
- los agentes de soporte del espacio.

Una persona distinta no lo ve en la lista ni puede abrirlo.

> [!warning] Privacidad
> Si necesitas que otra persona vea un ticket, asígnalo o pide a un administrador que la haga agente de soporte.

### 3.10.4 Asignar un ticket

1. Abre el ticket.
2. En **Responsable**, elige a la persona.
3. Espera a que se guarde.

**Resultado esperado:** el responsable recibe un mensaje directo en el chat y, si el correo está configurado, un correo de aviso.

### 3.10.5 Cambiar estado y prioridad

1. En el detalle del ticket, usa los selectores **Estado** y **Prioridad**.
2. El cambio se guarda y queda en el historial.

### 3.10.6 Cambiar la categoría

1. Abre el ticket.
2. En **Categoría**, elige otra categoría.
3. Si la categoría tiene un SLA propio, se aplica ese SLA.

### 3.10.7 Administrar categorías

1. En **Tickets**, haz clic en **Categorías**.
2. Escribe el nombre de la nueva categoría.
3. Haz clic en **Agregar**.
4. Para eliminar una categoría, usa el botón **×** de la fila.

**Resultado esperado:** el catálogo se actualiza para todo el espacio.

> [!note] Alcance
> Las categorías son del espacio de trabajo, no de un proyecto individual.

### 3.10.8 Entender el SLA

El SLA depende de la prioridad, salvo que la categoría defina uno propio.

- **Urgente**: 4 horas.
- **Alta**: 8 horas.
- **Media**: 24 horas.
- **Baja**: 72 horas.

El SLA se calcula en horario laboral y se pausa cuando el ticket está **En espera**.

> [!tip] Pausa
> Usa **En espera** cuando dependas de una respuesta externa. Al salir de ese estado, la fecha límite se extiende por el tiempo pausado.

### 3.10.9 Agregar adjuntos

1. Abre el ticket.
2. Haz clic en **Adjuntar archivo**.
3. Selecciona un archivo permitido.
4. Espera a que termine.

**Resultado esperado:** el archivo queda asociado al ticket y visible para quienes pueden abrirlo.

### 3.10.10 Comentar y revisar el historial

1. Escribe en **Agregar comentario**.
2. Haz clic en **Comentar**.
3. Revisa **Historial** para ver creación, cambios, comentarios, adjuntos y vínculos.

### 3.10.11 Vincular un ticket a una tarea

1. Abre el ticket.
2. En **Tarea vinculada**, elige una tarea.
3. Guarda si se solicita.

**Resultado esperado:** el vínculo aparece en el ticket y en el detalle de la tarea.

### 3.10.12 Buscar y filtrar tickets

1. Usa **Buscar ticket** para buscar por clave, título, persona o categoría.
2. Filtra por **Estado**, **Prioridad**, **Categoría**, **Responsable**, **Creador**, **SLA vencido** o fechas.
3. Usa **Seleccionar todos** para seleccionar los tickets filtrados.
4. Guarda una vista con un nombre y el botón **Guardar vista**.

**Resultado esperado:** la vista guardada aparece como acceso directo.

> [!note] Vistas guardadas
> Las vistas personalizadas se guardan en el navegador del usuario. No se comparten automáticamente con otras personas. **`[PENDIENTE DE DEFINIR]`** si tu organización las sincroniza de otra forma.

### 3.10.13 Fusionar un ticket duplicado

1. Abre el ticket que es **duplicado**.
2. Haz clic en **Marcar duplicado**.
3. En **Ticket principal**, elige el ticket original.
4. Haz clic en **Fusionar ticket**.

**Resultado esperado:**

- el duplicado pasa a **Cerrado**;
- sus comentarios se copian al principal;
- se conserva el historial;
- el duplicado muestra la insignia **Duplicado**.

### 3.10.14 Aplicar acciones masivas

1. Selecciona varios tickets con sus casillas.
2. En la barra de acciones, elige:
   - **Asignar a…**;
   - **Prioridad…**;
   - **Categoría…**;
   - **Cerrar seleccionados**.
3. Revisa el resultado.

**Resultado esperado:** Tum indica cuántos tickets se actualizaron.

### 3.10.15 Usar respuestas rápidas

1. Abre un ticket.
2. En el compositor de comentario, haz clic en **Respuestas rápidas**.
3. Elige **Usar** en una plantilla.
4. Edita el comentario si hace falta.
5. Haz clic en **Comentar**.

Para crear una plantilla:

1. Abre **Respuestas rápidas**.
2. Escribe **Título de la respuesta** y **Texto de la respuesta**.
3. Haz clic en **Agregar plantilla**.

> [!note] Alcance
> Las plantillas son del espacio de trabajo. **`[PENDIENTE DE DEFINIR]`** si tu organización las comparte entre espacios.

### 3.10.16 Calificar la atención

La encuesta la responde **solo quien creó el ticket**.

1. Abre un ticket **Resuelto** o **Cerrado**.
2. En **Satisfacción**, elige de 1 a 5 estrellas.
3. Escribe un comentario opcional.
4. Haz clic en **Enviar**.

**Resultado esperado:** la calificación queda visible en el ticket y suma al promedio de satisfacción.

> [!warning] Aviso
> Hoy la encuesta no se envía automáticamente por correo ni por chat. El creador debe abrir el ticket para calificarlo.

### 3.10.17 Reportes de tickets

1. En **Tickets**, haz clic en **Reportes**.
2. Revisa:
   - total;
   - abiertos;
   - vencidos;
   - resueltos;
   - cumplimiento de SLA;
   - tiempo medio de resolución;
   - satisfacción;
   - desglose por estado, prioridad y categoría.

> [!note] Alcance del reporte
> El reporte usa los tickets que tú puedes ver. Un agente de soporte ve todo el espacio; una persona normal ve solo los suyos o asignados.

### 3.10.18 Agentes de soporte

**Objetivo:** permitir que una persona vea y atienda toda la cola.

1. Abre **Ajustes del espacio**.
2. En **Personas del espacio**, localiza a la persona.
3. Haz clic en **Hacer agente**.
4. Confirma.

**Resultado esperado:** la persona puede ver todos los tickets del espacio. Solo el propietario puede activar o quitar este permiso.

## 3.11 Informes

### 3.11.1 Revisar el burndown

**Objetivo:** comparar el trabajo real contra el ideal del sprint.

1. Abre **Informes**.
2. Elige el sprint en el selector.
3. Revisa el **Burndown** y la línea ideal.

**Resultado esperado:** puedes detectar si el sprint avanza al ritmo esperado.

![Informes del sprint](imagenes/informes.png)

### 3.11.2 Revisar velocidad y distribución

1. En **Informes**, baja hasta **Velocidad**.
2. Compara puntos comprometidos y completados por sprint.
3. Revisa **Distribución** para ver tareas por estado.

**Resultado esperado:** obtienes una referencia para planificar el siguiente sprint.

### 3.11.3 Exportar datos

1. En las vistas que muestran **Exportar CSV**, haz clic.
2. Guarda el archivo.

> [!note] Alcance
> La exportación disponible depende de la vista y del rol. **`[PENDIENTE DE DEFINIR]`** qué columnas incluye cada exportación.

## 3.12 Notificaciones, búsqueda y preferencias

### 3.12.1 Revisar notificaciones

1. Haz clic en la **campana** de la barra superior.
2. Revisa la bandeja.
3. Abre una notificación para ir al elemento relacionado.
4. Usa **Archivar** o **Archivar todo** para limpiar la bandeja.

### 3.12.2 Configurar preferencias de correo

1. Abre tu perfil o **Preferencias**.
2. Entra a **Preferencias de correo**.
3. Activa o desactiva los avisos.
4. Guarda.

**Resultado esperado:** tus preferencias se conservan para futuras notificaciones.

### 3.12.3 Buscar en todo Tum

1. Presiona **Ctrl K** o haz clic en **Buscar**.
2. Escribe una clave, título o palabra.
3. Usa las flechas para elegir un resultado.
4. Presiona **Enter**.

**Resultado esperado:** Tum abre el proyecto o la tarea seleccionada.

### 3.12.4 Cambiar tema y colores

1. Abre el menú de apariencia.
2. Elige **claro** u **oscuro**.
3. Elige una paleta de color.

**Resultado esperado:** el cambio se conserva en tu cuenta o navegador.

### 3.12.5 Seguridad de la cuenta

**Objetivo:** proteger tu cuenta.

1. Abre el menú de tu perfil.
2. Entra a **Seguridad de la cuenta**.
3. Activa **MFA** si está disponible.
4. Escanea el código o copia la clave.
5. Introduce el código de verificación.
6. Guarda los códigos de recuperación.

**Resultado esperado:** al iniciar sesión se solicita el código de verificación.

> [!warning] Códigos de recuperación
> Guarda los códigos en un lugar seguro. Sin ellos, la recuperación de la cuenta depende de tu administrador. **`[PENDIENTE DE DEFINIR]`** el procedimiento exacto de recuperación de MFA en tu organización.

### 3.12.6 Abrir el manual desde Tum

**Objetivo:** consultar esta guía sin salir de la aplicación.

1. En la barra inferior, junto a **Preferencias de correo**, haz clic en el icono **?**.
2. Se abre la ventana **Manual de usuario**.
3. Usa el índice lateral para ir a una sección.
4. Escribe en **Buscar en el manual** para filtrar secciones.
5. Haz clic en **Cerrar** al terminar.

**Resultado esperado:** consultas la guía dentro de Tum sin abrir un archivo externo.

> [!tip] Búsqueda
> La búsqueda del visor filtra las secciones del manual; no busca dentro del texto completo de cada sección. **`[PENDIENTE DE DEFINIR]`** si se amplía a búsqueda de contenido.

> [!note] Imágenes
> Las capturas del manual se cargan desde la carpeta `manual/imagenes` incluida en la aplicación.

---

# 4. Preguntas frecuentes y solución de problemas

## 4.1 “No veo un ticket que mi compañero mencionó”

**Causa probable:** no eres su creador, su responsable ni agente de soporte.

**Solución:**

1. Abre **Tickets**.
2. Verifica que el ticket esté asignado a ti o que lo hayas creado.
3. Si necesitas ver toda la cola, pide al propietario del espacio que te haga **agente de soporte**.
4. Vuelve a cargar la página.

## 4.2 “La tarea no aparece en el Gantt”

**Causa probable:** no tiene fechas, está en un sprint colapsado o no tiene inicio/fin válidos.

**Solución:**

1. Abre la tarea.
2. Revisa **Fecha de inicio** y **Fecha de vencimiento**.
3. Asegúrate de que la fecha de fin no sea anterior al inicio.
4. En **Planificación**, revisa si el sprint está colapsado y haz clic en su encabezado para expandirlo.
5. Usa **Hoy** para volver al periodo actual.

## 4.3 “No puedo crear una dependencia”

**Causa probable:** la relación crea un ciclo o las tareas no están en el mismo proyecto.

**Solución:**

1. Revisa la cadena de dependencias.
2. Comprueba que no exista ya un camino desde la tarea destino hasta la tarea origen.
3. Si el mensaje indica ciclo, elimina un enlace anterior o elige otra tarea.
4. Verifica que ambas tareas pertenezcan al mismo proyecto.

## 4.4 “La tarea está bloqueada y no sé por qué”

**Causa probable:** tiene una dependencia **Bloquea a** con una tarea abierta.

**Solución:**

1. Abre la tarea.
2. Revisa la sección **Enlaces**.
3. Identifica la tarea que aparece como **Bloqueado por** o con la advertencia de solapamiento.
4. Termina la predecesora o elimina el enlace si ya no aplica.

## 4.5 “No encuentro la encuesta de satisfacción”

**Causa probable:** el ticket no está Resuelto/Cerrado, no eres su creador o ya fue calificado.

**Solución:**

1. Confirma que el ticket esté **Resuelto** o **Cerrado**.
2. Abre el ticket con la cuenta que lo creó.
3. Revisa la sección **Satisfacción**.
4. Si ya aparece una calificación, no se puede volver a calificar desde la interfaz.

---

## Apéndice A. Roles y permisos

| Nivel | Rol / permiso | Alcance |
|---|---|---|
| Espacio | Propietario | Administra personas, agentes y configuración del espacio. |
| Espacio | Agente de soporte | Ve todos los tickets del espacio. |
| Proyecto | Manager | Administra el proyecto y su equipo. |
| Proyecto | Miembro | Crea y edita trabajo. |
| Proyecto | Comentarista | Comenta sin editar el trabajo. |
| Proyecto | Lector | Solo consulta. |

## Apéndice B. Estados del trabajo

| Estado | Significado |
|---|---|
| **Por hacer** | Trabajo pendiente. |
| **En curso** | Trabajo en ejecución. |
| **En revisión** | Trabajo pendiente de validación. |
| **Listo** | Trabajo terminado. |
| **Implementada** | Trabajo ya liberado a producción. |

> [!note] Configuración por proyecto
> Los nombres y el orden de las columnas pueden variar. Revisa **Tablero → Columnas** para conocer el flujo exacto de tu proyecto.

## Apéndice C. Atajos y ayudas

- **Ctrl K**: abrir la búsqueda global.
- **← / →** sobre una barra del Gantt: mover un día.
- **@**: mencionar a una persona en un comentario.
- **Hoy**: volver al periodo actual en Planificación.

---

*Fin del manual.*
