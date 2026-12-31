import type {
  Absence,
  Attachment,
  AuthResponse,
  BootstrapResponse,
  CustomField,
  IssueDraft,
  ChatAttachment,
  ChatMessage,
  ChatUnread,
  CrmAccountInput,
  CrmActivityInput,
  CrmContactInput,
  CrmLeadInput,
  CrmNoteInput,
  CrmOpportunityInput,
  CrmRole,
  CrmServiceToken,
  CrmSnapshot,
  CreatedCrmServiceToken,
  CreatedGanttShareLink,
  GanttShareLinkStatus,
  GanttShareSnapshot,
  Ticket,
  TicketCannedResponse,
  TicketCategory,
  IssuePatch,
  Issue,
  IssueLinkType,
  NotificationPreferences,
  OverviewPreference,
  PendingInvitation,
  ProjectRole,
  SavedFilter,
  Status,
} from '../types'

const TOKEN_KEY = 'tum.token'
const REFRESH_KEY = 'tum.refresh'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let token: string | null = null
let refreshToken: string | null = null

try {
  token = sessionStorage.getItem(TOKEN_KEY)
  refreshToken = sessionStorage.getItem(REFRESH_KEY)
} catch {
  token = null
  refreshToken = null
}

export function getToken(): string | null {
  return token
}

export function setToken(value: string | null) {
  token = value
  try {
    if (value) sessionStorage.setItem(TOKEN_KEY, value)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // La sesión sigue viva en memoria aunque el navegador bloquee el almacenamiento.
  }
}

export function setRefreshToken(value: string | null) {
  refreshToken = value
  try {
    if (value) sessionStorage.setItem(REFRESH_KEY, value)
    else sessionStorage.removeItem(REFRESH_KEY)
  } catch {
    // La sesión sigue viva en memoria aunque el navegador bloquee el almacenamiento.
  }
}

export function setSession(accessToken: string, nextRefreshToken: string) {
  setToken(accessToken)
  setRefreshToken(nextRefreshToken)
}

export function clearSession() {
  setToken(null)
  setRefreshToken(null)
}

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
let refreshInFlight: Promise<boolean> | null = null

async function refreshSession(): Promise<boolean> {
  if (!refreshToken) return false
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (!response.ok) {
        clearSession()
        return false
      }
      const result = (await response.json()) as AuthResponse
      setSession(result.token, result.refreshToken)
      return true
    } catch {
      return false
    }
  })().finally(() => {
    refreshInFlight = null
  })

  return refreshInFlight
}

