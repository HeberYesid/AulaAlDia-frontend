import { useState, useEffect, useRef } from "react";
import { api } from "../../api/axios";
import ConfirmDialog from "../../components/ConfirmDialog";
import { getApiErrorMessage } from '../../utils/apiErrorMessage';
import { unwrapListData } from '../../utils/pagination';

export default function Sections() {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const formDialogRef = useRef(null);
  const createButtonRef = useRef(null);
  const deleteButtonRef = useRef(null);
  const [formData, setFormData] = useState({ name: "", is_active: true });
  const [formError, setFormError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void fetchSections();
  }, []);

  const fetchSections = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/v1/courses/course-sections/");
      setSections(unwrapListData(res.data));
      setError(null);
    } catch (err) {
      console.error(err);
      setError(getApiErrorMessage(err, {
        action: 'cargar las secciones',
        fallback: 'No se pudieron cargar las secciones. Verifica tu institución activa e inténtalo de nuevo.',
      }));
    } finally {
      setLoading(false);
    }
  };

  const openForm = (section = null) => {
    setError(null);
    setSuccess('');
    setFormError('');
    setFormData(section ? { name: section.name, is_active: section.is_active } : { name: "", is_active: true });
    setEditingId(section?.id ?? null);
    formDialogRef.current.showModal();
  };

  const handleFormCancel = (event) => {
    if (submitting) event.preventDefault();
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

    const wasEditing = Boolean(editingId);
    try {
      setFormError('');
      setSubmitting(true);
      if (editingId) {
        await api.patch(`/api/v1/courses/course-sections/${editingId}/`, formData);
      } else {
        await api.post("/api/v1/courses/course-sections/", formData);
      }
      await fetchSections();
      formDialogRef.current?.close();
      setSuccess(wasEditing ? 'Sección actualizada correctamente.' : 'Sección creada correctamente.');
      window.setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error(err);
      setFormError(getApiErrorMessage(err, {
        action: wasEditing ? 'actualizar la sección' : 'crear la sección',
        fallback: wasEditing
          ? 'No se pudo actualizar la sección. Verifica el nombre e inténtalo de nuevo.'
          : 'No se pudo crear la sección. Verifica el nombre e inténtalo de nuevo.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = (event, section) => {
    setError(null);
    setSuccess('');
    deleteButtonRef.current = event.currentTarget;
    setConfirmDelete(section);
  };

  const cancelDelete = () => {
    setConfirmDelete(null);
    deleteButtonRef.current?.focus();
  };

  const handleConfirmDelete = async () => {
    const section = confirmDelete;
    setConfirmDelete(null);

    if (!section) {
      return;
    }

    createButtonRef.current?.focus();
    try {
      setDeleting(true);
      await api.delete(`/api/v1/courses/course-sections/${section.id}/`);
      await fetchSections();
      setSuccess('Sección eliminada correctamente.');
      window.setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error(err);
      setError(getApiErrorMessage(err, {
        action: 'eliminar la sección',
        fallback: 'No se pudo eliminar la sección. Puede tener cursos asociados o permisos restringidos.',
      }));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="admin-page sections-page">
      {confirmDelete && (
        <ConfirmDialog
          title="¿Eliminar sección?"
          message={`¿Estás seguro de que deseas eliminar la sección "${confirmDelete.name}"? Esta acción no se puede deshacer.`}
          onConfirm={handleConfirmDelete}
          onCancel={cancelDelete}
        />
      )}

      <div className="sections-page__header">
        <h1>Gestión de Secciones</h1>
        <button type="button" ref={createButtonRef} className="btn btn-primary" onClick={() => openForm()}>
          Nueva Sección
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card sections-page__list-card">
        <div className="sections-page__list-header">
          <h2 id="sections-list-title">Secciones registradas</h2>
        </div>

        {sections.length === 0 ? (
          <p>{loading ? 'Cargando secciones...' : 'No hay secciones registradas.'}</p>
        ) : (
          <ul className="dashboard-list sections-list" role="list" aria-labelledby="sections-list-title" aria-busy={loading}>
            {sections.map((section) => (
              <li key={section.id}>
                <div className="sections-list__identity">
                  <strong>{section.name}</strong>
                  <span className="dashboard-list__meta">{section.is_active ? 'Activa' : 'Inactiva'}</span>
                </div>
                <div className="sections-list__actions">
                  <button
                    type="button"
                    className="btn secondary"
                    aria-label={`Editar sección ${section.name}`}
                    onClick={() => openForm(section)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn secondary"
                    aria-label={`Eliminar sección ${section.name}`}
                    onClick={(event) => handleDeleteClick(event, section)}
                    disabled={deleting}
                  >
                    Eliminar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dialog
        ref={formDialogRef}
        className="sections-modal modal-responsive"
        aria-labelledby="sections-modal-title"
        onCancel={handleFormCancel}
        onClick={handleBackdropClick}
      >
        <h2 id="sections-modal-title">{editingId ? "Editar Sección" : "Nueva Sección"}</h2>
        <form onSubmit={handleSubmit}>
          {formError && <div className="alert alert-danger sections-modal__error" role="alert">{formError}</div>}
          <div className="form-group">
            <label htmlFor="section-name">Nombre de la sección</label>
            <input
              id="section-name"
              type="text"
              className="form-control"
              placeholder="Ej.: A, B, C"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group sections-modal__checkbox-group">
            <label className="sections-modal__checkbox" htmlFor="section-active-checkbox">
              <span>Activa</span>
              <input
                id="section-active-checkbox"
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              />
            </label>
          </div>
          <div className="sections-modal__actions">
            <button type="submit" className="btn sections-modal__save" disabled={submitting}>
              {submitting ? "Guardando..." : "Guardar"}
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
