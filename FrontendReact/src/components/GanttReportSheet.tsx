import { Fragment } from 'react'
import type { Status } from '../types'
import { STATUS_META } from '../types'
import { formatDateOnly } from '../lib/date'
import type { GanttReportBounds, GanttReportModel, GanttReportTask } from '../lib/ganttReport'
import { reportBounds } from '../lib/ganttReport'

const DAY_MS = 86_400_000

function localDate(value: string) {
  return new Date(`${value}T00:00:00`)
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function dayDiff(left: Date, right: Date) {
  const start = new Date(left)
  const end = new Date(right)
  start.setHours(0, 0, 0, 0)
  end.setHours(0, 0, 0, 0)
  return Math.round((start.getTime() - end.getTime()) / DAY_MS)
}

function monthSegments(bounds: GanttReportBounds) {
  const segments: Array<{ label: string; days: number }> = []
  for (let offset = 0; offset < bounds.days;) {
    const date = addDays(bounds.start, offset)
    const key = `${date.getFullYear()}-${date.getMonth()}`
    let end = offset
    while (end < bounds.days) {
      const candidate = addDays(bounds.start, end)
      if (`${candidate.getFullYear()}-${candidate.getMonth()}` !== key) break
      end++
    }
    segments.push({
      label: date.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' }).replace('.', ''),
      days: end - offset,
    })
    offset = end
  }
  return segments
}

function taskBar(task: GanttReportTask, bounds: GanttReportBounds) {
  if (!task.startDate && !task.dueDate) return null
  const startValue = task.startDate ?? task.dueDate!
  const endValue = task.dueDate ?? task.startDate!
  const start = Math.max(0, dayDiff(localDate(startValue), bounds.start))
  const end = Math.min(bounds.days - 1, dayDiff(localDate(endValue), bounds.start))
  if (end < start) return null
  const width = Math.max(0.8, ((end - start + 1) / bounds.days) * 100)
  return {
    left: `${(start / bounds.days) * 100}%`,
    width: `${width}%`,
    showLabel: width >= 6,
  }
}

function dateLabel(task: GanttReportTask) {
  if (task.startDate && task.dueDate) {
    return task.startDate === task.dueDate
      ? formatDateOnly(task.startDate)
      : `${formatDateOnly(task.startDate)} — ${formatDateOnly(task.dueDate)}`
  }
  if (task.startDate) return `Desde ${formatDateOnly(task.startDate)}`
  if (task.dueDate) return `Hasta ${formatDateOnly(task.dueDate)}`
  return 'Sin fechas'
}

function rangeLabel(bounds: GanttReportBounds) {
  const toIso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return `${formatDateOnly(toIso(bounds.start))} — ${formatDateOnly(toIso(addDays(bounds.start, bounds.days - 1)))}`
}

export function GanttReportSheet({
  model,
  showAssignee = false,
}: {
  model: GanttReportModel
  showAssignee?: boolean
}) {
  const bounds = reportBounds(model)
  const months = monthSegments(bounds)
  const tasks = model.groups.flatMap((group) => group.tasks)
  const statuses = Array.from(new Set(tasks.map((task) => task.status))) as Status[]
  const todayOffset = dayDiff(new Date(), bounds.start)
  const todayLeft = todayOffset >= 0 && todayOffset < bounds.days
    ? `${((todayOffset + 0.5) / bounds.days) * 100}%`
    : null

  return (
    <article className="gantt-report" aria-label={`Gantt de ${model.projectName}`}>
      <header className="gantt-report__head">
        <div>
          <span className="gantt-report__kicker">Planificación</span>
          <h1>{model.projectName}</h1>
          <p>
            Gantt <span aria-hidden="true">·</span> {rangeLabel(bounds)} <span aria-hidden="true">·</span>{' '}
            {tasks.length} {tasks.length === 1 ? 'tarea' : 'tareas'}
          </p>
        </div>
        <div className="gantt-report__meta">
          <strong>Tum</strong>
          <span>Generado el {new Date(model.generatedAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </div>
      </header>

      <div className="gantt-report__legend" aria-label="Leyenda de estados">
        {statuses.map((status) => (
          <span key={status}><i className={`gantt-report__dot gantt-report__dot--${status}`} aria-hidden="true" />{STATUS_META[status].label}</span>
        ))}
        {model.undatedCount > 0 && (
          <span className="gantt-report__note">{model.undatedCount} {model.undatedCount === 1 ? 'tarea' : 'tareas'} sin fechas</span>
        )}
      </div>

      {model.groups.length === 0 ? (
        <p className="gantt-report__empty">No hay tareas con fechas para mostrar en este proyecto.</p>
      ) : (
        <div className="gantt-report__table">
          <div className="gantt-report__row gantt-report__row--months">
            <div className="gantt-report__task gantt-report__task--head">Tarea</div>
            <div className="gantt-report__months">
              {months.map((month) => (
                <span key={`${month.label}-${month.days}`} style={{ flexBasis: `${(month.days / bounds.days) * 100}%` }}>{month.label}</span>
              ))}
            </div>
          </div>
          {model.groups.map((group, groupIndex) => (
            <Fragment key={`${group.label}-${groupIndex}`}>
              <div className="gantt-report__group">
                <strong>{group.label}</strong>
                {group.description && <span>{group.description}</span>}
              </div>
              {group.tasks.map((task) => {
                const bar = taskBar(task, bounds)
                const meta = [dateLabel(task), showAssignee && task.assigneeName ? task.assigneeName : null, STATUS_META[task.status]?.label]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <div className="gantt-report__row" key={task.key}>
                    <div className="gantt-report__task">
                      <div className="gantt-report__task-line">
                        <span className="gantt-report__key">{task.key}</span>
                        <strong>{task.title}</strong>
                      </div>
                      <span className="gantt-report__sub">{meta}</span>
                    </div>
                    <div className="gantt-report__track">
                      {todayLeft && <span className="gantt-report__today" style={{ left: todayLeft }} aria-hidden="true" />}
                      {bar ? (
                        <span className={`gantt-report__bar gantt-report__bar--${task.status}`} style={bar} title={`${task.key} · ${task.title} · ${dateLabel(task)}`}>
                          {bar.showLabel ? task.key : null}
                        </span>
                      ) : (
                        <span className="gantt-report__no-date">Sin fechas</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </Fragment>
          ))}
        </div>
      )}

      <footer className="gantt-report__foot">
        <span>Tum <span aria-hidden="true">·</span> Gantt de {model.projectName}</span>
        <span>{model.projectKey}</span>
      </footer>
    </article>
  )
}
