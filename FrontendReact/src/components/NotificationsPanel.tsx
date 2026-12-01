import { Archive, Bell, CheckCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatRelative } from '../lib/date'
import { useWorkspace } from '../store/store'
import { Modal, useToast } from './ui'

const PAGE_SIZE = 8

export function NotificationsPanel({
  onClose,
  onOpenIssue,
}: {
  onClose: () => void
  onOpenIssue: (key: string) => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const [tab, setTab] = useState<'inbox' | 'archived'>('inbox')
  const [page, setPage] = useState(0)

  useEffect(() => {
    setPage(0)
  }, [tab])

  const inbox = data.notifications.filter((notification) => !notification.archivedAt)
  const archived = data.notifications.filter((notification) => notification.archivedAt)
  const unread = inbox.filter((notification) => !notification.readAt)
  const visible = tab === 'inbox' ? inbox : archived
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages - 1)
  const pageItems = visible.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE)

  async function archive(id: string) {
    if (await actions.archiveNotification(id)) notify('Notificación archivada')
  }

  async function archiveAll() {
    if (await actions.archiveAllNotifications()) notify('Bandeja archivada')
  }

  return (
    <Modal
      title="Notificaciones"
      description={unread.length ? `${unread.length} sin leer` : 'Estás al día'}
      onClose={onClose}
      width={540}
      footer={
        <>
          {tab === 'inbox' && unread.length > 0 && (
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => {
                void actions.readAllNotifications().then((ok) => {
                  if (ok) notify('Notificaciones marcadas como leídas')
                })
              }}
            >
              <CheckCheck size={14} strokeWidth={1.9} />
              Marcar todas
            </button>
          )}
          {tab === 'inbox' && inbox.length > 0 && (
            <button type="button" className="btn btn--quiet" onClick={() => void archiveAll()}>
              <Archive size={14} strokeWidth={1.9} />
              Archivar bandeja
            </button>
          )}
          <span className="modal__footer-spacer" />
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cerrar
          </button>
        </>
      }
    >
      <div className="notification-tabs" role="tablist" aria-label="Notificaciones">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'inbox'}
          className={tab === 'inbox' ? 'active' : ''}
          onClick={() => setTab('inbox')}
        >
          Bandeja <span className="count">{inbox.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'archived'}
          className={tab === 'archived' ? 'active' : ''}
          onClick={() => setTab('archived')}
        >
          Archivadas <span className="count">{archived.length}</span>
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="notifications-empty">
          <Bell size={18} strokeWidth={1.6} aria-hidden="true" />
          <p>{tab === 'inbox' ? 'No hay notificaciones pendientes.' : 'No hay notificaciones archivadas.'}</p>
        </div>
      ) : (
        <>
          <div className="notifications">
            {pageItems.map((notification) => (
              <div className={`notification ${notification.readAt ? '' : 'notification--unread'}`} key={notification.id}>
                <button
                  type="button"
                  className="notification__main"
                  onClick={() => {
                    void actions.readNotification(notification.id)
                    if (notification.issueKey) {
                      onOpenIssue(notification.issueKey)
                      onClose()
                    }
                  }}
                >
                  {!notification.readAt && <span className="notification__dot" aria-hidden="true" />}
                  <span className="notification__text">{notification.message}</span>
                  <span className="notification__time">{formatRelative(notification.createdAt)}</span>
                </button>
                {!notification.archivedAt && (
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm notification__archive"
                    aria-label="Archivar notificación"
                    title="Archivar"
                    onClick={() => void archive(notification.id)}
                  >
                    <Archive size={13} strokeWidth={1.9} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="notification-pager">
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                disabled={currentPage === 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
              >
                <ChevronLeft size={13} strokeWidth={2} />
                Anterior
              </button>
              <span>{currentPage + 1} de {totalPages}</span>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                disabled={currentPage >= totalPages - 1}
                onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))}
              >
                Siguiente
                <ChevronRight size={13} strokeWidth={2} />
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}
