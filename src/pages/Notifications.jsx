import { useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import {
  deleteAllCourseNotifications,
  deleteCourseNotification,
  listCourseNotifications,
  markAllCourseNotificationsRead,
  updateCourseNotificationReadState,
} from '../api/notifications'

const NOTIFICATION_TYPE_LABELS = {
  ENROLLMENT: 'Inscripción',
  RESULT_CREATED: 'Resultado',
  RESULT_UPDATED: 'Actualización',
  EXERCISE_CREATED: 'Ejercicio',
}

const NOTIFICATION_TYPE_CLASSNAMES = {
  ENROLLMENT: 'notifications-page__type-badge--enrollment',
  RESULT_CREATED: 'notifications-page__type-badge--result-created',
  RESULT_UPDATED: 'notifications-page__type-badge--result-updated',
  EXERCISE_CREATED: 'notifications-page__type-badge--exercise-created',
}

const getNotificationTypeLabel = (notificationType) => {
  return NOTIFICATION_TYPE_LABELS[notificationType] || 'General'
}

const getNotificationTypeBadgeClassName = (notificationType) => {
  return [
    'notifications-page__type-badge',
    NOTIFICATION_TYPE_CLASSNAMES[notificationType] || 'notifications-page__type-badge--general',
  ].join(' ')
}

export default function NotificationsPage() {
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [confirmDialog, setConfirmDialog] = useState(null)

  async function load() {
    setLoading(true)
    try {
      const nextItems = await listCourseNotifications()
      setItems(nextItems)
      
      // Contar las no leídas
      const unreadCount = nextItems.filter((n) => !n.is_read).length
      setUnread(unreadCount)
    } catch (err) {
      console.error('Error loading notifications:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function markAll() {
    try {
      await markAllCourseNotificationsRead()
      await load()
    } catch (err) {
      console.error('Error marking all as read:', err)
    }
  }

  async function toggleRead(item) {
    try {
      await updateCourseNotificationReadState(item.id, !item.is_read)
      await load()
    } catch (err) {
      console.error('Error toggling read status:', err)
    }
  }

  async function deleteNotification(id) {
    setConfirmDialog({
      title: 'Eliminar notificación',
      message: '¿Estás seguro de que quieres eliminar esta notificación?',
      onConfirm: async () => {
        setConfirmDialog(null)
        try {
          await deleteCourseNotification(id)
          await load()
        } catch (err) {
          console.error('Error deleting notification:', err)
        }
      },
    })
  }

  async function deleteAll() {
    setConfirmDialog({
      title: 'Eliminar todas las notificaciones',
      message: '¿Estás seguro de que quieres eliminar TODAS las notificaciones?',
      onConfirm: async () => {
        setConfirmDialog(null)
        try {
          await deleteAllCourseNotifications()
          await load()
        } catch (err) {
          console.error('Error deleting all notifications:', err)
        }
      },
    })
  }

  if (loading) {
    return (
      <div className="card">
        <div className="notifications-page__loading">
          <div className="spinner" role="status" aria-label="Cargando notificaciones..."></div>
          <p>Cargando notificaciones...</p>
        </div>
      </div>
    )
  }

  return (
    <>
    <div className="card notifications-page">
      <div className="notification-header notifications-page__header">
        <div>
          <h1 className="notifications-page__title">Mis notificaciones</h1>
          {unread > 0 && (
            <p className="notifications-page__subtitle">Tienes {unread} {unread === 1 ? 'notificación' : 'notificaciones'} sin leer</p>
          )}
        </div>
        <div className="notification-actions notifications-page__actions">
          {unread > 0 && (
            <button className="btn secondary" onClick={markAll}>
              Marcar todas como leídas
            </button>
          )}
          {items.length > 0 && (
            <details>
              <summary className="disclosure-label">Más acciones</summary>
              <button className="btn danger" onClick={deleteAll}>Eliminar todas</button>
            </details>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="notifications-page__empty-state">
          <p className="notifications-page__empty-message">No tienes notificaciones</p>
        </div>
      ) : (
        <ul className="dashboard-list">
          {items.map((notification) => (
            <li key={notification.id}>
              <details>
                <summary className="disclosure-label">{notification.title || 'Notificación'}</summary>
                <p className="record-details">{notification.message}</p>
                <span className={getNotificationTypeBadgeClassName(notification.notification_type)}>
                  {getNotificationTypeLabel(notification.notification_type)}
                </span>
                <div className="notifications-page__row-actions">
                  <button type="button" className="btn sm" onClick={() => toggleRead(notification)}>
                    {notification.is_read ? 'Marcar como no leída' : 'Marcar como leída'}
                  </button>
                  <button type="button" className="btn sm danger" onClick={() => deleteNotification(notification.id)} aria-label={`Eliminar notificación: ${notification.title || 'Sin título'}`}>
                    Eliminar
                  </button>
                </div>
              </details>
              <span className="dashboard-list__meta">
                {notification.is_read ? 'Leída' : 'Sin leer'}
                {notification.created_at && (
                  <> · <time dateTime={notification.created_at}>
                    {new Date(notification.created_at).toLocaleDateString('es-CO', {
                      day: 'numeric', month: 'short', year: 'numeric',
                    })}
                  </time></>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
    {confirmDialog && (
      <ConfirmDialog
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(null)}
      />
    )}
    </>
  )
}
