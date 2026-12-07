import { useState } from 'react'
import { Link } from 'react-router-dom'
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

export default function SidebarBanner({ showEvents = true }) {
  const [events, setEvents] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  async function loadData() {
    setLoading(true)
    setError(false)

    try {
      const [eventsRes, annRes] = await Promise.all([
        showEvents ? api.get('/api/v1/courses/calendar/all_events/') : null,
        api.get('/api/v1/courses/announcements/')
      ])

      const allEvents = unwrapListData(eventsRes?.data)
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
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <details className="card card--static" onToggle={(event) => {
      if (event.target === event.currentTarget && event.currentTarget.open && !loading) void loadData()
    }}>
      <summary className="disclosure-label">{showEvents ? 'Comunicados y próximos eventos' : 'Comunicados institucionales'}</summary>
      {loading ? <p role="status">Cargando comunicados…</p> : error ? (
        <p role="alert">No se pudieron cargar los comunicados. Cierra y vuelve a abrir la sección para reintentar.</p>
      ) : (
        <>
          {announcements.length === 0 ? <p>No hay comunicados vigentes.</p> : (
            <ul className="dashboard-list">
              {announcements.map((announcement, index) => (
                <li key={announcement.id || index}>
                  <details>
                    <summary className="disclosure-label">{announcement.title}</summary>
                    <div className="markdown-content" dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(announcement.content) }} />
                    <span className="dashboard-list__meta">{toDate(announcement.created_at)?.toLocaleDateString('es-CO')}</span>
                  </details>
                </li>
              ))}
            </ul>
          )}
          {showEvents && (
            <>
              <h2>Próximos eventos</h2>
              {events.length === 0 ? <p>No hay eventos próximos.</p> : (
                <ul className="dashboard-list">
                  {events.map((event, index) => (
                    <li key={event.id || index}>
                      <strong>{event.title || 'Evento institucional'}</strong>
                      <span className="dashboard-list__meta">
                        {formatDashboardDate(toDate(event.start || event.start_time || event.date), true)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="u-link" to="/calendar">Ver calendario</Link>
            </>
          )}
        </>
      )}
    </details>
  )
}
