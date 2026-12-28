import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock3,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  StickyNote,
  Target,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type {
  CrmAccount,
  CrmActivity,
  CrmActivityInput,
  CrmActivityType,
  CrmContact,
  CrmLead,
  CrmLeadStatus,
  CrmOpportunity,
  CrmOpportunityInput,
  CrmSnapshot,
  CrmStage,
} from '../types'
import {
  CRM_ACTIVITY_META,
  CRM_LEAD_STATUS_META,
  CRM_STAGES,
  CRM_STAGE_META,
} from '../types'
import { ApiError, api } from '../lib/api'
import { useWorkspace } from '../store/store'
import { useToast } from './ui'
import { CrmDialogs } from './crm/CrmDialogs'
import type { CrmChangedOptions, CrmDialog, CrmTab } from './crm/CrmDialogs'

const ACTIVITY_ICON: Record<CrmActivityType, typeof Phone> = {
  llamada: Phone,
  reunion: Users,
  correo: Mail,
  seguimiento: Clock3,
}

const CRM_SECTION_LABEL: Record<CrmTab, string> = {
  pipeline: 'Embudo',
  accounts: 'Cuentas',
  contacts: 'Contactos',
  leads: 'Leads',
}

function money(amount: number, currency = 'MXN') {
  const value = Number.isFinite(amount) ? amount : 0
  const safeCurrency = /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : 'MXN'
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `${safeCurrency} ${value.toFixed(2)}`
  }
}

function dateOnly(value: string | null) {
  if (!value) return ''
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return value
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' }).format(new Date(year, month - 1, day))
}

function dateTime(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message
  return error instanceof Error ? error.message : 'No se pudo completar la operación.'
}

function leadStatusRank(status: CrmLeadStatus) {
  return ['nuevo', 'contactado', 'calificado', 'descalificado', 'convertido'].indexOf(status)
}

function opportunityInput(opportunity: CrmOpportunity, overrides: Partial<CrmOpportunityInput> = {}): CrmOpportunityInput {
  return {
    accountId: opportunity.accountId,
    contactId: opportunity.contactId,
    name: opportunity.name,
    description: opportunity.description,
    stage: opportunity.stage,
    amount: opportunity.amount,
    currency: opportunity.currency,
    probability: opportunity.probability,
    expectedCloseDate: opportunity.expectedCloseDate,
    source: opportunity.source,
    ownerId: opportunity.ownerId,
    lostReason: opportunity.lostReason,
    ...overrides,
  }
}

function activityInput(activity: CrmActivity, overrides: Partial<CrmActivityInput> = {}): CrmActivityInput {
  return {
    type: activity.type,
    subject: activity.subject,
    description: activity.description,
    targetType: activity.targetType,
    targetId: activity.targetId,
    ownerId: activity.ownerId,
    occurredAt: activity.occurredAt,
    dueAt: activity.dueAt,
    completed: activity.completed,
    ...overrides,
  }
}

function safeWebsite(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null
  return `https://${trimmed}`
}

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('')
}

