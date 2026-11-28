import {
  ArrowRight,
  ChartNoAxesColumn,
  Columns3,
  CornerDownLeft,
  LayoutGrid,
  ListTodo,
  Map,
  Plus,
  Search,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { View } from '../types'
import { STATUS_META } from '../types'
import { useWorkspace } from '../store/store'
import { projectById } from '../lib/selectors'
import { StatusDot, TypeIcon } from './ui'

const VIEW_ACTIONS: Array<{ view: View; label: string; icon: typeof LayoutGrid }> = [
  { view: 'overview', label: 'Ir al resumen', icon: LayoutGrid },
  { view: 'board', label: 'Ir al tablero', icon: Columns3 },
  { view: 'backlog', label: 'Ir al backlog', icon: ListTodo },
  { view: 'roadmap', label: 'Ir al roadmap', icon: Map },
  { view: 'reports', label: 'Ir a informes', icon: ChartNoAxesColumn },
]

export function CommandPalette({
  onClose,
  onOpenIssue,
  onNavigate,
  onCreate,
  canCreate,
}: {
  onClose: () => void
  onOpenIssue: (key: string) => void
  onNavigate: (view: View) => void
  onCreate: () => void
  canCreate: boolean
}) {
  const { data } = useWorkspace()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    inputRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  const issues = useMemo(() => {
    const term = query.trim().toLowerCase()
    const sorted = [...data.issues].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    if (!term) return sorted.slice(0, 6)
    return sorted
      .filter(
        (issue) =>
          issue.key.toLowerCase().includes(term) ||
          issue.title.toLowerCase().includes(term) ||
          issue.labels.some((label) => label.includes(term)),
      )
      .slice(0, 7)
  }, [data.issues, query])

  const actions = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (term) return VIEW_ACTIONS
    return canCreate ? [...VIEW_ACTIONS, { view: 'create' as const, label: 'Crear una tarea', icon: Plus }] : VIEW_ACTIONS
  }, [query, canCreate])

  const total = issues.length + actions.length
  const current = Math.min(active, Math.max(0, total - 1))

  useEffect(() => {
    setActive(0)
  }, [query])

  function choose(index: number) {
    if (index < issues.length) {
      const issue = issues[index]
      if (issue) {
        onOpenIssue(issue.key)
        onClose()
      }
      return
    }
    const action = actions[index - issues.length]
    if (!action) return
    onClose()
    if (action.view === 'create') onCreate()
    else onNavigate(action.view)
  }

  return (
    <div
      className="overlay overlay--top"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="palette" role="dialog" aria-modal="true" aria-label="Buscar en el espacio">
        <div className="palette__input">
          <Search size={17} strokeWidth={1.8} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar tareas, etiquetas o ir a una vista"
            aria-label="Buscar"
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActive((total ? current + 1 : 0) % Math.max(1, total))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((total ? current - 1 + total : 0) % Math.max(1, total))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                choose(current)
              }
            }}
          />
          <kbd className="kbd">Esc</kbd>
        </div>

        <div className="palette__results">
          {issues.length > 0 && (
            <>
              <p className="palette__group">{query.trim() ? 'Tareas' : 'Actualizado hace poco'}</p>
              {issues.map((issue, index) => {
                const project = projectById(data, issue.projectId)
                return (
                  <button
                    key={issue.id}
                    type="button"
                    className={`palette__item ${current === index ? 'palette__item--active' : ''}`}
                    onMouseMove={() => setActive(index)}
                    onClick={() => choose(index)}
                  >
                    <TypeIcon type={issue.type} />
                    <span className="palette__key">{issue.key}</span>
                    <span className="palette__title">{issue.title}</span>
                    <span className="palette__project">{project.name}</span>
                    <StatusDot status={issue.status} />
                    <span className="sr-only">{STATUS_META[issue.status].label}</span>
                  </button>
                )
              })}
            </>
          )}

          {actions.length > 0 && (
            <>
              <p className="palette__group">Acciones</p>
              {actions.map((action, index) => {
                const Icon = action.icon
                const itemIndex = issues.length + index
                return (
                  <button
                    key={action.label}
                    type="button"
                    className={`palette__item ${current === itemIndex ? 'palette__item--active' : ''}`}
                    onMouseMove={() => setActive(itemIndex)}
                    onClick={() => choose(itemIndex)}
                  >
                    <Icon size={15} strokeWidth={1.8} aria-hidden="true" className="palette__icon" />
                    <span className="palette__title">{action.label}</span>
                    <ArrowRight size={13} strokeWidth={1.8} aria-hidden="true" className="palette__arrow" />
                  </button>
                )
              })}
            </>
          )}

          {issues.length === 0 && query.trim() && (
            <p className="palette__empty">Sin tareas para “{query.trim()}”. Prueba con una clave o una etiqueta.</p>
          )}
        </div>

        <footer className="palette__foot">
          <span>
            <kbd className="kbd">↑</kbd>
            <kbd className="kbd">↓</kbd> navegar
          </span>
          <span>
            <kbd className="kbd">
              <CornerDownLeft size={10} strokeWidth={2} aria-hidden="true" />
            </kbd>{' '}
            abrir
          </span>
          <span>
            <kbd className="kbd">Esc</kbd> cerrar
          </span>
          <span className="palette__foot-spacer" />
          {data.issues.length} tareas en el espacio
        </footer>
      </div>
    </div>
  )
}
