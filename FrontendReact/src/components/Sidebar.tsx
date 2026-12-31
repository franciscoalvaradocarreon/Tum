import { Archive, Briefcase, CalendarRange, ChartNoAxesColumn, ChevronDown, ChevronsUpDown, CircleHelp, Columns3, KeyRound, LayoutGrid, ListTodo, LogOut, Ticket, Mail, Map, MessageSquare, Moon, Plus, Settings2, ShieldCheck, Sun } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import type { Theme, View } from '../types'
import { activeProjects, archivedProjects } from '../lib/selectors'
import { useWorkspace } from '../store/store'
import { api } from '../lib/api'
import { projectById } from '../lib/selectors'
import { Avatar, useToast } from './ui'
import { Logo } from './Logo'

const NAV: Array<{ view: View; label: string; icon: typeof LayoutGrid }> = [
  { view: 'overview', label: 'Resumen', icon: LayoutGrid },
  { view: 'board', label: 'Tablero', icon: Columns3 },
  { view: 'backlog', label: 'Backlog', icon: ListTodo },
  { view: 'roadmap', label: 'Roadmap', icon: Map },
  { view: 'chat', label: 'Chat', icon: MessageSquare },
  { view: 'reports', label: 'Informes', icon: ChartNoAxesColumn },
]

const PLANNING_SECTIONS: Array<{ view: View; label: string }> = [
  { view: 'timeline', label: 'Gantt' },
  { view: 'planning-workload', label: 'Carga' },
  { view: 'planning-compliance', label: 'Cumplimiento' },
  { view: 'planning-calendar', label: 'Calendario' },
]

const WORK_SECTIONS: Array<{ view: View; label: string }> = [
  { view: 'board', label: 'Tablero' },
  { view: 'backlog', label: 'Backlog' },
  { view: 'roadmap', label: 'Roadmap' },
  { view: 'reports', label: 'Informes' },
]
const WORK_VIEWS: View[] = WORK_SECTIONS.map((section) => section.view)

const TICKET_SECTIONS: Array<{ view: View; label: string }> = [
  { view: 'tickets', label: 'Bandeja' },
  { view: 'tickets-reports', label: 'Reportes' },
  { view: 'tickets-settings', label: 'Configuración' },
]

const CRM_SECTIONS: Array<{ view: View; label: string }> = [
  { view: 'crm-pipeline', label: 'Embudo' },
  { view: 'crm-accounts', label: 'Cuentas' },
  { view: 'crm-contacts', label: 'Contactos' },
  { view: 'crm-leads', label: 'Leads' },
]

const PROJECT_TONES = ['clay', 'steel', 'moss'] as const

