export type IssueType = 'epic' | 'story' | 'bug' | 'task' | 'subtask'
export type IssueLinkType = 'blocks' | 'relates' | 'duplicates'
export type BoardType = 'scrum' | 'kanban'
export type Priority = 'urgent' | 'high' | 'medium' | 'low'
export type Status = 'backlog' | 'todo' | 'progress' | 'review' | 'done' | 'implemented'
export type SprintState = 'future' | 'active' | 'closed'
export type Theme = 'light' | 'dark'
export type View =
  | 'overview'
  | 'board'
  | 'backlog'
  | 'roadmap'
  | 'timeline'
  | 'planning-workload'
  | 'planning-compliance'
  | 'planning-calendar'
  | 'planning-print'
  | 'chat'
  | 'tickets'
  | 'tickets-reports'
  | 'tickets-settings'
  | 'crm-pipeline'
  | 'crm-accounts'
  | 'crm-contacts'
  | 'crm-leads'
  | 'reports'

export type AvatarTone = 'clay' | 'steel' | 'moss' | 'ochre' | 'plum' | 'sand'
export type ProjectRole = 'manager' | 'member' | 'commenter' | 'viewer'

export interface ProjectMember {
  userId: string
  role: ProjectRole
}

export interface ProjectStatus {
  id: string
  name: string
  legacyStatus: Status
  position: number
  wipLimit: number | null
}

export interface ProjectVersion {
  id: string
  name: string
  description: string
  startDate: string | null
  releaseDate: string | null
  released: boolean
  position: number
}

export interface ProjectComponent {
  id: string
  name: string
  description: string
}

export interface StatusTransition {
  fromStatusId: string
  toStatusId: string
}

export interface ProjectIssueType {
  id: string
  name: string
  baseType: IssueType
  position: number
}

export interface Member {
  id: string
  name: string
  initials: string
  role: string
  tone: AvatarTone
  email?: string
  supportAgent?: boolean
}

export interface Project {
  id: string
  key: string
  name: string
  description: string
  leadId: string
  role: ProjectRole | null
  archived: boolean
  boardType: BoardType
  privateProject: boolean
  members: ProjectMember[]
  statuses: ProjectStatus[]
  versions: ProjectVersion[]
  components: ProjectComponent[]
  transitions: StatusTransition[]
  issueTypes: ProjectIssueType[]
}

export interface Sprint {
  id: string
  projectId: string
  name: string
  theme: string
  start: string
  end: string
  state: SprintState
  committed: number
  closedAt?: string | null
}

export interface Comment {
  id: string
  authorId: string
  body: string
  createdAt: string
  editedAt: string | null
}

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly'

export type TicketPriority = 'urgente' | 'alta' | 'media' | 'baja'
export type TicketStatus = 'nuevo' | 'en_curso' | 'en_espera' | 'resuelto' | 'cerrado'

export interface TicketComment {
  id: string
  authorId: string
  authorName: string
  body: string
  createdAt: string
}

export interface TicketCategory {
  id: string
  parentId: string | null
  parentName: string | null
  name: string
  slaMinutes: number | null
}

export interface TicketCannedResponse {
  id: string
  title: string
  body: string
}

export interface Ticket {
  id: string
  key: string
  title: string
  description: string
  requesterId: string
  requesterName: string
  assigneeId: string | null
  assigneeName: string | null
  issueId: string | null
  issueKey: string | null
  category: string
  priority: TicketPriority
  status: TicketStatus
  slaMinutes: number
  dueAt: string
  resolvedAt: string | null
  slaPaused: boolean
  createdAt: string
  updatedAt: string
  slaBreached: boolean
  duplicateOfId: string | null
  duplicateOfKey: string | null
  satisfactionRating: number | null
  satisfactionComment: string | null
  tags: string[]
  customFields: Record<string, string>
  comments: TicketComment[]
  attachments: Array<{ id: string; originalName: string; contentType: string; size: number }>
  history: Array<{ id: string; actorId: string | null; actorName: string; field: string; oldValue: string | null; newValue: string | null; createdAt: string }>
}

