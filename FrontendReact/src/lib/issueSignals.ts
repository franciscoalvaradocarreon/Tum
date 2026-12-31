import type { Issue, WorkspaceData } from '../types'
import { isCompletedStatus } from '../types'
import { openBlockers, workItems } from './selectors'

export type IssueSignalKind = 'overdue' | 'blocked' | 'dependency' | 'overload' | 'unassigned' | 'undated'

export interface IssueSignal {
  kind: IssueSignalKind
  label: string
  detail: string
}

export const DEFAULT_WEEKLY_CAPACITY = 20
export const WORKLOAD_TASK_LIMIT = 8

const DAY_MS = 86_400_000

function localDate(value: string) {
  return new Date(`${value}T00:00:00`)
}

function startOfDay(date: Date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function monday(date: Date) {
  const next = startOfDay(date)
  next.setDate(next.getDate() - (next.getDay() === 0 ? 6 : next.getDay() - 1))
  return next
}

function weeksFor(issue: Issue) {
  if (!issue.startDate || !issue.dueDate) return []
  const start = startOfDay(localDate(issue.startDate))
  const due = startOfDay(localDate(issue.dueDate))
  if (start > due) return []
  const weeks: number[] = []
  let cursor = monday(start)
  while (cursor <= due && weeks.length < 520) {
    weeks.push(cursor.getTime())
    cursor = addDays(cursor, 7)
  }
  return weeks
}

function overloadedIssues(issues: Issue[], weeklyCapacity: number) {
  const workloads = new Map<string, { points: number; count: number }>()
  for (const issue of issues) {
    if (!issue.assigneeId) continue
    for (const week of weeksFor(issue)) {
      const key = `${issue.assigneeId}:${week}`
      const bucket = workloads.get(key)
      if (bucket) {
        bucket.points += issue.points ?? 0
        bucket.count += 1
      } else {
        workloads.set(key, { points: issue.points ?? 0, count: 1 })
      }
    }
  }
  const overloaded = new Set<string>()
  for (const issue of issues) {
    if (!issue.assigneeId) continue
    if (weeksFor(issue).some((week) => {
      const bucket = workloads.get(`${issue.assigneeId}:${week}`)
      return Boolean(bucket && (bucket.points > weeklyCapacity || bucket.count > WORKLOAD_TASK_LIMIT))
    })) {
      overloaded.add(issue.id)
    }
  }
  return overloaded
}

/**
 * Una dependencia está incumplida cuando el trabajo empieza antes de que
 * termine una predecesora que sigue abierta. No se marca si la predecesora ya
 * terminó ni cuando la tarea todavía no tiene fecha de inicio.
 */
export function violatedDependencies(data: WorkspaceData, issueId: string): Issue[] {
  const target = data.issues.find((issue) => issue.id === issueId)
  if (!target?.startDate || isCompletedStatus(target.status)) return []
  const start = startOfDay(localDate(target.startDate))
  return openBlockers(data, issueId).filter((blocker) =>
    Boolean(blocker.dueDate) && startOfDay(localDate(blocker.dueDate!)) >= start,
  )
}

export function buildIssueSignals(
  data: WorkspaceData,
  projectId: string,
  options: { today?: Date; weeklyCapacity?: number } = {},
) {
  const today = startOfDay(options.today ?? new Date())
  const issues = workItems(data, projectId)
  const overloaded = overloadedIssues(issues, options.weeklyCapacity ?? DEFAULT_WEEKLY_CAPACITY)
  const result = new Map<string, IssueSignal[]>()

  for (const issue of issues) {
    if (isCompletedStatus(issue.status)) continue
    const signals: IssueSignal[] = []

    if (issue.dueDate) {
      const due = startOfDay(localDate(issue.dueDate))
      if (due < today) {
        const days = Math.max(1, Math.round((today.getTime() - due.getTime()) / DAY_MS))
        signals.push({
          kind: 'overdue',
          label: 'Vencida',
          detail: days === 1 ? 'Venció hace 1 día' : `Venció hace ${days} días`,
        })
      }
    }

    const blockers = openBlockers(data, issue.id)
    if (blockers.length > 0) {
      signals.push({
        kind: 'blocked',
        label: 'Bloqueada',
        detail: `Bloqueada por ${blockers.map((item) => item.key).join(', ')}`,
      })
    }

    const violations = violatedDependencies(data, issue.id)
    if (violations.length > 0) {
      signals.push({
        kind: 'dependency',
        label: 'Dependencia incumplida',
        detail: `Empieza antes de que termine ${violations.map((item) => item.key).join(', ')}`,
      })
    }

    if (overloaded.has(issue.id)) {
      signals.push({
        kind: 'overload',
        label: 'Sobrecarga',
        detail: `Su responsable supera ${options.weeklyCapacity ?? DEFAULT_WEEKLY_CAPACITY} pts u ${WORKLOAD_TASK_LIMIT} tareas en una semana`,
      })
    }

    if (!issue.assigneeId) {
      signals.push({ kind: 'unassigned', label: 'Sin responsable', detail: 'La tarea no tiene responsable' })
    }

    if (!issue.startDate && !issue.dueDate) {
      signals.push({ kind: 'undated', label: 'Sin fechas', detail: 'La tarea no tiene inicio ni vencimiento' })
    }

    if (signals.length > 0) result.set(issue.id, signals)
  }
  return result
}
