-- Retención y papelera de adjuntos del chat.
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE chat_attachments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE attachments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS attachment_purge_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    storage_key VARCHAR(255) NOT NULL,
    deleted_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS chat_messages_deleted_idx ON chat_messages (deleted_at);
CREATE INDEX IF NOT EXISTS chat_attachments_deleted_idx ON chat_attachments (deleted_at);
CREATE INDEX IF NOT EXISTS attachments_deleted_idx ON attachments (deleted_at);
CREATE INDEX IF NOT EXISTS attachment_purge_queue_deleted_idx ON attachment_purge_queue (deleted_at);
