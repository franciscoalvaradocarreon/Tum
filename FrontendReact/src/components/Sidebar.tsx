import { Archive, ChartNoAxesColumn, Columns3, KeyRound, LayoutGrid, ListTodo, LogOut, Mail, Map, Moon, Plus, Sun } from 'lucide-react'
import type { Theme, View } from '../types'
import { activeProjects, archivedProjects } from '../lib/selectors'
import { useWorkspace } from '../store/store'
import { projectById } from '../lib/selectors'
import { Avatar } from './ui'
import { Logo } from './Logo'

const NAV: Array<{ view: View; label: string; icon: typeof LayoutGrid }> = [
  { view: 'overview', label: 'Resumen', icon: LayoutGrid },
  { view: 'board', label: 'Tablero', icon: Columns3 },
  { view: 'backlog', label: 'Backlog', icon: ListTodo },
  { view: 'roadmap', label: 'Roadmap', icon: Map },
  { view: 'reports', label: 'Informes', icon: ChartNoAxesColumn },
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
  onNotificationPreferences,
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
  onNotificationPreferences: () => void
}) {
  const { data, actions, signOut } = useWorkspace()
  const currentUser = data.members.find((member) => member.id === data.currentUserId)
  const project = projectById(data, data.currentProjectId)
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
      </div>

      <nav className="nav">
        {NAV.map((item) => {
          const Icon = item.icon
          const active = item.view === view
          return (
            <button
              key={item.view}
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
            </button>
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
            const active = item.id === project.id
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
          <Avatar member={currentUser} size="md" />
          <span className="user-chip__text">
            <span className="user-chip__name">{currentUser?.name ?? 'Sin sesión'}</span>
            <span className="user-chip__role">{currentUser?.role ?? ''}</span>
          </span>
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
      </div>
    </aside>
  )
}
