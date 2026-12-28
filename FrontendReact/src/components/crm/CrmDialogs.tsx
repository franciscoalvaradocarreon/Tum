import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type {
  CrmAccount,
  CrmActivity,
  CrmActivityType,
  CrmContact,
  CrmLead,
  CrmLeadInput,
  CrmLeadStatus,
  CrmMember,
  CrmOpportunity,
  CrmOpportunityInput,
  CrmRole,
  CrmSnapshot,
  CrmStage,
  CrmTargetType,
} from '../../types'
import {
  CRM_ACTIVITY_META,
  CRM_LEAD_STATUS_META,
  CRM_ROLE_META,
  CRM_STAGES,
  CRM_STAGE_META,
} from '../../types'
import { api } from '../../lib/api'
import { Avatar, Modal, useToast } from '../ui'
import { useWorkspace } from '../../store/store'

export type CrmTab = 'pipeline' | 'accounts' | 'contacts' | 'leads'

export interface CrmChangedOptions {
  accountId?: string
  tab?: CrmTab
  message?: string
  refreshWorkspace?: boolean
}

export type CrmDialog =
  | { kind: 'account'; account?: CrmAccount }
  | { kind: 'contact'; contact?: CrmContact; accountId?: string; origin?: 'accounts' | 'contacts' }
  | { kind: 'lead'; lead?: CrmLead }
  | { kind: 'opportunity'; opportunity?: CrmOpportunity; accountId?: string }
  | { kind: 'activity'; account: CrmAccount; activity?: CrmActivity }
  | { kind: 'note'; account: CrmAccount }
  | { kind: 'convert'; lead: CrmLead }
  | { kind: 'access' }

interface DialogProps {
  dialog: CrmDialog
  crm: CrmSnapshot
  currentUserId: string
  onClose: () => void
  onChanged: (next: CrmSnapshot, options?: CrmChangedOptions) => void
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'No se pudo completar la operación.'
}

function dateInput(iso: string | null | undefined) {
  return iso ? iso.slice(0, 10) : ''
}

