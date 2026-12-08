CREATE TABLE IF NOT EXISTS chat_reads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    peer_id UUID REFERENCES users (id) ON DELETE CASCADE,
    last_read_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chat_reads_unique UNIQUE (workspace_id, user_id, peer_id)
);
CREATE INDEX IF NOT EXISTS chat_reads_lookup_idx ON chat_reads (workspace_id, user_id, peer_id);
