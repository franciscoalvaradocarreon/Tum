# CRM de Tum

Módulo de ventas y relaciones con clientes dentro del mismo Tum.
Comparte autenticación, espacios de trabajo, miembros, notificaciones y despliegue;
el dominio CRM vive en tablas y endpoints propios.

## Alcance del MVP

- **Cuentas**: empresas o clientes, con sitio web, industria, teléfono, descripción y responsable.
- **Contactos**: personas ligadas a una cuenta, con correo, teléfono, puesto y notas.
- **Leads**: prospectos con origen, estado, responsable y notas; se convierten en cuenta + contacto + oportunidad.
- **Oportunidades**: embudo con etapas, importe, moneda, probabilidad, cierre esperado, origen y responsable.
- **Actividades**: llamadas, reuniones, correos y seguimientos con fecha, responsable y estado completado.
- **Notas**: texto libre con autor y fecha.
- **Ficha de cliente**: datos de la cuenta, contactos, oportunidades, proyectos vinculados y una cronología que reúne actividades, notas y cambios de etapa.
- **Accesos CRM**: roles propios independientes de los roles de proyecto.
- **Proyecto vinculado**: al mover una oportunidad a `ganada` se crea un proyecto de Tum y se guarda la relación.

La activación es opcional por espacio de trabajo. Un espacio nuevo nace con el CRM apagado.

## Papel dentro de la arquitectura

Tum sigue siendo un monolito modular:

```text
BackendJava/src/main/java/com/tum/crm/        dominio, permisos y API del CRM
FrontendReact/src/components/Crm.tsx          pantalla principal
FrontendReact/src/components/crm/CrmDialogs.tsx  formularios y accesos
FrontendReact/src/styles/crm.css              estilos del módulo
BackendJava/src/main/resources/db/migration/V45__crm.sql
```

El módulo usa las mismas bases de datos y el mismo despliegue que el resto de Tum.
No depende de los servicios internos de `Issue` ni de `Ticket`: cuando una oportunidad se
gana, llama explícitamente a `ProjectService.create` como punto de integración.

## Roles CRM

Los roles se guardan en `workspace_members.crm_role`. El propietario del espacio siempre
es `responsable`, independientemente de lo que tenga guardado.

| Rol | Leer CRM | Crear y editar | Administrar accesos | Eliminar registros CRM |
| --- | --- | --- | --- | --- |
| `responsable` | Sí | Sí | Sí | Sí |
| `vendedor` | Sí | Sí | No | No |
| `lector` | Sí | No | No | No |
| `ninguno` | No | No | No | No |

Todos los roles con acceso ven todos los registros CRM del espacio de trabajo. No hay
visibilidad por vendedor ni por propietario del registro en este MVP.

La pantalla **Accesos** aparece solo para `responsable`. No permite cambiar el rol del
propietario ni el propio; un responsable que necesite cambiar su propio acceso debe pedirlo
a otro responsable.

## Activar y desactivar

- La activación está en la propia pantalla del CRM cuando el módulo está apagado.
- Solo el propietario del espacio puede activarlo mediante `PATCH /api/crm/settings`.
- La API también permite desactivarlo con el mismo endpoint.
- Mientras está apagado, un miembro sin rol `responsable` no puede consultar ni modificar el CRM.
- Desactivar no borra los datos; al reactivar vuelven a estar disponibles.

## Modelo de datos

Nuevas tablas de la migración `V45__crm.sql`:

| Tabla | Contenido |
| --- | --- |
| `crm_accounts` | Cuentas y responsable |
| `crm_contacts` | Contactos y cuenta opcional |
| `crm_leads` | Leads, estado y referencias a la conversión |
| `crm_opportunities` | Oportunidades, embudo, importe, probabilidad y proyecto |
| `crm_activities` | Actividades con destino polimórfico (`cuenta`, `contacto`, `lead`, `oportunidad`) |
| `crm_notes` | Notas con destino polimórfico |
| `crm_opportunity_movements` | Historial de cambios de etapa por oportunidad |

Todas las tablas llevan `workspace_id` y las consultas siempre filtran por él. Las relaciones
principales usan llaves foráneas; las actividades y notas guardan `target_type` +
`target_id` y el servicio valida que el destino exista en el mismo espacio.

Además:

- `workspaces.crm_enabled` controla la activación.
- `workspace_members.crm_role` guarda el rol CRM.

## API

