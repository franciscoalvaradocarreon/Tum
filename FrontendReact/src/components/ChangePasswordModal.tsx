import { KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import { Modal, useToast } from './ui'

export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const notify = useToast()
  const { signOut } = useWorkspace()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (newPassword.length < 10 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('La nueva contraseña debe tener al menos 10 caracteres e incluir letra y número.')
      return
    }
    if (newPassword !== confirm) {
      setError('Las contraseñas nuevas no coinciden.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api.changePassword(currentPassword, newPassword)
      notify('Contraseña actualizada. Vuelve a entrar.')
      signOut()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'No se pudo cambiar la contraseña.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Cambiar contraseña"
      description="Mínimo 10 caracteres, con al menos una letra y un número."
      onClose={onClose}
      width={480}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="change-password-form" className="btn btn--primary" disabled={busy}>
            <KeyRound size={14} strokeWidth={2} />
            {busy ? 'Guardando…' : 'Guardar contraseña'}
          </button>
        </>
      }
    >
      <form id="change-password-form" className="auth__form" onSubmit={(event) => void submit(event)}>
        <label className="form-field">
          <span className="field__label">Contraseña actual</span>
          <input
            className="input"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <label className="form-field">
          <span className="field__label">Nueva contraseña</span>
          <input
            className="input"
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            required
            minLength={10}
          />
        </label>
        <label className="form-field">
          <span className="field__label">Repite la nueva contraseña</span>
          <input
            className="input"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            required
            minLength={10}
          />
        </label>
        {error && <div className="form-alert form-alert--danger">{error}</div>}
      </form>
    </Modal>
  )
}
