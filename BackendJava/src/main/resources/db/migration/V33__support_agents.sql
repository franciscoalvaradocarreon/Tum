ALTER TABLE workspace_members ADD COLUMN IF NOT EXISTS support_agent BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS workspace_members_agent_idx ON workspace_members (workspace_id, support_agent);
