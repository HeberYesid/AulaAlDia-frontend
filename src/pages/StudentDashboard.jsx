import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CalendarDays, ChevronRight, CircleAlert, CircleCheck, FileText, RotateCw, UsersRound } from 'lucide-react'
import { api } from '../api/axios'
import WelcomePanel from '../components/WelcomePanel'
import SidebarBanner from '../components/SidebarBanner'
import TourWelcomeBanner from '../components/TourWelcomeBanner'
import { useAuth } from '../state/AuthContext'
import { getApiErrorMessage } from '../utils/apiErrorMessage'
import { readDashboardDate } from '../utils/dashboardDate'
import './StudentDashboard.css'

const dateFormat = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
const gradeFormat = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function StudentDashboard() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const pendingHeading = useRef(null)
  const dashboardGrid = useRef(null)
  const navigate = useNavigate()
  const { user, logout, activeTenantBranding } = useAuth()
  const showTutorNotice = user?.role === 'STUDENT' && !user.tutor_email

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get('/api/v1/courses/student-dashboard/')
      setDashboard(response.data)
    } catch (err) {
      console.error('Error loading dashboard:', err)

      if (err.response?.status === 401) {
        logout()
        navigate('/login', {
          replace: true,
          state: { message: 'Tu sesión expiró. Inicia sesión nuevamente.' },
        })
        return
      }

      if (err.message === 'Network Error') {
        setError('Revisa tu conexión a internet y vuelve a intentar.')
        return
      }

      if (err.response?.status >= 500) {
        setError('No pudimos mostrar tus materias y ejercicios aquí. También puedes consultarlos en Mis materias.')
        return
      }

      setError(getApiErrorMessage(err, {
        action: 'cargar tu panel académico',
        fallback: 'No pudimos cargar tus materias y actividades. Inténtalo en unos minutos.',
      }))
    } finally {
      setLoading(false)
    }
  }, [logout, navigate])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard, user])

  const hasDashboard = !loading && !error && Boolean(dashboard)
  useLayoutEffect(() => {
    const grid = dashboardGrid.current
    if (!hasDashboard || !grid || !globalThis.ResizeObserver) return

    const [pending, notifications] = grid.children
    const alignColumns = () => {
      const difference = pending.getBoundingClientRect().height - notifications.getBoundingClientRect().height
      grid.style.setProperty('--panel-first-row-difference', `${difference}px`)
    }

    alignColumns()
    const observer = new ResizeObserver(alignColumns)
    observer.observe(pending)
    observer.observe(notifications)
    return () => observer.disconnect()
  }, [hasDashboard])

  const masthead = (
    <div className="student-dashboard__masthead">
      <p className="student-dashboard__institution">{activeTenantBranding?.displayName || 'AulaAlDía'}</p>
      <SidebarBanner schoolNotices onSeeExercises={hasDashboard ? () => pendingHeading.current.focus() : undefined} />
    </div>
  )

  if (loading) {
    return (
      <div className="student-dashboard">
        <header className="student-dashboard__header student-dashboard__header--status">{masthead}</header>
        <div className="student-dashboard__state loading" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Cargando tu panel académico…</span>
        </div>
      </div>
    )
  }

  if (error || !dashboard) {
    return (
      <div className="student-dashboard">
        <header className="student-dashboard__header student-dashboard__header--status">{masthead}</header>
        <section className="student-dashboard__state student-dashboard__state--error" aria-labelledby="student-dashboard-error">
          <CircleAlert size={26} aria-hidden="true" />
          <h1 id="student-dashboard-error">No se pudo cargar tu panel</h1>
          {error && <p role="alert">{error}</p>}
          <button type="button" className="btn student-dashboard__retry" onClick={loadDashboard}>
            <RotateCw size={17} aria-hidden="true" /> Volver a intentar
          </button>
          <Link className="student-dashboard__section-link" to="/my-subjects">Ir a Mis materias <ChevronRight size={15} aria-hidden="true" /></Link>
        </section>
      </div>
    )
  }

  const { summary, subjects_progress, pending_exercises, recent_results } = dashboard
  const firstName = user?.first_name || user?.email?.split('@')[0]
  const totalPending = summary?.total_pending ?? pending_exercises.length
  const today = new Date()
  const currentYear = today.getFullYear()
  const pendingByDate = pending_exercises
    .map((exercise) => ({ exercise, date: readDashboardDate(exercise.deadline, currentYear) }))
    .sort((first, second) => first.date.order - second.date.order)
  const firstPending = pendingByDate[0]
  // El servidor entrega hasta diez ejercicios; un plazo omitido podría ser anterior.
  const canIdentifyFirstDeadline = totalPending === pendingByDate.length
    && Number.isFinite(firstPending?.date.order)
    && pendingByDate.every(({ exercise, date }) => !exercise.deadline || Number.isFinite(date.order))
  const firstDeadlineId = canIdentifyFirstDeadline ? firstPending.exercise.id : null

  return (
    <div className="student-dashboard">
      <header className="student-dashboard__header">
        {masthead}
        <div className="student-dashboard__heading">
          <h1>{firstName ? `Hola, ${firstName}.` : 'Panel académico'}</h1>
          <p className="student-dashboard__today"><CalendarDays size={17} aria-hidden="true" />{dateFormat.format(today)}</p>
        </div>
      </header>

      <TourWelcomeBanner />
      {showTutorNotice && (
        <aside className="student-dashboard__notice" aria-label="Acudiente">
          <UsersRound size={18} aria-hidden="true" />
          <p>Tu cuenta aún no tiene un acudiente. <Link to="/profile#tutor-invite-section">Vincula a tu acudiente desde el perfil.</Link></p>
        </aside>
      )}

      <div className="student-dashboard__grid" ref={dashboardGrid}>
        <section className={`student-dashboard__section${pendingByDate.length ? ' student-dashboard__section--pending' : ''}`} aria-labelledby="student-pending">
          <div className="student-dashboard__section-head">
            <h2 ref={pendingHeading} id="student-pending" className="student-dashboard__pending-heading" tabIndex={-1}>
              <span className="student-dashboard__pending-mark" aria-hidden="true"><BookOpen size={21} /></span>
              Ejercicios pendientes
            </h2>
            {totalPending > 0 && <span className="student-dashboard__count" aria-label={`${totalPending} en total`}>{totalPending}</span>}
          </div>
          {pendingByDate.length === 0 ? (
            <div className="student-dashboard__empty">
              <CircleCheck size={20} aria-hidden="true" />
              <div><strong>Estás al día</strong><p>No tienes ejercicios pendientes.</p></div>
            </div>
          ) : (
            <ul className="student-dashboard__list">
              {pendingByDate.map(({ exercise, date }) => (
                <li key={exercise.id}>
                  <Link className={`student-dashboard__row student-dashboard__exercise${exercise.id === firstDeadlineId ? ' student-dashboard__exercise--first' : ''}`} to={`/subjects/${exercise.subject_id}/exercises/${exercise.id}`}>
                    <span className="student-dashboard__row-copy">
                      <strong>{exercise.name}</strong>
                      <span className="student-dashboard__meta">{exercise.subject_name}{exercise.subject_code && ` · ${exercise.subject_code}`}</span>
                    </span>
                    <span className={`student-dashboard__deadline${exercise.deadline ? ' student-dashboard__deadline--dated' : ''}`}>
                      <span>{exercise.deadline ? <><span className="sr-only">Entrega: </span>{date.label}</> : 'Sin fecha límite'}</span>
                      {exercise.id === firstDeadlineId && (
                        <>
                          <span className="student-dashboard__first-deadline">Vence primero</span>
                          <span className="student-dashboard__exercise-action">
                            Ver ejercicio <ChevronRight size={17} aria-hidden="true" />
                          </span>
                        </>
                      )}
                    </span>
                    {exercise.id !== firstDeadlineId && (
                      <ChevronRight className="student-dashboard__chevron" size={17} aria-hidden="true" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {totalPending > pending_exercises.length && (
            <p className="student-dashboard__section-note">Se muestran {pending_exercises.length} de {totalPending}. Consulta los demás en cada materia.</p>
          )}
        </section>

        <WelcomePanel compact />

        <section className="student-dashboard__section student-dashboard__section--results" aria-labelledby="student-results">
          <div className="student-dashboard__section-head">
            <h2 id="student-results">Últimos resultados</h2>
            {recent_results.length > 0 && (
              <Link className="student-dashboard__section-link" to="/my">Ver todos<span className="sr-only"> los resultados</span> <ChevronRight size={15} aria-hidden="true" /></Link>
            )}
          </div>
          {recent_results.length === 0 ? (
            <div className="student-dashboard__empty">
              <FileText size={20} aria-hidden="true" />
              <div><strong>No tienes resultados aún</strong><p>Aquí verás tus entregas y calificaciones más recientes.</p></div>
            </div>
          ) : (
            <ul className="student-dashboard__list">
              {recent_results.map((result) => {
                const hasGrade = result.status !== 'SUBMITTED' && result.score != null
                return (
                  <li key={result.id} className="student-dashboard__row student-dashboard__result">
                    <span className="student-dashboard__icon"><FileText size={18} aria-hidden="true" /></span>
                    <div className="student-dashboard__row-copy">
                      <strong>{result.exercise_name}</strong>
                      <p className="student-dashboard__meta">
                        {result.subject_name}
                        {result.created_at && (
                          <>
                            <span className="student-dashboard__result-date-separator" aria-hidden="true"> · </span>
                            <span className="student-dashboard__result-date">{readDashboardDate(result.created_at, currentYear).label}</span>
                          </>
                        )}
                      </p>
                      {result.comment && <p className="student-dashboard__comment">{result.comment}</p>}
                    </div>
                    <span className={`student-dashboard__grade${hasGrade ? ' student-dashboard__grade--scored' : ''}`}>
                      {hasGrade ? `Nota ${gradeFormat.format(result.score)}` : result.status === 'SUBMITTED'
                        ? <>Entregado <span className="student-dashboard__grade-note">Sin calificar</span></>
                        : 'Pendiente'}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="student-dashboard__section student-dashboard__section--subjects" aria-labelledby="student-subjects">
          <div className="student-dashboard__section-head">
            <h2 id="student-subjects">Mis materias</h2>
            <Link className="student-dashboard__section-link" to="/my-subjects">Ver materias <ChevronRight size={15} aria-hidden="true" /></Link>
          </div>
          {subjects_progress.length === 0 ? (
            <div className="student-dashboard__empty">
              <BookOpen size={20} aria-hidden="true" />
              <div><strong>Aún no tienes materias</strong><p>Las verás aquí cuando tu colegio te inscriba.</p></div>
            </div>
          ) : (
            <ul className="student-dashboard__list">
              {subjects_progress.map((subject) => (
                <li key={subject.subject_id}>
                  <Link className="student-dashboard__row" to={`/subjects/${subject.subject_id}`}>
                    <span className="student-dashboard__icon"><BookOpen size={18} aria-hidden="true" /></span>
                    <span className="student-dashboard__row-copy">
                      <strong>{subject.subject_name}</strong>
                      <span className="student-dashboard__meta">
                        {subject.subject_code}
                        {subject.subject_code && subject.total_absences > 0 ? ' · ' : ''}
                        {subject.total_absences > 0 && (
                          <>{subject.total_absences} {subject.total_absences === 1 ? 'falta' : 'faltas'}{subject.unjustified_absences > 0 && ` (${subject.unjustified_absences} sin justificar)`}</>
                        )}
                      </span>
                    </span>
                    <ChevronRight className="student-dashboard__chevron" size={17} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
