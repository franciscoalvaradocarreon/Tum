-- Límite general de peticiones compartido entre instancias.

CREATE TABLE IF NOT EXISTS api_rate_limits (
    bucket_key VARCHAR(300) PRIMARY KEY,
    window_started_at TIMESTAMPTZ NOT NULL,
    requests INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS api_rate_limits_window_idx ON api_rate_limits (window_started_at);
