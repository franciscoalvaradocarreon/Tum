import { AlertTriangle, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, Download, Flag } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { Issue, Project } from '../types'
import { formatDateOnly } from '../lib/date'
import { isCompletedStatus } from '../types'
import { canEditProject, memberById, workItems } from '../lib/selectors'
import { buildIssueSignals } from '../lib/issueSignals'
import { useWorkspace } from '../store/store'
import { Avatar, SelectMenu, StatusDot, useToast } from './ui'
import { GanttExportPanel } from './GanttExportPanel'
import type { GanttReportModel } from '../lib/ganttReport'
import { IssueSignals } from './IssueSignals'

const ZOOM_WIDTH = { day: 30, week: 14, month: 6, quarter: 3 } as const
type GanttZoom = keyof typeof ZOOM_WIDTH
export type PlanningSection = 'gantt' | 'workload' | 'compliance'
const ROW_HEIGHT = 38
const WORKLOAD_LIMIT_TASKS = 8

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

export function Gantt({
  project,
  onOpenIssue,
  section = 'gantt',
  onOpenPrintable,
}: {
  project: Project
  onOpenIssue: (key: string) => void
  section?: PlanningSection
  onOpenPrintable?: () => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const [offset, setOffset] = useState(0)
  const [zoom, setZoom] = useState<GanttZoom>('day')
  const [jumpDate, setJumpDate] = useState('')
  const [columnWidth, setColumnWidth] = useState<'compact' | 'normal' | 'wide'>('normal')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [labelFilter, setLabelFilter] = useState('all')
  const [sprintFilter, setSprintFilter] = useState('all')
  const [hideClosed, setHideClosed] = useState(false)
  const [unscheduledOnly, setUnscheduledOnly] = useState(false)
  const [weeklyCapacity, setWeeklyCapacity] = useState(20)
  const [exportOpen, setExportOpen] = useState(false)
  const dayWidth = Math.round(ZOOM_WIDTH[zoom] * (columnWidth === 'compact' ? 0.7 : columnWidth === 'wide' ? 1.5 : 1))
  const [drag, setDrag] = useState<{ issueId: string; startX: number; delta: number; moved: boolean } | null>(null)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
  const [resize, setResize] = useState<{ issueId: string; startX: number; delta: number; edge: 'start' | 'end' } | null>(null)
  const [durationEdit, setDurationEdit] = useState<{ issueId: string; value: number } | null>(null)
  const resizeRef = useRef<{ issueId: string; startX: number; delta: number; edge: 'start' | 'end' } | null>(null)
  const dragRef = useRef<{ issueId: string; startX: number; delta: number; moved: boolean } | null>(null)
  const skipClick = useRef(false)
  const canEdit = canEditProject(project)
  const allTasks = workItems(data, project.id)
  const labels = [...new Set(allTasks.flatMap((task) => task.labels))].sort((left, right) => left.localeCompare(right, 'es'))
  const tasks = allTasks.filter((task) => {
    if (assigneeFilter !== 'all' && (task.assigneeId ?? 'none') !== assigneeFilter) return false
    if (statusFilter !== 'all' && task.status !== statusFilter) return false
    if (labelFilter !== 'all' && !task.labels.includes(labelFilter)) return false
    if (sprintFilter !== 'all' && (task.sprintId ?? 'none') !== sprintFilter) return false
    if (hideClosed && isCompletedStatus(task.status)) return false
    if (unscheduledOnly && (task.startDate || task.dueDate)) return false
    return true
  })
  const issueSignals = useMemo(() => buildIssueSignals(data, project.id), [data, project.id])
  const dated = tasks.filter((task) => task.startDate || task.dueDate)
  const bounds = useMemo(() => {
    const dates = dated.flatMap((task) => [dayStart(task.startDate), dayStart(task.dueDate)]).filter(Boolean) as Date[]
    const oldest = dates.length ? new Date(Math.min(...dates.map((date) => date.getTime()))) : new Date()
    const newest = dates.length ? new Date(Math.max(...dates.map((date) => date.getTime()))) : addDays(new Date(), 35)
    const focus = jumpDate ? dayStart(jumpDate) : null
    const start = monday(addDays(focus ?? oldest, -7 + offset * 14))
    const end = focus ? addDays(start, 41) : addDays(monday(addDays(newest, 14 + offset * 14)), 6)
    const days = Math.max(42, Math.min(180, dayDiff(end, start) + 1))
    return { start, days }
  }, [dated, offset, jumpDate])

  const workloadWeeks = useMemo(() => {
    const weeks: Date[] = []
    let cursor = monday(bounds.start)
    const last = addDays(bounds.start, bounds.days - 1)
    while (cursor <= last && weeks.length < 12) {
      weeks.push(cursor)
      cursor = addDays(cursor, 7)
    }
    return weeks
  }, [bounds])
  const workloadRows = useMemo(() => {
    const people = data.members
      .map((member) => ({ id: member.id, name: member.name, initials: member.initials }))
      .filter((member) => tasks.some((task) => task.assigneeId === member.id))
    if (tasks.some((task) => !task.assigneeId)) people.push({ id: 'none', name: 'Sin responsable', initials: '—' })
    return people.map((person) => ({
      ...person,
      cells: workloadWeeks.map((week) => {
        const weekStart = monday(week)
        const weekEnd = addDays(weekStart, 6)
        const active = tasks.filter((task) => {
          if ((task.assigneeId ?? 'none') !== person.id || !task.startDate || !task.dueDate) return false
          const start = dayStart(task.startDate)
          const due = dayStart(task.dueDate)
          return Boolean(start && due && start <= weekEnd && due >= weekStart)
        })
        const points = active.reduce((total, task) => total + (task.points ?? 0), 0)
        return { count: active.length, points, over: active.length > WORKLOAD_LIMIT_TASKS || points > weeklyCapacity }
      }),
      committed: (() => {
        const personTasks = tasks.filter((task) => (task.assigneeId ?? 'none') === person.id && task.startDate && task.dueDate && workloadWeeks.some((week) => {
          const start = dayStart(task.startDate)
          const due = dayStart(task.dueDate)
          return Boolean(start && due && start <= addDays(monday(week), 6) && due >= monday(week))
        }))
        const points = personTasks.reduce((total, task) => total + (task.points ?? 0), 0)
        return { count: personTasks.length, points, available: weeklyCapacity * workloadWeeks.length - points }
      })(),
    }))
  }, [tasks, data.members, workloadWeeks, weeklyCapacity])
  const workloadOverload = workloadRows.flatMap((row) => row.cells.filter((cell) => cell.over).map(() => ({ name: row.name })))
  const baseline = useMemo(() => {
    const today = isoDate(new Date())
    const rows = tasks.filter((task) => task.baselineDueDate || task.baselineStartDate).map((task) => {
      const planned = task.baselineDueDate ?? task.baselineStartDate
      const completed = isCompletedStatus(task.status)
      const actual = completed ? (task.resolvedAt ? task.resolvedAt.slice(0, 10) : task.dueDate) : task.dueDate
      const plannedDate = dayStart(planned)
      const actualDate = dayStart(actual)
      const deviation = plannedDate && actualDate ? dayDiff(actualDate, plannedDate) : null
      let state: 'En plazo' | 'En riesgo' | 'Retrasado' = 'En plazo'
      if (completed) {
        state = deviation !== null && deviation > 0 ? 'Retrasado' : 'En plazo'
      } else if (plannedDate && today > isoDate(plannedDate)) {
        state = 'Retrasado'
      } else if (plannedDate && dayDiff(plannedDate, dayStart(today)!) <= 3) {
        state = 'En riesgo'
      }
      return { task, planned, actual, deviation, state }
    })
    const points = rows.reduce((total, row) => total + (row.task.points ?? 0), 0)
    const donePoints = rows.filter((row) => isCompletedStatus(row.task.status)).reduce((total, row) => total + (row.task.points ?? 0), 0)
    return {
      rows,
      progress: points ? Math.round((donePoints / points) * 100) : 0,
      done: rows.filter((row) => row.state === 'En plazo' && isCompletedStatus(row.task.status)).length,
      risk: rows.filter((row) => row.state === 'En riesgo').length,
      late: rows.filter((row) => row.state === 'Retrasado').length,
    }
  }, [tasks])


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
  }, [bounds, dayWidth])

  const groups = [
    ...data.sprints
      .filter((sprint) => sprint.projectId === project.id)
      .sort((left, right) => left.start.localeCompare(right.start))
      .map((sprint) => ({ id: sprint.id, label: sprint.name, description: sprint.theme, state: sprint.state, tasks: tasks.filter((task) => task.sprintId === sprint.id) })),
    { id: 'backlog', label: 'Sin sprint', description: '', state: 'backlog' as const, tasks: tasks.filter((task) => !task.sprintId) },
  ].filter((group) => group.tasks.length > 0)

  const isCollapsed = (group: (typeof groups)[number]) => collapsedGroups[group.id] ?? group.tasks.every((task) => isCompletedStatus(task.status))

  function toggleGroup(id: string, group: (typeof groups)[number]) {
    setCollapsedGroups((current) => ({ ...current, [id]: !(current[id] ?? group.tasks.every((task) => isCompletedStatus(task.status))) }))
  }

  const rowTops = new Map<string, number>()
  let ganttHeight = 0
  for (const group of groups) {
    ganttHeight += 30
    if (isCollapsed(group)) continue
    for (const task of group.tasks) {
      rowTops.set(task.id, ganttHeight)
      ganttHeight += ROW_HEIGHT
    }
  }

  const dependencies = data.links.filter((link) => link.type === 'blocks' && rowTops.has(link.sourceId) && rowTops.has(link.targetId))

  const { criticalIds, criticalEdges } = useMemo(() => {
    const nodes = dated.filter((task) => rowTops.has(task.id))
    const nodeIds = new Set(nodes.map((task) => task.id))
    const edges = data.links.filter((link) => link.type === 'blocks' && nodeIds.has(link.sourceId) && nodeIds.has(link.targetId))
    if (edges.length === 0) return { criticalIds: new Set<string>(), criticalEdges: new Set<string>() }
    const duration = new Map(nodes.map((task) => {
      const start = dayStart(task.startDate) ?? dayStart(task.dueDate)
      const due = dayStart(task.dueDate) ?? dayStart(task.startDate)
      return [task.id, start && due ? Math.max(1, dayDiff(due, start) + 1) : 1]
    }))
    const incoming = new Map(nodes.map((task) => [task.id, 0]))
    const outgoing = new Map<string, typeof edges>()
    for (const edge of edges) {
      incoming.set(edge.targetId, (incoming.get(edge.targetId) ?? 0) + 1)
      outgoing.set(edge.sourceId, [...(outgoing.get(edge.sourceId) ?? []), edge])
    }
    const queue = nodes.filter((task) => (incoming.get(task.id) ?? 0) === 0).map((task) => task.id)
    const order: string[] = []
    while (queue.length) {
      const id = queue.shift()!
      order.push(id)
      for (const edge of outgoing.get(id) ?? []) {
        incoming.set(edge.targetId, (incoming.get(edge.targetId) ?? 0) - 1)
        if ((incoming.get(edge.targetId) ?? 0) === 0) queue.push(edge.targetId)
      }
    }
    const topo = order.length === nodes.length ? order : nodes.map((task) => task.id)
    const best = new Map<string, number>()
    const previous = new Map<string, string | null>()
    for (const id of topo) {
      best.set(id, duration.get(id) ?? 1)
      previous.set(id, null)
      for (const edge of edges.filter((item) => item.targetId === id)) {
        const candidate = (best.get(edge.sourceId) ?? 0) + (duration.get(id) ?? 1)
        if (candidate > (best.get(id) ?? 0)) {
          best.set(id, candidate)
          previous.set(id, edge.sourceId)
        }
      }
    }
    let end: string | null = null
    for (const id of topo) if (end === null || (best.get(id) ?? 0) > (best.get(end) ?? 0)) end = id
    const path: string[] = []
    while (end) { path.unshift(end); end = previous.get(end) ?? null }
    const edgeKeys = new Set<string>()
    for (let index = 1; index < path.length; index++) edgeKeys.add(`${path[index - 1]}->${path[index]}`)
    return { criticalIds: new Set(path), criticalEdges: edgeKeys }
  }, [dated, data.links, rowTops])


  const weekendBands = useMemo(() => {
    const bands: Array<{ left: number; width: number }> = []
    let start: number | null = null
    for (let index = 0; index <= bounds.days; index++) {
      const weekend = index < bounds.days && [0, 6].includes(addDays(bounds.start, index).getDay())
      if (weekend && start === null) start = index
      if (!weekend && start !== null) {
        bands.push({ left: start * dayWidth, width: (index - start) * dayWidth })
        start = null
      }
    }
    return bands
  }, [bounds])

  // La línea de hoy debe usar la fecha local del navegador, no la fecha UTC.
  const today = dayStart(isoDate(new Date()))
  const todayLeft = today ? dayDiff(today, bounds.start) * dayWidth : -1

  function isoDate(date: Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  function shiftDate(value: string | null, days: number) {
    const date = dayStart(value)
    if (!date) return null
    return isoDate(addDays(date, days))
  }

  function durationDays(issue: Issue) {
    const start = dayStart(issue.startDate)
    const due = dayStart(issue.dueDate)
    return start && due ? dayDiff(due, start) + 1 : null
  }

  function openDuration(issue: Issue) {
    const days = durationDays(issue)
    if (days) setDurationEdit({ issueId: issue.id, value: days })
  }

  async function saveDuration(issue: Issue) {
    if (!durationEdit || !issue.startDate) return
    const days = Math.max(1, Math.min(365, Math.round(durationEdit.value)))
    const start = dayStart(issue.startDate)
    if (!start) return
    const due = isoDate(addDays(start, days - 1))
    if (await actions.updateIssue(issue, { startDate: issue.startDate, dueDate: due })) {
      setDurationEdit(null)
      notify(`Duración actualizada a ${days} ${days === 1 ? 'día' : 'días'}`)
    }
  }

  async function reprogramDependents(source: Issue, _newStart: string | null, newDue: string | null) {
    const finish = dayStart(newDue)
    if (!finish) return 0
    let moved = 0
    for (const link of data.links.filter((item) => item.type === 'blocks' && item.sourceId === source.id)) {
      const target = data.issues.find((item) => item.id === link.targetId)
      if (!target || isCompletedStatus(target.status) || !target.startDate || !target.dueDate) continue
      const targetStart = dayStart(target.startDate)
      const desiredStart = addDays(finish, 1)
      if (!targetStart || targetStart >= desiredStart) continue
      const delta = dayDiff(desiredStart, targetStart)
      const start = shiftDate(target.startDate, delta)
      const due = shiftDate(target.dueDate, delta)
      if (await actions.updateIssue(target, { startDate: start, dueDate: due })) moved += 1
    }
    return moved
  }

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, issue: Issue) {
    if (event.button !== 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const fromLeft = event.clientX - rect.left <= 8
    const fromRight = rect.right - event.clientX <= 8
    if (fromLeft || fromRight) {
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      const nextResize = { issueId: issue.id, startX: event.clientX, delta: 0, edge: (fromLeft ? 'start' : 'end') as 'start' | 'end' }
      resizeRef.current = nextResize
      setResize(nextResize)
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const next = { issueId: issue.id, startX: event.clientX, delta: 0, moved: false }
    dragRef.current = next
    setDrag(next)
  }

  function moveDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (resizeRef.current) {
      const nextResize = { ...resizeRef.current, delta: Math.round((event.clientX - resizeRef.current.startX) / dayWidth) }
      resizeRef.current = nextResize
      setResize(nextResize)
      return
    }
    const current = dragRef.current
    if (!current) return
    const delta = Math.round((event.clientX - current.startX) / dayWidth)
    const moved = current.moved || Math.abs(event.clientX - current.startX) > 3
    const next = { ...current, delta, moved }
    dragRef.current = next
    setDrag(next)
  }

  function endDrag(event: ReactPointerEvent<HTMLButtonElement>, issue: Issue) {
    if (resizeRef.current) {
      const activeResize = resizeRef.current
      if (activeResize.delta !== 0) {
        skipClick.current = true
        const originalStart = issue.startDate ?? issue.dueDate
        const originalDue = issue.dueDate ?? issue.startDate
        if (activeResize.edge === 'end') {
          let nextDue = shiftDate(originalDue, activeResize.delta)
          if (nextDue && originalStart && dayStart(nextDue)! < dayStart(originalStart)!) nextDue = originalStart
          void actions.updateIssue(issue, { startDate: issue.startDate, dueDate: nextDue }).then((ok) => {
            notify(ok ? `Fin actualizado ${activeResize.delta > 0 ? '+' : ''}${activeResize.delta} ${Math.abs(activeResize.delta) === 1 ? 'día' : 'días'}` : 'No se pudo cambiar la fecha de fin')
          })
        } else {
          let nextStart = shiftDate(originalStart, activeResize.delta)
          if (nextStart && originalDue && dayStart(nextStart)! > dayStart(originalDue)!) nextStart = originalDue
          void actions.updateIssue(issue, { startDate: nextStart, dueDate: issue.dueDate }).then((ok) => {
            notify(ok ? `Inicio actualizado ${activeResize.delta > 0 ? '+' : ''}${activeResize.delta} ${Math.abs(activeResize.delta) === 1 ? 'día' : 'días'}` : 'No se pudo cambiar la fecha de inicio')
          })
        }
      }
      resizeRef.current = null
      setResize(null)
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
      return
    }
    const current = dragRef.current
    if (!current) return
    if (current.moved && current.delta !== 0) {
      skipClick.current = true
      const start = shiftDate(issue.startDate ?? issue.dueDate, current.delta)
      const due = shiftDate(issue.dueDate ?? issue.startDate, current.delta)
      void actions.updateIssue(issue, { startDate: start, dueDate: due }).then(async (ok) => {
        if (!ok) { notify('No se pudo reprogramar la tarea'); return }
        const moved = await reprogramDependents(issue, start, due)
        notify(`Tarea movida ${current.delta > 0 ? '+' : ''}${current.delta} ${Math.abs(current.delta) === 1 ? 'día' : 'días'}${moved ? ` · ${moved} dependencia${moved === 1 ? '' : 's'} reprogramada${moved === 1 ? '' : 's'}` : ''}`)
      })
    }
    dragRef.current = null
    setDrag(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  function nudge(issue: Issue, days: number) {
    const start = shiftDate(issue.startDate ?? issue.dueDate, days)
    const due = shiftDate(issue.dueDate ?? issue.startDate, days)
    void actions.updateIssue(issue, { startDate: start, dueDate: due }).then(async (ok) => {
      if (!ok) { notify('No se pudo reprogramar la tarea'); return }
      const moved = await reprogramDependents(issue, start, due)
      if (moved) notify(`${moved} dependencia${moved === 1 ? '' : 's'} reprogramada${moved === 1 ? '' : 's'}`)
    })
  }

  function toggleDone(issue: Issue) {
    const next = isCompletedStatus(issue.status) ? 'todo' : 'done'
    const column = project.statuses.find((status) => status.legacyStatus === next)
    void actions.updateIssue(issue, { status: next, columnId: column?.id ?? issue.columnId }).then((ok) => {
      if (!ok) notify('No se pudo cambiar el estado de la tarea')
    })
  }

  function bar(issue: Issue) {
    const start = dayStart(issue.startDate) ?? dayStart(issue.dueDate)
    const due = dayStart(issue.dueDate) ?? dayStart(issue.startDate)
    if (!start || !due) return null
    const left = Math.max(0, dayDiff(start, bounds.start)) * dayWidth
    const width = Math.max(dayWidth, (dayDiff(due, start) + 1) * dayWidth)
    return { left, width }
  }

  const baselineBody = (
<section className="gantt__baseline gantt__baseline--page" aria-labelledby="gantt-baseline-title">
        <div className="gantt__baseline-head">
          <div>
            <h2 id="gantt-baseline-title">Cumplimiento contra la línea base</h2>
            <p>Comparación de la fecha planificada al iniciar el sprint contra la fecha real o el pronóstico.</p>
          </div>
          <div className="gantt__baseline-progress">
            <strong>{baseline.progress}%</strong>
            <span>avance</span>
          </div>
        </div>
        <div className="gantt__baseline-bar"><span style={{ width: `${baseline.progress}%` }} /></div>
        <div className="gantt__baseline-kpis">
          <span className="gantt__baseline-kpi">En plazo <strong>{baseline.done}</strong></span>
          <span className="gantt__baseline-kpi gantt__baseline-kpi--risk">En riesgo <strong>{baseline.risk}</strong></span>
          <span className="gantt__baseline-kpi gantt__baseline-kpi--late">Retrasado <strong>{baseline.late}</strong></span>
        </div>
        {baseline.rows.length === 0 ? (
          <p className="gantt__baseline-empty">Inicia un sprint para guardar la línea base de sus tareas.</p>
        ) : (
          <div className="gantt__baseline-scroll">
            <table>
              <thead><tr><th>Tarea</th><th>Planificada</th><th>Real / pronóstico</th><th>Desviación</th><th>Estado</th></tr></thead>
              <tbody>
                {baseline.rows.map((row) => (
                  <tr key={row.task.id}>
                    <td><span className="gantt__baseline-key">{row.task.key}</span> {row.task.title}</td>
                    <td>{row.planned ?? '—'}</td>
                    <td>{row.actual ?? '—'}</td>
                    <td className={row.deviation && row.deviation > 0 ? 'gantt__baseline-deviation gantt__baseline-deviation--late' : 'gantt__baseline-deviation'}>
                      {row.deviation === null ? '—' : `${row.deviation > 0 ? '+' : ''}${row.deviation} d`}
                    </td>
                    <td><span className={`gantt__baseline-state gantt__baseline-state--${row.state === 'En plazo' ? 'ok' : row.state === 'En riesgo' ? 'risk' : 'late'}`}>{row.state}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
  )
  const workloadBody = (
<section className="gantt__workload gantt__workload--page" aria-labelledby="gantt-workload-title">
        <div className="gantt__workload-head">
          <div>
            <h2 id="gantt-workload-title">Carga por persona y semana</h2>
            <p>Tareas con fechas que se solapan con cada semana visible.</p>
          </div>
          <div className="gantt__workload-controls">
            <label className="gantt__capacity">
              <span>Capacidad / semana</span>
              <input className="input input--sm" type="number" min={0} max={200} value={weeklyCapacity} onChange={(event) => setWeeklyCapacity(Math.max(0, Math.min(200, Number(event.target.value))))} aria-label="Capacidad semanal en puntos" />
              <span>pts</span>
            </label>
            <span className="gantt__workload-note">{workloadWeeks.length} semanas</span>
          </div>
        </div>
        {workloadOverload.length > 0 && (
          <div className="gantt__workload-warning">
            <AlertTriangle size={14} strokeWidth={1.8} />
            <span><strong>Sobrecarga detectada</strong> en {workloadOverload.length} {workloadOverload.length === 1 ? 'semana' : 'semanas'} de {new Set(workloadOverload.map((item) => item.name)).size} {new Set(workloadOverload.map((item) => item.name)).size === 1 ? 'persona' : 'personas'}. Revisa las celdas marcadas.</span>
          </div>
        )}
        <div className="gantt__workload-scroll">
          <table>
            <thead>
              <tr>
                <th>Persona</th>
                {workloadWeeks.map((week) => (
                  <th key={week.toISOString()}>{week.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</th>
                ))}
                <th className="gantt__workload-committed">Comprometido</th>
                <th className="gantt__workload-available">Disponible</th>
              </tr>
            </thead>
            <tbody>
              {workloadRows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <span className="gantt__workload-person">
                      {row.id === 'none' ? <span className="gantt__workload-empty-avatar">—</span> : <Avatar member={data.members.find((member) => member.id === row.id) ?? null} size="sm" />}
                      {row.name}
                    </span>
                  </th>
                  {row.cells.map((cell, index) => (
                    <td key={index} className={`gantt__workload-cell ${cell.count ? 'gantt__workload-cell--active' : ''} ${cell.over ? 'gantt__workload-cell--over' : ''}`}>
                      {cell.count ? <><strong>{cell.points} / {weeklyCapacity}</strong><small>{cell.count} {cell.count === 1 ? 'tarea' : 'tareas'} · pts</small></> : <span className="gantt__workload-empty">—</span>}
                      {cell.over && <span className="gantt__workload-over">Sobrecarga</span>}
                    </td>
                  ))}
                  <td className="gantt__workload-cell gantt__workload-committed">
                    <strong>{row.committed.points} pts</strong>
                    <small>{row.committed.count} {row.committed.count === 1 ? 'tarea' : 'tareas'}</small>
                  </td>
                  <td className={`gantt__workload-cell gantt__workload-available ${row.committed.available < 0 ? 'gantt__workload-cell--over' : ''}`}>
                    <strong>{row.committed.available} pts</strong>
                    <small>capacidad {weeklyCapacity * workloadWeeks.length} pts</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
  )

  if (section === 'workload') {
    return (
      <div className="page">
        <div className="page__inner">
          <div className="page-head">
            <div>
              <span className="planning-kicker">Planificación</span>
              <h1>Carga</h1>
              <p className="page-head__sub">Capacidad y carga por persona y semana del proyecto.</p>
            </div>
            <div className="page-head__actions">
              <button type="button" className="icon-btn" aria-label="Periodo anterior" title="Periodo anterior" onClick={() => setOffset((value) => value - 1)}>
                <ChevronLeft size={16} strokeWidth={1.9} />
              </button>
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => { setJumpDate(''); setOffset(0) }}>
                Hoy
              </button>
              <button type="button" className="icon-btn" aria-label="Periodo siguiente" title="Periodo siguiente" onClick={() => setOffset((value) => value + 1)}>
                <ChevronRight size={16} strokeWidth={1.9} />
              </button>
            </div>
          </div>
          {workloadBody}
        </div>
      </div>
    )
  }

  if (section === 'compliance') {
    return (
      <div className="page">
        <div className="page__inner">
          <div className="page-head">
            <div>
              <span className="planning-kicker">Planificación</span>
              <h1>Cumplimiento</h1>
              <p className="page-head__sub">Avance y desviación contra la línea base del sprint.</p>
            </div>
          </div>
          {baselineBody}
        </div>
      </div>
    )
  }

  const exportModel: GanttReportModel = {
    projectKey: project.key,
    projectName: project.name,
    generatedAt: new Date().toISOString(),
    undatedCount: tasks.filter((task) => !task.startDate && !task.dueDate).length,
    groups: groups.map((group) => ({
      label: group.label,
      description: group.description,
      tasks: group.tasks.map((issue) => ({
        key: issue.key,
        title: issue.title,
        type: issue.type,
        status: issue.status,
        priority: issue.priority,
        points: issue.points,
        assigneeName: issue.assigneeId ? memberById(data, issue.assigneeId)?.name ?? null : null,
        startDate: issue.startDate,
        dueDate: issue.dueDate,
      })),
    })),
  }

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <span className="planning-kicker">Planificación</span>
            <div className="gantt__title-row">
              <h1>Gantt</h1>
              <p className="page-head__sub gantt__title-sub">
              {dated.length} de {tasks.length} tareas con fechas · {bounds.start.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} —{' '}
              {addDays(bounds.start, bounds.days - 1).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
              </p>
            </div>
          </div>
          <div className="page-head__actions">
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setExportOpen(true)}>
              <Download size={13} strokeWidth={1.8} aria-hidden="true" />
              Exportar y compartir
            </button>
            <button type="button" className="btn btn--secondary btn--sm" disabled={!canEdit} onClick={() => void actions.planProject(project.id, 'today').then((ok) => { if (ok) notify('Tareas sin fechas programadas desde hoy') })}>
              Programar desde hoy
            </button>
            <button type="button" className="btn btn--secondary btn--sm" disabled={!canEdit} onClick={() => void actions.planProject(project.id, 'compact').then((ok) => { if (ok) notify('Plan compactado') })}>
              Compactar plan
            </button>
            <button type="button" className={unscheduledOnly ? 'btn btn--secondary btn--sm gantt__workload-toggle gantt__workload-toggle--active' : 'btn btn--secondary btn--sm'} onClick={() => setUnscheduledOnly((value) => !value)} aria-pressed={unscheduledOnly}>
              Sin fechas ({allTasks.filter((task) => !task.startDate && !task.dueDate).length})
            </button>
            <div className="gantt__zoom" role="group" aria-label="Zoom del Gantt">
              {(['day', 'week', 'month', 'quarter'] as GanttZoom[]).map((value) => (
                <button key={value} type="button" className={zoom === value ? 'gantt__zoom-btn gantt__zoom-btn--active' : 'gantt__zoom-btn'} onClick={() => setZoom(value)}>{value === 'day' ? 'Día' : value === 'week' ? 'Semana' : value === 'month' ? 'Mes' : 'Trimestre'}</button>
              ))}
            </div>
            <label className="gantt__jump">
              <span>Ir a fecha</span>
              <input className="input input--sm" type="date" value={jumpDate} onChange={(event) => { setJumpDate(event.target.value); setOffset(0) }} aria-label="Ir a fecha" />
            </label>
            <SelectMenu ariaLabel="Ancho de columnas temporales" value={columnWidth} options={[{ value: 'compact', label: 'Ancho compacto' }, { value: 'normal', label: 'Ancho normal' }, { value: 'wide', label: 'Ancho amplio' }]} onChange={(value) => setColumnWidth(value as 'compact' | 'normal' | 'wide')} />
            <button type="button" className="icon-btn" aria-label="Periodo anterior" onClick={() => { setJumpDate(''); setOffset((value) => value - 1) }}>
              <ChevronLeft size={16} strokeWidth={1.9} />
            </button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => { setJumpDate(''); setOffset(0) }}>
              Hoy
            </button>
            <button type="button" className="icon-btn" aria-label="Periodo siguiente" onClick={() => { setJumpDate(''); setOffset((value) => value + 1) }}>
              <ChevronRight size={16} strokeWidth={1.9} />
            </button>
          </div>
        </div>



        <div className="gantt__filters">
          <SelectMenu ariaLabel="Filtrar por responsable" value={assigneeFilter} options={[{ value: 'all', label: 'Responsable: todos' }, { value: 'none', label: 'Sin responsable' }, ...data.members.map((member) => ({ value: member.id, label: member.name }))]} onChange={setAssigneeFilter} />
          <SelectMenu ariaLabel="Filtrar por estado" value={statusFilter} options={[{ value: 'all', label: 'Estado: todos' }, ...project.statuses.map((status) => ({ value: status.legacyStatus, label: status.name }))]} onChange={setStatusFilter} />
          <SelectMenu ariaLabel="Filtrar por etiqueta" value={labelFilter} options={[{ value: 'all', label: 'Etiqueta: todas' }, ...labels.map((label) => ({ value: label, label }))]} onChange={setLabelFilter} />
          <SelectMenu ariaLabel="Filtrar por sprint" value={sprintFilter} options={[{ value: 'all', label: 'Sprint: todos' }, { value: 'none', label: 'Sin sprint' }, ...data.sprints.filter((sprint) => sprint.projectId === project.id).map((sprint) => ({ value: sprint.id, label: sprint.name }))]} onChange={setSprintFilter} />
          <label className="gantt__hide-closed"><input type="checkbox" checked={hideClosed} onChange={(event) => setHideClosed(event.target.checked)} /> Ocultar completadas</label>
        </div>
        {tasks.length === 0 ? (
          <section className="panel panel--empty">
            <CalendarDays size={20} strokeWidth={1.6} aria-hidden="true" />
            <h2>Sin tareas planificadas</h2>
            <p>Crea una tarea y define inicio y vencimiento para colocarla en el Gantt.</p>
          </section>
        ) : (
          <div className={`gantt gantt--${zoom}`}>
            <div className="gantt__labels">
              <div className="gantt__label-head">
                <span>Tarea</span>
                <span>Responsable</span>
              </div>
              {groups.map((group) => (
                <div key={group.id}>
                  <button type="button" className="gantt__group" style={{ height: 30 }} onClick={() => toggleGroup(group.id, group)} aria-expanded={!isCollapsed(group)}>
                    <span className="gantt__group-label" title={group.description || group.label}>
                      {isCollapsed(group) ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                      {group.label}
                      {group.description && <em className="gantt__group-description">{group.description}</em>}
                    </span>
                    <small>{group.tasks.length}</small>
                  </button>
                  {!isCollapsed(group) && group.tasks.map((issue) => {
                    const member = memberById(data, issue.assigneeId)
                    const signals = issueSignals.get(issue.id) ?? []
                    const blockedSignal = signals.find((signal) => signal.kind === 'blocked')
                    const dependencySignal = signals.find((signal) => signal.kind === 'dependency')
                    return (
                      <div className="gantt__task-cell" key={issue.id} style={{ height: ROW_HEIGHT }}>
                        <button
                          type="button"
                          className={isCompletedStatus(issue.status) ? 'gantt__done gantt__done--active' : 'gantt__done'}
                          aria-label={isCompletedStatus(issue.status) ? `Reabrir ${issue.key}` : `Marcar ${issue.key} como terminada`}
                          title={isCompletedStatus(issue.status) ? 'Reabrir tarea' : 'Marcar como terminada'}
                          onClick={() => toggleDone(issue)}
                        >
                          {isCompletedStatus(issue.status) ? <Check size={12} strokeWidth={2.2} /> : <Circle size={12} strokeWidth={1.8} />}
                        </button>
                        <button
                          type="button"
                          className="gantt__task-label"
                          onClick={() => onOpenIssue(issue.key)}
                        >
                          <StatusDot status={issue.status} />
                          <span className="gantt__task-key">{issue.key}</span>
                          <span className="gantt__task-title">{issue.title}</span>
                          {blockedSignal && <span className="gantt__blocked" title={blockedSignal.detail}>{blockedSignal.label}</span>}
                          {dependencySignal && <span className="gantt__overlap" title={dependencySignal.detail}>Dependencia</span>}
                          <IssueSignals signals={signals.filter((signal) => signal.kind !== 'blocked' && signal.kind !== 'dependency')} compact />
                          <Avatar member={member} size="xs" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="gantt__scroll">
              <div className="gantt__canvas" style={{ width: bounds.days * dayWidth }}>
                <div className="gantt__months">
                  {months.map((month) => (
                    <span key={month.label + month.days} style={{ width: month.days * dayWidth }}>{month.label}</span>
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
                        style={{ width: dayWidth }}
                        title={date.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })}
                      >
                        {date.getDate()}
                      </span>
                    )
                  })}
                </div>

                {todayLeft >= 0 && todayLeft < bounds.days * dayWidth && (
                  <span className="gantt__today" style={{ left: todayLeft + Math.round(dayWidth / 2) }} aria-label="Hoy" />
                )}

                {groups.map((group) => (
                  <div key={group.id}>
                    <button type="button" className="gantt__group-row" style={{ height: 30 }} onClick={() => toggleGroup(group.id, group)} aria-label={`Alternar ${group.label}`} />
                    {!isCollapsed(group) && group.tasks.map((issue) => {
                      const position = bar(issue)
                      return (
                        <div className="gantt__row" key={issue.id} style={{ height: ROW_HEIGHT }}>
                          {position ? (
                            <>
                            <button
                              type="button"
                              className={`gantt__bar gantt__bar--${issue.status} ${criticalIds.has(issue.id) ? 'gantt__bar--critical' : ''} ${drag?.issueId === issue.id ? 'gantt__bar--dragging' : ''}`}
                              style={{
                                left: position.left + (drag?.issueId === issue.id ? drag.delta * dayWidth : 0),
                                width: resize?.issueId === issue.id
                                  ? Math.max(dayWidth, position.width + (resize.edge === 'end' ? resize.delta : -Math.min(resize.delta, Math.round(position.width / dayWidth) - 1)) * dayWidth)
                                  : position.width,
                              }}
                              onClick={() => {
                                if (skipClick.current) {
                                  skipClick.current = false
                                  return
                                }
                                onOpenIssue(issue.key)
                              }}
                              onPointerDown={canEdit ? (event) => startDrag(event, issue) : undefined}
                              onPointerMove={canEdit ? moveDrag : undefined}
                              onPointerUp={canEdit ? (event) => endDrag(event, issue) : undefined}
                              onPointerCancel={canEdit ? (event) => endDrag(event, issue) : undefined}
                              onKeyDown={canEdit ? (event) => {
                                if (event.key === 'ArrowRight') {
                                  event.preventDefault()
                                  nudge(issue, 1)
                                }
                                if (event.key === 'ArrowLeft') {
                                  event.preventDefault()
                                  nudge(issue, -1)
                                }
                              } : undefined}
                              title={`${issue.key} · ${issue.title}${canEdit ? ' · arrastra para reprogramar' : ''}`}
                              aria-label={`${issue.key}: ${issue.title}. Arrastra o usa las flechas para reprogramar.`}
                            >
                              {canEdit && <span className="gantt__grip gantt__grip--start" aria-hidden="true" title="Arrastra para cambiar la fecha de inicio" />}
                              {canEdit && <span className="gantt__grip gantt__grip--end" aria-hidden="true" title="Arrastra para cambiar la fecha de fin" />}
                              <span>{issue.title}</span>
                              {issue.startDate && issue.dueDate && (
                                <small>{formatDateOnly(issue.startDate)} — {formatDateOnly(issue.dueDate)}</small>
                              )}
                            </button>
                            {canEdit && issue.startDate && issue.dueDate && (
                              <button
                                type="button"
                                className="gantt__duration"
                                style={{ left: position.left + position.width + 4 }}
                                onClick={() => openDuration(issue)}
                                title="Editar duración"
                                aria-label={`Editar duración de ${issue.key}`}
                              >
                                {durationDays(issue)}d
                              </button>
                            )}
                            {durationEdit?.issueId === issue.id && (
                              <div className="gantt__duration-editor" style={{ left: position.left }}>
                                <input
                                  autoFocus
                                  className="input input--sm"
                                  type="number"
                                  min={1}
                                  max={365}
                                  value={durationEdit.value}
                                  aria-label="Duración en días"
                                  onChange={(event) => setDurationEdit({ issueId: issue.id, value: Number(event.target.value) })}
                                  onKeyDown={(event) => {
                                    if (event.key === 'Enter') void saveDuration(issue)
                                    if (event.key === 'Escape') setDurationEdit(null)
                                  }}
                                />
                                <button type="button" className="btn btn--primary btn--sm" onClick={() => void saveDuration(issue)}>Guardar</button>
                              </div>
                            )}
                            </>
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
                {dependencies.length > 0 && (
                  <svg className="gantt__deps" width={bounds.days * dayWidth} height={ganttHeight} aria-hidden="true">
                    <defs>
                      <marker id="gantt-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                        <path d="M 0 0 L 6 3 L 0 6 z" fill="currentColor" />
                      </marker>
                    </defs>
                    {dependencies.map((link) => {
                      const source = tasks.find((task) => task.id === link.sourceId)
                      const target = tasks.find((task) => task.id === link.targetId)
                      if (!source || !target) return null
                      const sourceBar = bar(source)
                      const targetBar = bar(target)
                      if (!sourceBar || !targetBar) return null
                      const sourceY = (rowTops.get(source.id) ?? 0) + ROW_HEIGHT / 2
                      const targetY = (rowTops.get(target.id) ?? 0) + ROW_HEIGHT / 2
                      const sourceX = sourceBar.left + sourceBar.width
                      const targetX = targetBar.left
                      const bend = Math.max(18, Math.min(50, Math.abs(targetX - sourceX) / 2))
                      const critical = criticalEdges.has(`${source.id}->${target.id}`)
                      return <path key={link.id} className={critical ? 'gantt__dep gantt__dep--critical' : 'gantt__dep'} d={`M ${sourceX} ${sourceY} C ${sourceX + bend} ${sourceY}, ${targetX - bend} ${targetY}, ${targetX} ${targetY}`} markerEnd="url(#gantt-arrow)" />
                    })}
                  </svg>
                )}
                <div className="gantt__weekends" aria-hidden="true">
                  {weekendBands.map((band) => (
                    <span key={band.left} style={{ left: band.left, width: band.width }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      {exportOpen && (
        <GanttExportPanel
          project={project}
          model={exportModel}
          bounds={{ start: bounds.start, days: bounds.days }}
          canShare={canEdit}
          onClose={() => setExportOpen(false)}
          onOpenPrintable={() => {
            setExportOpen(false)
            if (onOpenPrintable) onOpenPrintable()
            else window.location.hash = '#/planificacion/imprimible'
          }}
        />
      )}
    </div>
  )
}
