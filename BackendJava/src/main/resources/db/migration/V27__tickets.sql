-- Tickets generales del espacio, independientes de proyectos.
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS ticket_counter INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    ticket_key VARCHAR(32) NOT NULL,
    title VARCHAR(300) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    requester_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    assignee_id UUID REFERENCES users (id) ON DELETE SET NULL,
    issue_id UUID REFERENCES issues (id) ON DELETE SET NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'General',
    priority VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    sla_minutes INTEGER NOT NULL,
    due_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT tickets_workspace_number_unique UNIQUE (workspace_id, number),
    CONSTRAINT tickets_workspace_key_unique UNIQUE (workspace_id, ticket_key)
);
CREATE INDEX IF NOT EXISTS tickets_workspace_status_idx ON tickets (workspace_id, status, created_at);
CREATE INDEX IF NOT EXISTS tickets_issue_idx ON tickets (issue_id);

CREATE TABLE IF NOT EXISTS ticket_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS ticket_comments_ticket_idx ON ticket_comments (ticket_id, created_at);
