import { useMemo, useState } from 'react'
import type { Issue, Project, ProjectStatus } from '../types'
import { memberById, sortForBoard } from '../lib/selectors'
import { buildIssueSignals } from '../lib/issueSignals'
import { useWorkspace } from '../store/store'
import { canEditProject } from '../lib/selectors'
import { useToast } from './ui'
import { Avatar, StatusDot } from './ui'
import { IssueCard } from './IssueCard'

type LaneMode = 'epic' | 'assignee'

export function SwimlaneBoard({
  project,
  issues,
  statuses,
  lane,
  onOpenIssue,
}: {
  project: Project
  issues: Issue[]
  statuses: ProjectStatus[]
  lane: LaneMode
  onOpenIssue: (key: string) => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const canEdit = canEditProject(project)
  const issueSignals = useMemo(() => buildIssueSignals(data, project.id), [data, project.id])
  const [overLane, setOverLane] = useState<string | null>(null)

  function groups() {
    const map = new Map<string, { key: string; label: string; issues: Issue[] }>()
    for (const issue of issues) {
      const key = lane === 'epic' ? issue.epicId ?? 'none' : issue.assigneeId ?? 'none'
      const label = lane === 'epic'
        ? (data.issues.find((item) => item.id === issue.epicId)?.title ?? 'Sin épica')
        : (memberById(data, issue.assigneeId)?.name ?? 'Sin responsable')
      const group = map.get(key) ?? { key, label, issues: [] }
      group.issues.push(issue)
      map.set(key, group)
    }
    return Array.from(map.values()).sort((left, right) => left.label.localeCompare(right.label))
  }

  function column(issue: Issue) {
    return issue.columnId ?? project.statuses.find((status) => status.legacyStatus === issue.status)?.id
  }

  async function rank(issue: Issue, groupIssues: Issue[], direction: -1 | 1) {
    const sorted = [...groupIssues].sort((left, right) => left.rank - right.rank)
    const index = sorted.findIndex((item) => item.id === issue.id)
    if (index < 0) return
    const beforeId = direction < 0
      ? (index > 0 ? sorted[index - 1].id : null)
      : (sorted[index + 2]?.id ?? null)
    if (direction < 0 && index === 0) return
    if (direction > 0 && !sorted[index + 2]) return
    await actions.rankIssue(issue.id, beforeId)
  }

  return (
    <div className="swimlane-board">
      {groups().map((group) => (
        <section className="swimlane" key={group.key}>
          <header
            className={`swimlane__head ${overLane === group.key ? 'swimlane__head--over' : ''}`}
            onDragOver={lane === 'assignee' && canEdit ? (event) => {
              event.preventDefault()
              event.stopPropagation()
              event.dataTransfer.dropEffect = 'move'
              if (overLane !== group.key) setOverLane(group.key)
            } : undefined}
            onDragLeave={lane === 'assignee' && canEdit ? (event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOverLane(null)
            } : undefined}
            onDrop={lane === 'assignee' && canEdit ? (event) => {
              event.preventDefault()
              event.stopPropagation()
              setOverLane(null)
              const id = event.dataTransfer.getData('text/plain')
              const dragged = data.issues.find((issue) => issue.id === id)
              if (!dragged) return
              const assigneeId = group.key === 'none' ? null : group.key
              if (dragged.assigneeId === assigneeId) return
              void actions.updateIssue(dragged, { assigneeId }).then((ok) => {
                notify(ok ? `Tarea asignada a ${group.label}` : 'No se pudo reasignar la tarea')
              })
            } : undefined}
            title={lane === 'assignee' && canEdit ? 'Suelta una tarea aquí para asignarla a esta persona' : undefined}
          >
            <span className="swimlane__label">{group.label}</span>
            <span className="swimlane__count">{group.issues.length} tareas</span>
            {lane === 'assignee' && <Avatar member={memberById(data, group.key === 'none' ? null : group.key)} size="xs" />}
          </header>
          <div className="swimlane__columns" style={{ gridTemplateColumns: `repeat(${statuses.length}, minmax(220px, 1fr))` }}>
            {statuses.map((status) => {
              const items = sortForBoard(group.issues.filter((issue) => column(issue) === status.id))
              return (
                <div
                  className="swimlane__column"
                  key={status.id}
                  onDragOver={(event) => {
                    event.preventDefault()
                    event.dataTransfer.dropEffect = 'move'
                  }}
                  onDrop={(event) => {
                    event.preventDefault()
                    const id = event.dataTransfer.getData('text/plain')
                    if (!id) return
                    const dragged = data.issues.find((issue) => issue.id === id)
                    void actions.moveIssue(id, dragged?.sprintId ?? null, undefined, status.id)
                  }}
                >
                  <div className="swimlane__column-head">
                    <StatusDot status={status.legacyStatus} />
                    <span>{status.name}</span>
                    <span className="swimlane__column-count">{items.length}</span>
                  </div>
                  {items.map((issue) => (
                    <IssueCard
                      key={issue.id}
                      issue={issue}
                      epic={issue.epicId ? data.issues.find((item) => item.id === issue.epicId) : null}
                      member={memberById(data, issue.assigneeId)}
                      onOpen={() => onOpenIssue(issue.key)}
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/plain', issue.id)
                        event.dataTransfer.effectAllowed = 'move'
                      }}
                      onDragEnd={() => undefined}
                      onRankUp={() => void rank(issue, group.issues, -1)}
                      onRankDown={() => void rank(issue, group.issues, 1)}
                      signals={issueSignals.get(issue.id) ?? []}
                    />
                  ))}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
