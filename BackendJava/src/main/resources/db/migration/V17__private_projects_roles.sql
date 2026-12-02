-- Proyectos privados y roles de solo lectura / comentario.

ALTER TABLE projects ADD COLUMN IF NOT EXISTS private_project BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE project_members DROP CONSTRAINT IF EXISTS project_members_role_check;
ALTER TABLE project_members
    ADD CONSTRAINT project_members_role_check
    CHECK (role IN ('manager', 'member', 'commenter', 'viewer'));
