create table if not exists issue_movements (
    id uuid primary key,
    issue_id uuid not null references issues(id) on delete cascade,
    actor_id uuid references users(id) on delete set null,
    from_sprint_id uuid,
    to_sprint_id uuid,
    from_column_id uuid,
    to_column_id uuid,
    from_status varchar(20) not null,
    to_status varchar(20) not null,
    created_at timestamptz not null default now(),
    undone boolean not null default false,
    superseded boolean not null default false
);
create index if not exists issue_movements_issue_idx on issue_movements (issue_id, created_at desc);
