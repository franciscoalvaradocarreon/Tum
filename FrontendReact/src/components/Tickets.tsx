import { AlertTriangle, Bookmark, Paperclip, Plus, Search, Settings2, Ticket as TicketIcon, FileText, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Ticket, TicketCannedResponse, TicketCategory, TicketPriority, TicketStatus } from '../types'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import { Modal, SelectMenu, useToast } from './ui'

const STATUS_LABEL: Record<TicketStatus, string> = { nuevo: 'Nuevo', en_curso: 'En curso', en_espera: 'En espera', resuelto: 'Resuelto', cerrado: 'Cerrado' }
const PRIORITY_LABEL: Record<TicketPriority, string> = { urgente: 'Urgente', alta: 'Alta', media: 'Media', baja: 'Baja' }

export function Tickets() {
  const { data } = useWorkspace()
  const notify = useToast()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TicketPriority>('media')
  const [category, setCategory] = useState('General')
  const [categories, setCategories] = useState<TicketCategory[]>([])
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [comment, setComment] = useState('')
  const attachmentInput = useRef<HTMLInputElement>(null)
  const detailRef = useRef<HTMLElement>(null)
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'all'>('all')
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | 'all'>('all')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [creatorFilter, setCreatorFilter] = useState('all')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [viewName, setViewName] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [mergeOpen, setMergeOpen] = useState(false)
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [mergeBusy, setMergeBusy] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [responses, setResponses] = useState<TicketCannedResponse[]>([])
  const [responsesOpen, setResponsesOpen] = useState(false)
  const [responseTitle, setResponseTitle] = useState('')
  const [responseBody, setResponseBody] = useState('')
  const [tagsDraft, setTagsDraft] = useState('')
  const [customDraft, setCustomDraft] = useState<Record<string, string>>({})
  const [rating, setRating] = useState(0)
  const [ratingComment, setRatingComment] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [report, setReport] = useState<Awaited<ReturnType<typeof api.ticketReports>> | null>(null)
  const [savedViews, setSavedViews] = useState<Array<{ name: string; filters: Record<string, unknown> }>>([])
  const viewKey = `tum.ticket-views.${data.workspace.id}.${data.currentUserId}`

  const load = () => api.tickets().then((result) => {
    setTickets(result)
    setSelectedIds((current) => current.filter((id) => result.some((ticket) => ticket.id === id)))
    const pending = sessionStorage.getItem('tum.openTicket')
    if (pending && result.some((ticket) => ticket.id === pending)) {
      setSelectedId(pending); sessionStorage.removeItem('tum.openTicket')
    } else if (!selectedId && result[0]) setSelectedId(result[0].id)
  }).catch(() => notify('No se pudieron cargar los tickets'))

  useEffect(() => { void load() }, [])
  useEffect(() => { detailRef.current?.scrollTo({ top: 0 }) }, [selectedId])
  useEffect(() => {
    try { const raw = localStorage.getItem(viewKey); if (raw) setSavedViews(JSON.parse(raw)) } catch { /* sin vistas guardadas */ }
  }, [viewKey])

  function saveView() {
    if (!viewName.trim()) return
    const filters = { status: statusFilter, priority: priorityFilter, search, category: categoryFilter, assignee: assigneeFilter, creator: creatorFilter, overdue: overdueOnly, from: fromDate, to: toDate }
    const next = [...savedViews.filter((view) => view.name !== viewName.trim()), { name: viewName.trim(), filters }]
    setSavedViews(next); localStorage.setItem(viewKey, JSON.stringify(next)); setViewName(''); notify('Vista guardada')
  }

  function applyView(filters: Record<string, unknown>) {
    setStatusFilter((filters.status as TicketStatus | 'all') ?? 'all')
    setPriorityFilter((filters.priority as TicketPriority | 'all') ?? 'all')
    setSearch(String(filters.search ?? ''))
    setCategoryFilter(String(filters.category ?? 'all'))
    setAssigneeFilter(String(filters.assignee ?? 'all'))
    setCreatorFilter(String(filters.creator ?? 'all'))
    setOverdueOnly(Boolean(filters.overdue))
    setFromDate(String(filters.from ?? ''))
    setToDate(String(filters.to ?? ''))
  }

  function preset(kind: 'all' | 'mine' | 'unassigned' | 'overdue') {
    const base = { status: 'all', priority: 'all', search: '', category: 'all', creator: 'all', overdue: false, from: '', to: '' }
    applyView(kind === 'mine' ? { ...base, assignee: 'me' } : kind === 'unassigned' ? { ...base, assignee: 'none' } : kind === 'overdue' ? { ...base, overdue: true } : { ...base, assignee: 'all' })
  }

  useEffect(() => { void api.ticketCannedResponses().then(setResponses).catch(() => undefined) }, [])
  useEffect(() => { void api.ticketCategories().then((result) => { setCategories(result); if (result[0]) setCategory(result[0].name) }).catch(() => undefined) }, [])

  const filtered = tickets.filter((ticket) => {
    const term = search.trim().toLowerCase()
    const matchesText = !term || [ticket.key, ticket.title, ticket.requesterName, ticket.assigneeName ?? '', ticket.category, STATUS_LABEL[ticket.status]].some((value) => value.toLowerCase().includes(term))
    const matchesAssignee = assigneeFilter === 'all'
      ? true
      : assigneeFilter === 'none'
        ? !ticket.assigneeId
        : assigneeFilter === 'me'
          ? ticket.assigneeId === data.currentUserId
          : ticket.assigneeId === assigneeFilter
    const matchesCreator = creatorFilter === 'all' ? true : creatorFilter === 'me' ? ticket.requesterId === data.currentUserId : ticket.requesterId === creatorFilter
    const createdAt = ticket.createdAt.slice(0, 10)
    return matchesText
      && (statusFilter === 'all' || ticket.status === statusFilter)
      && (priorityFilter === 'all' || ticket.priority === priorityFilter)
      && (categoryFilter === 'all' || ticket.category === categoryFilter)
      && matchesAssignee && matchesCreator
      && (!overdueOnly || (ticket.slaBreached && ticket.status !== 'resuelto' && ticket.status !== 'cerrado'))
      && (!fromDate || createdAt >= fromDate)
      && (!toDate || createdAt <= toDate)
  })
  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null
  useEffect(() => {
    setTagsDraft(selected?.tags.join(', ') ?? '')
    setCustomDraft(selected?.customFields ?? {})
    setRating(0); setRatingComment('')
  }, [selectedId, selected?.tags, selected?.customFields])
  const issueOptions = [{ value: 'none', label: 'Sin tarea vinculada' }, ...data.issues.filter((issue) => issue.type !== 'epic').map((issue) => ({ value: issue.id, label: `${issue.key} · ${issue.title}` }))]
  const assigneeOptions = [{ value: 'none', label: 'Sin responsable' }, ...data.members.map((member) => ({ value: member.id, label: member.name }))]

  async function create() {
    if (!title.trim()) return
    try {
      const ticket = await api.createTicket({ title: title.trim(), description: description.trim(), priority, category: category.trim() || 'General' })
      setCreating(false); setTitle(''); setDescription(''); setSelectedId(ticket.id); await load()
      notify('Ticket creado')
    } catch { notify('No se pudo crear el ticket') }
  }

  async function patch(id: string, body: Parameters<typeof api.updateTicket>[1]) {
    try { await api.updateTicket(id, body); await load() } catch { notify('No se pudo actualizar el ticket') }
  }

  async function uploadAttachment(file: File) {
    if (!selected) return
    try {
      await api.uploadTicketAttachment(selected.id, file)
      await load()
      notify('Adjunto agregado')
    } catch { notify('No se pudo adjuntar el archivo') }
  }

  async function sendComment() {
    if (!selected || !comment.trim()) return
    try { await api.addTicketComment(selected.id, comment.trim()); setComment(''); await load() } catch { notify('No se pudo agregar el comentario') }
  }

  async function bulkUpdate(input: { status?: TicketStatus; priority?: TicketPriority; assigneeId?: string; category?: string }) {
    if (!selectedIds.length) return
    setBulkBusy(true)
    try {
      const result = await api.bulkUpdateTickets({ ids: selectedIds, ...input })
      setSelectedIds([]); await load(); notify(`${result.updated} ticket${result.updated === 1 ? '' : 's'} actualizado${result.updated === 1 ? '' : 's'}`)
    } catch { notify('No se pudieron actualizar los tickets') } finally { setBulkBusy(false) }
  }

  async function mergeSelected() {
    if (!selected || !mergeTargetId) return
    setMergeBusy(true)
    try {
      const target = await api.mergeTicket(selected.id, mergeTargetId)
      setMergeOpen(false); setSelectedId(target.id); await load(); notify('Ticket fusionado')
    } catch { notify('No se pudo fusionar el ticket') } finally { setMergeBusy(false) }
  }

  return (
    <div className="page"><div className="page__inner">
      <div className="page-head"><div><p className="kicker">{data.workspace.name} <span className="kicker__sep">/</span> Soporte</p><h1>Tickets</h1><p className="page-head__sub">Solicitudes generales del espacio, con SLA y seguimiento compartido.</p></div><div className="page-head__actions"><button type="button" className="btn btn--secondary" onClick={() => { setReportOpen(true); void api.ticketReports().then(setReport).catch(() => notify('No se pudieron cargar los reportes')) }}>Reportes</button><button type="button" className="btn btn--secondary" onClick={() => setCategoriesOpen(true)}><Settings2 size={14} /> Categorías</button><button type="button" className="btn btn--primary" onClick={() => setCreating(true)}><Plus size={14} /> Nuevo ticket</button></div></div>
      <div className="tickets__toolbar">
        <label className="tickets__search"><Search size={13} strokeWidth={1.8} /><input className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar ticket" aria-label="Buscar ticket" /></label>
        <SelectMenu ariaLabel="Filtrar por estado" value={statusFilter} options={[{ value: 'all', label: 'Estado: todos' }, ...(Object.keys(STATUS_LABEL) as TicketStatus[]).map((value) => ({ value, label: STATUS_LABEL[value] }))]} onChange={(value) => setStatusFilter(value as TicketStatus | 'all')} />
        <SelectMenu ariaLabel="Filtrar por prioridad" value={priorityFilter} options={[{ value: 'all', label: 'Prioridad: todas' }, ...(Object.keys(PRIORITY_LABEL) as TicketPriority[]).map((value) => ({ value, label: PRIORITY_LABEL[value] }))]} onChange={(value) => setPriorityFilter(value as TicketPriority | 'all')} />
        <button type="button" className="tickets__filter-toggle" onClick={() => setSelectedIds(filtered.map((ticket) => ticket.id))}>Seleccionar todos</button>
        <button type="button" className={`tickets__filter-toggle ${filtersOpen ? 'tickets__filter-toggle--active' : ''}`} onClick={() => setFiltersOpen((value) => !value)}>Filtros{filtersOpen ? ' ▴' : ' ▾'}</button>
        <div className="tickets__presets"><button type="button" onClick={() => preset('all')}>Todos</button><button type="button" onClick={() => preset('mine')}>Mis tickets</button><button type="button" onClick={() => preset('unassigned')}>Sin asignar</button><button type="button" onClick={() => preset('overdue')}>Vencidos</button></div>
        <div className="tickets__save-view"><input className="input input--sm" value={viewName} onChange={(event) => setViewName(event.target.value)} placeholder="Guardar vista" aria-label="Nombre de la vista" /><button type="button" className="icon-btn" aria-label="Guardar vista" title="Guardar vista" onClick={saveView}><Bookmark size={14} /></button></div>
        {savedViews.length > 0 && <div className="tickets__saved-views">{savedViews.map((view) => <span key={view.name}><button type="button" onClick={() => applyView(view.filters)}>{view.name}</button><button type="button" aria-label={`Eliminar vista ${view.name}`} onClick={() => { const next = savedViews.filter((item) => item.name !== view.name); setSavedViews(next); localStorage.setItem(viewKey, JSON.stringify(next)) }}><Trash2 size={10} /></button></span>)}</div>}
        {filtersOpen && <div className="tickets__filter-panel">
          <div className="field"><span className="field__label">Categoría</span><SelectMenu ariaLabel="Filtrar por categoría" value={categoryFilter} options={[{ value: 'all', label: 'Categoría: todas' }, ...categories.map((item) => ({ value: item.name, label: item.name }))]} onChange={setCategoryFilter} /></div>
          <div className="field"><span className="field__label">Responsable</span><SelectMenu ariaLabel="Filtrar por responsable" value={assigneeFilter} options={[{ value: 'all', label: 'Responsable: todos' }, { value: 'none', label: 'Sin asignar' }, { value: 'me', label: 'Asignados a mí' }, ...data.members.map((member) => ({ value: member.id, label: member.name }))]} onChange={setAssigneeFilter} /></div>
          <div className="field"><span className="field__label">Creador</span><SelectMenu ariaLabel="Filtrar por creador" value={creatorFilter} options={[{ value: 'all', label: 'Creador: todos' }, { value: 'me', label: 'Creados por mí' }, ...data.members.map((member) => ({ value: member.id, label: member.name }))]} onChange={setCreatorFilter} /></div>
          <div className="field"><span className="field__label">Creado entre</span><div className="tickets__dates"><input className="input input--sm" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} aria-label="Fecha desde" /><input className="input input--sm" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} aria-label="Fecha hasta" /></div></div>
          <label className="tickets__overdue"><input type="checkbox" checked={overdueOnly} onChange={(event) => setOverdueOnly(event.target.checked)} /> Solo SLA vencido</label>
          <button type="button" className="btn btn--quiet btn--sm" onClick={() => preset('all')}>Limpiar</button>
        </div>}
      </div>
      {selectedIds.length > 0 && <div className="tickets__bulk">
        <strong>{selectedIds.length} seleccionado{selectedIds.length === 1 ? '' : 's'}</strong>
        <SelectMenu ariaLabel="Asignar varios tickets" value="" options={[{ value: '', label: 'Asignar a…' }, ...data.members.map((member) => ({ value: member.id, label: member.name }))]} onChange={(value) => { if (value) void bulkUpdate({ assigneeId: value }) }} />
        <SelectMenu ariaLabel="Prioridad masiva" value="" options={[{ value: '', label: 'Prioridad…' }, ...(Object.keys(PRIORITY_LABEL) as TicketPriority[]).map((value) => ({ value, label: PRIORITY_LABEL[value] }))]} onChange={(value) => { if (value) void bulkUpdate({ priority: value as TicketPriority }) }} />
        <SelectMenu ariaLabel="Categoría masiva" value="" options={[{ value: '', label: 'Categoría…' }, ...categories.map((item) => ({ value: item.name, label: item.name }))]} onChange={(value) => { if (value) void bulkUpdate({ category: value }) }} />
        <button type="button" className="btn btn--quiet btn--sm" disabled={bulkBusy} onClick={() => void bulkUpdate({ status: 'cerrado' })}>Cerrar seleccionados</button>
        <button type="button" className="btn btn--quiet btn--sm" onClick={() => setSelectedIds([])}>Limpiar</button>
      </div>}
      <div className="tickets">
        <aside className="tickets__list">
          {filtered.length === 0 && <p className="tickets__empty">No hay tickets con estos filtros.</p>}
          {filtered.map((ticket) => (
            <div className="tickets__item-wrap" key={ticket.id}>
              <input
                type="checkbox"
                className="tickets__select"
                aria-label={`Seleccionar ${ticket.key}`}
                checked={selectedIds.includes(ticket.id)}
                onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, ticket.id] : current.filter((id) => id !== ticket.id))}
              />
              <button type="button" className={`tickets__item ${ticket.id === selectedId ? 'tickets__item--active' : ''}`} onClick={() => setSelectedId(ticket.id)}>
                <span className="tickets__item-top"><strong>{ticket.key}</strong><span className={`tickets__status tickets__status--${ticket.status}`}>{STATUS_LABEL[ticket.status]}</span>{ticket.duplicateOfKey && <span className="tickets__duplicate-chip">Duplicado</span>}</span>
                <span>{ticket.title}</span>
                <small>{ticket.requesterName} · {PRIORITY_LABEL[ticket.priority]}{ticket.slaBreached && <b className="tickets__breach"><AlertTriangle size={10} /> SLA vencido</b>}</small>
              </button>
            </div>
          ))}
        </aside>
        <section className="tickets__detail" ref={detailRef}>
          {!selected ? <div className="tickets__placeholder"><TicketIcon size={22} /><span>Selecciona un ticket</span></div> : <>
            <header className="tickets__detail-head"><div><span className="tickets__key">{selected.key}</span><h2>{selected.title}</h2><p>Solicitó {selected.requesterName} · {new Date(selected.createdAt).toLocaleDateString('es-MX')}</p>{selected.duplicateOfKey && <button type="button" className="tickets__duplicate-link" onClick={() => { const original = tickets.find((ticket) => ticket.id === selected.duplicateOfId); if (original) setSelectedId(original.id) }}>Duplicado de {selected.duplicateOfKey}</button>}</div><div className="tickets__head-actions"><span className={`tickets__status tickets__status--${selected.status}`}>{STATUS_LABEL[selected.status]}</span>{!selected.duplicateOfId && <button type="button" className="btn btn--quiet btn--sm" onClick={() => { setMergeTargetId(''); setMergeOpen(true) }}>Marcar duplicado</button>}</div></header>
            <div className="tickets__meta">
              <div className="field"><span className="field__label">Estado</span><SelectMenu ariaLabel="Estado del ticket" variant="bare" value={selected.status} options={(Object.keys(STATUS_LABEL) as TicketStatus[]).map((value) => ({ value, label: STATUS_LABEL[value] }))} onChange={(value) => void patch(selected.id, { status: value as TicketStatus })} /></div>
              <div className="field"><span className="field__label">Prioridad</span><SelectMenu ariaLabel="Prioridad del ticket" variant="bare" value={selected.priority} options={(Object.keys(PRIORITY_LABEL) as TicketPriority[]).map((value) => ({ value, label: PRIORITY_LABEL[value] }))} onChange={(value) => void patch(selected.id, { priority: value as TicketPriority })} /></div>
              <div className="field"><span className="field__label">Categoría</span><SelectMenu ariaLabel="Categoría del ticket" variant="bare" value={selected.category} options={categories.map((item) => ({ value: item.name, label: item.parentName ? `${item.parentName} / ${item.name}` : item.name }))} onChange={(value) => void patch(selected.id, { category: value })} /></div>
              <div className="field"><span className="field__label">Responsable</span><SelectMenu ariaLabel="Responsable del ticket" variant="bare" value={selected.assigneeId ?? 'none'} options={assigneeOptions} onChange={(value) => void patch(selected.id, { assigneeId: value === 'none' ? null : value })} /></div>
              <div className="field"><span className="field__label">Tarea vinculada</span><SelectMenu ariaLabel="Tarea vinculada" variant="bare" value={selected.issueId ?? 'none'} options={issueOptions} onChange={(value) => void patch(selected.id, { issueId: value === 'none' ? null : value })} /></div>
            </div>
            <div className="tickets__custom-fields">
              <label className="field"><span className="field__label">Etiquetas</span><input className="input input--sm" value={tagsDraft} onChange={(event) => setTagsDraft(event.target.value)} onBlur={() => void patch(selected.id, { tags: tagsDraft.split(',').map((tag) => tag.trim()).filter(Boolean) })} placeholder="separadas por coma" aria-label="Etiquetas del ticket" /></label>
              {[['channel', 'Canal'], ['impact', 'Impacto'], ['urgency', 'Urgencia'], ['area', 'Área afectada']].map(([key, label]) => <label className="field" key={key}><span className="field__label">{label}</span><input className="input input--sm" value={customDraft[key] ?? ''} onChange={(event) => setCustomDraft((current) => ({ ...current, [key]: event.target.value }))} onBlur={() => void patch(selected.id, { customFields: { ...customDraft, [key]: customDraft[key] ?? '' } })} aria-label={label} /></label>)}
            </div>
            <p className={`tickets__sla ${selected.slaBreached ? 'tickets__sla--late' : ''}`}>
              SLA {Math.round(selected.slaMinutes / 60)} h · vence {new Date(selected.dueAt).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              {selected.slaPaused ? ' · pausado' : ''}{selected.slaBreached ? ' · vencido' : ''}
            </p>
            <p className="tickets__description">{selected.description || 'Sin descripción.'}</p>
            {(selected.status === 'resuelto' || selected.status === 'cerrado') && <div className="tickets__satisfaction">
              <h3>Satisfacción</h3>
              {selected.satisfactionRating ? <p>{'★'.repeat(selected.satisfactionRating)}{'☆'.repeat(5 - selected.satisfactionRating)} <span>{selected.satisfactionRating}/5</span>{selected.satisfactionComment ? ` · ${selected.satisfactionComment}` : ''}</p> : selected.requesterId === data.currentUserId ? <div><div className="tickets__stars">{[1, 2, 3, 4, 5].map((value) => <button type="button" key={value} aria-label={`${value} estrellas`} onClick={() => setRating(value)}>{value <= rating ? '★' : '☆'}</button>)}</div><div className="tickets__rating-form"><input className="input input--sm" value={ratingComment} onChange={(event) => setRatingComment(event.target.value)} placeholder="Comentario opcional" aria-label="Comentario de satisfacción" /><button type="button" className="btn btn--primary btn--sm" disabled={!rating} onClick={() => { if (!selected || !rating) return; void api.rateTicket(selected.id, rating, ratingComment).then(async () => { await load(); notify('Gracias por tu calificación') }).catch(() => notify('No se pudo guardar la calificación')) }}>Enviar</button></div></div> : <p className="tickets__empty">Pendiente de calificar por quien creó el ticket.</p>}
            </div>}
            <div className="tickets__attachments">
              {selected.attachments.map((attachment) => <TicketAttachmentView key={attachment.id} attachment={attachment} />)}
              <input ref={attachmentInput} type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,text/plain,text/csv,application/zip,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadAttachment(file); event.target.value = '' }} />
              <button type="button" className="tickets__attach" onClick={() => attachmentInput.current?.click()}><Paperclip size={12} /> Adjuntar archivo</button>
            </div>
            <div className="tickets__history">
              <h3>Historial</h3>
              {selected.history.map((entry) => (
                <div className="tickets__history-row" key={entry.id}>
                  <span>{entry.actorName}</span>
                  <span>{historyText(entry.field, entry.oldValue, entry.newValue)}</span>
                  <small>{new Date(entry.createdAt).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
                </div>
              ))}
            </div>
            <div className="tickets__comments">{selected.comments.map((item) => <div key={item.id} className="tickets__comment"><strong>{item.authorName}</strong><span>{item.body}</span></div>)}{selected.comments.length === 0 && <p className="tickets__empty">Sin comentarios.</p>}</div>
            <div className="tickets__composer"><button type="button" className="btn btn--quiet btn--sm" onClick={() => setResponsesOpen(true)}>Respuestas rápidas</button><input className="input" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Agregar comentario" aria-label="Comentario del ticket" onKeyDown={(event) => { if (event.key === 'Enter') void sendComment() }} /><button type="button" className="btn btn--secondary btn--sm" onClick={() => void sendComment()}>Comentar</button></div>
          </>}
        </section>
      </div>
      {creating && <Modal title="Nuevo ticket" description="Una solicitud general para todo el espacio." onClose={() => setCreating(false)} width={560} footer={<><button type="button" className="btn btn--quiet" onClick={() => setCreating(false)}>Cancelar</button><button type="button" className="btn btn--primary" onClick={() => void create()}>Crear ticket</button></>}>
        <div className="tickets__form"><label className="form-field"><span className="field__label">Asunto</span><input className="input" value={title} onChange={(event) => setTitle(event.target.value)} autoFocus /></label><label className="form-field"><span className="field__label">Descripción</span><textarea className="input" rows={4} value={description} onChange={(event) => setDescription(event.target.value)} /></label><div className="tickets__form-row"><div className="field"><span className="field__label">Prioridad</span><SelectMenu ariaLabel="Prioridad inicial" value={priority} options={(Object.keys(PRIORITY_LABEL) as TicketPriority[]).map((value) => ({ value, label: PRIORITY_LABEL[value] }))} onChange={(value) => setPriority(value as TicketPriority)} /></div><div className="field"><span className="field__label">Categoría</span><SelectMenu ariaLabel="Categoría del ticket" value={category} options={categories.map((item) => ({ value: item.name, label: item.parentName ? `${item.parentName} / ${item.name}` : item.name }))} onChange={setCategory} /></div></div></div>
      </Modal>}
      {mergeOpen && selected && <Modal title="Marcar como duplicado" description="Los comentarios se copiarán al ticket principal." onClose={() => setMergeOpen(false)} width={480} footer={<><button type="button" className="btn btn--quiet" onClick={() => setMergeOpen(false)}>Cancelar</button><button type="button" className="btn btn--primary" disabled={!mergeTargetId || mergeBusy} onClick={() => void mergeSelected()}>{mergeBusy ? 'Fusionando…' : 'Fusionar ticket'}</button></>}>
        <div className="field"><span className="field__label">Ticket principal</span><SelectMenu ariaLabel="Ticket principal" value={mergeTargetId} options={[{ value: '', label: 'Selecciona un ticket' }, ...tickets.filter((ticket) => ticket.id !== selected.id && !ticket.duplicateOfId).map((ticket) => ({ value: ticket.id, label: `${ticket.key} · ${ticket.title}` }))]} onChange={setMergeTargetId} /></div>
      </Modal>}
      {reportOpen && <Modal title="Reportes de tickets" description="Indicadores del espacio." onClose={() => setReportOpen(false)} width={620} footer={<button type="button" className="btn btn--secondary" onClick={() => setReportOpen(false)}>Cerrar</button>}>
        {!report ? <p className="tickets__empty">Cargando…</p> : <div className="tickets__report"><div className="tickets__report-grid"><div><strong>{report.total}</strong><span>Total</span></div><div><strong>{report.open}</strong><span>Abiertos</span></div><div><strong>{report.overdue}</strong><span>Vencidos</span></div><div><strong>{report.resolved}</strong><span>Resueltos</span></div><div><strong>{report.slaCompliance}%</strong><span>Cumplimiento SLA</span></div><div><strong>{report.averageResolutionMinutes} min</strong><span>Resolución media</span></div><div><strong>{report.satisfactionAverage} / 5</strong><span>Satisfacción ({report.satisfactionCount})</span></div></div><div className="tickets__report-breakdown"><p><b>Por estado:</b> {Object.entries(report.byStatus).map(([key, value]) => `${STATUS_LABEL[key as TicketStatus]}: ${value}`).join(' · ')}</p><p><b>Por prioridad:</b> {Object.entries(report.byPriority).map(([key, value]) => `${PRIORITY_LABEL[key as TicketPriority]}: ${value}`).join(' · ')}</p><p><b>Por categoría:</b> {Object.entries(report.byCategory).map(([key, value]) => `${key}: ${value}`).join(' · ')}</p></div></div>}
      </Modal>}
      {responsesOpen && <Modal title="Respuestas rápidas" description="Plantillas para responder más rápido." onClose={() => setResponsesOpen(false)} width={560} footer={<button type="button" className="btn btn--secondary" onClick={() => setResponsesOpen(false)}>Cerrar</button>}>
        <div className="tickets__responses">
          {responses.map((response) => <div className="tickets__response" key={response.id}><div><strong>{response.title}</strong><p>{response.body}</p></div><button type="button" className="btn btn--quiet btn--sm" onClick={() => { setComment(response.body); setResponsesOpen(false) }}>Usar</button><button type="button" className="icon-btn" aria-label={`Eliminar respuesta ${response.title}`} onClick={() => void api.deleteTicketCannedResponse(response.id).then(async () => setResponses(await api.ticketCannedResponses()))}>×</button></div>)}
          <div className="tickets__response-form"><input className="input" value={responseTitle} onChange={(event) => setResponseTitle(event.target.value)} placeholder="Título de la respuesta" aria-label="Título de la respuesta" /><textarea className="input" rows={2} value={responseBody} onChange={(event) => setResponseBody(event.target.value)} placeholder="Texto de la respuesta" aria-label="Texto de la respuesta" /><button type="button" className="btn btn--primary btn--sm" onClick={() => { if (!responseTitle.trim() || !responseBody.trim()) return; void api.createTicketCannedResponse({ title: responseTitle.trim(), body: responseBody.trim() }).then(async (created) => { setResponses((current) => [...current, created]); setResponseTitle(''); setResponseBody('') }).catch(() => notify('No se pudo crear la respuesta')) }}>Agregar plantilla</button></div>
        </div>
      </Modal>}
      {categoriesOpen && <Modal title="Categorías de tickets" description="Catálogo de categorías del espacio." onClose={() => setCategoriesOpen(false)} width={520} footer={<button type="button" className="btn btn--secondary" onClick={() => setCategoriesOpen(false)}>Cerrar</button>}><div className="tickets__categories"><div className="tickets__category-add"><input className="input" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="Nueva categoría" aria-label="Nueva categoría" /><button type="button" className="btn btn--primary btn--sm" onClick={() => { if (!newCategory.trim()) return; void api.createTicketCategory({ name: newCategory.trim() }).then(async () => { setNewCategory(''); setCategories(await api.ticketCategories()) }).catch(() => notify('No se pudo crear la categoría')) }}>Agregar</button></div>{categories.map((item) => <div className="tickets__category-row" key={item.id}><span>{item.parentName ? `${item.parentName} / ` : ''}{item.name}</span><button type="button" className="icon-btn" aria-label={`Eliminar categoría ${item.name}`} onClick={() => void api.deleteTicketCategory(item.id).then(async () => setCategories(await api.ticketCategories()))}>×</button></div>)}</div></Modal>}
    </div></div>
  )
}


