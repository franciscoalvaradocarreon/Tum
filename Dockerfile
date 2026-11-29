FROM node:22-alpine AS frontend

WORKDIR /src

COPY FrontendReact/package.json FrontendReact/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY FrontendReact/ ./
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS backend

WORKDIR /src

COPY BackendJava/pom.xml ./
RUN mvn -B -q dependency:go-offline

COPY BackendJava/src ./src
RUN mvn -B -q -DskipTests package

FROM eclipse-temurin:21-jre-alpine

WORKDIR /app

RUN addgroup -S tum && adduser -S tum -G tum
RUN apk add --no-cache curl

COPY --from=backend /src/target/tum-api-0.1.0.jar app.jar
COPY --from=frontend /src/dist/ static/

ENV SPRING_WEB_RESOURCES_STATIC_LOCATIONS=file:/app/static/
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
