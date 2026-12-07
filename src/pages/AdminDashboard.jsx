import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import SidebarBanner from '../components/SidebarBanner'
import StatCard from '../components/StatCard'
import useAdminDashboardData from '../hooks/useAdminDashboardData'

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function AdminDashboard() {
  const {
    loading,
    error,
    blockErrors,
    absencesInActivePeriod,
    observationsInActivePeriod,
    kpis,
    performanceList,
    nextDeadline,
    openPeriodsSummary,
    upcomingEvents,
    criticalNotifications,
  } = useAdminDashboardData()

  if (loading) {
    return (
      <div className="loading" role="status">
        <div className="spinner" aria-hidden="true" />
        Cargando panel de administrador...
      </div>
    )
  }

  const hasActivePeriod = kpis.currentAcademicYear !== '-'

  return (
    <div className="fade-in dashboard-home">
      <h1>Inicio</h1>
      <Alert type="error" message={error} />

      <section className="card card--static">
        <h2>Seguimiento del período</h2>
        <Alert type="error" message={blockErrors.periods} />
        {!blockErrors.periods && (
          <p>{hasActivePeriod ? `${kpis.currentAcademicYear} · ${kpis.currentAcademicPeriodLabel}` : 'No hay un período vigente.'}</p>
        )}
        {nextDeadline && <p><strong>Cierre de notas:</strong> {nextDeadline.label} · {formatDate(nextDeadline.grading_deadline)}</p>}
        <ul className="dashboard-list">
          <li>
            <Link className="u-link" to="/absences">Faltas de asistencia</Link>
            <Alert type="error" message={blockErrors.absences} />
            {hasActivePeriod && !blockErrors.absences && <span className="dashboard-list__meta">{absencesInActivePeriod.length} en este período</span>}
          </li>
          <li>
            <Link className="u-link" to="/observer">Observador</Link>
            <Alert type="error" message={blockErrors.observations} />
            {hasActivePeriod && !blockErrors.observations && <span className="dashboard-list__meta">{observationsInActivePeriod.length} en este período</span>}
          </li>
        </ul>
        <div className="dashboard-actions">
          <Link className="btn primary" to="/subjects">Gestionar materias</Link>
          <Link className="u-link" to="/admin/academic-settings">Configuración académica</Link>
        </div>
      </section>

      {!blockErrors.notifications && criticalNotifications.length > 0 && (
        <section className="card card--static">
          <h2>Notificaciones sin leer</h2>
          <p>{criticalNotifications[0].title || 'Notificación'}</p>
          <Link className="u-link" to="/notifications">Ver notificaciones ({kpis.unreadNotifications})</Link>
        </section>
      )}

      <details className="card card--static">
        <summary className="disclosure-label">Indicadores académicos</summary>
        <Alert type="error" message={blockErrors.subjects || blockErrors.performance} />
        {!blockErrors.subjects && (
          <div className="stats-grid">
            <StatCard label="Materias" value={kpis.subjectsCount} />
            <StatCard label="Inscripciones en materias" value={kpis.studentsCount} />
            <StatCard label="Docentes con materias" value={kpis.teachersCount} />
          </div>
        )}
        {!blockErrors.periods && <p><strong>Períodos abiertos:</strong> {openPeriodsSummary}</p>}
        {performanceList.length > 0 && (
          <>
            <h3>Promedio por materia</h3>
            <ul className="dashboard-list">
              {performanceList.map(({ subjectId, subjectName, avgGrade }) => (
                <li key={subjectId}>{subjectName} · {avgGrade.toFixed(2)}</li>
              ))}
            </ul>
          </>
        )}
      </details>

      {(upcomingEvents.length > 0 || blockErrors.calendar) && (
        <details className="card card--static">
          <summary className="disclosure-label">Próximos eventos</summary>
          <Alert type="error" message={blockErrors.calendar} />
          <ul className="dashboard-list">
            {upcomingEvents.map((event, index) => (
              <li key={`${event.id || event.title}-${index}`}>
                {event.title || 'Evento'} · {formatDate(event.start || event.start_time || event.date)}
              </li>
            ))}
          </ul>
          <Link className="u-link" to="/calendar">Ver calendario</Link>
        </details>
      )}
      {blockErrors.notifications && <Alert type="error" message={blockErrors.notifications} />}
      <SidebarBanner showEvents={false} />
    </div>
  )
}