export interface ChatUnread {
  total: number
  general: number
  direct: Record<string, number>
}

export interface ChatAttachment {
  id: string
  originalName: string
  contentType: string
  size: number
}

export interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  senderInitials: string
  senderTone: AvatarTone
  recipientId: string | null
  body: string
  createdAt: string
  attachments: ChatAttachment[]
}

export interface Issue {
  id: string
  key: string
  projectId: string
  sprintId: string | null
  epicId: string | null
  parentId: string | null
  columnId: string | null
  versionId: string | null
  componentId: string | null
  issueTypeId: string | null
  watching: boolean
  title: string
  description: string
  type: IssueType
  status: Status
  priority: Priority
  assigneeId: string | null
  reporterId: string
  points: number
  rank: number
  labels: string[]
  createdAt: string
  updatedAt: string
  resolvedAt: string | null
  startDate: string | null
  dueDate: string | null
  baselineStartDate?: string | null
  baselineDueDate?: string | null
  recurrence: Recurrence
  comments: Comment[]
}

export interface IssueLink {
  id: string
  sourceId: string
  targetId: string
  type: IssueLinkType
}

export interface IssueHistory {
  id: string
  issueId: string
  issueKey: string
  actorId: string | null
  field: string
  oldValue: string | null
  newValue: string | null
  createdAt: string
}

export interface AppNotification {
  id: string
  issueId: string | null
  issueKey: string | null
  actorId: string | null
  type: string
  message: string
  createdAt: string
  readAt: string | null
  archivedAt: string | null
}

export interface WorkspaceData {
  user: SessionUser
  currentUserId: string
  currentUserEmail: string
  currentProjectId: string
  workspace: { id: string; name: string; role?: string }
  workspaces: Array<{ id: string; name: string; role?: string }>
  projects: Project[]
  members: Member[]
  sprints: Sprint[]
  issues: Issue[]
  links: IssueLink[]
  history: IssueHistory[]
  notifications: AppNotification[]
}

export interface SessionUser extends Member {
  email: string
  mfaEnabled?: boolean
  crmEnabled?: boolean
  crmRole?: CrmRole
}

export interface BootstrapResponse {
  user: SessionUser
  workspace: { id: string; name: string; role?: string }
  workspaces: Array<{ id: string; name: string; role?: string }>
  members: Member[]
  projects: Project[]
  sprints: Sprint[]
  issues: Issue[]
  links: IssueLink[]
  history: IssueHistory[]
  notifications: AppNotification[]
}

export interface AuthResponse {
  token: string
  refreshToken: string
  data: BootstrapResponse
  mfaRequired?: boolean
  mfaToken?: string | null
}

export interface NotificationPreferences {
  emailEnabled: boolean
  emailAssigned: boolean
  emailMentioned: boolean
  emailComments: boolean
  emailStatus: boolean
}

export type OverviewWidgetId =
  | 'work-summary'
  | 'planning'
  | 'chat'
  | 'tickets'
  | 'crm'
  | 'my-work'
  | 'team-load'
  | 'activity'

export interface OverviewPreference {
  order: OverviewWidgetId[]
  hidden: OverviewWidgetId[]
}

export interface GanttShareLinkStatus {
  active: boolean
  createdAt: string | null
  expiresAt: string | null
}

export interface CreatedGanttShareLink {
  token: string
  expiresAt: string
}

export interface GanttShareSnapshot {
  projectKey: string
  projectName: string
  boardType: BoardType
  generatedAt: string
  undatedCount: number
  groups: Array<{
    label: string
    description: string | null
    tasks: Array<{
      key: string
      title: string
      status: Status
      priority: Priority
      points: number
      startDate: string | null
      dueDate: string | null
    }>
  }>
}

