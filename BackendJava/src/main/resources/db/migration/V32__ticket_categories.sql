CREATE TABLE IF NOT EXISTS ticket_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    parent_id UUID REFERENCES ticket_categories (id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    sla_minutes INTEGER,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ticket_categories_unique UNIQUE (workspace_id, parent_id, name)
);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES ticket_categories (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ticket_categories_workspace_idx ON ticket_categories (workspace_id, active);
INSERT INTO ticket_categories (workspace_id, name)
SELECT id, 'General' FROM workspaces
ON CONFLICT (workspace_id, parent_id, name) DO NOTHING;
