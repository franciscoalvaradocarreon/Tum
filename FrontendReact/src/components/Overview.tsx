import { ArrowUpRight, Briefcase, CalendarRange, MessageSquare, Plus, Ticket as TicketIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { ChatUnread, CrmSnapshot, Project, View } from '../types'
import { isCompletedStatus } from '../types'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import {
  activeSprint,
  canEditProject,
  memberById,
  nextSprint,
  sprintIssues,
  sumPoints,
  workItems,
} from '../lib/selectors'
import { daysBetween, daysRemaining, formatDay, formatLongDay, formatRange, formatRelative } from '../lib/date'
import { Avatar, Points, PriorityIcon, StatusDot } from './ui'

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 }

type TicketReport = Awaited<ReturnType<typeof api.ticketReports>>
type PulseData = { chatUnread: ChatUnread | null; ticketReport: TicketReport | null; crm: CrmSnapshot | null }

function money(amount: number, currency = 'MXN') {
  const safeCurrency = /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : 'MXN'
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${safeCurrency} ${Math.round(amount)}`
  }
}

function PulseCard({
  title,
  icon: Icon,
  scope,
  actionLabel,
  onAction,
  children,
}: {
  title: string
  icon: typeof CalendarRange
  scope: string
  actionLabel: string
  onAction: () => void
  children: ReactNode
}) {
  return (
    <article className="overview-pulse__card">
      <header className="overview-pulse__head">
        <span className="overview-pulse__name">
          <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
          {title}
        </span>
        <span className="overview-pulse__scope" title={scope}>{scope}</span>
      </header>
      <div className="overview-pulse__body">{children}</div>
      <button type="button" className="overview-pulse__link" onClick={onAction}>
        {actionLabel}
        <ArrowUpRight size={13} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </article>
  )
}

export function Overview({
  project,
  onOpenIssue,
  onGoToBoard,
  onCreateIssue,
  onNavigate,
}: {
  project: Project
  onOpenIssue: (key: string) => void
  onGoToBoard: () => void
  onCreateIssue: () => void
  onNavigate: (view: View) => void
}) {
  const { data } = useWorkspace()
  const [pulse, setPulse] = useState<PulseData | null>(null)
  const canEdit = canEditProject(project)
  const isKanban = project.boardType === 'kanban'
  const sprint = activeSprint(data, project.id)
  const upcoming = nextSprint(data, project.id)
  const currentUser = data.members.find((member) => member.id === data.currentUserId)
  const issues = workItems(data, project.id)
  const openIssues = issues.filter((issue) => !isCompletedStatus(issue.status))
  const activeIssues = sprint ? sprintIssues(data, sprint.id) : []
  const workIssues = isKanban ? issues : activeIssues
  const workOpen = workIssues.filter((issue) => !isCompletedStatus(issue.status))
  const workDone = workIssues.filter((issue) => isCompletedStatus(issue.status))
  const workTotalPoints = sumPoints(workIssues)
  const workDonePoints = sumPoints(workDone)
  const workPercent = workTotalPoints ? Math.round((workDonePoints / workTotalPoints) * 100) : 0
  const workInProgressPoints = sumPoints(workOpen.filter((issue) => issue.status === 'progress'))
  const unassigned = workOpen.filter((issue) => !issue.assigneeId).length
  const crmEnabled = Boolean(data.user.crmEnabled)
  const crmRole = data.user.crmRole ?? 'ninguno'
  const crmAvailable = crmEnabled && crmRole !== 'ninguno'

  useEffect(() => {
    let active = true
    setPulse(null)
    void Promise.all([
      api.chatUnread().catch(() => null),
      api.ticketReports().catch(() => null),
      crmAvailable ? api.crm().catch(() => null) : Promise.resolve(null),
    ]).then(([chatUnread, ticketReport, crm]) => {
      if (active) setPulse({ chatUnread, ticketReport, crm })
    })
    return () => {
      active = false
    }
  }, [data.workspace.id, data.currentUserId, crmAvailable])

  const myOpen = issues
    .filter((issue) => issue.assigneeId === data.currentUserId && !isCompletedStatus(issue.status))
    .sort((a, b) => {
      const aActive = a.sprintId === sprint?.id ? 0 : 1
      const bActive = b.sprintId === sprint?.id ? 0 : 1
      if (aActive !== bActive) return aActive - bActive
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    })
  const myIssues = myOpen.slice(0, 5)

  const load = data.members
    .map((member) => {
      const assigned = workOpen.filter((issue) => issue.assigneeId === member.id)
      return { member, points: sumPoints(assigned), count: assigned.length }
    })
    .filter((row) => row.count > 0)
    .sort((a, b) => b.points - a.points)
  const maxLoad = Math.max(1, ...load.map((row) => row.points))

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

  const today = new Date()
  const baselineRows = issues
    .filter((issue) => issue.baselineDueDate || issue.baselineStartDate)
    .map((issue) => {
      const planned = issue.baselineDueDate ?? issue.baselineStartDate
      const completed = isCompletedStatus(issue.status)
      const actual = completed ? (issue.resolvedAt ? issue.resolvedAt.slice(0, 10) : issue.dueDate) : issue.dueDate
      const deviation = planned && actual ? daysBetween(planned, actual) : null
      let state: 'En plazo' | 'En riesgo' | 'Retrasado' = 'En plazo'
      if (completed) {
        state = deviation !== null && deviation > 0 ? 'Retrasado' : 'En plazo'
      } else if (planned && daysBetween(planned, today) > 0) {
        state = 'Retrasado'
      } else if (planned && daysBetween(today, planned) <= 3) {
        state = 'En riesgo'
      }
      return { issue, state }
    })
  const baselinePoints = baselineRows.reduce((total, row) => total + (row.issue.points ?? 0), 0)
  const baselineDonePoints = baselineRows
    .filter((row) => isCompletedStatus(row.issue.status))
    .reduce((total, row) => total + (row.issue.points ?? 0), 0)
  const baselineProgress = baselinePoints ? Math.round((baselineDonePoints / baselinePoints) * 100) : 0
  const attentionIds = new Set<string>()
  baselineRows.forEach((row) => {
    if (row.state !== 'En plazo') attentionIds.add(row.issue.id)
  })
  issues.forEach((issue) => {
    if (!isCompletedStatus(issue.status) && issue.dueDate && daysBetween(issue.dueDate, today) > 0) {
      attentionIds.add(issue.id)
    }
  })
  const attentionCount = attentionIds.size
  const nextDue = issues
    .filter((issue) => !isCompletedStatus(issue.status) && issue.dueDate && daysBetween(today, issue.dueDate) >= 0)
    .sort((left, right) => (left.dueDate ?? '').localeCompare(right.dueDate ?? ''))[0]

  const ticketReport = pulse?.ticketReport ?? null
  const crm = pulse?.crm ?? null
  const crmLeads = crm
    ? crm.leads.filter((lead) => lead.status !== 'convertido' && lead.status !== 'descalificado')
    : []
  const crmOpenOpportunities = crm
    ? crm.opportunities.filter((opportunity) => opportunity.stage !== 'ganada' && opportunity.stage !== 'perdida')
    : []
  const crmCurrencies = [...new Set(crmOpenOpportunities.map((opportunity) => opportunity.currency))]
  const crmMainCurrency = crmCurrencies.includes('MXN') ? 'MXN' : crmCurrencies[0] ?? 'MXN'
  const crmPipeline = crmOpenOpportunities
    .filter((opportunity) => opportunity.currency === crmMainCurrency)
    .reduce((total, opportunity) => total + opportunity.amount, 0)
  const directUnread = pulse?.chatUnread
    ? Object.entries(pulse.chatUnread.direct)
        .filter(([, count]) => count > 0)
        .sort((left, right) => right[1] - left[1])
        .slice(0, 2)
        .map(([id, count]) => ({ id, name: memberById(data, id)?.name ?? 'Persona', count }))
    : []

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <h1>Resumen</h1>
            <p className="page-head__sub">{formatLongDay(new Date())}</p>
          </div>
          <button type="button" className="btn btn--quiet page-head__aside" onClick={onGoToBoard}>
            Ver tablero
            <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {isKanban || sprint ? (
          <section
            className="sprint-panel"
            aria-label={isKanban ? `${project.name}, flujo Kanban` : `${sprint!.name}, ${sprint!.theme}`}
          >
            <div className="sprint-panel__top">
              <div>
                <div className="sprint-panel__status">
                  <StatusDot status="progress" />
                  {isKanban ? (
                    <>
                      Kanban
                      <span aria-hidden="true">·</span>
                      Flujo continuo
                    </>
                  ) : (
                    <>
                      En curso
                      <span aria-hidden="true">·</span>
                      {sprint!.name}
                    </>
                  )}
                </div>
                <h2>{isKanban ? project.name : sprint!.theme}</h2>
                <p className="sprint-panel__dates">
                  {isKanban ? (
                    <>
                      {workDone.length} de {workIssues.length} tareas terminadas{' '}
                      <span aria-hidden="true">·</span>{' '}
                      {workOpen.length} abiertas
                    </>
                  ) : (
                    <>
                      {formatRange(sprint!.start, sprint!.end)} <span aria-hidden="true">·</span> {daysRemaining(sprint!.end)}{' '}
                      {daysRemaining(sprint!.end) === 1 ? 'día restante' : 'días restantes'}
                    </>
                  )}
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
                aria-valuenow={workDonePoints}
                aria-valuemin={0}
                aria-valuemax={workTotalPoints}
                aria-label={isKanban ? 'Puntos completados del tablero' : 'Puntos completados del sprint'}
              >
                <span className="measure__fill" style={{ width: `${workPercent}%` }} />
              </div>
              <span className="measure__value">{workPercent}%</span>
            </div>

            <div className="figures">
              <div className="figure">
                <span className="figure__value">{workDonePoints}</span>
                <span className="figure__label">pts completados</span>
              </div>
              <div className="figure">
                <span className="figure__value">{workTotalPoints - workDonePoints}</span>
                <span className="figure__label">pts restantes</span>
              </div>
              <div className="figure">
                <span className="figure__value">{workInProgressPoints}</span>
                <span className="figure__label">pts en curso</span>
              </div>
              <div className="figure">
                <span className="figure__value">{unassigned}</span>
                <span className="figure__label">tareas sin asignar</span>
              </div>
            </div>

            {!isKanban && upcoming && (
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

        <section className="overview-pulse" aria-label="Pulso de Planificación, Chat, Tickets y CRM">
          <PulseCard
            title="Planificación"
            icon={CalendarRange}
            scope={project.name}
            actionLabel="Abrir Gantt"
            onAction={() => onNavigate('timeline')}
          >
            <p className="overview-pulse__eyebrow">Próximo vencimiento</p>
            <p className="overview-pulse__lead">{nextDue?.dueDate ? formatDay(nextDue.dueDate) : 'Sin fechas'}</p>
            <p className="overview-pulse__caption">
              {nextDue ? `${nextDue.key} · ${nextDue.title}` : 'No hay tareas abiertas con fecha.'}
            </p>
            <div className="overview-pulse__stats">
              <div className="overview-pulse__stat">
                <span>Cumplimiento</span>
                <strong>{baselineRows.length ? `${baselineProgress}%` : '—'}</strong>
              </div>
              <div className={`overview-pulse__stat ${attentionCount > 0 ? 'overview-pulse__stat--attention' : ''}`}>
                <span>Requieren atención</span>
                <strong>{attentionCount}</strong>
              </div>
            </div>
          </PulseCard>

          <PulseCard
            title="Chat"
            icon={MessageSquare}
            scope={data.workspace.name}
            actionLabel="Abrir chat"
            onAction={() => onNavigate('chat')}
          >
            {!pulse ? (
              <p className="overview-pulse__loading">Cargando…</p>
            ) : pulse.chatUnread ? (
              <>
                <p className="overview-pulse__eyebrow">Mensajes sin leer</p>
                <p className="overview-pulse__lead">{pulse.chatUnread.total}</p>
                <p className="overview-pulse__caption">
                  {pulse.chatUnread.total === 0
                    ? 'Todo al día.'
                    : `${pulse.chatUnread.general} en general · ${pulse.chatUnread.total - pulse.chatUnread.general} directos`}
                </p>
                {directUnread.length > 0 && (
                  <div className="overview-pulse__chatter">
                    {directUnread.map((item) => (
                      <span key={item.id}>
                        <span>{item.name}</span>
                        <strong>{item.count}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="overview-pulse__loading">Sin datos disponibles.</p>
            )}
          </PulseCard>

          <PulseCard
            title="Tickets"
            icon={TicketIcon}
            scope={data.workspace.name}
            actionLabel="Ver bandeja"
            onAction={() => onNavigate('tickets')}
          >
            {!pulse ? (
              <p className="overview-pulse__loading">Cargando…</p>
            ) : ticketReport ? (
              <>
                <p className="overview-pulse__eyebrow">Abiertos</p>
                <p className="overview-pulse__lead">{ticketReport.open}</p>
                <p className="overview-pulse__caption">
                  {ticketReport.total === 1 ? '1 ticket visible' : `${ticketReport.total} tickets visibles`}
                </p>
                <div className="overview-pulse__stats">
                  <div className={`overview-pulse__stat ${ticketReport.overdue > 0 ? 'overview-pulse__stat--attention' : ''}`}>
                    <span>Vencidos</span>
                    <strong>{ticketReport.overdue}</strong>
                  </div>
                  <div className="overview-pulse__stat">
                    <span>Cumplimiento SLA</span>
                    <strong>{ticketReport.slaCompliance}%</strong>
                  </div>
                </div>
              </>
            ) : (
              <p className="overview-pulse__loading">Sin datos disponibles.</p>
            )}
          </PulseCard>

          <PulseCard
            title="CRM"
            icon={Briefcase}
            scope={data.workspace.name}
            actionLabel="Abrir CRM"
            onAction={() => onNavigate('crm-pipeline')}
          >
            {!crmEnabled || crmRole === 'ninguno' ? (
              <p className="overview-pulse__inactive">
                {!crmEnabled ? 'CRM no está activado en este espacio.' : 'No tienes acceso al CRM en este espacio.'}
              </p>
            ) : !pulse ? (
              <p className="overview-pulse__loading">Cargando…</p>
            ) : crm?.enabled ? (
              <>
                <p className="overview-pulse__eyebrow">Pipeline abierto</p>
                <p className="overview-pulse__lead overview-pulse__lead--money">{money(crmPipeline, crmMainCurrency)}</p>
                <div className="overview-pulse__stats">
                  <div className="overview-pulse__stat">
                    <span>Oportunidades</span>
                    <strong>{crmOpenOpportunities.length}</strong>
                  </div>
                  <div className="overview-pulse__stat">
                    <span>Leads activos</span>
                    <strong>{crmLeads.length}</strong>
                  </div>
                </div>
              </>
            ) : crm ? (
              <p className="overview-pulse__inactive">CRM no está activado en este espacio.</p>
            ) : (
              <p className="overview-pulse__loading">Sin datos disponibles.</p>
            )}
          </PulseCard>
        </section>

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
                      {isKanban ? 'Kanban' : issue.sprintId === sprint?.id ? sprint.name : issue.sprintId ? 'Próximo sprint' : 'Backlog'}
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
                  <p className="panel__sub">
                    {isKanban ? 'Puntos abiertos en el flujo Kanban' : `Puntos abiertos en ${sprint?.name ?? 'el sprint'}`}
                  </p>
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
                {load.length === 0 && (
                  <p className="panel__empty">
                    {isKanban ? 'No hay trabajo abierto en el flujo Kanban.' : 'No hay trabajo asignado en este sprint.'}
                  </p>
                )}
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
