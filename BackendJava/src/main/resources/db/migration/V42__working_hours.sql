alter table workspace_calendars add column if not exists hours_per_day numeric(4,2) not null default 8;