function toLocalDateTimeInput(value: Date) {
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`
}

function dateTimeInput(iso: string | null | undefined) {
  return toLocalDateTimeInput(iso ? new Date(iso) : new Date())
}

function isoFromLocal(value: string) {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

function newIds<T extends { id: string }>(before: T[], after: T[]) {
  const existing = new Set(before.map((item) => item.id))
  return after.filter((item) => !existing.has(item.id))
}

function Field({
  label,
  wide = false,
  children,
}: {
  label: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <label className={`crm-field ${wide ? 'crm-field--wide' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function MemberSelect({
  value,
  onChange,
  members,
  includeEmpty = false,
  emptyLabel = 'Sin responsable',
}: {
  value: string
  onChange: (value: string) => void
  members: CrmMember[]
  includeEmpty?: boolean
  emptyLabel?: string
}) {
  return (
    <select className="input" value={value} onChange={(event) => onChange(event.target.value)} aria-label="Responsable">
      {includeEmpty && <option value="">{emptyLabel}</option>}
      {members.map((member) => (
        <option key={member.id} value={member.id}>
          {member.name}{member.role === 'ninguno' ? ' · sin acceso CRM' : ''}
        </option>
      ))}
    </select>
  )
}

export function CrmDialogs(props: DialogProps) {
  const { dialog } = props
  if (dialog.kind === 'account') return <AccountDialog {...props} dialog={dialog} />
  if (dialog.kind === 'contact') return <ContactDialog {...props} dialog={dialog} />
  if (dialog.kind === 'lead') return <LeadDialog {...props} dialog={dialog} />
  if (dialog.kind === 'opportunity') return <OpportunityDialog {...props} dialog={dialog} />
  if (dialog.kind === 'activity') return <ActivityDialog {...props} dialog={dialog} />
  if (dialog.kind === 'note') return <NoteDialog {...props} dialog={dialog} />
  if (dialog.kind === 'convert') return <ConvertDialog {...props} dialog={dialog} />
  return <AccessDialog {...props} dialog={dialog} />
}

function AccountDialog({ dialog, crm, currentUserId, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'account' }> }) {
  const notify = useToast()
  const account = dialog.account
  const [name, setName] = useState(account?.name ?? '')
  const [website, setWebsite] = useState(account?.website ?? '')
  const [industry, setIndustry] = useState(account?.industry ?? '')
  const [phone, setPhone] = useState(account?.phone ?? '')
  const [description, setDescription] = useState(account?.description ?? '')
  const [ownerId, setOwnerId] = useState(account?.ownerId ?? currentUserId)
  const [busy, setBusy] = useState(false)
  const formId = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      notify('Escribe el nombre de la cuenta.')
      return
    }
    setBusy(true)
    try {
      const input = { name: name.trim(), website, industry, phone, description, ownerId: ownerId || null }
      const next = account ? await api.crmUpdateAccount(account.id, input) : await api.crmCreateAccount(input)
      const accountId = account?.id ?? newIds(crm.accounts, next.accounts)[0]?.id
      onChanged(next, { accountId, tab: 'accounts', message: account ? 'Cuenta actualizada' : 'Cuenta creada' })
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={account ? 'Editar cuenta' : 'Nueva cuenta'}
      description="Una empresa o cliente con quien mantienes oportunidades y conversaciones."
      onClose={onClose}
      width={620}
      footer={
        <>
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cuenta'}</button>
        </>
      }
    >
      <form id={formId} className="crm-form-grid" onSubmit={(event) => void submit(event)}>
        <Field label="Nombre" wide>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={160} autoFocus required />
        </Field>
        <Field label="Sitio web">
          <input className="input" value={website} onChange={(event) => setWebsite(event.target.value)} maxLength={255} placeholder="https://empresa.com" />
        </Field>
        <Field label="Industria">
          <input className="input" value={industry} onChange={(event) => setIndustry(event.target.value)} maxLength={100} placeholder="Servicios profesionales" />
        </Field>
        <Field label="Teléfono">
          <input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} placeholder="55 0000 0000" />
        </Field>
        <Field label="Responsable">
          <MemberSelect value={ownerId} onChange={setOwnerId} members={crm.members} />
        </Field>
        <Field label="Descripción" wide>
          <textarea className="textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={4000} placeholder="Contexto útil para el equipo comercial" />
        </Field>
      </form>
    </Modal>
  )
}

function ContactDialog({ dialog, crm, currentUserId, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'contact' }> }) {
  const notify = useToast()
  const contact = dialog.contact
  const [accountId, setAccountId] = useState(contact?.accountId ?? dialog.accountId ?? '')
  const [name, setName] = useState(contact?.name ?? '')
  const [email, setEmail] = useState(contact?.email ?? '')
  const [phone, setPhone] = useState(contact?.phone ?? '')
  const [jobTitle, setJobTitle] = useState(contact?.jobTitle ?? '')
  const [notes, setNotes] = useState(contact?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const formId = useId()
  void currentUserId

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      notify('Escribe el nombre del contacto.')
      return
    }
    setBusy(true)
    try {
      const input = { accountId: accountId || null, name: name.trim(), email, phone, jobTitle, notes }
      const next = contact ? await api.crmUpdateContact(contact.id, input) : await api.crmCreateContact(input)
      onChanged(next, {
        accountId: accountId || undefined,
        tab: dialog.origin ?? 'accounts',
        message: contact ? 'Contacto actualizado' : 'Contacto creado',
      })
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={contact ? 'Editar contacto' : 'Nuevo contacto'}
      description="Una persona que participa en la relación con la cuenta."
      onClose={onClose}
      width={600}
      footer={
        <>
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contacto'}</button>
        </>
      }
    >
      <form id={formId} className="crm-form-grid" onSubmit={(event) => void submit(event)}>
        <Field label="Cuenta" wide>
          <select className="input" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
            <option value="">Sin cuenta</option>
            {crm.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
        </Field>
        <Field label="Nombre" wide>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={160} autoFocus required />
        </Field>
        <Field label="Correo">
          <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={255} placeholder="nombre@empresa.com" />
        </Field>
        <Field label="Teléfono">
          <input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} />
        </Field>
        <Field label="Puesto">
          <input className="input" value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} maxLength={120} placeholder="Director de operaciones" />
        </Field>
        <Field label="Notas" wide>
          <textarea className="textarea" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={4000} />
        </Field>
      </form>
    </Modal>
  )
}

