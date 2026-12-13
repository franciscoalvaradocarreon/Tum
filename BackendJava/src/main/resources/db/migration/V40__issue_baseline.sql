alter table issues add column if not exists baseline_start_date date;
alter table issues add column if not exists baseline_due_date date;

update issues i
set baseline_start_date = coalesce(i.baseline_start_date, i.start_date),
    baseline_due_date = coalesce(i.baseline_due_date, i.due_date)
where i.sprint_id in (select id from sprints where state = 'active');