async function request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_BASE}/api${path}`, { ...init, headers })

  if (
    response.status === 401 &&
    !retried &&
    refreshToken &&
    path !== '/auth/login' &&
    path !== '/auth/register' &&
    path !== '/auth/forgot-password' &&
    path !== '/auth/reset-password' &&
    path !== '/auth/refresh'
  ) {
    if (await refreshSession()) return request<T>(path, init, true)
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : 'No se pudo completar la operación.'
    throw new ApiError(message, response.status)
  }

  return payload as T
}

function createPayload(projectId: string, draft: IssueDraft) {
  return {
    projectId,
    title: draft.title,
    description: draft.description,
    type: draft.type,
    priority: draft.priority,
    assigneeId: draft.assigneeId,
    points: draft.points,
    sprintId: draft.sprintId,
    epicId: draft.epicId ?? null,
    parentId: draft.parentId ?? null,
    columnId: draft.columnId ?? null,
    versionId: draft.versionId ?? null,
    componentId: draft.componentId ?? null,
    issueTypeId: draft.issueTypeId ?? null,
    labels: draft.labels,
    status: draft.status ?? null,
  }
}

function updatePayload(issue: Issue, patch: IssuePatch) {
  return {
    title: patch.title ?? issue.title,
    description: patch.description ?? issue.description,
    type: patch.type ?? issue.type,
    priority: patch.priority ?? issue.priority,
    assigneeId: patch.assigneeId !== undefined ? patch.assigneeId : issue.assigneeId,
    points: patch.points ?? issue.points,
    sprintId: patch.sprintId !== undefined ? patch.sprintId : issue.sprintId,
    epicId: patch.epicId !== undefined ? patch.epicId : issue.epicId,
    parentId: patch.parentId !== undefined ? patch.parentId : issue.parentId,
    columnId: patch.columnId !== undefined ? patch.columnId : issue.columnId,
    versionId: patch.versionId !== undefined ? patch.versionId : issue.versionId,
    componentId: patch.componentId !== undefined ? patch.componentId : issue.componentId,
    issueTypeId: patch.issueTypeId !== undefined ? patch.issueTypeId : issue.issueTypeId,
    labels: patch.labels ?? issue.labels,
    status: patch.status ?? issue.status,
    startDate: patch.startDate !== undefined ? patch.startDate : issue.startDate,
    dueDate: patch.dueDate !== undefined ? patch.dueDate : issue.dueDate,
  }
}

export const api = {
  version() {
    return request<{ version: string; commit: string; construido: string }>('/version')
  },

  login(email: string, password: string) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  mfaLogin(mfaToken: string, code: string) {
    return request<AuthResponse>('/auth/mfa/login', {
      method: 'POST',
      body: JSON.stringify({ mfaToken, code }),
    })
  },

  mfaStatus() {
    return request<{ enabled: boolean; setupAvailable: boolean }>('/auth/mfa')
  },

  mfaSetup() {
    return request<{ secret: string; uri: string }>('/auth/mfa/setup', { method: 'POST' })
  },

  mfaEnable(code: string) {
    return request<{ recoveryCodes: string[] }>('/auth/mfa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  },

  mfaDisable(code: string) {
    return request<{ enabled: boolean }>('/auth/mfa/disable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  },

  logout() {
    return request<void>('/auth/logout', { method: 'POST' })
  },

  switchWorkspace(workspaceId: string) {
    return request<AuthResponse>('/auth/switch-workspace', {
      method: 'POST',
      body: JSON.stringify({ workspaceId }),
    })
  },

  createWorkspace(name: string) {
    return request<AuthResponse>('/auth/workspaces', {
      method: 'POST',
      body: JSON.stringify({ name }),
    })
  },

  renameWorkspace(workspaceId: string, name: string) {
    return request<BootstrapResponse>(`/auth/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    })
  },

  deleteWorkspace(workspaceId: string) {
    return request<AuthResponse>(`/auth/workspaces/${workspaceId}`, { method: 'DELETE' })
  },

  setWorkspaceAgent(workspaceId: string, userId: string, enabled: boolean) {
    return request<BootstrapResponse>(`/auth/workspaces/${workspaceId}/members/${userId}/agent`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    })
  },

  removeWorkspaceMember(workspaceId: string, userId: string) {
    return request<BootstrapResponse>(`/auth/workspaces/${workspaceId}/members/${userId}`, { method: 'DELETE' })
  },

  forgotPassword(email: string) {
    return request<{ message: string; devLink?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  },

  resetPassword(token: string, password: string) {
    return request<void>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    })
  },

  changePassword(currentPassword: string, newPassword: string) {
    return request<void>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  },

  invitationPreview(token: string) {
    return request<{
      email: string
      projectName: string
      projectKey: string
      workspaceName: string
    }>(`/invitations/${encodeURIComponent(token)}`)
  },

  acceptInvitation(token: string, name: string, password: string) {
    return request<AuthResponse>(`/invitations/${encodeURIComponent(token)}/accept`, {
      method: 'POST',
      body: JSON.stringify({ name, password }),
    })
  },

  inviteByEmail(projectId: string, email: string, role: ProjectRole) {
    return request<{ email: string; link: string; expiresAt: string }>(
      `/projects/${projectId}/invitations`,
      { method: 'POST', body: JSON.stringify({ email, role }) },
    )
  },

  pendingInvitations(projectId: string) {
    return request<PendingInvitation[]>(`/projects/${projectId}/invitations`)
  },

  savedFilters(projectId: string) {
    return request<SavedFilter[]>(`/projects/${projectId}/filters`)
  },

  createSavedFilter(projectId: string, name: string, query: string) {
    return request<SavedFilter>(`/projects/${projectId}/filters`, {
      method: 'POST',
      body: JSON.stringify({ name, query }),
    })
  },

  deleteSavedFilter(projectId: string, filterId: string) {
    return request<void>(`/projects/${projectId}/filters/${filterId}`, { method: 'DELETE' })
  },

  revokeInvitation(invitationId: string) {
    return request<void>(`/invitations/${invitationId}`, { method: 'DELETE' })
  },

  register(name: string, email: string, password: string) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    })
  },

  bootstrap() {
    return request<BootstrapResponse>('/bootstrap')
  },

  createIssue(projectId: string, draft: IssueDraft) {
    return request<{ issueKey: string; data: BootstrapResponse }>('/issues', {
      method: 'POST',
      body: JSON.stringify(createPayload(projectId, draft)),
    })
  },

  updateIssue(issue: Issue, patch: IssuePatch) {
    return request<BootstrapResponse>(`/issues/${issue.id}`, {
      method: 'PUT',
      body: JSON.stringify(updatePayload(issue, patch)),
    })
  },

  cloneIssue(id: string) {
    return request<{ issueKey: string; data: BootstrapResponse }>(`/issues/${id}/clone`, {
      method: 'POST',
    })
  },

  addIssueLink(issueId: string, targetId: string, type: IssueLinkType) {
    return request<BootstrapResponse>(`/issues/${issueId}/links`, {
      method: 'POST',
      body: JSON.stringify({ targetId, type }),
    })
  },

  removeIssueLink(issueId: string, linkId: string) {
    return request<BootstrapResponse>(`/issues/${issueId}/links/${linkId}`, {
      method: 'DELETE',
    })
  },

  watchIssue(issueId: string) {
    return request<BootstrapResponse>(`/issues/${issueId}/watch`, { method: 'POST' })
  },

  unwatchIssue(issueId: string) {
    return request<BootstrapResponse>(`/issues/${issueId}/watch`, { method: 'DELETE' })
  },

  readNotification(id: string) {
    return request<BootstrapResponse>(`/notifications/${id}/read`, { method: 'POST' })
  },

  readAllNotifications() {
    return request<BootstrapResponse>('/notifications/read-all', { method: 'POST' })
  },

  archiveNotification(id: string) {
    return request<BootstrapResponse>(`/notifications/${id}/archive`, { method: 'POST' })
  },

  archiveAllNotifications() {
    return request<BootstrapResponse>('/notifications/archive-all', { method: 'POST' })
  },

  notificationPreferences() {
    return request<NotificationPreferences>('/notification-preferences')
  },

  updateNotificationPreferences(preferences: NotificationPreferences) {
    return request<NotificationPreferences>('/notification-preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences),
    })
  },

  overviewPreferences() {
    return request<OverviewPreference>('/overview-preferences')
  },

  updateOverviewPreferences(preferences: OverviewPreference) {
    return request<OverviewPreference>('/overview-preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences),
    })
  },

  ganttShareStatus(projectId: string) {
    return request<GanttShareLinkStatus>(`/projects/${projectId}/gantt-share`)
  },

  createGanttShare(projectId: string) {
    return request<CreatedGanttShareLink>(`/projects/${projectId}/gantt-share`, { method: 'POST' })
  },

  revokeGanttShare(projectId: string) {
    return request<void>(`/projects/${projectId}/gantt-share`, { method: 'DELETE' })
  },

  async ganttShare(token: string) {
    const response = await fetch(`${API_BASE}/api/share/gantt/${encodeURIComponent(token)}`)
    if (!response.ok) throw new ApiError('El enlace no está disponible o caducó.', response.status)
    const payload = await response.json() as GanttShareSnapshot
    return payload
  },

  planProject(projectId: string, mode: 'today' | 'compact') {
    return request<BootstrapResponse>(`/projects/${projectId}/plan`, {
      method: 'POST',
      body: JSON.stringify({ mode }),
    })
  },

  undoIssueMove(id: string) {
    return request<BootstrapResponse>(`/issues/${id}/undo-move`, { method: 'POST' })
  },

  redoIssueMove(id: string) {
    return request<BootstrapResponse>(`/issues/${id}/redo-move`, { method: 'POST' })
  },

  moveIssue(id: string, sprintId: string | null, status?: Status, columnId?: string) {
    return request<BootstrapResponse>(`/issues/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ sprintId, status: status ?? null, columnId: columnId ?? null }),
    })
  },

  setRecurrence(id: string, recurrence: string) {
    return request<BootstrapResponse>(`/issues/${id}/recurrence`, {
      method: 'PUT',
      body: JSON.stringify({ recurrence }),
    })
  },

  rankIssue(id: string, beforeId: string | null) {
    return request<BootstrapResponse>(`/issues/${id}/rank`, {
      method: 'POST',
      body: JSON.stringify({ beforeId }),
    })
  },

  addComment(id: string, body: string) {
    return request<{ commentId: string; data: BootstrapResponse }>(`/issues/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    })
  },

  updateComment(issueId: string, commentId: string, body: string) {
    return request<BootstrapResponse>(`/issues/${issueId}/comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify({ body }),
    })
  },

  deleteComment(issueId: string, commentId: string) {
    return request<BootstrapResponse>(`/issues/${issueId}/comments/${commentId}`, { method: 'DELETE' })
  },

  issueAttachments(issueId: string) {
    return request<Attachment[]>(`/issues/${issueId}/attachments`)
  },

  customFields(projectId: string) {
    return request<CustomField[]>(`/projects/${projectId}/custom-fields`)
  },

  async exportIssuesCsv(projectId: string) {
    const headers = new Headers()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    const response = await fetch(`${API_BASE}/api/projects/${projectId}/issues.csv`, { headers })
    if (!response.ok) throw new ApiError('No se pudo exportar el CSV.', response.status)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'tum-issues.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  },

  importIssuesCsv(projectId: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    return request<{ imported: number; errors: string[] }>(`/projects/${projectId}/issues/import`, {
      method: 'POST',
      body: form,
    })
  },

  createCustomField(projectId: string, input: { name: string; type: string; options: string[] }) {
    return request<CustomField>(`/projects/${projectId}/custom-fields`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  deleteCustomField(projectId: string, fieldId: string) {
    return request<void>(`/projects/${projectId}/custom-fields/${fieldId}`, { method: 'DELETE' })
  },

  issueCustomValues(issueId: string) {
    return request<Record<string, string>>(`/issues/${issueId}/custom-values`)
  },

  updateIssueCustomValues(issueId: string, values: Record<string, string>) {
    return request<Record<string, string>>(`/issues/${issueId}/custom-values`, {
      method: 'PUT',
      body: JSON.stringify({ values }),
    })
  },

  uploadAttachment(issueId: string, file: File, commentId?: string) {
    const form = new FormData()
    form.append('file', file)
    const query = commentId ? `?commentId=${encodeURIComponent(commentId)}` : ''
    return request<Attachment>(`/issues/${issueId}/attachments${query}`, {
      method: 'POST',
      body: form,
    })
  },

  deleteAttachment(id: string) {
    return request<void>(`/attachments/${id}`, { method: 'DELETE' })
  },

  async downloadAttachment(id: string, name: string) {
    const headers = new Headers()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    const response = await fetch(`${API_BASE}/api/attachments/${id}`, { headers })
    if (!response.ok) throw new ApiError('No se pudo descargar el archivo.', response.status)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = name
    anchor.click()
    URL.revokeObjectURL(url)
  },

  deleteIssue(id: string) {
    return request<BootstrapResponse>(`/issues/${id}`, { method: 'DELETE' })
  },

  createSprint(projectId: string, activate = false) {
    return request<BootstrapResponse>('/sprints', {
      method: 'POST',
      body: JSON.stringify({ projectId, activate }),
    })
  },

  startSprint(id: string) {
    return request<BootstrapResponse>(`/sprints/${id}/start`, { method: 'POST' })
  },

  deleteSprint(id: string) {
    return request<void>(`/sprints/${id}`, { method: 'DELETE' })
  },

  ticketCannedResponses() {
    return request<TicketCannedResponse[]>('/ticket-canned-responses')
  },

  createTicketCannedResponse(input: { title: string; body: string }) {
    return request<TicketCannedResponse>('/ticket-canned-responses', { method: 'POST', body: JSON.stringify(input) })
  },

  deleteTicketCannedResponse(id: string) {
    return request<void>(`/ticket-canned-responses/${id}`, { method: 'DELETE' })
  },

  ticketCategories() {
    return request<TicketCategory[]>('/ticket-categories')
  },

  createTicketCategory(input: { name: string; parentId?: string | null; slaMinutes?: number | null }) {
    return request<TicketCategory>('/ticket-categories', { method: 'POST', body: JSON.stringify(input) })
  },

  deleteTicketCategory(id: string) {
    return request<void>(`/ticket-categories/${id}`, { method: 'DELETE' })
  },

  tickets() {
    return request<Ticket[]>('/tickets')
  },

  ticketsForIssue(issueId: string) {
    return request<Ticket[]>(`/tickets/for-issue/${issueId}`)
  },

  uploadTicketAttachment(ticketId: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    return request<{ id: string; originalName: string; contentType: string; size: number }>(`/tickets/${ticketId}/attachments`, {
      method: 'POST',
      body: form,
    })
  },

  async ticketAttachmentBlob(id: string) {
    const response = await fetch(`${API_BASE}/api/tickets/attachments/${id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    if (!response.ok) throw new Error('No se pudo descargar el archivo')
    return response.blob()
  },

  createTicket(input: { title: string; description: string; priority: Ticket['priority']; category: string }) {
    return request<Ticket>('/tickets', { method: 'POST', body: JSON.stringify(input) })
  },

  updateTicket(id: string, patch: Partial<Pick<Ticket, 'title' | 'description' | 'priority' | 'status' | 'assigneeId' | 'issueId' | 'category' | 'tags' | 'customFields'>>) {
    return request<Ticket>(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
  },

  bulkUpdateTickets(input: { ids: string[]; status?: string; priority?: string; assigneeId?: string; category?: string }) {
    return request<{ updated: number }>('/tickets/bulk', { method: 'POST', body: JSON.stringify(input) })
  },

  rateTicket(id: string, rating: number, comment: string) {
    return request<Ticket>(`/tickets/${id}/satisfaction`, { method: 'POST', body: JSON.stringify({ rating, comment }) })
  },

  ticketReports() {
    return request<{ total: number; open: number; overdue: number; resolved: number; slaCompliance: number; averageResolutionMinutes: number; satisfactionCount: number; satisfactionAverage: number; byStatus: Record<string, number>; byPriority: Record<string, number>; byCategory: Record<string, number> }>('/tickets/reports')
  },

  mergeTicket(id: string, targetId: string) {
    return request<Ticket>(`/tickets/${id}/merge`, { method: 'POST', body: JSON.stringify({ targetId }) })
  },

  addTicketComment(id: string, body: string) {
    return request<Ticket>(`/tickets/${id}/comments`, { method: 'POST', body: JSON.stringify({ body }) })
  },

  chatUnread() {
    return request<ChatUnread>('/chat/unread')
  },

  chatRead(peerId: string | null) {
    return request<void>('/chat/read', {
      method: 'POST',
      body: JSON.stringify({ peerId }),
    })
  },

  chatMessages(withUserId?: string | null) {
    return request<ChatMessage[]>(`/chat${withUserId ? `?withUserId=${encodeURIComponent(withUserId)}` : ''}`)
  },

  sendChat(recipientId: string | null, body: string) {
    return request<ChatMessage>('/chat', {
      method: 'POST',
      body: JSON.stringify({ recipientId, body }),
    })
  },

  uploadChatAttachment(messageId: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    return request<ChatAttachment>(`/chat/messages/${messageId}/attachments`, {
      method: 'POST',
      body: form,
    })
  },

  async chatAttachmentBlob(id: string) {
    const response = await fetch(`${API_BASE}/api/chat/attachments/${id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    if (!response.ok) throw new Error('No se pudo descargar el archivo')
    return response.blob()
  },

  absences() {
    return request<Absence[]>('/absences')
  },

  calendarDays() {
    return request<number[]>('/calendar')
  },

  updateCalendarDays(days: number[]) {
    return request<number[]>('/calendar', { method: 'PUT', body: JSON.stringify(days) })
  },

  calendarSettings() {
    return request<{ workingDays: number[]; hoursPerDay: number }>('/calendar/settings')
  },

  updateCalendarSettings(input: { workingDays: number[]; hoursPerDay: number }) {
    return request<{ workingDays: number[]; hoursPerDay: number }>('/calendar/settings', { method: 'PUT', body: JSON.stringify(input) })
  },

  createAbsence(input: { userId?: string | null; startDate: string; endDate: string; kind: 'vacation' | 'holiday'; note?: string }) {
    return request<Absence>('/absences', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  updateSprintTheme(id: string, theme: string) {
    return request<BootstrapResponse>(`/sprints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ theme }),
    })
  },

  completeSprint(id: string) {
    return request<BootstrapResponse>(`/sprints/${id}/complete`, { method: 'POST' })
  },

  addProjectMember(projectId: string, userId: string, role: ProjectRole) {
    return request<BootstrapResponse>(`/projects/${projectId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId, role }),
    })
  },

  createProject(input: {
    key: string
    name: string
    description: string
    leadId: string | null
    boardType: 'scrum' | 'kanban'
  }) {
    return request<BootstrapResponse>('/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  updateProject(
    projectId: string,
    input: { name: string; description: string; leadId: string | null; boardType: 'scrum' | 'kanban' },
  ) {
    return request<BootstrapResponse>(`/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  },

  createProjectStatus(
    projectId: string,
    input: { name: string; legacyStatus: Status; wipLimit: number | null },
  ) {
    return request<BootstrapResponse>(`/projects/${projectId}/statuses`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  updateProjectStatus(
    projectId: string,
    statusId: string,
    input: { name: string; legacyStatus: Status; wipLimit: number | null },
  ) {
    return request<BootstrapResponse>(`/projects/${projectId}/statuses/${statusId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  },

  reorderProjectStatuses(projectId: string, ids: string[]) {
    return request<BootstrapResponse>(`/projects/${projectId}/statuses/reorder`, {
      method: 'POST',
      body: JSON.stringify({ ids }),
    })
  },

  deleteProjectStatus(projectId: string, statusId: string) {
    return request<BootstrapResponse>(`/projects/${projectId}/statuses/${statusId}`, {
      method: 'DELETE',
    })
  },

  createVersion(
    projectId: string,
    input: {
      name: string
      description: string
      startDate: string | null
      releaseDate: string | null
      released: boolean
    },
  ) {
    return request<BootstrapResponse>(`/projects/${projectId}/versions`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  updateVersion(projectId: string, versionId: string, input: {
    name: string
    description: string
    startDate: string | null
    releaseDate: string | null
    released: boolean
  }) {
    return request<BootstrapResponse>(`/projects/${projectId}/versions/${versionId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  },

  deleteVersion(projectId: string, versionId: string) {
    return request<BootstrapResponse>(`/projects/${projectId}/versions/${versionId}`, {
      method: 'DELETE',
    })
  },

  createComponent(projectId: string, input: { name: string; description: string }) {
    return request<BootstrapResponse>(`/projects/${projectId}/components`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  updateComponent(projectId: string, componentId: string, input: { name: string; description: string }) {
    return request<BootstrapResponse>(`/projects/${projectId}/components/${componentId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  },

  deleteComponent(projectId: string, componentId: string) {
    return request<BootstrapResponse>(`/projects/${projectId}/components/${componentId}`, {
      method: 'DELETE',
    })
  },

  createIssueType(projectId: string, input: { name: string; baseType: string }) {
    return request<BootstrapResponse>(`/projects/${projectId}/issue-types`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  updateIssueType(projectId: string, typeId: string, input: { name: string; baseType: string }) {
    return request<BootstrapResponse>(`/projects/${projectId}/issue-types/${typeId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  },

  deleteIssueType(projectId: string, typeId: string) {
    return request<BootstrapResponse>(`/projects/${projectId}/issue-types/${typeId}`, {
      method: 'DELETE',
    })
  },

  updateTransitions(
    projectId: string,
    transitions: Array<{ fromStatusId: string; toStatusId: string }>,
  ) {
    return request<BootstrapResponse>(`/projects/${projectId}/transitions`, {
      method: 'PUT',
      body: JSON.stringify({ transitions }),
    })
  },

  archiveProject(projectId: string) {
    return request<BootstrapResponse>(`/projects/${projectId}/archive`, { method: 'POST' })
  },

  unarchiveProject(projectId: string) {
    return request<BootstrapResponse>(`/projects/${projectId}/unarchive`, { method: 'POST' })
  },

  updateProjectMember(projectId: string, userId: string, role: ProjectRole) {
    return request<BootstrapResponse>(`/projects/${projectId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    })
  },

  removeProjectMember(projectId: string, userId: string) {
    return request<BootstrapResponse>(`/projects/${projectId}/members/${userId}`, {
      method: 'DELETE',
    })
  },

  crm() {
    return request<CrmSnapshot>('/crm')
  },

  crmUpdateSettings(enabled: boolean) {
    return request<CrmSnapshot>('/crm/settings', {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    })
  },

  crmUpdateMemberRole(userId: string, role: CrmRole) {
    return request<CrmSnapshot>(`/crm/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    })
  },

  crmServiceTokens() {
    return request<CrmServiceToken[]>('/crm/service-tokens')
  },

  crmCreateServiceToken(name: string, scopes: string[]) {
    return request<CreatedCrmServiceToken>('/crm/service-tokens', {
      method: 'POST',
      body: JSON.stringify({ name, scopes }),
    })
  },

  crmRevokeServiceToken(id: string) {
    return request<CrmServiceToken>(`/crm/service-tokens/${id}`, { method: 'DELETE' })
  },

  crmCreateAccount(input: CrmAccountInput) {
    return request<CrmSnapshot>('/crm/accounts', { method: 'POST', body: JSON.stringify(input) })
  },

  crmUpdateAccount(id: string, input: CrmAccountInput) {
    return request<CrmSnapshot>(`/crm/accounts/${id}`, { method: 'PUT', body: JSON.stringify(input) })
  },

  crmDeleteAccount(id: string) {
    return request<CrmSnapshot>(`/crm/accounts/${id}`, { method: 'DELETE' })
  },

  crmCreateContact(input: CrmContactInput) {
    return request<CrmSnapshot>('/crm/contacts', { method: 'POST', body: JSON.stringify(input) })
  },

  crmUpdateContact(id: string, input: CrmContactInput) {
    return request<CrmSnapshot>(`/crm/contacts/${id}`, { method: 'PUT', body: JSON.stringify(input) })
  },

  crmDeleteContact(id: string) {
    return request<CrmSnapshot>(`/crm/contacts/${id}`, { method: 'DELETE' })
  },

  crmCreateLead(input: CrmLeadInput) {
    return request<CrmSnapshot>('/crm/leads', { method: 'POST', body: JSON.stringify(input) })
  },

  crmUpdateLead(id: string, input: CrmLeadInput) {
    return request<CrmSnapshot>(`/crm/leads/${id}`, { method: 'PUT', body: JSON.stringify(input) })
  },

  crmDeleteLead(id: string) {
    return request<CrmSnapshot>(`/crm/leads/${id}`, { method: 'DELETE' })
  },

  crmConvertLead(id: string, input: { opportunityName?: string; amount?: number | null; expectedCloseDate?: string | null }) {
    return request<CrmSnapshot>(`/crm/leads/${id}/convert`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  crmCreateOpportunity(input: CrmOpportunityInput) {
    const { stage: _stage, probability: _probability, lostReason: _lostReason, ...payload } = input
    return request<CrmSnapshot>('/crm/opportunities', { method: 'POST', body: JSON.stringify(payload) })
  },

  crmUpdateOpportunity(id: string, input: CrmOpportunityInput) {
    return request<CrmSnapshot>(`/crm/opportunities/${id}`, { method: 'PUT', body: JSON.stringify(input) })
  },

  crmDeleteOpportunity(id: string) {
    return request<CrmSnapshot>(`/crm/opportunities/${id}`, { method: 'DELETE' })
  },

  crmCreateActivity(input: CrmActivityInput) {
    return request<CrmSnapshot>('/crm/activities', { method: 'POST', body: JSON.stringify(input) })
  },

  crmUpdateActivity(id: string, input: CrmActivityInput) {
    return request<CrmSnapshot>(`/crm/activities/${id}`, { method: 'PUT', body: JSON.stringify(input) })
  },

  crmDeleteActivity(id: string) {
    return request<CrmSnapshot>(`/crm/activities/${id}`, { method: 'DELETE' })
  },

  crmCreateNote(input: CrmNoteInput) {
    return request<CrmSnapshot>('/crm/notes', { method: 'POST', body: JSON.stringify(input) })
  },

  crmDeleteNote(id: string) {
    return request<CrmSnapshot>(`/crm/notes/${id}`, { method: 'DELETE' })
  },

  createEventTicket() {
    return request<{ ticket: string }>('/events/ticket', { method: 'POST' })
  },

  eventUrl(ticket: string) {
    return `${API_BASE}/api/events?ticket=${encodeURIComponent(ticket)}`
  },
}
