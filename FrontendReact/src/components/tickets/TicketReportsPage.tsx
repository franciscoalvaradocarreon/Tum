import { RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { TicketPriority, TicketStatus } from '../../types'
import { api } from '../../lib/api'
import { useToast } from '../ui'
import { PRIORITY_LABEL, STATUS_LABEL } from '../Tickets'

type TicketReport = Awaited<ReturnType<typeof api.ticketReports>>

function formatMinutes(minutes: number) {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0 min'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const hours = Math.floor(minutes / 60)
  const remaining = Math.round(minutes % 60)
  return remaining ? `${hours} h ${remaining} min` : `${hours} h`
}

function BreakdownList({ title, entries }: { title: string; entries: Array<[string, number]> }) {
  const total = entries.reduce((sum, [, value]) => sum + value, 0)
  return (
    <div className="ticket-report__breakdown-list">
      <h3>{title}</h3>
      {entries.length === 0 ? (
        <p className="ticket-report__none">Sin datos</p>
      ) : (
        <dl>
          {entries.map(([label, value]) => (
            <div key={label} className="ticket-report__row">
              <dt>{label}</dt>
              <dd>
                <span>{value}</span>
                <small>{total ? Math.round((value / total) * 100) : 0}%</small>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

export function TicketReportsPage() {
  const notify = useToast()
  const [report, setReport] = useState<TicketReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  async function load() {
    setLoading(true)
    setError(false)
    try {
      const next = await api.ticketReports()
      setReport(next)
    } catch {
      setError(true)
      notify('No se pudieron cargar los reportes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const statusOrder = Object.keys(STATUS_LABEL) as TicketStatus[]
  const priorityOrder = Object.keys(PRIORITY_LABEL) as TicketPriority[]
  const statusEntries = report
    ? [
        ...statusOrder.filter((status) => report.byStatus[status] !== undefined).map((status) => [STATUS_LABEL[status], report.byStatus[status]] as [string, number]),
        ...Object.entries(report.byStatus).filter(([status]) => !statusOrder.includes(status as TicketStatus)),
      ]
    : []
  const priorityEntries = report
    ? [
        ...priorityOrder.filter((priority) => report.byPriority[priority] !== undefined).map((priority) => [PRIORITY_LABEL[priority], report.byPriority[priority]] as [string, number]),
        ...Object.entries(report.byPriority).filter(([priority]) => !priorityOrder.includes(priority as TicketPriority)),
      ]
    : []
  const categoryEntries = report
    ? Object.entries(report.byCategory).sort((left, right) => right[1] - left[1])
    : []

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <span className="ticket-page-kicker">Tickets</span>
            <h1>Reportes</h1>
            <p className="page-head__sub">Indicadores de las solicitudes visibles para tu cuenta.</p>
          </div>
          <div className="page-head__actions">
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={14} strokeWidth={1.8} aria-hidden="true" />Actualizar
            </button>
          </div>
        </div>

        {loading && !report ? (
          <div className="panel ticket-report__state">Cargando reportes…</div>
        ) : error || !report ? (
          <div className="panel ticket-report__state">
            <p>No se pudieron cargar los indicadores.</p>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => void load()}>Reintentar</button>
          </div>
        ) : (
          <div className="ticket-report">
            <section className="panel ticket-report__summary" aria-label="Indicadores generales">
              <div className="ticket-report__metrics">
                <div className="ticket-report__metric">
                  <span>Total</span>
                  <strong>{report.total}</strong>
                  <small>tickets visibles</small>
                </div>
                <div className="ticket-report__metric">
                  <span>Abiertos</span>
                  <strong>{report.open}</strong>
                  <small>por atender</small>
                </div>
                <div className="ticket-report__metric ticket-report__metric--alert">
                  <span>Vencidos</span>
                  <strong>{report.overdue}</strong>
                  <small>SLA fuera de tiempo</small>
                </div>
                <div className="ticket-report__metric">
                  <span>Resueltos</span>
                  <strong>{report.resolved}</strong>
                  <small>fuera de la cola</small>
                </div>
                <div className="ticket-report__metric ticket-report__metric--feature">
                  <span>Cumplimiento SLA</span>
                  <strong>{report.slaCompliance}%</strong>
                  <small>sobre los tickets visibles</small>
                </div>
                <div className="ticket-report__metric">
                  <span>Resolución media</span>
                  <strong>{formatMinutes(report.averageResolutionMinutes)}</strong>
                  <small>tiempo por ticket</small>
                </div>
                <div className="ticket-report__metric">
                  <span>Satisfacción</span>
                  <strong>{report.satisfactionAverage} / 5</strong>
                  <small>{report.satisfactionCount} {report.satisfactionCount === 1 ? 'respuesta' : 'respuestas'}</small>
                </div>
              </div>
            </section>

            <section className="panel ticket-report__breakdown" aria-label="Distribución de tickets">
              <header className="ticket-report__head">
                <h2>Distribución</h2>
                <span>Lectura por estado, prioridad y categoría</span>
              </header>
              <div className="ticket-report__breakdowns">
                <BreakdownList title="Por estado" entries={statusEntries} />
                <BreakdownList title="Por prioridad" entries={priorityEntries} />
                <BreakdownList title="Por categoría" entries={categoryEntries} />
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
