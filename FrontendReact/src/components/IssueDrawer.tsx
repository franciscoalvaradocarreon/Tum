import { Copy, CornerDownRight, Eye, EyeOff, Link2, Lock, LockKeyhole, MessageSquare, Paperclip, Plus, SquarePen, Tag, Ticket as TicketIcon, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Attachment, Comment, CustomField, Issue, IssueLinkType, IssueType, Priority, Project, Ticket } from '../types'
import { PRIORITY_META, TYPE_META, isCompletedStatus } from '../types'
import { useWorkspace } from '../store/store'
import { activeSprint, canCommentProject, canEditProject, epics, memberById, openBlockers, projectSprints } from '../lib/selectors'
import { formatDay, formatRelative } from '../lib/date'
import { buildIssueSignals } from '../lib/issueSignals'
import { api } from '../lib/api'
import { Avatar, Modal, PriorityIcon, SelectMenu, StatusDot, TypeIcon, useToast } from './ui'
import { IssueSignals } from './IssueSignals'

const POINT_STEPS = [1, 2, 3, 5, 8, 13]

const LINK_LABEL: Record<IssueLinkType, { forward: string; backward: string }> = {
  blocks: { forward: 'Bloquea a', backward: 'Bloqueado por' },
  relates: { forward: 'Se relaciona con', backward: 'Se relaciona con' },
  duplicates: { forward: 'Duplica a', backward: 'Duplicado por' },
}

const HISTORY_FIELD: Record<string, string> = {
  created: 'Creación',
  title: 'Título',
  description: 'Descripción',
  type: 'Tipo',
  status: 'Estado',
  priority: 'Prioridad',
  assignee: 'Responsable',
  sprint: 'Sprint',
  labels: 'Etiquetas',
  epic: 'Épica',
  parent: 'Padre',
  points: 'Puntos',
  version: 'Versión',
  component: 'Componente',
  startDate: 'Fecha de inicio',
  dueDate: 'Fecha de vencimiento',
  moveUndo: 'Movimiento deshecho',
  moveRedo: 'Movimiento rehecho',
}

