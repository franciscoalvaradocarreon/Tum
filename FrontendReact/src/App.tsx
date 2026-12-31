import { useCallback, useEffect, useState } from 'react'
import type { IssueType, Theme, View } from './types'
import { StoreProvider, useStore, useWorkspace } from './store/store'
import { canEditProject, canManageProject, projectById } from './lib/selectors'
import { DEFAULT_PALETTE, normalizePalette } from './lib/palettes'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { Overview } from './components/Overview'
import { Board } from './components/Board'
import { Backlog } from './components/Backlog'
import { Roadmap } from './components/Roadmap'
import { Gantt } from './components/Gantt'
import { TeamCalendarPage } from './components/TeamCalendarPage'
import { GanttPrintablePage } from './components/GanttPrintablePage'
import { SharedGanttPage } from './components/SharedGanttPage'
import { Chat } from './components/Chat'
import { Tickets } from './components/Tickets'
import { TicketReportsPage } from './components/tickets/TicketReportsPage'
import { TicketSettingsPage } from './components/tickets/TicketSettingsPage'
import { Crm } from './components/Crm'
import type { CrmTab } from './components/crm/CrmDialogs'
import { Reports } from './components/Reports'
import { IssueDrawer } from './components/IssueDrawer'
import { CreateIssueModal } from './components/CreateIssueModal'
import { CommandPalette } from './components/CommandPalette'
import { ProjectMembersModal } from './components/ProjectMembersModal'
import { NotificationsPanel } from './components/NotificationsPanel'
import { ArchivedProjectsModal, ProjectModal } from './components/ProjectModal'
import { WorkflowModal } from './components/WorkflowModal'
import { TransitionsModal } from './components/TransitionsModal'
import { IssueTypesModal } from './components/IssueTypesModal'
import { ChangePasswordModal } from './components/ChangePasswordModal'
import { NotificationPreferencesModal } from './components/NotificationPreferencesModal'
import { ManualModal } from './components/ManualModal'
import { SecurityModal } from './components/SecurityModal'
import { WorkspaceSettingsModal } from './components/WorkspaceSettingsModal'
import { CustomFieldsModal } from './components/CustomFieldsModal'
import { AuthScreen, LoadingScreen } from './components/AuthScreen'
import { InvitationScreen, ResetPasswordScreen } from './components/AccountScreens'
import { ToastProvider } from './components/ui'
import { Logo } from './components/Logo'

const VIEW_SLUGS: Record<View, string> = {
  overview: 'resumen',
  board: 'tablero',
  backlog: 'backlog',
  roadmap: 'roadmap',
  timeline: 'planificacion',
  'planning-workload': 'planificacion/carga',
  'planning-compliance': 'planificacion/cumplimiento',
  'planning-calendar': 'planificacion/calendario',
  'planning-print': 'planificacion/imprimible',
  chat: 'chat',
  tickets: 'tickets',
  'tickets-reports': 'tickets/reportes',
  'tickets-settings': 'tickets/configuracion',
  'crm-pipeline': 'crm/embudo',
  'crm-accounts': 'crm/cuentas',
  'crm-contacts': 'crm/contactos',
  'crm-leads': 'crm/leads',
  reports: 'informes',
}

const SLUG_VIEWS: Record<string, View> = {
  resumen: 'overview',
  tablero: 'board',
  backlog: 'backlog',
  roadmap: 'roadmap',
  planificacion: 'timeline',
  chat: 'chat',
  tickets: 'tickets',
  informes: 'reports',
}

const CRM_SLUG_VIEWS: Record<string, View> = {
  embudo: 'crm-pipeline',
  cuentas: 'crm-accounts',
  contactos: 'crm-contacts',
  leads: 'crm-leads',
}

const CRM_TAB_BY_VIEW: Record<string, CrmTab> = {
  'crm-pipeline': 'pipeline',
  'crm-accounts': 'accounts',
  'crm-contacts': 'contacts',
  'crm-leads': 'leads',
}

const CRM_VIEW_BY_TAB: Record<CrmTab, View> = {
  pipeline: 'crm-pipeline',
  accounts: 'crm-accounts',
  contacts: 'crm-contacts',
  leads: 'crm-leads',
}

interface Route {
  view: View
  issueKey?: string
}

