# Pruebas de carga y abuso

Estas pruebas se ejecutan únicamente contra **local o staging**. No se deben lanzar contra producción sin una ventana controlada.

## Baseline

```bash
python load/load_test.py --duration 15 --concurrency 10
```

Mide `GET /api/bootstrap` con un usuario autenticado. En local, con el limitador general desactivado:

```text
1,285 peticiones en 15 s · 85.3 req/s
p50 90 ms · p95 260 ms · p99 402 ms
0 errores
```

## Ráfaga y rate limiting

Con `RATE_LIMIT_ENABLED=true`:

```bash
python load/rate_limit_check.py
```

Resultado local:

```text
~600 respuestas 200
~62–71 respuestas 429
salud de Tum: ok
```

El limitador protege contra una ráfaga de un solo usuario sin dejar caído el servicio. Durante la prueba se observaron algunas respuestas 401 transitorias que conviene investigar con trazas antes de considerar la prueba concluyente.

## Alcance

Cubierto:

- lectura concurrente;
- ráfaga controlada;
- respuesta 429;
- salud posterior al abuso.

No cubierto todavía:

- Slowloris y conexiones lentas;
- saturación de disco o memoria;
- escrituras concurrentes masivas;
- ataques desde múltiples IPs;
- pruebas de carga contra producción.
