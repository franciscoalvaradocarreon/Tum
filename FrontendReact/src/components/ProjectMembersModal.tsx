import { Plus, ShieldCheck, Trash2, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { PendingInvitation, Project, ProjectRole } from '../types'
import { canManageProject, memberById } from '../lib/selectors'
import { formatDay } from '../lib/date'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import { Avatar, Modal, SelectMenu, useToast } from './ui'

const ROLE_LABEL: Record<ProjectRole, string> = {
  manager: 'Manager',
  member: 'Miembro',
  commenter: 'Comentarista',
  viewer: 'Lector',
}

export function ProjectMembersModal({
  project,
  onClose,
}: {
  project: Project
  onClose: () => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const canManage = canManageProject(project)
  const currentMembers = project.members.map((member) => member.userId)
  const available = data.members.filter((member) => !currentMembers.includes(member.id))
  const [selectedUser, setSelectedUser] = useState(available[0]?.id ?? '')
  const [selectedRole, setSelectedRole] = useState<ProjectRole>('member')
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)
  const [pending, setPending] = useState<PendingInvitation[]>([])

  async function loadPending() {
    try {
      setPending(await api.pendingInvitations(project.id))
    } catch {
      setPending([])
    }
  }

  useEffect(() => {
    if (canManage) void loadPending()
    else setPending([])
  }, [canManage, project.id])

  useEffect(() => {
    if (!available.some((member) => member.id === selectedUser)) {
      setSelectedUser(available[0]?.id ?? '')
    }
  }, [available, selectedUser])

  async function addMember() {
    if (!selectedUser || adding) return
    setAdding(true)
    const ok = await actions.addProjectMember(project.id, selectedUser, selectedRole)
    setAdding(false)
    if (ok) {
      notify(`${memberById(data, selectedUser)?.name ?? 'La persona'} se unió a ${project.name}`)
      setSelectedRole('member')
    }
  }

  async function updateRole(userId: string, role: ProjectRole) {
    if (await actions.updateProjectMember(project.id, userId, role)) {
      notify(`${memberById(data, userId)?.name ?? 'La persona'} ahora es ${ROLE_LABEL[role].toLowerCase()}`)
    }
  }

  async function removeMember(userId: string) {
    const name = memberById(data, userId)?.name ?? 'La persona'
    if (await actions.removeProjectMember(project.id, userId)) {
      notify(`${name} salió de ${project.name}`)
      setConfirmRemove(null)
    }
  }

  async function invite() {
    if (!inviteEmail.trim() || inviting) return
    setInviting(true)
    try {
      const response = await api.inviteByEmail(project.id, inviteEmail.trim(), 'member')
      setInviteLink(response.link)
      setInviteEmail('')
      notify('Invitación creada')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo invitar')
    } finally {
      setInviting(false)
    }
    await loadPending()
  }

  async function revokeInvitation(invitation: PendingInvitation) {
    try {
      await api.revokeInvitation(invitation.id)
      setPending((current) => current.filter((item) => item.id !== invitation.id))
      notify('Invitación revocada')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo revocar la invitación')
    }
  }

  return (
    <Modal
      title={`Equipo de ${project.name}`}
      description="Managers y miembros editan; comentaristas comentan; lectores solo consultan."
      onClose={onClose}
      width={580}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <div className="members">
        <div className="members__count">
          <Users size={14} strokeWidth={1.8} aria-hidden="true" />
          {project.members.length} {project.members.length === 1 ? 'persona' : 'personas'} en el proyecto
        </div>

        <div className="members__list">
          {project.members.map((membership) => {
            const member = memberById(data, membership.userId)
            if (!member) return null
            const isLead = project.leadId === membership.userId
            const confirming = confirmRemove === membership.userId
            return (
              <div className="member-row" key={membership.userId}>
                <Avatar member={member} size="md" />
                <span className="member-row__identity">
                  <span className="member-row__name">
                    {member.name}
                    {isLead && <span className="member-row__lead">Responsable</span>}
                  </span>
                  <span className="member-row__role">{member.role}</span>
                  <span className="member-row__email">{member.email ?? 'Sin correo'}</span>
                  {member.supportAgent && <span className="member-row__agent"><ShieldCheck size={10} strokeWidth={1.8} /> Agente de soporte</span>}
                </span>

                {confirming ? (
                  <span className="member-row__confirm">
                    <span>¿Quitar?</span>
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setConfirmRemove(null)}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void removeMember(membership.userId)}
                    >
                      Quitar
                    </button>
                  </span>
                ) : (
                  <>
                    {canManage ? (
                      <SelectMenu
                        ariaLabel={`Rol de ${member.name}`}
                        value={membership.role}
                        options={[
                          { value: 'manager', label: 'Manager' },
                          { value: 'member', label: 'Miembro' },
                          { value: 'commenter', label: 'Comentarista' },
                          { value: 'viewer', label: 'Lector' },
                        ]}
                        onChange={(role) => void updateRole(membership.userId, role)}
                      />
                    ) : (
                      <span className={`role-badge role-badge--${membership.role}`}>
                        {ROLE_LABEL[membership.role]}
                      </span>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Quitar a ${member.name} del proyecto`}
                        title="Quitar del proyecto"
                        onClick={() => setConfirmRemove(membership.userId)}
                      >
                        <Trash2 size={15} strokeWidth={1.8} />
                      </button>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </div>

        {canManage && (
          <div className="members__add">
            <div className="members__add-head">
              <h3>Añadir al proyecto</h3>
              <span>Personas del espacio Estudio Norte</span>
            </div>
            {available.length > 0 ? (
              <>
                <div className="members__add-row">
                  <SelectMenu
                    ariaLabel="Persona para añadir"
                    value={selectedUser}
                    options={available.map((member) => ({
                      value: member.id,
                      label: member.name,
                      icon: <Avatar member={member} size="xs" />,
                    }))}
                    onChange={setSelectedUser}
                  />
                  <SelectMenu
                    ariaLabel="Rol inicial"
                    value={selectedRole}
                    options={[
                      { value: 'member', label: 'Miembro' },
                      { value: 'manager', label: 'Manager' },
                    ]}
                    onChange={setSelectedRole}
                  />
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={adding || !selectedUser}
                    onClick={() => void addMember()}
                  >
                    <Plus size={14} strokeWidth={2} aria-hidden="true" />
                    {adding ? 'Añadiendo…' : 'Añadir'}
                  </button>
                </div>
                <p className="members__hint">Solo aparecen personas del espacio que todavía no están en el proyecto.</p>
              </>
            ) : (
              <p className="members__hint">Todo el espacio ya forma parte de este proyecto.</p>
            )}
          </div>
        )}

        {!canManage && (
          <p className="members__hint">
            Solo un manager del proyecto puede añadir personas o cambiar roles.
          </p>
        )}

        {canManage && (
          <div className="members__invite">
            <div className="members__add-head">
              <h3>Invitar por correo</h3>
              <span>Se unirá al espacio y al proyecto</span>
            </div>
            <div className="members__add-row">
              <input
                className="input"
                type="email"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="persona@correo.mx"
                aria-label="Correo para invitar"
              />
              <button
                type="button"
                className="btn btn--secondary"
                disabled={inviting || !inviteEmail.trim()}
                onClick={() => void invite()}
              >
                {inviting ? 'Creando…' : 'Invitar'}
              </button>
            </div>
            {inviteLink && (
              <p className="members__hint">
                Enlace de invitación: <a className="link-inline" href={inviteLink}>{inviteLink}</a>
              </p>
            )}
          </div>
        )}

        {canManage && (
          <div className="members__invite">
            <div className="members__add-head">
              <h3>Invitaciones pendientes</h3>
              <span>{pending.length} {pending.length === 1 ? 'invitación' : 'invitaciones'}</span>
            </div>
            {pending.length === 0 ? (
              <p className="members__hint">No hay invitaciones pendientes.</p>
            ) : (
              <div className="pending-list">
                {pending.map((invitation) => (
                  <div className="pending-row" key={invitation.id}>
                    <span className="pending-row__identity">
                      <span className="pending-row__email">{invitation.email}</span>
                      <span className="pending-row__meta">
                        {ROLE_LABEL[invitation.role]} · vence {formatDay(invitation.expiresAt)}
                        {invitation.expired ? ' · vencida' : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Revocar invitación de ${invitation.email}`}
                      title="Revocar invitación"
                      onClick={() => void revokeInvitation(invitation)}
                    >
                      <Trash2 size={15} strokeWidth={1.8} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