export function Sidebar({
  view,
  onNavigate,
  theme,
  onToggleTheme,
  open,
  onClose,
  onCreateProject,
  onOpenArchived,
  onChangePassword,
  onSecurity,
  onWorkspaceSettings,
  onNotificationPreferences,
  onOpenManual,
}: {
  view: View
  onNavigate: (view: View) => void
  theme: Theme
  onToggleTheme: () => void
  open: boolean
  onClose: () => void
  onCreateProject: () => void
  onOpenArchived: () => void
  onChangePassword: () => void
  onSecurity: () => void
  onWorkspaceSettings: () => void
  onNotificationPreferences: () => void
  onOpenManual: () => void
}) {
  const { data, actions, signOut } = useWorkspace()
  const notify = useToast()
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [newWorkspace, setNewWorkspace] = useState('')
  const [version, setVersion] = useState('')
  const [chatUnread, setChatUnread] = useState(0)
  const [workOpen, setWorkOpen] = useState(true)
  const [planningOpen, setPlanningOpen] = useState(view === 'timeline' || view === 'planning-workload' || view === 'planning-compliance' || view === 'planning-calendar' || view === 'planning-print')
  const [ticketsOpen, setTicketsOpen] = useState(view === 'tickets' || view === 'tickets-reports' || view === 'tickets-settings')
  const [crmOpen, setCrmOpen] = useState(view.startsWith('crm-'))
  const currentUser = data.members.find((member) => member.id === data.currentUserId)
  const project = projectById(data, data.currentProjectId)
  const inWork = WORK_VIEWS.includes(view)
  const inCrm = view.startsWith('crm-')
  const inPlanning = view === 'timeline' || view === 'planning-workload' || view === 'planning-compliance' || view === 'planning-calendar' || view === 'planning-print'
  const inTickets = view === 'tickets' || view === 'tickets-reports' || view === 'tickets-settings'
  const canSeeCrm = Boolean(data.user.crmRole && data.user.crmRole !== 'ninguno')
  useEffect(() => {
    setPlanningOpen(inPlanning)
  }, [inPlanning])
  useEffect(() => {
    setTicketsOpen(inTickets)
  }, [inTickets])
  useEffect(() => {
    if (inCrm) setCrmOpen(true)
  }, [inCrm])
  useEffect(() => {
    void api.version().then((result) => setVersion(result.version)).catch(() => undefined)
  }, [])

  useEffect(() => {
    const load = () => {
      void api.chatUnread().then((result) => setChatUnread(result.total)).catch(() => undefined)
    }
    load()
    const timer = window.setInterval(load, 15000)
    window.addEventListener('tum-chat-read', load)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('tum-chat-read', load)
    }
  }, [])

  const workspaceInitials = data.workspace.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')

  return (
    <aside className={`sidebar ${open ? 'sidebar--open' : ''}`} aria-label="Navegación principal">
      <div className="sidebar__brand">
        <Logo />
        <span className="wordmark">Tum</span>
      </div>

      <div className="workspace">
        <span className="workspace__badge" aria-hidden="true">
          {workspaceInitials}
        </span>
        <span className="workspace__text">
          <span className="workspace__name">{data.workspace.name}</span>
          <span className="workspace__meta">Espacio de trabajo</span>
        </span>
        <button
          type="button"
          className="workspace__switch"
          aria-label="Cambiar espacio de trabajo"
          aria-expanded={workspaceOpen}
          onClick={() => setWorkspaceOpen((value) => !value)}
        >
          <ChevronsUpDown size={14} strokeWidth={1.9} />
        </button>
      </div>
      {workspaceOpen && (
        <div className="workspace-menu">
          {data.workspaces.map((workspace) => (
            <button
              type="button"
              key={workspace.id}
              className={`workspace-menu__item ${workspace.id === data.workspace.id ? 'workspace-menu__item--active' : ''}`}
              onClick={() => {
                if (workspace.id === data.workspace.id) return setWorkspaceOpen(false)
                void actions.switchWorkspace(workspace.id).then((ok) => {
                  if (!ok) notify('No se pudo cambiar de espacio')
                  setWorkspaceOpen(false)
                })
              }}
            >
              {workspace.name}
            </button>
          ))}
          <div className="workspace-menu__create">
            <input
              className="input"
              value={newWorkspace}
              onChange={(event) => setNewWorkspace(event.target.value)}
              placeholder="Nuevo espacio"
              aria-label="Nombre del nuevo espacio"
            />
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                if (!newWorkspace.trim()) {
                  notify('Escribe un nombre para el espacio')
                  return
                }
                void actions.createWorkspace(newWorkspace.trim()).then((ok) => {
                  if (ok) {
                    setNewWorkspace('')
                    setWorkspaceOpen(false)
                  } else notify('No se pudo crear el espacio')
                })
              }}
            >
              Crear
            </button>
          </div>
          <button
            type="button"
            className="workspace-menu__item workspace-menu__settings"
            onClick={() => {
              setWorkspaceOpen(false)
              onWorkspaceSettings()
            }}
          >
            <Settings2 size={13} strokeWidth={1.8} aria-hidden="true" />
            Ajustes del espacio
          </button>
        </div>
      )}

      <nav className="nav">
        {NAV.map((item) => {
          const Icon = item.icon
          const active = item.view === view
          return (
            <Fragment key={item.view}>
              {item.view === 'board' && (
                <div className="nav-group">
                  <button
                    type="button"
                    className={`nav__item nav__item--group ${inWork ? 'nav__item--inSection' : ''}`}
                    aria-expanded={workOpen}
                    aria-controls="work-subnav"
                    onClick={() => setWorkOpen((value) => !value)}
                  >
                    <ListTodo size={16} strokeWidth={1.8} aria-hidden="true" />
                    <span>Trabajo</span>
                    <ChevronDown className={`nav__chevron ${workOpen ? 'nav__chevron--open' : ''}`} size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                  {workOpen && (
                    <div className="nav__sub" id="work-subnav">
                      {WORK_SECTIONS.map((section) => {
                        const current = section.view === view
                        return (
                          <button
                            key={section.view}
                            type="button"
                            className={`nav__subitem ${current ? 'nav__subitem--active' : ''}`}
                            aria-current={current ? 'page' : undefined}
                            onClick={() => {
                              onNavigate(section.view)
                              onClose()
                            }}
                          >
                            {section.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
              {item.view === 'chat' && (
                <div className="nav-group">
                  <button
                    type="button"
                    className={`nav__item nav__item--group ${inPlanning ? 'nav__item--inSection' : ''}`}
                    aria-expanded={planningOpen}
                    aria-controls="planning-subnav"
                    onClick={() => {
                      if (inPlanning && view === 'timeline' && planningOpen) {
                        setPlanningOpen(false)
                        return
                      }
                      setPlanningOpen(true)
                      if (!inPlanning || view !== 'timeline') onNavigate('timeline')
                    }}
                  >
                    <CalendarRange size={16} strokeWidth={1.8} aria-hidden="true" />
                    <span>Planificación</span>
                    <ChevronDown className={`nav__chevron ${planningOpen ? 'nav__chevron--open' : ''}`} size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                  {planningOpen && (
                    <div className="nav__sub" id="planning-subnav">
                      {PLANNING_SECTIONS.map((section) => {
                        const current = section.view === view
                        return (
                          <button
                            key={section.view}
                            type="button"
                            className={`nav__subitem ${current ? 'nav__subitem--active' : ''}`}
                            aria-current={current ? 'page' : undefined}
                            onClick={() => {
                              onNavigate(section.view)
                              onClose()
                            }}
                          >
                            {section.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
              {item.view === 'reports' && (
                <>
                  <div className="nav-group">
                    <button
                      type="button"
                      className={`nav__item nav__item--group ${inTickets ? 'nav__item--inSection' : ''}`}
                      aria-expanded={ticketsOpen}
                      aria-controls="tickets-subnav"
                      onClick={() => {
                        if (inTickets && view === 'tickets' && ticketsOpen) {
                          setTicketsOpen(false)
                          return
                        }
                        setTicketsOpen(true)
                        if (!inTickets || view !== 'tickets') onNavigate('tickets')
                      }}
                    >
                      <Ticket size={16} strokeWidth={1.8} aria-hidden="true" />
                      <span>Tickets</span>
                      <ChevronDown className={`nav__chevron ${ticketsOpen ? 'nav__chevron--open' : ''}`} size={14} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                    {ticketsOpen && (
                      <div className="nav__sub" id="tickets-subnav">
                        {TICKET_SECTIONS.map((section) => {
                          const current = section.view === view
                          return (
                            <button
                              key={section.view}
                              type="button"
                              className={`nav__subitem ${current ? 'nav__subitem--active' : ''}`}
                              aria-current={current ? 'page' : undefined}
                              onClick={() => {
                                onNavigate(section.view)
                                onClose()
                              }}
                            >
                              {section.label}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                  {canSeeCrm && (
                    <div className="nav-group">
                  <button
                    type="button"
                    className={`nav__item nav__item--group ${inCrm ? 'nav__item--inSection' : ''}`}
                    aria-expanded={crmOpen}
                    aria-controls="crm-subnav"
                    onClick={() => setCrmOpen((value) => !value)}
                  >
                    <Briefcase size={16} strokeWidth={1.8} aria-hidden="true" />
                    <span>CRM</span>
                    <ChevronDown className={`nav__chevron ${crmOpen ? 'nav__chevron--open' : ''}`} size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                  {crmOpen && (
                    <div className="nav__sub" id="crm-subnav">
                      {CRM_SECTIONS.map((section) => {
                        const current = section.view === view
                        return (
                          <button
                            key={section.view}
                            type="button"
                            className={`nav__subitem ${current ? 'nav__subitem--active' : ''}`}
                            aria-current={current ? 'page' : undefined}
                            onClick={() => {
                              onNavigate(section.view)
                              onClose()
                            }}
                          >
                            {section.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                    </div>
                  )}
                </>
              )}
              {!WORK_VIEWS.includes(item.view) && (
                <button
                  type="button"
                  className={`nav__item ${active ? 'nav__item--active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    onNavigate(item.view)
                    onClose()
                  }}
                >
                  <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.view === 'chat' && chatUnread > 0 && <span className="nav__badge" aria-hidden="true">{chatUnread}</span>}
                </button>
              )}
            </Fragment>
          )
        })}
      </nav>

      <div className="sidebar__section">
        <div className="section-head">
          <span>Proyectos</span>
          <span className="section-head__actions">
            <span className="section-head__count">{activeProjects(data).length}</span>
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              aria-label="Nuevo proyecto"
              title="Nuevo proyecto"
              onClick={onCreateProject}
            >
              <Plus size={13} strokeWidth={2} />
            </button>
          </span>
        </div>
        <div className="project-list">
          {activeProjects(data).map((item, index) => {
            const active = !inCrm && item.id === project?.id
            const issueCount = data.issues.filter(
              (issue) =>
                issue.projectId === item.id
                && issue.status !== 'done'
                && issue.type !== 'epic'
                && issue.type !== 'subtask',
            ).length
            return (
              <button
                key={item.id}
                type="button"
                className={`project-row ${active ? 'project-row--active' : ''}`}
                aria-current={active ? 'true' : undefined}
                onClick={() => {
                  actions.setProject(item.id)
                  onClose()
                }}
              >
                <span className={`project-dot project-dot--${PROJECT_TONES[index % PROJECT_TONES.length]}`} />
                <span className="project-row__name">{item.name}</span>
                <span className="project-row__count">{issueCount}</span>
              </button>
            )
          })}
        </div>
        {archivedProjects(data).length > 0 && (
          <button type="button" className="sidebar__archive-link" onClick={onOpenArchived}>
            <Archive size={13} strokeWidth={1.8} aria-hidden="true" />
            Archivados
            <span>{archivedProjects(data).length}</span>
          </button>
        )}
      </div>

      <div className="sidebar__foot">
        <div className="user-chip">
          <div className="user-chip__actions">
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenManual}
              aria-label="Manual de usuario"
              title="Manual de usuario"
            >
              <CircleHelp size={15} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onNotificationPreferences}
              aria-label="Preferencias de correo"
              title="Preferencias de correo"
            >
              <Mail size={15} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onChangePassword}
              aria-label="Cambiar contraseña"
              title="Cambiar contraseña"
            >
              <KeyRound size={15} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onSecurity}
              aria-label="Seguridad de la cuenta"
              title="Seguridad de la cuenta"
            >
              <ShieldCheck size={15} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={signOut}
              aria-label="Cerrar sesión"
              title={`Cerrar sesión (${data.currentUserEmail})`}
            >
              <LogOut size={15} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Cambiar al tema oscuro' : 'Cambiar al tema claro'}
              title={theme === 'light' ? 'Tema oscuro' : 'Tema claro'}
            >
              {theme === 'light' ? <Moon size={16} strokeWidth={1.8} /> : <Sun size={16} strokeWidth={1.8} />}
            </button>
          </div>
          <div className="user-chip__identity">
            <Avatar member={currentUser} size="md" />
            <span className="user-chip__text">
              <span className="user-chip__name-row">
                <span className="user-chip__name">{currentUser?.name ?? 'Sin sesión'}</span>
                {version && <span className="user-chip__version">{version === 'dev' ? 'dev' : `v${version.replace(/^v/, '')}`}</span>}
              </span>
              <span className="user-chip__role">{currentUser?.role ?? ''}</span>
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}
