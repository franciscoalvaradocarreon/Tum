ALTER TABLE tickets ADD COLUMN IF NOT EXISTS sla_notified_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS tickets_overdue_idx ON tickets (due_at) WHERE resolved_at IS NULL AND sla_notified_at IS NULL;
