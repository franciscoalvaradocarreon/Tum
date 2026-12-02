import { Archive, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import type { Project } from '../types'
import { canManageProject, memberById } from '../lib/selectors'
import { useWorkspace } from '../store/store'
import { Avatar, Modal, SelectMenu, useToast } from './ui'

const TEMPLATES = [
  { value: 'product', label: 'Producto', key: 'PROD', name: 'Producto', description: 'Descubrimiento, entrega y aprendizaje continuo.', boardType: 'scrum' as const },
  { value: 'marketing', label: 'Marketing', key: 'MKT', name: 'Marketing', description: 'Campañas, contenidos y calendario editorial.', boardType: 'kanban' as const },
  { value: 'support', label: 'Soporte', key: 'SOP', name: 'Soporte', description: 'Solicitudes, incidentes y atención al cliente.', boardType: 'kanban' as const },
]

export function ProjectModal({
  project,
  onClose,
}: {
  project?: Project
  onClose: () => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const editing = Boolean(project)
  const [key, setKey] = useState(project?.key ?? '')
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [leadId, setLeadId] = useState(project?.leadId ?? data.currentUserId)
  const [boardType, setBoardType] = useState<'scrum' | 'kanban'>(project?.boardType ?? 'scrum')
  const [privateProject, setPrivateProject] = useState(project?.privateProject ?? false)
  const [template, setTemplate] = useState('none')
  const [busy, setBusy] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)

  const leadOptions = editing
    ? project!.members.flatMap((membership) => {
        const member = memberById(data, membership.userId)
        return member ? [{ value: member.id, label: member.name, icon: <Avatar member={member} size="xs" /> }] : []
      })
    : data.members.map((member) => ({
        value: member.id,
        label: member.name,
        icon: <Avatar member={member} size="xs" />,
      }))

  async function submit() {
    if (busy || !name.trim()) return
    setBusy(true)
    const ok = editing
      ? await actions.updateProject(project!.id, {
          name: name.trim(),
          description: description.trim(),
          leadId,
          boardType,
          privateProject,
        })
      : await actions.createProject({
          key: key.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim(),
          leadId,
          boardType,
          privateProject,
        })
    setBusy(false)
    if (ok) {
      notify(editing ? 'Proyecto actualizado' : `Proyecto ${name.trim()} creado`)
      onClose()
    }
  }

  async function archive() {
    if (!project || busy) return
    setBusy(true)
    const ok = await actions.archiveProject(project.id)
    setBusy(false)
    if (ok) {
      notify(`${project.name} archivado`)
      onClose()
    }
  }

  return (
    <Modal
      title={editing ? `Ajustes de ${project!.name}` : 'Nuevo proyecto'}
      description={
        editing
          ? 'Cambia el nombre, la descripción o el responsable. La clave del proyecto no se modifica.'
          : 'La clave aparece en todas las tareas y no se puede cambiar después.'
      }
      onClose={onClose}
      width={560}
      footer={
        <>
          {editing && canManageProject(project) && (
            <button
              type="button"
              className="btn btn--quiet project-danger"
              onClick={() => setConfirmArchive((value) => !value)}
            >
              <Archive size={14} strokeWidth={1.9} aria-hidden="true" />
              Archivar
            </button>
          )}
          <span className="modal__footer-spacer" />
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={busy || !name.trim() || (!editing && key.trim().length < 2)}
            onClick={() => void submit()}
          >
            {busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear proyecto'}
          </button>
        </>
      }
    >
      <div className="project-form">
        <div className="form-grid form-grid--project">
          <label className="form-field">
            <span className="field__label">Clave</span>
            <input
              className="input input--mono"
              value={key}
              maxLength={8}
              disabled={editing}
              onChange={(event) => setKey(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ATL"
              aria-label="Clave del proyecto"
            />
          </label>
          <label className="form-field form-field--wide">
            <span className="field__label">Nombre</span>
            <input
              className="input"
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nombre del proyecto"
              aria-label="Nombre del proyecto"
            />
          </label>
        </div>

        <label className="form-field">
          <span className="field__label">Descripción</span>
          <textarea
            className="textarea"
            value={description}
            maxLength={500}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Qué mueve este proyecto"
            aria-label="Descripción del proyecto"
            rows={3}
          />
        </label>

        <div className="form-field">
          <span className="field__label">Responsable</span>
          <SelectMenu
            ariaLabel="Responsable del proyecto"
            value={leadId}
            options={leadOptions}
            onChange={setLeadId}
          />
        </div>

        {!editing && (
          <div className="form-field">
            <span className="field__label">Plantilla</span>
            <SelectMenu
              ariaLabel="Plantilla de proyecto"
              value={template}
              options={[
                { value: 'none', label: 'Proyecto en blanco' },
                ...TEMPLATES.map((item) => ({ value: item.value, label: item.label, hint: item.description })),
              ]}
              onChange={(value) => {
                setTemplate(value)
                const preset = TEMPLATES.find((item) => item.value === value)
                if (!preset) return
                setKey(preset.key)
                setName(preset.name)
                setDescription(preset.description)
                setBoardType(preset.boardType)
              }}
            />
          </div>
        )}

        <div className="form-field">
          <span className="field__label">Tipo de tablero</span>
          <SelectMenu
            ariaLabel="Tipo de tablero"
            value={boardType}
            options={[
              { value: 'scrum', label: 'Scrum', hint: 'Sprints y ceremonia' },
              { value: 'kanban', label: 'Kanban', hint: 'Flujo continuo' },
            ]}
            onChange={setBoardType}
          />
        </div>

        <label className="field-check">
          <input
            type="checkbox"
            checked={privateProject}
            onChange={(event) => setPrivateProject(event.target.checked)}
          />
          <span>
            <strong>Proyecto privado</strong>
            <small>Solo las personas del proyecto pueden verlo y entrar.</small>
          </span>
        </label>

        {confirmArchive && (
          <div className="project-archive-confirm">
            <div>
              <strong>Archivar {project!.name}</strong>
              <p>
                El proyecto sale de la lista activa. Puedes restaurarlo desde “Archivados”; sus tareas no se borran.
              </p>
            </div>
            <div className="project-archive-confirm__actions">
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmArchive(false)}>
                Cancelar
              </button>
              <button type="button" className="btn btn--primary btn--sm" onClick={() => void archive()}>
                Archivar proyecto
              </button>
            </div>
          </div>
        )}

        <p className="form-hint">
          Al crear un proyecto quedas como manager. Después puedes añadir al equipo desde “Equipo”.
        </p>
      </div>
    </Modal>
  )
}

export function ArchivedProjectsModal({
  onClose,
  onOpenProject,
}: {
  onClose: () => void
  onOpenProject: (projectId: string) => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const archived = data.projects.filter((project) => project.archived)

  async function restore(project: Project) {
    if (await actions.unarchiveProject(project.id)) {
      notify(`${project.name} restaurado`)
      actions.setProject(project.id)
      onOpenProject(project.id)
    }
  }

  return (
    <Modal
      title="Proyectos archivados"
      description="Puedes restaurar un proyecto cuando lo necesites."
      onClose={onClose}
      width={520}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      {archived.length === 0 ? (
        <p className="members__hint">No hay proyectos archivados.</p>
      ) : (
        <div className="members__list">
          {archived.map((project) => (
            <div className="member-row" key={project.id}>
              <span className="project-key">{project.key}</span>
              <span className="member-row__identity">
                <span className="member-row__name">{project.name}</span>
                <span className="member-row__role">{project.members.length} personas</span>
              </span>
              {canManageProject(project) ? (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => void restore(project)}
                >
                  <RotateCcw size={13} strokeWidth={1.9} aria-hidden="true" />
                  Restaurar
                </button>
              ) : (
                <span className="role-badge">Solo manager</span>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
