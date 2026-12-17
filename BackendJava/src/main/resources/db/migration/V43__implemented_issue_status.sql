ALTER TABLE issues ALTER COLUMN status TYPE VARCHAR(20);

ALTER TABLE issues DROP CONSTRAINT IF EXISTS issues_status_check;
ALTER TABLE issues ADD CONSTRAINT issues_status_check
    CHECK (status IN ('backlog', 'todo', 'progress', 'review', 'done', 'implemented'));
