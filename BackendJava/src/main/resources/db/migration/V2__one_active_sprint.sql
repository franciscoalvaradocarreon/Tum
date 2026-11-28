-- Un proyecto no puede tener dos sprints activos al mismo tiempo.
CREATE UNIQUE INDEX sprints_one_active_per_project
    ON sprints (project_id)
    WHERE state = 'active';
