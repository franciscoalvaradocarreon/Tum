ALTER TABLE tickets ADD COLUMN IF NOT EXISTS sla_paused_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS sla_paused_minutes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS sla_warning_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS tickets_sla_active_idx ON tickets (due_at) WHERE resolved_at IS NULL AND sla_paused_at IS NULL;
