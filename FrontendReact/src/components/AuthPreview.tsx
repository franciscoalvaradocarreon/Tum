import { useEffect, useState } from 'react'

type Variant = 'sprint' | 'flow' | 'route' | 'timeline' | 'paper' | 'recommended'

const ROTATION: Variant[] = ['sprint', 'flow', 'route', 'timeline', 'paper', 'recommended']
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const ROTATION_START = Date.UTC(2026, 10, 30)

export function currentLoginVariant(now = new Date()): Variant {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const weeks = Math.floor((today - ROTATION_START) / WEEK_MS)
  return ROTATION[((weeks % ROTATION.length) + ROTATION.length) % ROTATION.length]
}

function SprintRows() {
  return (
    <>
      <div className="auth-preview__row">
        <span className="dot dot--progress" />
        <span className="mono">ATL-226</span>
        <span>Panel de flujo de caja</span>
        <span className="auth-preview__pts mono">5</span>
      </div>
      <div className="auth-preview__row auth-preview__row--moving">
        <span className="dot" />
        <span className="mono">ATL-224</span>
        <span>Aprobación de gastos</span>
        <span className="auth-preview__pts mono">3</span>
      </div>
      <div className="auth-preview__row">
        <span className="dot dot--done" />
        <span className="mono">ATL-219</span>
        <span>Cobro con tarjeta guardada</span>
        <span className="auth-preview__pts mono">5</span>
      </div>
    </>
  )
}

function SprintHead({ count = '18' }: { count?: string }) {
  return (
    <>
      <div className="auth-preview__head">
        <span className="kicker">Sprint 14 / En curso</span>
        <span className="mono auth-preview__count">{count} / 36 pts</span>
      </div>
      <p className="auth-preview__title">Cierre de trimestre</p>
    </>
  )
}

export function AuthPreview() {
  const [variant, setVariant] = useState<Variant>(() => currentLoginVariant())

  useEffect(() => {
    const interval = window.setInterval(() => {
      const next = currentLoginVariant()
      setVariant((current) => (current === next ? current : next))
    }, 60 * 60 * 1000)
    return () => window.clearInterval(interval)
  }, [])

  return (
    <div className={`auth__preview auth-preview auth-preview--${variant}`} data-variant={variant} aria-hidden="true">
      {variant === 'sprint' && (
        <div className="auth-preview__surface">
          <SprintHead />
          <div className="auth-preview__bar"><i /></div>
          <div className="auth-preview__rows"><SprintRows /></div>
        </div>
      )}

      {variant === 'flow' && (
        <div className="auth-preview__surface auth-preview__surface--flow">
          <span className="auth-preview__backlog-label">Backlog</span>
          <div className="auth-preview__flow">
            <div className="auth-preview__column"><span>Por hacer</span></div>
            <div className="auth-preview__column"><span>En curso</span></div>
            <div className="auth-preview__column"><span>Listo</span></div>
            <div className="auth-preview__card auth-preview__card--a"><b>ATL-226</b>Panel de flujo</div>
            <div className="auth-preview__card auth-preview__card--b"><b>ATL-224</b>Aprobación de gastos</div>
            <div className="auth-preview__card auth-preview__card--c"><b>ATL-219</b>Cobro con tarjeta</div>
          </div>
        </div>
      )}

      {variant === 'route' && (
        <div className="auth-preview__surface auth-preview__surface--route">
          <div className="auth-preview__route">
            <svg viewBox="0 0 500 188" preserveAspectRatio="none">
              <path className="auth-preview__route-path" d="M 32 108 C 110 48, 176 44, 238 65 S 360 120, 430 94" />
            </svg>
            <span className="auth-preview__node auth-preview__node--1"><b>EPIC-12</b> Cierre de trimestre</span>
            <span className="auth-preview__node auth-preview__node--2"><b>ATL-226</b> Panel de flujo</span>
            <span className="auth-preview__node auth-preview__node--3"><b>ATL-227</b> Alertas de cobro</span>
            <span className="auth-preview__node auth-preview__node--4"><b>SUB-31</b> Ajustar filtro</span>
          </div>
        </div>
      )}

      {variant === 'timeline' && (
        <div className="auth-preview__surface auth-preview__surface--timeline">
          <SprintHead />
          <div className="auth-preview__timeline">
            <div className="auth-preview__timeline-line" />
            <div className="auth-preview__timeline-fill" />
            <div className="auth-preview__today">hoy</div>
            <span className="auth-preview__milestone auth-preview__milestone--1"><i />Inicio</span>
            <span className="auth-preview__milestone auth-preview__milestone--2"><i />Revisión</span>
            <span className="auth-preview__milestone auth-preview__milestone--3"><i />Cierre</span>
            <span className="auth-preview__milestone auth-preview__milestone--4"><i />Demo</span>
          </div>
          <div className="auth-preview__timeline-foot">
            <span>Cierre de trimestre</span>
            <span>Quedan 3 días</span>
          </div>
        </div>
      )}

      {variant === 'paper' && (
        <div className="auth-preview__surface auth-preview__surface--paper">
          <div className="auth-preview__papers">
            <div className="auth-preview__paper auth-preview__paper--1"><b>ATL-226</b><span>Panel de flujo de caja</span></div>
            <div className="auth-preview__paper auth-preview__paper--2"><b>ATL-224</b><span>Aprobación de gastos</span></div>
            <div className="auth-preview__paper auth-preview__paper--3"><b>ATL-219</b><span>Cobro con tarjeta</span></div>
            <span className="auth-preview__stamp">LISTO</span>
          </div>
        </div>
      )}

      {variant === 'recommended' && (
        <div className="auth-preview__surface auth-preview__surface--recommended">
          <div className="auth-preview__head">
            <span className="kicker">Sprint 14 / En curso</span>
            <span className="mono auth-preview__count auth-preview__count--swap"><span>18</span><span>26</span></span>
            <span className="mono auth-preview__count">/ 36 pts</span>
          </div>
          <p className="auth-preview__title">Cierre de trimestre</p>
          <div className="auth-preview__bar"><i /></div>
          <div className="auth-preview__rows"><SprintRows /></div>
          <div className="auth-preview__route auth-preview__route--small">
            <svg viewBox="0 0 500 48" preserveAspectRatio="none">
              <path className="auth-preview__route-path auth-preview__route-path--small" d="M 4 28 C 110 28, 174 10, 292 10 S 420 28, 496 28" />
            </svg>
            <span className="auth-preview__pill">Listo · +8 pts</span>
          </div>
        </div>
      )}
    </div>
  )
}
