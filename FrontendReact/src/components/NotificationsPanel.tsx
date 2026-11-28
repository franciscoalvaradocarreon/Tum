import { Bell, CheckCheck } from 'lucide-react'
import { formatRelative } from '../lib/date'
import { useWorkspace } from '../store/store'
import { Modal, useToast } from './ui'

export function NotificationsPanel({
  onClose,
  onOpenIssue,
}: {
  onClose: () => void
  onOpenIssue: (key: string) => void
}) {
  const { data, actions } = useWorkspace()
  const notify = useToast()
  const unread = data.notifications.filter((notification) => !notification.readAt)

  return (
    <Modal
      title="Notificaciones"
      description={unread.length ? `${unread.length} sin leer` : 'Estás al día'}
      onClose={onClose}
      width={520}
      footer={
        <>
          {unread.length > 0 && (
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
          <span className="modal__footer-spacer" />
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cerrar
          </button>
        </>
      }
    >
      {data.notifications.length === 0 ? (
        <div className="notifications-empty">
          <Bell size={18} strokeWidth={1.6} aria-hidden="true" />
          <p>No hay notificaciones todavía.</p>
        </div>
      ) : (
        <div className="notifications">
          {data.notifications.map((notification) => (
            <button
              type="button"
              className={`notification ${notification.readAt ? '' : 'notification--unread'}`}
              key={notification.id}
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
          ))}
        </div>
      )}
    </Modal>
  )
}
