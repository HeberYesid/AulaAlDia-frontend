import React, { useEffect, useRef, useState } from 'react'
import { api } from '../../api/axios'
import ConfirmDialog from '../../components/ConfirmDialog'
import { getApiErrorMessage } from '../../utils/apiErrorMessage'
import { unwrapListData } from '../../utils/pagination'

const INITIAL_FORM_DATA = { name: '', is_active: true }

export default function GradeLevels() {
  const [grades, setGrades] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  
  const createDialogRef = useRef(null)
  const deleteButtonRef = useRef(null)
  const [formData, setFormData] = useState(() => ({ ...INITIAL_FORM_DATA }))
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    void fetchGrades()
  }, [])

  const fetchGrades = async () => {
    try {
      setLoading(true)
      const res = await api.get('/api/v1/courses/grade-levels/')
      setGrades(unwrapListData(res.data))
      setError(null)
    } catch (err) {
      console.error(err)
      setGrades((previous) => previous ?? [])
      setError(getApiErrorMessage(err, {
        action: 'cargar los grados',
        fallback: 'No se pudieron cargar los grados. Verifica tu institucion activa e intentalo nuevamente.',
      }))
    } finally {
      setLoading(false)
    }
  }

  const openCreateModal = () => {
    setError(null)
    setSuccess('')
    setFormError('')
    setFormData({ ...INITIAL_FORM_DATA })
    createDialogRef.current.showModal()
  }

  const dismissCreateModal = (event) => {
    if (submitting) event.preventDefault()
  }

  const handleBackdropClick = (event) => {
    if (submitting || event.target !== event.currentTarget) return

    const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
    const { clientX, clientY } = event
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) {
      createDialogRef.current.close()
    }
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    try {
      setFormError('')
      setSubmitting(true)
      await api.post('/api/v1/courses/grade-levels/', formData)
      createDialogRef.current?.close()
      await fetchGrades()
      setSuccess('Grado guardado correctamente.')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error(err)
      setSuccess('')
      setFormError(getApiErrorMessage(err, {
        action: 'guardar el grado',
        fallback: 'No se pudo guardar el grado. Verifica el nombre e inténtalo de nuevo.',
      }))
    } finally {
      setSubmitting(false)
    }
  }

  const deleteGrade = async (grade) => {
    try {
      setDeleting(true)
      await api.delete(`/api/v1/courses/grade-levels/${grade.id}/`)
      await fetchGrades()
      setSuccess(`Grado "${grade.name}" eliminado correctamente.`)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error(err)
      setError(getApiErrorMessage(err, {
        action: `eliminar el grado ${grade.name}`,
        fallback: 'No se pudo eliminar el grado. Puede tener registros relacionados o permisos restringidos.',
      }))
    } finally {
      setDeleting(false)
    }
  }

  const handleDeleteClick = (event, grade) => {
    setError(null)
    setSuccess('')
    deleteButtonRef.current = event.currentTarget
    setConfirmDelete(grade)
  }

  const handleCancelDelete = () => {
    setConfirmDelete(null)
    deleteButtonRef.current?.focus()
  }

  const handleConfirmDelete = async () => {
    const grade = confirmDelete
    setConfirmDelete(null)
    if (!grade) return

    await deleteGrade(grade)
  }
  
  if (grades === null) return <div>Cargando grados...</div>
  
  return (
    <div className="admin-page sections-page">
      {confirmDelete && (
        <ConfirmDialog
          title="¿Eliminar grado?"
          message={`¿Estás seguro de que deseas eliminar el grado "${confirmDelete.name}"? Esta acción no se puede deshacer.`}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
        />
      )}

      <div className="sections-page__header">
        <h1>Gestión de Grados</h1>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          Nuevo Grado
        </button>
      </div>
      
      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card sections-page__list-card">
        <div className="sections-page__list-header">
          <h2 id="grade-levels-list-title">Grados registrados</h2>
        </div>

        {loading ? (
          <p>Cargando grados...</p>
        ) : grades.length === 0 ? (
          <p>No hay grados registrados. Crea el primero.</p>
        ) : (
          <ul className="dashboard-list grade-levels-list" role="list" aria-labelledby="grade-levels-list-title">
            {grades.map((grade) => (
              <li key={grade.id}>
                <div>
                  <strong>{grade.name}</strong>
                  <span className="dashboard-list__meta">{grade.is_active ? 'Activo' : 'Inactivo'}</span>
                </div>
                <button
                  type="button"
                  className="btn secondary"
                  aria-label={`Eliminar ${grade.name}`}
                  onClick={(event) => handleDeleteClick(event, grade)}
                  disabled={deleting}
                >
                  Eliminar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dialog
        ref={createDialogRef}
        className="sections-modal modal-responsive"
        aria-labelledby="grade-levels-modal-title"
        onCancel={dismissCreateModal}
        onClick={handleBackdropClick}
      >
        <h2 id="grade-levels-modal-title">Nuevo Grado</h2>
        <form onSubmit={handleSubmit}>
          {formError && <div className="alert alert-danger sections-modal__error" role="alert">{formError}</div>}
          <div className="form-group">
            <label htmlFor="grade-level-name">Nombre del Grado</label>
            <input
              id="grade-level-name"
              type="text"
              className="form-control"
              placeholder="Ej.: 6, 7, 8"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="form-group sections-modal__checkbox-group">
            <label className="sections-modal__checkbox" htmlFor="grade-level-active-checkbox">
              <span>Activo</span>
              <input
                id="grade-level-active-checkbox"
                type="checkbox"
                checked={formData.is_active}
                onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
              />
            </label>
          </div>

          <div className="sections-modal__actions">
            <button type="submit" className="btn sections-modal__save" disabled={submitting}>
              {submitting ? 'Guardando...' : 'Guardar'}
            </button>
            <button type="button" className="btn sections-modal__cancel" onClick={() => createDialogRef.current.close()} disabled={submitting}>
              Cancelar
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
