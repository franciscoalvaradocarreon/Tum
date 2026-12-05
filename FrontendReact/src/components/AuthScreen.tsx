import { Check, Eye, EyeOff, LogIn, Moon, Palette as PaletteIcon, RefreshCw, ShieldCheck, Sun } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { AuthAttempt } from '../store/store'
import type { Theme } from '../types'
import { api } from '../lib/api'
import { Logo } from './Logo'
import { AuthPreview } from './AuthPreview'
import { PALETTES, paletteById } from '../lib/palettes'

type Mode = 'login' | 'forgot'

export function AuthScreen({
  signIn,
  completeMfa,
  bootError,
  palette,
  onPaletteChange,
  theme,
  onToggleTheme,
  onRetry,
}: {
  signIn: (email: string, password: string) => Promise<AuthAttempt>
  completeMfa: (mfaToken: string, code: string) => Promise<AuthAttempt>
  bootError: string | null
  palette: string
  onPaletteChange: (palette: string) => void
  theme: Theme
  onToggleTheme: () => void
  onRetry: () => void
}) {
  const [mode, setMode] = useState<Mode>('login')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [mfaCode, setMfaCode] = useState('')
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

    setBusy(true)
    const attempt = mfaToken
      ? await completeMfa(mfaToken, mfaCode.trim())
      : await signIn(email.trim(), password)
    setBusy(false)
    if (!attempt.ok) {
      setError(attempt.message)
      return
    }
    if (attempt.mfaToken) {
      setMfaToken(attempt.mfaToken)
      setMfaCode('')
      setError(null)
    }
  }

  return (
    <div className="auth">
      <section className="auth__intro" aria-label="Acerca de Tum">
        <div className="auth__brand">
          <Logo size={26} />
          <span className="auth__wordmark">Tum</span>
        </div>

        <div className="auth__pitch">
          <p className="kicker">
            {mfaToken ? 'Segundo factor' : mode === 'login' ? 'Acceso' : 'Recuperar acceso'}
          </p>
          <h2 className="auth__title">
            {mfaToken ? 'Verifica tu identidad' : mode === 'login' ? 'Entra a tu espacio' : 'Recupera tu contraseña'}
          </h2>
          <p className="auth__sub">
            {mfaToken
              ? 'Escribe el código de 6 dígitos de tu aplicación autenticadora.'
              : mode === 'login'
                ? 'Continúa donde quedó el equipo.'
                : 'Te enviaremos un enlace para definir una nueva contraseña.'}
          </p>

          <AuthPreview />
        </div>

        <p className="auth__foot">Un espacio compartido para planificar, revisar y ejecutar.</p>
      </section>

      <section className="auth__panel">
        <div className="auth__form-wrap">
          <p className="kicker">
            {mode === 'login' ? 'Acceso' : 'Recuperar acceso'}
          </p>
          <h2 className="auth__title">
            {mode === 'login' ? 'Entra a tu espacio' : 'Recupera tu contraseña'}
          </h2>
          <p className="auth__sub">
            {mode === 'login'
              ? 'Continúa donde quedó el equipo.'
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
            {mfaToken ? (
              <label className="form-field">
                <span className="field__label">Código de verificación</span>
                <input
                  className="input auth__mfa-code"
                  value={mfaCode}
                  onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  aria-label="Código de verificación"
                  maxLength={6}
                  autoFocus
                  required
                />
              </label>
            ) : (
              <>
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
                        autoComplete="current-password"
                        placeholder="Tu contraseña"
                        aria-label="Contraseña"
                        required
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
              </>
            )}

            <button type="submit" className="btn btn--primary auth__submit" disabled={busy || (Boolean(mfaToken) && mfaCode.length < 6)}>
              {mfaToken ? (
                <ShieldCheck size={15} strokeWidth={2} />
              ) : mode === 'forgot' ? (
                <RefreshCw size={15} strokeWidth={2} />
              ) : (
                <LogIn size={15} strokeWidth={2} />
              )}
              {busy ? 'Un momento…' : mfaToken ? 'Verificar' : mode === 'login' ? 'Entrar' : 'Enviar enlace'}
            </button>
          </form>

          {mfaToken && (
            <p className="auth__switch">
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setMfaToken(null)
                  setMfaCode('')
                  setPassword('')
                  setError(null)
                }}
              >
                Usar otra cuenta
              </button>
            </p>
          )}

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

          {mode === 'login' && !mfaToken && (
            <p className="auth__forgot">
              <button type="button" className="link-button" onClick={() => switchMode('forgot')}>
                ¿Olvidaste tu contraseña?
              </button>
            </p>
          )}

          {mode === 'forgot' && (
            <p className="auth__switch">
              ¿Recordaste tu contraseña?{' '}
              <button type="button" className="link-button" onClick={() => switchMode('login')}>
                Iniciar sesión
              </button>
            </p>
          )}

          <p className="auth__session-note">Las cuentas y el trabajo se guardan en PostgreSQL.</p>

          <div className="auth__appearance">
            <div className="auth__palette">
              <button
                type="button"
                className="auth__palette-trigger"
                aria-expanded={paletteOpen}
                aria-haspopup="listbox"
                onClick={() => setPaletteOpen((value) => !value)}
              >
                <span className="auth__palette-swatches" aria-hidden="true">
                  {[paletteById(palette).paper, paletteById(palette).ink, paletteById(palette).accent].map((color) => (
                    <span key={color} className="auth__palette-swatch" style={{ background: color }} />
                  ))}
                </span>
                <span className="auth__palette-copy">
                  <span className="auth__palette-label">Colores del sistema</span>
                  <strong>{paletteById(palette).label}</strong>
                </span>
                <PaletteIcon size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
              {paletteOpen && (
                <div className="auth__palette-panel" role="listbox" aria-label="Colores del sistema">
                  {PALETTES.map((option) => {
                    const active = option.id === palette
                    return (
                      <button
                        type="button"
                        key={option.id}
                        role="option"
                        aria-selected={active}
                        className={`auth__palette-option ${active ? 'auth__palette-option--active' : ''}`}
                        onClick={() => {
                          onPaletteChange(option.id)
                          setPaletteOpen(false)
                        }}
                      >
                        <span className="auth__palette-swatches" aria-hidden="true">
                          {[option.paper, option.ink, option.accent].map((color) => (
                            <span key={color} className="auth__palette-swatch" style={{ background: color }} />
                          ))}
                        </span>
                        <span className="auth__palette-copy">
                          <strong>{option.label}</strong>
                          <span>{option.idea}</span>
                        </span>
                        {active && <Check size={14} strokeWidth={1.9} aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            <button
              type="button"
              className="auth__theme"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'}
            >
              {theme === 'light' ? <Moon size={14} strokeWidth={1.9} /> : <Sun size={14} strokeWidth={1.9} />}
              {theme === 'light' ? 'Oscuro' : 'Claro'}
            </button>
          </div>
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
