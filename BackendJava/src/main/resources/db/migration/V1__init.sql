CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    job_role VARCHAR(80) NOT NULL DEFAULT 'Equipo',
    tone VARCHAR(20) NOT NULL DEFAULT 'sand',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_lower_unique ON users (LOWER(email));

CREATE TABLE workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(80) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT workspaces_slug_unique UNIQUE (slug)
);

CREATE TABLE workspace_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'member')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT workspace_members_unique UNIQUE (workspace_id, user_id)
);

CREATE INDEX workspace_members_user_idx ON workspace_members (user_id);

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    project_key VARCHAR(8) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    lead_id UUID REFERENCES users (id) ON DELETE SET NULL,
    issue_counter INTEGER NOT NULL DEFAULT 100,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT projects_key_unique UNIQUE (workspace_id, project_key)
);

CREATE INDEX projects_workspace_idx ON projects (workspace_id);

CREATE TABLE sprints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    theme VARCHAR(120) NOT NULL DEFAULT '',
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    state VARCHAR(10) NOT NULL CHECK (state IN ('future', 'active', 'closed')),
    committed INTEGER NOT NULL DEFAULT 0,
    closed_at TIMESTAMPTZ,
    CONSTRAINT sprints_dates_check CHECK (end_date > start_date)
);

CREATE INDEX sprints_project_idx ON sprints (project_id);
CREATE INDEX sprints_state_idx ON sprints (project_id, state);

CREATE TABLE issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    sprint_id UUID REFERENCES sprints (id) ON DELETE SET NULL,
    number INTEGER NOT NULL,
    issue_key VARCHAR(16) NOT NULL,
    title VARCHAR(300) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    type VARCHAR(10) NOT NULL CHECK (type IN ('story', 'bug', 'task')),
    status VARCHAR(10) NOT NULL CHECK (status IN ('backlog', 'todo', 'progress', 'review', 'done')),
    priority VARCHAR(10) NOT NULL CHECK (priority IN ('urgent', 'high', 'medium', 'low')),
    assignee_id UUID REFERENCES users (id) ON DELETE SET NULL,
    reporter_id UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    points INTEGER NOT NULL DEFAULT 1 CHECK (points >= 0),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    CONSTRAINT issues_number_unique UNIQUE (project_id, number),
    CONSTRAINT issues_key_unique UNIQUE (project_id, issue_key)
);

CREATE INDEX issues_project_idx ON issues (project_id);
CREATE INDEX issues_sprint_idx ON issues (sprint_id);
CREATE INDEX issues_assignee_idx ON issues (assignee_id);
CREATE INDEX issues_status_idx ON issues (project_id, status);

CREATE TABLE labels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL
);

CREATE UNIQUE INDEX labels_workspace_name_unique ON labels (workspace_id, LOWER(name));

CREATE TABLE issue_labels (
    issue_id UUID NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    label_id UUID NOT NULL REFERENCES labels (id) ON DELETE CASCADE,
    PRIMARY KEY (issue_id, label_id)
);

CREATE TABLE comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id UUID NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX comments_issue_idx ON comments (issue_id, created_at);
