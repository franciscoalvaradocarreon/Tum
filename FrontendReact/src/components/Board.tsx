import { Pencil, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Issue, Priority, Project, ProjectStatus } from '../types'
import { isCompletedStatus, PRIORITY_META } from '../types'
import { useWorkspace } from '../store/store'
import {
  activeSprint,
  canEditProject,
  canManageProject,
  memberById,
  nextSprint,
  openBlockers,
  sortForBoard,
  sprintIssues,
  sprintTotals,
  sumPoints,
  workItems,
} from '../lib/selectors'
import { formatRange, daysRemaining } from '../lib/date'
import { Avatar, Modal, PriorityIcon, SelectMenu, StatusDot, useToast } from './ui'
import type { SelectOption } from './ui'
import { IssueCard } from './IssueCard'
import { SwimlaneBoard } from './SwimlaneBoard'

type AssigneeFilter = 'all' | 'me' | 'none' | string
type PriorityFilter = 'all' | Priority
type LaneMode = 'none' | 'epic' | 'assignee'

function savedFilters(projectId: string): { assignee: AssigneeFilter; priority: PriorityFilter } {
  try {
    const raw = localStorage.getItem(`tum.filters.${projectId}`)
    if (!raw) return { assignee: 'all', priority: 'all' }
    const value = JSON.parse(raw) as { assignee?: string; priority?: string }
    return {
      assignee: value.assignee ?? 'all',
      priority: (value.priority as PriorityFilter) ?? 'all',
    }
  } catch {
    return { assignee: 'all', priority: 'all' }
  }
}

