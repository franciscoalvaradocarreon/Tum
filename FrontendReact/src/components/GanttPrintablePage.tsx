import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect } from 'react'
import type { Project } from '../types'
import { buildProjectGanttReport } from '../lib/ganttReport'
import { useWorkspace } from '../store/store'
import { GanttReportSheet } from './GanttReportSheet'

export function GanttPrintablePage({ project, onBack }: { project: Project; onBack: () => void }) {
  const { data } = useWorkspace()
  const model = buildProjectGanttReport(data, project)

  useEffect(() => {
    document.body.classList.add('gantt-printing')
    return () => document.body.classList.remove('gantt-printing')
  }, [])

  return (
    <div className="page gantt-print-page">
      <div className="gantt-print-page__actions">
        <button type="button" className="btn btn--quiet btn--sm" onClick={onBack}>
          <ArrowLeft size={14} strokeWidth={1.8} aria-hidden="true" />
          Volver al Gantt
        </button>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => window.print()}>
          <Printer size={14} strokeWidth={1.8} aria-hidden="true" />
          Imprimir o guardar PDF
        </button>
      </div>
      <div className="gantt-report-scroll">
        <GanttReportSheet model={model} showAssignee />
      </div>
    </div>
  )
}
