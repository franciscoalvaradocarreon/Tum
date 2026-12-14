create table if not exists workspace_calendars (
    workspace_id uuid primary key references workspaces(id) on delete cascade,
    working_days varchar(20) not null default '1,2,3,4,5',
    updated_at timestamptz not null default now()
);
