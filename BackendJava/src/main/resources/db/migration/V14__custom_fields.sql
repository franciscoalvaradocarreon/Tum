-- Campos personalizados por proyecto y sus valores por tarea.

CREATE TABLE IF NOT EXISTS project_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    field_type VARCHAR(20) NOT NULL CHECK (field_type IN ('text', 'number', 'select')),
    options VARCHAR(500),
    position INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_custom_fields_unique UNIQUE (project_id, name)
);

CREATE TABLE IF NOT EXISTS issue_custom_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id UUID NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    field_id UUID NOT NULL REFERENCES project_custom_fields (id) ON DELETE CASCADE,
    field_value VARCHAR(1000),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT issue_custom_values_unique UNIQUE (issue_id, field_id)
);

CREATE INDEX IF NOT EXISTS issue_custom_values_issue_idx ON issue_custom_values (issue_id);
