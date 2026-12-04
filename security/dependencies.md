# Revisión de dependencias

Fecha: 2026-12-04.

## Resultados

### Frontend

```text
Dependencias totales: 76
Producción: 9
Desarrollo: 68
Vulnerabilidades npm: 0
```

`npm audit` no encontró vulnerabilidades conocidas.

### Backend

```text
Consultas OSV: 108 artefactos Maven
Paquetes con hallazgos: 0
```

Se consultaron las dependencias transitivas del árbol Maven contra OSV. No se encontraron vulnerabilidades conocidas para las versiones actuales.

### Versiones principales

- Spring Boot 3.5.16.
- Spring Framework 6.2.19.
- Spring Security 6.5.11.
- Hibernate 6.6.53.
- PostgreSQL JDBC 42.7.11.
- JJWT 0.13.0.
- Flyway 11.7.2.
- React 19.3.1.
- Vite 8.4.0.
- TypeScript 7.0.2.
- Playwright 1.65.1.

## Riesgos que quedan

- Las imágenes Docker usan etiquetas flotantes (`node:22-alpine`, `maven:3.9-eclipse-temurin-21`, `eclipse-temurin:21-jre-alpine`). No están fijadas por digest.
- No hay SBOM publicado en cada release.
- No hay una política de licencias.
- Falta escaneo de la imagen Docker final.
- Dependabot agrupa actualizaciones, pero algunas versiones mayores están ignoradas deliberadamente.
- La revisión OSV fue puntual, no continua en cada build.

## Mejoras aplicadas

- Nuevo workflow **Dependency review** en pull requests, con fallo ante vulnerabilidades altas.
- `npm audit --audit-level=high` en el workflow de CI.
- Dependabot semanal para Maven, npm, GitHub Actions y Docker.

## Recomendaciones siguientes

1. Fijar imágenes Docker por digest.
2. Generar SBOM CycloneDX en el release.
3. Añadir escaneo de la imagen con Trivy o Grype.
4. Revisar licencias de dependencias directas y transitivas.
5. Programar OSV Scanner en CI además de Dependabot.
