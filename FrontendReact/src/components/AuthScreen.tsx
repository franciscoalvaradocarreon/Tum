import { Eye, EyeOff, LogIn, RefreshCw, UserPlus } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { AuthAttempt } from '../store/store'
import { api } from '../lib/api'
import { Logo } from './Logo'

type Mode = 'login' | 'register' | 'forgot'

export function AuthScreen({
  signIn,
  signUp,
  bootError,
  onRetry,
}: {
  signIn: (email: string, password: string) => Promise<AuthAttempt>
  signUp: (name: string, email: string, password: string) => Promise<AuthAttempt>
  bootError: string | null
  onRetry: () => void
}) {
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [forgotMessage, setForgotMessage] = useState<string | null>(null)
  const [forgotLink, setForgotLink] = useState<string | null>(null)

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setPassword('')
    setForgotMessage(null)
    setForgotLink(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError(null)

    if (mode === 'forgot') {
      setBusy(true)
      try {
        const response = await api.forgotPassword(email.trim())
        setForgotMessage(response.message)
        setForgotLink(response.devLink ?? null)
      } catch {
        setError('No se pudo solicitar la recuperación.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'register' && name.trim().length < 2) {
      setError('Escribe tu nombre.')
      return
    }
    if (mode === 'register' && password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    setBusy(true)
    const attempt =
      mode === 'login' ? await signIn(email.trim(), password) : await signUp(name.trim(), email.trim(), password)
    setBusy(false)
    if (!attempt.ok) setError(attempt.message)
  }

  async function demoLogin() {
    if (busy) return
    setError(null)
    setBusy(true)
    const attempt = await signIn('lucia@estudionorte.mx', 'tum2026')
    setBusy(false)
    if (!attempt.ok) setError(attempt.message)
  }

  return (
    <div className="auth">
      <section className="auth__intro" aria-label="Acerca de Tum">
        <div className="auth__brand">
          <Logo size={26} />
          <span className="auth__wordmark">Tum</span>
        </div>

        <div className="auth__pitch">
          <p className="kicker">Planificación de proyectos</p>
          <h1>El plan antes del tablero</h1>
          <p className="auth__lead">
            Tum ordena, traza y da forma al trabajo antes de ejecutarlo. El backlog, los sprints y el tablero
            comparten el mismo estado y el equipo entero ve lo mismo.
          </p>

          <div className="auth__preview" aria-hidden="true">
            <div className="auth__preview-head">
              <span className="kicker">Sprint 14 / En curso</span>
              <span className="mono auth__preview-count">18 / 36 pts</span>
            </div>
            <p className="auth__preview-title">Cierre de trimestre</p>
            <div className="measure" style={{ marginTop: 12 }}>
              <span className="measure__fill" style={{ width: '50%' }} />
            </div>
            <div className="auth__preview-rows">
              <div className="auth__preview-row">
                <span className="dot dot--progress" />
                <span className="mono">ATL-226</span>
                <span>Panel de flujo de caja</span>
                <span className="auth__preview-points mono">5</span>
              </div>
              <div className="auth__preview-row">
                <span className="dot dot--review" />
                <span className="mono">ATL-224</span>
                <span>Aprobación de gastos desde el móvil</span>
                <span className="auth__preview-points mono">3</span>
              </div>
              <div className="auth__preview-row">
                <span className="dot dot--done" />
                <span className="mono">ATL-219</span>
                <span>Cobro con tarjeta guardada</span>
                <span className="auth__preview-points mono">5</span>
              </div>
            </div>
          </div>
        </div>

        <p className="auth__foot">Un espacio compartido para planificar, revisar y ejecutar.</p>
      </section>

      <section className="auth__panel">
        <div className="auth__form-wrap">
          <p className="kicker">
            {mode === 'login' ? 'Acceso' : mode === 'register' ? 'Nueva cuenta' : 'Recuperar acceso'}
          </p>
          <h2 className="auth__title">
            {mode === 'login' ? 'Entra a tu espacio' : mode === 'register' ? 'Crea tu cuenta' : 'Recupera tu contraseña'}
          </h2>
          <p className="auth__sub">
            {mode === 'login'
              ? 'Continúa donde quedó el equipo.'
              : mode === 'register'
                ? 'Te unirás al espacio Estudio Norte y podrás trabajar con el equipo.'
                : 'Te enviaremos un enlace para definir una nueva contraseña.'}
          </p>

          {bootError && (
            <div className="form-alert" role="alert">
              <span>{bootError}</span>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetry}>
                <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
                Reintentar
              </button>
            </div>
          )}

          {error && (
            <div className="form-alert form-alert--danger" role="alert">
              {error}
            </div>
          )}

          <form className="auth__form" onSubmit={(event) => void submit(event)}>
            {mode === 'register' && (
              <label className="form-field">
                <span className="field__label">Nombre</span>
                <input
                  className="input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  placeholder="Cómo te llamas"
                  required
                  autoFocus
                />
              </label>
            )}

            <label className="form-field">
              <span className="field__label">Correo</span>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="tu@estudio.mx"
                required
                autoFocus={mode === 'login'}
              />
            </label>

            {mode !== 'forgot' && (
              <div className="form-field">
                <span className="field__label">Contraseña</span>
                <span className="password-field">
                  <input
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'login' ? 'Tu contraseña' : 'Al menos 8 caracteres'}
                    aria-label="Contraseña"
                    required
                    minLength={mode === 'register' ? 8 : undefined}
                  />
                  <button
                    type="button"
                    className="password-field__toggle icon-btn"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </span>
              </div>
            )}

            <button type="submit" className="btn btn--primary auth__submit" disabled={busy}>
              {mode === 'forgot' ? (
                <RefreshCw size={15} strokeWidth={2} />
              ) : mode === 'login' ? (
                <LogIn size={15} strokeWidth={2} />
              ) : (
                <UserPlus size={15} strokeWidth={2} />
              )}
              {busy
                ? 'Un momento…'
                : mode === 'login'
                  ? 'Entrar'
                  : mode === 'register'
                    ? 'Crear cuenta'
                    : 'Enviar enlace'}
            </button>
          </form>

          {forgotMessage && (
            <div className="form-alert" role="status">
              <span>{forgotMessage}</span>
              {forgotLink && (
                <a className="link-inline" href={forgotLink}>
                  Abrir enlace de recuperación
                </a>
              )}
            </div>
          )}

          {mode === 'login' && (
            <div className="auth__demo">
              <span className="auth__demo-label">Cuenta de prueba</span>
              <div className="auth__demo-row">
                <span className="mono">lucia@estudionorte.mx</span>
                <span className="mono auth__demo-secret">tum2026</span>
              </div>
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => void demoLogin()} disabled={busy}>
                Entrar con la cuenta de prueba
              </button>
            </div>
          )}

          {mode === 'login' && (
            <p className="auth__forgot">
              <button type="button" className="link-button" onClick={() => switchMode('forgot')}>
                ¿Olvidaste tu contraseña?
              </button>
            </p>
          )}

          <p className="auth__switch">
            {mode === 'login'
              ? '¿Todavía no tienes cuenta?'
              : mode === 'register'
                ? '¿Ya tienes cuenta?'
                : '¿Recordaste tu contraseña?'}{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'Crear una' : 'Iniciar sesión'}
            </button>
          </p>

          <p className="auth__session-note">Las cuentas y el trabajo se guardan en PostgreSQL.</p>
        </div>
      </section>
    </div>
  )
}

export function LoadingScreen() {
  return (
    <div className="auth-loading" aria-busy="true" aria-live="polite">
      <div className="auth-loading__brand">
        <Logo size={28} />
        <span className="auth__wordmark">Tum</span>
      </div>
      <p>Cargando el espacio de trabajo</p>
    </div>
  )
}
