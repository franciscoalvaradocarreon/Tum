ALTER TABLE project_statuses DROP CONSTRAINT IF EXISTS project_statuses_legacy_status_check;
ALTER TABLE project_statuses ALTER COLUMN legacy_status TYPE VARCHAR(20);
ALTER TABLE project_statuses ADD CONSTRAINT project_statuses_legacy_status_check
    CHECK (legacy_status IN ('backlog', 'todo', 'progress', 'review', 'done', 'implemented'));
INSERT INTO project_statuses (id, project_id, name, legacy_status, position, created_at)
SELECT gen_random_uuid(), project_id, 'Implementada', 'implemented', MAX(position) + 1, now()
FROM project_statuses
GROUP BY project_id
ON CONFLICT (project_id, name) DO NOTHING;
