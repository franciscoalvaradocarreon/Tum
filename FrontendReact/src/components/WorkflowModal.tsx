import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Project, Status } from '../types'
import { STATUS_META } from '../types'
import { useWorkspace } from '../store/store'
import { Modal, SelectMenu, StatusDot, useToast } from './ui'

const LEGACY_OPTIONS: Array<{ value: Status; label: string }> = [
  { value: 'todo', label: 'Por hacer' },
  { value: 'progress', label: 'En curso' },
  { value: 'review', label: 'En revisión' },
  { value: 'done', label: 'Listo' },
  { value: 'implemented', label: 'Implementada' },
]

export function WorkflowModal({
  project,
  onClose,
}: {
  project: Project
  onClose: () => void
}) {
  const { actions } = useWorkspace()
  const notify = useToast()
  const [selectedId, setSelectedId] = useState(project.statuses[0]?.id ?? '')
  const selected = project.statuses.find((status) => status.id === selectedId) ?? null
  const [name, setName] = useState(selected?.name ?? '')
  const [legacyStatus, setLegacyStatus] = useState<Status>(selected?.legacyStatus ?? 'todo')
  const [wipLimit, setWipLimit] = useState(selected?.wipLimit ? String(selected.wipLimit) : '')
  const [newName, setNewName] = useState('')
  const [newLegacy, setNewLegacy] = useState<Status>('todo')
  const [newWip, setNewWip] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    const current = project.statuses.find((status) => status.id === selectedId) ?? project.statuses[0] ?? null
    if (!current) return
    if (current.id !== selectedId) setSelectedId(current.id)
    setName(current.name)
    setLegacyStatus(current.legacyStatus)
    setWipLimit(current.wipLimit ? String(current.wipLimit) : '')
    setConfirmDelete(false)
  }, [project.statuses, selectedId])

  function parseWip(value: string): number | null {
    const number = Number(value)
    return Number.isFinite(number) && number > 0 ? Math.min(99, Math.round(number)) : null
  }

  async function saveSelected() {
    if (!selected || !name.trim() || busy) return
    setBusy(true)
    const ok = await actions.updateProjectStatus(project.id, selected.id, {
      name: name.trim(),
      legacyStatus,
      wipLimit: parseWip(wipLimit),
    })
    setBusy(false)
    if (ok) notify('Columna actualizada')
  }

  async function move(direction: -1 | 1) {
    if (!selected || busy) return
    const ordered = [...project.statuses].sort((left, right) => left.position - right.position)
    const index = ordered.findIndex((status) => status.id === selected.id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= ordered.length) return
    const next = [...ordered]
    ;[next[index], next[target]] = [next[target], next[index]]
    setBusy(true)
    const ok = await actions.reorderProjectStatuses(project.id, next.map((status) => status.id))
    setBusy(false)
    if (ok) notify('Orden actualizado')
  }

  async function removeSelected() {
    if (!selected || busy) return
    setBusy(true)
    const ok = await actions.deleteProjectStatus(project.id, selected.id)
    setBusy(false)
    if (ok) notify('Columna eliminada')
  }

  async function addStatus() {
    if (!newName.trim() || busy) return
    setBusy(true)
    const ok = await actions.createProjectStatus(project.id, {
      name: newName.trim(),
      legacyStatus: newLegacy,
      wipLimit: parseWip(newWip),
    })
    setBusy(false)
    if (ok) {
      setNewName('')
      setNewWip('')
      notify('Columna añadida')
    }
  }

  async function changeBoardType(value: 'scrum' | 'kanban') {
    if (busy) return
    setBusy(true)
    const ok = await actions.updateProject(project.id, {
      name: project.name,
      description: project.description,
      leadId: project.leadId,
      boardType: value,
      privateProject: project.privateProject,
    })
    setBusy(false)
    if (ok) notify(value === 'kanban' ? 'Tablero Kanban activado' : 'Tablero Scrum activado')
  }

  return (
    <Modal
      title="Columnas del flujo"
      description="Renombra, ordena y limita el trabajo en curso. Cada columna conserva su estado de informe."
      onClose={onClose}
      width={620}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <div className="workflow">
        <div className="workflow__board">
          <span className="field__label">Tipo de tablero</span>
          <SelectMenu
            ariaLabel="Tipo de tablero"
            value={project.boardType}
            options={[
              { value: 'scrum', label: 'Scrum', hint: 'Sprints y ceremonia' },
              { value: 'kanban', label: 'Kanban', hint: 'Flujo continuo' },
            ]}
            onChange={(value) => void changeBoardType(value)}
          />
        </div>

        <div className="workflow__list">
          {[...project.statuses]
            .sort((left, right) => left.position - right.position)
            .map((status, index) => (
              <button
                key={status.id}
                type="button"
                className={`workflow-row ${status.id === selectedId ? 'workflow-row--active' : ''}`}
                onClick={() => setSelectedId(status.id)}
              >
                <span className="workflow-row__position">{index + 1}</span>
                <StatusDot status={status.legacyStatus} />
                <span className="workflow-row__name">{status.name}</span>
                <span className="workflow-row__meta">
                  {STATUS_META[status.legacyStatus].label}
                  {status.wipLimit ? ` · WIP ${status.wipLimit}` : ''}
                </span>
              </button>
            ))}
        </div>

        {selected && (
          <div className="workflow__editor">
            <div className="form-grid form-grid--workflow">
              <label className="form-field">
                <span className="field__label">Nombre</span>
                <input
                  className="input"
                  value={name}
                  maxLength={40}
                  onChange={(event) => setName(event.target.value)}
                  aria-label="Nombre de la columna"
                />
              </label>
              <div className="form-field">
                <span className="field__label">Estado de informe</span>
                <SelectMenu
                  ariaLabel="Estado de informe"
                  value={legacyStatus}
                  options={LEGACY_OPTIONS}
                  onChange={setLegacyStatus}
                />
              </div>
              <label className="form-field">
                <span className="field__label">Límite WIP</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={99}
                  value={wipLimit}
                  onChange={(event) => setWipLimit(event.target.value)}
                  placeholder="Sin límite"
                  aria-label="Límite WIP"
                />
              </label>
            </div>

            <div className="workflow__actions">
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                aria-label="Subir columna"
                onClick={() => void move(-1)}
                disabled={busy}
              >
                <ArrowUp size={13} strokeWidth={1.9} />
              </button>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                aria-label="Bajar columna"
                onClick={() => void move(1)}
                disabled={busy}
              >
                <ArrowDown size={13} strokeWidth={1.9} />
              </button>
              {confirmDelete ? (
                <>
                  <span className="workflow__confirm">¿Eliminar {selected.name}?</span>
                  <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmDelete(false)}>
                    Cancelar
                  </button>
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => void removeSelected()}>
                    Eliminar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn--quiet btn--sm workflow__delete"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={13} strokeWidth={1.9} />
                  Eliminar
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary btn--sm workflow__save"
                disabled={busy || !name.trim()}
                onClick={() => void saveSelected()}
              >
                <Check size={13} strokeWidth={2} />
                Guardar
              </button>
            </div>
          </div>
        )}

        <div className="workflow__add">
          <div className="workflow__add-head">
            <h3>Añadir columna</h3>
            <span>Se coloca al final del flujo.</span>
          </div>
          <div className="workflow__add-row">
            <input
              className="input"
              value={newName}
              maxLength={40}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Nombre"
              aria-label="Nombre de la nueva columna"
            />
            <SelectMenu
              ariaLabel="Estado de informe de la nueva columna"
              value={newLegacy}
              options={LEGACY_OPTIONS}
              onChange={setNewLegacy}
            />
            <input
              className="input workflow__wip"
              type="number"
              min={1}
              max={99}
              value={newWip}
              onChange={(event) => setNewWip(event.target.value)}
              placeholder="WIP"
              aria-label="Límite WIP de la nueva columna"
            />
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={busy || !newName.trim()}
              onClick={() => void addStatus()}
            >
              <Plus size={13} strokeWidth={2} />
              Añadir
            </button>
          </div>
        </div>

        <p className="members__hint">
          Una columna no se puede eliminar mientras tenga tareas. Los informes siguen usando el estado de informe.
        </p>
      </div>
    </Modal>
  )
}
