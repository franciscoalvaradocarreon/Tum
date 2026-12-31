import type { GanttShareSnapshot, Priority, Project, Status, WorkspaceData } from '../types'
import { STATUS_META } from '../types'
import { formatDateOnly } from './date'
import { memberById, workItems } from './selectors'

export interface GanttReportTask {
  key: string
  title: string
  type?: string
  status: Status
  priority?: Priority
  points?: number
  assigneeName?: string | null
  startDate: string | null
  dueDate: string | null
}

export interface GanttReportGroup {
  label: string
  description?: string | null
  tasks: GanttReportTask[]
}

export interface GanttReportModel {
  projectKey: string
  projectName: string
  generatedAt: string
  undatedCount: number
  groups: GanttReportGroup[]
}

export interface GanttReportBounds {
  start: Date
  days: number
}

const DAY_MS = 86_400_000
const PAPER = '#fbf9f4'
const PAPER_ALT = '#f4f0e7'
const INK = '#2d2923'
const MUTED = '#6f675a'
const LINE = '#e1dbce'
const ACCENT = '#ac3f2a'
const STATUS_COLORS: Record<Status, { fill: string; stroke: string; text: string }> = {
  backlog: { fill: '#f3f0ea', stroke: '#bdb5a7', text: '#5d5548' },
  todo: { fill: '#eef0f2', stroke: '#b6bbc2', text: '#4b5563' },
  progress: { fill: '#e5eff2', stroke: '#2f6a7d', text: '#235363' },
  review: { fill: '#f5eddd', stroke: '#8a6320', text: '#6b4a15' },
  done: { fill: '#e8f0e9', stroke: '#3d6b4b', text: '#2e5139' },
  implemented: { fill: '#e9edf5', stroke: '#4f6488', text: '#394d70' },
}

function hasAnyDate(task: Pick<GanttReportTask, 'startDate' | 'dueDate'>) {
  return Boolean(task.startDate || task.dueDate)
}

function localDate(value: string) {
  return new Date(`${value}T00:00:00`)
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function startOfDay(date: Date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function monday(date: Date) {
  const next = startOfDay(date)
  next.setDate(next.getDate() - (next.getDay() === 0 ? 6 : next.getDay() - 1))
  return next
}

function dayDiff(left: Date, right: Date) {
  return Math.round((startOfDay(left).getTime() - startOfDay(right).getTime()) / DAY_MS)
}

function taskReport(issue: ReturnType<typeof workItems>[number], data: WorkspaceData): GanttReportTask {
  return {
    key: issue.key,
    title: issue.title,
    type: issue.type,
    status: issue.status,
    priority: issue.priority,
    points: issue.points,
    assigneeName: issue.assigneeId ? memberById(data, issue.assigneeId)?.name ?? null : null,
    startDate: issue.startDate,
    dueDate: issue.dueDate,
  }
}

export function buildProjectGanttReport(data: WorkspaceData, project: Project): GanttReportModel {
  const allTasks = workItems(data, project.id)
  const dated = allTasks.filter(hasAnyDate)
  const groups: GanttReportGroup[] = []
  const sprints = data.sprints
    .filter((sprint) => sprint.projectId === project.id)
    .sort((left, right) => new Date(left.start).getTime() - new Date(right.start).getTime())
  for (const sprint of sprints) {
    const tasks = dated.filter((issue) => issue.sprintId === sprint.id)
    if (tasks.length > 0) {
      groups.push({
        label: sprint.name,
        description: sprint.theme,
        tasks: tasks.map((issue) => taskReport(issue, data)),
      })
    }
  }
  const unsprinted = dated.filter((issue) => !issue.sprintId)
  if (unsprinted.length > 0) {
    groups.push({ label: 'Sin sprint', description: '', tasks: unsprinted.map((issue) => taskReport(issue, data)) })
  }
  return {
    projectKey: project.key,
    projectName: project.name,
    generatedAt: new Date().toISOString(),
    undatedCount: allTasks.length - dated.length,
    groups,
  }
}

export function fromShareSnapshot(snapshot: GanttShareSnapshot): GanttReportModel {
  return {
    projectKey: snapshot.projectKey,
    projectName: snapshot.projectName,
    generatedAt: snapshot.generatedAt,
    undatedCount: snapshot.undatedCount,
    groups: snapshot.groups.map((group) => ({
      label: group.label,
      description: group.description,
      tasks: group.tasks,
    })),
  }
}

export function reportBounds(model: GanttReportModel): GanttReportBounds {
  const dates = model.groups
    .flatMap((group) => group.tasks)
    .flatMap((task) => [task.startDate, task.dueDate])
    .filter((value): value is string => Boolean(value))
    .map(localDate)
  if (dates.length === 0) {
    const start = monday(new Date())
    return { start, days: 28 }
  }
  const first = new Date(Math.min(...dates.map((date) => date.getTime())))
  const last = new Date(Math.max(...dates.map((date) => date.getTime())))
  const start = monday(addDays(first, -2))
  const end = addDays(last, 2)
  return { start, days: Math.max(14, dayDiff(end, start) + 1) }
}

function escapeCsv(value: string | number | null | undefined) {
  let safe = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(safe)) safe = `'${safe}`
  return `"${safe.replaceAll('"', '""')}"`
}

export function ganttCsv(model: GanttReportModel) {
  const header = ['key', 'title', 'type', 'status', 'priority', 'assignee', 'points', 'start_date', 'due_date', 'duration_days', 'sprint']
  const rows = model.groups.flatMap((group) =>
    group.tasks.map((task) => {
      const duration = task.startDate && task.dueDate
        ? dayDiff(localDate(task.dueDate), localDate(task.startDate)) + 1
        : ''
      return [
        task.key,
        task.title,
        task.type ?? '',
        task.status,
        task.priority ?? '',
        task.assigneeName ?? '',
        task.points ?? '',
        task.startDate ?? '',
        task.dueDate ?? '',
        duration,
        group.label,
      ].map(escapeCsv).join(',')
    }),
  )
  return `\uFEFF${header.join(',')}\r\n${rows.join('\r\n')}\r\n`
}

function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10)
}

