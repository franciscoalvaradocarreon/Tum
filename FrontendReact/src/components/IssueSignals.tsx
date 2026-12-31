import { CalendarX2, Clock3, Gauge, Link2Off, LockKeyhole, UserRoundX } from 'lucide-react'
import type { IssueSignal, IssueSignalKind } from '../lib/issueSignals'

const SIGNAL_ICON: Record<IssueSignalKind, typeof Clock3> = {
  overdue: Clock3,
  blocked: LockKeyhole,
  dependency: Link2Off,
  overload: Gauge,
  unassigned: UserRoundX,
  undated: CalendarX2,
}

export function IssueSignals({
  signals,
  compact = false,
  detailed = false,
  className = '',
}: {
  signals: IssueSignal[]
  compact?: boolean
  detailed?: boolean
  className?: string
}) {
  if (signals.length === 0) return null

  if (detailed) {
    return (
      <div className={`issue-signals issue-signals--detail ${className}`.trim()}>
        {signals.map((signal) => {
          const Icon = SIGNAL_ICON[signal.kind]
          return (
            <p key={signal.kind} className={`issue-signal-detail issue-signal-detail--${signal.kind}`}>
              <Icon size={12} strokeWidth={1.9} aria-hidden="true" />
              <span><strong>{signal.label}</strong> · {signal.detail}</span>
            </p>
          )
        })}
      </div>
    )
  }

  return (
    <span
      className={`issue-signals ${compact ? 'issue-signals--compact' : ''} ${className}`.trim()}
      role="list"
      aria-label="Indicadores de la tarea"
    >
      {signals.map((signal) => {
        const Icon = SIGNAL_ICON[signal.kind]
        return (
          <span
            key={signal.kind}
            className={`issue-signal issue-signal--${signal.kind}`}
            role="listitem"
            title={`${signal.label}: ${signal.detail}`}
          >
            <Icon size={compact ? 12 : 11} strokeWidth={1.9} aria-hidden="true" />
            {compact ? <span className="sr-only">{signal.label}</span> : <span>{signal.label}</span>}
          </span>
        )
      })}
    </span>
  )
}
