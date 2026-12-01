-- Ranking manual de tareas.

ALTER TABLE issues ADD COLUMN IF NOT EXISTS rank_position BIGINT NOT NULL DEFAULT 0;

WITH ordered AS (
    SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY created_at, id) * 1024 AS position
    FROM issues
)
UPDATE issues
SET rank_position = ordered.position
FROM ordered
WHERE issues.id = ordered.id;
