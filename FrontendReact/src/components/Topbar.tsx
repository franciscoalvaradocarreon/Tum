import { Bell, ChevronRight, Menu, Plus, Search, Settings2, Users } from 'lucide-react'
import type { Project, View } from '../types'

const VIEW_LABEL: Record<View, string> = {
  overview: 'Resumen',
  board: 'Tablero',
  backlog: 'Backlog',
  roadmap: 'Roadmap',
  timeline: 'Gantt',
  'planning-workload': 'Carga',
  'planning-compliance': 'Cumplimiento',
  'planning-calendar': 'Calendario',
  'planning-print': 'Vista imprimible',
  chat: 'Chat',
  tickets: 'Tickets · Bandeja',
  'tickets-reports': 'Tickets · Reportes',
  'tickets-settings': 'Tickets · Configuración',
  'crm-pipeline': 'Embudo',
  'crm-accounts': 'Cuentas',
  'crm-contacts': 'Contactos',
  'crm-leads': 'Leads',
  reports: 'Informes',
}

export function Topbar({
  project,
  view,
  onSearch,
  onCreate,
  onMenu,
  onMembers,
  onProjectSettings,
  onNotifications,
  unreadCount,
  canCreate,
  canManage,
  workspaceName,
}: {
  project?: Project
  workspaceName?: string
  view: View
  onSearch: () => void
  onCreate: () => void
  onMenu: () => void
  onMembers: () => void
  onProjectSettings: () => void
  onNotifications: () => void
  unreadCount: number
  canCreate: boolean
  canManage: boolean
}) {
  return (
    <header className="topbar">
      <button type="button" className="icon-btn topbar__menu" onClick={onMenu} aria-label="Abrir navegación">
        <Menu size={18} strokeWidth={1.8} />
      </button>

      <nav className="crumbs" aria-label="Ubicación">
        <span className="crumbs__project">{project?.name ?? workspaceName ?? 'CRM'}</span>
        <ChevronRight size={13} strokeWidth={1.8} aria-hidden="true" className="crumbs__sep" />
        <span className="crumbs__view">{VIEW_LABEL[view]}</span>
      </nav>

      <div className="topbar__actions">
        <button
          type="button"
          className="icon-btn topbar__notifications"
          onClick={onNotifications}
          aria-label="Notificaciones"
          title="Notificaciones"
        >
          <Bell size={16} strokeWidth={1.8} />
          {unreadCount > 0 && <span className="topbar__badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
        </button>
        {project && canManage && (
          <button
            type="button"
            className="icon-btn"
            onClick={onProjectSettings}
            aria-label="Ajustes del proyecto"
            title="Ajustes del proyecto"
          >
            <Settings2 size={16} strokeWidth={1.8} />
          </button>
        )}
        {project && (
          <button
            type="button"
            className="icon-btn topbar__members"
            onClick={onMembers}
            aria-label="Miembros del proyecto"
            title="Miembros del proyecto"
          >
            <Users size={16} strokeWidth={1.8} />
          </button>
        )}
        {project && (
          <button type="button" className="search-trigger" onClick={onSearch} aria-label="Buscar">
            <Search size={15} strokeWidth={1.8} aria-hidden="true" />
            <span className="search-trigger__label">Buscar</span>
            <kbd className="kbd">Ctrl K</kbd>
          </button>
        )}
        {project && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={onCreate}
            aria-label="Nueva tarea"
            disabled={!canCreate}
            title={canCreate ? 'Nueva tarea' : 'No tienes permiso de edición en este proyecto'}
          >
            <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
            <span className="btn__label">Nueva tarea</span>
          </button>
        )}
      </div>
    </header>
  )
}