function LeadDialog({ dialog, crm, currentUserId, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'lead' }> }) {
  const notify = useToast()
  const lead = dialog.lead
  const [name, setName] = useState(lead?.name ?? '')
  const [company, setCompany] = useState(lead?.company ?? '')
  const [email, setEmail] = useState(lead?.email ?? '')
  const [phone, setPhone] = useState(lead?.phone ?? '')
  const [source, setSource] = useState(lead?.source ?? '')
  const [status, setStatus] = useState<CrmLeadStatus>(lead?.status ?? 'nuevo')
  const [ownerId, setOwnerId] = useState(lead?.ownerId ?? currentUserId)
  const [notes, setNotes] = useState(lead?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const formId = useId()
  const converted = lead?.status === 'convertido'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      notify('Escribe el nombre del lead.')
      return
    }
    setBusy(true)
    try {
      const input: CrmLeadInput = {
        name: name.trim(),
        company,
        email,
        phone,
        source,
        status: converted ? 'convertido' : status,
        ownerId: ownerId || null,
        notes,
      }
      const next = lead ? await api.crmUpdateLead(lead.id, input) : await api.crmCreateLead(input)
      onChanged(next, { tab: 'leads', message: lead ? 'Lead actualizado' : 'Lead creado' })
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={lead ? 'Editar lead' : 'Nuevo lead'}
      description="Un prospecto que todavía no se convierte en una oportunidad."
      onClose={onClose}
      width={620}
      footer={
        <>
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar lead'}</button>
        </>
      }
    >
      <form id={formId} className="crm-form-grid" onSubmit={(event) => void submit(event)}>
        <Field label="Nombre" wide>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={160} autoFocus required />
        </Field>
        <Field label="Empresa">
          <input className="input" value={company} onChange={(event) => setCompany(event.target.value)} maxLength={160} />
        </Field>
        <Field label="Origen">
          <input className="input" value={source} onChange={(event) => setSource(event.target.value)} maxLength={120} placeholder="Referido, sitio web, evento…" />
        </Field>
        <Field label="Correo">
          <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={255} placeholder="nombre@empresa.com" />
        </Field>
        <Field label="Teléfono">
          <input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} />
        </Field>
        <Field label="Estado">
          {converted ? (
            <input className="input" value="Convertido" disabled aria-label="Estado" />
          ) : (
            <select className="input" value={status} onChange={(event) => setStatus(event.target.value as CrmLeadStatus)} aria-label="Estado">
              {(['nuevo', 'contactado', 'calificado', 'descalificado'] as CrmLeadStatus[]).map((item) => (
                <option key={item} value={item}>{CRM_LEAD_STATUS_META[item]}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Responsable">
          <MemberSelect value={ownerId} onChange={setOwnerId} members={crm.members} />
        </Field>
        <Field label="Notas" wide>
          <textarea className="textarea" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={4000} />
        </Field>
      </form>
    </Modal>
  )
}

function OpportunityDialog({ dialog, crm, currentUserId, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'opportunity' }> }) {
  const notify = useToast()
  const opportunity = dialog.opportunity
  const firstAccountId = crm.accounts[0]?.id ?? ''
  const [accountId, setAccountId] = useState(opportunity?.accountId ?? dialog.accountId ?? firstAccountId)
  const [contactId, setContactId] = useState(opportunity?.contactId ?? '')
  const [name, setName] = useState(opportunity?.name ?? '')
  const [description, setDescription] = useState(opportunity?.description ?? '')
  const [stage, setStage] = useState<CrmStage>(opportunity?.stage ?? 'nuevo')
  const [amount, setAmount] = useState(String(opportunity?.amount ?? 0))
  const [currency, setCurrency] = useState(opportunity?.currency ?? 'MXN')
  const [probability, setProbability] = useState(opportunity?.probability ?? CRM_STAGE_META.nuevo.probability)
  const [expectedCloseDate, setExpectedCloseDate] = useState(dateInput(opportunity?.expectedCloseDate))
  const [source, setSource] = useState(opportunity?.source ?? '')
  const [ownerId, setOwnerId] = useState(opportunity?.ownerId ?? currentUserId)
  const [lostReason, setLostReason] = useState(opportunity?.lostReason ?? '')
  const [busy, setBusy] = useState(false)
  const formId = useId()
  const accountContacts = crm.contacts.filter((contact) => !accountId || contact.accountId === accountId || contact.accountId === null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!accountId) {
      notify('Primero crea una cuenta para la oportunidad.')
      return
    }
    if (!name.trim()) {
      notify('Escribe el nombre de la oportunidad.')
      return
    }
    const parsedAmount = Number(amount.replace(',', '.'))
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      notify('Escribe un importe válido.')
      return
    }
    setBusy(true)
    try {
      const input: CrmOpportunityInput = {
        accountId,
        contactId: contactId || null,
        name: name.trim(),
        description,
        stage,
        amount: parsedAmount,
        currency: currency.trim().toUpperCase(),
        probability,
        expectedCloseDate: expectedCloseDate || null,
        source,
        ownerId: ownerId || null,
        lostReason,
      }
      const next = opportunity ? await api.crmUpdateOpportunity(opportunity.id, input) : await api.crmCreateOpportunity(input)
      const nextOpportunity = opportunity ? next.opportunities.find((item) => item.id === opportunity.id) : undefined
      const wonNow = opportunity && opportunity.stage !== 'ganada' && stage === 'ganada'
      const message = wonNow
        ? nextOpportunity?.projectId && !opportunity?.projectId
          ? 'Oportunidad ganada · proyecto creado'
          : 'Oportunidad ganada'
        : opportunity ? 'Oportunidad actualizada' : 'Oportunidad creada'
      onChanged(next, {
        tab: opportunity ? undefined : dialog.accountId ? 'accounts' : 'pipeline',
        accountId: accountId,
        message,
        refreshWorkspace: Boolean(wonNow && nextOpportunity?.projectId),
      })
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={opportunity ? 'Editar oportunidad' : 'Nueva oportunidad'}
      description="Una venta posible con importe, etapa y fecha de cierre."
      onClose={onClose}
      width={680}
      footer={
        <>
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar oportunidad'}</button>
        </>
      }
    >
      <form id={formId} className="crm-form-grid" onSubmit={(event) => void submit(event)}>
        <Field label="Cuenta">
          <select
            className="input"
            value={accountId}
            required
            onChange={(event) => {
              setAccountId(event.target.value)
              const stillValid = crm.contacts.some((contact) => contact.id === contactId && (contact.accountId === event.target.value || contact.accountId === null))
              if (!stillValid) setContactId('')
            }}
            aria-label="Cuenta"
          >
            {crm.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
        </Field>
        <Field label="Contacto">
          <select className="input" value={contactId} onChange={(event) => setContactId(event.target.value)} aria-label="Contacto">
            <option value="">Sin contacto</option>
            {accountContacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
          </select>
        </Field>
        <Field label="Nombre" wide>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={200} autoFocus required />
        </Field>
        <Field label="Etapa">
          {opportunity ? (
            <select
              className="input"
              value={stage}
              onChange={(event) => {
                const nextStage = event.target.value as CrmStage
                setStage(nextStage)
                setProbability(CRM_STAGE_META[nextStage].probability)
                if (nextStage === 'perdida' && !lostReason) setLostReason('')
              }}
              aria-label="Etapa"
            >
              {CRM_STAGES.map((item) => <option key={item} value={item}>{CRM_STAGE_META[item].label}</option>)}
            </select>
          ) : (
            <input className="input" value="Nuevo" disabled aria-label="Etapa inicial" />
          )}
        </Field>
        <Field label="Importe">
          <input className="input crm-number" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        </Field>
        <Field label="Moneda">
          <input className="input crm-currency" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} maxLength={3} placeholder="MXN" />
        </Field>
        {opportunity && (
          <Field label="Probabilidad">
            <div className="crm-probability">
              <input className="input crm-number" type="number" min="0" max="100" value={probability} onChange={(event) => setProbability(Number(event.target.value))} />
              <span>%</span>
            </div>
          </Field>
        )}
        <Field label="Cierre esperado">
          <input className="input" type="date" value={expectedCloseDate} onChange={(event) => setExpectedCloseDate(event.target.value)} />
        </Field>
        <Field label="Responsable">
          <MemberSelect value={ownerId} onChange={setOwnerId} members={crm.members} />
        </Field>
        <Field label="Origen">
          <input className="input" value={source} onChange={(event) => setSource(event.target.value)} maxLength={120} placeholder="Referido, sitio web, evento…" />
        </Field>
        <Field label="Descripción" wide>
          <textarea className="textarea" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={4000} />
        </Field>
        {stage === 'perdida' && (
          <Field label="Motivo de pérdida" wide>
            <input className="input" value={lostReason} onChange={(event) => setLostReason(event.target.value)} maxLength={300} placeholder="Precio, momento, presupuesto…" />
          </Field>
        )}
      </form>
    </Modal>
  )
}

function ActivityDialog({ dialog, crm, currentUserId, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'activity' }> }) {
  const notify = useToast()
  const { account, activity } = dialog
  const [type, setType] = useState<CrmActivityType>(activity?.type ?? 'llamada')
  const [subject, setSubject] = useState(activity?.subject ?? '')
  const [description, setDescription] = useState(activity?.description ?? '')
  const [target, setTarget] = useState(`${activity?.targetType ?? 'cuenta'}:${activity?.targetId ?? account.id}`)
  const [ownerId, setOwnerId] = useState(activity?.ownerId ?? currentUserId)
  const [occurredAt, setOccurredAt] = useState(dateTimeInput(activity?.occurredAt))
  const [dueAt, setDueAt] = useState(activity?.dueAt ? dateTimeInput(activity.dueAt) : toLocalDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000)))
  const [completed, setCompleted] = useState(activity?.completed ?? true)
  const [busy, setBusy] = useState(false)
  const formId = useId()
  const contacts = crm.contacts.filter((contact) => contact.accountId === account.id)
  const opportunities = crm.opportunities.filter((opportunity) => opportunity.accountId === account.id)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!subject.trim()) {
      notify('Escribe el asunto de la actividad.')
      return
    }
    const [targetType, targetId] = target.split(':') as [CrmTargetType, string]
    setBusy(true)
    try {
      const input = {
        type,
        subject: subject.trim(),
        description,
        targetType,
        targetId,
        ownerId: ownerId || null,
        occurredAt: isoFromLocal(occurredAt),
        dueAt: type === 'seguimiento' ? isoFromLocal(dueAt) : null,
        completed,
      }
      const next = activity ? await api.crmUpdateActivity(activity.id, input) : await api.crmCreateActivity(input)
      onChanged(next, { accountId: account.id, tab: 'accounts', message: activity ? 'Actividad actualizada' : 'Actividad registrada' })
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={activity ? 'Editar actividad' : 'Registrar actividad'}
      description={account.name}
      onClose={onClose}
      width={620}
      footer={
        <>
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar actividad'}</button>
        </>
      }
    >
      <form id={formId} className="crm-form-grid" onSubmit={(event) => void submit(event)}>
        <Field label="Tipo">
          <select
            className="input"
            value={type}
            onChange={(event) => {
              const nextType = event.target.value as CrmActivityType
              setType(nextType)
              if (!activity) setCompleted(nextType !== 'seguimiento')
            }}
            aria-label="Tipo de actividad"
          >
            {(Object.keys(CRM_ACTIVITY_META) as CrmActivityType[]).map((item) => (
              <option key={item} value={item}>{CRM_ACTIVITY_META[item]}</option>
            ))}
          </select>
        </Field>
        <Field label="Responsable">
          <MemberSelect value={ownerId} onChange={setOwnerId} members={crm.members} />
        </Field>
        <Field label="Asunto" wide>
          <input className="input" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} placeholder="Llamada de descubrimiento" autoFocus required />
        </Field>
        {!activity && (opportunities.length > 0 || contacts.length > 0) && (
          <Field label="Relacionado con" wide>
            <select className="input" value={target} onChange={(event) => setTarget(event.target.value)} aria-label="Relacionado con">
              <option value={`cuenta:${account.id}`}>Cuenta · {account.name}</option>
              {contacts.map((contact) => <option key={contact.id} value={`contacto:${contact.id}`}>Contacto · {contact.name}</option>)}
              {opportunities.map((opportunity) => <option key={opportunity.id} value={`oportunidad:${opportunity.id}`}>Oportunidad · {opportunity.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Fecha">
          <input className="input" type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} />
        </Field>
        {type === 'seguimiento' && (
          <Field label="Fecha de seguimiento">
            <input className="input" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} required />
            <span className="crm-field__hint">Queda pendiente hasta que lo marques como completado.</span>
          </Field>
        )}
        <Field label="Descripción" wide>
          <textarea className="textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={4000} placeholder="Lo tratado, próximos pasos o detalle del correo" />
        </Field>
        <label className="crm-check crm-field--wide">
          <input type="checkbox" checked={completed} onChange={(event) => setCompleted(event.target.checked)} />
          <span>{type === 'seguimiento' ? 'Seguimiento completado' : 'Actividad completada'}</span>
        </label>
      </form>
    </Modal>
  )
}

function NoteDialog({ dialog, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'note' }> }) {
  const notify = useToast()
  const { account } = dialog
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const formId = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    try {
      const next = await api.crmCreateNote({ targetType: 'cuenta', targetId: account.id, body })
      onChanged(next, { accountId: account.id, tab: 'accounts', message: 'Nota agregada' })
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Nueva nota"
      description={account.name}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy || !body.trim()}>{busy ? 'Guardando…' : 'Guardar nota'}</button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)}>
        <textarea className="textarea" rows={5} value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} placeholder="Decisiones, contexto o acuerdos de la conversación" autoFocus required />
      </form>
    </Modal>
  )
}

