# Pruebas de seguridad de Tum

Estas pruebas son **no destructivas** y están pensadas para un entorno local o de staging con datos de demostración.

## Ejecutar

Requisitos:

- backend en `http://127.0.0.1:4000`;
- frontend en `http://127.0.0.1:5180` si se van a revisar flujos visuales;
- Python 3 con `requests`.

```bash
python security/probe_tum.py
```

Variables opcionales:

```bash
TUM_SECURITY_BASE=http://127.0.0.1:4000/api
TUM_SECURITY_EMAIL=lucia@estudionorte.mx
TUM_SECURITY_PASSWORD=tum2026
TUM_SECURITY_OTHER_EMAIL=ana@estudionorte.mx
TUM_SECURITY_OTHER_PASSWORD=tum2026
```

## Cobertura

- acceso anónimo a endpoints protegidos;
- JWT con firma alterada y `alg=none`;
- CORS con origen externo;
- cabeceras CSP, `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`;
- enumeración de correo en recuperación;
- privacidad de proyectos privados;
- permisos de viewer y commenter;
- bloqueo de HTML como adjunto;
- path traversal en nombres de archivo;
- límite de tamaño de adjuntos;
- inyección de fórmulas en CSV;
- bloqueo temporal tras intentos fallidos de login.

## Pruebas automatizadas adicionales

- **Backend:** `sqlInjectionPayloadsDoNotBypassAuthOrBreakPersistence` verifica intentos de SQLi en login, creación de proyectos, títulos y descripciones.
- **E2E:** `escapa XSS en títulos y comentarios` verifica que React escape etiquetas y que no se ejecute JavaScript almacenado.
- **Backend:** `cookieOnlyRequestsCannotPerformCsrfAndCrossOriginPreflightIsRejected` verifica que no haya sesión por cookie, que una petición solo con cookie no modifique datos y que CORS rechace un origen externo.
- **Backend:** `mfaSetupLoginAndRecoveryCodesWork` verifica alta TOTP, códigos de recuperación, desafío de login y rechazo de código incorrecto.
- **E2E:** `activa MFA y entra con el código de verificación` recorre activación, códigos de recuperación y login con TOTP.
- **Backend:** `generalRateLimitIsSharedAndBlocksAfterTheLimit` verifica el limitador por usuario/IP en base de datos.
- **Backend:** `malwareLikeAttachmentsAreRejected` comprueba que la firma EICAR se rechaza antes de guardar el adjunto.
- **E2E:** `cierra la sesión en todas las pestañas` verifica que cada pestaña tenga su propia sesión y que al cerrar una se cierren las demás.
- **CI:** las pruebas de backend y E2E se ejecutan en cada push y pull request.

## Resultado esperado

```text
20/20 controles pasan
```

Las pruebas crean un proyecto privado, tareas y adjuntos de prueba. Ejecutarlas solo contra la base local y reiniciar la demo al terminar.
