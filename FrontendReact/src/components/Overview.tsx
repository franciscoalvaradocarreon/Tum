import { ArrowUpRight, Briefcase, CalendarRange, ChevronDown, ChevronUp, GripVertical, MessageSquare, Plus, RotateCcw, SlidersHorizontal, Ticket as TicketIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { ChatUnread, CrmSnapshot, OverviewWidgetId, Project, View } from '../types'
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
import { buildIssueSignals } from '../lib/issueSignals'
import { Avatar, Modal, Points, PriorityIcon, StatusDot, useToast } from './ui'
import { IssueSignals } from './IssueSignals'

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 }

const DEFAULT_OVERVIEW_ORDER: OverviewWidgetId[] = [
  'work-summary',
  'planning',
  'chat',
  'tickets',
  'crm',
  'my-work',
  'team-load',
  'activity',
]

const OVERVIEW_WIDGET_META: Record<OverviewWidgetId, { title: string; description: string }> = {
  'work-summary': { title: 'Trabajo', description: 'Sprint activo o flujo Kanban del proyecto' },
  planning: { title: 'Planificación', description: 'Próximo vencimiento, cumplimiento y tareas en riesgo' },
  chat: { title: 'Chat', description: 'Mensajes sin leer y conversaciones pendientes' },
  tickets: { title: 'Tickets', description: 'Abiertos, vencidos y cumplimiento de SLA' },
  crm: { title: 'CRM', description: 'Pipeline abierto, oportunidades y leads activos' },
  'my-work': { title: 'Mi trabajo', description: 'Tus tareas abiertas del proyecto' },
  'team-load': { title: 'Carga del equipo', description: 'Puntos abiertos por persona' },
  activity: { title: 'Actividad', description: 'Últimos movimientos del proyecto' },
}

function isOverviewWidgetId(value: unknown): value is OverviewWidgetId {
  return typeof value === 'string' && value in OVERVIEW_WIDGET_META
}

function normalizeWidgetOrder(value: unknown): OverviewWidgetId[] {
  const seen = new Set<OverviewWidgetId>()
  const result: OverviewWidgetId[] = []
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isOverviewWidgetId(item) && !seen.has(item)) {
        seen.add(item)
        result.push(item)
      }
    }
  }
  for (const id of DEFAULT_OVERVIEW_ORDER) {
    if (!seen.has(id)) result.push(id)
  }
  return result
}

function normalizeHiddenWidgets(value: unknown): OverviewWidgetId[] {
  const seen = new Set<OverviewWidgetId>()
  if (!Array.isArray(value)) return []
  for (const item of value) {
    if (isOverviewWidgetId(item)) seen.add(item)
  }
  return [...seen]
}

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