export function Board({
  project,
  onOpenIssue,
  onConfigureWorkflow,
  onConfigureTransitions,
  onConfigureTypes,
  onConfigureFields,
}: {
  project: Project
  onOpenIssue: (key: string) => void
  onConfigureWorkflow: () => void
  onConfigureTransitions: () => void
  onConfigureTypes: () => void
  onConfigureFields: () => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const canEdit = canEditProject(project)
  const canManage = canManageProject(project)
  const isKanban = project.boardType === 'kanban'
  const sprint = activeSprint(data, project.id)
  const future = nextSprint(data, project.id)
  const initialFilters = savedFilters(project.id)
  const [assignee, setAssignee] = useState<AssigneeFilter>(initialFilters.assignee)
  const [priority, setPriority] = useState<PriorityFilter>(initialFilters.priority)
  const [lane, setLane] = useState<LaneMode>('none')
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [quickAdd, setQuickAdd] = useState<string | null>(null)
  const [quickTitle, setQuickTitle] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const [editingTheme, setEditingTheme] = useState(false)
  const [themeDraft, setThemeDraft] = useState('')
  const [savingTheme, setSavingTheme] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(`tum.filters.${project.id}`, JSON.stringify({ assignee, priority }))
    } catch {
      // La preferencia es opcional.
    }
  }, [assignee, priority, project.id])

  const statuses = useMemo(
    () => [...project.statuses].sort((left, right) => left.position - right.position),
    [project.statuses],
  )

  const totals = sprint && !isKanban ? sprintTotals(data, sprint.id) : null

  const issues = useMemo(() => {
    if (isKanban) return workItems(data, project.id)
    return sprint ? sprintIssues(data, sprint.id) : []
  }, [data, project.id, sprint, isKanban])

  const visible = useMemo(
    () =>
      issues.filter((issue) => {
        if (assignee === 'me' && issue.assigneeId !== data.currentUserId) return false
        if (assignee === 'none' && issue.assigneeId !== null) return false
        if (assignee !== 'all' && assignee !== 'me' && assignee !== 'none' && issue.assigneeId !== assignee) {
          return false
        }
        if (priority !== 'all' && issue.priority !== priority) return false
        return true
      }),
    [issues, assignee, priority, data.currentUserId],
  )

  const team = Array.from(new Set(issues.map((issue) => issue.assigneeId).filter(Boolean))) as string[]
  const donePoints = sumPoints(issues.filter((issue) => isCompletedStatus(issue.status)))
  const totalPoints = sumPoints(issues)
  const doneCount = issues.filter((issue) => isCompletedStatus(issue.status)).length

  const assigneeOptions = [
    { value: 'all', label: 'Todo el equipo' },
    { value: 'me', label: 'Mis tareas', icon: <Avatar member={memberById(data, data.currentUserId)} size="xs" /> },
    ...data.members
      .filter((member) => project.members.some((membership) => membership.userId === member.id))
      .map((member) => ({
        value: member.id,
        label: member.name,
        icon: <Avatar member={member} size="xs" />,
      })),
    { value: 'none', label: 'Sin asignar' },
  ]

  const priorityOptions: Array<SelectOption<PriorityFilter>> = [
    { value: 'all', label: 'Toda prioridad' },
    ...(Object.keys(PRIORITY_META) as Priority[]).map((item) => ({
      value: item,
      label: PRIORITY_META[item].label,
      icon: <PriorityIcon priority={item} />,
    })),
  ]

  const filtersActive = assignee !== 'all' || priority !== 'all'

  function issueColumn(issue: { columnId: string | null; status: string }): string {
    if (issue.columnId) return issue.columnId
    return statuses.find((status) => status.legacyStatus === issue.status)?.id ?? statuses[0]?.id ?? ''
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

  function laneGroups(items: typeof visible) {    if (lane === 'none') return [{ key: 'all', label: '', issues: items }]
    const groups = new Map<string, { key: string; label: string; issues: typeof items }>()
    for (const issue of items) {
      const key = lane === 'epic' ? issue.epicId ?? 'none' : issue.assigneeId ?? 'none'
      const label =
        lane === 'epic'
          ? (data.issues.find((item) => item.id === issue.epicId)?.title ?? 'Sin épica')
          : (memberById(data, issue.assigneeId)?.name ?? 'Sin responsable')
      const group = groups.get(key) ?? { key, label, issues: [] as typeof items }
      group.issues.push(issue)
      groups.set(key, group)
    }
    return Array.from(groups.values())
  }

  async function submitQuickAdd(status: ProjectStatus) {
    if (!canEdit || !quickTitle.trim()) return
    const issueKey = await actions.createIssue(project.id, {
      title: quickTitle.trim(),
      description: '',
      type: 'story',
      priority: 'medium',
      assigneeId: null,
      points: 1,
      labels: [],
      sprintId: isKanban ? null : sprint?.id ?? null,
      columnId: status.id,
      status: status.legacyStatus,
    })
    if (!issueKey) return
    setQuickTitle('')
    setQuickAdd(null)
    notify(`${issueKey} añadida`)
  }

  async function startSprint(sprintId: string, name: string) {
    if (await actions.startSprint(sprintId)) notify(`${name} en curso`)
  }

  async function createSprint(activate = false) {
    if (await actions.createSprint(project.id, activate)) notify('Sprint creado')
  }

  async function saveSprintTheme() {
    if (!sprint || savingTheme) return
    setSavingTheme(true)
    const ok = await actions.updateSprintTheme(sprint.id, themeDraft.trim())
    setSavingTheme(false)
    if (ok) {
      setEditingTheme(false)
      notify('Descripción del sprint actualizada')
    } else {
      notify('No se pudo actualizar la descripción')
    }
  }

  async function finishSprint() {
    if (!sprint) return
    if (await actions.completeSprint(sprint.id)) {
      setConfirmClose(false)
      notify(`${sprint.name} finalizado`)
    }
  }

  async function switchBoardType() {
    const nextType = isKanban ? 'scrum' : 'kanban'
    if (
      await actions.updateProject(project.id, {
        name: project.name,
        description: project.description,
        leadId: project.leadId,
        boardType: nextType,
        privateProject: project.privateProject,
      })
    ) {
      notify(nextType === 'kanban' ? 'Tablero Kanban activado' : 'Tablero Scrum activado')
    }
  }

  if (!isKanban && (!sprint || !totals)) {
    return (
      <div className="page page--board">
        <div className="board-empty">
          <p className="kicker">
            {project.name} <span className="kicker__sep">/</span> {project.description}
          </p>
          <h1>Sin sprint activo</h1>
          <p className="board-empty__text">
            Las tareas del backlog pasan al tablero cuando arrancas un sprint. Elige un rango de dos semanas y
            mueve lo que el equipo puede terminar.
          </p>
          <div className="board-empty__actions">
            {canEdit && future && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  void startSprint(future.id, future.name)
                }}
              >
                Iniciar {future.name}
              </button>
            )}
            {canEdit && !future && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  void createSprint(true)
                }}
              >
                Crear sprint
              </button>
            )}
            {!canEdit && (
              <p className="board-empty__text">
                Eres miembro del espacio, pero no de este proyecto. Pide a un manager que te añada para editar el
                trabajo.
              </p>
            )}
          </div>
        </div>
      </div>
    )
  }

  const percent = totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0
  const remaining = sprint && !isKanban ? daysRemaining(sprint.end) : 0

  return (
    <div className="page page--board">
      <div className="board-inner">
        <section
          className="board-sheet"
          aria-label={isKanban ? `${project.name}, tablero Kanban` : `${sprint!.name}, ${sprint!.theme}`}
        >
          <div className="board-sheet__main">
            <p className="kicker">
              {isKanban ? (
                <>
                  Kanban <span className="kicker__sep">/</span> Flujo continuo
                </>
              ) : (
                <>
                  {sprint!.name} <span className="kicker__sep">/</span> {formatRange(sprint!.start, sprint!.end)}
                </>
              )}
            </p>
            {isKanban ? (
              <h1>{project.name}</h1>
            ) : editingTheme ? (
              <div className="board-title-edit">
                <input
                  className="input"
                  value={themeDraft}
                  onChange={(event) => setThemeDraft(event.target.value)}
                  aria-label="Descripción del sprint"
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void saveSprintTheme()
                    if (event.key === 'Escape') setEditingTheme(false)
                  }}
                />
                <button type="button" className="btn btn--primary btn--sm" disabled={savingTheme} onClick={() => void saveSprintTheme()}>Guardar</button>
                <button type="button" className="btn btn--quiet btn--sm" onClick={() => setEditingTheme(false)}>Cancelar</button>
              </div>
            ) : (
              <h1 className="board-title">
                {sprint!.theme || 'Sin definir'}
                {canEdit && (
                  <button
                    type="button"
                    className="icon-btn board-title__edit"
                    aria-label="Editar descripción del sprint"
                    title="Editar descripción del sprint"
                    onClick={() => {
                      setThemeDraft(sprint!.theme === 'Sin definir' ? '' : sprint!.theme)
                      setEditingTheme(true)
                    }}
                  >
                    <Pencil size={14} strokeWidth={1.8} />
                  </button>
                )}
              </h1>
            )}
            <div className="measure-row">
              <div
                className="measure"
                role="progressbar"
                aria-valuenow={donePoints}
                aria-valuemin={0}
                aria-valuemax={totalPoints}
                aria-label="Puntos completados"
              >
                <span className="measure__fill" style={{ width: `${percent}%` }} />
              </div>
              <span className="measure__value">
                {donePoints} / {totalPoints} pts
              </span>
              <span className="measure__note">
                {isKanban
                  ? `${doneCount} de ${issues.length} tareas terminadas`
                  : remaining === 0
                    ? 'Último día'
                    : remaining === 1
                      ? 'Queda 1 día'
                      : `Quedan ${remaining} días`}
              </span>
            </div>
          </div>

          <div className="board-sheet__side">
            <div className="board-sheet__team" aria-label="Equipo del tablero">
              <span className="avatar-stack">
                {team.slice(0, 4).map((id) => (
                  <Avatar key={id} member={memberById(data, id)} size="md" />
                ))}
                {team.length > 4 && <span className="avatar-stack__more">+{team.length - 4}</span>}
              </span>
              <span className="board-sheet__meta">
                {issues.length} tareas <span aria-hidden="true">·</span> {doneCount} terminadas
              </span>
            </div>
            {!isKanban && canEdit && (
              <button type="button" className="btn btn--secondary" onClick={() => setConfirmClose(true)}>
                Finalizar sprint
              </button>
            )}
          </div>
        </section>

        <div className="board-filters">
          <SelectMenu
            ariaLabel="Filtrar por responsable"
            value={assignee}
            onChange={setAssignee}
            options={assigneeOptions}
          />
          <SelectMenu
            ariaLabel="Filtrar por prioridad"
            value={priority}
            onChange={setPriority}
            options={priorityOptions}
          />
          <SelectMenu
            ariaLabel="Agrupar por swimlane"
            value={lane}
            onChange={setLane}
            options={[
              { value: 'none', label: 'Sin swimlanes' },
              { value: 'epic', label: 'Por épica' },
              { value: 'assignee', label: 'Por responsable' },
            ]}
          />
          {filtersActive && (
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => {
                setAssignee('all')
                setPriority('all')
              }}
            >
              Limpiar filtros
            </button>
          )}
          <span className="board-filters__spacer" />
          {canManage && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={onConfigureWorkflow}>
              Columnas
            </button>
          )}
          {canManage && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={onConfigureTransitions}>
              Transiciones
            </button>
          )}
          {canManage && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={onConfigureTypes}>
              Tipos
            </button>
          )}
          {canManage && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={onConfigureFields}>
              Campos
            </button>
          )}
          {canManage && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => void switchBoardType()}>
              Cambiar a {isKanban ? 'Scrum' : 'Kanban'}
            </button>
          )}
          <span className="board-filters__summary">
            {visible.length} de {issues.length} tareas <span aria-hidden="true">·</span> {sumPoints(visible)} pts
          </span>
        </div>

        <div className="board-columns">
          {lane !== 'none' ? (
            <SwimlaneBoard
              project={project}
              issues={visible}
              statuses={statuses}
              lane={lane}
              onOpenIssue={onOpenIssue}
            />
          ) : (
            statuses.map((status) => {
            const columnIssues = sortForBoard(visible.filter((issue) => issueColumn(issue) === status.id))
            const overLimit = status.wipLimit !== null && columnIssues.length > status.wipLimit
            return (
              <section
                className={`board-column ${dragOver === status.id ? 'board-column--over' : ''}`}
                key={status.id}
                aria-label={status.name}
                onDragOver={(event) => {
                  if (!canEdit) return
                  event.preventDefault()
                  event.dataTransfer.dropEffect = 'move'
                  if (dragOver !== status.id) setDragOver(status.id)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(null)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  if (!canEdit) return
                  const id = event.dataTransfer.getData('text/plain')
                  const dragged = data.issues.find((issue) => issue.id === id)
                  setDragOver(null)
                  if (id) {
                    void actions.moveIssue(
                      id,
                      isKanban ? dragged?.sprintId ?? null : sprint?.id ?? null,
                      undefined,
                      status.id,
                    )
                  }
                }}
              >
                <div className="board-column__head">
                  <StatusDot status={status.legacyStatus} />
                  <span className="board-column__name">{status.name}</span>
                  <span className={`board-column__count ${overLimit ? 'board-column__count--over' : ''}`}>
                    {columnIssues.length}
                    {status.wipLimit ? `/${status.wipLimit}` : ''}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      className="icon-btn board-column__add"
                      aria-label={`Añadir tarea en ${status.name}`}
                      onClick={() => {
                        setQuickAdd(status.id)
                        setQuickTitle('')
                      }}
                    >
                      <Plus size={15} strokeWidth={1.9} />
                    </button>
                  )}
                </div>

                <div className="board-column__list">
                  {laneGroups(columnIssues).map((group) => (
                    <div className="board-lane" key={group.key}>
                      {lane !== 'none' && <p className="board-lane__label">{group.label}</p>}
                      {group.issues.map((issue) => (
                        <IssueCard
                          key={issue.id}
                          issue={issue}
                          epic={issue.epicId ? data.issues.find((item) => item.id === issue.epicId) : null}
                          member={memberById(data, issue.assigneeId)}
                          onOpen={() => onOpenIssue(issue.key)}
                          onDragStart={(event) => {
                            event.dataTransfer.setData('text/plain', issue.id)
                            event.dataTransfer.effectAllowed = 'move'
                          }}
                          onDragEnd={() => setDragOver(null)}
                          onRankUp={canEdit ? () => void moveRank(issue, group.issues, -1) : undefined}
                          onRankDown={canEdit ? () => void moveRank(issue, group.issues, 1) : undefined}
                          blockedBy={openBlockers(data, issue.id)}
                          draggable={canEdit}
                        />
                      ))}
                    </div>
                  ))}

                  {canEdit && (quickAdd === status.id ? (
                    <form
                      className="quick-add"
                      onSubmit={(event) => {
                        event.preventDefault()
                        void submitQuickAdd(status)
                      }}
                    >
                      <input
                        className="quick-add__input"
                        autoFocus
                        value={quickTitle}
                        onChange={(event) => setQuickTitle(event.target.value)}
                        placeholder="Título de la tarea"
                        aria-label="Título de la tarea"
                        onKeyDown={(event) => {
                          if (event.key === 'Escape') {
                            setQuickAdd(null)
                            setQuickTitle('')
                          }
                        }}
                      />
                      <div className="quick-add__actions">
                        <span className="quick-add__hint">Enter para crear</span>
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setQuickAdd(null)
                            setQuickTitle('')
                          }}
                        >
                          Cancelar
                        </button>
                        <button type="submit" className="btn btn--primary btn--sm" disabled={!quickTitle.trim()}>
                          Añadir
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="quick-add__trigger"
                      onClick={() => {
                        setQuickAdd(status.id)
                        setQuickTitle('')
                      }}
                    >
                      <Plus size={14} strokeWidth={1.9} aria-hidden="true" />
                      Añadir tarea
                    </button>
                  ))}
                </div>
              </section>
            )
          })
          )}
        </div>
      </div>

      {confirmClose && sprint && totals && (
        <Modal
          title={`Finalizar ${sprint.name}`}
          description={`${sprint.theme} · ${formatRange(sprint.start, sprint.end)}`}
          onClose={() => setConfirmClose(false)}
          footer={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setConfirmClose(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  void finishSprint()
                }}
              >
                Finalizar sprint
              </button>
            </>
          }
        >
          <p className="dialog-text">
            Se completaron <strong>{totals.donePoints} de {totals.points} puntos</strong> y {totals.doneCount} de{' '}
            {totals.total} tareas.
          </p>
          <p className="dialog-text">
            {totals.total - totals.doneCount > 0
              ? `${totals.total - totals.doneCount} ${
                  totals.total - totals.doneCount === 1 ? 'tarea sin terminar vuelve' : 'tareas sin terminar vuelven'
                } al backlog.`
              : 'No queda trabajo pendiente en este sprint.'}
          </p>
        </Modal>
      )}
    </div>
  )
}
