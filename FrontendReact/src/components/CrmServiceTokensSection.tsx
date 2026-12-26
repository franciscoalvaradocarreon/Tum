import { useEffect, useRef, useState } from 'react'
import { Check, Copy, KeyRound } from 'lucide-react'
import { api } from '../lib/api'
import { formatRelative } from '../lib/date'
import type { CreatedCrmServiceToken, CrmServiceToken } from '../types'
import { useToast } from './ui'

function shortDate(value: string) {
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

function scopeLabel(token: CrmServiceToken) {
  return token.scopes.includes('crm:write') ? 'Lectura y escritura' : 'Solo lectura'
}

function tokenState(token: CrmServiceToken) {
  if (token.revokedAt) return 'Revocado'
  return token.active ? 'Activo' : 'Vencido'
}

export function CrmServiceTokensSection() {
  const notify = useToast()
  const [tokens, setTokens] = useState<CrmServiceToken[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [allowWrite, setAllowWrite] = useState(true)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<CreatedCrmServiceToken | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null)
  const revealRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    api.crmServiceTokens()
      .then((items) => { if (active) setTokens(items) })
      .catch((error) => { if (active) notify(error instanceof Error ? error.message : 'No se pudieron cargar los tokens.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [notify])

  useEffect(() => {
    if (created) revealRef.current?.scrollIntoView({ block: 'nearest' })
  }, [created])

  async function createToken() {
    const clean = name.trim()
    if (!clean || busy) return
    setBusy(true)
    try {
      const result = await api.crmCreateServiceToken(clean, allowWrite ? ['crm:read', 'crm:write'] : ['crm:read'])
      setTokens((items) => [result.serviceToken, ...items])
      setCreated(result)
      setCopied(false)
      setName('')
      notify('Token creado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo crear el token.')
    } finally {
      setBusy(false)
    }
  }

  async function copyCreatedToken() {
    if (!created) return
    try {
      await navigator.clipboard.writeText(created.token)
      setCopied(true)
      notify('Token copiado')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      notify('No se pudo copiar. Selecciona el token manualmente.')
    }
  }

  async function revokeToken(id: string) {
    if (busy) return
    setBusy(true)
    try {
      const updated = await api.crmRevokeServiceToken(id)
      setTokens((items) => items.map((item) => item.id === id ? updated : item))
      if (created?.serviceToken.id === id) setCreated(null)
      setConfirmRevoke(null)
      notify('Token revocado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo revocar el token.')
    } finally {
      setBusy(false)
    }
  }

  const activeCount = tokens.filter((token) => token.active).length

  return (
    <div className="workspace-settings__tokens">
      <div className="workspace-settings__head">
        <h3>Acceso para agentes</h3>
        <span>{activeCount === 1 ? '1 activo' : `${activeCount} activos`}</span>
      </div>
      <p className="workspace-settings__hint">
        Tokens limitados al CRM. Se muestran una sola vez al crearlos y puedes revocarlos cuando quieras.
      </p>

      {created && (
        <div className="workspace-settings__token-reveal" role="status" ref={revealRef}>
          <div className="workspace-settings__token-reveal-head">
            <span><KeyRound size={13} strokeWidth={1.8} aria-hidden="true" /> {created.serviceToken.name}</span>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => void copyCreatedToken()}>
              {copied ? <Check size={13} strokeWidth={1.8} aria-hidden="true" /> : <Copy size={13} strokeWidth={1.8} aria-hidden="true" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <code className="workspace-settings__token-value">{created.token}</code>
          <p>Guárdalo ahora. Por seguridad no se volverá a mostrar.</p>
        </div>
      )}

      <div className="workspace-settings__token-form">
        <div className="workspace-settings__token-form-row">
          <input
            className="input input--sm"
            value={name}
            maxLength={120}
            placeholder="Nombre del agente"
            aria-label="Nombre del token"
            onChange={(event) => setName(event.target.value)}
          />
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={busy || !name.trim()}
            onClick={() => void createToken()}
          >
            Crear token
          </button>
        </div>
        <label className="field-check workspace-settings__token-check">
          <input type="checkbox" checked={allowWrite} onChange={(event) => setAllowWrite(event.target.checked)} />
          <span>
            <strong>Puede modificar el CRM</strong>
            <small>Crear y actualizar cuentas, contactos, leads, oportunidades y notas. No puede borrar ni administrar ajustes.</small>
          </span>
        </label>
      </div>

      {loading ? (
        <p className="workspace-settings__hint">Cargando tokens…</p>
      ) : tokens.length === 0 ? (
        <p className="workspace-settings__hint">Sin tokens. Crea uno para conectar un agente.</p>
      ) : (
        <div className="workspace-settings__token-list">
          {tokens.map((token) => (
            <div className="workspace-settings__token" key={token.id}>
              <span className="workspace-settings__token-identity">
                <strong>{token.name}</strong>
                <small>
                  {scopeLabel(token)} · {tokenState(token)} · vence {shortDate(token.expiresAt)}
                  {token.lastUsedAt ? ` · último uso ${formatRelative(token.lastUsedAt)}` : ' · sin uso'}
                </small>
              </span>
              {token.active && (
                confirmRevoke === token.id ? (
                  <span className="workspace-settings__confirm">
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmRevoke(null)}>Cancelar</button>
                    <button type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={() => void revokeToken(token.id)}>Revocar</button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    aria-label={`Revocar token ${token.name}`}
                    onClick={() => setConfirmRevoke(token.id)}
                  >
                    Revocar
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
