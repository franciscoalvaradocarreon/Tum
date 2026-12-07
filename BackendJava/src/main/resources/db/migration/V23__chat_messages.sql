CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    recipient_id UUID REFERENCES users (id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_messages_general_idx
    ON chat_messages (workspace_id, created_at)
    WHERE recipient_id IS NULL;

CREATE INDEX IF NOT EXISTS chat_messages_direct_idx
    ON chat_messages (workspace_id, sender_id, recipient_id, created_at);
