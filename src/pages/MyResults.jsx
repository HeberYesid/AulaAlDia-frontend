import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/axios'
import StatusBadge from '../components/StatusBadge'
import { useAuth } from '../state/AuthContext'
import { getApiErrorMessage } from '../utils/apiErrorMessage'

const DEFAULT_PASSING_GRADE = 3

export default function MyResults() {
  const isTutor = useAuth()?.user?.role === 'TUTOR'
  const [enrs, setEnrs] = useState([])
  const [loading, setLoading] = useState(true)
  const [exportError, setExportError] = useState('')
  const [loadError, setLoadError] = useState('')

  const officialStatusMeta = {
    DRAFT: { label: 'Borrador', color: 'var(--text-muted)' },
    APPROVED: { label: 'Aprobado', color: 'var(--warning)' },
    ISSUED: { label: 'Emitido', color: 'var(--success)' },
  }

  async function load() {
    setLoading(true)
    setLoadError('')
    try {
      const { data } = await api.get('/api/v1/courses/my-enrollments/')
      setEnrs(data.enrollments || [])
    } catch {
      setLoadError('No se pudieron cargar los resultados.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  // Calcular estadísticas generales
  const globalStats = useMemo(() => {
    if (isTutor || enrs.length === 0) return null
    
    let totalGraded = 0, totalSubmitted = 0, totalExercises = 0
    let totalAverageScores = 0
    let materiasConPromedio = 0
    let sumGrades = 0
    let materiasConNotas = 0
    let totalAbsences = 0
    let unjustifiedAbsences = 0
    
    enrs.forEach(e => {
      if (e.stats?.grade != null) {
        sumGrades += e.stats.grade
        materiasConNotas++
      }
      if (e.stats) {
        totalGraded += e.stats.graded_count || 0
        totalSubmitted += e.stats.submitted_count || 0
        totalExercises += e.stats.total_exercises || 0
        if (e.stats.average_score != null) {
          totalAverageScores += e.stats.average_score
          materiasConPromedio++
        }
        totalAbsences += e.stats.total_absences || 0
        unjustifiedAbsences += e.stats.unjustified_absences || 0
      }
    })
    
    const avgGrade = materiasConNotas > 0 ? (sumGrades / materiasConNotas).toFixed(2) : 'Sin publicar'
    const avgExerciseScore = materiasConPromedio > 0 ? (totalAverageScores / materiasConPromedio).toFixed(2) : 'Sin calificar'
    
    return {
      totalMaterias: enrs.length,
      totalGraded,
      totalSubmitted,
      totalExercises,
      avgGrade,
      avgExerciseScore,
      totalAbsences,
      unjustifiedAbsences
    }
  }, [enrs, isTutor])

  // Exportar resultados a CSV
  async function exportToCSV() {
    try {
      const csv = []
      csv.push(['Código', 'Materia', 'Nota Final', 'Promedio Ejercicios', 'Total Ejercicios', 'Calificados', 'Entregados'])
      
      enrs.forEach(e => {
        csv.push([
          e.subject_code,
          e.subject_name,
          e.stats?.grade?.toFixed(2) || 'N/A',
          e.stats?.average_score?.toFixed?.(2) || 'N/A',
          e.stats?.total_exercises || 0,
          e.stats?.graded_count || 0,
          e.stats?.submitted_count || 0
        ])
      })
      
      const csvContent = csv.map(row => row.join(',')).join('\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', `mis_resultados_${new Date().toISOString().split('T')[0]}.csv`)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err) {
      console.error('Error al exportar:', err)
      setExportError(getApiErrorMessage(err, {
        action: 'exportar tus resultados a CSV',
        fallback: 'No se pudo exportar tus resultados a CSV. Intentalo nuevamente en unos minutos.',
      }))
    }
  }

  async function downloadOfficialBulletin(bulletinId) {
    if (!bulletinId) return
    try {
      await api.get(`/api/v1/courses/my-bulletins/${bulletinId}/official-pdf/`, {
        responseType: 'blob',
      })
    } catch (err) {
      setExportError(getApiErrorMessage(err, {
        action: 'descargar el boletín oficial',
        fallback: 'No se pudo descargar el boletín oficial.',
      }))
    }
  }

  if (loading) {
    return (
      <div className="card card--static">
        <div className="loading">
          <div className="spinner"></div>
          <span>Cargando resultados...</span>
        </div>
      </div>
    )
  }

  if (loadError || enrs.length === 0) {
    return (
      <section className="card card--static">
        <h1>Resultados por materia</h1>
        {loadError ? (
          <>
            <p role="alert">{loadError}</p>
            <button className="btn secondary" type="button" onClick={load}>Reintentar</button>
          </>
        ) : (
          <p>{isTutor ? 'No hay resultados de estudiantes vinculados a tu cuenta.' : 'No estás inscrito en ninguna materia'}</p>
        )}
      </section>
    )
  }

  return (
    <div className="fade-in">
      {exportError && (
        <div className="alert error" role="alert" aria-live="assertive" style={{ marginBottom: '1rem' }}>
          {exportError}
        </div>
      )}
      <section className="card card--static">
        <div className="section-header">
          <h1>Resultados por materia</h1>
          <button type="button" className="btn secondary" onClick={exportToCSV}>Exportar CSV</button>
        </div>

        <div className="data-table">
          <table className="table mobile-card-view">
            <thead>
              <tr>
                {isTutor && <th scope="col">Estudiante</th>}
                <th scope="col">Materia</th>
                <th scope="col">Nota final</th>
                <th scope="col">Progreso</th>
              </tr>
            </thead>
            <tbody>
              {enrs.map((enrollment) => {
                const stats = enrollment.stats || {}
                const grade = stats.grade
                const averageScore = stats.average_score
                const gradedCount = stats.graded_count || 0
                const totalExercises = stats.total_exercises || 0
                const totalAbsences = stats.total_absences || 0
                const unjustifiedAbsences = stats.unjustified_absences || 0
                const bulletinStatus = stats.bulletin_official_status
                const statusMeta = bulletinStatus ? officialStatusMeta[bulletinStatus] : null

                return (
                  <tr key={enrollment.enrollment_id}>
                    {isTutor && <td data-label="Estudiante">{enrollment.student_name || enrollment.student_email || '—'}</td>}
                    <td data-label="Materia">
                      {enrollment.subject_id ? (
                        <Link className="u-link" to={`/subjects/${enrollment.subject_id}`}>{enrollment.subject_name}</Link>
                      ) : <strong>{enrollment.subject_name}</strong>}
                      {statusMeta && (
                        <div style={{ marginTop: 'var(--space-xs)', fontSize: 'var(--font-size-xs)', color: statusMeta.color, fontWeight: 700 }}>
                          {statusMeta.label}
                        </div>
                      )}
                    </td>
                    <td data-label="Nota final">
                      {grade != null ? (
                        <StatusBadge
                          status={null}
                          grade={grade}
                          locked={false}
                        />
                      ) : (
                        <span className="notice">Sin nota final</span>
                      )}
                    </td>
                    <td data-label="Progreso">
                      {gradedCount}/{totalExercises} calificados
                      <details>
                        <summary className="disclosure-label">Promedio y faltas</summary>
                        <p className="record-details">
                          Promedio de ejercicios: {averageScore != null ? (
                            <strong style={{ color: Number(averageScore) >= DEFAULT_PASSING_GRADE ? 'var(--success)' : 'var(--danger)' }}>
                              {Number(averageScore).toFixed(2)}
                            </strong>
                          ) : 'Sin calificar'}
                        </p>
                        <p className="record-details">Faltas: {totalAbsences}{unjustifiedAbsences > 0 ? ` (${unjustifiedAbsences} sin justificar)` : ''}</p>
                      </details>
                      {stats.financial_hold_active && stats.financial_hold_message ? (
                        <div className="notice danger" style={{ marginTop: 'var(--space-xs)' }}>
                          {stats.financial_hold_message}
                        </div>
                      ) : null}
                      {stats.can_download_official_pdf && stats.bulletin_id ? (
                        <div style={{ marginTop: 'var(--space-xs)' }}>
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => downloadOfficialBulletin(stats.bulletin_id)}
                            aria-label="Descargar boletín oficial"
                          >
                            Descargar boletín oficial
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

      </section>
      {globalStats && (
        <details className="card card--static">
          <summary className="disclosure-label">Resumen general</summary>
          <ul className="dashboard-list">
            <li>{globalStats.totalMaterias} materias</li>
            <li>Nota final promedio: {globalStats.avgGrade}</li>
            <li>Promedio de ejercicios: {globalStats.avgExerciseScore}</li>
            <li>{globalStats.totalGraded} ejercicios calificados de {globalStats.totalExercises} · {globalStats.totalSubmitted} entregados sin calificar</li>
            <li>{globalStats.totalAbsences} faltas · {globalStats.unjustifiedAbsences} sin justificar</li>
          </ul>
        </details>
      )}
    </div>
  )
}
