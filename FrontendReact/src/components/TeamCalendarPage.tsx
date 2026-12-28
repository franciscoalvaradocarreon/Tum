import { useEffect, useState } from 'react'
import { CalendarDays, LoaderCircle, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import type { Absence } from '../types'
import { useToast } from './ui'

const today = () => new Date().toISOString().slice(0, 10)

export function TeamCalendarPage() {
  const { data } = useWorkspace()
  const notify = useToast()
  const [items, setItems] = useState<Absence[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [kind, setKind] = useState<'vacation' | 'holiday'>('vacation')
  const [userId, setUserId] = useState(data.currentUserId)
  const [startDate, setStartDate] = useState(today())
  const [endDate, setEndDate] = useState(today())
  const [note, setNote] = useState('')
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [hoursPerDay, setHoursPerDay] = useState(8)
  const [savingDays, setSavingDays] = useState(false)

  async function load() {
    try {
      const [nextItems, settings] = await Promise.all([api.absences(), api.calendarSettings()])
      setItems(nextItems)
      setWorkingDays(settings.workingDays)
      setHoursPerDay(settings.hoursPerDay)
    } catch {
      notify('No se pudieron cargar las ausencias')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  async function save() {
    if (!startDate || !endDate) return
    setSaving(true)
    try {
      await api.createAbsence({ userId: kind === 'vacation' ? userId : null, startDate, endDate, kind, note: note.trim() || undefined })
      setNote('')
      await load()
      notify(kind === 'vacation' ? 'Vacaciones registradas' : 'Día no laborable registrado')
    } catch {
      notify('No se pudo registrar la ausencia')
    } finally {
      setSaving(false)
    }
  }

  function toggleDay(day: number) {
    setWorkingDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort((a, b) => a - b))
  }

  async function saveDays() {
    setSavingDays(true)
    try {
      const settings = await api.updateCalendarSettings({ workingDays, hoursPerDay })
      setWorkingDays(settings.workingDays)
      setHoursPerDay(settings.hoursPerDay)
      notify('Semana laboral actualizada')
    } catch {
      notify('No se pudo actualizar la semana laboral')
    } finally {
      setSavingDays(false)
    }
  }

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <span className="planning-kicker">Planificación</span>
            <h1>Calendario del equipo</h1>
            <p className="page-head__sub">Vacaciones y días no laborables que afectan la capacidad.</p>
          </div>
        </div>

        <div className="team-calendar team-calendar--page">
          <section className="team-calendar__form">
            <h2><Plus size={14} /> Registrar ausencia</h2>
            <div className="team-calendar__row">
              <label className="field">
                <span className="field__label">Tipo</span>
                <select className="input" value={kind} onChange={(event) => setKind(event.target.value as 'vacation' | 'holiday')}>
                  <option value="vacation">Vacaciones</option>
                  <option value="holiday">Día no laborable</option>
                </select>
              </label>
              {kind === 'vacation' && (
                <label className="field">
                  <span className="field__label">Persona</span>
                  <select className="input" value={userId} onChange={(event) => setUserId(event.target.value)}>
                    {data.members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className="team-calendar__row">
              <label className="field">
                <span className="field__label">Desde</span>
                <input className="input" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
              </label>
              <label className="field">
                <span className="field__label">Hasta</span>
                <input className="input" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
              </label>
            </div>
            <label className="field">
              <span className="field__label">Nota opcional</span>
              <input className="input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ej. viaje familiar" maxLength={200} />
            </label>
            <button type="button" className="btn btn--primary" disabled={saving} onClick={() => void save()}>
              {saving ? <LoaderCircle size={14} className="spin" /> : <CalendarDays size={14} />} Registrar
            </button>
          </section>

          <section className="team-calendar__week">
            <h2>Semana laboral</h2>
            <p>Los días desmarcados se consideran no laborables.</p>
            <div className="team-calendar__days">
              {[['Lun', 1], ['Mar', 2], ['Mié', 3], ['Jue', 4], ['Vie', 5], ['Sáb', 6], ['Dom', 7]].map(([label, day]) => (
                <label key={day} className={workingDays.includes(Number(day)) ? 'team-calendar__day team-calendar__day--active' : 'team-calendar__day'}>
                  <input type="checkbox" checked={workingDays.includes(Number(day))} onChange={() => toggleDay(Number(day))} />
                  {label}
                </label>
              ))}
            </div>
            <label className="gantt__capacity">
              <span>Horas laborables al día</span>
              <input className="input input--sm" type="number" min={0.5} max={24} step={0.5} value={hoursPerDay} onChange={(event) => setHoursPerDay(Number(event.target.value))} aria-label="Horas laborables al día" />
              <span>h</span>
            </label>
            <button type="button" className="btn btn--secondary btn--sm" disabled={savingDays} onClick={() => void saveDays()}>
              {savingDays ? <LoaderCircle size={14} className="spin" /> : null} Guardar semana
            </button>
          </section>

          <section className="team-calendar__list">
            <h2>Ausencias registradas</h2>
            {loading ? <p className="muted">Cargando…</p> : items.length === 0 ? <p className="muted">Todavía no hay ausencias.</p> : (
              <div className="team-calendar__items">
                {items.map((item) => (
                  <article key={item.id} className={`team-calendar__item team-calendar__item--${item.kind}`}>
                    <div>
                      <strong>{item.kind === 'holiday' ? 'Día no laborable' : item.userName}</strong>
                      <span>{item.startDate === item.endDate ? item.startDate : `${item.startDate} — ${item.endDate}`}</span>
                    </div>
                    {item.note && <p>{item.note}</p>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