export interface PendingInvitation {
  id: string
  email: string
  role: ProjectRole
  expiresAt: string
  createdAt: string
  expired: boolean
  invitedByName: string | null
}

export interface Attachment {
  id: string
  issueId: string
  commentId: string | null
  uploadedById: string
  uploadedByName: string
  name: string
  contentType: string
  size: number
  createdAt: string
}

export interface CustomField {
  id: string
  name: string
  type: 'text' | 'number' | 'select'
  options: string[]
  position: number
}

export interface SavedFilter {
  id: string
  name: string
  query: string
  createdByName: string | null
}

export interface IssueDraft {
  title: string
  description: string
  type: IssueType
  priority: Priority
  assigneeId: string | null
  points: number
  labels: string[]
  sprintId: string | null
  epicId?: string | null
  parentId?: string | null
  columnId?: string | null
  versionId?: string | null
  componentId?: string | null
  issueTypeId?: string | null
  status?: Status
  startDate?: string | null
  dueDate?: string | null
}

export interface IssuePatch {
  title?: string
  description?: string
  type?: IssueType
  priority?: Priority
  assigneeId?: string | null
  points?: number
  labels?: string[]
  sprintId?: string | null
  epicId?: string | null
  parentId?: string | null
  columnId?: string | null
  versionId?: string | null
  componentId?: string | null
  issueTypeId?: string | null
  status?: Status
  startDate?: string | null
  dueDate?: string | null
}

export const STATUS_ORDER: Status[] = ['todo', 'progress', 'review', 'done', 'implemented']

export function isCompletedStatus(status: Status): boolean {
  return status === 'done' || status === 'implemented'
}

export const STATUS_META: Record<Status, { label: string }> = {
  backlog: { label: 'Backlog' },
  todo: { label: 'Por hacer' },
  progress: { label: 'En curso' },
  review: { label: 'En revisión' },
  done: { label: 'Listo' },
  implemented: { label: 'Implementada' },
}

export const PRIORITY_META: Record<Priority, { label: string }> = {
  urgent: { label: 'Urgente' },
  high: { label: 'Alta' },
  medium: { label: 'Media' },
  low: { label: 'Baja' },
}

export const TYPE_META: Record<IssueType, { label: string }> = {
  epic: { label: 'Épica' },
  story: { label: 'Historia' },
  bug: { label: 'Error' },
  task: { label: 'Tarea' },
  subtask: { label: 'Subtarea' },
}
export interface Absence {
  id: string
  userId: string | null
  userName: string
  startDate: string
  endDate: string
  kind: 'vacation' | 'holiday'
  note: string | null
}

export type CrmRole = 'ninguno' | 'lector' | 'vendedor' | 'responsable'
export type CrmStage = 'nuevo' | 'calificado' | 'propuesta' | 'negociacion' | 'ganada' | 'perdida'
export type CrmLeadStatus = 'nuevo' | 'contactado' | 'calificado' | 'descalificado' | 'convertido'
export type CrmActivityType = 'llamada' | 'reunion' | 'correo' | 'seguimiento'
export type CrmTargetType = 'cuenta' | 'contacto' | 'lead' | 'oportunidad'

export interface CrmMember {
  id: string
  name: string
  email: string
  role: CrmRole
  owner: boolean
}