function OverviewWidgetEditor({
  order,
  hidden,
  saving,
  onSave,
  onClose,
}: {
  order: OverviewWidgetId[]
  hidden: OverviewWidgetId[]
  saving: boolean
  onSave: (order: OverviewWidgetId[], hidden: OverviewWidgetId[]) => void
  onClose: () => void
}) {
  const [draftOrder, setDraftOrder] = useState(order)
  const [draftHidden, setDraftHidden] = useState(hidden)
  const [draggingId, setDraggingId] = useState<OverviewWidgetId | null>(null)
  const [dropTargetId, setDropTargetId] = useState<OverviewWidgetId | null>(null)

  function moveByOffset(index: number, offset: number) {
    const target = index + offset
    if (target < 0 || target >= draftOrder.length) return
    setDraftOrder((current) => {
      const next = [...current]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  function moveDraggedTo(targetId: OverviewWidgetId) {
    if (!draggingId || draggingId === targetId) return
    setDraftOrder((current) => {
      const from = current.indexOf(draggingId)
      const to = current.indexOf(targetId)
      if (from < 0 || to < 0) return current
      const next = [...current]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
  }

  function toggleHidden(widgetId: OverviewWidgetId) {
    setDraftHidden((current) =>
      current.includes(widgetId)
        ? current.filter((id) => id !== widgetId)
        : [...current, widgetId],
    )
  }

  return (
    <Modal
      title="Personalizar resumen"
      description={`${draftOrder.length - draftHidden.length} de ${draftOrder.length} widgets visibles. Arrastra o usa las flechas para ordenar.`}
      onClose={onClose}
      width={620}
      footer={
        <>
          <button
            type="button"
            className="btn btn--quiet"
            disabled={saving}
            onClick={() => {
              setDraftOrder(DEFAULT_OVERVIEW_ORDER)
              setDraftHidden([])
            }}
          >
            <RotateCcw size={13} strokeWidth={1.8} aria-hidden="true" />
            Restablecer
          </button>
          <span className="modal__footer-spacer" />
          <button type="button" className="btn btn--quiet" disabled={saving} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={saving}
            onClick={() => onSave(draftOrder, draftHidden)}
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <ul className="overview-editor">
        {draftOrder.map((widgetId, index) => {
          const meta = OVERVIEW_WIDGET_META[widgetId]
          const isHidden = draftHidden.includes(widgetId)
          return (
            <li
              key={widgetId}
              className={`overview-editor__row ${isHidden ? 'overview-editor__row--hidden' : ''} ${dropTargetId === widgetId ? 'overview-editor__row--target' : ''}`}
              onDragOver={(event) => {
                if (!draggingId) return
                event.preventDefault()
                if (dropTargetId !== widgetId) setDropTargetId(widgetId)
              }}
              onDrop={(event) => {
                event.preventDefault()
                moveDraggedTo(widgetId)
                setDraggingId(null)
                setDropTargetId(null)
              }}
            >
              <span
                className="overview-editor__handle"
                draggable
                title="Arrastrar para reordenar"
                aria-hidden="true"
                onDragStart={(event) => {
                  setDraggingId(widgetId)
                  event.dataTransfer.effectAllowed = 'move'
                  event.dataTransfer.setData('text/plain', widgetId)
                }}
                onDragEnd={() => {
                  setDraggingId(null)
                  setDropTargetId(null)
                }}
              >
                <GripVertical size={16} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <label className="overview-editor__toggle">
                <input
                  type="checkbox"
                  checked={!isHidden}
                  aria-label={`Mostrar ${meta.title}`}
                  onChange={() => toggleHidden(widgetId)}
                />
                <span className="overview-editor__copy">
                  <strong>{meta.title}</strong>
                  <small>{meta.description}</small>
                </span>
              </label>
              <div className="overview-editor__actions">
                <button
                  type="button"
                  className="icon-btn icon-btn--sm"
                  aria-label={`Subir ${meta.title}`}
                  title={`Subir ${meta.title}`}
                  disabled={index === 0}
                  onClick={() => moveByOffset(index, -1)}
                >
                  <ChevronUp size={14} strokeWidth={1.9} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn--sm"
                  aria-label={`Bajar ${meta.title}`}
                  title={`Bajar ${meta.title}`}
                  disabled={index === draftOrder.length - 1}
                  onClick={() => moveByOffset(index, 1)}
                >
                  <ChevronDown size={14} strokeWidth={1.9} aria-hidden="true" />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </Modal>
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
  const notify = useToast()
  const [pulse, setPulse] = useState<PulseData | null>(null)
  const [widgetOrder, setWidgetOrder] = useState<OverviewWidgetId[]>(DEFAULT_OVERVIEW_ORDER)
  const [hiddenWidgets, setHiddenWidgets] = useState<OverviewWidgetId[]>([])
  const [customizing, setCustomizing] = useState(false)
  const [savingPreferences, setSavingPreferences] = useState(false)
  const canEdit = canEditProject(project)
  const isKanban = project.boardType === 'kanban'
  const sprint = activeSprint(data, project.id)
  const upcoming = nextSprint(data, project.id)
  const currentUser = data.members.find((member) => member.id === data.currentUserId)
  const issues = workItems(data, project.id)
  const issueSignals = useMemo(() => buildIssueSignals(data, project.id), [data, project.id])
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

  useEffect(() => {
    let active = true
    setWidgetOrder(DEFAULT_OVERVIEW_ORDER)
    setHiddenWidgets([])
    setCustomizing(false)
    void api.overviewPreferences()
      .then((preference) => {
        if (!active) return
        setWidgetOrder(normalizeWidgetOrder(preference.order))
        setHiddenWidgets(normalizeHiddenWidgets(preference.hidden))
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [data.workspace.id, data.currentUserId])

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

  const visibleWidgets = widgetOrder.filter((widgetId) => !hiddenWidgets.includes(widgetId))

  async function saveWidgetPreferences(order: OverviewWidgetId[], hidden: OverviewWidgetId[]) {
    setSavingPreferences(true)
    try {
      const saved = await api.updateOverviewPreferences({ order, hidden })
      setWidgetOrder(normalizeWidgetOrder(saved.order))
      setHiddenWidgets(normalizeHiddenWidgets(saved.hidden))
      setCustomizing(false)
      notify('Resumen actualizado')
    } catch {
      notify('No se pudo guardar el resumen')
    } finally {
      setSavingPreferences(false)
    }
  }

  const widgetNodes: Record<OverviewWidgetId, ReactNode> = {
    'work-summary': (
      <>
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
      </>
    ),
    planning: (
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
    ),
    chat: (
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
    ),
    tickets: (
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
    ),
    crm: (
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
    ),
    'my-work': (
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
                    <IssueSignals signals={issueSignals.get(issue.id) ?? []} compact />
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
    ),
    'team-load': (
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
    ),
    activity: (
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
    ),
  }

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <h1>Resumen</h1>
            <p className="page-head__sub">{formatLongDay(new Date())}</p>
          </div>
          <div className="page-head__actions">
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => setCustomizing(true)}>
              <SlidersHorizontal size={14} strokeWidth={1.8} aria-hidden="true" />
              Personalizar
            </button>
            <button type="button" className="btn btn--quiet btn--sm" onClick={onGoToBoard}>
              Ver tablero
              <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        </div>

        {visibleWidgets.length === 0 ? (
          <section className="panel panel--empty overview-widgets-empty">
            <SlidersHorizontal size={20} strokeWidth={1.6} aria-hidden="true" />
            <h2>Tu resumen está vacío</h2>
            <p>Activa los widgets que quieras ver en tu portada.</p>
            <button type="button" className="btn btn--secondary" onClick={() => setCustomizing(true)}>
              Personalizar resumen
            </button>
          </section>
        ) : (
          <div className="overview-widgets">
            {visibleWidgets.map((widgetId) => (
              <div key={widgetId} className={`overview-widget overview-widget--${widgetId}`}>
                {widgetNodes[widgetId]}
              </div>
            ))}
          </div>
        )}
      </div>

      {customizing && (
        <OverviewWidgetEditor
          order={widgetOrder}
          hidden={hiddenWidgets}
          saving={savingPreferences}
          onSave={(order, hidden) => void saveWidgetPreferences(order, hidden)}
          onClose={() => setCustomizing(false)}
        />
      )}
    </div>
  )
}
