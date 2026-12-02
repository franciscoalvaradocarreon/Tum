-- Tareas recurrentes: la tarea original genera una copia al vencer el periodo.

ALTER TABLE issues
    ADD COLUMN IF NOT EXISTS recurrence VARCHAR(10) NOT NULL DEFAULT 'none',
    ADD COLUMN IF NOT EXISTS recurrence_next_at TIMESTAMPTZ;
