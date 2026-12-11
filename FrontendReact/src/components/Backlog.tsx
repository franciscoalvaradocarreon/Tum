import { Copy, Download, GripVertical, LockKeyhole, MoveDown, MoveUp, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useEffect } from 'react'
import type { Issue, IssueType, Priority, Project, SavedFilter } from '../types'
import { PRIORITY_META, TYPE_META, isCompletedStatus } from '../types'
import { useWorkspace } from '../store/store'
import { api } from '../lib/api'
import { matchesJql } from '../lib/jql'
import {
  activeSprint,
  canEditProject,
  epics,
  memberById,
  openBlockers,
  projectSprints,
  sprintTotals,
  sumPoints,
  workItems,
} from '../lib/selectors'
import { formatRange, daysRemaining } from '../lib/date'
import { Avatar, Points, PriorityIcon, SelectMenu, TypeIcon, useToast } from './ui'

export function Backlog({
  project,
  onOpenIssue,
  onCreateIssue,
  onCreateEpic,
  onGoToBoard,
}: {
  project: Project
  onOpenIssue: (key: string) => void
  onCreateIssue: (sprintId: string | null) => void
  onCreateEpic: () => void
  onGoToBoard: () => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const canEdit = canEditProject(project)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const [confirmSprintDelete, setConfirmSprintDelete] = useState<string | null>(null)
  const [editingSprint, setEditingSprint] = useState<string | null>(null)
  const [themeDraft, setThemeDraft] = useState('')
  const [csvBusy, setCsvBusy] = useState(false)
  const csvInput = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([])
  const [selectedFilter, setSelectedFilter] = useState('none')
  const [filterName, setFilterName] = useState('')
  const [showFilterName, setShowFilterName] = useState(false)
  const active = activeSprint(data, project.id)
  const sprints = projectSprints(data, project.id)
  useEffect(() => {
    api.savedFilters(project.id).then(setSavedFilters).catch(() => setSavedFilters([]))
  }, [project.id])
  const futureSprints = sprints.filter((sprint) => sprint.state === 'future')
  const backlogIssues = data.issues.filter(
    (issue) =>
      issue.projectId === project.id
      && issue.sprintId === null
      && issue.status !== 'done'
      && issue.type !== 'epic'
      && issue.type !== 'subtask'
      && matchesJql(issue, query, project, data),
  )
  const projectEpics = epics(data, project.id)
  const openIssues = workItems(data, project.id).filter((issue) => issue.status !== 'done')
  const totals = active ? sprintTotals(data, active.id) : null
  const remaining = active ? daysRemaining(active.end) : 0

  const groups = useMemo(
    () => [
      ...futureSprints.map((sprint) => ({
        key: sprint.id,
        sprint,
        issues: data.issues.filter(
          (issue) =>
            issue.sprintId === sprint.id
            && issue.type !== 'epic'
            && issue.type !== 'subtask'
            && matchesJql(issue, query, project, data),
        ),
      })),
      { key: 'backlog', sprint: null, issues: backlogIssues },
    ],
    [futureSprints, data.issues, backlogIssues, query, project, data],
  )

  async function drop(sprintId: string | null, issueId: string) {
    if (!issueId || !canEdit) return
    setDragOver(null)
    await actions.moveIssue(issueId, sprintId)
  }

  async function moveRank(issue: Issue, groupIssues: Issue[], direction: -1 | 1) {
    const sorted = [...groupIssues].sort((left, right) => left.rank - right.rank)
    const index = sorted.findIndex((item) => item.id === issue.id)
    if (index < 0) return
    let beforeId: string | null = null
    if (direction < 0) {
      if (index === 0) return
      beforeId = sorted[index - 1].id
    } else {
      const afterNext = sorted[index + 2]
      if (!afterNext) return
      beforeId = afterNext.id
    }
    await actions.rankIssue(issue.id, beforeId)
  }

  async function createSprint() {
    if (await actions.createSprint(project.id)) notify('Sprint creado')
  }

  async function exportCsv() {
    if (csvBusy) return
    setCsvBusy(true)
    try {
      await api.exportIssuesCsv(project.id)
      notify('CSV exportado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo exportar')
    } finally {
      setCsvBusy(false)
    }
  }

  async function importCsv(file: File) {
    if (csvBusy) return
    setCsvBusy(true)
    try {
      const result = await api.importIssuesCsv(project.id, file)
      await actions.refresh()
      notify(result.errors.length ? `${result.imported} importadas, ${result.errors.length} con error` : `${result.imported} tareas importadas`)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo importar')
    } finally {
      setCsvBusy(false)
    }
  }

  async function saveFilter() {
    if (!filterName.trim() || !query.trim()) return
    try {
      const saved = await api.createSavedFilter(project.id, filterName.trim(), query.trim())
      setSavedFilters((current) => [saved, ...current])
      setSelectedFilter(saved.id)
      setFilterName('')
      setShowFilterName(false)
      notify('Filtro compartido guardado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo guardar el filtro')
    }
  }

  async function deleteFilter() {
    if (selectedFilter === 'none') return
    try {
      await api.deleteSavedFilter(project.id, selectedFilter)
      setSavedFilters((current) => current.filter((filter) => filter.id !== selectedFilter))
      setSelectedFilter('none')
      setQuery('')
      notify('Filtro eliminado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo eliminar el filtro')
    }
  }

  async function startSprint(sprintId: string, name: string) {
    if (await actions.startSprint(sprintId)) notify(`${name} en curso`)
  }

  async function deleteSprint(sprintId: string, name: string) {
    if (await actions.deleteSprint(sprintId)) {
      setConfirmSprintDelete(null)
      notify(`${name} eliminado`)
    }
  }

  async function saveSprintTheme(sprintId: string, name: string) {
    if (await actions.updateSprintTheme(sprintId, themeDraft.trim())) {
      setEditingSprint(null)
      notify(`${name} actualizado`)
    }
  }

  const selectedIssues = data.issues.filter((issue) => selectedIds.has(issue.id))

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function clearSelection() {
    setSelectedIds(new Set())
    setConfirmBulkDelete(false)
  }

  async function bulkMove(sprintId: string) {
    if (bulkBusy || selectedIds.size === 0) return
    setBulkBusy(true)
    for (const issue of selectedIssues) {
      await actions.moveIssue(issue.id, sprintId === 'backlog' ? null : sprintId)
    }
    setBulkBusy(false)
    clearSelection()
    notify(`${selectedIssues.length} tareas movidas`)
  }

  async function bulkPriority(priority: Priority) {
    if (bulkBusy || selectedIds.size === 0) return
    setBulkBusy(true)
    for (const issue of selectedIssues) {
      await actions.updateIssue(issue, { priority })
    }
    setBulkBusy(false)
    clearSelection()
    notify(`${selectedIssues.length} prioridades actualizadas`)
  }

  async function bulkAssignee(assigneeId: string) {
    if (bulkBusy || selectedIds.size === 0) return
    setBulkBusy(true)
    for (const issue of selectedIssues) {
      await actions.updateIssue(issue, { assigneeId: assigneeId === 'none' ? null : assigneeId })
    }
    setBulkBusy(false)
    clearSelection()
    notify(`${selectedIssues.length} responsables actualizados`)
  }

  async function bulkType(type: IssueType) {
    if (bulkBusy || selectedIds.size === 0) return
    setBulkBusy(true)
    for (const issue of selectedIssues) {
      await actions.updateIssue(issue, { type })
    }
    setBulkBusy(false)
    clearSelection()
    notify(`${selectedIssues.length} tipos actualizados`)
  }

  async function bulkPoints(points: number) {
    if (bulkBusy || selectedIds.size === 0) return
    setBulkBusy(true)
    for (const issue of selectedIssues) {
      await actions.updateIssue(issue, { points })
    }
    setBulkBusy(false)
    clearSelection()
    notify(`${selectedIssues.length} estimaciones actualizadas`)
  }

  async function bulkClone() {
    if (bulkBusy || selectedIds.size === 0) return
    setBulkBusy(true)
    let cloned = 0
    for (const issue of selectedIssues) {
      if (await actions.cloneIssue(issue.id)) cloned += 1
    }
    setBulkBusy(false)
    clearSelection()
    notify(`${cloned} tareas clonadas`)
  }

  async function bulkDelete() {
    if (bulkBusy || selectedIds.size === 0) return
    setBulkBusy(true)
    for (const issue of selectedIssues) {
      await actions.deleteIssue(issue.id)
    }
    setBulkBusy(false)
    const removed = selectedIssues.length
    clearSelection()
    notify(`${removed} tareas eliminadas`)
  }

  function renderRow(issue: Issue, groupIssues: Issue[]) {
    const member = memberById(data, issue.assigneeId)
    return (
      <div
        key={issue.id}
        className={`backlog-row ${selectedIds.has(issue.id) ? 'backlog-row--selected' : ''}`}
        role="button"
        tabIndex={0}
        aria-selected={selectedIds.has(issue.id)}
        draggable={canEdit}
        onDragStart={(event) => {
          if (!canEdit) return
          event.dataTransfer.setData('text/plain', issue.id)
          event.dataTransfer.effectAllowed = 'move'
        }}
        onClick={() => onOpenIssue(issue.key)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onOpenIssue(issue.key)
          }
        }}
      >
        {canEdit && (
          <input
            type="checkbox"
            className="backlog-check"
            checked={selectedIds.has(issue.id)}
            aria-label={`Seleccionar ${issue.key}`}
            onClick={(event) => event.stopPropagation()}
            onChange={() => toggleSelected(issue.id)}
          />
        )}
        <span className="backlog-row__grip" aria-hidden="true">
          <GripVertical size={14} strokeWidth={1.6} />
        </span>
        <TypeIcon type={issue.type} />
        <span className="backlog-row__key">{issue.key}</span>
        <span className="backlog-row__title">{issue.title}</span>
        <span className="backlog-row__labels">
          {issue.labels.slice(0, 2).map((label) => (
            <span className="label" key={label}>
              {label}
            </span>
          ))}
        </span>
        <span className="backlog-row__ends">
        <PriorityIcon priority={issue.priority} />
        {openBlockers(data, issue.id).length > 0 && (
          <span className="backlog-row__blocked" title={`Bloqueada por ${openBlockers(data, issue.id).map((item) => item.key).join(', ')}`}>
            <LockKeyhole size={11} strokeWidth={1.9} aria-hidden="true" />
          </span>
        )}
        {canEdit && (
          <span className="backlog-row__rank">
            <button
              type="button"
              className="backlog-rank-action"
              aria-label={`Subir ${issue.key}`}
              title="Subir una posición"
              onClick={(event) => {
                event.stopPropagation()
                void moveRank(issue, groupIssues, -1)
              }}
            >
              <MoveUp size={12} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="backlog-rank-action"
              aria-label={`Bajar ${issue.key}`}
              title="Bajar una posición"
              onClick={(event) => {
                event.stopPropagation()
                void moveRank(issue, groupIssues, 1)
              }}
            >
              <MoveDown size={12} strokeWidth={2} />
            </button>
          </span>
        )}
        <Points value={issue.points} />
        <Avatar member={member} size="sm" />
        </span>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <p className="kicker">
              {project.name} <span className="kicker__sep">/</span> Planificación
            </p>
            <h1>Backlog</h1>
            <p className="page-head__sub">
              {openIssues.length} tareas abiertas en el proyecto <span aria-hidden="true">·</span>{' '}
              {sumPoints(openIssues)} pts
            </p>
          </div>
          {canEdit && (
            <div className="page-head__actions">
              <button type="button" className="btn btn--quiet" disabled={csvBusy} onClick={() => void exportCsv()}>
                <Download size={14} strokeWidth={2} aria-hidden="true" />
                Exportar CSV
              </button>
              <input
                ref={csvInput}
                type="file"
                accept=".csv,text/csv"
                className="visually-hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void importCsv(file)
                }}
              />
              <button type="button" className="btn btn--quiet" disabled={csvBusy} onClick={() => csvInput.current?.click()}>
                <Upload size={14} strokeWidth={2} aria-hidden="true" />
                Importar CSV
              </button>
              <button type="button" className="btn btn--quiet" onClick={onCreateEpic}>
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
                Nueva épica
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  void createSprint()
                }}
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                Crear sprint
              </button>
            </div>
          )}
        </div>

        <div className="filter-bar">
          <input
            className="input filter-bar__query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="status:done  priority:high  label:api  texto libre"
            aria-label="Filtro JQL"
          />
          <SelectMenu
            ariaLabel="Filtros compartidos"
            value={selectedFilter}
            options={[
              { value: 'none', label: 'Filtros guardados…' },
              ...savedFilters.map((filter) => ({ value: filter.id, label: filter.name })),
            ]}
            onChange={(value) => {
              setSelectedFilter(value)
              const saved = savedFilters.find((filter) => filter.id === value)
              if (saved) setQuery(saved.query)
            }}
          />
          {selectedFilter !== 'none' && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => void deleteFilter()}>
              Borrar
            </button>
          )}
          <button type="button" className="btn btn--quiet btn--sm" onClick={() => setShowFilterName((value) => !value)}>
            Guardar filtro
          </button>
          {showFilterName && (
            <span className="filter-bar__save">
              <input
                className="input"
                value={filterName}
                onChange={(event) => setFilterName(event.target.value)}
                placeholder="Nombre del filtro"
                aria-label="Nombre del filtro"
              />
              <button type="button" className="btn btn--primary btn--sm" disabled={!filterName.trim() || !query.trim()} onClick={() => void saveFilter()}>
                Guardar
              </button>
            </span>
          )}
        </div>

        {canEdit && selectedIds.size > 0 && (
          <div className="bulk-bar" role="region" aria-label="Acciones masivas">
            <span className="bulk-bar__count">
              <strong>{selectedIds.size}</strong> seleccionadas
            </span>
            <div className="bulk-bar__actions">
              <SelectMenu
                ariaLabel="Mover seleccionadas a un sprint"
                value="none"
                options={[
                  { value: 'none', label: 'Mover a…' },
                  { value: 'backlog', label: 'Backlog' },
                  ...sprints
                    .filter((sprint) => sprint.state !== 'closed')
                    .map((sprint) => ({ value: sprint.id, label: sprint.name })),
                ]}
                onChange={(value) => {
                  if (value !== 'none') void bulkMove(value)
                }}
              />
              <SelectMenu
                ariaLabel="Cambiar prioridad de las seleccionadas"
                value="none"
                options={[
                  { value: 'none', label: 'Prioridad…' },
                  ...(Object.keys(PRIORITY_META) as Priority[]).map((priority) => ({
                    value: priority,
                    label: PRIORITY_META[priority].label,
                  })),
                ]}
                onChange={(value) => {
                  if (value !== 'none') void bulkPriority(value as Priority)
                }}
              />
              <SelectMenu
                ariaLabel="Asignar las seleccionadas"
                value="placeholder"
                options={[
                  { value: 'placeholder', label: 'Asignar…' },
                  { value: 'none', label: 'Sin asignar' },
                  ...data.members
                    .filter((member) => project.members.some((membership) => membership.userId === member.id))
                    .map((member) => ({ value: member.id, label: member.name })),
                ]}
                onChange={(value) => {
                  if (value !== 'placeholder') void bulkAssignee(value)
                }}
              />
              <SelectMenu
                ariaLabel="Cambiar tipo de las seleccionadas"
                value="none"
                options={[
                  { value: 'none', label: 'Tipo…' },
                  ...(Object.keys(TYPE_META) as IssueType[]).map((type) => ({
                    value: type,
                    label: TYPE_META[type].label,
                  })),
                ]}
                onChange={(value) => {
                  if (value !== 'none') void bulkType(value as IssueType)
                }}
              />
              <SelectMenu
                ariaLabel="Cambiar puntos de las seleccionadas"
                value="none"
                options={[
                  { value: 'none', label: 'Puntos…' },
                  ...[1, 2, 3, 5, 8, 13].map((points) => ({ value: String(points), label: `${points} pts` })),
                ]}
                onChange={(value) => {
                  if (value !== 'none') void bulkPoints(Number(value))
                }}
              />
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                disabled={bulkBusy}
                onClick={() => void bulkClone()}
              >
                <Copy size={13} strokeWidth={1.9} aria-hidden="true" />
                Clonar
              </button>
              {confirmBulkDelete ? (
                <span className="bulk-bar__confirm">
                  <span>¿Eliminar {selectedIds.size}?</span>
                  <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmBulkDelete(false)}>
                    Cancelar
                  </button>
                  <button type="button" className="btn btn--primary btn--sm" disabled={bulkBusy} onClick={() => void bulkDelete()}>
                    Eliminar
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkDelete(true)}
                >
                  <Trash2 size={13} strokeWidth={1.9} aria-hidden="true" />
                  Eliminar
                </button>
              )}
            </div>
            <button
              type="button"
              className="icon-btn icon-btn--sm bulk-bar__close"
              aria-label="Limpiar selección"
              onClick={clearSelection}
            >
              <X size={13} strokeWidth={2} />
            </button>
          </div>
        )}

        {projectEpics.length > 0 && (
          <section className="epics-strip" aria-label="Épicas del proyecto">
            <div className="epics-strip__head">
              <span>Épicas</span>
              <span className="epics-strip__count">{projectEpics.length}</span>
            </div>
            <div className="epics-strip__list">
              {projectEpics.map((epic) => {
                const children = data.issues.filter((issue) => issue.epicId === epic.id)
                const done = children.filter((issue) => isCompletedStatus(issue.status)).length
                return (
                  <button
                    key={epic.id}
                    type="button"
                    className="epic-row"
                    onClick={() => onOpenIssue(epic.key)}
                  >
                    <TypeIcon type="epic" />
                    <span className="epic-row__key">{epic.key}</span>
                    <span className="epic-row__title">{epic.title}</span>
                    <span className="epic-row__progress">
                      {done}/{children.length}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {active && totals && (
          <section className="backlog-active" aria-label={`${active.name} en curso`}>
            <div className="backlog-active__main">
              <p className="kicker">
                En curso <span className="kicker__sep">/</span> {formatRange(active.start, active.end)}
              </p>
              <h2>
                {active.name} <span className="backlog-active__theme">{active.theme}</span>
              </h2>
              <div className="backlog-active__meta">
                <span>
                  {totals.doneCount} / {totals.total} tareas
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {totals.donePoints} / {totals.points} pts
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {remaining === 0 ? 'Último día' : remaining === 1 ? 'Queda 1 día' : `Quedan ${remaining} días`}
                </span>
              </div>
            </div>
            <button type="button" className="btn btn--quiet" onClick={onGoToBoard}>
              Ir al tablero
            </button>
          </section>
        )}

        <div className="sprint-groups">
          {groups.map((group) => {
            const isOver = dragOver === group.key
            const points = sumPoints(group.issues)
            return (
              <section
                key={group.key}
                className={`sprint-group ${isOver ? 'sprint-group--over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault()
                  event.dataTransfer.dropEffect = 'move'
                  if (dragOver !== group.key) setDragOver(group.key)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(null)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  if (!canEdit) return
                  void drop(group.sprint?.id ?? null, event.dataTransfer.getData('text/plain'))
                }}
              >
                <header className="sprint-group__head">
                  <div className="sprint-group__identity">
                    {group.sprint ? (
                      <>
                        <span className="sprint-group__name">{group.sprint.name}</span>
                        <span className="sprint-group__dates">
                          {formatRange(group.sprint.start, group.sprint.end)}
                        </span>
                        <span className="sprint-group__state">Próximo</span>
                        {editingSprint === group.sprint.id ? (
                          <span className="sprint-group__theme-edit">
                            <input
                              className="input input--sm"
                              value={themeDraft}
                              onChange={(event) => setThemeDraft(event.target.value)}
                              aria-label={`Descripción de ${group.sprint.name}`}
                              autoFocus
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') void saveSprintTheme(group.sprint!.id, group.sprint!.name)
                                if (event.key === 'Escape') setEditingSprint(null)
                              }}
                            />
                            <button type="button" className="btn btn--primary btn--sm" onClick={() => void saveSprintTheme(group.sprint!.id, group.sprint!.name)}>Guardar</button>
                            <button type="button" className="btn btn--quiet btn--sm" onClick={() => setEditingSprint(null)}>Cancelar</button>
                          </span>
                        ) : (
                          <span className="sprint-group__theme">
                            {group.sprint.theme || 'Sin descripción'}
                            {canEdit && (
                              <button
                                type="button"
                                className="icon-btn icon-btn--sm"
                                aria-label={`Editar descripción de ${group.sprint.name}`}
                                title="Editar descripción del sprint"
                                onClick={() => {
                                  setThemeDraft(group.sprint!.theme || '')
                                  setEditingSprint(group.sprint!.id)
                                }}
                              >
                                <Pencil size={11} strokeWidth={1.8} />
                              </button>
                            )}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="sprint-group__name">Backlog</span>
                    )}
                    <span className="sprint-group__count">
                      {group.issues.length} {group.issues.length === 1 ? 'tarea' : 'tareas'}{' '}
                      <span aria-hidden="true">·</span> {points} pts
                    </span>
                  </div>
                  <div className="sprint-group__actions">
                    {canEdit && group.sprint && group.sprint.state === 'future' && !active && (
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => {
                          void startSprint(group.sprint.id, group.sprint.name)
                        }}
                      >
                        Iniciar sprint
                      </button>
                    )}
                    {canEdit && group.sprint && group.sprint.state !== 'active' && (
                      confirmSprintDelete === group.sprint.id ? (
                        <span className="sprint-group__confirm">
                          <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmSprintDelete(null)}>Cancelar</button>
                          <button type="button" className="btn btn--primary btn--sm" onClick={() => void deleteSprint(group.sprint!.id, group.sprint!.name)}>Eliminar</button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Eliminar ${group.sprint.name}`}
                          title="Eliminar sprint"
                          onClick={() => setConfirmSprintDelete(group.sprint!.id)}
                        >
                          <Trash2 size={15} strokeWidth={1.8} />
                        </button>
                      )
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Añadir tarea a ${group.sprint?.name ?? 'el backlog'}`}
                        onClick={() => onCreateIssue(group.sprint?.id ?? null)}
                      >
                        <Plus size={16} strokeWidth={1.9} />
                      </button>
                    )}
                  </div>
                </header>

                <div className="backlog-rows">
                  {group.issues
                    .slice()
                    .sort((left, right) => left.rank - right.rank)
                    .map((issue) => renderRow(issue, group.issues))}
                  {group.issues.length === 0 && (
                    <p className="backlog-empty">
                      {group.sprint ? 'Sin tareas todavía. Arrastra trabajo aquí cuando toque.' : 'El backlog está vacío.'}
                    </p>
                  )}
                </div>

                {canEdit && (
                  <button
                    type="button"
                    className="backlog-add"
                    onClick={() => onCreateIssue(group.sprint?.id ?? null)}
                  >
                    <Plus size={14} strokeWidth={1.9} aria-hidden="true" />
                    Añadir tarea
                  </button>
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
