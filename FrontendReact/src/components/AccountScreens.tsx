import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api, setSession } from '../lib/api'
import { Logo } from './Logo'

export function InvitationScreen({ token }: { token: string }) {
  const [preview, setPreview] = useState<{
    email: string
    projectName: string
    projectKey: string
    workspaceName: string
  } | null>(null)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.invitationPreview(token)
      .then(setPreview)
      .catch(() => setError('La invitación no es válida o expiró.'))
  }, [token])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!preview || busy) return
    setBusy(true)
    setError(null)
    try {
      const response = await api.acceptInvitation(token, name.trim(), password)
      setSession(response.token, response.refreshToken)
      window.location.hash = '#/'
      window.location.reload()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo aceptar la invitación.')
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <section className="auth__panel auth__panel--full">
        <div className="auth__brand"><Logo /></div>
        <div className="auth__form-wrap">
          <p className="kicker">Invitación</p>
          <h2 className="auth__title">
            {preview ? `Únete a ${preview.projectName}` : 'Invitación a Tum'}
          </h2>
          {preview ? (
            <>
              <p className="auth__sub">
                {preview.email} · {preview.workspaceName} / {preview.projectKey}
              </p>
              <form className="auth__form" onSubmit={(event) => void submit(event)}>
                {!preview.email.includes('@') ? null : (
                  <label className="form-field">
                    <span className="field__label">Tu nombre si eres nuevo</span>
                    <input
                      className="input"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Cómo te llamas"
                    />
                  </label>
                )}
                <label className="form-field">
                  <span className="field__label">Contraseña</span>
                  <input
                    className="input"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Al menos 10 si eres nuevo"
                    minLength={1}
                    required
                  />
                </label>
                {error && <div className="form-alert form-alert--danger">{error}</div>}
                <button type="submit" className="btn btn--primary auth__submit" disabled={busy}>
                  {busy ? 'Uniendo…' : 'Aceptar invitación'}
                </button>
              </form>
            </>
          ) : (
            <div className="form-alert form-alert--danger">{error ?? 'Cargando invitación…'}</div>
          )}
        </div>
      </section>
    </div>
  )
}

export function ResetPasswordScreen({ token }: { token: string }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 10 caracteres.')
      return
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api.resetPassword(token, password)
      setDone(true)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'El enlace no es válido.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <section className="auth__panel auth__panel--full">
        <div className="auth__brand"><Logo /></div>
        <div className="auth__form-wrap">
          <p className="kicker">Recuperación</p>
          <h2 className="auth__title">Nueva contraseña</h2>
          {done ? (
            <>
              <p className="auth__sub">La contraseña se actualizó correctamente.</p>
              <button type="button" className="btn btn--primary auth__submit" onClick={() => { window.location.hash = '#/'; window.location.reload() }}>
                Volver a entrar
              </button>
            </>
          ) : (
            <form className="auth__form" onSubmit={(event) => void submit(event)}>
              <label className="form-field">
                <span className="field__label">Contraseña</span>
                <input className="input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={10} aria-label="Nueva contraseña" />
              </label>
              <label className="form-field">
                <span className="field__label">Repite la contraseña</span>
                <input className="input" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required minLength={10} aria-label="Repetir contraseña" />
              </label>
              {error && <div className="form-alert form-alert--danger">{error}</div>}
              <button type="submit" className="btn btn--primary auth__submit" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
