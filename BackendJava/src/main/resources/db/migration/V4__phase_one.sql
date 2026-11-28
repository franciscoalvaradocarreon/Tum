-- Fase 1: proyectos archivables, jerarquía de incidencias, enlaces e historial.

ALTER TABLE projects ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

ALTER TABLE issues DROP CONSTRAINT IF EXISTS issues_type_check;
ALTER TABLE issues ADD CONSTRAINT issues_type_check
    CHECK (type IN ('story', 'bug', 'task', 'epic', 'subtask'));

ALTER TABLE issues ADD COLUMN IF NOT EXISTS epic_id UUID REFERENCES issues (id) ON DELETE SET NULL;
ALTER TABLE issues ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES issues (id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS issues_epic_idx ON issues (epic_id);
CREATE INDEX IF NOT EXISTS issues_parent_idx ON issues (parent_id);

CREATE TABLE IF NOT EXISTS issue_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    target_id UUID NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    link_type VARCHAR(20) NOT NULL CHECK (link_type IN ('blocks', 'relates', 'duplicates')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT issue_links_unique UNIQUE (source_id, target_id, link_type),
    CONSTRAINT issue_links_not_self CHECK (source_id <> target_id)
);

CREATE TABLE IF NOT EXISTS issue_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id UUID NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    actor_id UUID REFERENCES users (id) ON DELETE SET NULL,
    field VARCHAR(40) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
