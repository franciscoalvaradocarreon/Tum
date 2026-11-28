-- Ejecutar conectado como postgres (o como dueño de la base TUM) sobre la base TUM.
-- Crea el esquema tum con el mismo patrón de SIH: esquema propio para la aplicación.
CREATE SCHEMA IF NOT EXISTS tum;

GRANT USAGE, CREATE ON SCHEMA tum TO "User_app";
GRANT CONNECT ON DATABASE "TUM" TO "User_app";

-- Las tablas las crea Flyway al arrancar el backend.
