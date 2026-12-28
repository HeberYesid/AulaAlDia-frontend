import { useState, useEffect, useRef } from "react";
import { api } from "../../api/axios";
import ConfirmDialog from '../../components/ConfirmDialog';
import { getApiErrorMessage } from '../../utils/apiErrorMessage';
import { unwrapListData } from '../../utils/pagination';

export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [gradeLevels, setGradeLevels] = useState([]);
  const [sections, setSections] = useState([]);
  const [curriculums, setCurriculums] = useState([]);
  const [activeSchoolYearId, setActiveSchoolYearId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const formDialogRef = useRef(null);
  const curriculumDetailsRef = useRef(null);
  const listTitleRef = useRef(null);
  const deleteButtonRef = useRef(null);
  const [formData, setFormData] = useState({
    grade_level: "",
    section: "",
    display_name: "",
    curriculum_id: "",
    is_active: true,
  });
  const [formError, setFormError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [coursesRes, gradesRes, sectionsRes, curriculumsRes, schoolYearsRes] =
        await Promise.all([
          api.get("/api/v1/courses/courses/"),
          api.get("/api/v1/courses/grade-levels/"),
          api.get("/api/v1/courses/course-sections/"),
          api.get("/api/v1/courses/curriculums/"),
          api.get("/api/v1/courses/school-years/"),
        ]);
      setCourses(unwrapListData(coursesRes.data));
      setGradeLevels(unwrapListData(gradesRes.data));
      setSections(unwrapListData(sectionsRes.data));
      setCurriculums(unwrapListData(curriculumsRes.data));
      const schoolYears = unwrapListData(schoolYearsRes.data);
      const activeSchoolYear = schoolYears.find((schoolYear) => schoolYear.is_active) || null;
      setActiveSchoolYearId(activeSchoolYear?.id ?? null);
      setError(null);
    } catch (err) {
      console.error(err);
      setError(getApiErrorMessage(err, {
        action: 'cargar los cursos',
        fallback: 'No se pudieron cargar los cursos. Verifica tu institución activa e inténtalo de nuevo.',
      }));
    } finally {
      setLoading(false);
    }
  };

  const openForm = (course = null) => {
    setError(null);
    setFormError('');
    setFormData({
      grade_level: course?.grade_level ?? "",
      section: course?.section ?? "",
      display_name: course?.display_name ?? "",
      school_year: course?.school_year ?? null,
      curriculum_id: "",
      is_active: course?.is_active ?? true,
    });
    setEditingId(course?.id ?? null);
    curriculumDetailsRef.current.open = false;
    formDialogRef.current.showModal();
  };

  const handleBackdropClick = (event) => {
    if (submitting || event.target !== event.currentTarget) return;

    const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect();
    const { clientX, clientY } = event;
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) {
      formDialogRef.current.close();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    try {
      setFormError('');
      setSubmitting(true);
      const payload = { ...formData };
      if (!payload.section) payload.section = null;
      if (!payload.curriculum_id) payload.curriculum_id = null;

      if (editingId) {
        if (!payload.school_year) payload.school_year = null;
      } else {
        if (!activeSchoolYearId) {
          setFormError('Para crear un curso, activa primero un año académico en Configuración Académica.');
          return;
        }
        payload.school_year = activeSchoolYearId;
      }

      if (editingId) {
        await api.patch(`/api/v1/courses/courses/${editingId}/`, payload);
      } else {
        await api.post("/api/v1/courses/courses/", payload);
      }
      await fetchData();
      formDialogRef.current?.close();
    } catch (err) {
      console.error(err);
      setFormError(getApiErrorMessage(err, {
        action: editingId ? 'actualizar el curso' : 'crear el curso',
        fallback: editingId
          ? 'No se pudo actualizar el curso. Revisa los datos del formulario.'
          : 'No se pudo crear el curso. Revisa los datos del formulario.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = (event, course) => {
    setError(null);
    deleteButtonRef.current = event.currentTarget;
    setConfirmDelete(course);
  };

  const cancelDelete = () => {
    setConfirmDelete(null);
    deleteButtonRef.current?.focus();
  };

  const handleConfirmDelete = async () => {
    const course = confirmDelete;
    setConfirmDelete(null);

    if (!course) {
      return;
    }

    listTitleRef.current?.focus();
    try {
      setDeleting(true);
      await api.delete(`/api/v1/courses/courses/${course.id}/`);
      await fetchData();
    } catch (err) {
      console.error(err);
      const detail = String(err?.response?.data?.detail || '').toLowerCase();
      const status = err?.response?.status;
      const hasDependencies =
        detail.includes('materias asociadas') ||
        detail.includes('dependent') ||
        detail.includes('protected');

      if (status === 403) {
        setError('No tienes permisos para eliminar cursos. Esta acción solo la puede realizar un administrador.');
      } else if (status === 409 && hasDependencies) {
        setError('No se puede eliminar el curso porque tiene materias o registros asociados.');
      } else if (status === 409) {
        setError('No se pudo eliminar el curso porque no hay un año académico activo o existe un conflicto de datos.');
      } else {
        setError(getApiErrorMessage(err, {
          action: 'eliminar el curso',
          fallback: 'No se pudo eliminar el curso. Puede tener registros asociados o permisos restringidos.',
        }));
      }
    } finally {
      setDeleting(false);
    }
  };

  const getGradeName = (course) =>
    course.grade_level_name || gradeLevels.find((grade) => grade.id === course.grade_level)?.name || "Sin identificar";
  const getSectionName = (course) =>
    course.section_name || sections.find((section) => section.id === course.section)?.name || "Sin identificar";

  const availableCurriculums = curriculums
    .filter((curriculum) => curriculum.is_active)
    .filter((curriculum) => curriculum.scope_type !== 'COURSE')
    .filter((curriculum) => {
      if (!formData.grade_level) return curriculum.scope_type !== 'GRADE';
      if (curriculum.scope_type !== 'GRADE') return true;
      return String(curriculum.grade_level) === String(formData.grade_level);
    });
  const selectedCurriculum = availableCurriculums.find(
    (curriculum) => String(curriculum.id) === String(formData.curriculum_id)
  );

  useEffect(() => {
    if (formData.curriculum_id && !selectedCurriculum) {
      setFormData((prev) => ({ ...prev, curriculum_id: '' }));
    }
  }, [selectedCurriculum, formData.curriculum_id]);

  return (
    <div className="admin-page sections-page">
      {confirmDelete && (
        <ConfirmDialog
          title="¿Eliminar curso?"
          message={`¿Estás seguro de que deseas eliminar el curso "${confirmDelete.display_name}"? Esta acción no se puede deshacer.`}
          onConfirm={handleConfirmDelete}
          onCancel={cancelDelete}
        />
      )}

      <div className="sections-page__header">
        <h1>Gestión de Cursos</h1>
        <button type="button" className="btn btn-primary" onClick={() => openForm()} disabled={deleting}>
          Nuevo Curso
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card sections-page__list-card">
        <div className="sections-page__list-header">
          <h2 id="courses-list-title" ref={listTitleRef} tabIndex={-1}>Cursos registrados</h2>
        </div>

        {courses.length === 0 ? (
          <p>{loading ? 'Cargando cursos...' : 'No hay cursos registrados.'}</p>
        ) : (
          <ul className="dashboard-list sections-list" role="list" aria-labelledby="courses-list-title" aria-busy={loading}>
            {courses.map((course) => (
              <li key={course.id}>
                <div className="sections-list__identity">
                  <strong>{course.display_name}</strong>
                  <span className="dashboard-list__meta">{course.is_active ? 'Activo' : 'Inactivo'}</span>
                </div>
                <div className="sections-list__actions">
                  <button
                    type="button"
                    className="btn secondary"
                    aria-label={`Editar curso ${course.display_name}`}
                    onClick={() => openForm(course)}
                    disabled={deleting}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn secondary"
                    aria-label={`Eliminar curso ${course.display_name}`}
                    onClick={(event) => handleDeleteClick(event, course)}
                    disabled={deleting}
                  >
                    Eliminar
                  </button>
                </div>
                <details className="sections-list__details">
                  <summary className="disclosure-label" aria-label={`Ver detalle del curso ${course.display_name}`}>Ver detalle</summary>
                  <span className="dashboard-list__meta">Grado: {getGradeName(course)}</span>
                  <span className="dashboard-list__meta">{course.section ? `Sección: ${getSectionName(course)}` : 'Sin sección'}</span>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dialog
        ref={formDialogRef}
        className="sections-modal modal-responsive"
        aria-labelledby="courses-modal-title"
        onCancel={(event) => { if (submitting) event.preventDefault(); }}
        onClick={handleBackdropClick}
      >
        <h2 id="courses-modal-title">{editingId ? "Editar Curso" : "Nuevo Curso"}</h2>
        <form onSubmit={handleSubmit}>
          {formError && <div className="alert alert-danger sections-modal__error" role="alert">{formError}</div>}
          <div className="form-group">
            <label htmlFor="course-name">Nombre del curso</label>
            <input
              id="course-name"
              type="text"
              className="form-control"
              placeholder="Ej.: 6A"
              value={formData.display_name}
              onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="course-grade">Grado</label>
            <select
              id="course-grade"
              className="form-control"
              value={formData.grade_level}
              onChange={(e) => setFormData({ ...formData, grade_level: e.target.value })}
              required
            >
              <option value="">Selecciona un grado</option>
              {gradeLevels.map((grade) => <option key={grade.id} value={grade.id}>{grade.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="course-section">Sección (opcional)</label>
            <select
              id="course-section"
              className="form-control"
              value={formData.section}
              onChange={(e) => setFormData({ ...formData, section: e.target.value })}
            >
              <option value="">Sin sección</option>
              {sections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
            </select>
          </div>
          <div className="form-group sections-modal__checkbox-group">
            <label className="sections-modal__checkbox" htmlFor="course-active-checkbox">
              <span>Activo</span>
              <input
                id="course-active-checkbox"
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              />
            </label>
          </div>
          <details className="form-group" ref={curriculumDetailsRef}>
            <summary className="disclosure-label">Malla curricular (opcional)</summary>
            <label className="sr-only" htmlFor="course-curriculum">Malla curricular</label>
            <select
              id="course-curriculum"
              className="form-control"
              aria-describedby="course-curriculum-note"
              value={formData.curriculum_id}
              onChange={(e) => setFormData({ ...formData, curriculum_id: e.target.value })}
            >
              <option value="">{editingId ? 'Mantener malla actual' : 'Sin malla'}</option>
              {availableCurriculums.map((curriculum) => <option key={curriculum.id} value={curriculum.id}>{curriculum.name}</option>)}
            </select>
            <p id="course-curriculum-note" className="dashboard-list__meta">
              {editingId ? 'Elegir otra malla reemplaza las materias del curso al guardar.' : 'Si eliges una malla, sus materias se añadirán al curso al guardarlo.'}
            </p>
          </details>
          {selectedCurriculum && (
            <p className="form-group dashboard-list__meta">
              {editingId ? 'Malla que reemplazará a la actual:' : 'Malla seleccionada:'}{' '}
              {selectedCurriculum.name}
            </p>
          )}
          <div className="sections-modal__actions">
            <button type="submit" className="btn sections-modal__save" disabled={submitting || loading}>
              {submitting ? 'Guardando...' : 'Guardar'}
            </button>
            <button type="button" className="btn sections-modal__cancel" onClick={() => formDialogRef.current.close()} disabled={submitting}>
              Cancelar
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
