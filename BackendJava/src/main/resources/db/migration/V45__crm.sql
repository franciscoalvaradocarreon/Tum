ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS crm_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE workspace_members ADD COLUMN IF NOT EXISTS crm_role VARCHAR(20) NOT NULL DEFAULT 'ninguno';
ALTER TABLE workspace_members DROP CONSTRAINT IF EXISTS workspace_members_crm_role_check;
ALTER TABLE workspace_members ADD CONSTRAINT workspace_members_crm_role_check
    CHECK (crm_role IN ('ninguno', 'lector', 'vendedor', 'responsable'));
CREATE INDEX IF NOT EXISTS workspace_members_crm_role_idx ON workspace_members (workspace_id, crm_role);

CREATE TABLE crm_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    website VARCHAR(255) NOT NULL DEFAULT '',
    industry VARCHAR(100) NOT NULL DEFAULT '',
    phone VARCHAR(40) NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    owner_id UUID REFERENCES users (id) ON DELETE SET NULL,
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX crm_accounts_workspace_idx ON crm_accounts (workspace_id, name);
CREATE INDEX crm_accounts_owner_idx ON crm_accounts (owner_id);

CREATE TABLE crm_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    account_id UUID REFERENCES crm_accounts (id) ON DELETE SET NULL,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(255) NOT NULL DEFAULT '',
    phone VARCHAR(40) NOT NULL DEFAULT '',
    job_title VARCHAR(120) NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX crm_contacts_workspace_idx ON crm_contacts (workspace_id, name);
CREATE INDEX crm_contacts_account_idx ON crm_contacts (account_id);
CREATE INDEX crm_contacts_email_idx ON crm_contacts (workspace_id, lower(email));

CREATE TABLE crm_opportunities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES crm_accounts (id) ON DELETE CASCADE,
    contact_id UUID REFERENCES crm_contacts (id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    stage VARCHAR(20) NOT NULL DEFAULT 'nuevo',
    amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) NOT NULL DEFAULT 'MXN',
    probability INTEGER NOT NULL DEFAULT 10,
    expected_close_date DATE,
    source VARCHAR(120) NOT NULL DEFAULT '',
    owner_id UUID REFERENCES users (id) ON DELETE SET NULL,
    lost_reason VARCHAR(300) NOT NULL DEFAULT '',
    won_at TIMESTAMPTZ,
    lost_at TIMESTAMPTZ,
    project_id UUID REFERENCES projects (id) ON DELETE SET NULL,
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT crm_opportunities_stage_check
        CHECK (stage IN ('nuevo', 'calificado', 'propuesta', 'negociacion', 'ganada', 'perdida')),
    CONSTRAINT crm_opportunities_amount_check CHECK (amount >= 0),
    CONSTRAINT crm_opportunities_probability_check CHECK (probability BETWEEN 0 AND 100)
);
CREATE INDEX crm_opportunities_workspace_idx ON crm_opportunities (workspace_id, stage);
CREATE INDEX crm_opportunities_account_idx ON crm_opportunities (account_id);
CREATE INDEX crm_opportunities_owner_idx ON crm_opportunities (owner_id);
CREATE INDEX crm_opportunities_project_idx ON crm_opportunities (project_id);

CREATE TABLE crm_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    company VARCHAR(160) NOT NULL DEFAULT '',
    email VARCHAR(255) NOT NULL DEFAULT '',
    phone VARCHAR(40) NOT NULL DEFAULT '',
    source VARCHAR(120) NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'nuevo',
    owner_id UUID REFERENCES users (id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT '',
    converted_account_id UUID REFERENCES crm_accounts (id) ON DELETE SET NULL,
    converted_contact_id UUID REFERENCES crm_contacts (id) ON DELETE SET NULL,
    converted_opportunity_id UUID REFERENCES crm_opportunities (id) ON DELETE SET NULL,
    converted_at TIMESTAMPTZ,
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT crm_leads_status_check
        CHECK (status IN ('nuevo', 'contactado', 'calificado', 'descalificado', 'convertido'))
);
CREATE INDEX crm_leads_workspace_idx ON crm_leads (workspace_id, status);
CREATE INDEX crm_leads_owner_idx ON crm_leads (owner_id);
CREATE INDEX crm_leads_email_idx ON crm_leads (workspace_id, lower(email));

CREATE TABLE crm_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    target_type VARCHAR(20) NOT NULL,
    target_id UUID NOT NULL,
    owner_id UUID REFERENCES users (id) ON DELETE SET NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    due_at TIMESTAMPTZ,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT crm_activities_type_check CHECK (type IN ('llamada', 'reunion', 'correo', 'seguimiento')),
    CONSTRAINT crm_activities_target_check CHECK (target_type IN ('cuenta', 'contacto', 'lead', 'oportunidad'))
);
CREATE INDEX crm_activities_workspace_idx ON crm_activities (workspace_id, occurred_at);
CREATE INDEX crm_activities_target_idx ON crm_activities (workspace_id, target_type, target_id);
CREATE INDEX crm_activities_owner_idx ON crm_activities (owner_id);

CREATE TABLE crm_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL,
    target_id UUID NOT NULL,
    body TEXT NOT NULL,
    author_id UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT crm_notes_target_check CHECK (target_type IN ('cuenta', 'contacto', 'lead', 'oportunidad'))
);
CREATE INDEX crm_notes_target_idx ON crm_notes (workspace_id, target_type, target_id);

CREATE TABLE crm_opportunity_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    opportunity_id UUID NOT NULL REFERENCES crm_opportunities (id) ON DELETE CASCADE,
    from_stage VARCHAR(20),
    to_stage VARCHAR(20) NOT NULL,
    actor_id UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX crm_opportunity_movements_opp_idx ON crm_opportunity_movements (opportunity_id, created_at);
