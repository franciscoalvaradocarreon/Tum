-- Cierre de fase 2: versiones, componentes y planificación.

CREATE TABLE IF NOT EXISTS project_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    start_date DATE,
    release_date DATE,
    released BOOLEAN NOT NULL DEFAULT false,
    position INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_versions_unique UNIQUE (project_id, name)
);

CREATE TABLE IF NOT EXISTS project_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(300) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT project_components_unique UNIQUE (project_id, name)
);

ALTER TABLE issues ADD COLUMN IF NOT EXISTS version_id UUID
    REFERENCES project_versions (id) ON DELETE SET NULL;

ALTER TABLE issues ADD COLUMN IF NOT EXISTS component_id UUID
    REFERENCES project_components (id) ON DELETE SET NULL;
