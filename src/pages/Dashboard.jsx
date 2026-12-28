import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../state/AuthContext'
import { api } from '../api/axios'
import StudentDashboard from './StudentDashboard'
import Alert from '../components/Alert'
import ConfirmDialog from '../components/ConfirmDialog'
import SidebarBanner from '../components/SidebarBanner'
import {
  fetchTeacherAttendanceCurrent,
  checkInTeacherAttendance,
  checkOutTeacherAttendance,
} from '../hooks/useTeacherAttendance'
import { getApiErrorMessage } from '../utils/apiErrorMessage'
import { unwrapListData } from '../utils/pagination'

function isWeekday(date) {
  const day = date.getDay()
  return day >= 1 && day <= 5
}

function formatFullDate(date) {
  return date.toLocaleDateString('es-CO', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function isShiftOpen(shift) {
  if (!shift) return false
  if (typeof shift.status === 'string') {
    return shift.status === 'open'
  }
  return !shift.check_out_at
}

export default function Dashboard() {
  const {
    user,
    activeTenantId = null,
    tenants = [],
    tenantsLoaded = true,
    switchTenant,
  } = useAuth()
  const [loading, setLoading] = useState(true)
  const [subjects, setSubjects] = useState([])
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [tenantAccessDenied, setTenantAccessDenied] = useState(false)
  const [selectedTenantId, setSelectedTenantId] = useState('')
  const [teacherAttendance, setTeacherAttendance] = useState({
    loading: false,
    hasOpenShift: false,
    shift: null,
    hasMarkedToday: false,
    todayShift: null,
  })
  const [teacherAttendanceError, setTeacherAttendanceError] = useState('')
  const today = new Date(Date.now())
  const todayLabel = formatFullDate(today)
  const isWorkingDay = isWeekday(today)

  const hasTenantCatalog = Array.isArray(tenants) && tenants.length > 0
  const hasActiveTenant = Boolean(activeTenantId)
  const hasAuthorizedActiveTenant = hasTenantCatalog
    ? tenants.some((tenant) => tenant.tenant_id === activeTenantId)
    : false

  const shouldPromptTenantSelection =
    user.role !== 'STUDENT' && tenantsLoaded && hasTenantCatalog && !hasActiveTenant
  const shouldDenyTenantAccess =
    user.role !== 'STUDENT' &&
    tenantsLoaded &&
    ((hasTenantCatalog && hasActiveTenant && !hasAuthorizedActiveTenant) || tenantAccessDenied)

  async function loadSubjects() {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/api/v1/courses/subjects/')
      setSubjects(unwrapListData(data))
      setTenantAccessDenied(false)
    } catch (err) {
      if (err.response?.status === 403) {
        setTenantAccessDenied(true)
        setSubjects([])
        return
      }
      setError(getApiErrorMessage(err, {
        action: 'cargar las materias del panel',
        fallback: 'No se pudieron cargar las materias del panel. Verifica tu institucion activa e intentalo nuevamente.',
      }))
    } finally {
      setLoading(false)
    }
  }

  async function handleSelectTenant() {
    if (!selectedTenantId) {
      setError('Selecciona una institución para continuar.')
      return
    }

    setError('')
    setLoading(true)
    try {
      await switchTenant(selectedTenantId)
      setTenantAccessDenied(false)
    } catch (err) {
      setError(getApiErrorMessage(err, {
        action: 'activar la institucion seleccionada',
        fallback: 'No se pudo activar la institucion seleccionada. Verifica que pertenezcas a esa institucion.',
      }))
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!shouldPromptTenantSelection || selectedTenantId) {
      return
    }

    const defaultTenantId = tenants[0]?.tenant_id || ''
    setSelectedTenantId(defaultTenantId)
  }, [shouldPromptTenantSelection, selectedTenantId, tenants])

  useEffect(() => {
    if (user.role === 'STUDENT' || user.role === 'ADMIN') {
      setLoading(false)
      return
    }

    if (!tenantsLoaded) {
      setLoading(true)
      return
    }

    if (shouldPromptTenantSelection || shouldDenyTenantAccess) {
      setLoading(false)
      return
    }

    void loadSubjects()
  }, [user, tenantsLoaded, shouldPromptTenantSelection, shouldDenyTenantAccess, activeTenantId])

  async function loadTeacherAttendance() {
    if (user.role !== 'TEACHER') return
    setTeacherAttendance((prev) => ({ ...prev, loading: true }))
    setTeacherAttendanceError('')
    try {
      const data = await fetchTeacherAttendanceCurrent()
      const currentShift = data?.shift || null
      const todayShift = data?.today_shift || null
      setTeacherAttendance({
        loading: false,
        hasOpenShift: Boolean(data?.has_open_shift) || isShiftOpen(currentShift),
        shift: currentShift,
        hasMarkedToday: Boolean(data?.has_marked_today) || Boolean(todayShift),
        todayShift,
      })
    } catch (err) {
      setTeacherAttendance((prev) => ({ ...prev, loading: false }))
      setTeacherAttendanceError(getApiErrorMessage(err, {
        action: 'cargar el estado de asistencia docente',
        fallback: 'No se pudo cargar tu estado de asistencia docente.',
      }))
    }
  }

  async function handleTeacherCheckIn() {
    setTeacherAttendance((prev) => ({ ...prev, loading: true }))
    setTeacherAttendanceError('')
    setSuccess('')
    try {
      const data = await checkInTeacherAttendance()
      await loadTeacherAttendance()

      if (data?.result === 'created') {
        setSuccess('Entrada docente registrada correctamente.')
        return
      }

      if (data?.result === 'already_open') {
        setTeacherAttendanceError('Ya tenés un turno abierto para hoy. Solo podés marcar salida.')
        return
      }

      if (data?.result === 'already_marked_today') {
        setTeacherAttendanceError('Ya registraste tu asistencia de hoy. Solo se permite una entrada por día laborable.')
        return
      }

      if (data?.result === 'non_working_day') {
        setTeacherAttendanceError('Hoy no es un día laborable. No se puede marcar asistencia.')
      }
    } catch (err) {
      setTeacherAttendance((prev) => ({ ...prev, loading: false }))
      setTeacherAttendanceError(getApiErrorMessage(err, {
        action: 'marcar entrada docente',
        fallback: 'No se pudo marcar tu entrada docente.',
      }))
    }
  }

  async function handleTeacherCheckOut() {
    setTeacherAttendance((prev) => ({ ...prev, loading: true }))
    setTeacherAttendanceError('')
    setSuccess('')
    try {
      const data = await checkOutTeacherAttendance()
      await loadTeacherAttendance()

      if (data?.result === 'closed') {
        setSuccess('Salida docente registrada correctamente.')
        return
      }

      if (data?.result === 'already_closed') {
        setTeacherAttendanceError('No hay un turno abierto para cerrar en este momento.')
        return
      }

      if (data?.result === 'non_working_day') {
        setTeacherAttendanceError('Hoy no es un día laborable. No se puede marcar asistencia.')
      }
    } catch (err) {
      setTeacherAttendance((prev) => ({ ...prev, loading: false }))
      setTeacherAttendanceError(getApiErrorMessage(err, {
        action: 'marcar salida docente',
        fallback: 'No se pudo marcar tu salida docente.',
      }))
    }
  }

  function confirmTeacherCheckIn() {
    setConfirmDialog({
      title: 'Confirmar entrada docente',
      message: `Vas a marcar tu entrada del día ${todayLabel}.\n\nEsta acción no se puede repetir en el mismo día laborable.`,
      onConfirm: async () => {
        setConfirmDialog(null)
        await handleTeacherCheckIn()
      },
    })
  }

  function confirmTeacherCheckOut() {
    setConfirmDialog({
      title: 'Confirmar salida docente',
      message: `Vas a marcar tu salida del día ${todayLabel}.\n\nAsegurate de haber finalizado tu jornada antes de continuar.`,
      onConfirm: async () => {
        setConfirmDialog(null)
        await handleTeacherCheckOut()
      },
    })
  }

  useEffect(() => {
    if (
      user.role !== 'TEACHER'
      || !tenantsLoaded
      || shouldPromptTenantSelection
      || shouldDenyTenantAccess
    ) {
      return
    }

    void loadTeacherAttendance()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.role, tenantsLoaded, shouldPromptTenantSelection, shouldDenyTenantAccess, activeTenantId])

  // Si es estudiante, mostrar StudentDashboard
  if (user.role === 'STUDENT') {
    return <StudentDashboard />
  }

  if (shouldPromptTenantSelection) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '2rem auto' }}>
        <h1>Selecciona tu institución</h1>
        <Alert type="error" message={error} />
        <div className="form-group" style={{ marginTop: 'var(--space-md)' }}>
          <label htmlFor="tenant-selector">Institución</label>
          <select
            id="tenant-selector"
            value={selectedTenantId}
            onChange={(event) => setSelectedTenantId(event.target.value)}
          >
            <option value="">Selecciona una institución</option>
            {tenants.map((tenant) => (
              <option key={tenant.tenant_id} value={tenant.tenant_id}>
                {tenant.tenant_display_name || tenant.tenant_name || tenant.tenant_id}
              </option>
            ))}
          </select>
        </div>
        <div style={{ marginTop: 'var(--space-md)', display: 'flex', gap: 'var(--space-sm)' }}>
          <button className="btn primary" onClick={handleSelectTenant}>
            Continuar
          </button>
        </div>
      </div>
    )
  }

  if (shouldDenyTenantAccess) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '2rem auto' }}>
        <h1>Sin acceso a esta institución</h1>
        <p>Verifica tu institución activa o contacta a un administrador.</p>
      </div>
    )
  }

  if (user.role === 'ADMIN' && !loading) {
    return <Navigate to="/admin/dashboard" replace />
  }

  function confirmDeleteSubject(subject) {
    setConfirmDialog({
      title: `Eliminar materia "${subject.name}"`,
      message: `Esta acción eliminará todos los estudiantes inscritos, ejercicios y resultados de "${subject.name}". Esta acción NO se puede deshacer.`,
      onConfirm: async () => {
        setConfirmDialog(null)
        setError('')
        setSuccess('')
        try {
          await api.delete(`/api/v1/courses/subjects/${subject.id}/`)
          setSuccess(`Materia "${subject.name}" eliminada exitosamente`)
          void loadSubjects()
          setTimeout(() => setSuccess(''), 3000)
        } catch (err) {
          console.error('Error deleting subject:', err)
          setError(getApiErrorMessage(err, {
            action: `eliminar la materia ${subject.name}`,
            fallback: 'No se pudo eliminar la materia. Puede tener informacion relacionada o permisos restringidos.',
          }))
        }
      },
    })
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" role="status" aria-label="Cargando dashboard..."></div>
        <span aria-hidden="true">Cargando dashboard...</span>
      </div>
    )
  }

  if (user.role === 'TEACHER' || user.role === 'TUTOR') {
    const isTeacher = user.role === 'TEACHER'
    return (
      <>
      <div className="fade-in dashboard-home">
        <h1>Inicio</h1>
        <Alert type="success" message={success} />
        <Alert type="error" message={error} />

        {isTeacher ? (
          <section className="card card--static">
            <h2>Mi asistencia</h2>
            {teacherAttendanceError ? <Alert type="error" message={teacherAttendanceError} /> : null}
            {!isWorkingDay && <p>Hoy no es un día laborable. El registro está disponible de lunes a viernes.</p>}
            {isWorkingDay && teacherAttendance.hasMarkedToday && !teacherAttendance.hasOpenShift && (
              <p>Ya registraste tu entrada y salida de hoy.</p>
            )}
            <div className="dashboard-actions">
              {isWorkingDay && (teacherAttendance.hasOpenShift || !teacherAttendance.hasMarkedToday) && (
                <button
                  type="button"
                  className="btn primary"
                  onClick={teacherAttendance.hasOpenShift ? confirmTeacherCheckOut : confirmTeacherCheckIn}
                  disabled={teacherAttendance.loading}
                >
                  {teacherAttendance.hasOpenShift ? 'Marcar salida' : 'Marcar entrada'}
                </button>
              )}
              <Link className="u-link" to="/teacher-attendance/history">Ver historial</Link>
            </div>
          </section>
        ) : (
          <section className="card card--static">
            <h2>Seguimiento académico</h2>
            <div className="dashboard-actions">
              <Link className="btn primary" to="/my">Ver progreso</Link>
              <Link className="u-link" to="/my-bulletins">Consultar boletines</Link>
            </div>
          </section>
        )}

        <section className="card card--static">
          <h2>{isTeacher ? 'Mis materias' : 'Materias vinculadas'}</h2>
          {subjects.length === 0 ? (
            <p>{isTeacher ? 'No tienes materias asignadas.' : 'Si no ves las materias, solicita al colegio que vincule a tus estudiantes.'}</p>
          ) : (
            <ul className="dashboard-list">
              {subjects.map((subject) => (
                <li key={subject.id}>
                  <Link className="u-link" to={`/subjects/${subject.id}`}>{subject.name}</Link>
                </li>
              ))}
            </ul>
          )}
          {isTeacher && subjects.length > 0 && (
            <details>
              <summary className="disclosure-label">Administrar materias</summary>
              <ul className="dashboard-list">
                {subjects.map((subject) => (
                  <li key={subject.id} className="dashboard-actions">
                    <span>{subject.name}</span>
                    <button type="button" className="btn danger" onClick={() => confirmDeleteSubject(subject)}>
                      Eliminar <span className="sr-only">{subject.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <SidebarBanner />
      </div>
      {confirmDialog && (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
      </>
    )
  }
}