export function downloadGanttCsv(model: GanttReportModel) {
  downloadFile(
    new Blob([ganttCsv(model)], { type: 'text/csv;charset=utf-8' }),
    `gantt-${model.projectKey.toLowerCase()}-${dateStamp()}.csv`,
  )
}

function reportRangeLabel(bounds: GanttReportBounds) {
  const from = formatDateOnly(`${bounds.start.getFullYear()}-${String(bounds.start.getMonth() + 1).padStart(2, '0')}-${String(bounds.start.getDate()).padStart(2, '0')}`)
  const end = addDays(bounds.start, bounds.days - 1)
  const to = formatDateOnly(`${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`)
  return `${from} — ${to}`
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (maxWidth <= 0) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  let low = 0
  let high = text.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= maxWidth) low = mid
    else high = mid - 1
  }
  return `${text.slice(0, low)}…`
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

type ReportRow =
  | { kind: 'group'; group: GanttReportGroup }
  | { kind: 'task'; task: GanttReportTask }

const REPORT_WIDTH = 1200
const PAD_X = 24
const LABEL_WIDTH = 340
const CHART_LEFT = PAD_X + LABEL_WIDTH
const CHART_RIGHT = REPORT_WIDTH - PAD_X
const CHART_WIDTH = CHART_RIGHT - CHART_LEFT
const ROW_HEIGHT = 34
const GROUP_HEIGHT = 28
const HEADER_HEIGHT = 98
const MONTHS_HEIGHT = 26
const FOOTER_HEIGHT = 30

function rowsFor(model: GanttReportModel): ReportRow[] {
  return model.groups.flatMap((group) => [
    { kind: 'group' as const, group },
    ...group.tasks.map((task) => ({ kind: 'task' as const, task })),
  ])
}

