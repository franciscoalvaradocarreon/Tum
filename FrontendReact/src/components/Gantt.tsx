import { CalendarDays, ChevronLeft, ChevronRight, Flag } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Issue, Project } from '../types'
import { formatDateOnly } from '../lib/date'
import { memberById, workItems } from '../lib/selectors'
import { useWorkspace } from '../store/store'
import { Avatar, StatusDot } from './ui'

const DAY_WIDTH = 30
const ROW_HEIGHT = 38

function dayStart(value: string | null | undefined) {
  if (!value) return null
  const date = new Date(value + 'T00:00:00')
  return Number.isNaN(date.getTime()) ? null : date
}

function dayDiff(left: Date, right: Date) {
  return Math.round((left.getTime() - right.getTime()) / 86_400_000)
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function monday(date: Date) {
  const next = new Date(date)
  const day = next.getDay()
  next.setDate(next.getDate() - (day === 0 ? 6 : day - 1))
  next.setHours(0, 0, 0, 0)
  return next
}

export function Gantt({ project, onOpenIssue }: { project: Project; onOpenIssue: (key: string) => void }) {
  const { data } = useWorkspace()
  const [offset, setOffset] = useState(0)
  const tasks = workItems(data, project.id)
  const dated = tasks.filter((task) => task.startDate || task.dueDate)

  const bounds = useMemo(() => {
    const dates = dated.flatMap((task) => [dayStart(task.startDate), dayStart(task.dueDate)]).filter(Boolean) as Date[]
    const oldest = dates.length ? new Date(Math.min(...dates.map((date) => date.getTime()))) : new Date()
    const newest = dates.length ? new Date(Math.max(...dates.map((date) => date.getTime()))) : addDays(new Date(), 35)
    const start = monday(addDays(oldest, -7 + offset * 14))
    const end = addDays(monday(addDays(newest, 14 + offset * 14)), 6)
    const days = Math.max(42, Math.min(180, dayDiff(end, start) + 1))
    return { start, days }
  }, [dated, offset])

  const months = useMemo(() => {
    const result: Array<{ label: string; days: number }> = []
    for (let index = 0; index < bounds.days; index++) {
      const date = addDays(bounds.start, index)
      const label = date.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' })
      const last = result[result.length - 1]
      if (last?.label === label) last.days += 1
      else result.push({ label, days: 1 })
    }
    return result
  }, [bounds])

  const groups = [
    ...data.sprints
      .filter((sprint) => sprint.projectId === project.id)
      .sort((left, right) => left.start.localeCompare(right.start))
      .map((sprint) => ({ id: sprint.id, label: sprint.name, state: sprint.state, tasks: tasks.filter((task) => task.sprintId === sprint.id) })),
    { id: 'backlog', label: 'Sin sprint', state: 'backlog' as const, tasks: tasks.filter((task) => !task.sprintId) },
  ].filter((group) => group.tasks.length > 0)

  const today = dayStart(new Date().toISOString().slice(0, 10))
  const todayLeft = today ? dayDiff(today, bounds.start) * DAY_WIDTH : -1

  function bar(issue: Issue) {
    const start = dayStart(issue.startDate) ?? dayStart(issue.dueDate)
    const due = dayStart(issue.dueDate) ?? dayStart(issue.startDate)
    if (!start || !due) return null
    const left = Math.max(0, dayDiff(start, bounds.start)) * DAY_WIDTH
    const width = Math.max(DAY_WIDTH, (dayDiff(due, start) + 1) * DAY_WIDTH)
    return { left, width }
  }

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <p className="kicker">
              {project.name} <span className="kicker__sep">/</span> Planificación
            </p>
            <h1>Gantt</h1>
            <p className="page-head__sub">
              {dated.length} de {tasks.length} tareas con fechas · {bounds.start.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} —{' '}
              {addDays(bounds.start, bounds.days - 1).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
            </p>
          </div>
          <div className="page-head__actions">
            <button type="button" className="icon-btn" aria-label="Periodo anterior" onClick={() => setOffset((value) => value - 1)}>
              <ChevronLeft size={16} strokeWidth={1.9} />
            </button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setOffset(0)}>
              Hoy
            </button>
            <button type="button" className="icon-btn" aria-label="Periodo siguiente" onClick={() => setOffset((value) => value + 1)}>
              <ChevronRight size={16} strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {dated.length === 0 ? (
          <section className="panel panel--empty">
            <CalendarDays size={20} strokeWidth={1.6} aria-hidden="true" />
            <h2>Sin tareas planificadas</h2>
            <p>Abre una tarea y define inicio y vencimiento para colocarla en el Gantt.</p>
          </section>
        ) : (
          <div className="gantt">
            <div className="gantt__labels">
              <div className="gantt__label-head">
                <span>Tarea</span>
                <span>Responsable</span>
              </div>
              {groups.map((group) => (
                <div key={group.id}>
                  <div className="gantt__group" style={{ height: 30 }}>
                    <span>{group.label}</span>
                    <small>{group.tasks.length}</small>
                  </div>
                  {group.tasks.map((issue) => {
                    const member = memberById(data, issue.assigneeId)
                    return (
                      <button
                        type="button"
                        key={issue.id}
                        className="gantt__task-label"
                        style={{ height: ROW_HEIGHT }}
                        onClick={() => onOpenIssue(issue.key)}
                      >
                        <StatusDot status={issue.status} />
                        <span className="gantt__task-key">{issue.key}</span>
                        <span className="gantt__task-title">{issue.title}</span>
                        <Avatar member={member} size="xs" />
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="gantt__scroll">
              <div className="gantt__canvas" style={{ width: bounds.days * DAY_WIDTH }}>
                <div className="gantt__months">
                  {months.map((month) => (
                    <span key={month.label + month.days} style={{ width: month.days * DAY_WIDTH }}>{month.label}</span>
                  ))}
                </div>
                <div className="gantt__days">
                  {Array.from({ length: bounds.days }, (_, index) => {
                    const date = addDays(bounds.start, index)
                    const weekend = date.getDay() === 0 || date.getDay() === 6
                    return (
                      <span
                        key={index}
                        className={weekend ? 'gantt__day gantt__day--weekend' : 'gantt__day'}
                        style={{ width: DAY_WIDTH }}
                        title={date.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })}
                      >
                        {date.getDate()}
                      </span>
                    )
                  })}
                </div>

                {todayLeft >= 0 && todayLeft < bounds.days * DAY_WIDTH && (
                  <span className="gantt__today" style={{ left: todayLeft + Math.round(DAY_WIDTH / 2) }} aria-label="Hoy" />
                )}

                {groups.map((group) => (
                  <div key={group.id}>
                    <div className="gantt__group-row" style={{ height: 30 }} />
                    {group.tasks.map((issue) => {
                      const position = bar(issue)
                      return (
                        <div className="gantt__row" key={issue.id} style={{ height: ROW_HEIGHT }}>
                          {position ? (
                            <button
                              type="button"
                              className={`gantt__bar gantt__bar--${issue.status}`}
                              style={{ left: position.left, width: position.width }}
                              onClick={() => onOpenIssue(issue.key)}
                              title={`${issue.key} · ${issue.title}`}
                            >
                              <span>{issue.title}</span>
                              {issue.startDate && issue.dueDate && (
                                <small>{formatDateOnly(issue.startDate)} — {formatDateOnly(issue.dueDate)}</small>
                              )}
                            </button>
                          ) : (
                            <button type="button" className="gantt__missing" onClick={() => onOpenIssue(issue.key)}>
                              <Flag size={11} strokeWidth={1.8} /> Sin fechas
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
