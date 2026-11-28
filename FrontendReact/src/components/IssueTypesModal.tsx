import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { IssueType, Project } from '../types'
import { TYPE_META } from '../types'
import { useWorkspace } from '../store/store'
import { Modal, SelectMenu, TypeIcon, useToast } from './ui'

const BASE_OPTIONS: Array<{ value: IssueType; label: string }> = (
  ['epic', 'story', 'task', 'bug', 'subtask'] as IssueType[]
).map((type) => ({ value: type, label: TYPE_META[type].label }))

export function IssueTypesModal({
  project,
  onClose,
}: {
  project: Project
  onClose: () => void
}) {
  const { actions } = useWorkspace()
  const notify = useToast()
  const [name, setName] = useState('')
  const [baseType, setBaseType] = useState<IssueType>('task')
  const [busy, setBusy] = useState(false)

  async function create() {
    if (!name.trim() || busy) return
    setBusy(true)
    const ok = await actions.createIssueType(project.id, { name: name.trim(), baseType })
    setBusy(false)
    if (ok) {
      setName('')
      notify('Tipo creado')
    }
  }

  return (
    <Modal
      title="Tipos de incidencia"
      description="Cada tipo conserva un comportamiento base y puede tener su propio nombre."
      onClose={onClose}
      width={560}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <div className="planning">
        <div className="planning__list">
          {[...project.issueTypes]
            .sort((left, right) => left.position - right.position)
            .map((type) => (
              <div className="planning-row" key={type.id}>
                <TypeIcon type={type.baseType} />
                <span className="planning-row__identity">
                  <span className="planning-row__name">{type.name}</span>
                  <span className="planning-row__meta">Base: {TYPE_META[type.baseType].label}</span>
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Eliminar ${type.name}`}
                  onClick={() => {
                    void actions.deleteIssueType(project.id, type.id).then((ok) => {
                      if (ok) notify('Tipo eliminado')
                    })
                  }}
                >
                  <Trash2 size={14} strokeWidth={1.8} />
                </button>
              </div>
            ))}
        </div>

        <div className="planning__section">
          <div className="planning__head">
            <h3>Añadir tipo</h3>
            <span>El comportamiento base no cambia</span>
          </div>
          <div className="planning__actions">
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Mejora, Incidente, Investigación"
              aria-label="Nombre del nuevo tipo"
            />
            <SelectMenu
              ariaLabel="Comportamiento base"
              value={baseType}
              options={BASE_OPTIONS}
              onChange={setBaseType}
            />
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={busy || !name.trim()}
              onClick={() => void create()}
            >
              <Plus size={13} strokeWidth={2} />
              Añadir
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
