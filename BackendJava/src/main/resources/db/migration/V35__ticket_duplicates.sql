ALTER TABLE tickets ADD COLUMN IF NOT EXISTS duplicate_of_id UUID REFERENCES tickets (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS tickets_duplicate_idx ON tickets (duplicate_of_id);
