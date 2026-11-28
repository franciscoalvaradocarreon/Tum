-- Reglas de transición entre columnas del flujo.

CREATE TABLE IF NOT EXISTS project_status_transitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    from_status_id UUID NOT NULL REFERENCES project_statuses (id) ON DELETE CASCADE,
    to_status_id UUID NOT NULL REFERENCES project_statuses (id) ON DELETE CASCADE,
    CONSTRAINT project_status_transitions_unique UNIQUE (project_id, from_status_id, to_status_id),
    CONSTRAINT project_status_transitions_not_self CHECK (from_status_id <> to_status_id)
);

CREATE INDEX IF NOT EXISTS project_status_transitions_project_idx
    ON project_status_transitions (project_id);