function ConvertDialog({ dialog, crm, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'convert' }> }) {
  const notify = useToast()
  const { lead } = dialog
  const [opportunityName, setOpportunityName] = useState(`${lead.company || lead.name} · Oportunidad`)
  const [amount, setAmount] = useState('0')
  const [expectedCloseDate, setExpectedCloseDate] = useState('')
  const [busy, setBusy] = useState(false)
  const formId = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const parsedAmount = Number(amount.replace(',', '.'))
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      notify('Escribe un importe válido.')
      return
    }
    setBusy(true)
    try {
      const next = await api.crmConvertLead(lead.id, {
        opportunityName: opportunityName.trim(),
        amount: parsedAmount,
        expectedCloseDate: expectedCloseDate || null,
      })
      const converted = next.leads.find((item) => item.id === lead.id)
      onChanged(next, {
        accountId: converted?.convertedAccountId ?? undefined,
        tab: 'accounts',
        message: 'Lead convertido en cuenta, contacto y oportunidad',
      })
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Convertir lead"
      description={`Se creará o reutilizará la cuenta ${lead.company || lead.name} con su contacto y una oportunidad.`}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn--primary" disabled={busy}>{busy ? 'Convirtiendo…' : 'Convertir lead'}</button>
        </>
      }
    >
      <form id={formId} className="crm-form-grid" onSubmit={(event) => void submit(event)}>
        <div className="crm-lead-summary crm-field--wide">
          <strong>{lead.name}</strong>
          <span>{[lead.company, lead.email, lead.phone].filter(Boolean).join(' · ')}</span>
        </div>
        <Field label="Nombre de la oportunidad" wide>
          <input className="input" value={opportunityName} onChange={(event) => setOpportunityName(event.target.value)} maxLength={200} required />
        </Field>
        <Field label="Importe estimado">
          <input className="input crm-number" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="Cierre esperado">
          <input className="input" type="date" value={expectedCloseDate} onChange={(event) => setExpectedCloseDate(event.target.value)} />
        </Field>
        {crm.accounts.some((account) => account.name.toLowerCase() === (lead.company || lead.name).toLowerCase()) && (
          <p className="crm-form-note crm-field--wide">Ya existe una cuenta con ese nombre: se reutilizará.</p>
        )}
      </form>
    </Modal>
  )
}

