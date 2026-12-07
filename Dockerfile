FROM node:22-alpine AS frontend

WORKDIR /src

COPY FrontendReact/package.json FrontendReact/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY FrontendReact/ ./
RUN npm run build

FROM maven:3.10.0-eclipse-temurin-27 AS backend

WORKDIR /src

COPY BackendJava/pom.xml ./
RUN mvn -B -q dependency:go-offline

COPY BackendJava/src ./src
RUN mvn -B -q -DskipTests package

FROM eclipse-temurin:21-jre-alpine

ARG APP_VERSION=dev
ARG GIT_COMMIT=desconocido
ARG BUILD_DATE=desconocido

WORKDIR /app

RUN addgroup -g 1001 -S tum && adduser -u 1001 -S -G tum tum
RUN apk add --no-cache curl
RUN mkdir -p /app/attachments && chown tum:tum /app/attachments

COPY --from=backend /src/target/tum-api-0.1.0.jar app.jar
COPY --from=frontend /src/dist/ static/

ENV SPRING_WEB_RESOURCES_STATIC_LOCATIONS=file:/app/static/
ENV APP_VERSION=${APP_VERSION}
ENV GIT_COMMIT=${GIT_COMMIT}
ENV BUILD_DATE=${BUILD_DATE}
ENV TZ=America/Mexico_City

USER tum

EXPOSE 8080

ENTRYPOINT ["java", \
  "-Xms48m", "-Xmx160m", \
  "-XX:MaxMetaspaceSize=120m", \
  "-XX:ReservedCodeCacheSize=32m", \
  "-XX:+UseSerialGC", \
  "-XX:ActiveProcessorCount=1", \
  "-Xss512k", \
  "-XX:+ExitOnOutOfMemoryError", \
  "-jar", "app.jar"]