export function IssueDrawer({
  issue,
  project,
  onClose,
  onOpenIssue,
  onCreateIssue,
}: {
  issue: Issue
  project: Project
  onClose: () => void
  onOpenIssue?: (key: string) => void
  onCreateIssue?: (options: {
    type: IssueType
    parentId?: string
    epicId?: string
    sprintId?: string | null
  }) => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const readOnly = !canEditProject(project)
  const canComment = canCommentProject(project)
  const [editing, setEditing] = useState(false)
  const [description, setDescription] = useState(issue.description)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState(issue.title)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [comment, setComment] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [uploading, setUploading] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [commentToDelete, setCommentToDelete] = useState<Comment | null>(null)
  const [customFields, setCustomFields] = useState<CustomField[]>([])
  const [customValues, setCustomValues] = useState<Record<string, string>>({})
  const [customDraft, setCustomDraft] = useState<Record<string, string>>({})
  const [customEditing, setCustomEditing] = useState(false)
  const [customBusy, setCustomBusy] = useState(false)
  const [mention, setMention] = useState<{ start: number; query: string; index: number } | null>(null)
  const commentRef = useRef<HTMLTextAreaElement>(null)
  const issueFileInput = useRef<HTMLInputElement>(null)
  const commentFileInput = useRef<HTMLInputElement>(null)
  const [addingLabel, setAddingLabel] = useState(false)
  const [labelDraft, setLabelDraft] = useState('')
  const [linkedTickets, setLinkedTickets] = useState<Ticket[]>([])
  const [linkType, setLinkType] = useState<IssueLinkType>('relates')
  const [linkTarget, setLinkTarget] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const confirmRef = useRef(confirmDelete)
  confirmRef.current = confirmDelete
  const currentUser = memberById(data, data.currentUserId)
  const reporter = memberById(data, issue.reporterId)
  const sprint = issue.sprintId ? data.sprints.find((item) => item.id === issue.sprintId) : null
  const projectSprintList = projectSprints(data, project.id)
  const active = activeSprint(data, project.id)
  const parent = issue.parentId ? data.issues.find((item) => item.id === issue.parentId) ?? null : null
  const projectEpicList = epics(data, project.id)
  const customType = project.issueTypes.find((type) => type.id === issue.issueTypeId)
  const children =
    issue.type === 'epic'
      ? data.issues.filter((item) => item.epicId === issue.id && item.type !== 'subtask')
      : data.issues.filter((item) => item.parentId === issue.id)
  const childDone = children.filter((item) => isCompletedStatus(item.status)).length
  const issueLinks = data.links
    .filter((link) => link.sourceId === issue.id || link.targetId === issue.id)
    .map((link) => {
      const outgoing = link.sourceId === issue.id
      const other = data.issues.find((item) => item.id === (outgoing ? link.targetId : link.sourceId))
      return { ...link, outgoing, other }
    })
    .filter((link) => link.other)
  const history = data.history.filter((entry) => entry.issueId === issue.id)
  const blockers = openBlockers(data, issue.id)
  const issueSignals = buildIssueSignals(data, project.id).get(issue.id) ?? []
  const linkTargets = data.issues
    .filter((item) => item.projectId === project.id && item.id !== issue.id)
    .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }))

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !confirmRef.current) closeRef.current()
      if (event.key !== 'Tab' || confirmRef.current || !panelRef.current) return
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button, input, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('disabled'))
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    panelRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [])

  const pointOptions = Array.from(new Set([...POINT_STEPS, issue.points])).sort((a, b) => a - b)
  const currentColumnId =
    issue.columnId
    ?? project.statuses.find((status) => status.legacyStatus === issue.status)?.id
    ?? project.statuses[0]?.id
    ?? ''
  const statusOptions = [...project.statuses]
    .sort((left, right) => left.position - right.position)
    .map((status) => ({
      value: status.id,
      label: status.name,
      icon: <StatusDot status={status.legacyStatus} />,
    }))

  useEffect(() => {
    let active = true
    api.issueAttachments(issue.id)
      .then((items) => {
        if (active) setAttachments(items)
      })
      .catch(() => {
        if (active) setAttachments([])
      })
    return () => {
      active = false
    }
  }, [issue.id])

  async function refreshAttachments() {
    try {
      setAttachments(await api.issueAttachments(issue.id))
    } catch {
      // La lista se mantiene si falla una recarga.
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([api.customFields(project.id), api.issueCustomValues(issue.id)])
      .then(([fields, values]) => {
        if (!active) return
        setCustomFields(fields)
        setCustomValues(values)
        setCustomDraft(values)
      })
      .catch(() => {
        if (active) setCustomFields([])
      })
    return () => {
      active = false
    }
  }, [issue.id, project.id])

  useEffect(() => {
    let active = true
    void api.ticketsForIssue(issue.id).then((result) => { if (active) setLinkedTickets(result) }).catch(() => undefined)
    return () => { active = false }
  }, [issue.id])

  async function saveCustomFields() {
    if (customBusy) return
    setCustomBusy(true)
    try {
      const saved = await api.updateIssueCustomValues(issue.id, customDraft)
      setCustomValues(saved)
      setCustomDraft(saved)
      setCustomEditing(false)
      notify('Campos guardados')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudieron guardar los campos')
    } finally {
      setCustomBusy(false)
    }
  }

  async function uploadFiles(files: File[], commentId?: string) {
    if (!files.length) return
    setUploading(true)
    try {
      for (const file of files) await api.uploadAttachment(issue.id, file, commentId)
      await refreshAttachments()
      notify(files.length === 1 ? 'Archivo adjuntado' : 'Archivos adjuntados')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo adjuntar el archivo.')
    } finally {
      setUploading(false)
    }
  }

  async function removeAttachment(attachment: Attachment) {
    try {
      await api.deleteAttachment(attachment.id)
      setAttachments((current) => current.filter((item) => item.id !== attachment.id))
      notify('Adjunto eliminado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo eliminar el adjunto.')
    }
  }

  async function downloadAttachment(attachment: Attachment) {
    try {
      await api.downloadAttachment(attachment.id, attachment.name)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo descargar el archivo.')
    }
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  function updateMention(value: string, caret: number) {
    const before = value.slice(0, caret)
    const at = before.lastIndexOf('@')
    if (at < 0) {
      setMention(null)
      return
    }
    const query = before.slice(at + 1)
    const boundary = at === 0 || /\s/.test(before.charAt(at - 1))
    if (!boundary || !/^[\p{L}\p{N}._-]*$/u.test(query)) {
      setMention(null)
      return
    }
    setMention({ start: at, query, index: 0 })
  }

  function mentionMembers() {
    if (!mention) return []
    const query = mention.query.toLowerCase()
    return data.members
      .filter((member) => member.id !== data.currentUserId && member.name.toLowerCase().includes(query))
      .slice(0, 6)
  }

  function chooseMention(name: string) {
    if (!mention) return
    const after = comment.slice(mention.start + mention.query.length + 1)
    const next = `${comment.slice(0, mention.start)}@${name} ${after}`
    const caret = mention.start + name.length + 2
    setComment(next)
    setMention(null)
    requestAnimationFrame(() => {
      commentRef.current?.focus()
      commentRef.current?.setSelectionRange(caret, caret)
    })
  }

  async function submitComment() {
    if (!comment.trim() || uploading) return
    const commentId = await actions.addComment(issue.id, comment)
    if (!commentId) return
    if (pendingFiles.length) {
      await uploadFiles(pendingFiles, commentId)
      setPendingFiles([])
    }
    setComment('')
  }

  async function saveComment(commentId: string) {
    if (!commentDraft.trim() || !issue.id) return
    if (await actions.updateComment(issue.id, commentId, commentDraft)) {
      setEditingCommentId(null)
      setCommentDraft('')
      notify('Comentario actualizado')
    }
  }

  async function removeComment() {
    if (!commentToDelete) return
    if (await actions.deleteComment(issue.id, commentToDelete.id)) {
      notify('Comentario eliminado')
      setCommentToDelete(null)
    }
  }

  async function submitLabel() {
    const additions = labelDraft
      .split(',')
      .map((label) => label.trim().toLowerCase())
      .filter(Boolean)
    const labels = Array.from(new Set([...issue.labels, ...additions]))
    setLabelDraft('')
    setAddingLabel(false)
    await actions.updateIssue(issue, { labels })
  }

  async function saveTitle() {
    const title = titleDraft.trim()
    if (!title) return
    if (await actions.updateIssue(issue, { title })) setEditingTitle(false)
  }

  async function saveDescription() {
    if (await actions.updateIssue(issue, { description })) setEditing(false)
  }

  async function removeIssue() {
    if (await actions.deleteIssue(issue.id)) {
      notify(`${issue.key} eliminada`)
      onClose()
    }
  }

  async function cloneIssue() {
    const key = await actions.cloneIssue(issue.id)
    if (key) {
      notify(`${key} creada como copia`)
      onOpenIssue?.(key)
    }
  }

  async function addLink() {
    if (!linkTarget) return
    if (await actions.addIssueLink(issue.id, linkTarget, linkType)) {
      notify('Enlace añadido')
      setLinkTarget('')
    } else {
      notify('No se pudo enlazar: revisa si la dependencia crea un ciclo')
    }
  }

  async function undoMove() {
    if (await actions.undoIssueMove(issue.id)) notify('Movimiento deshecho')
  }

  async function redoMove() {
    if (await actions.redoIssueMove(issue.id)) notify('Movimiento rehecho')
  }

  function historyText(entry: (typeof history)[number]) {
    if (entry.field === 'created') return `creó ${entry.newValue ?? 'la incidencia'}`
    const field = HISTORY_FIELD[entry.field] ?? entry.field
    if (!entry.oldValue) return `añadió ${field.toLowerCase()}: ${entry.newValue ?? ''}`
    if (!entry.newValue) return `quitó ${field.toLowerCase()}: ${entry.oldValue}`
    return `cambió ${field.toLowerCase()}: ${entry.oldValue} → ${entry.newValue}`
  }

  function shorten(value: string | null) {
    if (!value) return ''
    return value.length > 72 ? `${value.slice(0, 69)}…` : value
  }

  return (
    <div className="drawer-layer">
      <div className="drawer-scrim" onClick={onClose} aria-hidden="true" />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`${issue.key}: ${issue.title}`}
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="drawer__head">
          <span className="drawer__key">
            <TypeIcon type={issue.type} />
            {issue.key}
          </span>
          <span className="drawer__context">
            {project.name} <span aria-hidden="true">/</span> {sprint?.name ?? 'Backlog'}
          </span>
          <span className="drawer__head-spacer" />
          <button
            type="button"
            className="icon-btn"
            onClick={() => void actions.watchIssue(issue.id, issue.watching)}
            aria-label={issue.watching ? 'Dejar de seguir' : 'Seguir tarea'}
            title={issue.watching ? 'Dejar de seguir' : 'Seguir tarea'}
          >
            {issue.watching ? <EyeOff size={15} strokeWidth={1.8} /> : <Eye size={15} strokeWidth={1.8} />}
          </button>
          {!readOnly && (
            <button type="button" className="icon-btn" onClick={() => void cloneIssue()} aria-label="Clonar tarea" title="Clonar tarea">
              <Copy size={15} strokeWidth={1.8} />
            </button>
          )}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={17} strokeWidth={1.8} />
          </button>
        </header>

        <div className="drawer__body">
          <div className="drawer__main">
            {editingTitle ? (
              <div className="title-edit">
                <textarea
                  className="textarea title-input"
                  value={titleDraft}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  aria-label="Título de la tarea"
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.stopPropagation()
                      setEditingTitle(false)
                      setTitleDraft(issue.title)
                    }
                    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                      event.preventDefault()
                      saveTitle()
                    }
                  }}
                />
                <div className="title-edit__actions">
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => {
                      setEditingTitle(false)
                      setTitleDraft(issue.title)
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={saveTitle}
                    disabled={!titleDraft.trim()}
                  >
                    Guardar
                  </button>
                </div>
              </div>
            ) : (
              <div className="drawer__title-row">
                <h2 className="drawer__title">{issue.title}</h2>
                {!readOnly && (
                  <button
                    type="button"
                    className="icon-btn drawer__title-edit"
                    aria-label="Editar título"
                    title="Editar título"
                    onClick={() => {
                      setTitleDraft(issue.title)
                      setEditingTitle(true)
                    }}
                  >
                    <SquarePen size={15} strokeWidth={1.8} />
                  </button>
                )}
              </div>
            )}

            {readOnly && (
              <div className="readonly-banner">
                <Lock size={13} strokeWidth={1.9} aria-hidden="true" />
                {canComment && !readOnly ? 'Solo lectura para editar, pero puedes comentar.' : 'Solo lectura. Pide a un manager del proyecto que te añada al equipo para editar.'}
              </div>
            )}

            <IssueSignals signals={issueSignals.filter((signal) => signal.kind !== 'blocked')} detailed />

            {blockers.length > 0 && (
              <div className="blocked-banner">
                <LockKeyhole size={13} strokeWidth={1.9} aria-hidden="true" />
                <span>
                  Bloqueada por{' '}
                  {blockers.map((blocker, index) => (
                    <span key={blocker.id}>
                      {index > 0 && ', '}
                      <button type="button" className="link-inline" onClick={() => onOpenIssue?.(blocker.key)}>
                        {blocker.key}
                      </button>
                    </span>
                  ))}
                </span>
              </div>
            )}

            <section className="drawer__section">
              <div className="drawer__section-head">
                <h3>Descripción</h3>
                {!editing && !readOnly && (
                  <button type="button" className="btn btn--quiet btn--sm" onClick={() => setEditing(true)}>
                    Editar
                  </button>
                )}
              </div>
              {editing ? (
                <div className="description-edit">
                  <textarea
                    className="textarea"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Añade contexto, criterios de aceptación o enlaces"
                    aria-label="Descripción"
                    autoFocus
                  />
                  <div className="description-edit__actions">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => {
                        setDescription(issue.description)
                        setEditing(false)
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => {
                        void saveDescription()
                      }}
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              ) : (
                <p className={`prose ${issue.description ? '' : 'prose--muted'}`}>
                  {issue.description
                    || (readOnly
                      ? 'Sin descripción.'
                      : 'Sin descripción. Añade el contexto para que el equipo pueda empezar.')}
                </p>
              )}
            </section>

            <section className="drawer__section">
              <div className="drawer__section-head">
                <h3>Adjuntos <span className="count">{attachments.filter((item) => !item.commentId).length}</span></h3>
                {!readOnly && (
                  <>
                    <input
                      ref={issueFileInput}
                      type="file"
                      className="visually-hidden"
                      multiple
                      onChange={(event) => {
                        const files = Array.from(event.target.files ?? [])
                        event.target.value = ''
                        void uploadFiles(files)
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={uploading}
                      onClick={() => issueFileInput.current?.click()}
                    >
                      <Paperclip size={13} strokeWidth={2} aria-hidden="true" />
                      {uploading ? 'Subiendo…' : 'Adjuntar'}
                    </button>
                  </>
                )}
              </div>
              {attachments.filter((item) => !item.commentId).length > 0 ? (
                <div className="attachment-list">
                  {attachments.filter((item) => !item.commentId).map((attachment) => (
                    <div className="attachment-row" key={attachment.id}>
                      <Paperclip size={14} strokeWidth={1.8} aria-hidden="true" />
                      <button type="button" className="attachment-row__name" onClick={() => void downloadAttachment(attachment)}>
                        {attachment.name}
                      </button>
                      <span className="attachment-row__size">{formatSize(attachment.size)}</span>
                      {!readOnly && attachment.uploadedById === data.currentUserId && (
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm"
                          aria-label={`Eliminar ${attachment.name}`}
                          onClick={() => void removeAttachment(attachment)}
                        >
                          <Trash2 size={13} strokeWidth={1.8} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="comment-empty">Sin adjuntos. Puedes subir imágenes, PDF, texto u hojas de cálculo.</p>
              )}
            </section>

            {customFields.length > 0 && (
              <section className="drawer__section">
                <div className="drawer__section-head">
                  <h3>Campos</h3>
                  {!readOnly && !customEditing && (
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setCustomEditing(true)}>
                      Editar
                    </button>
                  )}
                </div>
                <div className="custom-values">
                  {customFields.map((field) => (
                    <label className="custom-value" key={field.id}>
                      <span className="custom-value__label">{field.name}</span>
                      {customEditing && !readOnly ? (
                        field.type === 'select' ? (
                          <SelectMenu
                            ariaLabel={field.name}
                            value={customDraft[field.id] ?? ''}
                            options={[{ value: '', label: 'Sin valor' }, ...field.options.map((option) => ({ value: option, label: option }))]}
                            onChange={(value) => setCustomDraft((current) => ({ ...current, [field.id]: value }))}
                          />
                        ) : (
                          <input
                            className="input"
                            type={field.type === 'number' ? 'number' : 'text'}
                            value={customDraft[field.id] ?? ''}
                            onChange={(event) => setCustomDraft((current) => ({ ...current, [field.id]: event.target.value }))}
                            aria-label={field.name}
                          />
                        )
                      ) : (
                        <span className="custom-value__value">
                          {customValues[field.id] || '—'}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
                {customEditing && !readOnly && (
                  <div className="custom-values__actions">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => {
                        setCustomDraft(customValues)
                        setCustomEditing(false)
                      }}
                    >
                      Cancelar
                    </button>
                    <button type="button" className="btn btn--primary btn--sm" disabled={customBusy} onClick={() => void saveCustomFields()}>
                      {customBusy ? 'Guardando…' : 'Guardar campos'}
                    </button>
                  </div>
                )}
              </section>
            )}

            {issue.type === 'subtask' ? (
              <section className="drawer__section">
                <div className="drawer__section-head">
                  <h3>Tarea padre</h3>
                </div>
                {parent ? (
                  <button
                    type="button"
                    className="hierarchy-row"
                    onClick={() => onOpenIssue?.(parent.key)}
                  >
                    <TypeIcon type={parent.type} />
                    <span className="hierarchy-row__key">{parent.key}</span>
                    <span className="hierarchy-row__title">{parent.title}</span>
                    <StatusDot status={parent.status} />
                  </button>
                ) : (
                  <p className="comment-empty">La tarea padre ya no existe.</p>
                )}
              </section>
            ) : (
              <section className="drawer__section">
                <div className="drawer__section-head">
                  <h3>
                    {issue.type === 'epic' ? 'Historias' : 'Subtareas'}{' '}
                    <span className="count">
                      {issue.type === 'epic' ? children.length : `${childDone}/${children.length}`}
                    </span>
                  </h3>
                  {!readOnly && onCreateIssue && (
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() =>
                        onCreateIssue(
                          issue.type === 'epic'
                            ? { type: 'story', epicId: issue.id, sprintId: null }
                            : { type: 'subtask', parentId: issue.id, sprintId: issue.sprintId },
                        )
                      }
                    >
                      <Plus size={13} strokeWidth={2} aria-hidden="true" />
                      {issue.type === 'epic' ? 'Historia' : 'Subtarea'}
                    </button>
                  )}
                </div>

                {children.length > 0 ? (
                  <div className="hierarchy-list">
                    {children.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        className="hierarchy-row"
                        onClick={() => onOpenIssue?.(child.key)}
                      >
                        <TypeIcon type={child.type} />
                        <span className="hierarchy-row__key">{child.key}</span>
                        <span className="hierarchy-row__title">{child.title}</span>
                        <StatusDot status={child.status} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="comment-empty">
                    {issue.type === 'epic'
                      ? 'Todavía no hay historias en esta épica.'
                      : 'Sin subtareas. Divide el trabajo cuando haga falta.'}
                  </p>
                )}
              </section>
            )}

            {linkedTickets.length > 0 && (
              <section className="drawer__section">
                <div className="drawer__section-head">
                  <h3>Tickets vinculados <span className="count">{linkedTickets.length}</span></h3>
                </div>
                <div className="drawer__tickets">
                  {linkedTickets.map((ticket) => (
                    <button
                      key={ticket.id}
                      type="button"
                      className="drawer__ticket"
                      onClick={() => {
                        sessionStorage.setItem('tum.openTicket', ticket.id)
                        onClose()
                        window.location.hash = '#/tickets'
                      }}
                    >
                      <TicketIcon size={13} strokeWidth={1.8} />
                      <span className="drawer__ticket-key">{ticket.key}</span>
                      <span className="drawer__ticket-title">{ticket.title}</span>
                      <span className={`badge badge--${ticket.status}`}>{ticket.status}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="drawer__section">
              <div className="drawer__section-head">
                <h3>Comentarios <span className="count">{issue.comments.length}</span></h3>
              </div>

              <div className="comment-list">
                {issue.comments.map((item) => {
                  const author = memberById(data, item.authorId)
                  const canEdit = !readOnly && item.authorId === data.currentUserId
                  const canDelete = !readOnly && (item.authorId === data.currentUserId || project.role === 'manager')
                  return (
                    <div className="comment" key={item.id}>
                      <Avatar member={author} size="md" />
                      <div className="comment__body">
                        <div className="comment__head">
                          <span className="comment__author">{author?.name ?? 'Alguien'}</span>
                          <span className="comment__time">
                            {formatRelative(item.createdAt)}
                            {item.editedAt ? ' · editado' : ''}
                          </span>
                          {(canEdit || canDelete) && (
                            <span className="comment__actions">
                              {canEdit && (
                                <button
                                  type="button"
                                  className="icon-btn icon-btn--sm"
                                  aria-label="Editar comentario"
                                  title="Editar comentario"
                                  onClick={() => {
                                    setEditingCommentId(item.id)
                                    setCommentDraft(item.body)
                                  }}
                                >
                                  <SquarePen size={13} strokeWidth={1.8} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  className="icon-btn icon-btn--sm"
                                  aria-label="Eliminar comentario"
                                  title="Eliminar comentario"
                                  onClick={() => setCommentToDelete(item)}
                                >
                                  <Trash2 size={13} strokeWidth={1.8} />
                                </button>
                              )}
                            </span>
                          )}
                        </div>
                        {editingCommentId === item.id ? (
                          <div className="comment__edit">
                            <textarea
                              className="textarea textarea--composer"
                              value={commentDraft}
                              onChange={(event) => setCommentDraft(event.target.value)}
                              aria-label="Editar comentario"
                              autoFocus
                            />
                            <div className="comment__edit-actions">
                              <button
                                type="button"
                                className="btn btn--quiet btn--sm"
                                onClick={() => {
                                  setEditingCommentId(null)
                                  setCommentDraft('')
                                }}
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                className="btn btn--primary btn--sm"
                                disabled={!commentDraft.trim()}
                                onClick={() => void saveComment(item.id)}
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="comment__text">{item.body}</p>
                        )}
                        {attachments.filter((attachment) => attachment.commentId === item.id).length > 0 && (
                          <div className="comment__attachments">
                            {attachments.filter((attachment) => attachment.commentId === item.id).map((attachment) => (
                              <div className="attachment-row attachment-row--compact" key={attachment.id}>
                                <Paperclip size={13} strokeWidth={1.8} aria-hidden="true" />
                                <button type="button" className="attachment-row__name" onClick={() => void downloadAttachment(attachment)}>
                                  {attachment.name}
                                </button>
                                <span className="attachment-row__size">{formatSize(attachment.size)}</span>
                                {!readOnly && attachment.uploadedById === data.currentUserId && (
                                  <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    aria-label={`Eliminar ${attachment.name}`}
                                    onClick={() => void removeAttachment(attachment)}
                                  >
                                    <Trash2 size={13} strokeWidth={1.8} />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
                {issue.comments.length === 0 && (
                  <p className="comment-empty">Todavía no hay comentarios. El primero suele aclarar el alcance.</p>
                )}
              </div>

              {canComment && (
                <form
                  className="composer"
                  onSubmit={(event) => {
                    event.preventDefault()
                    submitComment()
                  }}
                >
                  <Avatar member={currentUser} size="md" />
                  <div className="composer__main">
                    <textarea
                      ref={commentRef}
                      className="textarea textarea--composer"
                      value={comment}
                      onChange={(event) => {
                        setComment(event.target.value)
                        updateMention(event.target.value, event.target.selectionStart)
                      }}
                      placeholder="Escribe un comentario. Usa @Nombre para mencionar."
                      aria-label="Comentario"
                      onBlur={() => window.setTimeout(() => setMention(null), 120)}
                      onKeyDown={(event) => {
                        const suggestions = mentionMembers()
                        if (mention && suggestions.length > 0) {
                          if (event.key === 'ArrowDown') {
                            event.preventDefault()
                            setMention({ ...mention, index: (mention.index + 1) % suggestions.length })
                            return
                          }
                          if (event.key === 'ArrowUp') {
                            event.preventDefault()
                            setMention({ ...mention, index: (mention.index - 1 + suggestions.length) % suggestions.length })
                            return
                          }
                          if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
                            event.preventDefault()
                            chooseMention(suggestions[mention.index]?.name ?? suggestions[0].name)
                            return
                          }
                          if (event.key === 'Escape') {
                            setMention(null)
                            return
                          }
                        }
                        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                          event.preventDefault()
                          submitComment()
                        }
                      }}
                    />
                    {mention && mentionMembers().length > 0 && (
                      <div className="mention-menu" role="listbox" aria-label="Menciones">
                        {mentionMembers().map((member, index) => (
                          <button
                            type="button"
                            role="option"
                            aria-selected={index === mention.index}
                            className={`mention-option ${index === mention.index ? 'mention-option--active' : ''}`}
                            key={member.id}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => chooseMention(member.name)}
                          >
                            <span className="mention-option__name">{member.name}</span>
                            <span className="mention-option__role">{member.role}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="composer__actions">
                      <span className="composer__hint">Ctrl Enter para enviar</span>
                      <input
                        ref={commentFileInput}
                        type="file"
                        className="visually-hidden"
                        multiple
                        onChange={(event) => {
                          const files = Array.from(event.target.files ?? [])
                          event.target.value = ''
                          setPendingFiles((current) => [...current, ...files])
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={() => commentFileInput.current?.click()}
                        disabled={uploading}
                      >
                        <Paperclip size={13} strokeWidth={2} aria-hidden="true" />
                        Adjuntar
                      </button>
                      <button type="submit" className="btn btn--primary btn--sm" disabled={!comment.trim() || uploading}>
                        {uploading ? 'Subiendo…' : 'Comentar'}
                      </button>
                    </div>
                    {pendingFiles.length > 0 && (
                      <div className="composer__files">
                        {pendingFiles.map((file, index) => (
                          <span className="composer__file" key={`${file.name}-${index}`}>
                            <Paperclip size={12} strokeWidth={1.8} aria-hidden="true" />
                            {file.name}
                            <button
                              type="button"
                              aria-label={`Quitar ${file.name}`}
                              onClick={() => setPendingFiles((current) => current.filter((_, position) => position !== index))}
                            >
                              <X size={12} strokeWidth={2} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </form>
              )}
            </section>

            <section className="drawer__section">
              <div className="drawer__section-head">
                <h3>
                  Enlaces <span className="count">{issueLinks.length}</span>
                </h3>
              </div>

              {issueLinks.length > 0 && (
                <div className="entity-links">
                  {issueLinks.map((link) => {
                    const predecessor = link.type === 'blocks' ? (link.outgoing ? issue : link.other) : null
                    const successor = link.type === 'blocks' ? (link.outgoing ? link.other : issue) : null
                    const overlap = Boolean(predecessor?.dueDate && successor?.startDate
                      && new Date(successor.startDate + 'T00:00:00') <= new Date(predecessor.dueDate + 'T00:00:00'))
                    return (
                    <div className="entity-link" key={link.id}>
                      <Link2 size={13} strokeWidth={1.8} aria-hidden="true" />
                      <span className="entity-link__label">
                        {LINK_LABEL[link.type][link.outgoing ? 'forward' : 'backward']}
                      </span>
                      <button
                        type="button"
                        className="entity-link__issue"
                        onClick={() => onOpenIssue?.(link.other!.key)}
                      >
                        {link.other!.key} · {link.other!.title}
                      </button>
                      {overlap && <span className="entity-link__warning" title={`${predecessor?.key ?? ''} termina después de que empieza ${successor?.key ?? ''}`}>Solapa fechas</span>}
                      {!readOnly && (
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm"
                          aria-label={`Quitar enlace con ${link.other!.key}`}
                          onClick={() => void actions.removeIssueLink(issue.id, link.id)}
                        >
                          <X size={12} strokeWidth={2} />
                        </button>
                      )}
                    </div>
                    )
                  })}
                </div>
              )}

              {!readOnly && linkTargets.length > 0 && (
                <form
                  className="link-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void addLink()
                  }}
                >
                  <SelectMenu
                    ariaLabel="Tipo de enlace"
                    value={linkType}
                    options={[
                      { value: 'relates', label: 'Se relaciona con' },
                      { value: 'blocks', label: 'Bloquea a' },
                      { value: 'duplicates', label: 'Duplica a' },
                    ]}
                    onChange={setLinkType}
                  />
                  <SelectMenu
                    ariaLabel="Tarea para enlazar"
                    value={linkTarget}
                    options={linkTargets.map((item) => ({
                      value: item.id,
                      label: `${item.key} · ${item.title}`,
                    }))}
                    onChange={setLinkTarget}
                  />
                  <button type="submit" className="btn btn--secondary btn--sm" disabled={!linkTarget}>
                    Enlazar
                  </button>
                </form>
              )}
            </section>

            <section className="drawer__section">
              <div className="drawer__section-head">
                <h3>
                  Historial <span className="count">{history.length}</span>
                </h3>
                {!readOnly && <div className="history-actions"><button type="button" className="btn btn--secondary btn--sm" onClick={() => void undoMove()}>Deshacer</button><button type="button" className="btn btn--secondary btn--sm" onClick={() => void redoMove()}>Rehacer</button></div>}
              </div>
              {history.length === 0 ? (
                <p className="comment-empty">Los cambios aparecerán aquí.</p>
              ) : (
                <div className="history-list">
                  {history.slice(0, 20).map((entry) => {
                    const actor = memberById(data, entry.actorId)
                    return (
                      <div className="history-row" key={entry.id}>
                        <Avatar member={actor} size="xs" />
                        <p className="history-row__text">
                          <strong>{actor?.name ?? 'Alguien'}</strong> {shorten(historyText(entry))}
                        </p>
                        <span className="history-row__time">{formatRelative(entry.createdAt)}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className="drawer__meta" aria-label="Propiedades">
            <div className="field">
              <span className="field__label">Estado</span>
              <SelectMenu
                ariaLabel="Estado"
                variant="bare"
                disabled={readOnly}
                value={currentColumnId}
                options={statusOptions}
                onChange={(columnId) => {
                  void actions.moveIssue(issue.id, issue.sprintId, undefined, columnId)
                }}
              />
            </div>

            <div className="field">
              <span className="field__label">Tipo</span>
              <span className="meta-static">
                <TypeIcon type={issue.type} />
                {customType?.name ?? TYPE_META[issue.type].label}
              </span>
            </div>

            {(issue.type === 'story' || issue.type === 'task' || issue.type === 'bug') && (
              <div className="field">
                <span className="field__label">Épica</span>
                <SelectMenu
                  ariaLabel="Épica"
                  variant="bare"
                  disabled={readOnly}
                  value={issue.epicId ?? 'none'}
                  options={[
                    { value: 'none', label: 'Sin épica' },
                    ...projectEpicList.map((item) => ({
                      value: item.id,
                      label: `${item.key} · ${item.title}`,
                    })),
                  ]}
                  onChange={(value) => {
                    void actions.updateIssue(issue, { epicId: value === 'none' ? null : value })
                  }}
                />
              </div>
            )}

            {issue.type === 'subtask' && parent && (
              <div className="field">
                <span className="field__label">Padre</span>
                <button
                  type="button"
                  className="meta-link"
                  onClick={() => onOpenIssue?.(parent.key)}
                >
                  <CornerDownRight size={12} strokeWidth={1.9} aria-hidden="true" />
                  {parent.key}
                </button>
              </div>
            )}

            <div className="field">
              <span className="field__label">Responsable</span>
              <SelectMenu
                ariaLabel="Responsable"
                variant="bare"
                disabled={readOnly}
                value={issue.assigneeId ?? 'none'}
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
                onChange={(value) => {
                  void actions.updateIssue(issue, { assigneeId: value === 'none' ? null : value })
                }}
              />
            </div>

            <div className="field">
              <span className="field__label">Prioridad</span>
              <SelectMenu
                ariaLabel="Prioridad"
                variant="bare"
                disabled={readOnly}
                value={issue.priority}
                options={(Object.keys(PRIORITY_META) as Priority[]).map((priority) => ({
                  value: priority,
                  label: PRIORITY_META[priority].label,
                  icon: <PriorityIcon priority={priority} />,
                }))}
                onChange={(priority) => {
                  void actions.updateIssue(issue, { priority })
                }}
              />
            </div>

            {issue.type !== 'epic' && (
              <div className="field">
                <span className="field__label">Puntos</span>
                <SelectMenu
                  ariaLabel="Puntos"
                  variant="bare"
                  disabled={readOnly}
                  value={String(issue.points)}
                  options={pointOptions.map((points) => ({
                    value: String(points),
                    label: `${points} ${points === 1 ? 'punto' : 'puntos'}`,
                  }))}
                  onChange={(value) => {
                    void actions.updateIssue(issue, { points: Number(value) })
                  }}
                />
              </div>
            )}

            {issue.type !== 'epic' && issue.type !== 'subtask' && (
              <div className="field">
                <span className="field__label">Repetición</span>
                <SelectMenu
                  ariaLabel="Repetición"
                  variant="bare"
                  disabled={readOnly}
                  value={issue.recurrence}
                  options={[
                    { value: 'none', label: 'No se repite' },
                    { value: 'daily', label: 'Cada día' },
                    { value: 'weekly', label: 'Cada semana' },
                    { value: 'monthly', label: 'Cada mes' },
                  ]}
                  onChange={(value) => {
                    void api.setRecurrence(issue.id, value)
                      .then(() => actions.refresh())
                      .then(() => notify(value === 'none' ? 'Repetición desactivada' : 'Tarea recurrente activada'))
                      .catch(() => notify('No se pudo cambiar la repetición'))
                  }}
                />
              </div>
            )}

            <div className="field">
              <span className="field__label">Inicio</span>
              <input
                className="input input--sm"
                type="date"
                aria-label="Fecha de inicio"
                disabled={readOnly}
                value={issue.startDate ?? ''}
                onChange={(event) => {
                  void actions.updateIssue(issue, { startDate: event.target.value || null })
                }}
              />
            </div>

            <div className="field">
              <span className="field__label">Vencimiento</span>
              <input
                className="input input--sm"
                type="date"
                aria-label="Fecha de vencimiento"
                disabled={readOnly}
                value={issue.dueDate ?? ''}
                onChange={(event) => {
                  void actions.updateIssue(issue, { dueDate: event.target.value || null })
                }}
              />
            </div>

            <div className="field">
              <span className="field__label">Sprint</span>
              {issue.type === 'epic' || issue.type === 'subtask' ? (
                <span className="meta-static">
                  {issue.type === 'epic'
                    ? 'Sin sprint'
                    : sprint?.name ?? (parent?.sprintId ? 'Sprint del padre' : 'Backlog')}
                </span>
              ) : (
                <SelectMenu
                  ariaLabel="Sprint"
                  variant="bare"
                  disabled={readOnly}
                  value={issue.sprintId ?? 'backlog'}
                  options={[
                    { value: 'backlog', label: 'Backlog' },
                    ...projectSprintList.map((item) => ({
                      value: item.id,
                      label: item.name,
                      hint:
                        item.state === 'active'
                          ? 'En curso'
                          : item.state === 'future'
                            ? 'Próximo'
                            : 'Cerrado',
                    })),
                  ]}
                  onChange={(value) => {
                    void actions.moveIssue(issue.id, value === 'backlog' ? null : value)
                  }}
                />
              )}
            </div>

            {project.versions.length > 0 && (
              <div className="field">
                <span className="field__label">Versión</span>
                <SelectMenu
                  ariaLabel="Versión"
                  variant="bare"
                  disabled={readOnly}
                  value={issue.versionId ?? 'none'}
                  options={[
                    { value: 'none', label: 'Sin versión' },
                    ...project.versions.map((version) => ({
                      value: version.id,
                      label: version.name,
                    })),
                  ]}
                  onChange={(value) => {
                    void actions.updateIssue(issue, { versionId: value === 'none' ? null : value })
                  }}
                />
              </div>
            )}

            {project.components.length > 0 && (
              <div className="field">
                <span className="field__label">Componente</span>
                <SelectMenu
                  ariaLabel="Componente"
                  variant="bare"
                  disabled={readOnly}
                  value={issue.componentId ?? 'none'}
                  options={[
                    { value: 'none', label: 'Sin componente' },
                    ...project.components.map((component) => ({
                      value: component.id,
                      label: component.name,
                    })),
                  ]}
                  onChange={(value) => {
                    void actions.updateIssue(issue, { componentId: value === 'none' ? null : value })
                  }}
                />
              </div>
            )}

            <div className="field">
              <span className="field__label">Etiquetas</span>              <div className="label-list">
                {issue.labels.map((label) => (
                  <span className={`label ${readOnly ? '' : 'label--removable'}`} key={label}>
                    {label}
                    {!readOnly && (
                      <button
                        type="button"
                        className="label__remove"
                        aria-label={`Quitar ${label}`}
                        onClick={() => {
                          void actions.updateIssue(issue, {
                            labels: issue.labels.filter((item) => item !== label),
                          })
                        }}
                      >
                        <X size={10} strokeWidth={2} />
                      </button>
                    )}
                  </span>
                ))}
                {!readOnly && (addingLabel ? (
                  <>
                  <input
                    className="label-input"
                    autoFocus
                    value={labelDraft}
                    onChange={(event) => setLabelDraft(event.target.value)}
                    placeholder="diseño, pagos"
                    aria-label="Nueva etiqueta"
                    onBlur={() => {
                      if (labelDraft.trim()) submitLabel()
                      else {
                        setAddingLabel(false)
                        setLabelDraft('')
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        submitLabel()
                      }
                      if (event.key === 'Escape') {
                        setAddingLabel(false)
                        setLabelDraft('')
                      }
                    }}
                  />
                  <datalist id="issue-label-options">
                    {Array.from(new Set(data.issues.filter((item) => item.projectId === issue.projectId).flatMap((item) => item.labels))).map((label) => (
                      <option value={label} key={label} />
                    ))}
                  </datalist>
                  </>
                ) : (
                  <button type="button" className="label-add" onClick={() => setAddingLabel(true)}>
                    <Tag size={11} strokeWidth={1.9} aria-hidden="true" />
                    Añadir
                  </button>
                ))}
              </div>
            </div>

            <div className="meta-foot">
              <span>
                Creada el {formatDay(issue.createdAt)} por {reporter?.name.split(' ')[0] ?? 'alguien'}
              </span>
              <span>Actualizada {formatRelative(issue.updatedAt)}</span>
              <span>
                {active ? active.name : 'Sin sprint activo'} <span aria-hidden="true">·</span> {project.name}
              </span>
            </div>

            <div className="meta-delete">
              {!readOnly && (
                <button type="button" className="link-danger" onClick={() => setConfirmDelete(true)}>
                  <Trash2 size={12} strokeWidth={1.9} aria-hidden="true" />
                  Eliminar tarea
                </button>
              )}
            </div>
          </aside>
        </div>

        <footer className="drawer__foot">
          <MessageSquare size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>{issue.comments.length} comentarios</span>
          <span className="drawer__foot-spacer" />
          <span className="mono">{issue.key}</span>
        </footer>
      </aside>

      {confirmDelete && (
        <Modal
          title={`Eliminar ${issue.key}`}
          description={issue.title}
          onClose={() => setConfirmDelete(false)}
          width={440}
          footer={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  void removeIssue()
                }}
              >
                Eliminar tarea
              </button>
            </>
          }
        >
          <p className="dialog-text">
            Se eliminará la tarea y sus {issue.comments.length}{' '}
            {issue.comments.length === 1 ? 'comentario' : 'comentarios'}. Esta acción no se puede deshacer.
          </p>
        </Modal>
      )}
      {commentToDelete && (
        <Modal
          title="Eliminar comentario"
          description={commentExcerpt(commentToDelete)}
          onClose={() => setCommentToDelete(null)}
          width={440}
          footer={
            <>
              <button type="button" className="btn btn--secondary" onClick={() => setCommentToDelete(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn--primary" onClick={() => void removeComment()}>
                Eliminar comentario
              </button>
            </>
          }
        >
          <p className="dialog-text">
            Se eliminará el comentario y sus adjuntos. Esta acción no se puede deshacer.
          </p>
        </Modal>
      )}
    </div>
  )
}

function commentExcerpt(comment: Comment) {
  return comment.body.length > 120 ? `${comment.body.slice(0, 120)}…` : comment.body
}