function TicketAttachmentView({ attachment }: { attachment: { id: string; originalName: string; contentType: string } }) {
  const [url, setUrl] = useState<string | null>(null)
  const image = attachment.contentType.startsWith('image/')
  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    void api.ticketAttachmentBlob(attachment.id).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setUrl(objectUrl)
    }).catch(() => undefined)
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [attachment.id])
  if (image) return url ? <a className="tickets__image" href={url} target="_blank" rel="noreferrer"><img src={url} alt={attachment.originalName} /></a> : null
  return url ? <a className="tickets__file" href={url} download={attachment.originalName}><FileText size={12} /> {attachment.originalName}</a> : null
}


function historyText(field: string, _oldValue: string | null, newValue: string | null) {
  if (field === 'created') return `creó el ticket ${newValue ?? ''}`
  if (field === 'comment') return 'agregó un comentario'
  if (field === 'attachment') return `adjuntó ${newValue ?? 'un archivo'}`
  if (field === 'assignee') return `asignó el ticket a ${newValue ?? 'nadie'}`
  if (field === 'issue') return `vinculó la tarea ${newValue ?? ''}`
  if (field === 'status') return `cambió el estado a ${newValue ?? ''}`
  if (field === 'priority') return `cambió la prioridad a ${newValue ?? ''}`
  if (field === 'category') return `cambió la categoría a ${newValue ?? ''}`
  if (field === 'title') return 'cambió el asunto'
  if (field === 'description') return 'cambió la descripción'
  return `actualizó ${field}`
}
