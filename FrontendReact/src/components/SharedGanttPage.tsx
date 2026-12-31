import { Lock, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { fromShareSnapshot } from '../lib/ganttReport'
import type { GanttShareSnapshot } from '../types'
import { GanttReportSheet } from './GanttReportSheet'

export function SharedGanttPage({ token }: { token: string }) {
  const [snapshot, setSnapshot] = useState<GanttShareSnapshot | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')

  useEffect(() => {
    let active = true
    setStatus('loading')
    setSnapshot(null)
    void api.ganttShare(token)
      .then((result) => {
        if (!active) return
        setSnapshot(result)
        setStatus('ready')
      })
      .catch(() => {
        if (active) setStatus('unavailable')
      })
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    document.body.classList.add('gantt-sharing')
    return () => document.body.classList.remove('gantt-sharing')
  }, [])

  return (
    <div className="shared-gantt">
      <header className="shared-gantt__bar">
        <div>
          <strong>Tum</strong>
          <span>Vista de solo lectura</span>
        </div>
        {status === 'ready' && (
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => window.print()}>
            <Printer size={14} strokeWidth={1.8} aria-hidden="true" />
            Imprimir
          </button>
        )}
      </header>
      <main className="shared-gantt__main">
        {status === 'loading' && <p className="shared-gantt__state">Cargando Gantt…</p>}
        {status === 'unavailable' && (
          <section className="shared-gantt__error">
            <Lock size={22} strokeWidth={1.6} aria-hidden="true" />
            <h1>Este enlace no está disponible</h1>
            <p>Puede haber caducado o haber sido revocado por el equipo del proyecto.</p>
            <a className="btn btn--secondary btn--sm" href="/">Ir a Tum</a>
          </section>
        )}
        {status === 'ready' && snapshot && (
          <>
            <GanttReportSheet model={fromShareSnapshot(snapshot)} />
            <p className="shared-gantt__foot">Este enlace permite solo ver el Gantt. No se puede editar el proyecto.</p>
          </>
        )}
      </main>
    </div>
  )
}
