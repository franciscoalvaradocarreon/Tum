import { useState } from 'react'
import { CornerDownRight } from 'lucide-react'
import type { IssueType, Priority, Project } from '../types'
import { PRIORITY_META, TYPE_META } from '../types'
import { useWorkspace } from '../store/store'
import { activeSprint, epics, nextSprint, workItems } from '../lib/selectors'
import { Avatar, Modal, PriorityIcon, SelectMenu, TypeIcon, useToast } from './ui'

export function CreateIssueModal({
  project,
  defaultSprintId,
  defaultType = 'story',
  defaultParentId,
  defaultEpicId,
  defaultTitle,
  defaultDescription,
  onClose,
  onCreated,
}: {
  project: Project
  defaultSprintId?: string | null
  defaultType?: IssueType
  defaultParentId?: string | null
  defaultEpicId?: string | null
  defaultTitle?: string
  defaultDescription?: string
  onClose: () => void
  onCreated: (key: string) => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const sprint = activeSprint(data, project.id)
  const future = nextSprint(data, project.id)
  const [typeId, setTypeId] = useState(
    project.issueTypes.find((item) => item.baseType === defaultType)?.id
      ?? project.issueTypes.find((item) => item.baseType === 'story')?.id
      ?? project.issueTypes[0]?.id
      ?? '',
  )
  const selectedType = project.issueTypes.find((item) => item.id === typeId) ?? project.issueTypes[0]
  const type: IssueType = selectedType?.baseType ?? defaultType
  const [title, setTitle] = useState(defaultTitle ?? '')
  const [description, setDescription] = useState(defaultDescription ?? '')
  const [assignee, setAssignee] = useState<string>(data.currentUserId)
  const [priority, setPriority] = useState<Priority>('medium')
  const [points, setPoints] = useState(3)
  const [sprintId, setSprintId] = useState<string>(
    defaultSprintId === undefined ? (sprint?.id ?? 'backlog') : (defaultSprintId ?? 'backlog'),
  )
  const [epicId, setEpicId] = useState(defaultEpicId ?? 'none')
  const [parentId, setParentId] = useState(defaultParentId ?? 'none')
  const [versionId, setVersionId] = useState('none')
  const [componentId, setComponentId] = useState('none')
  const [labels, setLabels] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const epicOptions = [
    { value: 'none', label: 'Sin épica' },
    ...epics(data, project.id).map((epic) => ({
      value: epic.id,
      label: `${epic.key} · ${epic.title}`,
    })),
  ]
  const parentOptions = workItems(data, project.id).map((item) => ({
    value: item.id,
    label: `${item.key} · ${item.title}`,
  }))
  const selectedParent = data.issues.find((issue) => issue.id === parentId)

  function selectType(nextId: string) {
    setTypeId(nextId)
    const next = project.issueTypes.find((item) => item.id === nextId)?.baseType ?? defaultType
    if (next === 'epic') {
      setEpicId('none')
      setParentId('none')
      setSprintId('backlog')
    }
    if (next === 'subtask') {
      setEpicId('none')
      if (parentId === 'none' && selectedParent) setParentId(selectedParent.id)
    }
  }

  const sprintOptions = [
    { value: 'backlog', label: 'Backlog', hint: 'Sin sprint' },
    ...(sprint ? [{ value: sprint.id, label: sprint.name, hint: 'En curso' }] : []),
    ...(future ? [{ value: future.id, label: future.name, hint: 'Próximo' }] : []),
  ]

  async function submit() {
    if (!title.trim() || submitting) return
    if (type === 'subtask' && parentId === 'none') return
    setSubmitting(true)
    const issueKey = await actions.createIssue(project.id, {
      title,
      description,
      type,
      priority,
      assigneeId: assignee === 'none' ? null : assignee,
      points,
      labels: Array.from(
        new Set(
          labels
            .split(',')
            .map((label) => label.trim().toLowerCase())
            .filter(Boolean),
        ),
      ),
      sprintId: type === 'epic' || type === 'subtask' ? null : sprintId === 'backlog' ? null : sprintId,
      epicId: type === 'epic' || type === 'subtask' || epicId === 'none' ? null : epicId,
      parentId: type === 'subtask' && parentId !== 'none' ? parentId : null,
      versionId: versionId === 'none' ? null : versionId,
      componentId: componentId === 'none' ? null : componentId,
      issueTypeId: selectedType?.id ?? null,
    })
    setSubmitting(false)
    if (!issueKey) return
    notify(`${issueKey} creada`)
    onCreated(issueKey)
  }

  const typeLabel = selectedType?.name ?? TYPE_META[type].label

  return (
    <Modal
      title={`Nueva ${typeLabel.toLowerCase()}`}
      description={`${project.name} · ${project.description}`}
      onClose={onClose}
      width={620}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="create-issue-form"
            className="btn btn--primary"
            disabled={!title.trim() || submitting || (type === 'subtask' && parentId === 'none')}
          >
            {submitting ? 'Creando…' : `Crear ${typeLabel.toLowerCase()}`}
          </button>
        </>
      }
    >
      <form
        id="create-issue-form"
        className="create-form"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className="form-field">
          <span className="field__label">Tipo</span>
          <SelectMenu
            ariaLabel="Tipo"
            value={typeId}
            options={project.issueTypes.map((item) => ({
              value: item.id,
              label: item.name,
              icon: <TypeIcon type={item.baseType} />,
            }))}
            onChange={selectType}
          />
        </div>

        {type === 'subtask' && (
          <div className="form-field">
            <span className="field__label">Tarea padre</span>
            <SelectMenu
              ariaLabel="Tarea padre"
              value={parentId}
              options={parentOptions}
              onChange={setParentId}
            />
            {parentOptions.length === 0 && (
              <span className="form-hint">Primero crea una historia, tarea o bug para colgar la subtarea.</span>
            )}
          </div>
        )}

        {(type === 'story' || type === 'task' || type === 'bug') && epicOptions.length > 1 && (
          <div className="form-field">
            <span className="field__label">Épica</span>
            <SelectMenu ariaLabel="Épica" value={epicId} options={epicOptions} onChange={setEpicId} />
          </div>
        )}

        <label className="form-field">
          <span className="field__label">Título</span>
          <input
            className="input input--lg"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Qué hay que hacer y para quién"
            data-autofocus
            required
          />
        </label>

        <label className="form-field">
          <span className="field__label">Descripción</span>
          <textarea
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Contexto, criterios de aceptación o enlaces"
          />
        </label>

        <div className="form-grid">
          <div className="form-field">
            <span className="field__label">Responsable</span>
            <SelectMenu
              ariaLabel="Responsable"
              value={assignee}
              options={[
                { value: 'none', label: 'Sin asignar', icon: <Avatar member={null} size="xs" /> },
                ...data.members
                  .filter((member) => project.members.some((membership) => membership.userId === member.id))
                  .map((member) => ({
                    value: member.id,
                    label: member.name,
                    icon: <Avatar member={member} size="xs" />,
                  })),
              ]}
              onChange={setAssignee}
            />
          </div>

          <div className="form-field">
            <span className="field__label">Prioridad</span>
            <SelectMenu
              ariaLabel="Prioridad"
              value={priority}
              options={(Object.keys(PRIORITY_META) as Priority[]).map((item) => ({
                value: item,
                label: PRIORITY_META[item].label,
                icon: <PriorityIcon priority={item} />,
              }))}
              onChange={setPriority}
            />
          </div>

          {type !== 'epic' && (
            <div className="form-field">
              <span className="field__label">Puntos</span>
              <SelectMenu
                ariaLabel="Puntos"
                value={String(points)}
                options={[1, 2, 3, 5, 8, 13].map((value) => ({
                  value: String(value),
                  label: `${value} ${value === 1 ? 'punto' : 'puntos'}`,
                }))}
                onChange={(value) => setPoints(Number(value))}
              />
            </div>
          )}
        </div>

        {type !== 'epic' && type !== 'subtask' && (
          <div className="form-field">
            <span className="field__label">Sprint</span>
            <SelectMenu
              ariaLabel="Sprint"
              value={sprintId}
              options={sprintOptions}
              onChange={setSprintId}
            />
          </div>
        )}

        {type === 'subtask' && selectedParent && (
          <p className="form-hint">
            <CornerDownRight size={13} strokeWidth={1.9} aria-hidden="true" /> Hereda el sprint de{' '}
            <strong>{selectedParent.key}</strong>.
          </p>
        )}

        <label className="form-field">
          <span className="field__label">Etiquetas</span>
          <input
            className="input"
            value={labels}
            onChange={(event) => setLabels(event.target.value)}
            placeholder="pagos, clientes"
          />
        </label>

        {(project.versions.length > 0 || project.components.length > 0) && (
          <div className="form-grid form-grid--planning">
            {project.versions.length > 0 && (
              <div className="form-field">
                <span className="field__label">Versión</span>
                <SelectMenu
                  ariaLabel="Versión"
                  value={versionId}
                  options={[
                    { value: 'none', label: 'Sin versión' },
                    ...project.versions.map((version) => ({
                      value: version.id,
                      label: version.name,
                    })),
                  ]}
                  onChange={setVersionId}
                />
              </div>
            )}
            {project.components.length > 0 && (
              <div className="form-field">
                <span className="field__label">Componente</span>
                <SelectMenu
                  ariaLabel="Componente"
                  value={componentId}
                  options={[
                    { value: 'none', label: 'Sin componente' },
                    ...project.components.map((component) => ({
                      value: component.id,
                      label: component.name,
                    })),
                  ]}
                  onChange={setComponentId}
                />
              </div>
            )}
          </div>
        )}

        <p className="form-hint">
          <TypeIcon type={type} /> Se añadirá a{' '}
          {type === 'epic'
            ? 'la lista de épicas'
            : type === 'subtask'
              ? selectedParent
                ? `${selectedParent.key}`
                : 'una tarea padre'
              : sprintOptions.find((option) => option.value === sprintId)?.label ?? 'Backlog'}{' '}
          · {TYPE_META[type].label}
        </p>
      </form>
    </Modal>
  )
}
