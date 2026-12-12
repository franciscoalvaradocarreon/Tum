# Checklist de liberación de Tum

> [!info] Uso
> Completar esta lista antes de crear un tag `v*`. Aplica a cualquier funcionalidad nueva, corrección o cambio de esquema.

## 1. Funcionalidad y alcance

- [ ] La funcionalidad fue probada en local.
- [ ] Se actualizaron las tareas del sprint vigente.
- [ ] Se registró el alcance de la liberación en el mensaje del tag.
- [ ] Si hay migración Flyway, se verificó en PostgreSQL 17 desde un esquema limpio.

## 2. Pruebas Playwright

- [ ] Se agregaron o actualizaron pruebas para cada funcionalidad nueva.
- [ ] Si una funcionalidad no puede automatizarse, se dejó la justificación y la prueba manual equivalente.
- [ ] La suite completa de Playwright pasa localmente.
- [ ] La suite pasa en CI con base limpia.
- [ ] Se revisaron trazas/artefactos si hubo fallos intermitentes.
- [ ] El plan de pruebas `docs/PLAN-DE-PRUEBAS.md` está actualizado con los nuevos casos.

## 3. Manual de usuario

- [ ] El manual fuente `Manual/Usuario/Manual-de-usuario-Tum.md` describe la funcionalidad.
- [ ] Se actualizó la copia que consume la aplicación: `FrontendReact/src/content/manual-usuario.md`.
- [ ] Las imágenes nuevas están en `Manual/Usuario/imagenes/` y `FrontendReact/public/manual/imagenes/`.
- [ ] El manual se revisó dentro de Tum con el icono **?**.
- [ ] El índice del manual incluye las secciones nuevas.
- [ ] El manual técnico se actualizó si cambió arquitectura, API, esquema o despliegue.

## 4. Validaciones técnicas

- [ ] `cd BackendJava && mvn test` en verde.
- [ ] `cd FrontendReact && npx tsc --noEmit` en verde.
- [ ] `cd FrontendReact && npm run build` correcto.
- [ ] Revisión de seguridad cuando aplique (`security/probe_tum.py`).
- [ ] Sin secretos ni credenciales en el diff.
- [ ] `git status` limpio antes del tag.

## 5. Release y despliegue

- [ ] Crear tag anotado `vX.Y.Z`.
- [ ] Push del tag a `origin`.
- [ ] CI del tag en verde.
- [ ] Workflow `Release` publica imagen GHCR y JAR.
- [ ] Workflow `CD` termina correctamente.
- [ ] `/api/version` devuelve la versión esperada.
- [ ] `/api/health` devuelve `ok`.

## 6. Post-despliegue

- [ ] Login manual correcto.
- [ ] Smoke test de la funcionalidad liberada.
- [ ] Manual visible en producción.
- [ ] Tareas movidas a la columna final **Implementado**.
- [ ] Evidencias registradas en el plan de pruebas.

## 7. Si algo falla

- [ ] Revisar `docker logs --tail 200 tum-app`.
- [ ] Revisar el workflow `CD` y `/api/version`.
- [ ] No editar migraciones aplicadas; corregir con una migración nueva.
- [ ] Documentar el incidente y la acción tomada.

---

*Última actualización: v0.1.90.*
