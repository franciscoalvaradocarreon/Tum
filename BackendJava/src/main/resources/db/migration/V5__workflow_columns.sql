-- Fase 2: columnas de flujo configurables, modo de tablero y límites WIP.

CREATE TABLE IF NOT EXISTS project_statuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(40) NOT NULL,
    legacy_status VARCHAR(10) NOT NULL CHECK (legacy_status IN ('todo', 'progress', 'review', 'done')),
    position INTEGER NOT NULL,
    wip_limit INTEGER CHECK (wip_limit IS NULL OR wip_limit > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_statuses_unique UNIQUE (project_id, name)
);

CREATE INDEX IF NOT EXISTS project_statuses_project_idx ON project_statuses (project_id, position);

ALTER TABLE projects ADD COLUMN IF NOT EXISTS board_type VARCHAR(10) NOT NULL DEFAULT 'scrum';
ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_board_type_check;
ALTER TABLE projects ADD CONSTRAINT projects_board_type_check CHECK (board_type IN ('scrum', 'kanban'));

ALTER TABLE issues ADD COLUMN IF NOT EXISTS column_id UUID REFERENCES project_statuses (id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS issues_column_idx ON issues (column_id);

-- Columnas iniciales para los proyectos existentes.
INSERT INTO project_statuses (project_id, name, legacy_status, position)
SELECT p.id, defaults.name, defaults.legacy_status, defaults.position
FROM projects p
CROSS JOIN (
    VALUES
        ('Por hacer', 'todo', 1),
        ('En curso', 'progress', 2),
        ('En revisión', 'review', 3),
        ('Listo', 'done', 4)
) AS defaults(name, legacy_status, position)
ON CONFLICT (project_id, name) DO NOTHING;

-- Las incidencias antiguas se ubican en la primera columna de su estado heredado.
UPDATE issues i
SET column_id = (
    SELECT ps.id
    FROM project_statuses ps
    WHERE ps.project_id = i.project_id
      AND ps.legacy_status = CASE i.status
          WHEN 'backlog' THEN 'todo'
          WHEN 'todo' THEN 'todo'
          WHEN 'progress' THEN 'progress'
          WHEN 'review' THEN 'review'
          WHEN 'done' THEN 'done'
      END
    ORDER BY ps.position
    LIMIT 1
)
WHERE i.column_id IS NULL;
