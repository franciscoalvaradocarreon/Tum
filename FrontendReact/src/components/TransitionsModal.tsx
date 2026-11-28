import { Check } from 'lucide-react'
import { useState } from 'react'
import type { Project } from '../types'
import { useWorkspace } from '../store/store'
import { Modal, StatusDot, useToast } from './ui'

export function TransitionsModal({
  project,
  onClose,
}: {
  project: Project
  onClose: () => void
}) {
  const { actions } = useWorkspace()
  const notify = useToast()
  const statuses = [...project.statuses].sort((left, right) => left.position - right.position)
  const initial = project.transitions.length
    ? new Set(project.transitions.map((transition) => `${transition.fromStatusId}:${transition.toStatusId}`))
    : new Set(
        statuses.flatMap((from) =>
          statuses.filter((to) => to.id !== from.id).map((to) => `${from.id}:${to.id}`),
        ),
      )
  const [allowed, setAllowed] = useState<Set<string>>(initial)
  const [busy, setBusy] = useState(false)
  const selfTransitionsExcluded = statuses.length * (statuses.length - 1)
  const allAllowed = allowed.size >= selfTransitionsExcluded

  function toggle(fromId: string, toId: string) {
    const key = `${fromId}:${toId}`
    setAllowed((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function save() {
    if (busy || allowed.size === 0) return
    setBusy(true)
    const pairs = allAllowed
      ? []
      : Array.from(allowed).map((key) => {
          const [fromStatusId, toStatusId] = key.split(':')
          return { fromStatusId, toStatusId }
        })
    const ok = await actions.updateTransitions(project.id, pairs)
    setBusy(false)
    if (ok) {
      notify(allAllowed ? 'Se permiten todos los movimientos' : 'Transiciones actualizadas')
      onClose()
    }
  }

  return (
    <Modal
      title="Reglas de transición"
      description="Define desde qué columna se puede pasar a cada columna. Si todas están marcadas, el flujo es libre."
      onClose={onClose}
      width={720}
      footer={
        <>
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() =>
              setAllowed(
                new Set(
                  statuses.flatMap((from) =>
                    statuses.filter((to) => to.id !== from.id).map((to) => `${from.id}:${to.id}`),
                  ),
                ),
              )
            }
          >
            Permitir todos
          </button>
          <span className="modal__footer-spacer" />
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={busy || allowed.size === 0}
            onClick={() => void save()}
          >
            <Check size={14} strokeWidth={2} />
            Guardar reglas
          </button>
        </>
      }
    >
      <div className="transitions">
        <table className="transition-grid">
          <thead>
            <tr>
              <th>Desde</th>
              {statuses.map((status) => (
                <th key={status.id}>
                  <StatusDot status={status.legacyStatus} />
                  {status.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {statuses.map((from) => (
              <tr key={from.id}>
                <th>
                  <StatusDot status={from.legacyStatus} />
                  {from.name}
                </th>
                {statuses.map((to) => {
                  const same = from.id === to.id
                  const key = `${from.id}:${to.id}`
                  return (
                    <td key={to.id}>
                      {same ? (
                        <span className="transition-grid__self">—</span>
                      ) : (
                        <input
                          type="checkbox"
                          checked={allowed.has(key)}
                          onChange={() => toggle(from.id, to.id)}
                          aria-label={`Permitir ${from.name} a ${to.name}`}
                        />
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {allowed.size === 0 && (
          <p className="members__hint">Marca al menos una transición o usa “Permitir todos”.</p>
        )}
      </div>
    </Modal>
  )
}
