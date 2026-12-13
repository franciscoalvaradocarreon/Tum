import { useEffect, useState } from 'react'
import { CalendarDays, LoaderCircle, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import type { Absence } from '../types'
import { Modal, useToast } from './ui'

const today = () => new Date().toISOString().slice(0, 10)

export function TeamCalendarModal({ onClose }: { onClose: () => void }) {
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

  async function load() {
    try {
      setItems(await api.absences())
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

  return (
    <Modal
      title="Calendario del equipo"
      description="Vacaciones y días no laborables que afectan la capacidad."
      onClose={onClose}
      width={720}
      footer={<button type="button" className="btn btn--secondary" onClick={onClose}>Cerrar</button>}
    >
      <div className="team-calendar">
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
    </Modal>
  )
}