function parseRoute(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [slug, second] = raw.split('/')
  if (slug === 'crm') {
    // Enlaces antiguos (#/crm) y secciones del submenú (#/crm/contactos).
    return { view: CRM_SLUG_VIEWS[second ?? 'embudo'] ?? 'crm-pipeline' }
  }
  if (slug === 'tickets') {
    if (second === 'reportes') return { view: 'tickets-reports' }
    if (second === 'configuracion') return { view: 'tickets-settings' }
    return { view: 'tickets' }
  }
  if (slug === 'planificacion') {
    if (second === 'imprimible') return { view: 'planning-print' }
    if (second === 'carga') return { view: 'planning-workload' }
    if (second === 'cumplimiento') return { view: 'planning-compliance' }
    if (second === 'calendario') return { view: 'planning-calendar' }
    return { view: 'timeline' }
  }
  return {
    view: SLUG_VIEWS[slug] ?? 'overview',
    issueKey: second ? decodeURIComponent(second) : undefined,
  }
}

function useHashRoute() {
  const [route, setRoute] = useState<Route>(parseRoute)

  useEffect(() => {
    const onChange = () => setRoute(parseRoute())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const navigate = useCallback((view: View, issueKey?: string) => {
    const hash = `#/${VIEW_SLUGS[view]}${issueKey ? `/${encodeURIComponent(issueKey)}` : ''}`
    if (window.location.hash === hash) {
      setRoute({ view, issueKey })
    } else {
      window.location.hash = hash
    }
  }, [])

  return { route, navigate }
}

function useTheme() {  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('tum.theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem('tum.theme', theme)
    } catch {
      // Sin persistencia el tema sigue funcionando en la sesión.
    }
  }, [theme])

  return {
    theme,
    toggle: () => setTheme((value) => (value === 'light' ? 'dark' : 'light')),
  }
}

function usePalette() {
  const [palette, setPalette] = useState(() => {
    try {
      return normalizePalette(localStorage.getItem('tum.palette'))
    } catch {
      return DEFAULT_PALETTE
    }
  })

  useEffect(() => {
    document.documentElement.dataset.palette = palette
    try {
      localStorage.setItem('tum.palette', palette)
    } catch {
      // La paleta sigue activa durante la sesión.
    }
  }, [palette])

  return { palette, setPalette }
}

