import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Bell, BookOpenCheck, ChartNoAxesColumnIncreasing, ClipboardList, Clock, MapPin, MessageSquare, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../state/AuthContext'
import { listCourseNotifications } from '../api/notifications'

const ROLE_LABEL = {
  STUDENT: 'Estudiante',
  TEACHER: 'Profesor',
  ADMIN: 'Administrador',
  TUTOR: 'Acudiente',
}

const NOTIF_TYPE_ICON = {
  ENROLLMENT_CREATED: BookOpenCheck,
  RESULTS_UPDATED: ChartNoAxesColumnIncreasing,
  RESULT_CREATED: ChartNoAxesColumnIncreasing,
  EXERCISE_CREATED: ClipboardList,
  REPORT_READY: ClipboardList,
  NEW_MESSAGE: MessageSquare,
}

const DASHBOARD_NOTIFICATIONS_POLL_INTERVAL_MS = 60000

function formatDateTime(isoString, compact) {
  if (!isoString) return null
  const d = new Date(isoString)
  const date = d.toLocaleDateString('es-CO', {
    weekday: compact ? undefined : 'long',
    year: 'numeric',
    month: compact ? '2-digit' : 'long',
    day: compact ? '2-digit' : 'numeric',
  })
  const time = d.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: compact ? 'h23' : undefined,
  })
  return compact ? `${date} · ${time}` : `${date} a las ${time}`
}

function timeAgo(isoString) {
  const diff = Math.floor((Date.now() - new Date(isoString)) / 1000)
  if (diff < 60) return 'Hace un momento'
  if (diff < 3600) return `Hace ${Math.floor(diff / 60)} min`
  if (diff < 86400) return `Hace ${Math.floor(diff / 3600)} h`
  return `Hace ${Math.floor(diff / 86400)} d`
}

export default function WelcomePanel({ compact = false }) {
  const { user, lastLoginAt, lastLoginIp } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const requestInFlightRef = useRef(false)

  const loadNotifications = useCallback(async () => {
    if (requestInFlightRef.current) return
    requestInFlightRef.current = true

    try {
      const items = await listCourseNotifications({ limit: 5 })
      setNotifications(items.slice(0, 5))
      setUnreadCount(items.filter((notification) => !notification.is_read).length)
    } catch {
      // keep silent to avoid noisy UX in dashboard
    } finally {
      requestInFlightRef.current = false
    }
  }, [])

  useEffect(() => {
    const refreshNotifications = () => {
      if (document.visibilityState !== 'visible') return
      void loadNotifications()
    }

    refreshNotifications()

    const intervalId = window.setInterval(
      refreshNotifications,
      DASHBOARD_NOTIFICATIONS_POLL_INTERVAL_MS,
    )
    const handleFocus = () => refreshNotifications()
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshNotifications()
      }
    }

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [loadNotifications])

  const firstName = user?.first_name || user?.email?.split('@')[0] || 'Usuario'
  const roleLabel = ROLE_LABEL[user?.role] || user?.role
  const formattedLastLogin = formatDateTime(lastLoginAt, compact)

  const LastLoginContainer = compact ? 'aside' : 'div'
  const lastLogin = (
    <LastLoginContainer className="welcome-panel__last-login" aria-label={compact ? 'Actividad de la cuenta' : undefined}>
      <div className="welcome-panel__last-login-item">
        <Clock size={15} aria-hidden="true" className="welcome-panel__meta-icon" />
        {formattedLastLogin ? (
          <span>Último acceso: <strong>{formattedLastLogin}</strong></span>
        ) : (
          <span>Esta es tu primera sesión en AulaAlDía.</span>
        )}
      </div>
      {lastLoginIp && (
        <div className="welcome-panel__last-login-item">
          <MapPin size={15} aria-hidden="true" className="welcome-panel__meta-icon" />
          <span>Desde IP: <strong>{lastLoginIp}</strong></span>
        </div>
      )}
    </LastLoginContainer>
  )

  return (
    <section className={compact ? 'student-dashboard__section student-dashboard__section--notifications' : 'welcome-panel'} aria-labelledby="dashboard-notifications">
      {!compact && (
        <>
          <div className="welcome-panel__greeting">
            <div className="welcome-panel__greeting-text">
              <h2 className="welcome-panel__title">¡Bienvenido, {firstName}!</h2>
              <span className="welcome-panel__role-badge">{roleLabel}</span>
            </div>
            <time className="welcome-panel__date" dateTime={new Date().toISOString()}>
              {new Date().toLocaleDateString('es-CO', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </time>
          </div>
          {lastLogin}
        </>
      )}

      <div className="welcome-panel__notifs">
        <div className={compact ? 'student-dashboard__section-head' : 'welcome-panel__notifs-header'}>
          <div className="welcome-panel__notifs-title">
            <h2 id="dashboard-notifications">{compact ? 'Mis notificaciones' : 'Notificaciones'}</h2>
            {!compact && unreadCount > 0 && (
              <span className="welcome-panel__unread-badge">{unreadCount}<span className="sr-only"> sin leer</span></span>
            )}
          </div>
          <Link to="/notifications" className={compact ? 'student-dashboard__section-link' : 'welcome-panel__see-all'}>
            Ver todas<span className="sr-only"> las notificaciones</span> <ChevronRight size={15} aria-hidden="true" />
          </Link>
        </div>

        {notifications.length === 0 ? (
          <div className="welcome-panel__notifs-empty">
            <CheckCircle2 size={18} aria-hidden="true" className="welcome-panel__empty-icon" />
            <span>No tienes notificaciones recientes</span>
          </div>
        ) : (
          <ul className="welcome-panel__notifs-list">
            {notifications.map((notification) => {
              const Icon = NOTIF_TYPE_ICON[notification.notification_type || notification.type] ?? Bell
              const link = notification.link || notification.link_url
              const Row = link ? Link : 'div'
              return (
                <li key={notification.id} className={`welcome-panel__notif-item${notification.is_read ? '' : ' welcome-panel__notif-item--unread'}`}>
                  <Row to={link || undefined} className="welcome-panel__notif-link">
                    <Icon size={17} className="welcome-panel__notif-icon" aria-hidden="true" />
                    <div className="welcome-panel__notif-body">
                      {!notification.is_read && <span className="sr-only">Sin leer: </span>}
                      <span className="welcome-panel__notif-title">{notification.title}</span>
                      {notification.message && (
                        <span className="welcome-panel__notif-msg">{notification.message}</span>
                      )}
                    </div>
                    <span className="welcome-panel__notif-time">
                      {compact && !notification.is_read && <span className="welcome-panel__notif-new" aria-hidden="true">Sin leer</span>}
                      {timeAgo(notification.created_at)}
                    </span>
                  </Row>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {compact && lastLogin}
    </section>
  )
}