function drawReportPage(
  model: GanttReportModel,
  bounds: GanttReportBounds,
  rows: ReportRow[],
  options: { compactHeader?: boolean; page?: number; pages?: number } = {},
) {
  const scale = 2
  const compact = Boolean(options.compactHeader)
  const headerHeight = compact ? 56 : HEADER_HEIGHT
  const rowsTop = headerHeight + MONTHS_HEIGHT
  const rowsHeight = rows.reduce((total, row) => total + (row.kind === 'group' ? GROUP_HEIGHT : ROW_HEIGHT), 0)
  const height = rowsTop + rowsHeight + FOOTER_HEIGHT
  const canvas = document.createElement('canvas')
  canvas.width = REPORT_WIDTH * scale
  canvas.height = Math.ceil(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo preparar el lienzo de exportación.')
  ctx.scale(scale, scale)
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, REPORT_WIDTH, height)

  // Encabezado de la lámina
  ctx.textBaseline = 'alphabetic'
  if (compact) {
    ctx.font = '500 18px "IBM Plex Sans", sans-serif'
    ctx.fillStyle = INK
    ctx.fillText(fitText(ctx, model.projectName, 720), PAD_X, 34)
    ctx.font = '500 10px "IBM Plex Mono", monospace'
    ctx.fillStyle = MUTED
    ctx.textAlign = 'right'
    ctx.fillText(`GANTT · ${model.projectKey} · ${reportRangeLabel(bounds)}`, CHART_RIGHT, 33)
    ctx.textAlign = 'left'
  } else {
    ctx.font = '500 10px "IBM Plex Mono", monospace'
    ctx.fillStyle = ACCENT
    ctx.fillText('Planificación', PAD_X, 24)
    ctx.font = '500 27px "IBM Plex Sans", sans-serif'
    ctx.fillStyle = INK
    ctx.fillText(fitText(ctx, model.projectName, 980), PAD_X, 56)
    ctx.font = '400 11.5px "IBM Plex Sans", sans-serif'
    ctx.fillStyle = MUTED
    const taskCount = model.groups.reduce((total, group) => total + group.tasks.length, 0)
    ctx.fillText(`Gantt · ${reportRangeLabel(bounds)} · ${taskCount} ${taskCount === 1 ? 'tarea' : 'tareas'}`, PAD_X, 78)
    ctx.textAlign = 'right'
    ctx.font = '500 9.5px "IBM Plex Mono", monospace'
    ctx.fillStyle = MUTED
    ctx.fillText(`Generado ${new Date(model.generatedAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}`, CHART_RIGHT, 24)
    ctx.textAlign = 'left'
  }

  // Banda de meses
  ctx.fillStyle = PAPER_ALT
  ctx.fillRect(PAD_X, headerHeight, REPORT_WIDTH - PAD_X * 2, MONTHS_HEIGHT)
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(PAD_X, headerHeight + MONTHS_HEIGHT + 0.5)
  ctx.lineTo(CHART_RIGHT, headerHeight + MONTHS_HEIGHT + 0.5)
  ctx.moveTo(CHART_LEFT, headerHeight)
  ctx.lineTo(CHART_LEFT, rowsTop + rowsHeight)
  ctx.stroke()
  ctx.font = '500 10px "IBM Plex Sans", sans-serif'
  ctx.fillStyle = MUTED
  ctx.fillText('Tarea', PAD_X, headerHeight + 17)
  let cursor = bounds.start
  for (let offset = 0; offset < bounds.days;) {
    const monthKey = `${cursor.getFullYear()}-${cursor.getMonth()}`
    let endOffset = offset
    while (endOffset < bounds.days) {
      const candidate = addDays(bounds.start, endOffset)
      if (`${candidate.getFullYear()}-${candidate.getMonth()}` !== monthKey) break
      endOffset++
    }
    const width = ((endOffset - offset) / bounds.days) * CHART_WIDTH
    const x = CHART_LEFT + (offset / bounds.days) * CHART_WIDTH
    if (offset > 0) {
      ctx.strokeStyle = LINE
      ctx.beginPath()
      ctx.moveTo(x + 0.5, headerHeight)
      ctx.lineTo(x + 0.5, headerHeight + MONTHS_HEIGHT)
      ctx.stroke()
    }
    if (width >= 38) {
      const label = cursor.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' }).replace('.', '')
      ctx.font = '500 9.5px "IBM Plex Mono", monospace'
      ctx.fillStyle = MUTED
      ctx.fillText(fitText(ctx, label, width - 12), x + 7, headerHeight + 17)
    }
    offset = endOffset
    cursor = addDays(bounds.start, offset)
  }

  // Filas
  let y = rowsTop
  const todayOffset = dayDiff(new Date(), bounds.start)
  const todayX = todayOffset >= 0 && todayOffset < bounds.days
    ? CHART_LEFT + ((todayOffset + 0.5) / bounds.days) * CHART_WIDTH
    : null
  for (const row of rows) {
    if (row.kind === 'group') {
      ctx.fillStyle = PAPER_ALT
      ctx.fillRect(PAD_X, y, REPORT_WIDTH - PAD_X * 2, GROUP_HEIGHT)
      ctx.strokeStyle = LINE
      ctx.beginPath()
      ctx.moveTo(PAD_X, y + 0.5)
      ctx.lineTo(CHART_RIGHT, y + 0.5)
      ctx.moveTo(PAD_X, y + GROUP_HEIGHT + 0.5)
      ctx.lineTo(CHART_RIGHT, y + GROUP_HEIGHT + 0.5)
      ctx.stroke()
      ctx.font = '500 11.5px "IBM Plex Sans", sans-serif'
      ctx.fillStyle = INK
      const label = row.group.description ? `${row.group.label} · ${row.group.description}` : row.group.label
      ctx.fillText(fitText(ctx, label, REPORT_WIDTH - PAD_X * 2 - 12), PAD_X + 6, y + 18)
      y += GROUP_HEIGHT
      continue
    }
    const task = row.task
    ctx.strokeStyle = LINE
    ctx.beginPath()
    ctx.moveTo(PAD_X, y + ROW_HEIGHT - 0.5)
    ctx.lineTo(CHART_RIGHT, y + ROW_HEIGHT - 0.5)
    ctx.stroke()
    ctx.font = '500 9px "IBM Plex Mono", monospace'
    ctx.fillStyle = MUTED
    ctx.fillText(task.key, PAD_X, y + 14)
    ctx.font = '400 11.5px "IBM Plex Sans", sans-serif'
    ctx.fillStyle = INK
    ctx.fillText(fitText(ctx, task.title, LABEL_WIDTH - 70), PAD_X + 62, y + 14)
    ctx.font = '400 9.5px "IBM Plex Sans", sans-serif'
    ctx.fillStyle = MUTED
    const dates = task.startDate && task.dueDate
      ? task.startDate === task.dueDate ? formatDateOnly(task.startDate) : `${formatDateOnly(task.startDate)} — ${formatDateOnly(task.dueDate)}`
      : task.startDate ? `Desde ${formatDateOnly(task.startDate)}` : task.dueDate ? `Hasta ${formatDateOnly(task.dueDate)}` : 'Sin fechas'
    const meta = [dates, task.assigneeName, STATUS_META[task.status]?.label].filter(Boolean).join(' · ')
    ctx.fillText(fitText(ctx, meta, LABEL_WIDTH - 70), PAD_X + 62, y + 26)
    if (task.startDate || task.dueDate) {
      const startValue = task.startDate ?? task.dueDate!
      const endValue = task.dueDate ?? task.startDate!
      const barStart = Math.max(0, dayDiff(localDate(startValue), bounds.start))
      const barEnd = Math.min(bounds.days - 1, dayDiff(localDate(endValue), bounds.start))
      if (barEnd >= barStart) {
        const barX = CHART_LEFT + (barStart / bounds.days) * CHART_WIDTH + 1
        const barWidth = Math.max(4, ((barEnd - barStart + 1) / bounds.days) * CHART_WIDTH - 2)
        const colors = STATUS_COLORS[task.status] ?? STATUS_COLORS.todo
        roundedRect(ctx, barX, y + 8, barWidth, 17, 3)
        ctx.fillStyle = colors.fill
        ctx.fill()
        ctx.strokeStyle = colors.stroke
        ctx.lineWidth = 1
        ctx.stroke()
        if (barWidth > 55) {
          ctx.font = '500 8px "IBM Plex Mono", monospace'
          ctx.fillStyle = colors.text
          ctx.fillText(fitText(ctx, task.key, barWidth - 12), barX + 6, y + 19)
        }
      }
    }
    y += ROW_HEIGHT
  }
  if (rows.length === 0) {
    ctx.font = '400 12px "IBM Plex Sans", sans-serif'
    ctx.fillStyle = MUTED
    ctx.fillText('Sin tareas con fechas para mostrar en este periodo.', PAD_X, rowsTop + 30)
  }
  if (todayX !== null) {
    ctx.strokeStyle = ACCENT
    ctx.lineWidth = 1
    ctx.setLineDash([3, 4])
    ctx.beginPath()
    ctx.moveTo(todayX, headerHeight + MONTHS_HEIGHT)
    ctx.lineTo(todayX, rowsTop + rowsHeight)
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(PAD_X, height - FOOTER_HEIGHT + 0.5)
  ctx.lineTo(CHART_RIGHT, height - FOOTER_HEIGHT + 0.5)
  ctx.stroke()
  ctx.font = '500 9px "IBM Plex Mono", monospace'
  ctx.fillStyle = MUTED
  ctx.fillText(`Tum · Gantt de ${model.projectName}`, PAD_X, height - 11)
  if (options.page && options.pages) {
    ctx.textAlign = 'right'
    ctx.fillText(`${options.page} / ${options.pages}`, CHART_RIGHT, height - 11)
    ctx.textAlign = 'left'
  }
  if (model.undatedCount > 0) {
    ctx.textAlign = 'right'
    ctx.fillText(`${model.undatedCount} sin fechas`, CHART_RIGHT - (options.pages ? 58 : 0), height - 11)
    ctx.textAlign = 'left'
  }
  return { canvas, height }
}

function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('No se pudo preparar la imagen.'))
    }, 'image/png')
  })
}