function AccessDialog({ crm, onClose, onChanged }: DialogProps & { dialog: Extract<CrmDialog, { kind: 'access' }> }) {
  const notify = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const { data } = useWorkspace()
  const members = crm.members

  async function changeRole(member: CrmMember, role: CrmRole) {
    setBusyId(member.id)
    try {
      const next = await api.crmUpdateMemberRole(member.id, role)
      onChanged(next, { message: 'Rol CRM actualizado' })
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Modal
      title="Accesos al CRM"
      description="Los roles CRM son independientes de los roles de proyecto. El propietario siempre puede administrar el CRM."
      onClose={onClose}
      width={620}
      footer={<button type="button" className="btn btn--secondary" onClick={onClose}>Cerrar</button>}
    >
      <div className="crm-access-list">
        {members.map((member) => {
          const fixed = member.owner || member.id === data.currentUserId
          return (
            <div className="crm-access-row" key={member.id}>
              <Avatar member={data.members.find((item) => item.id === member.id)} size="sm" />
              <span className="crm-access-row__identity">
                <strong>{member.name}{member.id === data.currentUserId ? ' · tú' : ''}</strong>
                <small>{member.email}</small>
              </span>
              {fixed ? (
                <span className="crm-role-label">{member.owner ? 'Propietario · Responsable' : CRM_ROLE_META[member.role]}</span>
              ) : (
                <select
                  className="input crm-access-row__select"
                  value={member.role}
                  disabled={busyId === member.id}
                  onChange={(event) => void changeRole(member, event.target.value as CrmRole)}
                  aria-label={`Rol CRM de ${member.name}`}
                >
                  {(Object.keys(CRM_ROLE_META) as CrmRole[]).map((role) => (
                    <option key={role} value={role}>{CRM_ROLE_META[role]}</option>
                  ))}
                </select>
              )}
            </div>
          )
        })}
      </div>
      <div className="crm-access-help">
        <p><strong>Lector</strong> consulta cuentas, oportunidades, actividades y notas.</p>
        <p><strong>Vendedor</strong> registra y actualiza el trabajo comercial.</p>
        <p><strong>Responsable</strong> también administra accesos.</p>
      </div>
    </Modal>
  )
}
