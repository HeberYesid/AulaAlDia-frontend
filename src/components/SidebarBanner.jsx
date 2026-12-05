import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, ChevronRight, Megaphone, X } from 'lucide-react'
import { api } from '../api/axios'
import { renderSafeMarkdown } from '../utils/markdown'
import { unwrapListData } from '../utils/pagination'
import { formatDashboardDate } from '../utils/dashboardDate'

function toDate(value) {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

export default function SidebarBanner({ onSeeExercises, schoolNotices = false }) {
  const [events, setEvents] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(false)
  const dialogRef = useRef(null)
  const dialogId = `news-${useId().replaceAll(':', '')}`
  const pressedOutside = useRef(false)

  const loadData = useCallback(async () => {
    setLoading(true)

    try {
      const [eventsRes, annRes] = await Promise.all([
        api.get('/api/v1/courses/calendar/all_events/'),
        api.get('/api/v1/courses/announcements/')
      ])

      const allEvents = unwrapListData(eventsRes.data)
      const allAnnouncements = unwrapListData(annRes.data)

      const now = new Date()

      // Filtrar solo eventos futuros y tomar los 4 más próximos
      const upcomingEvents = allEvents
        .filter((event) => {
          const startValue = event.start || event.start_time || event.date
          const startDate = toDate(startValue)
          return startDate && startDate >= now
        })
        .sort((a, b) => {
          const first = toDate(a.start || a.start_time || a.date)?.getTime() || 0
          const second = toDate(b.start || b.start_time || b.date)?.getTime() || 0
          return first - second
        })
        .slice(0, 4)

      setEvents(upcomingEvents)
      setAnnouncements(allAnnouncements.filter(a => a.is_active).slice(0, 5))
    } catch (err) {
      console.error('Error loading sidebar data:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  function openDialog(event) {
    const dialog = dialogRef.current
    // Some browsers do not focus buttons on click; keep the native return target consistent.
    event.currentTarget.focus()
    dialog.showModal()
    loadData()
  }

  function isOutsideDialog(event) {
    const { currentTarget: dialog, target, clientX, clientY } = event
    if ('closedBy' in dialog || target !== dialog) return false
    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    return clientX < left || clientX > right || clientY < top || clientY > bottom
  }

  return (
    <>
      <button
        type="button"
        className="sidebar-banner-toggle"
        onClick={openDialog}
        aria-label={schoolNotices ? 'Abrir avisos escolares' : 'Abrir Novedades'}
        aria-haspopup="dialog"
        aria-controls={dialogId}
      >
        <Megaphone size={17} aria-hidden="true" />
        <span>{schoolNotices ? <>Avisos<span className="sidebar-banner-toggle__scope"> escolares</span></> : 'Novedades'}</span>
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        className={`sidebar-banner${schoolNotices ? ' sidebar-banner--school' : ''}`}
        aria-labelledby={`${dialogId}-title`}
        closedby="any"
        onPointerDown={(event) => { pressedOutside.current = isOutsideDialog(event) }}
        onPointerUp={(event) => {
          if (pressedOutside.current && isOutsideDialog(event)) dialogRef.current.close()
          pressedOutside.current = false
        }}
      >
        <header className="sidebar-banner__header">
          <h1 id={`${dialogId}-title`}>{schoolNotices ? 'Avisos escolares' : 'Centro de novedades'}</h1>
          <form method="dialog">
            <button className="sidebar-banner__close" aria-label="Cerrar panel">
              <X size={20} aria-hidden="true" />
            </button>
          </form>
        </header>

        <div className="sidebar-banner__section">
          <h2 className="sidebar-banner__section-title">
            <Megaphone size={18} aria-hidden="true" /> Anuncios generales
          </h2>
          {loading ? (
            <div className="sidebar-banner__empty" role="status">Cargando anuncios…</div>
          ) : announcements.length === 0 ? (
            <div className="sidebar-banner__empty">No hay anuncios generales en este momento.</div>
          ) : (
            announcements.map((announcement, idx) => {
              const createdAt = toDate(announcement.created_at)
              return (
                <div key={announcement.id || idx} className="sidebar-banner__announcement">
                  <strong>{announcement.title}</strong>
                  <div
                    className="sidebar-banner__announcement-copy markdown-content"
                    dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(announcement.content) || '<p></p>' }}
                  />
                  {createdAt && (
                    <p className="sidebar-banner__announcement-meta">Publicado el <time dateTime={createdAt.toISOString()}>{formatDashboardDate(createdAt)}</time></p>
                  )}
                </div>
              )
            })
          )}
        </div>

        <div className="sidebar-banner__section">
          <h2 className="sidebar-banner__section-title">
            <CalendarDays size={18} aria-hidden="true" /> Próximos eventos
          </h2>
          
          {loading ? (
            <div className="sidebar-banner__empty" role="status">Cargando eventos…</div>
          ) : events.length === 0 ? (
            <div className="sidebar-banner__empty">No hay eventos próximos agendados.</div>
          ) : (
            <div className="sidebar-banner__events-list">
              {events.map((event, idx) => {
                const startDate = toDate(event.start || event.start_time || event.date)
                return (
                  <div key={event.id || idx} className="sidebar-banner__event">
                    <div className="sidebar-banner__event-title">
                      {event.title || 'Evento Institucional'}
                    </div>
                    <div className="sidebar-banner__event-date">
                      {startDate ? <time dateTime={startDate.toISOString()}>{formatDashboardDate(startDate, true)}</time> : 'Fecha por definir'}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {onSeeExercises && (
          <button className="sidebar-banner__exercises" type="button" onClick={() => {
            dialogRef.current.close()
            onSeeExercises()
          }}>
            Volver a mis ejercicios <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </dialog>
    </>
  )
}