function EmptyWorkspace() {
  const { data, actions } = useWorkspace()
  const [createOpen, setCreateOpen] = useState(false)

  return (
    <div className="empty-workspace">
      <div className="empty-workspace__panel">
        <div className="empty-workspace__brand"><Logo size={24} /><span>Tum</span></div>
        <p className="kicker">Espacio de trabajo</p>
        <h1>{data.workspace.name} está listo</h1>
        <p className="empty-workspace__lead">
          Este espacio todavía no tiene proyectos. Crea el primero para empezar a planificar.
        </p>
        <button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}>
          Crear proyecto
        </button>

        {data.workspaces.length > 1 && (
          <label className="empty-workspace__switch">
            <span>Cambiar de espacio</span>
            <select
              value={data.workspace.id}
              onChange={(event) => {
                if (event.target.value !== data.workspace.id) void actions.switchWorkspace(event.target.value)
              }}
              aria-label="Cambiar de espacio de trabajo"
            >
              {data.workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>{workspace.name}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {createOpen && <ProjectModal onClose={() => setCreateOpen(false)} />}
    </div>
  )
}

function Shell({ theme, toggle }: { theme: Theme; toggle: () => void }) {
  const { data, actions } = useWorkspace()
  const { route, navigate } = useHashRoute()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [createFor, setCreateFor] = useState<{
    sprintId?: string | null
    type?: IssueType
    parentId?: string
    epicId?: string
    title?: string
    description?: string
  } | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [membersOpen, setMembersOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [securityOpen, setSecurityOpen] = useState(false)
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [projectModal, setProjectModal] = useState<
    'create' | 'edit' | 'archived' | 'workflow' | 'transitions' | 'types' | 'fields' | null
  >(null)

  const project = projectById(data, data.currentProjectId)
  const canEdit = canEditProject(project)
  const canManage = canManageProject(project)
  const issue = route.issueKey ? data.issues.find((item) => item.key === route.issueKey) : undefined
  const issueProject = issue ? projectById(data, issue.projectId) : project
  const current = route.view
  const isCrm = current.startsWith('crm-')
  const crmSection = CRM_TAB_BY_VIEW[current]

  useEffect(() => {
    setSidebarOpen(false)
    setMembersOpen(false)
    setCreateFor(null)
  }, [project?.id, current])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!project) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [project])

  if (!project && !isCrm) return <EmptyWorkspace />

  const openIssue = (key: string) => navigate(route.view, key)
  const go = (view: View) => navigate(view)
  const closeIssue = () => navigate(route.view)

  return (
    <div className="app">
      <Sidebar
        view={current}
        onNavigate={go}
        theme={theme}
        onToggleTheme={toggle}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onCreateProject={() => setProjectModal('create')}
        onOpenArchived={() => setProjectModal('archived')}
        onChangePassword={() => setPasswordOpen(true)}
        onSecurity={() => setSecurityOpen(true)}
        onWorkspaceSettings={() => setWorkspaceSettingsOpen(true)}
        onNotificationPreferences={() => setPreferencesOpen(true)}
        onOpenManual={() => setManualOpen(true)}
      />
      {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}

      <div className="app-body">
        <Topbar
          project={isCrm ? undefined : project}
          workspaceName={data.workspace.name}
          view={current}
          onSearch={() => setPaletteOpen(true)}
          onCreate={() => {
            if (canEdit) setCreateFor({})
          }}
          onMenu={() => setSidebarOpen(true)}
          onMembers={() => setMembersOpen(true)}
          onProjectSettings={() => setProjectModal('edit')}
          onNotifications={() => setNotificationsOpen(true)}
          unreadCount={data.notifications.filter((notification) => !notification.readAt).length}
          canCreate={canEdit}
          canManage={canManage}
        />
        <main className="app-main">
          {current === 'overview' && (
            <Overview
              key={project.id}
              project={project}
              onOpenIssue={openIssue}
              onGoToBoard={() => go('board')}
              onNavigate={go}
              onCreateIssue={() => {
                if (canEdit) setCreateFor({})
              }}
            />
          )}
          {current === 'board' && (
            <Board
              key={project.id}
              project={project}
              onOpenIssue={openIssue}
              onConfigureWorkflow={() => setProjectModal('workflow')}
              onConfigureTransitions={() => setProjectModal('transitions')}
              onConfigureTypes={() => setProjectModal('types')}
              onConfigureFields={() => setProjectModal('fields')}
            />
          )}
          {current === 'backlog' && (
            <Backlog
              key={project.id}
              project={project}
              onOpenIssue={openIssue}
              onCreateIssue={(sprintId) => {
                if (canEdit) setCreateFor({ sprintId })
              }}
              onCreateEpic={() => {
                if (canEdit) setCreateFor({ type: 'epic' })
              }}
              onGoToBoard={() => go('board')}
            />
          )}
          {current === 'reports' && <Reports key={project.id} project={project} />}
          {current === 'chat' && (
            <Chat onCreateTask={(title) => {
              if (canEdit) setCreateFor({ title, description: 'Creada desde el chat del espacio.' })
            }} />
          )}
          {current === 'tickets' && <Tickets />}
          {current === 'tickets-reports' && <TicketReportsPage />}
          {current === 'tickets-settings' && <TicketSettingsPage />}
          {isCrm && crmSection && (
            <Crm
              key={data.workspace.id}
              section={crmSection}
              onSectionChange={(section) => go(CRM_VIEW_BY_TAB[section])}
              onBack={() => go('overview')}
              onOpenProject={(projectId) => {
                actions.setProject(projectId)
                go('overview')
              }}
            />
          )}
          {current === 'timeline' && (
            <Gantt key={`${project.id}-gantt`} project={project} onOpenIssue={openIssue} onOpenPrintable={() => go('planning-print')} />
          )}
          {current === 'planning-workload' && (
            <Gantt key={`${project.id}-workload`} project={project} onOpenIssue={openIssue} section="workload" />
          )}
          {current === 'planning-compliance' && (
            <Gantt key={`${project.id}-compliance`} project={project} onOpenIssue={openIssue} section="compliance" />
          )}
          {current === 'planning-calendar' && (
            <TeamCalendarPage />
          )}
          {current === 'planning-print' && (
            <GanttPrintablePage project={project} onBack={() => go('timeline')} />
          )}
          {current === 'roadmap' && (
            <Roadmap key={project.id} project={project} onOpenIssue={openIssue} />
          )}
        </main>
      </div>

      {issue && (
        <IssueDrawer
          key={issue.id}
          issue={issue}
          project={issueProject}
          onClose={closeIssue}
          onOpenIssue={openIssue}
          onCreateIssue={(options) => {
            if (canEdit) {
              setCreateFor({
                type: options.type,
                parentId: options.parentId,
                epicId: options.epicId,
                sprintId: options.sprintId,
              })
            }
          }}
        />
      )}

      {membersOpen && <ProjectMembersModal project={project} onClose={() => setMembersOpen(false)} />}

      {notificationsOpen && (
        <NotificationsPanel onClose={() => setNotificationsOpen(false)} onOpenIssue={openIssue} />
      )}

      {passwordOpen && <ChangePasswordModal onClose={() => setPasswordOpen(false)} />}
      {securityOpen && <SecurityModal onClose={() => setSecurityOpen(false)} />}
      {workspaceSettingsOpen && <WorkspaceSettingsModal onClose={() => setWorkspaceSettingsOpen(false)} />}
      {preferencesOpen && <NotificationPreferencesModal onClose={() => setPreferencesOpen(false)} />}
      {manualOpen && <ManualModal onClose={() => setManualOpen(false)} />}

      {projectModal === 'create' && <ProjectModal onClose={() => setProjectModal(null)} />}
      {projectModal === 'edit' && (
        <ProjectModal project={project} onClose={() => setProjectModal(null)} />
      )}
      {projectModal === 'archived' && (
        <ArchivedProjectsModal
          onClose={() => setProjectModal(null)}
          onOpenProject={() => setProjectModal(null)}
        />
      )}
      {projectModal === 'workflow' && (
        <WorkflowModal project={project} onClose={() => setProjectModal(null)} />
      )}
      {projectModal === 'transitions' && (
        <TransitionsModal project={project} onClose={() => setProjectModal(null)} />
      )}
      {projectModal === 'types' && (
        <IssueTypesModal project={project} onClose={() => setProjectModal(null)} />
      )}
      {projectModal === 'fields' && (
        <CustomFieldsModal project={project} onClose={() => setProjectModal(null)} />
      )}

      {canEdit && createFor && (
        <CreateIssueModal
          project={project}
          defaultSprintId={createFor.sprintId}
          defaultType={createFor.type}
          defaultParentId={createFor.parentId}
          defaultEpicId={createFor.epicId}
          defaultTitle={createFor.title}
          defaultDescription={createFor.description}
          onClose={() => setCreateFor(null)}
          onCreated={(key) => {
            setCreateFor(null)
            navigate(route.view, key)
          }}
        />
      )}

      {paletteOpen && (
        <CommandPalette
          onClose={() => setPaletteOpen(false)}
          onOpenIssue={openIssue}
          onNavigate={(view) => navigate(view)}
          onCreate={() => {
            if (canEdit) setCreateFor({})
          }}
          canCreate={canEdit}
        />
      )}
    </div>
  )
}

function useAccountHash() {
  const [hash, setHash] = useState(() => window.location.hash)

  useEffect(() => {
    const onChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return hash
}

function Root() {
  const { data, loading, bootError, signIn, completeMfa, actions } = useStore()
  const accountHash = useAccountHash()
  const { palette, setPalette } = usePalette()
  const { theme, toggle } = useTheme()

  const inviteToken = accountHash.match(/^#\/invite\/(.+)$/)?.[1]
  if (inviteToken) return <InvitationScreen token={decodeURIComponent(inviteToken)} />
  const resetToken = accountHash.match(/^#\/reset\/(.+)$/)?.[1]
  if (resetToken) return <ResetPasswordScreen token={decodeURIComponent(resetToken)} />
  const shareToken = accountHash.match(/^#\/compartir\/(.+)$/)?.[1]
  if (shareToken) return <SharedGanttPage token={decodeURIComponent(shareToken)} />

  if (loading) return <LoadingScreen />

  if (!data) {
    return (
      <AuthScreen
        signIn={signIn}
        completeMfa={completeMfa}
        bootError={bootError}
        palette={palette}
        onPaletteChange={(value) => setPalette(normalizePalette(value))}
        theme={theme}
        onToggleTheme={toggle}
        onRetry={() => {
          void actions.refresh()
        }}
      />
    )
  }

  return <Shell theme={theme} toggle={toggle} />
}

export default function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </ToastProvider>
  )
}
