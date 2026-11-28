import { ArrowUpRight, MessageSquare, Plus } from 'lucide-react'
import type { Project } from '../types'
import { useWorkspace } from '../store/store'
import {
  activeSprint,
  canEditProject,
  memberById,
  nextSprint,
  sprintIssues,
  sprintTotals,
  sumPoints,
  workItems,
} from '../lib/selectors'
import { daysRemaining, formatDay, formatLongDay, formatRange, formatRelative } from '../lib/date'
import { Avatar, Points, PriorityIcon, StatusDot } from './ui'

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 }

export function Overview({
  project,
  onOpenIssue,
  onGoToBoard,
  onCreateIssue,
}: {
  project: Project
  onOpenIssue: (key: string) => void
  onGoToBoard: () => void
  onCreateIssue: () => void
}) {
  const { data } = useWorkspace()
  const canEdit = canEditProject(project)
  const sprint = activeSprint(data, project.id)
  const totals = sprint ? sprintTotals(data, sprint.id) : null
  const upcoming = nextSprint(data, project.id)
  const currentUser = data.members.find((member) => member.id === data.currentUserId)
  const issues = workItems(data, project.id)
  const openIssues = issues.filter((issue) => issue.status !== 'done')

  const myOpen = issues
    .filter((issue) => issue.assigneeId === data.currentUserId && issue.status !== 'done')
    .sort((a, b) => {
      const aActive = a.sprintId === sprint?.id ? 0 : 1
      const bActive = b.sprintId === sprint?.id ? 0 : 1
      if (aActive !== bActive) return aActive - bActive
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    })
  const myIssues = myOpen.slice(0, 5)

  const activeIssues = sprint ? sprintIssues(data, sprint.id) : []
  const load = data.members
    .map((member) => {
      const assigned = activeIssues.filter(
        (issue) => issue.assigneeId === member.id && issue.status !== 'done',
      )
      return { member, points: sumPoints(assigned), count: assigned.length }
    })
    .filter((row) => row.count > 0)
    .sort((a, b) => b.points - a.points)
  const maxLoad = Math.max(1, ...load.map((row) => row.points))
  const unassigned = activeIssues.filter((issue) => !issue.assigneeId && issue.status !== 'done').length

  const events = issues
    .flatMap((issue) => {
      const items: Array<{
        id: string
        at: string
        actorId: string
        kind: 'created' | 'resolved' | 'comment'
        issueKey: string
        title: string
        issueId: string
        body?: string
      }> = [
        {
          id: `${issue.id}-c`,
          at: issue.createdAt,
          actorId: issue.reporterId,
          kind: 'created',
          issueKey: issue.key,
          title: issue.title,
          issueId: issue.id,
        },
      ]
      if (issue.resolvedAt) {
        items.push({
          id: `${issue.id}-r`,
          at: issue.resolvedAt,
          actorId: issue.assigneeId ?? issue.reporterId,
          kind: 'resolved',
          issueKey: issue.key,
          title: issue.title,
          issueId: issue.id,
        })
      }
      for (const comment of issue.comments) {
        items.push({
          id: comment.id,
          at: comment.createdAt,
          actorId: comment.authorId,
          kind: 'comment',
          issueKey: issue.key,
          title: issue.title,
          issueId: issue.id,
          body: comment.body,
        })
      }
      return items
    })
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 6)

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <p className="kicker">
              {project.name} <span className="kicker__sep">/</span> Resumen
            </p>
            <h1>Resumen</h1>
            <p className="page-head__sub">{formatLongDay(new Date())}</p>
          </div>
          <button type="button" className="btn btn--quiet page-head__aside" onClick={onGoToBoard}>
            Ver tablero
            <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {sprint && totals ? (
          <section className="sprint-panel" aria-label={`${sprint.name}, ${sprint.theme}`}>
            <div className="sprint-panel__top">
              <div>
                <div className="sprint-panel__status">
                  <StatusDot status="progress" />
                  En curso
                  <span aria-hidden="true">·</span>
                  {sprint.name}
                </div>
                <h2>{sprint.theme}</h2>
                <p className="sprint-panel__dates">
                  {formatRange(sprint.start, sprint.end)} <span aria-hidden="true">·</span> {daysRemaining(sprint.end)}{' '}
                  {daysRemaining(sprint.end) === 1 ? 'día restante' : 'días restantes'}
                </p>
              </div>
              <button type="button" className="btn btn--primary btn--sm" onClick={onCreateIssue} disabled={!canEdit}>
                <Plus size={14} strokeWidth={2.1} aria-hidden="true" />
                Añadir tarea
              </button>
            </div>

            <div className="measure-row measure-row--wide">
              <div
                className="measure"
                role="progressbar"
                aria-valuenow={totals.donePoints}
                aria-valuemin={0}
                aria-valuemax={totals.points}
                aria-label="Puntos completados del sprint"
              >
                <span
                  className="measure__fill"
                  style={{ width: `${totals.points ? (totals.donePoints / totals.points) * 100 : 0}%` }}
                />
              </div>
              <span className="measure__value">
                {Math.round(totals.points ? (totals.donePoints / totals.points) * 100 : 0)}%
              </span>
            </div>

            <div className="figures">
              <div className="figure">
                <span className="figure__value">{totals.donePoints}</span>
                <span className="figure__label">pts completados</span>
              </div>
              <div className="figure">
                <span className="figure__value">{totals.points - totals.donePoints}</span>
                <span className="figure__label">pts restantes</span>
              </div>
              <div className="figure">
                <span className="figure__value">
                  {sumPoints(activeIssues.filter((issue) => issue.status === 'progress'))}
                </span>
                <span className="figure__label">pts en curso</span>
              </div>
              <div className="figure">
                <span className="figure__value">{unassigned}</span>
                <span className="figure__label">tareas sin asignar</span>
              </div>
            </div>

            {upcoming && (
              <p className="sprint-panel__next">
                Después: {upcoming.name} · {upcoming.theme} · empieza el {formatDay(upcoming.start)}
              </p>
            )}
          </section>
        ) : (
          <section className="sprint-panel">
            <h2>Sin sprint activo</h2>
            <p className="sprint-panel__dates">
              {openIssues.length} tareas abiertas esperando en el backlog.
            </p>
            <button type="button" className="btn btn--secondary" onClick={onGoToBoard}>
              Ir al tablero
            </button>
          </section>
        )}

        <div className="overview-grid">
          <div className="overview-col">
            <section className="panel">
              <header className="panel__head">
                <div>
                  <h3>Mi trabajo</h3>
                  <p className="panel__sub">
                    {currentUser?.name.split(' ')[0]} · {myOpen.length} tareas abiertas
                  </p>
                </div>
              </header>
              <div className="work-list">
                {myIssues.map((issue) => (
                  <button key={issue.id} className="work-row" type="button" onClick={() => onOpenIssue(issue.key)}>
                    <StatusDot status={issue.status} />
                    <span className="work-row__title">
                      <span className="work-row__key">{issue.key}</span>
                      <span className="work-row__text">{issue.title}</span>
                    </span>
                    <span className="work-row__where">
                      {issue.sprintId === sprint?.id ? sprint.name : issue.sprintId ? 'Próximo sprint' : 'Backlog'}
                    </span>
                    <PriorityIcon priority={issue.priority} />
                    <Points value={issue.points} />
                  </button>
                ))}
                {myIssues.length === 0 && <p className="panel__empty">No tienes tareas abiertas en este proyecto.</p>}
              </div>
            </section>

            <section className="panel">
              <header className="panel__head">
                <div>
                  <h3>Carga del equipo</h3>
                  <p className="panel__sub">Puntos abiertos en {sprint?.name ?? 'el sprint'}</p>
                </div>
              </header>
              <div className="load-list">
                {load.map((row, index) => (
                  <div className="load-row" key={row.member.id}>
                    <Avatar member={row.member} size="sm" />
                    <span className="load-row__name">{row.member.name}</span>
                    <span className="load-row__bar" aria-hidden="true">
                      <span
                        className={`load-row__fill ${index === 0 ? 'load-row__fill--lead' : ''}`}
                        style={{ width: `${(row.points / maxLoad) * 100}%` }}
                      />
                    </span>
                    <span className="load-row__value">{row.points} pts</span>
                  </div>
                ))}
                {load.length === 0 && <p className="panel__empty">No hay trabajo asignado en este sprint.</p>}
              </div>
            </section>
          </div>

          <section className="panel panel--activity">
            <header className="panel__head">
              <div>
                <h3>Actividad</h3>
                <p className="panel__sub">Últimos movimientos del proyecto</p>
              </div>
            </header>
            <div className="activity-list">
              {events.map((event) => {
                const actor = memberById(data, event.actorId)
                return (
                  <button
                    key={event.id}
                    type="button"
                    className="activity-row"
                    onClick={() => onOpenIssue(event.issueKey)}
                  >
                    <Avatar member={actor} size="sm" />
                    <span className="activity-row__body">
                      <span className="activity-row__line">
                        <strong>{actor?.name.split(' ')[0] ?? 'Alguien'}</strong>{' '}
                        {event.kind === 'created' && 'creó'}
                        {event.kind === 'resolved' && 'cerró'}
                        {event.kind === 'comment' && 'comentó en'}{' '}
                        <span className="mono activity-row__key">{event.issueKey}</span>
                      </span>
                      <span className="activity-row__detail">
                        {event.kind === 'comment' && event.body ? event.body : event.title}
                      </span>
                    </span>
                    <span className="activity-row__time">{formatRelative(event.at)}</span>
                  </button>
                )
              })}
              {events.length === 0 && <p className="panel__empty">Sin actividad todavía.</p>}
            </div>
            <footer className="panel__foot">
              <MessageSquare size={13} strokeWidth={1.8} aria-hidden="true" />
              {issues.reduce((total, issue) => total + issue.comments.length, 0)} comentarios en el proyecto
            </footer>
          </section>
        </div>
      </div>
    </div>
  )
}
