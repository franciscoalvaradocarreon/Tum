-- Intentos de login compartidos entre instancias.

CREATE TABLE IF NOT EXISTS login_attempts (
    attempt_key VARCHAR(255) PRIMARY KEY,
    failures INTEGER NOT NULL,
    window_started_at TIMESTAMPTZ NOT NULL,
    blocked_until TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS login_attempts_blocked_idx ON login_attempts (blocked_until);
