-- Fechas de planificación para el Gantt.
ALTER TABLE issues ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE issues ADD COLUMN IF NOT EXISTS due_date DATE;
