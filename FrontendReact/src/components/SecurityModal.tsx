import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import { Modal, useToast } from './ui'

export function SecurityModal({ onClose }: { onClose: () => void }) {
  const { actions } = useWorkspace()
  const notify = useToast()
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null)
  const [code, setCode] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    api.mfaStatus().then((status) => setEnabled(status.enabled)).catch(() => undefined)
  }, [])

  async function beginSetup() {
    setBusy(true)
    try {
      setSetup(await api.mfaSetup())
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo iniciar MFA')
    } finally {
      setBusy(false)
    }
  }

  async function enable() {
    if (code.length < 6) return
    setBusy(true)
    try {
      const result = await api.mfaEnable(code.trim())
      setRecoveryCodes(result.recoveryCodes)
      setCode('')
      setEnabled(true)
      await actions.refresh()
      notify('MFA activado')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo activar MFA')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    if (code.length < 6) return
    setBusy(true)
    try {
      await api.mfaDisable(code.trim())
      setCode('')
      setEnabled(false)
      await actions.refresh()
      notify('MFA desactivado')
      onClose()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo desactivar MFA')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Seguridad de la cuenta"
      description="Protege el acceso con un segundo factor."
      onClose={onClose}
      width={500}
      footer={<button type="button" className="btn btn--secondary" onClick={onClose}>Cerrar</button>}
    >
      <div className="security-panel">
        <div className="security-panel__head">
          <ShieldCheck size={18} strokeWidth={1.8} aria-hidden="true" />
          <div>
            <strong>{enabled ? 'MFA activo' : 'MFA inactivo'}</strong>
            <p>{enabled ? 'Se pedirá un código al iniciar sesión.' : 'Añade una capa extra a tu contraseña.'}</p>
          </div>
        </div>

        {enabled ? (
          <div className="form-field">
            <span className="field__label">Código actual para desactivar</span>
            <input
              className="input"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              placeholder="000000"
              aria-label="Código para desactivar MFA"
            />
            <button type="button" className="btn btn--danger btn--sm" disabled={busy || code.length < 6} onClick={() => void disable()}>
              Desactivar MFA
            </button>
          </div>
        ) : setup ? (
          <>
            <p className="security-panel__hint">
              Añade esta clave en Google Authenticator, 1Password, Authy o una app TOTP compatible.
            </p>
            <code className="security-panel__secret">{setup.secret}</code>
            <details className="security-panel__uri">
              <summary>Ver enlace de configuración</summary>
              <code>{setup.uri}</code>
            </details>
            <div className="form-field">
              <span className="field__label">Código de 6 dígitos</span>
              <input
                className="input auth__mfa-code"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                placeholder="000000"
                aria-label="Código para activar MFA"
              />
            </div>
            <button type="button" className="btn btn--primary" disabled={busy || code.length < 6} onClick={() => void enable()}>
              Activar MFA
            </button>
          </>
        ) : (
          <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void beginSetup()}>
            Activar MFA
          </button>
        )}

        {recoveryCodes.length > 0 && (
          <div className="security-panel__recovery">
            <strong>Guarda estos códigos de recuperación</strong>
            <p>Se muestran una sola vez. Cada código sirve para un solo inicio.</p>
            <div>{recoveryCodes.map((recovery) => <code key={recovery}>{recovery}</code>)}</div>
          </div>
        )}
      </div>
    </Modal>
  )
}
