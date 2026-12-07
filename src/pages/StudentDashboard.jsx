import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/axios'
import SidebarBanner from '../components/SidebarBanner'
import StatusBadge from '../components/StatusBadge'
import { useAuth } from '../state/AuthContext'
import { getApiErrorMessage } from '../utils/apiErrorMessage'

function deadlineOrder(deadline) {
  const localDate = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}:\d{2})$/.exec(deadline)
  if (localDate) {
    const [, day, month, year, time] = localDate
    // El servidor ya entrega la hora local; solo se normaliza para ordenar.
    return Date.parse(`${year}-${month}-${day}T${time}:00Z`)
  }
  return Date.parse(deadline)
}

export default function StudentDashboard() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { user, logout } = useAuth()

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
        setError('No se pudo cargar el inicio. Revisa tu conexión e inténtalo de nuevo.')
        return
      }

      setError(getApiErrorMessage(err, {
        action: 'cargar el inicio',
        fallback: 'No se pudo cargar tu panel académico. Inténtalo de nuevo en unos minutos.',
      }))
    } finally {
      setLoading(false)
    }
  }, [logout, navigate])

  useEffect(() => { loadDashboard() }, [loadDashboard, user])

  if (loading) {
    return (
      <div className="loading" role="status">
        <div className="spinner" aria-hidden="true" />
        Cargando inicio…
      </div>
    )
  }

  if (error || !dashboard) {
    return (
      <div className="card card--static">
        <p role="alert">{error || 'No se pudo cargar tu panel académico.'}</p>
        <button type="button" className="btn secondary" onClick={loadDashboard}>Reintentar</button>
      </div>
    )
  }

  const { summary, subjects_progress, pending_exercises, recent_results } = dashboard
  const orderedExercises = pending_exercises
    .map((exercise) => {
      const order = deadlineOrder(exercise.deadline)
      return { exercise, order: Number.isFinite(order) ? order : Infinity }
    })
    .sort((first, second) => first.order - second.order)
    .map(({ exercise }) => exercise)
  const visibleExercises = orderedExercises.slice(0, 3)
  const moreExercises = orderedExercises.slice(3)

  return (
    <div className="fade-in dashboard-home">
      <h1>Inicio</h1>
      <section className="card card--static">
        <h2>Ejercicios pendientes</h2>
        {visibleExercises.length ? <PendingExercises exercises={visibleExercises} /> : <p>No tienes ejercicios pendientes.</p>}
        {moreExercises.length > 0 && (
          <details>
            <summary className="disclosure-label">Más ejercicios pendientes ({moreExercises.length})</summary>
            <PendingExercises exercises={moreExercises} />
          </details>
        )}
        {summary?.total_pending > pending_exercises.length && (
          <p><Link className="u-link" to="/my-subjects">Consulta los demás pendientes en tus materias</Link></p>
        )}
      </section>

      <section className="card card--static">
        <h2>Mis materias</h2>
        {subjects_progress.length === 0 ? (
          <p>No estás inscrito en ninguna materia.</p>
        ) : (
          <ul className="dashboard-list">
            {subjects_progress.map((subject) => (
              <li key={subject.subject_id}>
                <Link className="u-link" to={`/subjects/${subject.subject_id}`}>{subject.subject_name}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {recent_results.length > 0 && (
        <details className="card card--static">
          <summary className="disclosure-label">Últimos resultados</summary>
          <ul className="dashboard-list">
            {recent_results.map((result) => (
              <li key={result.id}>
                <strong>{result.exercise_name}</strong>
                <span className="dashboard-list__meta">{result.subject_name} · {result.created_at}</span>
                <StatusBadge status={result.status} grade={result.score} />
                {result.comment && <p>{result.comment}</p>}
              </li>
            ))}
          </ul>
          <Link className="u-link" to="/my">Ver resultados por materia</Link>
        </details>
      )}

      <SidebarBanner />
    </div>
  )
}

function PendingExercises({ exercises }) {
  return (
    <ul className="dashboard-list">
      {exercises.map((exercise) => (
        <li key={exercise.id}>
          <Link className="u-link" to={`/subjects/${exercise.subject_id}/exercises/${exercise.id}`}>{exercise.name}</Link>
          <span className="dashboard-list__meta">
            {exercise.subject_name}{exercise.deadline ? ` · Entrega: ${exercise.deadline}` : ' · Sin fecha límite'}
          </span>
        </li>
      ))}
    </ul>
  )
}
