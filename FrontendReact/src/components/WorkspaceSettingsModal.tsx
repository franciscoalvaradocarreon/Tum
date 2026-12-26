import { useState } from 'react'
import { ShieldCheck, Trash2, UserX } from 'lucide-react'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import { CrmServiceTokensSection } from './CrmServiceTokensSection'
import { Avatar, Modal, useToast } from './ui'

export function WorkspaceSettingsModal({ onClose }: { onClose: () => void }) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const [name, setName] = useState(data.workspace.name)
  const [busy, setBusy] = useState(false)
  const people = [...data.members].sort((left, right) => left.name.localeCompare(right.name, 'es') || (left.email ?? '').localeCompare(right.email ?? '', 'es'))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmMember, setConfirmMember] = useState<string | null>(null)

  async function saveName() {
    if (!name.trim() || name.trim() === data.workspace.name) return
    setBusy(true)
    const ok = await actions.renameWorkspace(name.trim())
    setBusy(false)
    notify(ok ? 'Nombre del espacio actualizado' : 'No se pudo cambiar el nombre')
  }

  async function toggleAgent(userId: string, enabled: boolean) {
    setBusy(true)
    try { await api.setWorkspaceAgent(data.workspace.id, userId, enabled); await actions.refresh(); notify(enabled ? 'Agente de soporte activado' : 'Agente de soporte desactivado') } catch { notify('No se pudo cambiar el rol de agente') } finally { setBusy(false) }
  }

  async function removeMember(userId: string) {
    setBusy(true)
    const ok = await actions.removeWorkspaceMember(userId)
    setBusy(false)
    setConfirmMember(null)
    notify(ok ? 'Persona eliminada del espacio' : 'No se pudo eliminar a la persona')
  }

  async function removeWorkspace() {
    setBusy(true)
    const ok = await actions.deleteWorkspace()
    setBusy(false)
    if (ok) {
      notify('Espacio eliminado')
      onClose()
    } else {
      notify('No se pudo eliminar. Revisa que no tenga proyectos.')
    }
  }

  return (
    <Modal
      title="Espacio de trabajo"
      description="Nombre, personas, acceso para agentes y eliminación del espacio."
      onClose={onClose}
      width={540}
      footer={<button type="button" className="btn btn--secondary" onClick={onClose}>Cerrar</button>}
    >
      <div className="workspace-settings">
        <div className="form-field">
          <span className="field__label">Nombre del espacio</span>
          <div className="workspace-settings__row">
            <input className="input" value={name} onChange={(event) => setName(event.target.value)} aria-label="Nombre del espacio" />
            <button type="button" className="btn btn--primary btn--sm" disabled={busy || !name.trim() || name.trim() === data.workspace.name} onClick={() => void saveName()}>
              Guardar
            </button>
          </div>
        </div>

        <div className="workspace-settings__people">
          <div className="workspace-settings__head">
            <h3>Personas del espacio</h3>
            <span>{data.members.length}</span>
          </div>
          {people.map((member) => (
            <div className="workspace-settings__person" key={member.id}>
              <Avatar member={member} size="sm" />
              <span className="workspace-settings__identity">
                <strong>{member.name}</strong>
                <small>{member.email ?? 'Sin correo visible'}</small>
              </span>
              {data.workspace.role === 'owner' && <button
                type="button"
                className={member.supportAgent ? 'workspace-settings__agent workspace-settings__agent--active' : 'workspace-settings__agent'}
                aria-label={`${member.supportAgent ? 'Quitar' : 'Hacer'} agente de soporte a ${member.name}`}
                title="Agente de soporte"
                disabled={busy || member.id === data.currentUserId}
                onClick={() => void toggleAgent(member.id, !member.supportAgent)}
              >
                <ShieldCheck size={13} strokeWidth={1.8} />
                {member.supportAgent ? 'Agente' : 'Hacer agente'}
              </button>}
              {member.id !== data.currentUserId && (
                confirmMember === member.id ? (
                  <span className="workspace-settings__confirm">
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmMember(null)}>Cancelar</button>
                    <button type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={() => void removeMember(member.id)}>Eliminar</button>
                  </span>
                ) : (
                  <button type="button" className="icon-btn" aria-label={`Eliminar a ${member.name} del espacio`} title="Eliminar del espacio" onClick={() => setConfirmMember(member.id)}>
                    <UserX size={15} strokeWidth={1.8} />
                  </button>
                )
              )}
            </div>
          ))}
        </div>

        {data.workspace.role === 'owner' && data.user.crmEnabled && <CrmServiceTokensSection />}

        <div className="workspace-settings__danger">
          <div>
            <strong>Eliminar espacio</strong>
            <p>Solo es posible si no tiene proyectos. Esta acción no se puede deshacer.</p>
          </div>
          {confirmDelete ? (
            <span className="workspace-settings__confirm">
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmDelete(false)}>Cancelar</button>
              <button type="button" className="btn btn--primary btn--sm" disabled={busy} onClick={() => void removeWorkspace()}>Eliminar</button>
            </span>
          ) : (
            <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={13} strokeWidth={1.8} /> Eliminar
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
