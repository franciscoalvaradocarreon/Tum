create table if not exists absences (
    id uuid primary key,
    workspace_id uuid not null references workspaces(id) on delete cascade,
    user_id uuid references users(id) on delete cascade,
    start_date date not null,
    end_date date not null,
    kind varchar(20) not null,
    note varchar(200),
    created_at timestamptz not null default now(),
    constraint absences_kind_check check (kind in ('vacation', 'holiday')),
    constraint absences_dates_check check (end_date >= start_date)
);

create index if not exists absences_workspace_idx on absences (workspace_id, start_date, end_date);
