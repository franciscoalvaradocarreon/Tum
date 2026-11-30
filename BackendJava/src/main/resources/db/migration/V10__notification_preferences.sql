-- Preferencias de correo por usuario.

CREATE TABLE IF NOT EXISTS notification_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    email_assigned BOOLEAN NOT NULL DEFAULT TRUE,
    email_mentioned BOOLEAN NOT NULL DEFAULT TRUE,
    email_comments BOOLEAN NOT NULL DEFAULT FALSE,
    email_status BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
