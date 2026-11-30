import { Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { NotificationPreferences } from '../types'
import { Modal, useToast } from './ui'

const LABELS: Array<{ key: keyof NotificationPreferences; title: string; detail: string }> = [
  { key: 'emailAssigned', title: 'Cuando me asignen una tarea', detail: 'Un aviso por cada tarea que pasa a tu nombre' },
  { key: 'emailMentioned', title: 'Cuando me mencionen', detail: 'Menciones con @ en un comentario' },
  { key: 'emailComments', title: 'Comentarios en tareas que sigo', detail: 'Incluye los comentarios de las tareas que sigues' },
  { key: 'emailStatus', title: 'Cambios de estado', detail: 'Cuando una tarea que sigo se mueve de columna' },
]

export function NotificationPreferencesModal({ onClose }: { onClose: () => void }) {
  const notify = useToast()
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.notificationPreferences()
      .then(setPreferences)
      .catch((problem) => setError(problem instanceof Error ? problem.message : 'No se pudieron cargar las preferencias.'))
  }, [])

  function toggle(key: keyof NotificationPreferences) {
    setPreferences((current) => current ? { ...current, [key]: !current[key] } : current)
  }

  async function save() {
    if (!preferences || busy) return
    setBusy(true)
    setError(null)
    try {
      const saved = await api.updateNotificationPreferences(preferences)
      setPreferences(saved)
      notify('Preferencias de correo guardadas')
      onClose()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'No se pudieron guardar las preferencias.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Preferencias de correo"
      description="Elige qué avisos quieres recibir fuera de Tum."
      onClose={onClose}
      width={540}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn--primary" onClick={() => void save()} disabled={!preferences || busy}>
            <Mail size={14} strokeWidth={2} />
            {busy ? 'Guardando…' : 'Guardar preferencias'}
          </button>
        </>
      }
    >
      {!preferences ? (
        <p className="preference-loading">{error ?? 'Cargando preferencias…'}</p>
      ) : (
        <div className="preference-list">
          <label className="preference-row preference-row--master">
            <input
              type="checkbox"
              checked={preferences.emailEnabled}
              onChange={() => toggle('emailEnabled')}
            />
            <span>
              <strong>Recibir avisos por correo</strong>
              <small>Desactívalo para silenciar todos los avisos de correo sin perder las notificaciones dentro de Tum.</small>
            </span>
          </label>
          {LABELS.map((item) => (
            <label className={`preference-row ${preferences.emailEnabled ? '' : 'preference-row--disabled'}`} key={item.key}>
              <input
                type="checkbox"
                checked={preferences[item.key]}
                disabled={!preferences.emailEnabled}
                onChange={() => toggle(item.key)}
              />
              <span>
                <strong>{item.title}</strong>
                <small>{item.detail}</small>
              </span>
            </label>
          ))}
          {error && <div className="form-alert form-alert--danger">{error}</div>}
          <p className="preference-note">Las invitaciones y la recuperación de contraseña siempre se envían por correo.</p>
        </div>
      )}
    </Modal>
  )
}
