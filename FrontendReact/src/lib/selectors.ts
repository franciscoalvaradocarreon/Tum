import { isCompletedStatus } from '../types'
import type { Issue, Project, ProjectRole, Sprint, WorkspaceData } from '../types'

export function canEditProject(project: Project | null | undefined): boolean {
  return project?.role === 'manager' || project?.role === 'member'
}

export function canCommentProject(project: Project | null | undefined): boolean {
  return canEditProject(project) || project?.role === 'commenter'
}

export function canManageProject(project: Project | null | undefined): boolean {
  return project?.role === 'manager'
}

export function projectRole(project: Project | null | undefined): ProjectRole | null {
  return project?.role ?? null
}

export function memberById(data: WorkspaceData, id: string | null | undefined) {
  return data.members.find((member) => member.id === id) ?? null
}

export function projectById(data: WorkspaceData, id: string) {
  const direct = data.projects.find((project) => project.id === id && !project.archived)
  if (direct) return direct
  return activeProjects(data)[0] ?? data.projects[0]
}

export function activeProjects(data: WorkspaceData): Project[] {
  return data.projects.filter((project) => !project.archived)
}

export function archivedProjects(data: WorkspaceData): Project[] {
  return data.projects.filter((project) => project.archived)
}

export function activeSprint(data: WorkspaceData, projectId: string): Sprint | null {
  return data.sprints.find((sprint) => sprint.projectId === projectId && sprint.state === 'active') ?? null
}

export function nextSprint(data: WorkspaceData, projectId: string): Sprint | null {
  return (
    projectSprints(data, projectId).find((sprint) => sprint.state === 'future') ?? null
  )
}

export function projectSprints(data: WorkspaceData, projectId: string): Sprint[] {
  return data.sprints
    .filter((sprint) => sprint.projectId === projectId)
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
}

export function sprintIssues(data: WorkspaceData, sprintId: string): Issue[] {
  return data.issues.filter(
    (issue) =>
      issue.sprintId === sprintId && issue.type !== 'epic' && issue.type !== 'subtask',
  )
}

export function projectIssues(data: WorkspaceData, projectId: string): Issue[] {
  return data.issues.filter((issue) => issue.projectId === projectId)
}

export function workItems(data: WorkspaceData, projectId: string): Issue[] {
  return projectIssues(data, projectId).filter(
    (issue) => issue.type !== 'epic' && issue.type !== 'subtask',
  )
}

export function epics(data: WorkspaceData, projectId: string): Issue[] {
  return projectIssues(data, projectId)
    .filter((issue) => issue.type === 'epic')
    .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }))
}

export function childIssues(data: WorkspaceData, parentId: string): Issue[] {
  return data.issues
    .filter((issue) => issue.parentId === parentId)
    .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }))
}

export function sumPoints(issues: Issue[]): number {
  return issues.reduce((total, issue) => total + issue.points, 0)
}

export function sprintTotals(data: WorkspaceData, sprintId: string) {
  const issues = sprintIssues(data, sprintId)
  const done = issues.filter((issue) => isCompletedStatus(issue.status))
  return {
    issues,
    done,
    total: issues.length,
    doneCount: done.length,
    points: sumPoints(issues),
    donePoints: sumPoints(done),
  }
}

export function dependencyOverlaps(data: WorkspaceData, issueId: string): Issue[] {
  const target = data.issues.find((issue) => issue.id === issueId)
  if (!target?.startDate) return []
  const start = new Date(target.startDate + 'T00:00:00')
  return data.links
    .filter((link) => link.type === 'blocks' && link.targetId === issueId)
    .map((link) => data.issues.find((issue) => issue.id === link.sourceId))
    .filter((issue): issue is Issue => Boolean(issue?.dueDate) && new Date(issue!.dueDate! + 'T00:00:00') >= start)
}

export function openBlockers(data: WorkspaceData, issueId: string): Issue[] {
  return data.links
    .filter((link) => link.type === 'blocks' && link.targetId === issueId)
    .map((link) => data.issues.find((issue) => issue.id === link.sourceId))
    .filter((issue): issue is Issue => Boolean(issue) && !isCompletedStatus(issue!.status))
}

export function sortForBoard(issues: Issue[]): Issue[] {  return [...issues].sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank
    const priority = priorityRank(a) - priorityRank(b)
    if (priority !== 0) return priority
    return a.key.localeCompare(b.key, undefined, { numeric: true })
  })
}

function priorityRank(issue: Issue): number {
  return { urgent: 0, high: 1, medium: 2, low: 3 }[issue.priority]
}