export function Crm({
  section,
  onSectionChange,
  onBack,
  onOpenProject,
}: {
  section: CrmTab
  onSectionChange: (section: CrmTab) => void
  onBack: () => void
  onOpenProject: (projectId: string) => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const [crm, setCrm] = useState<CrmSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<CrmDialog | null>(null)
  const [accountSearch, setAccountSearch] = useState('')
  const [contactSearch, setContactSearch] = useState('')
  const [contactAccountFilter, setContactAccountFilter] = useState('all')
  const [leadSearch, setLeadSearch] = useState('')
  const [enabling, setEnabling] = useState(false)
  const [movingId, setMovingId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const next = await api.crm()
        if (!active) return
        setCrm(next)
        setLoadError(null)
      } catch (error) {
        if (!active) return
        setCrm(null)
        setLoadError(errorMessage(error))
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [data])

  useEffect(() => {
    if (!crm || !crm.enabled) return
    if (!accountId || !crm.accounts.some((account) => account.id === accountId)) {
      setAccountId(crm.accounts[0]?.id ?? null)
    }
  }, [accountId, crm])

  async function refreshCrm() {
    try {
      const next = await api.crm()
      setCrm(next)
      setLoadError(null)
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  async function enableCrm() {
    setEnabling(true)
    try {
      const next = await api.crmUpdateSettings(true)
      setCrm(next)
      setLoadError(null)
      await actions.refresh()
      notify('CRM activado en este espacio')
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setEnabling(false)
    }
  }

  function handleChanged(next: CrmSnapshot, options?: CrmChangedOptions) {
    setCrm(next)
    if (options?.tab) onSectionChange(options.tab)
    if (options?.accountId !== undefined) setAccountId(options.accountId)
    if (options?.message) notify(options.message)
    if (options?.refreshWorkspace) void actions.refresh()
  }

  async function moveOpportunity(opportunity: CrmOpportunity, stage: CrmStage) {
    if (stage === opportunity.stage || movingId) return
    setMovingId(opportunity.id)
    try {
      const next = await api.crmUpdateOpportunity(opportunity.id, opportunityInput(opportunity, {
        stage,
        probability: CRM_STAGE_META[stage].probability,
        lostReason: stage === 'perdida' ? opportunity.lostReason : '',
      }))
      handleChanged(next)
      const updated = next.opportunities.find((item) => item.id === opportunity.id)
      if (stage === 'ganada') {
        notify(updated?.projectId && !opportunity.projectId ? 'Oportunidad ganada · proyecto creado' : 'Oportunidad ganada')
        if (updated?.projectId && !opportunity.projectId) void actions.refresh()
      } else if (stage === 'perdida') {
        notify('Oportunidad marcada como perdida')
      } else {
        notify(`Oportunidad movida a ${CRM_STAGE_META[stage].label}`)
      }
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setMovingId(null)
    }
  }

  async function completeActivity(activity: CrmActivity) {
    try {
      const next = await api.crmUpdateActivity(activity.id, activityInput(activity, { completed: true }))
      handleChanged(next, { message: 'Seguimiento completado' })
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  const canWrite = crm ? crm.role === 'responsable' || crm.role === 'vendedor' : false
  const canManage = crm?.role === 'responsable'

  if (loading && !crm) {
    return (
      <div className="page">
        <div className="page__inner">
          <div className="crm-loading">Cargando CRM…</div>
        </div>
      </div>
    )
  }

  if (!crm) {
    return (
      <div className="page">
        <div className="page__inner">
          <div className="crm-empty panel">
            <div className="crm-empty__mark"><Briefcase size={20} strokeWidth={1.7} aria-hidden="true" /></div>
            <h1>CRM no disponible</h1>
            <p>{loadError ?? 'No se pudo cargar el CRM en este espacio de trabajo.'}</p>
            <button type="button" className="btn btn--secondary" onClick={onBack}>Volver a proyectos</button>
          </div>
        </div>
      </div>
    )
  }

  if (!crm.enabled) {
    return (
      <div className="page">
        <div className="page__inner">
          <div className="crm-activation panel">
            <span className="crm-kicker">CRM</span>
            <h1>Ventas y clientes dentro de Tum</h1>
            <p className="crm-activation__lead">
              Gestiona cuentas, contactos, leads y oportunidades en el mismo espacio donde tu equipo planifica el trabajo.
            </p>
            <ul className="crm-activation__list">
              <li><Building2 size={16} strokeWidth={1.8} aria-hidden="true" />Cuentas y contactos con una ficha cronológica por cliente</li>
              <li><Briefcase size={16} strokeWidth={1.8} aria-hidden="true" />Embudo de oportunidades con etapas, importe y probabilidad</li>
              <li><Target size={16} strokeWidth={1.8} aria-hidden="true" />Cuando una oportunidad se gana, se crea un proyecto vinculado</li>
              <li><Users size={16} strokeWidth={1.8} aria-hidden="true" />Roles CRM independientes de los roles de tus proyectos</li>
            </ul>
            <div className="crm-activation__foot">
              <button type="button" className="btn btn--primary" onClick={() => void enableCrm()} disabled={enabling}>
                {enabling ? 'Activando…' : 'Activar CRM'}
              </button>
              <span>Solo el propietario del espacio puede activarlo. Comparte usuarios, notificaciones y respaldo con Tum.</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const selectedAccount = crm.accounts.find((account) => account.id === accountId) ?? null
  const openOpportunities = crm.opportunities.filter((item) => item.stage !== 'ganada' && item.stage !== 'perdida')
  const wonOpportunities = crm.opportunities.filter((item) => item.stage === 'ganada')
  const openLeads = crm.leads.filter((lead) => lead.status !== 'convertido' && lead.status !== 'descalificado')
  const currencies = Array.from(new Set(crm.opportunities.map((item) => item.currency)))
  const mainCurrency = currencies.includes('MXN') ? 'MXN' : currencies[0] ?? 'MXN'
  const openTotal = openOpportunities.filter((item) => item.currency === mainCurrency).reduce((sum, item) => sum + item.amount, 0)
  const weightedTotal = openOpportunities.filter((item) => item.currency === mainCurrency).reduce((sum, item) => sum + item.amount * item.probability / 100, 0)
  const wonTotal = wonOpportunities.filter((item) => item.currency === mainCurrency).reduce((sum, item) => sum + item.amount, 0)

  const filteredAccounts = crm.accounts.filter((account) => {
    const term = accountSearch.trim().toLowerCase()
    if (!term) return true
    return [account.name, account.industry, account.website, account.phone].some((value) => value.toLowerCase().includes(term))
  })
  const filteredLeads = crm.leads.filter((lead) => {
    const term = leadSearch.trim().toLowerCase()
    if (!term) return true
    return [lead.name, lead.company, lead.email, lead.phone, lead.source, CRM_LEAD_STATUS_META[lead.status]].some((value) => value.toLowerCase().includes(term))
  })
  const filteredContacts = crm.contacts.filter((contact) => {
    const account = crm.accounts.find((item) => item.id === contact.accountId)
    const matchesAccount = contactAccountFilter === 'all' || contact.accountId === contactAccountFilter
    const term = contactSearch.trim().toLowerCase()
    const matchesSearch = !term || [
      contact.name,
      contact.email,
      contact.phone,
      contact.jobTitle,
      contact.notes,
      account?.name ?? '',
    ].some((value) => value.toLowerCase().includes(term))
    return matchesAccount && matchesSearch
  })

  const headerCreate = () => {
    if (!canWrite) return null
    if (section === 'pipeline' && crm.accounts.length > 0) {
      return <button type="button" className="btn btn--primary" onClick={() => setDialog({ kind: 'opportunity' })}><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Nueva oportunidad</button>
    }
    if (section === 'contacts') {
      return <button type="button" className="btn btn--primary" onClick={() => setDialog({ kind: 'contact', origin: 'contacts' })}><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Nuevo contacto</button>
    }
    if (section === 'leads') {
      return <button type="button" className="btn btn--primary" onClick={() => setDialog({ kind: 'lead' })}><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Nuevo lead</button>
    }
    return <button type="button" className="btn btn--primary" onClick={() => setDialog({ kind: 'account' })}><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Nueva cuenta</button>
  }

  return (
    <div className="page crm-page">
      <div className="page__inner">
        <div className="page-head crm-page-head">
          <div>
            <span className="crm-kicker">Tum CRM</span>
            <h1>{CRM_SECTION_LABEL[section]}</h1>
            <p className="page-head__sub">
              Cuentas, contactos y oportunidades de {data.workspace.name}
            </p>
          </div>
          <div className="page-head__actions">
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => void refreshCrm()} title="Actualizar CRM">
              <RefreshCw size={14} strokeWidth={1.8} aria-hidden="true" />Actualizar
            </button>
            {canManage && (
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => setDialog({ kind: 'access' })}>
                <Settings2 size={14} strokeWidth={1.8} aria-hidden="true" />Accesos
              </button>
            )}
            {headerCreate()}
          </div>
        </div>

        {section === 'pipeline' && (
        <section className="crm-summary panel" aria-label="Resumen del embudo">
          <div className="crm-summary__main">
            <span className="crm-label">Pipeline abierto</span>
            <strong className="crm-summary__hero">{money(openTotal, mainCurrency)}</strong>
            <span className="crm-summary__sub">
              {openOpportunities.length} {openOpportunities.length === 1 ? 'oportunidad' : 'oportunidades'} · ponderado {money(weightedTotal, mainCurrency)}
              {currencies.some((currency) => currency !== mainCurrency) ? ' · importes en otras monedas no incluidos' : ''}
            </span>
            <span className="crm-measure" aria-hidden="true" />
          </div>
          <SummaryStat label="Ganado" value={money(wonTotal, mainCurrency)} note={`${wonOpportunities.length} ${wonOpportunities.length === 1 ? 'oportunidad ganada' : 'oportunidades ganadas'}`} />
          <SummaryStat label="Cuentas" value={String(crm.accounts.length)} note={`${crm.contacts.length} ${crm.contacts.length === 1 ? 'contacto' : 'contactos'}`} />
          <SummaryStat label="Leads abiertos" value={String(openLeads.length)} note={`${crm.leads.filter((lead) => lead.status === 'convertido').length} convertidos`} />
        </section>
        )}

        {section === 'pipeline' && (
          <PipelineView
            crm={crm}
            canWrite={canWrite}
            movingId={movingId}
            onMove={(opportunity, stage) => void moveOpportunity(opportunity, stage)}
            onOpen={(opportunity) => {
              if (canWrite) setDialog({ kind: 'opportunity', opportunity })
            }}
            onCreate={() => setDialog(crm.accounts.length ? { kind: 'opportunity' } : { kind: 'account' })}
            hasAccounts={crm.accounts.length > 0}
          />
        )}

        {section === 'accounts' && (
          <div className="crm-accounts">
            <aside className="crm-accounts__list panel">
              <div className="crm-search">
                <Search size={15} strokeWidth={1.8} aria-hidden="true" />
                <input className="input" value={accountSearch} onChange={(event) => setAccountSearch(event.target.value)} placeholder="Buscar cuentas" aria-label="Buscar cuentas" />
              </div>
              <div className="crm-account-list">
                {filteredAccounts.map((account) => {
                  const accountOpps = crm.opportunities.filter((item) => item.accountId === account.id)
                  const activeOpps = accountOpps.filter((item) => item.stage !== 'ganada' && item.stage !== 'perdida')
                  return (
                    <button
                      type="button"
                      key={account.id}
                      className={`crm-account-row ${accountId === account.id ? 'crm-account-row--active' : ''}`}
                      onClick={() => setAccountId(account.id)}
                    >
                      <span className="crm-account-row__mark" aria-hidden="true">{initials(account.name)}</span>
                      <span className="crm-account-row__text">
                        <strong>{account.name}</strong>
                        <small>{account.industry || 'Sin industria'} · {activeOpps.length} {activeOpps.length === 1 ? 'oportunidad abierta' : 'oportunidades abiertas'}</small>
                      </span>
                    </button>
                  )
                })}
                {filteredAccounts.length === 0 && (
                  <div className="crm-list-empty">
                    {crm.accounts.length === 0 ? 'Aún no hay cuentas.' : 'Ninguna cuenta coincide con la búsqueda.'}
                  </div>
                )}
              </div>
              {canWrite && (
                <button type="button" className="crm-list-add" onClick={() => setDialog({ kind: 'account' })}>
                  <Plus size={14} strokeWidth={2} aria-hidden="true" />Nueva cuenta
                </button>
              )}
            </aside>

            {selectedAccount ? (
              <AccountDetail
                account={selectedAccount}
                crm={crm}
                canWrite={canWrite}
                projects={data.projects}
                onOpenProject={onOpenProject}
                onOpenDialog={setDialog}
                onCompleteActivity={(activity) => void completeActivity(activity)}
              />
            ) : (
              <div className="crm-empty panel crm-empty--accounts">
                <div className="crm-empty__mark"><Building2 size={20} strokeWidth={1.7} aria-hidden="true" /></div>
                <h2>Tu cartera empieza aquí</h2>
                <p>Crea una cuenta para guardar contactos, oportunidades, actividades y notas del cliente en un solo lugar.</p>
                {canWrite && <button type="button" className="btn btn--primary" onClick={() => setDialog({ kind: 'account' })}><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Nueva cuenta</button>}
              </div>
            )}
          </div>
        )}

        {section === 'contacts' && (
          <ContactsView
            crm={crm}
            contacts={filteredContacts}
            accountFilter={contactAccountFilter}
            onAccountFilter={setContactAccountFilter}
            search={contactSearch}
            onSearch={setContactSearch}
            canWrite={canWrite}
            onEdit={(contact) => setDialog({ kind: 'contact', contact, origin: 'contacts' })}
            onOpenAccount={(contact) => {
              if (!contact.accountId) return
              setAccountId(contact.accountId)
              onSectionChange('accounts')
            }}
            onCreate={() => setDialog({ kind: 'contact', origin: 'contacts' })}
          />
        )}

        {section === 'leads' && (
          <LeadsView
            crm={crm}
            leads={filteredLeads}
            search={leadSearch}
            onSearch={setLeadSearch}
            canWrite={canWrite}
            onEdit={(lead) => setDialog({ kind: 'lead', lead })}
            onConvert={(lead) => setDialog({ kind: 'convert', lead })}
            onOpenAccount={(lead) => {
              if (!lead.convertedAccountId) return
              setAccountId(lead.convertedAccountId)
              onSectionChange('accounts')
            }}
            onCreate={() => setDialog({ kind: 'lead' })}
          />
        )}
      </div>

      {dialog && (
        <CrmDialogs
          dialog={dialog}
          crm={crm}
          currentUserId={data.currentUserId}
          onClose={() => setDialog(null)}
          onChanged={handleChanged}
        />
      )}
    </div>
  )
}

function SummaryStat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="crm-summary__stat">
      <span className="crm-label">{label}</span>
      <strong className="crm-summary__value">{value}</strong>
      <span className="crm-summary__note">{note}</span>
    </div>
  )
}

function PipelineView({
  crm,
  canWrite,
  movingId,
  onMove,
  onOpen,
  onCreate,
  hasAccounts,
}: {
  crm: CrmSnapshot
  canWrite: boolean
  movingId: string | null
  onMove: (opportunity: CrmOpportunity, stage: CrmStage) => void
  onOpen: (opportunity: CrmOpportunity) => void
  onCreate: () => void
  hasAccounts: boolean
}) {
  if (crm.opportunities.length === 0) {
    return (
      <div className="crm-empty panel">
        <div className="crm-empty__mark"><Briefcase size={20} strokeWidth={1.7} aria-hidden="true" /></div>
        <h2>El embudo está en blanco</h2>
        <p>{hasAccounts ? 'Registra tu primera oportunidad para empezar a medir el pipeline.' : 'Primero crea una cuenta; después podrás registrar oportunidades.'}</p>
        {canWrite && (
          <button type="button" className="btn btn--primary" onClick={onCreate}>
            <Plus size={15} strokeWidth={2.2} aria-hidden="true" />{hasAccounts ? 'Nueva oportunidad' : 'Nueva cuenta'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="crm-pipeline-scroll" role="region" aria-label="Embudo de oportunidades">
      <div className="crm-pipeline">
        {CRM_STAGES.map((stage) => {
          const items = crm.opportunities
            .filter((opportunity) => opportunity.stage === stage)
            .sort((left, right) => (left.expectedCloseDate ?? '9999-12-31').localeCompare(right.expectedCloseDate ?? '9999-12-31'))
          const stageCurrency = items[0]?.currency ?? 'MXN'
          const total = items.filter((item) => item.currency === stageCurrency).reduce((sum, item) => sum + item.amount, 0)
          return (
            <section className={`crm-column crm-column--${stage}`} key={stage} aria-label={`Etapa ${CRM_STAGE_META[stage].label}`}>
              <header className="crm-column__head">
                <div className="crm-column__title-line">
                  <span className="crm-column__title">{CRM_STAGE_META[stage].label}</span>
                  <span className="crm-column__count">{items.length}</span>
                </div>
                <span className="crm-column__total">{items.length ? money(total, stageCurrency) : '—'}</span>
              </header>
              <div className="crm-column__cards">
                {items.map((opportunity) => (
                  <OpportunityCard
                    key={opportunity.id}
                    opportunity={opportunity}
                    crm={crm}
                    canWrite={canWrite}
                    busy={movingId === opportunity.id}
                    onMove={(nextStage) => onMove(opportunity, nextStage)}
                    onOpen={() => onOpen(opportunity)}
                  />
                ))}
                {items.length === 0 && <div className="crm-column__empty">Sin oportunidades</div>}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function OpportunityCard({
  opportunity,
  crm,
  canWrite,
  busy,
  onMove,
  onOpen,
}: {
  opportunity: CrmOpportunity
  crm: CrmSnapshot
  canWrite: boolean
  busy: boolean
  onMove: (stage: CrmStage) => void
  onOpen: () => void
}) {
  const account = crm.accounts.find((item) => item.id === opportunity.accountId)
  const owner = crm.members.find((item) => item.id === opportunity.ownerId)
  const closed = opportunity.stage === 'ganada' || opportunity.stage === 'perdida'
  return (
    <article
      className={`crm-card ${canWrite ? 'crm-card--clickable' : ''} ${closed ? 'crm-card--closed' : ''}`}
      onClick={() => {
        if (canWrite) onOpen()
      }}
    >
      <div className="crm-card__top">
        <h3>{opportunity.name}</h3>
        {closed && opportunity.projectId && <CheckCircle2 size={15} strokeWidth={1.8} aria-label="Proyecto creado" />}
      </div>
      <p className="crm-card__account">{account?.name ?? 'Cuenta sin nombre'}</p>
      <div className="crm-card__figures">
        <strong>{money(opportunity.amount, opportunity.currency)}</strong>
        <span>{opportunity.probability}%</span>
      </div>
      <div className="crm-card__meta">
        <span className="crm-card__owner">
          {owner ? <><span className="crm-avatar-initials" title={owner.name} aria-hidden="true">{initials(owner.name)}</span>{owner.name}</> : 'Sin responsable'}
        </span>
        {opportunity.expectedCloseDate && <span>{dateOnly(opportunity.expectedCloseDate)}</span>}
      </div>
      {opportunity.stage === 'perdida' && opportunity.lostReason && <p className="crm-card__reason">{opportunity.lostReason}</p>}
      {canWrite && (
        <select
          className="crm-stage-select"
          value={opportunity.stage}
          disabled={busy}
          aria-label={`Mover ${opportunity.name} a otra etapa`}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => onMove(event.target.value as CrmStage)}
        >
          {CRM_STAGES.map((stage) => <option key={stage} value={stage}>{CRM_STAGE_META[stage].label}</option>)}
        </select>
      )}
    </article>
  )
}

function AccountDetail({
  account,
  crm,
  canWrite,
  projects,
  onOpenProject,
  onOpenDialog,
  onCompleteActivity,
}: {
  account: CrmAccount
  crm: CrmSnapshot
  canWrite: boolean
  projects: Array<{ id: string; key: string; name: string }>
  onOpenProject: (projectId: string) => void
  onOpenDialog: (dialog: CrmDialog) => void
  onCompleteActivity: (activity: CrmActivity) => void
}) {
  const contacts = crm.contacts.filter((contact) => contact.accountId === account.id)
  const opportunities = crm.opportunities.filter((opportunity) => opportunity.accountId === account.id)
  const owner = crm.members.find((member) => member.id === account.ownerId)
  const contactIds = new Set(contacts.map((contact) => contact.id))
  const opportunityIds = new Set(opportunities.map((opportunity) => opportunity.id))
  const website = safeWebsite(account.website)

  const relatedActivities = crm.activities.filter((activity) => (
    activity.targetType === 'cuenta' && activity.targetId === account.id
  ) || (
    activity.targetType === 'contacto' && contactIds.has(activity.targetId)
  ) || (
    activity.targetType === 'oportunidad' && opportunityIds.has(activity.targetId)
  ))
  const relatedNotes = crm.notes.filter((note) => (
    note.targetType === 'cuenta' && note.targetId === account.id
  ) || (
    note.targetType === 'contacto' && contactIds.has(note.targetId)
  ) || (
    note.targetType === 'oportunidad' && opportunityIds.has(note.targetId)
  ))
  const movements = crm.movements.filter((movement) => opportunityIds.has(movement.opportunityId))
  const timeline = [
    ...relatedActivities.map((activity) => ({ id: `activity-${activity.id}`, at: activity.occurredAt, activity })),
    ...relatedNotes.map((note) => ({ id: `note-${note.id}`, at: note.createdAt, note })),
    ...movements.map((movement) => ({ id: `movement-${movement.id}`, at: movement.createdAt, movement })),
  ].sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
  const linkedProjects = opportunities
    .filter((opportunity) => opportunity.projectId)
    .map((opportunity) => ({ opportunity, project: projects.find((project) => project.id === opportunity.projectId) }))

  return (
    <section className="crm-detail panel">
      <header className="crm-detail__head">
        <div className="crm-detail__identity">
          <div className="crm-detail__mark" aria-hidden="true">{initials(account.name)}</div>
          <div>
            <h2>{account.name}</h2>
            <p>
              {[account.industry, account.phone].filter(Boolean).join(' · ') || 'Cuenta sin datos de contacto'}
            </p>
            {website ? <a href={website} target="_blank" rel="noreferrer">{account.website}</a> : account.website ? <span>{account.website}</span> : null}
          </div>
        </div>
        {canWrite && (
          <div className="crm-detail__actions">
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => onOpenDialog({ kind: 'account', account })}>Editar</button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => onOpenDialog({ kind: 'contact', accountId: account.id })}><Plus size={13} strokeWidth={2} aria-hidden="true" />Contacto</button>
            <button type="button" className="btn btn--primary btn--sm" onClick={() => onOpenDialog({ kind: 'opportunity', accountId: account.id })}><Plus size={13} strokeWidth={2} aria-hidden="true" />Oportunidad</button>
          </div>
        )}
      </header>

      <div className="crm-detail__meta">
        <span><span className="crm-label">Responsable</span>{owner ? <><span className="crm-avatar-initials" aria-hidden="true">{initials(owner.name)}</span>{owner.name}</> : 'Sin responsable'}</span>
        <span><span className="crm-label">Creada</span>{dateTime(account.createdAt)}</span>
      </div>
      {account.description && <p className="crm-detail__description">{account.description}</p>}

      <div className="crm-detail__grid">
        <div className="crm-detail__main">
          <section className="crm-detail-section">
            <header className="crm-section-head">
              <h3>Contactos</h3>
              <span className="crm-count">{contacts.length}</span>
            </header>
            {contacts.length === 0 ? (
              <p className="crm-section-empty">Aún no hay contactos en esta cuenta.</p>
            ) : (
              <div className="crm-contact-list">
                {contacts.map((contact) => (
                  <button
                    type="button"
                    key={contact.id}
                    className="crm-contact-row"
                    disabled={!canWrite}
                    onClick={() => onOpenDialog({ kind: 'contact', contact, accountId: account.id })}
                  >
                    <span className="crm-contact-row__name">{contact.name}</span>
                    <span className="crm-contact-row__role">{contact.jobTitle || 'Contacto'}</span>
                    <span className="crm-contact-row__links">
                      {contact.email && <span><Mail size={13} strokeWidth={1.8} aria-hidden="true" />{contact.email}</span>}
                      {contact.phone && <span><Phone size={13} strokeWidth={1.8} aria-hidden="true" />{contact.phone}</span>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="crm-detail-section">
            <header className="crm-section-head">
              <h3>Oportunidades</h3>
              <span className="crm-count">{opportunities.length}</span>
            </header>
            {opportunities.length === 0 ? (
              <p className="crm-section-empty">Esta cuenta todavía no tiene oportunidades.</p>
            ) : (
              <div className="crm-opportunity-list">
                {opportunities.map((opportunity) => (
                  <button
                    type="button"
                    key={opportunity.id}
                    className="crm-opportunity-row"
                    disabled={!canWrite}
                    onClick={() => onOpenDialog({ kind: 'opportunity', opportunity })}
                  >
                    <span className="crm-opportunity-row__name">{opportunity.name}</span>
                    <span className={`crm-stage-label crm-stage-label--${opportunity.stage}`}>{CRM_STAGE_META[opportunity.stage].label}</span>
                    <span className="crm-opportunity-row__amount">{money(opportunity.amount, opportunity.currency)}</span>
                    <span className="crm-opportunity-row__prob">{opportunity.probability}%</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {linkedProjects.length > 0 && (
            <section className="crm-detail-section">
              <header className="crm-section-head">
                <h3>Proyectos vinculados</h3>
                <span className="crm-count">{linkedProjects.length}</span>
              </header>
              <div className="crm-project-list">
                {linkedProjects.map(({ opportunity, project }) => (
                  <button
                    type="button"
                    key={opportunity.id}
                    className="crm-project-row"
                    onClick={() => project && onOpenProject(project.id)}
                    disabled={!project}
                  >
                    <span className="crm-project-row__key">{project?.key ?? 'Proyecto'}</span>
                    <span className="crm-project-row__name">{project?.name ?? 'Creado · actualiza la vista para abrirlo'}</span>
                    <ArrowRight size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="crm-timeline-panel">
          <header className="crm-section-head">
            <h3>Actividad</h3>
            <span className="crm-count">{relatedActivities.length + relatedNotes.length + movements.length}</span>
          </header>
          {canWrite && (
            <div className="crm-timeline-actions">
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => onOpenDialog({ kind: 'activity', account })}><Plus size={13} strokeWidth={2} aria-hidden="true" />Actividad</button>
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => onOpenDialog({ kind: 'note', account })}><StickyNote size={13} strokeWidth={1.8} aria-hidden="true" />Nota</button>
            </div>
          )}
          {timeline.length === 0 ? (
            <p className="crm-section-empty crm-timeline-empty">Sin actividades todavía. Registra una llamada, correo o nota para iniciar el historial.</p>
          ) : (
            <ol className="crm-timeline">
              {timeline.map((entry) => {
                if ('activity' in entry && entry.activity) {
                  const activity = entry.activity
                  const Icon = ACTIVITY_ICON[activity.type]
                  const owner = crm.members.find((member) => member.id === activity.ownerId)
                  return (
                    <li className="crm-timeline__item" key={entry.id}>
                      <span className="crm-timeline__icon" aria-hidden="true"><Icon size={15} strokeWidth={1.8} /></span>
                      <div className="crm-timeline__body">
                        <div className="crm-timeline__head">
                          <span className="crm-timeline__type">{CRM_ACTIVITY_META[activity.type]}{activity.type === 'seguimiento' && !activity.completed ? ' · pendiente' : ''}</span>
                          <time>{dateTime(activity.occurredAt)}</time>
                        </div>
                        <strong>{activity.subject}</strong>
                        {activity.description && <p>{activity.description}</p>}
                        <div className="crm-timeline__foot">
                          <span>{owner?.name ?? 'Equipo'}</span>
                          {activity.type === 'seguimiento' && !activity.completed && (
                            <button type="button" className="crm-timeline__link" onClick={() => onCompleteActivity(activity)}>
                              <CheckCircle2 size={13} strokeWidth={1.8} aria-hidden="true" />Completar
                            </button>
                          )}
                          {activity.dueAt && !activity.completed && <span>vence {dateTime(activity.dueAt)}</span>}
                        </div>
                      </div>
                    </li>
                  )
                }
                if ('note' in entry && entry.note) {
                  const note = entry.note
                  const author = crm.members.find((member) => member.id === note.authorId)
                  return (
                    <li className="crm-timeline__item" key={entry.id}>
                      <span className="crm-timeline__icon" aria-hidden="true"><StickyNote size={15} strokeWidth={1.8} /></span>
                      <div className="crm-timeline__body">
                        <div className="crm-timeline__head">
                          <span className="crm-timeline__type">Nota</span>
                          <time>{dateTime(note.createdAt)}</time>
                        </div>
                        <p className="crm-timeline__note">{note.body}</p>
                        <div className="crm-timeline__foot"><span>{author?.name ?? 'Equipo'}</span></div>
                      </div>
                    </li>
                  )
                }
                const movement = 'movement' in entry ? entry.movement : null
                if (!movement) return null
                const opportunity = crm.opportunities.find((item) => item.id === movement.opportunityId)
                const actor = crm.members.find((member) => member.id === movement.actorId)
                return (
                  <li className="crm-timeline__item" key={entry.id}>
                    <span className="crm-timeline__icon" aria-hidden="true"><ArrowRight size={15} strokeWidth={1.8} /></span>
                    <div className="crm-timeline__body">
                      <div className="crm-timeline__head">
                        <span className="crm-timeline__type">Etapa</span>
                        <time>{dateTime(movement.createdAt)}</time>
                      </div>
                      <strong>{opportunity?.name ?? 'Oportunidad'}</strong>
                      <p>{movement.fromStage ? `${CRM_STAGE_META[movement.fromStage].label} → ` : 'Creada en '}{CRM_STAGE_META[movement.toStage].label}</p>
                      <div className="crm-timeline__foot"><span>{actor?.name ?? 'Equipo'}</span></div>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </aside>
      </div>
    </section>
  )
}

function LeadsView({
  crm,
  leads,
  search,
  onSearch,
  canWrite,
  onEdit,
  onConvert,
  onOpenAccount,
  onCreate,
}: {
  crm: CrmSnapshot
  leads: CrmLead[]
  search: string
  onSearch: (value: string) => void
  canWrite: boolean
  onEdit: (lead: CrmLead) => void
  onConvert: (lead: CrmLead) => void
  onOpenAccount: (lead: CrmLead) => void
  onCreate: () => void
}) {
  const ordered = [...leads].sort((left, right) => leadStatusRank(left.status) - leadStatusRank(right.status) || right.updatedAt.localeCompare(left.updatedAt))

  return (
    <div className="crm-leads panel">
      <div className="crm-leads__toolbar">
        <div className="crm-search">
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          <input className="input" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Buscar leads" aria-label="Buscar leads" />
        </div>
        <span className="crm-leads__hint">{crm.leads.length} {crm.leads.length === 1 ? 'lead registrado' : 'leads registrados'}</span>
      </div>
      {ordered.length === 0 ? (
        <div className="crm-empty crm-empty--table">
          <div className="crm-empty__mark"><Users size={20} strokeWidth={1.7} aria-hidden="true" /></div>
          <h2>{crm.leads.length === 0 ? 'Aún no hay leads' : 'Ningún lead coincide'}</h2>
          <p>{crm.leads.length === 0 ? 'Registra un prospecto para darle seguimiento antes de convertirlo en oportunidad.' : 'Prueba con otro nombre, empresa o correo.'}</p>
          {canWrite && crm.leads.length === 0 && <button type="button" className="btn btn--primary" onClick={onCreate}><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Nuevo lead</button>}
        </div>
      ) : (
        <div className="crm-leads__table-wrap">
          <table className="crm-leads__table">
            <thead>
              <tr>
                <th>Lead</th>
                <th>Empresa</th>
                <th>Estado</th>
                <th>Origen</th>
                <th>Responsable</th>
                <th>Actualizado</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {ordered.map((lead) => {
                const owner = crm.members.find((member) => member.id === lead.ownerId)
                return (
                  <tr key={lead.id}>
                    <td>
                      <button type="button" className="crm-lead-name" disabled={!canWrite} onClick={() => onEdit(lead)}>
                        <strong>{lead.name}</strong>
                        <small>{lead.email || lead.phone || 'Sin datos de contacto'}</small>
                      </button>
                    </td>
                    <td>{lead.company || '—'}</td>
                    <td><span className={`crm-status crm-status--${lead.status}`}>{CRM_LEAD_STATUS_META[lead.status]}</span></td>
                    <td>{lead.source || '—'}</td>
                    <td>
                      <span className="crm-owner-cell">
                        {owner ? <><span className="crm-avatar-initials" aria-hidden="true">{initials(owner.name)}</span>{owner.name}</> : 'Sin responsable'}
                      </span>
                    </td>
                    <td className="crm-date-cell">{dateTime(lead.updatedAt)}</td>
                    <td className="crm-leads__actions">
                      {lead.status === 'convertido' ? (
                        lead.convertedAccountId ? <button type="button" className="btn btn--quiet btn--sm" onClick={() => onOpenAccount(lead)}>Ver cuenta</button> : <span className="crm-muted">Convertido</span>
                      ) : canWrite ? (
                        <>
                          <button type="button" className="btn btn--quiet btn--sm" onClick={() => onEdit(lead)}>Editar</button>
                          <button type="button" className="btn btn--secondary btn--sm" onClick={() => onConvert(lead)}>Convertir</button>
                        </>
                      ) : <span className="crm-muted">—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function ContactsView({
  crm,
  contacts,
  accountFilter,
  onAccountFilter,
  search,
  onSearch,
  canWrite,
  onEdit,
  onOpenAccount,
  onCreate,
}: {
  crm: CrmSnapshot
  contacts: CrmContact[]
  accountFilter: string
  onAccountFilter: (value: string) => void
  search: string
  onSearch: (value: string) => void
  canWrite: boolean
  onEdit: (contact: CrmContact) => void
  onOpenAccount: (contact: CrmContact) => void
  onCreate: () => void
}) {
  const ordered = [...contacts].sort((left, right) => left.name.localeCompare(right.name, 'es'))
  const countLabel = contacts.length === crm.contacts.length
    ? `${crm.contacts.length} ${crm.contacts.length === 1 ? 'contacto' : 'contactos'}`
    : `${contacts.length} de ${crm.contacts.length} contactos`

  return (
    <div className="crm-contacts panel">
      <div className="crm-contacts__toolbar">
        <div className="crm-search">
          <Search size={14} strokeWidth={1.8} aria-hidden="true" />
          <input
            className="input"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Buscar por nombre, correo, teléfono o empresa"
            aria-label="Buscar contactos"
          />
        </div>
        <select
          className="input crm-contacts__filter"
          value={accountFilter}
          onChange={(event) => onAccountFilter(event.target.value)}
          aria-label="Filtrar contactos por empresa"
        >
          <option value="all">Todas las empresas</option>
          {crm.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
        </select>
        <span className="crm-contacts__hint">{countLabel}</span>
      </div>

      {ordered.length === 0 ? (
        <div className="crm-empty crm-empty--table">
          <div className="crm-empty__mark"><Users size={20} strokeWidth={1.7} aria-hidden="true" /></div>
          <h2>{crm.contacts.length === 0 ? 'Aún no hay contactos' : 'Ningún contacto coincide'}</h2>
          <p>
            {crm.contacts.length === 0
              ? 'Los contactos se crean desde una cuenta o aquí mismo cuando ya tienes los datos de la persona.'
              : 'Prueba con otro nombre, correo, teléfono o empresa.'}
          </p>
          {canWrite && crm.contacts.length === 0 && (
            <button type="button" className="btn btn--primary" onClick={onCreate}>
              <Plus size={15} strokeWidth={2.2} aria-hidden="true" />Nuevo contacto
            </button>
          )}
        </div>
      ) : (
        <div className="crm-contacts__table-wrap">
          <table className="crm-contacts__table">
            <thead>
              <tr>
                <th>Contacto</th>
                <th>Empresa</th>
                <th>Correo</th>
                <th>Teléfono</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((contact) => {
                const account = crm.accounts.find((item) => item.id === contact.accountId)
                return (
                  <tr key={contact.id}>
                    <td>
                      <button
                        type="button"
                        className="crm-contact-name"
                        disabled={!canWrite}
                        onClick={() => onEdit(contact)}
                      >
                        <strong>{contact.name}</strong>
                        <small>{contact.jobTitle || 'Contacto'}</small>
                      </button>
                    </td>
                    <td>
                      {account ? (
                        <button type="button" className="crm-contact-company" onClick={() => onOpenAccount(contact)}>
                          <Building2 size={13} strokeWidth={1.8} aria-hidden="true" />{account.name}
                        </button>
                      ) : (
                        <span className="crm-muted">Sin empresa</span>
                      )}
                    </td>
                    <td className="crm-contact-data">{contact.email || '—'}</td>
                    <td className="crm-contact-data">{contact.phone || '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
