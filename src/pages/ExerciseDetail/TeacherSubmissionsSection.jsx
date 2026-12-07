import StatusBadge from '../../components/StatusBadge'

export default function TeacherSubmissionsSection({ results }) {
  if (!results.length) {
    return (
      <div className="card card--static" style={{ margin: 0 }}>
        <h3>Entregas de estudiantes</h3>
        <p className="empty-state__text">Aún no hay entregas para este ejercicio.</p>
      </div>
    )
  }

  return (
    <div className="card card--static" style={{ margin: 0 }}>
      <h3>Entregas de estudiantes ({results.length})</h3>
      <div className="table-container exercise-submissions">
        <table className="table mobile-card-view">
          <thead>
            <tr>
              <th scope="col">Estudiante</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => {
              const studentName = result.student_name || result.student_email || 'Estudiante sin nombre'
              const comment = result.comment?.trim()

              return (
                <tr key={result.id}>
                  <td>
                    <strong>{studentName}</strong>
                    {result.submission_download_url && (
                      <div>
                        <a href={result.submission_download_url} target="_blank" rel="noopener noreferrer" className="u-link">
                          Descargar
                        </a>
                      </div>
                    )}
                    {(comment || result.updated_at) && (
                      <details>
                        <summary className="disclosure-label" aria-label={`Ver detalle de ${studentName}`}>
                          Ver detalle
                        </summary>
                        <div className="record-details">
                          {comment && <p><strong>Comentario:</strong> {comment}</p>}
                          {result.updated_at && (
                            <p>
                              <strong>Última actualización:</strong>{' '}
                              <time dateTime={result.updated_at}>{new Date(result.updated_at).toLocaleString('es-CO')}</time>
                            </p>
                          )}
                        </div>
                      </details>
                    )}
                  </td>
                  <td><StatusBadge status={result.status} grade={result.score} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
