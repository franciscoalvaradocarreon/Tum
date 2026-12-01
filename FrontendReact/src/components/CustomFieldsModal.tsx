import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CustomField, Project } from '../types'
import { api } from '../lib/api'
import { Modal, SelectMenu, useToast } from './ui'

const TYPE_LABEL: Record<CustomField['type'], string> = {
  text: 'Texto',
  number: 'Número',
  select: 'Lista',
}

export function CustomFieldsModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const notify = useToast()
  const [fields, setFields] = useState<CustomField[]>([])
  const [name, setName] = useState('')
  const [type, setType] = useState<CustomField['type']>('text')
  const [options, setOptions] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.customFields(project.id).then(setFields).catch(() => setFields([]))
  }, [project.id])

  async function create() {
    if (!name.trim() || busy) {
      return
    }
    setBusy(true)
    try {
      const field = await api.createCustomField(project.id, {
        name: name.trim(),
        type,
        options: options.split(',').map((option) => option.trim()).filter(Boolean),
      })
      setFields((current) => [...current, field])
      setName('')
      setOptions('')
      setType('text')
      notify('Campo creado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo crear el campo')
    } finally {
      setBusy(false)
    }
  }

  async function remove(field: CustomField) {
    try {
      await api.deleteCustomField(project.id, field.id)
      setFields((current) => current.filter((item) => item.id !== field.id))
      notify('Campo eliminado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo eliminar el campo')
    }
  }

  return (
    <Modal
      title={`Campos de ${project.name}`}
      description="Los campos personalizados aparecen en cada tarea del proyecto."
      onClose={onClose}
      width={560}
      footer={<button type="button" className="btn btn--secondary" onClick={onClose}>Cerrar</button>}
    >
      <div className="custom-fields">
        {fields.length === 0 ? (
          <p className="comment-empty">Todavía no hay campos personalizados.</p>
        ) : (
          <div className="custom-field-list">
            {fields.map((field) => (
              <div className="custom-field-row" key={field.id}>
                <span className="custom-field-row__name">{field.name}</span>
                <span className="custom-field-row__type">{TYPE_LABEL[field.type]}</span>
                <span className="custom-field-row__options">{field.options.join(', ')}</span>
                <button
                  type="button"
                  className="icon-btn icon-btn--sm"
                  aria-label={`Eliminar campo ${field.name}`}
                  onClick={() => void remove(field)}
                >
                  <Trash2 size={13} strokeWidth={1.8} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="custom-field-add">
          <h3>Nuevo campo</h3>
          <div className="custom-field-add__row">
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nombre del campo"
              aria-label="Nombre del campo"
            />
            <SelectMenu
              ariaLabel="Tipo de campo"
              value={type}
              options={[
                { value: 'text', label: 'Texto' },
                { value: 'number', label: 'Número' },
                { value: 'select', label: 'Lista' },
              ]}
              onChange={(value) => setType(value as CustomField['type'])}
            />
            <button type="button" className="btn btn--primary" disabled={busy || !name.trim()} onClick={() => void create()}>
              <Plus size={14} strokeWidth={2} />
              {busy ? 'Creando…' : 'Crear'}
            </button>
          </div>
          {type === 'select' && (
            <input
              className="input"
              value={options}
              onChange={(event) => setOptions(event.target.value)}
              placeholder="Opciones separadas por coma"
              aria-label="Opciones del campo"
            />
          )}
        </div>
      </div>
    </Modal>
  )
}