async function waitForFonts() {
  if (document.fonts?.ready) await document.fonts.ready
}

function visualModel(model: GanttReportModel): GanttReportModel {
  const undatedCount = model.groups
    .flatMap((group) => group.tasks)
    .filter((task) => !hasAnyDate(task)).length
  return {
    ...model,
    undatedCount,
    groups: model.groups
      .map((group) => ({ ...group, tasks: group.tasks.filter(hasAnyDate) }))
      .filter((group) => group.tasks.length > 0),
  }
}

export async function exportGanttPng(model: GanttReportModel, bounds: GanttReportBounds) {
  await waitForFonts()
  const visual = visualModel(model)
  const { canvas } = drawReportPage(visual, bounds, rowsFor(visual))
  downloadFile(await canvasBlob(canvas), `gantt-${model.projectKey.toLowerCase()}-${dateStamp()}.png`)
}

export async function exportGanttPdf(model: GanttReportModel, bounds: GanttReportBounds) {
  await waitForFonts()
  const visual = visualModel(model)
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 22
  const usableWidth = pageWidth - margin * 2
  const usableHeight = pageHeight - margin * 2
  const rows = rowsFor(visual)
  const firstBudget = usableHeight / (usableWidth / REPORT_WIDTH) - (HEADER_HEIGHT + MONTHS_HEIGHT + FOOTER_HEIGHT)
  const nextBudget = usableHeight / (usableWidth / REPORT_WIDTH) - (56 + MONTHS_HEIGHT + FOOTER_HEIGHT)
  const chunks: ReportRow[][] = []
  let current: ReportRow[] = []
  let used = 0
  rows.forEach((row, index) => {
    const height = row.kind === 'group' ? GROUP_HEIGHT : ROW_HEIGHT
    const budget = chunks.length === 0 ? firstBudget : nextBudget
    const following = rows[index + 1]
    const orphanGroup = row.kind === 'group' && following?.kind === 'task' && used + height + ROW_HEIGHT > budget
    if (current.length > 0 && (used + height > budget || orphanGroup)) {
      chunks.push(current)
      current = []
      used = 0
    }
    current.push(row)
    used += height
  })
  if (current.length > 0) chunks.push(current)
  if (chunks.length === 0) chunks.push([])
  chunks.forEach((chunk, index) => {
    if (index > 0) pdf.addPage()
    const { canvas } = drawReportPage(visual, bounds, chunk, {
      compactHeader: index > 0,
      page: index + 1,
      pages: chunks.length,
    })
    const imageHeight = (canvas.height / canvas.width) * usableWidth
    pdf.addImage(canvas, 'PNG', margin, margin, usableWidth, imageHeight, undefined, 'FAST')
  })
  pdf.save(`gantt-${model.projectKey.toLowerCase()}-${dateStamp()}.pdf`)
}
