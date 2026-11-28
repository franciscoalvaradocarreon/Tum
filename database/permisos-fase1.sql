-- Ejecutar como postgres, conectado a la base TUM.
-- Las tablas de la fase 1 fueron creadas por un administrador; la aplicación
-- necesita permisos de lectura/escritura sobre ellas.
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE
    ON tum.issue_links, tum.issue_history
    TO "User_app";
