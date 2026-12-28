import React, { useEffect, useId, useRef, useState } from 'react'
import { api } from '../../api/axios'
import ConfirmDialog from '../../components/ConfirmDialog'
import { getApiErrorMessage } from '../../utils/apiErrorMessage'
import { unwrapListData } from '../../utils/pagination'

const INITIAL_CURRICULUM_SUBJECT = { name: '' }
const createInitialFormData = () => ({
  name: '',
  scope_type: 'TENANT_DEFAULT',
  subjects: [{ ...INITIAL_CURRICULUM_SUBJECT }],
})
const INITIAL_EDIT_FORM_DATA = { name: '' }
const createInitialEditFormData = () => ({ ...INITIAL_EDIT_FORM_DATA })
const INITIAL_CLONE_FORM_DATA = { curriculumId: null, curriculumName: '', gradeLevelId: '' }

const SCOPE_LABELS = {
  TENANT_DEFAULT: 'Institucional',
  GRADE: 'Por grado',
  COURSE: 'Por curso',
}

function CurriculumDialog({ dialogRef, title, onSubmit, error, submitting, submitLabel = 'Guardar', pendingLabel = 'Guardando...', children }) {
  const titleId = useId()

  function dismissFromBackdrop(event) {
    if (submitting || event.target !== event.currentTarget) return

    const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      event.currentTarget.close()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="sections-modal modal-responsive"
      aria-labelledby={titleId}
      onCancel={(event) => { if (submitting) event.preventDefault() }}
      onClick={dismissFromBackdrop}
    >
      <h2 id={titleId}>{title}</h2>
      <form onSubmit={onSubmit}>
        {children}
        {error && <div className="alert alert-danger sections-modal__error" role="alert">{error}</div>}
        <div className="sections-modal__actions">
          <button type="submit" className="btn sections-modal__save" disabled={submitting}>{submitting ? pendingLabel : submitLabel}</button>
          <button type="button" className="btn sections-modal__cancel" onClick={() => dialogRef.current.close()} disabled={submitting}>
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default function Curriculums() {
  const [curriculums, setCurriculums] = useState([])
  const [gradeLevels, setGradeLevels] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState('')

  const createDialog = useRef(null)
  const editDialog = useRef(null)
  const cloneDialog = useRef(null)
  const listTitle = useRef(null)
  const deleteButton = useRef(null)
  const [formError, setFormError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [formData, setFormData] = useState(() => createInitialFormData())
  const [editFormData, setEditFormData] = useState(() => createInitialEditFormData())
  const [editingCurriculumId, setEditingCurriculumId] = useState(null)
  const [cloneFormData, setCloneFormData] = useState(() => ({ ...INITIAL_CLONE_FORM_DATA }))
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    void fetchData()
  }, [])

  const showSuccessMessage = (message) => {
    setSuccess(message)
    window.setTimeout(() => setSuccess(''), 3000)
  }

  const fetchData = async () => {
    try {
      setLoading(true)
      const [curriculumsRes, gradeLevelsRes] = await Promise.all([
        api.get('/api/v1/courses/curriculums/'),
        api.get('/api/v1/courses/grade-levels/'),
      ])

      setCurriculums(unwrapListData(curriculumsRes.data))
      setGradeLevels(unwrapListData(gradeLevelsRes.data))
      setError(null)
    } catch (err) {
      console.error(err)
      setError(getApiErrorMessage(err, {
        action: 'cargar las mallas curriculares',
        fallback: 'No se pudieron cargar las mallas y los grados. Verifica tu institución activa e inténtalo de nuevo.',
      }))
    } finally {
      setLoading(false)
    }
  }

  const openCreateModal = () => {
    if (submitting) return
    setFormData(createInitialFormData())
    openDialog(createDialog)
  }

  const openEditModal = (curriculum) => {
    if (submitting) return
    setEditingCurriculumId(curriculum.id)
    setEditFormData({ name: curriculum.name || '' })
    openDialog(editDialog)
  }

  const openCloneModal = (curriculum) => {
    if (submitting) return
    if (gradeLevels.length === 0) {
      setError('Primero debes crear al menos un grado para poder clonar una malla.')
      return
    }

    setCloneFormData({
      curriculumId: curriculum.id,
      curriculumName: curriculum.name,
      gradeLevelId: '',
    })
    openDialog(cloneDialog)
  }

  const openDialog = (dialog) => {
    setError(null)
    setSuccess('')
    setFormError('')
    dialog.current.showModal()
  }

  const handleSubjectChange = (index, name) => {
    setFormData((prev) => ({
      ...prev,
      subjects: prev.subjects.map((subject, subjectIndex) => (
        subjectIndex === index ? { name } : subject
      )),
    }))
  }

  const addSubjectRow = () => {
    setFormData((prev) => ({
      ...prev,
      subjects: [...prev.subjects, { ...INITIAL_CURRICULUM_SUBJECT }],
    }))
  }

  const removeSubjectRow = (index) => {
    setFormData((prev) => {
      if (prev.subjects.length <= 1) return prev

      return {
        ...prev,
        subjects: prev.subjects.filter((_, subjectIndex) => subjectIndex !== index),
      }
    })
  }

  const normalizeSubjectName = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()

  const buildSubjectsPayload = (subjects) => {
    const payload = []
    const normalizedNames = new Map()

    for (let index = 0; index < subjects.length; index += 1) {
      const subject = subjects[index]
      const cleanedName = String(subject.name || '').trim().replace(/\s+/g, ' ')
      if (!cleanedName) {
        return {
          payload: null,
          error: `La materia #${index + 1} debe incluir un nombre válido.`,
        }
      }

      const normalizedName = normalizeSubjectName(cleanedName)
      if (normalizedNames.has(normalizedName)) {
        const firstPosition = normalizedNames.get(normalizedName)
        return {
          payload: null,
          error: `No se permiten materias duplicadas. Conflicto entre #${firstPosition} y #${index + 1}.`,
        }
      }
      normalizedNames.set(normalizedName, index + 1)

      payload.push({ name: cleanedName })
    }

    return { payload, error: null }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return

    const { payload: subjectsPayload, error: subjectsError } = buildSubjectsPayload(formData.subjects)
    if (subjectsError) {
      setFormError(subjectsError)
      setSuccess('')
      return
    }

    if (!subjectsPayload || subjectsPayload.length === 0) {
      setFormError('Debes agregar al menos una materia para crear la malla.')
      setSuccess('')
      return
    }

    const curriculumName = String(formData.name || '').trim().replace(/\s+/g, ' ')
    if (!curriculumName) {
      setFormError('Debes ingresar un nombre válido para la malla.')
      setSuccess('')
      return
    }

    const curriculumPayload = {
      name: curriculumName,
      scope_type: formData.scope_type,
      subjects: subjectsPayload,
    }

    try {
      setFormError('')
      setSubmitting(true)
      await api.post('/api/v1/courses/curriculums/', curriculumPayload)
      await fetchData()
      createDialog.current?.close()
      showSuccessMessage('Malla curricular guardada correctamente.')
    } catch (err) {
      console.error(err)
      setSuccess('')
      setFormError(getApiErrorMessage(err, {
        action: 'guardar la malla curricular',
        fallback: 'No se pudo guardar la malla curricular. Revisa el nombre, el alcance y las materias seleccionadas.',
      }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return

    if (!editingCurriculumId) {
      setFormError('No se pudo identificar la malla a renombrar.')
      setSuccess('')
      return
    }

    const curriculumName = String(editFormData.name || '').trim().replace(/\s+/g, ' ')
    if (!curriculumName) {
      setFormError('Debes ingresar un nombre válido para la malla.')
      setSuccess('')
      return
    }

    try {
      setFormError('')
      setSubmitting(true)
      await api.patch(`/api/v1/courses/curriculums/${editingCurriculumId}/`, {
        name: curriculumName,
      })

      await fetchData()
      editDialog.current?.close()
      showSuccessMessage('Malla curricular actualizada correctamente.')
    } catch (err) {
      console.error(err)
      setSuccess('')
      setFormError(getApiErrorMessage(err, {
        action: 'actualizar la malla curricular',
        fallback: 'No se pudo renombrar la malla. Revisa el nombre e inténtalo de nuevo.',
      }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCloneSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return

    const parsedGradeLevelId = Number.parseInt(cloneFormData.gradeLevelId, 10)
    if (Number.isNaN(parsedGradeLevelId) || parsedGradeLevelId < 1) {
      setFormError('Debes seleccionar un grado válido para clonar la malla.')
      return
    }

    try {
      setFormError('')
      setSubmitting(true)
      await api.post(`/api/v1/courses/curriculums/${cloneFormData.curriculumId}/clone-to-grade/`, {
        grade_level_id: parsedGradeLevelId,
      })

      await fetchData()
      cloneDialog.current?.close()
      showSuccessMessage('Malla curricular clonada correctamente para el grado seleccionado.')
    } catch (err) {
      console.error(err)
      setSuccess('')
      setFormError(getApiErrorMessage(err, {
        action: 'clonar la malla para el grado indicado',
        fallback: 'No se pudo clonar la malla. Verifica que el grado exista y pertenezca a tu institución.',
      }))
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleActive = async (curriculum) => {
    if (submitting) return

    try {
      setSubmitting(true)
      await api.patch(`/api/v1/courses/curriculums/${curriculum.id}/`, {
        is_active: !curriculum.is_active,
      })

      await fetchData()
      showSuccessMessage(
        curriculum.is_active
          ? 'Malla curricular desactivada correctamente.'
          : 'Malla curricular activada correctamente.',
      )
    } catch (err) {
      console.error(err)
      setSuccess('')
      setError(getApiErrorMessage(err, {
        action: curriculum.is_active ? 'desactivar la malla curricular' : 'activar la malla curricular',
        fallback: 'No se pudo actualizar el estado de la malla. Inténtalo de nuevo.',
      }))
    } finally {
      setSubmitting(false)
    }
  }

  const requestDelete = (event, curriculum) => {
    if (submitting) return
    setError(null)
    setSuccess('')
    deleteButton.current = event.currentTarget
    setConfirmDelete(curriculum)
  }

  const cancelDelete = () => {
    setConfirmDelete(null)
    deleteButton.current?.focus()
  }

  const handleDelete = async () => {
    const curriculum = confirmDelete
    if (!curriculum || submitting) return

    setConfirmDelete(null)
    listTitle.current?.focus()

    try {
      setSubmitting(true)
      await api.delete(`/api/v1/courses/curriculums/${curriculum.id}/`)
      await fetchData()
      showSuccessMessage('Malla curricular eliminada correctamente.')
    } catch (err) {
      console.error(err)
      setSuccess('')
      setError(getApiErrorMessage(err, {
        action: 'eliminar la malla curricular',
        fallback: 'No se pudo eliminar la malla curricular. Inténtalo de nuevo.',
      }))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-page sections-page">
      {confirmDelete && (
        <ConfirmDialog
          title="¿Eliminar malla?"
          message={`Vas a eliminar «${confirmDelete.name}». Esta acción no se puede deshacer.${confirmDelete.is_default ? ' Es la malla predeterminada de la institución.' : ''}`}
          onConfirm={handleDelete}
          onCancel={cancelDelete}
        />
      )}
      <div className="sections-page__header">
        <h1>Gestión de Mallas Curriculares</h1>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          Nueva malla
        </button>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {success && <div className="alert alert-success" role="status">{success}</div>}

      <div className="card sections-page__list-card">
        <div className="sections-page__list-header">
          <h2 id="curriculums-list-title" ref={listTitle} tabIndex={-1}>Mallas registradas</h2>
        </div>

        {curriculums.length === 0 ? (
          <p>{loading ? 'Cargando mallas curriculares...' : 'No hay mallas registradas. Crea la primera.'}</p>
        ) : (
          <ul className="dashboard-list sections-list" role="list" aria-labelledby="curriculums-list-title" aria-busy={loading}>
            {curriculums.map((curriculum) => (
              <li key={curriculum.id}>
                <div className="sections-list__identity">
                  <strong>{curriculum.name}</strong>
                  <div className="dashboard-list__meta">
                    {SCOPE_LABELS[curriculum.scope_type] || curriculum.scope_type}
                    {curriculum.scope_type === 'GRADE' && curriculum.grade_level_name && `: ${curriculum.grade_level_name}`}
                    {curriculum.scope_type === 'COURSE' && curriculum.course_name && `: ${curriculum.course_name}`}
                    {' · '}
                    <span>{curriculum.is_active ? 'Activa' : 'Inactiva'}</span>
                    {curriculum.is_default && <> · <span>Predeterminada</span></>}
                  </div>
                </div>
                <div className="sections-list__actions">
                  <button
                    type="button"
                    className="btn secondary"
                    aria-label={`Renombrar ${curriculum.name}`}
                    onClick={() => openEditModal(curriculum)}
                  >
                    Renombrar
                  </button>
                </div>
                <details className="sections-list__details">
                  <summary className="disclosure-label" aria-label={`Más acciones de ${curriculum.name}`}>Más acciones</summary>
                  <div className="sections-list__actions">
                    {curriculum.scope_type === 'TENANT_DEFAULT' && (
                      <button type="button" className="btn secondary" onClick={() => openCloneModal(curriculum)}>
                        Clonar para grado
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => handleToggleActive(curriculum)}
                      aria-disabled={submitting}
                    >
                      {curriculum.is_active ? 'Desactivar' : 'Activar'}
                    </button>
                    <button type="button" className="btn secondary" onClick={(event) => requestDelete(event, curriculum)}>
                      Eliminar
                    </button>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CurriculumDialog dialogRef={createDialog} title="Nueva malla" onSubmit={handleSubmit} error={formError} submitting={submitting}>
        <div className="form-group">
          <label htmlFor="curriculum-name">Nombre de la Malla</label>
          <input
            id="curriculum-name"
            type="text"
            className="form-control"
            value={formData.name}
            onChange={(event) => setFormData({ ...formData, name: event.target.value })}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="curriculum-scope">Alcance</label>
          <select
            id="curriculum-scope"
            className="form-control"
            value={formData.scope_type}
            onChange={(event) => setFormData({ ...formData, scope_type: event.target.value })}
          >
            {Object.entries(SCOPE_LABELS).map(([scope, label]) => <option key={scope} value={scope}>{label}</option>)}
          </select>
        </div>
        {formData.subjects.map((subject, index) => (
          <div className="form-group" key={index}>
            <label htmlFor={`curriculum-subject-name-${index}`}>Materia {index + 1}</label>
            <div className="curriculum-subject-field">
              <input
                id={`curriculum-subject-name-${index}`}
                type="text"
                className="form-control"
                value={subject.name}
                onChange={(event) => handleSubjectChange(index, event.target.value)}
                required
              />
              {formData.subjects.length > 1 && (
                <button type="button" className="btn secondary" aria-label={`Quitar materia ${index + 1}`} onClick={() => removeSubjectRow(index)} disabled={submitting}>
                  Quitar
                </button>
              )}
            </div>
          </div>
        ))}
        <div className="form-group">
          <button type="button" className="btn secondary" onClick={addSubjectRow} disabled={submitting}>Agregar materia</button>
        </div>
      </CurriculumDialog>

      <CurriculumDialog
        dialogRef={editDialog}
        title="Renombrar malla"
        onSubmit={handleEditSubmit}
        error={formError}
        submitting={submitting}
        submitLabel="Guardar cambios"
      >
        <div className="form-group">
          <label htmlFor="curriculum-edit-name">Nombre de la Malla</label>
          <input
            id="curriculum-edit-name"
            type="text"
            className="form-control"
            value={editFormData.name}
            onChange={(event) => setEditFormData({ name: event.target.value })}
            required
          />
        </div>
      </CurriculumDialog>

      <CurriculumDialog
        dialogRef={cloneDialog}
        title="Clonar malla para grado"
        onSubmit={handleCloneSubmit}
        error={formError}
        submitting={submitting}
        submitLabel="Clonar"
        pendingLabel="Clonando..."
      >
        <p className="form-group">Origen: <strong>{cloneFormData.curriculumName}</strong></p>
        <div className="form-group">
          <label htmlFor="curriculum-clone-grade">Grado destino</label>
          <select
            id="curriculum-clone-grade"
            className="form-control"
            value={cloneFormData.gradeLevelId}
            onChange={(event) => setCloneFormData({ ...cloneFormData, gradeLevelId: event.target.value })}
            required
          >
            <option value="">Selecciona un grado</option>
            {gradeLevels.map((grade) => <option key={grade.id} value={grade.id}>{grade.name}</option>)}
          </select>
        </div>
      </CurriculumDialog>
    </div>
  )
}
