CREATE TABLE overview_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    widget_order VARCHAR(1000) NOT NULL,
    hidden_widgets VARCHAR(500) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT overview_preferences_user_workspace_unique UNIQUE (user_id, workspace_id)
);

CREATE INDEX overview_preferences_workspace_idx ON overview_preferences (workspace_id);