export interface CrmAccount {
  id: string
  name: string
  website: string
  industry: string
  phone: string
  description: string
  ownerId: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface CrmContact {
  id: string
  accountId: string | null
  name: string
  email: string
  phone: string
  jobTitle: string
  notes: string
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface CrmLead {
  id: string
  name: string
  company: string
  email: string
  phone: string
  source: string
  status: CrmLeadStatus
  ownerId: string | null
  notes: string
  convertedAccountId: string | null
  convertedContactId: string | null
  convertedOpportunityId: string | null
  convertedAt: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface CrmOpportunity {
  id: string
  accountId: string
  contactId: string | null
  name: string
  description: string
  stage: CrmStage
  amount: number
  currency: string
  probability: number
  expectedCloseDate: string | null
  source: string
  ownerId: string | null
  lostReason: string
  wonAt: string | null
  lostAt: string | null
  projectId: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface CrmActivity {
  id: string
  type: CrmActivityType
  subject: string
  description: string
  targetType: CrmTargetType
  targetId: string
  ownerId: string | null
  occurredAt: string
  dueAt: string | null
  completed: boolean
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface CrmNote {
  id: string
  targetType: CrmTargetType
  targetId: string
  body: string
  authorId: string | null
  createdAt: string
  updatedAt: string
}

export interface CrmOpportunityMovement {
  id: string
  opportunityId: string
  fromStage: CrmStage | null
  toStage: CrmStage
  actorId: string | null
  createdAt: string
}

export interface CrmSnapshot {
  enabled: boolean
  role: CrmRole
  members: CrmMember[]
  accounts: CrmAccount[]
  contacts: CrmContact[]
  leads: CrmLead[]
  opportunities: CrmOpportunity[]
  activities: CrmActivity[]
  notes: CrmNote[]
  movements: CrmOpportunityMovement[]
}

export interface CrmServiceToken {
  id: string
  name: string
  scopes: string[]
  active: boolean
  createdAt: string
  expiresAt: string
  lastUsedAt: string | null
  revokedAt: string | null
}

export interface CreatedCrmServiceToken {
  token: string
  serviceToken: CrmServiceToken
}

export interface CrmAccountInput {
  name: string
  website: string
  industry: string
  phone: string
  description: string
  ownerId: string | null
}

export interface CrmContactInput {
  accountId: string | null
  name: string
  email: string
  phone: string
  jobTitle: string
  notes: string
}

export interface CrmLeadInput {
  name: string
  company: string
  email: string
  phone: string
  source: string
  status: CrmLeadStatus
  ownerId: string | null
  notes: string
}

export interface CrmOpportunityInput {
  accountId: string
  contactId: string | null
  name: string
  description: string
  stage?: CrmStage
  amount: number
  currency: string
  probability?: number | null
  expectedCloseDate: string | null
  source: string
  ownerId: string | null
  lostReason?: string
}

export interface CrmActivityInput {
  type: CrmActivityType
  subject: string
  description: string
  targetType: CrmTargetType
  targetId: string
  ownerId: string | null
  occurredAt: string | null
  dueAt: string | null
  completed?: boolean | null
}

export interface CrmNoteInput {
  targetType: CrmTargetType
  targetId: string
  body: string
}

export const CRM_STAGES: CrmStage[] = ['nuevo', 'calificado', 'propuesta', 'negociacion', 'ganada', 'perdida']

export const CRM_STAGE_META: Record<CrmStage, { label: string; probability: number }> = {
  nuevo: { label: 'Nuevo', probability: 10 },
  calificado: { label: 'Calificado', probability: 25 },
  propuesta: { label: 'Propuesta', probability: 50 },
  negociacion: { label: 'Negociación', probability: 75 },
  ganada: { label: 'Ganada', probability: 100 },
  perdida: { label: 'Perdida', probability: 0 },
}

export const CRM_LEAD_STATUS_META: Record<CrmLeadStatus, string> = {
  nuevo: 'Nuevo',
  contactado: 'Contactado',
  calificado: 'Calificado',
  descalificado: 'Descalificado',
  convertido: 'Convertido',
}

export const CRM_ACTIVITY_META: Record<CrmActivityType, string> = {
  llamada: 'Llamada',
  reunion: 'Reunión',
  correo: 'Correo',
  seguimiento: 'Seguimiento',
}

export const CRM_ROLE_META: Record<CrmRole, string> = {
  ninguno: 'Sin acceso',
  lector: 'Lector',
  vendedor: 'Vendedor',
  responsable: 'Responsable',
}
