import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, BookOpen, CalendarDays, ChevronRight, CircleCheck, ClipboardList, FileText, UsersRound } from 'lucide-react'
import { api } from '../api/axios'
import WelcomePanel from '../components/WelcomePanel'
import SidebarBanner from '../components/SidebarBanner'
import { useAuth } from '../state/AuthContext'
import { getApiErrorMessage } from '../utils/apiErrorMessage'
import './StudentDashboard.css'

const dateFormat = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
const gradeFormat = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function StudentDashboard() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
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

  if (loading) {
    return (
      <div className="student-dashboard">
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
        <section className="student-dashboard__state">
          <h1>No se pudo cargar tu panel</h1>
          {error && <p role="alert">{error}</p>}
          <button type="button" className="btn secondary" onClick={loadDashboard}>Volver a intentar</button>
        </section>
      </div>
    )
  }

  const { summary, subjects_progress, pending_exercises, recent_results } = dashboard
  const firstName = user?.first_name || user?.email?.split('@')[0]
  const totalPending = summary?.total_pending ?? pending_exercises.length

  return (
    <div className="student-dashboard">
      <header className="student-dashboard__header">
        <div className="student-dashboard__masthead">
          <p className="student-dashboard__institution">{activeTenantBranding?.displayName || 'AulaAlDía'}</p>
          <SidebarBanner />
        </div>
        <div className="student-dashboard__heading">
          <h1>{firstName ? `Hola, ${firstName}.` : 'Panel académico'}</h1>
          <p className="student-dashboard__today"><CalendarDays size={17} aria-hidden="true" />{dateFormat.format(new Date())}</p>
        </div>
      </header>

      {showTutorNotice && (
        <aside className="student-dashboard__notice" aria-label="Acudiente">
          <UsersRound size={18} aria-hidden="true" />
          <p>Tu cuenta aún no tiene un acudiente. <Link to="/profile#tutor-invite-section">Vincula a tu acudiente desde el perfil.</Link></p>
        </aside>
      )}

      <div className="student-dashboard__grid">
        <section className="student-dashboard__section student-dashboard__section--pending" aria-labelledby="student-pending">
          <div className="student-dashboard__section-head">
            <h2 id="student-pending">Ejercicios pendientes</h2>
            <span className="student-dashboard__count" aria-label={`${totalPending} en total`}>{totalPending}</span>
          </div>
          {pending_exercises.length === 0 ? (
            <p className="student-dashboard__empty"><CircleCheck size={18} aria-hidden="true" /> ¡No tienes ejercicios pendientes!</p>
          ) : (
            <ul className="student-dashboard__list">
              {pending_exercises.map((exercise) => (
                <li key={exercise.id}>
                  <Link className="student-dashboard__row student-dashboard__exercise" to={`/subjects/${exercise.subject_id}/exercises/${exercise.id}`}>
                    <span className="student-dashboard__icon"><ClipboardList size={18} aria-hidden="true" /></span>
                    <span className="student-dashboard__row-copy">
                      <strong>{exercise.name}</strong>
                      <span className="student-dashboard__meta">{exercise.subject_name}{exercise.subject_code && ` · ${exercise.subject_code}`}</span>
                    </span>
                    <span className="student-dashboard__deadline">
                      {exercise.deadline ? <><span>Entrega</span> {exercise.deadline}</> : 'Sin fecha límite'}
                    </span>
                    <ChevronRight className="student-dashboard__chevron" size={17} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {totalPending > pending_exercises.length && (
            <p className="student-dashboard__section-note">Se muestran {pending_exercises.length} de {totalPending}. Consulta los demás en cada materia.</p>
          )}
        </section>

        <section className="student-dashboard__section" aria-labelledby="student-subjects">
          <div className="student-dashboard__section-head">
            <h2 id="student-subjects">Mis materias</h2>
            <Link className="student-dashboard__section-link" to="/my-subjects">Ver materias <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
          {subjects_progress.length === 0 ? (
            <p className="student-dashboard__empty"><BookOpen size={18} aria-hidden="true" /> No estás inscrito en ninguna materia</p>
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

        <section className="student-dashboard__section" aria-labelledby="student-results">
          <div className="student-dashboard__section-head">
            <h2 id="student-results">Últimos resultados</h2>
            <Link className="student-dashboard__section-link" to="/my">Ver resultados <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
          {recent_results.length === 0 ? (
            <p className="student-dashboard__empty"><FileText size={18} aria-hidden="true" /> No tienes resultados aún</p>
          ) : (
            <ul className="student-dashboard__list">
              {recent_results.map((result) => {
                const hasGrade = result.status !== 'SUBMITTED' && result.score != null
                return (
                  <li key={result.id} className="student-dashboard__row student-dashboard__result">
                    <span className="student-dashboard__icon"><FileText size={18} aria-hidden="true" /></span>
                    <div className="student-dashboard__row-copy">
                      <strong>{result.exercise_name}</strong>
                      <p className="student-dashboard__meta">{result.subject_name}{result.created_at && ` · ${result.created_at}`}</p>
                      {result.comment && <p className="student-dashboard__comment">{result.comment}</p>}
                    </div>
                    <span className={`student-dashboard__grade${hasGrade ? ' student-dashboard__grade--scored' : ''}`}>
                      {hasGrade ? `Nota ${gradeFormat.format(result.score)}` : result.status === 'SUBMITTED' ? 'Entregado' : 'Pendiente'}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <WelcomePanel compact />
      </div>
    </div>
  )
}
