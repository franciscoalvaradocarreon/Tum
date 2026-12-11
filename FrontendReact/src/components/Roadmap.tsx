import { CalendarRange, Layers, Settings2 } from 'lucide-react'
import { useState } from 'react'
import type { Project } from '../types'
import { isCompletedStatus } from '../types'
import { formatDateOnly } from '../lib/date'
import { canManageProject, epics, memberById, workItems } from '../lib/selectors'
import { useWorkspace } from '../store/store'
import { Avatar, StatusDot } from './ui'
import { PlanningModal } from './PlanningModal'
import { EpicsPanel } from './EpicsPanel'

export function Roadmap({
  project,
  onOpenIssue,
}: {
  project: Project
  onOpenIssue: (key: string) => void
}) {
  const { data } = useWorkspace()
  const canManage = canManageProject(project)
  const [planning, setPlanning] = useState(false)
  const [mode, setMode] = useState<'deliveries' | 'epics'>('deliveries')
  const issues = workItems(data, project.id)
  const epicsCount = epics(data, project.id).length
  const versions = [...project.versions].sort((left, right) => {
    if (left.position !== right.position) return left.position - right.position
    return (left.releaseDate ?? '').localeCompare(right.releaseDate ?? '')
  })
  const withoutVersion = issues.filter((issue) => !issue.versionId)

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <p className="kicker">
              {project.name} <span className="kicker__sep">/</span> Planificación
            </p>
            <h1>Roadmap</h1>
            <p className="page-head__sub">
              {mode === 'epics'
                ? `${epicsCount} épicas · ${issues.length} tareas`
                : `${versions.length} ${versions.length === 1 ? 'entrega' : 'entregas'} · ${issues.length} tareas`}
            </p>
          </div>
          <div className="page-head__actions">
            <div className="view-switch" role="group" aria-label="Vista del roadmap">
              <button
                type="button"
                className={mode === 'deliveries' ? 'active' : ''}
                onClick={() => setMode('deliveries')}
              >
                Entregas
              </button>
              <button
                type="button"
                className={mode === 'epics' ? 'active' : ''}
                onClick={() => setMode('epics')}
              >
                <Layers size={13} strokeWidth={1.8} aria-hidden="true" />
                Épicas
              </button>
            </div>
            {canManage && (
              <button type="button" className="btn btn--secondary" onClick={() => setPlanning(true)}>
                <Settings2 size={14} strokeWidth={1.9} aria-hidden="true" />
                Planificación
              </button>
            )}
          </div>
        </div>

        {mode === 'epics' ? (
          <EpicsPanel project={project} onOpenIssue={onOpenIssue} />
        ) : versions.length === 0 ? (
          <section className="panel panel--empty">
            <CalendarRange size={20} strokeWidth={1.6} aria-hidden="true" />
            <h2>Sin versiones todavía</h2>
            <p>
              Crea una versión o hito para agrupar las tareas y visualizar el plan de entrega.
            </p>
            {canManage && (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setPlanning(true)}>
                Crear versión
              </button>
            )}
          </section>
        ) : (
          <div className="roadmap">
            {versions.map((version) => {
              const versionIssues = issues.filter((issue) => issue.versionId === version.id)
              const done = versionIssues.filter((issue) => isCompletedStatus(issue.status)).length
              return (
                <section className="roadmap-version" key={version.id}>
                  <header className="roadmap-version__head">
                    <div>
                      <h2>{version.name}</h2>
                      <p>
                        {version.startDate ? formatDateOnly(version.startDate) : 'Sin inicio'}
                        {version.releaseDate ? ` → ${formatDateOnly(version.releaseDate)}` : ''}
                        {version.released && <span className="roadmap-version__released">Entregada</span>}
                      </p>
                    </div>
                    <span className="roadmap-version__progress">
                      {done}/{versionIssues.length}
                    </span>
                  </header>
                  {version.description && <p className="roadmap-version__note">{version.description}</p>}
                  <div className="roadmap-version__issues">
                    {versionIssues.length === 0 ? (
                      <p className="roadmap-version__empty">Sin tareas asignadas a esta entrega.</p>
                    ) : (
                      versionIssues.map((issue) => {
                        const member = memberById(data, issue.assigneeId)
                        return (
                          <button
                            type="button"
                            className="roadmap-row"
                            key={issue.id}
                            onClick={() => onOpenIssue(issue.key)}
                          >
                            <StatusDot status={issue.status} />
                            <span className="roadmap-row__key">{issue.key}</span>
                            <span className="roadmap-row__title">{issue.title}</span>
                            <span className="roadmap-row__meta">
                              {project.components.find((component) => component.id === issue.componentId)?.name ?? ''}
                            </span>
                            <Avatar member={member} size="xs" />
                          </button>
                        )
                      })
                    )}
                  </div>
                </section>
              )
            })}

            {withoutVersion.length > 0 && (
              <section className="roadmap-version roadmap-version--unscheduled">
                <header className="roadmap-version__head">
                  <div>
                    <h2>Sin versión</h2>
                    <p>Pendiente de asignar a una entrega</p>
                  </div>
                  <span className="roadmap-version__progress">{withoutVersion.length}</span>
                </header>
                <div className="roadmap-version__issues">
                  {withoutVersion.slice(0, 12).map((issue) => (
                    <button
                      type="button"
                      className="roadmap-row"
                      key={issue.id}
                      onClick={() => onOpenIssue(issue.key)}
                    >
                      <StatusDot status={issue.status} />
                      <span className="roadmap-row__key">{issue.key}</span>
                      <span className="roadmap-row__title">{issue.title}</span>
                      <Avatar member={memberById(data, issue.assigneeId)} size="xs" />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {planning && <PlanningModal project={project} onClose={() => setPlanning(false)} />}
    </div>
  )
}
