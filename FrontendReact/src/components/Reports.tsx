import { useMemo, useState } from 'react'
import type { Project, Status } from '../types'
import { STATUS_META, isCompletedStatus } from '../types'
import { useWorkspace } from '../store/store'
import { projectSprints, sprintIssues, sumPoints } from '../lib/selectors'
import { daysBetween, eachDay, formatDay, startOfDay } from '../lib/date'
import { SelectMenu } from './ui'

const PAD = { top: 20, right: 20, bottom: 32, left: 44 }
const WIDTH = 860
const HEIGHT = 320

function statusLabel(status: Status) {
  return STATUS_META[status].label
}

export function Reports({ project }: { project: Project }) {
  const { data } = useWorkspace()
  const sprints = projectSprints(data, project.id).filter((sprint) => sprint.state !== 'future')
  const defaultValue = sprints.find((sprint) => sprint.state === 'active')?.id ?? sprints[sprints.length - 1]?.id ?? ''
  const [selectedId, setSelectedId] = useState(defaultValue)
  const selected = sprints.find((sprint) => sprint.id === selectedId) ?? sprints[sprints.length - 1]

  if (!selected) {
    return (
      <div className="page">
        <div className="page__inner">
          <div className="page-head">
            <div>
              <p className="kicker">
                {project.name} <span className="kicker__sep">/</span> Informes
              </p>
              <h1>Informes</h1>
              <p className="page-head__sub">Burndown, velocidad y distribución del trabajo</p>
            </div>
          </div>
          <div className="panel panel--empty">
            <p className="panel__empty">Todavía no hay sprints que analizar en {project.name}. El primer informe aparece cuando cierras un sprint.</p>
          </div>
        </div>
      </div>
    )
  }

  const scoped = sprintIssues(data, selected.id)
  const totalPoints = sumPoints(scoped)
  const donePoints = sumPoints(scoped.filter((issue) => isCompletedStatus(issue.status)))
  const committed = selected.committed || totalPoints
  const isActive = selected.state === 'active'

  const burndown = useMemo(() => {
    const days = eachDay(selected.start, selected.end)
    const cutoff = isActive ? new Date() : new Date(selected.end)
    const points = days.map((day) => {
      if (startOfDay(day).getTime() > startOfDay(cutoff).getTime()) return null
      const resolved = scoped.filter(
        (issue) => issue.resolvedAt && startOfDay(issue.resolvedAt).getTime() <= startOfDay(day).getTime(),
      )
      return totalPoints - sumPoints(resolved)
    })
    const max = Math.max(4, Math.ceil(totalPoints / 4) * 4)
    const innerW = WIDTH - PAD.left - PAD.right
    const innerH = HEIGHT - PAD.top - PAD.bottom
    const x = (index: number) => PAD.left + (days.length > 1 ? (index / (days.length - 1)) * innerW : innerW / 2)
    const y = (value: number) => PAD.top + innerH * (1 - value / max)
    const actual = points
      .map((value, index) => (value === null ? null : { x: x(index), y: y(value), value, day: days[index] }))
      .filter((point): point is { x: number; y: number; value: number; day: Date } => point !== null)
    const path = actual.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
    const idealPath = `M ${x(0)} ${y(totalPoints)} L ${x(days.length - 1)} ${y(0)}`
    const todayIndex = Math.max(0, Math.min(days.length - 1, daysBetween(selected.start, new Date())))
    return {
      days,
      points,
      max,
      x,
      y,
      actual,
      path,
      idealPath,
      todayIndex,
      innerW,
      innerH,
      last: actual[actual.length - 1] ?? null,
    }
  }, [selected, scoped, totalPoints, isActive])

  const closed = sprints
    .filter((sprint) => sprint.state === 'closed')
    .slice(-4)
    .map((sprint) => {
      const issues = sprintIssues(data, sprint.id)
      return {
        sprint,
        committed: sprint.committed || sumPoints(issues),
        completed: sumPoints(issues.filter((issue) => isCompletedStatus(issue.status))),
      }
    })
  const average = closed.length
    ? Math.round(closed.reduce((total, item) => total + item.completed, 0) / closed.length)
    : 0

  const counts = (['implemented', 'done', 'progress', 'review', 'todo'] as Status[]).map((status) => {
    const issues = scoped.filter((issue) => issue.status === status)
    return { status, count: issues.length, points: sumPoints(issues) }
  })
  const totalTasks = counts.reduce((total, item) => total + item.count, 0)

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <p className="kicker">
              {project.name} <span className="kicker__sep">/</span> Informes
            </p>
            <h1>Informes</h1>
            <p className="page-head__sub">
              {selected.name} · {selected.theme} · {formatDay(selected.start)} – {formatDay(selected.end)}
            </p>
          </div>
          <SelectMenu
            ariaLabel="Elegir sprint"
            value={selected.id}
            onChange={setSelectedId}
            options={sprints.map((sprint) => ({
              value: sprint.id,
              label: `${sprint.name} · ${sprint.theme}`,
              hint: sprint.state === 'active' ? 'En curso' : 'Cerrado',
            }))}
          />
        </div>

        <div className="report-summary">
          <div className="figure">
            <span className="figure__value">{donePoints}</span>
            <span className="figure__label">pts completados</span>
          </div>
          <div className="figure">
            <span className="figure__value">{committed}</span>
            <span className="figure__label">pts comprometidos</span>
          </div>
          <div className="figure">
            <span className="figure__value">{Math.max(0, totalPoints - donePoints)}</span>
            <span className="figure__label">pts pendientes</span>
          </div>
          <div className="figure">
            <span className="figure__value">{average}</span>
            <span className="figure__label">velocidad media</span>
          </div>
        </div>

        <div className="reports-grid">
          <section className="panel chart-panel chart-panel--wide">
            <header className="panel__head">
              <div>
                <h3>Burndown</h3>
                <p className="panel__sub">Puntos pendientes por día del sprint</p>
              </div>
              <div className="legend">
                <span className="legend__item">
                  <span className="legend__swatch legend__swatch--actual" /> Real
                </span>
                <span className="legend__item">
                  <span className="legend__swatch legend__swatch--ideal" /> Ideal
                </span>
              </div>
            </header>
            <div className="chart">
              <svg
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                role="img"
                aria-label={`Burndown de ${selected.name}: ${donePoints} de ${totalPoints} puntos completados`}
              >
                {[0, 1, 2, 3, 4].map((step) => {
                  const value = (burndown.max / 4) * (4 - step)
                  const y = burndown.y(value)
                  return (
                    <g key={step}>
                      <line
                        x1={PAD.left}
                        x2={WIDTH - PAD.right}
                        y1={y}
                        y2={y}
                        stroke="var(--line)"
                        strokeWidth={1}
                      />
                      <text x={PAD.left - 10} y={y + 3} textAnchor="end" className="chart__tick">
                        {Math.round(value)}
                      </text>
                    </g>
                  )
                })}
                {burndown.days.map((day, index) =>
                  index % 2 === 0 || index === burndown.days.length - 1 ? (
                    <text
                      key={day.toISOString()}
                      x={burndown.x(index)}
                      y={HEIGHT - 10}
                      textAnchor="middle"
                      className="chart__tick"
                    >
                      {formatDay(day)}
                    </text>
                  ) : null,
                )}

                {isActive && (
                  <>
                    <line
                      x1={burndown.x(burndown.todayIndex)}
                      x2={burndown.x(burndown.todayIndex)}
                      y1={PAD.top}
                      y2={HEIGHT - PAD.bottom}
                      stroke="var(--line-strong)"
                      strokeDasharray="2 4"
                    />
                    <text
                      x={burndown.x(burndown.todayIndex) + 6}
                      y={PAD.top + 4}
                      className="chart__today"
                    >
                      Hoy
                    </text>
                  </>
                )}

                <path
                  d={burndown.idealPath}
                  fill="none"
                  stroke="var(--ink-3)"
                  strokeWidth={1.25}
                  strokeDasharray="4 5"
                />
                <path
                  d={burndown.path}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {burndown.actual.map((point) => (
                  <circle
                    key={point.day.toISOString()}
                    cx={point.x}
                    cy={point.y}
                    r={2.6}
                    fill="var(--surface)"
                    stroke="var(--accent)"
                    strokeWidth={1.6}
                  >
                    <title>
                      {formatDay(point.day)} · {point.value} pts pendientes
                    </title>
                  </circle>
                ))}
                {isActive && burndown.last && (
                  <text
                    x={burndown.last.x - 8}
                    y={burndown.last.y - 12}
                    textAnchor="end"
                    className="chart__note"
                  >
                    {burndown.last.value} pts
                  </text>
                )}
              </svg>
            </div>
            <footer className="chart-panel__foot">
              <span>
                {isActive ? 'En curso' : 'Cerrado'} · {formatDay(selected.start)} – {formatDay(selected.end)} ·{' '}
                {totalTasks} tareas
              </span>
              <span className="mono">
                {donePoints} / {totalPoints} pts
              </span>
            </footer>
          </section>

          <section className="panel chart-panel">
            <header className="panel__head">
              <div>
                <h3>Velocidad</h3>
                <p className="panel__sub">Comprometido y completado por sprint</p>
              </div>
              <div className="legend">
                <span className="legend__item">
                  <span className="legend__swatch legend__swatch--track" /> Plan
                </span>
                <span className="legend__item">
                  <span className="legend__swatch legend__swatch--done" /> Hecho
                </span>
              </div>
            </header>

            {closed.length > 0 ? (
              <div className="chart">
                <svg viewBox="0 0 520 250" role="img" aria-label="Velocidad por sprint">
                  {(() => {
                    const pad = { top: 24, right: 16, bottom: 36, left: 36 }
                    const width = 520
                    const height = 250
                    const innerW = width - pad.left - pad.right
                    const innerH = height - pad.top - pad.bottom
                    const max = Math.max(
                      8,
                      Math.ceil(
                        Math.max(...closed.map((item) => Math.max(item.committed, item.completed))) / 4,
                      ) * 4,
                    )
                    const group = innerW / closed.length
                    const barW = 18
                    const gap = 4
                    const y = (value: number) => pad.top + innerH * (1 - value / max)
                    return (
                      <>
                        {[0, 1, 2, 3, 4].map((step) => {
                          const value = (max / 4) * (4 - step)
                          return (
                            <g key={step}>
                              <line
                                x1={pad.left}
                                x2={width - pad.right}
                                y1={y(value)}
                                y2={y(value)}
                                stroke="var(--line)"
                              />
                              <text x={pad.left - 8} y={y(value) + 3} textAnchor="end" className="chart__tick">
                                {Math.round(value)}
                              </text>
                            </g>
                          )
                        })}
                        {closed.map((item, index) => {
                          const center = pad.left + group * index + group / 2
                          const planX = center - barW - gap / 2
                          const doneX = center + gap / 2
                          const committedH = innerH * (item.committed / max)
                          const completedH = innerH * (item.completed / max)
                          return (
                            <g key={item.sprint.id}>
                              <rect
                                x={planX}
                                y={pad.top + innerH - committedH}
                                width={barW}
                                height={committedH}
                                rx={2}
                                fill="var(--surface-3)"
                              />
                              <rect
                                x={doneX}
                                y={pad.top + innerH - completedH}
                                width={barW}
                                height={completedH}
                                rx={2}
                                fill="var(--accent)"
                              >
                                <title>
                                  {item.sprint.name}: {item.completed} de {item.committed} pts
                                </title>
                              </rect>
                              <text
                                x={doneX + barW / 2}
                                y={pad.top + innerH - completedH - 7}
                                textAnchor="middle"
                                className="chart__value"
                              >
                                {item.completed}
                              </text>
                              <text
                                x={center}
                                y={height - 12}
                                textAnchor="middle"
                                className="chart__tick chart__tick--strong"
                              >
                                {item.sprint.name.replace('Sprint ', 'S')}
                              </text>
                            </g>
                          )
                        })}
                      </>
                    )
                  })()}
                </svg>
              </div>
            ) : (
              <p className="panel__empty">La velocidad aparece cuando cierras el primer sprint.</p>
            )}
            <footer className="chart-panel__foot">
              <span>Media de los últimos {closed.length || 0} sprints</span>
              <span className="mono">{average} pts</span>
            </footer>
          </section>

          <section className="panel chart-panel">
            <header className="panel__head">
              <div>
                <h3>Distribución</h3>
                <p className="panel__sub">Tareas del sprint por estado</p>
              </div>
            </header>
            <div className="status-chart">
              <div className="status-chart__bar" aria-hidden="true">
                {counts.map((item) =>
                  item.count > 0 ? (
                    <span
                      key={item.status}
                      className={`status-chart__seg status-chart__seg--${item.status}`}
                      style={{ flex: item.count }}
                    />
                  ) : null,
                )}
              </div>
              <div className="status-chart__list">
                {counts.map((item) => (
                  <div className="status-chart__row" key={item.status}>
                    <span className={`dot dot--${item.status}`} aria-hidden="true" />
                    <span className="status-chart__name">{statusLabel(item.status)}</span>
                    <span className="status-chart__count">
                      {item.count} {item.count === 1 ? 'tarea' : 'tareas'}
                    </span>
                    <span className="status-chart__points mono">{item.points} pts</span>
                  </div>
                ))}
              </div>
            </div>
            <footer className="chart-panel__foot">
              <span>{totalTasks} tareas en el sprint</span>
              <span className="mono">
                {totalTasks ? Math.round((donePoints / Math.max(1, totalPoints)) * 100) : 0}% completado
              </span>
            </footer>
          </section>
        </div>
      </div>
    </div>
  )
}
