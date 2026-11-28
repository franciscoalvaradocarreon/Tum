-- Fase 3: tipos personalizados, colaboración y cuentas.

CREATE TABLE IF NOT EXISTS project_issue_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(40) NOT NULL,
    base_type VARCHAR(10) NOT NULL CHECK (base_type IN ('epic', 'story', 'task', 'bug', 'subtask')),
    position INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_issue_types_unique UNIQUE (project_id, name)
);

INSERT INTO project_issue_types (project_id, name, base_type, position)
SELECT p.id, defaults.name, defaults.base_type, defaults.position
FROM projects p
CROSS JOIN (
    VALUES
        ('Épica', 'epic', 1),
        ('Historia', 'story', 2),
        ('Tarea', 'task', 3),
        ('Error', 'bug', 4),
        ('Subtarea', 'subtask', 5)
) AS defaults(name, base_type, position)
ON CONFLICT (project_id, name) DO NOTHING;

ALTER TABLE issues ADD COLUMN IF NOT EXISTS issue_type_id UUID
    REFERENCES project_issue_types (id) ON DELETE SET NULL;

UPDATE issues i
SET issue_type_id = (
    SELECT t.id
    FROM project_issue_types t
    WHERE t.project_id = i.project_id
      AND t.base_type = i.type
    ORDER BY t.position
    LIMIT 1
)
WHERE i.issue_type_id IS NULL;

CREATE TABLE IF NOT EXISTS issue_watchers (
    issue_id UUID NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (issue_id, user_id)
);


CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    issue_id UUID REFERENCES issues (id) ON DELETE CASCADE,
    actor_id UUID REFERENCES users (id) ON DELETE SET NULL,
    type VARCHAR(30) NOT NULL,
    message VARCHAR(500) NOT NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workspace_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    email VARCHAR(180) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('manager', 'member')),
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    invited_by UUID REFERENCES users (id) ON DELETE SET NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

