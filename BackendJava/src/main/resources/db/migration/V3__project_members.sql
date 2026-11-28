-- Miembros y roles por proyecto.
-- Un miembro del proyecto puede editar su trabajo; un manager además gestiona el equipo.
CREATE TABLE project_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('manager', 'member')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_members_unique UNIQUE (project_id, user_id)
);

CREATE INDEX project_members_user_idx ON project_members (user_id);
CREATE INDEX project_members_project_idx ON project_members (project_id);

-- Conserva el acceso del equipo existente: el responsable del proyecto queda como manager.
INSERT INTO project_members (project_id, user_id, role)
SELECT p.id, wm.user_id,
       CASE WHEN wm.user_id = p.lead_id THEN 'manager' ELSE 'member' END
FROM projects p
JOIN workspace_members wm ON wm.workspace_id = p.workspace_id
ON CONFLICT (project_id, user_id) DO NOTHING;
