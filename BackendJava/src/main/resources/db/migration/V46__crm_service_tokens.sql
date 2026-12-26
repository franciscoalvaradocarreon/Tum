-- Tokens de servicio para agentes: acceso de máquina acotado únicamente al CRM.
-- Solo se guarda el hash SHA-256 del token; el valor en claro se entrega una vez al crearlo.

CREATE TABLE crm_service_tokens (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    scopes VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    last_used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    CONSTRAINT crm_service_tokens_hash_unique UNIQUE (token_hash)
);

CREATE INDEX crm_service_tokens_workspace_idx ON crm_service_tokens (workspace_id, created_at DESC);
CREATE INDEX crm_service_tokens_creator_idx ON crm_service_tokens (created_by);

-- Bitácora: solo metadatos de la petición, sin cuerpos que puedan contener datos personales.
CREATE TABLE crm_service_token_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_id UUID NOT NULL REFERENCES crm_service_tokens (id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    method VARCHAR(10) NOT NULL,
    path VARCHAR(255) NOT NULL,
    status INTEGER NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX crm_service_token_audit_token_idx ON crm_service_token_audit (token_id, occurred_at DESC);
CREATE INDEX crm_service_token_audit_workspace_idx ON crm_service_token_audit (workspace_id, occurred_at DESC);
