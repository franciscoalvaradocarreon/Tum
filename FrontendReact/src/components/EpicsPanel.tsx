import { Layers } from 'lucide-react'
import type { Issue, Project } from '../types'
import { isCompletedStatus } from '../types'
import { epics, memberById, projectIssues } from '../lib/selectors'
import { useWorkspace } from '../store/store'
import { Avatar, StatusDot, TypeIcon } from './ui'

export function EpicsPanel({
  project,
  onOpenIssue,
}: {
  project: Project
  onOpenIssue: (key: string) => void
}) {
  const { data } = useWorkspace()
  const issues = projectIssues(data, project.id)
  const epicList = epics(data, project.id)
  const orphan = issues.filter(
    (issue) => issue.type !== 'epic' && issue.type !== 'subtask' && !issue.epicId,
  )

  function childrenOf(epic: Issue) {
    return issues.filter((issue) => issue.epicId === epic.id && issue.type !== 'epic')
  }

  if (!epicList.length) {
    return (
      <section className="panel panel--empty">
        <Layers size={20} strokeWidth={1.6} aria-hidden="true" />
        <h2>Sin épicas todavía</h2>
        <p>Una épica agrupa historias y tareas alrededor de un objetivo. Crea una desde el backlog.</p>
      </section>
    )
  }

  return (
    <div className="epics">
      {epicList.map((epic) => {
        const children = childrenOf(epic)
        const done = children.filter((child) => isCompletedStatus(child.status)).length
        const points = children.reduce((total, child) => total + child.points, 0)
        const progress = children.length ? Math.round((done / children.length) * 100) : 0
        return (
          <section className="epic-card" key={epic.id}>
            <header className="epic-card__head">
              <TypeIcon type="epic" />
              <button type="button" className="epic-card__title" onClick={() => onOpenIssue(epic.key)}>
                <span className="epic-card__key">{epic.key}</span>
                <span>{epic.title}</span>
              </button>
              <div className="epic-card__meta">
                <span>{children.length} {children.length === 1 ? 'tarea' : 'tareas'}</span>
                <span>{done} cerradas</span>
                <span>{points} pts</span>
              </div>
            </header>
            <div className="epic-progress" aria-label={`${progress}% completado`}>
              <span style={{ width: `${progress}%` }} />
            </div>
            {children.length === 0 ? (
              <p className="epic-card__empty">Todavía no hay historias ni tareas dentro de esta épica.</p>
            ) : (
              <div className="epic-children">
                {children.map((child) => {
                  const subtasks = issues.filter((issue) => issue.parentId === child.id)
                  return (
                    <div className="epic-child-wrap" key={child.id}>
                      <button type="button" className="epic-child" onClick={() => onOpenIssue(child.key)}>
                        <TypeIcon type={child.type} />
                        <span className="epic-child__key">{child.key}</span>
                        <span className="epic-child__title">{child.title}</span>
                        <span className="epic-child__meta">
                          {subtasks.length > 0 && `${subtasks.filter((item) => isCompletedStatus(item.status)).length}/${subtasks.length} subtareas · `}
                          {child.points} pts
                        </span>
                        <StatusDot status={child.status} />
                        <Avatar member={memberById(data, child.assigneeId)} size="xs" />
                      </button>
                      {subtasks.length > 0 && (
                        <div className="epic-subtasks">
                          {subtasks.map((subtask) => (
                            <button
                              type="button"
                              className="epic-subtask"
                              key={subtask.id}
                              onClick={() => onOpenIssue(subtask.key)}
                            >
                              <TypeIcon type="subtask" />
                              <span className="epic-child__key">{subtask.key}</span>
                              <span className="epic-child__title">{subtask.title}</span>
                              <StatusDot status={subtask.status} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}

      {orphan.length > 0 && (
        <section className="epic-card epic-card--orphan">
          <header className="epic-card__head">
            <Layers size={15} strokeWidth={1.8} aria-hidden="true" />
            <div className="epic-card__title">Sin épica</div>
            <div className="epic-card__meta">{orphan.length} tareas</div>
          </header>
          <div className="epic-children">
            {orphan.slice(0, 8).map((issue) => (
              <button type="button" className="epic-child" key={issue.id} onClick={() => onOpenIssue(issue.key)}>
                <TypeIcon type={issue.type} />
                <span className="epic-child__key">{issue.key}</span>
                <span className="epic-child__title">{issue.title}</span>
                <StatusDot status={issue.status} />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
