import { isCompletedStatus } from '../types'
import type { Issue, Project, WorkspaceData } from '../types'
import { activeSprint, memberById } from './selectors'

/**
 * Filtro tipo JQL mínimo y compartido por las vistas:
 * status:done, priority:high, assignee:me, label:foo, type:bug,
 * sprint:active|backlog|nombre, epic:KEY, key:ATL-1, texto libre.
 */
export function matchesJql(issue: Issue, query: string, project: Project, data: WorkspaceData): boolean {
  const tokens = query.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return true
  const sprint = activeSprint(data, project.id)
  return tokens.every((token) => {
    const separator = token.indexOf(':')
    if (separator < 0) {
      return `${issue.title} ${issue.description} ${issue.key}`.toLowerCase().includes(token.toLowerCase())
    }
    const field = token.slice(0, separator).toLowerCase()
    const value = token.slice(separator + 1).toLowerCase()
    switch (field) {
      case 'status':
        return issue.status.toLowerCase() === value || (value === 'active' && !isCompletedStatus(issue.status))
      case 'priority':
        return issue.priority.toLowerCase() === value
      case 'type':
        return issue.type.toLowerCase() === value
      case 'label':
        return issue.labels.some((label) => label.toLowerCase() === value)
      case 'key':
        return issue.key.toLowerCase() === value
      case 'assignee':
        if (value === 'me') return issue.assigneeId === data.currentUserId
        if (value === 'none') return !issue.assigneeId
        return memberById(data, issue.assigneeId)?.name.toLowerCase().includes(value) ?? false
      case 'sprint':
        if (value === 'active') return Boolean(sprint && issue.sprintId === sprint.id)
        if (value === 'backlog') return !issue.sprintId
        return data.sprints.some((item) => item.id === issue.sprintId && item.name.toLowerCase().includes(value))
      case 'epic': {
        const epic = data.issues.find((item) => item.id === issue.epicId)
        return Boolean(epic && epic.key.toLowerCase() === value)
      }
      case 'text':
        return `${issue.title} ${issue.description}`.toLowerCase().includes(value)
      default:
        return true
    }
  })
}
