const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export const DAY_MS = 86_400_000

export function startOfDay(value: string | Date): Date {
  const date = typeof value === 'string' ? new Date(value) : new Date(value)
  date.setHours(0, 0, 0, 0)
  return date
}

export function endOfDay(value: string | Date): Date {
  const date = new Date(value)
  date.setHours(23, 59, 59, 999)
  return date
}

export function formatDay(value: string | Date): string {
  const date = new Date(value)
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`
}

export function formatDateOnly(value: string): string {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return value
  return `${day} ${MONTHS[month - 1]}`
}

export function formatLongDay(value: string | Date): string {
  const date = new Date(value)
  return `${date.getDate()} de ${MONTHS_LONG[date.getMonth()]}`
}

export function formatRange(start: string, end: string): string {
  return `${formatDay(start)} – ${formatDay(end)}`
}

export function dayKey(value: string | Date): string {
  const date = new Date(value)
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

export function daysBetween(start: string | Date, end: string | Date): number {
  return Math.round((startOfDay(end).getTime() - startOfDay(start).getTime()) / DAY_MS)
}

export function daysRemaining(end: string): number {
  return Math.max(0, Math.ceil((endOfDay(end).getTime() - Date.now()) / DAY_MS))
}

export function formatRelative(value: string, now = Date.now()): string {
  const diff = now - new Date(value).getTime()
  if (diff < 60_000) return 'ahora'
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'ayer'
  if (days < 7) return `hace ${days} días`
  return formatDay(value)
}

export function eachDay(start: string, end: string): Date[] {
  const days: Date[] = []
  const cursor = startOfDay(start)
  const last = startOfDay(end)
  while (cursor.getTime() <= last.getTime()) {
    days.push(new Date(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}