Todos los endpoints requieren la sesión normal de Tum (`Authorization: Bearer`).

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/crm` | Snapshot del CRM: rol, miembros y registros; también indica si está activo |
| PATCH | `/api/crm/settings` | Activarlo o desactivarlo; solo propietario |
| PATCH | `/api/crm/members/{userId}` | Cambiar rol CRM de un miembro; responsable |
| POST / PUT / DELETE | `/api/crm/accounts[/{id}]` | Cuentas |
| POST / PUT / DELETE | `/api/crm/contacts[/{id}]` | Contactos |
| POST / PUT / DELETE | `/api/crm/leads[/{id}]` | Leads |
| POST | `/api/crm/leads/{id}/convert` | Convertir lead; es idempotente |
| POST / PUT / DELETE | `/api/crm/opportunities[/{id}]` | Oportunidades |
| POST / PUT / DELETE | `/api/crm/activities[/{id}]` | Actividades |
| POST / PUT / DELETE | `/api/crm/notes[/{id}]` | Notas |

Las mutaciones devuelven el snapshot completo del CRM y publican un evento SSE del espacio
para que las otras pestañas y personas recarguen.

### Reglas de negocio relevantes

- El nombre de cuenta, contacto, lead y oportunidad es obligatorio.
- El importe de una oportunidad no puede ser negativo; la probabilidad va de 0 a 100.
- `ganada` fija probabilidad 100 y `perdida` la fija en 0.
- El contacto seleccionado para una oportunidad debe pertenecer a la misma cuenta (o no tener cuenta).
- Un lead convertido conserva ese estado; para pasar a convertido se usa la acción de conversión.
- Convertir un lead reutiliza una cuenta con el mismo nombre y un contacto con el mismo correo si ya existen.
- Una cuenta con oportunidades no se puede eliminar.
- Una oportunidad que ya generó proyecto no se puede eliminar desde el CRM.

## Integración con Proyectos

Al guardar una oportunidad con etapa `ganada`, `CrmService`:

1. Genera una clave de proyecto única a partir del nombre de la cuenta.
2. Crea un proyecto Scrum estándar con lead el responsable de la oportunidad.
3. Guarda el `project_id` en la oportunidad.

Repetir el guardado de una oportunidad ya ganada no crea otro proyecto. La ficha de la
cuenta muestra los proyectos vinculados y permite abrirlos en la vista de Proyectos.

## Interfaz

- **Embudo**: seis etapas (`Nuevo`, `Calificado`, `Propuesta`, `Negociación`, `Ganada`, `Perdida`) en columnas, con importe, probabilidad, responsable y fecha de cierre.
- **Cuentas**: lista con búsqueda y ficha del cliente; ahí se registran contactos, oportunidades, actividades y notas.
- **Leads**: tabla con búsqueda, edición y conversión guiada.
- **Accesos**: modal para asignar roles CRM.

La interfaz reutiliza los tokens de Tum: papel cálido, grafito, terracota como único acento
de acción, IBM Plex Sans/Mono y las marcas de medición. Los importes usan cifras tabulares
en mono. Respeta tema claro/oscuro y `prefers-reduced-motion`.

## Privacidad y seguridad

- El CRM guarda datos personales de clientes (nombre, correo, teléfono, empresa y notas).
  Debe tratarse con las mismas obligaciones de privacidad que cualquier otro dato de clientes.
- El acceso se controla por rol CRM y por pertenencia al espacio. Todos los usuarios con
  acceso CRM ven los datos comerciales del espacio.
- No hay portal para clientes externos ni envío automático de correos desde el CRM.
- Los cambios de etapa de oportunidades se registran en `crm_opportunity_movements`; las
  actividades y notas conservan autor y fecha.
- El CRM no tiene todavía retención, exportación ni eliminación en lote propias; se elimina
  por registro o al eliminar el espacio de trabajo (las tablas tienen `ON DELETE CASCADE`).
- Antes de exponer datos reales de clientes, revisar los pendientes de seguridad generales
  de Tum (antivirus real, CSP estricta y auditoría de eventos de seguridad).

## Limitaciones conocidas y siguientes pasos

- No hay pipelines o etapas configurables; las seis etapas actuales son fijas.
- No hay importación CSV de cuentas/contactos ni integración con correo o WhatsApp.
- Los tickets de soporte no se muestran todavía en la ficha del cliente; hoy su solicitante
  es un usuario de Tum, no una cuenta CRM.
- No hay campos personalizados ni adjuntos en registros CRM.
- No hay previsión por vendedor/equipo ni informes históricos de pipeline; el resumen actual
  es el total abierto, ponderado y ganado.
- No hay roles con visibilidad por registro.
- El CRM está disponible en la navegación en cuanto el espacio lo activa, pero su uso está
  diseñado para escritorio; la interfaz se adapta a pantallas pequeñas en lo esencial.

## Verificación

```bash
# Backend
cd BackendJava
mvn test

# Frontend
cd FrontendReact
npm run build

# E2E del CRM
CI=true npx playwright test e2e/crm.spec.ts
```

Las pruebas backend de CRM cubren activación, roles, cuentas, contactos, actividades,
notas, conversión de leads, idempotencia, oportunidades, ganancias con proyecto y
validaciones. Las pruebas E2E cubren el flujo completo y la restricción de escritura de un
lector.
