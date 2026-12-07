import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/axios'
import { useAuth } from '../state/AuthContext'

export default function MySubjects() {
  const { user } = useAuth()
  const isTutor = user?.role === 'TUTOR'
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    api
      .get('/api/v1/courses/my-enrollments/')
      .then(({ data }) => {
        if (!cancelled) setEnrollments(data.enrollments || [])
      })
      .catch(() => {
        if (!cancelled) setError('No se pudieron cargar las materias.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="fade-in">
      <h1>{isTutor ? 'Materias vinculadas' : 'Mis materias'}</h1>
      {loading && (
        <div className="card">
          <div className="loading" aria-live="polite">
            <div className="spinner"></div>
            <span>Cargando materias...</span>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="card">
          <p className="notice" role="alert">{error}</p>
        </div>
      )}

      {!loading && !error && enrollments.length === 0 && (
        <div className="card">
          <div style={{ textAlign: 'center', padding: 'var(--space-2xl)', color: 'var(--text-muted)' }}>
            <p>{isTutor ? 'No hay materias vinculadas a tu cuenta.' : 'No estás inscrito en ninguna materia.'}</p>
          </div>
        </div>
      )}

      {!loading && !error && enrollments.length > 0 && (
        <div className="card card--static">
          <ul className="dashboard-list">
            {enrollments.map((enrollment) => (
              <li key={enrollment.enrollment_id}>
                <Link className="u-link" to={`/subjects/${enrollment.subject_id}`}>{enrollment.subject_name}</Link>
                {isTutor && (enrollment.student_name || enrollment.student_email) && (
                  <span className="dashboard-list__meta">{enrollment.student_name || enrollment.student_email}</span>
                )}
              </li>
            ))}
          </ul>
          <Link className="u-link" to="/my">Consultar resultados por materia</Link>
        </div>
      )}
    </div>
  )
}
