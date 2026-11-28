import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Project } from '../types'
import { formatDateOnly } from '../lib/date'
import { useWorkspace } from '../store/store'
import { Modal, useToast } from './ui'

export function PlanningModal({
  project,
  onClose,
}: {
  project: Project
  onClose: () => void
}) {
  const { actions } = useWorkspace()
  const notify = useToast()
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [releaseDate, setReleaseDate] = useState('')
  const [released, setReleased] = useState(false)
  const [description, setDescription] = useState('')
  const [componentName, setComponentName] = useState('')
  const [busy, setBusy] = useState(false)

  async function createVersion() {
    if (!name.trim() || busy) return
    setBusy(true)
    const ok = await actions.createVersion(project.id, {
      name: name.trim(),
      description: description.trim(),
      startDate: startDate || null,
      releaseDate: releaseDate || null,
      released,
    })
    setBusy(false)
    if (ok) {
      setName('')
      setDescription('')
      setStartDate('')
      setReleaseDate('')
      setReleased(false)
      notify('Versión creada')
    }
  }

  async function createComponent() {
    if (!componentName.trim() || busy) return
    setBusy(true)
    const ok = await actions.createComponent(project.id, {
      name: componentName.trim(),
      description: '',
    })
    setBusy(false)
    if (ok) {
      setComponentName('')
      notify('Componente creado')
    }
  }

  return (
    <Modal
      title="Planificación"
      description="Versiones, entregas y componentes del proyecto."
      onClose={onClose}
      width={640}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <div className="planning">
        <section className="planning__section">
          <div className="planning__head">
            <h3>Versiones e hitos</h3>
            <span>{project.versions.length}</span>
          </div>
          {project.versions.length > 0 && (
            <div className="planning__list">
              {[...project.versions]
                .sort((left, right) => left.position - right.position)
                .map((version) => (
                  <div className="planning-row" key={version.id}>
                    <span className="planning-row__identity">
                      <span className="planning-row__name">{version.name}</span>
                      <span className="planning-row__meta">
                        {version.startDate ? formatDateOnly(version.startDate) : 'Sin inicio'}
                        {version.releaseDate ? ` → ${formatDateOnly(version.releaseDate)}` : ''}
                        {version.released ? ' · entregada' : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Eliminar ${version.name}`}
                      onClick={() => {
                        void actions.deleteVersion(project.id, version.id).then((ok) => {
                          if (ok) notify('Versión eliminada')
                        })
                      }}
                    >
                      <Trash2 size={14} strokeWidth={1.8} />
                    </button>
                  </div>
                ))}
            </div>
          )}

          <div className="planning__form">
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="v1.0 · Nombre de la entrega"
              aria-label="Nombre de la versión"
            />
            <div className="planning__dates">
              <label className="form-field">
                <span className="field__label">Inicio</span>
                <input
                  className="input"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  aria-label="Inicio de la versión"
                />
              </label>
              <label className="form-field">
                <span className="field__label">Entrega</span>
                <input
                  className="input"
                  type="date"
                  value={releaseDate}
                  onChange={(event) => setReleaseDate(event.target.value)}
                  aria-label="Fecha de entrega"
                />
              </label>
              <label className="planning__check">
                <input
                  type="checkbox"
                  checked={released}
                  onChange={(event) => setReleased(event.target.checked)}
                />
                Entregada
              </label>
            </div>
            <div className="planning__actions">
              <input
                className="input"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Nota breve"
                aria-label="Nota de la versión"
              />
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={busy || !name.trim()}
                onClick={() => void createVersion()}
              >
                <Plus size={13} strokeWidth={2} />
                Crear versión
              </button>
            </div>
          </div>
        </section>

        <section className="planning__section">
          <div className="planning__head">
            <h3>Componentes</h3>
            <span>{project.components.length}</span>
          </div>
          {project.components.length > 0 && (
            <div className="planning__list">
              {project.components.map((component) => (
                <div className="planning-row" key={component.id}>
                  <span className="planning-row__identity">
                    <span className="planning-row__name">{component.name}</span>
                    {component.description && (
                      <span className="planning-row__meta">{component.description}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Eliminar ${component.name}`}
                    onClick={() => {
                      void actions.deleteComponent(project.id, component.id).then((ok) => {
                        if (ok) notify('Componente eliminado')
                      })
                    }}
                  >
                    <Trash2 size={14} strokeWidth={1.8} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="planning__actions">
            <input
              className="input"
              value={componentName}
              onChange={(event) => setComponentName(event.target.value)}
              placeholder="Facturación, API, Diseño"
              aria-label="Nombre del componente"
            />
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={busy || !componentName.trim()}
              onClick={() => void createComponent()}
            >
              <Plus size={13} strokeWidth={2} />
              Crear componente
            </button>
          </div>
        </section>
      </div>
    </Modal>
  )
}
