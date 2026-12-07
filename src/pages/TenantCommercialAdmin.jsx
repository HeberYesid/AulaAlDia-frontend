import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api/axios'
import { useAuth } from '../state/AuthContext'
import { normalizeApiErrorWithDetails } from '../api/errors'

const PLAN_OPTIONS = [
  { value: 'SCHOOL', label: 'School' },
  { value: 'ENTERPRISE', label: 'Enterprise' },
]

const SUPPORT_SESSION_URL = '/api/v1/auth/support-access/session/'
const SUPPORT_ACTIONS = {
  activate: { label: 'Activar acceso', confirm: 'Confirmar activación' },
  renew: { label: 'Renovar acceso', confirm: 'Confirmar renovación' },
  revoke: { label: 'Revocar acceso', confirm: 'Confirmar revocación' },
}

function normalizeCommercialApiError(error) {
  return normalizeApiErrorWithDetails(error, {
    action: 'procesar la solicitud comercial',
    fallback: 'No se pudo procesar la solicitud comercial. Intentalo nuevamente.',
  })
}

export default function TenantCommercialAdmin() {
  const { user, tenants, activeTenantId } = useAuth()
  const [tenantId, setTenantId] = useState(activeTenantId || '')
  const [supportStatus, setSupportStatus] = useState(null)
  const [supportAction, setSupportAction] = useState(null)
  const [supportError, setSupportError] = useState('')
  const [supportReason, setSupportReason] = useState('')
  const [supportDuration, setSupportDuration] = useState(30)
  const supportActionTrigger = useRef(null)
  const supportHeading = useRef(null)
  const [commercial, setCommercial] = useState(null)
  const [audits, setAudits] = useState([])
  const [plan, setPlan] = useState('SCHOOL')
  const [maxSubjects, setMaxSubjects] = useState('')
  const [maxStudents, setMaxStudents] = useState('')
  const [maxTeachers, setMaxTeachers] = useState('')
  const [maxMembers, setMaxMembers] = useState('')
  const [reason, setReason] = useState('')
  const [resetDefaults, setResetDefaults] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loadingSupport, setLoadingSupport] = useState(true)
  const [loadingCommercial, setLoadingCommercial] = useState(false)
  const [savingCommercial, setSavingCommercial] = useState(false)
  const [loadingAudits, setLoadingAudits] = useState(false)
  const [auditLimit, setAuditLimit] = useState(20)
  const [auditActorEmail, setAuditActorEmail] = useState('')
  const [auditAction, setAuditAction] = useState('')
  const [auditOrder, setAuditOrder] = useState('desc')
  const [auditDateFrom, setAuditDateFrom] = useState('')
  const [auditDateTo, setAuditDateTo] = useState('')
  const [auditOffset, setAuditOffset] = useState(0)
  const [auditTotalCount, setAuditTotalCount] = useState(0)
  const [expandedAuditId, setExpandedAuditId] = useState(null)

  const tenantOptions = useMemo(() => {
    if (!Array.isArray(tenants)) return []
    return tenants
      .filter((item) => item?.tenant_id)
      .map((item) => ({
        id: item.tenant_id,
        label: `${item.tenant_name} (${item.tenant_slug})`,
      }))
  }, [tenants])

  const isGlobalAdmin = Boolean(user?.role === 'ADMIN' && user?.is_global_admin)
  const supportActive = supportStatus?.is_support_access_active
  const supportExpiresAt = supportActive ? supportStatus.support_access_expires_at : null
  const focusSupportReason = useCallback((element) => { element?.focus() }, [])

  function resetMessages() {
    setError('')
    setSuccess('')
  }

  function applyCommercialState(payload) {
    setCommercial(payload)
    setPlan(payload.plan || 'SCHOOL')
    setMaxSubjects(payload.max_subjects ?? '')
    setMaxStudents(payload.max_students ?? '')
    setMaxTeachers(payload.max_teachers ?? '')
    setMaxMembers(payload.max_members ?? '')
  }

  const loadSupportStatus = useCallback(async (signal) => {
    setLoadingSupport(true)
    setSupportError('')
    try {
      const { data } = await api.get(SUPPORT_SESSION_URL, { signal })
      if (!signal?.aborted) setSupportStatus(data)
    } catch (err) {
      if (!signal?.aborted) {
        setSupportStatus(null)
        setSupportError(normalizeCommercialApiError(err))
      }
    } finally {
      if (!signal?.aborted) setLoadingSupport(false)
    }
  }, [])

  useEffect(() => {
    if (!isGlobalAdmin) return
    const controller = new AbortController()
    void loadSupportStatus(controller.signal)
    return () => controller.abort()
  }, [isGlobalAdmin, user?.id, loadSupportStatus])

  function toggleSupportAction(action, event) {
    if (supportAction === action) {
      cancelSupportAction()
      return
    }
    supportActionTrigger.current = event.currentTarget
    setSupportReason('')
    setSupportDuration(30)
    setSupportError('')
    resetMessages()
    setSupportAction(action)
  }

  function cancelSupportAction() {
    setSupportAction(null)
    setSupportError('')
    supportActionTrigger.current?.focus()
  }

  async function submitSupportAction(event) {
    event.preventDefault()
    if (loadingSupport) return
    const trimmedReason = supportReason.trim()
    if (trimmedReason.length < 10) {
      setSupportError('Escribe un motivo de al menos 10 caracteres.')
      event.currentTarget.elements.reason.focus()
      return
    }

    const revoke = supportAction === 'revoke'
    const payload = { action: revoke ? 'REVOKE' : 'ACTIVATE', reason: trimmedReason }
    if (!revoke) payload.duration_minutes = Number(supportDuration)
    setLoadingSupport(true)
    setSupportError('')
    resetMessages()
    try {
      const { data } = await api.post(SUPPORT_SESSION_URL, payload)
      setSupportStatus(data)
      setSupportAction(null)
      setSuccess(data.message || (revoke ? 'Sesión de soporte revocada.' : 'Sesión de soporte activada.'))
      supportHeading.current?.focus()
    } catch (err) {
      setSupportError(normalizeCommercialApiError(err))
    } finally {
      setLoadingSupport(false)
    }
  }

  async function loadCommercialConfig() {
    if (!tenantId) {
      setError('Debes indicar un ID de institución (UUID).')
      return
    }

    setLoadingCommercial(true)
    resetMessages()
    try {
      const { data } = await api.get(`/api/v1/auth/tenants/${tenantId}/commercial/`)
      applyCommercialState(data)
      setAuditOffset(0)
      await loadCommercialAudits(20, false, 0)
      setSuccess('Configuración comercial cargada.')
    } catch (err) {
      setError(normalizeCommercialApiError(err))
      setCommercial(null)
      setAudits([])
      setAuditTotalCount(0)
    } finally {
      setLoadingCommercial(false)
    }
  }

  async function loadCommercialAudits(limit = auditLimit, clearMessages = true, offset = auditOffset) {
    if (!tenantId) {
      return
    }

    setLoadingAudits(true)
    if (clearMessages) {
      resetMessages()
    }

    try {
      const { data } = await api.get(
        `/api/v1/auth/tenants/${tenantId}/commercial-audits/`,
        {
          params: {
            limit,
            offset,
            actor_email: auditActorEmail || undefined,
            action: auditAction || undefined,
            order: auditOrder,
            date_from: auditDateFrom || undefined,
            date_to: auditDateTo || undefined,
          },
        }
      )
      setAudits(Array.isArray(data?.results) ? data.results : [])
      setAuditOffset(data?.offset || 0)
      setAuditTotalCount(data?.total_count || 0)
      setExpandedAuditId(null)
    } catch (err) {
      setError(normalizeCommercialApiError(err))
      setAudits([])
      setAuditTotalCount(0)
    } finally {
      setLoadingAudits(false)
    }
  }

  async function applyAuditFilters() {
    await loadCommercialAudits(auditLimit, true, 0)
  }

  async function goToPreviousAuditPage() {
    const previousOffset = Math.max(0, auditOffset - auditLimit)
    await loadCommercialAudits(auditLimit, true, previousOffset)
  }

  async function goToNextAuditPage() {
    const nextOffset = auditOffset + auditLimit
    await loadCommercialAudits(auditLimit, true, nextOffset)
  }

  function exportAuditsJson() {
    if (!audits.length) {
      setError('No hay auditoría para exportar.')
      return
    }

    const exportData = {
      institution_id: tenantId,
      exported_at: new Date().toISOString(),
      filters: {
        limit: auditLimit,
        actor_email: auditActorEmail || null,
        action: auditAction || null,
        order: auditOrder,
        date_from: auditDateFrom || null,
        date_to: auditDateTo || null,
      },
      results: audits,
    }

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `institution-commercial-audits-${tenantId}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  async function saveCommercialConfig(event) {
    event.preventDefault()
    if (!tenantId) {
      setError('Debes indicar un ID de institución (UUID).')
      return
    }

    setSavingCommercial(true)
    resetMessages()
    try {
      const payload = {
        plan,
        max_subjects: maxSubjects === '' ? null : Number(maxSubjects),
        max_students: maxStudents === '' ? null : Number(maxStudents),
        max_teachers: maxTeachers === '' ? null : Number(maxTeachers),
        max_members: maxMembers === '' ? null : Number(maxMembers),
        reset_to_plan_defaults: resetDefaults,
        reason,
      }
      const { data } = await api.patch(
        `/api/v1/auth/tenants/${tenantId}/commercial/`,
        payload
      )
      applyCommercialState(data.tenant)
      setAuditOffset(0)
      await loadCommercialAudits(20, false, 0)
      setSuccess(data.message || 'Configuración comercial actualizada.')
      setResetDefaults(false)
    } catch (err) {
      setError(normalizeCommercialApiError(err))
    } finally {
      setSavingCommercial(false)
    }
  }

  if (!isGlobalAdmin) {
    return (
      <div className="card">
        <h2>Acceso restringido</h2>
        <p>Esta sección está disponible solo para administradores globales.</p>
      </div>
    )
  }

  return (
    <div className="commercial-admin">
      <div className="card">
        <h1>Operación comercial por institución</h1>
        <p className="notice">
          Para gestionar planes y cuotas, necesitas una sesión de soporte activa.
        </p>
      </div>

      {success ? <div className="alert success" role="status">{success}</div> : null}
      {error ? <div className="alert error">{error}</div> : null}

      <div className="grid cols-2 grid-stack-mobile">
        <section className="card" aria-labelledby="support-heading">
          <h3 id="support-heading" ref={supportHeading} tabIndex={-1}>Acceso de soporte</h3>
          <p role="status">
            Estado actual:{' '}
            <strong>
              {supportStatus ? (supportActive ? 'Activo' : 'Inactivo') : loadingSupport ? 'Consultando…' : 'Sin confirmar'}
            </strong>
          </p>
          {supportExpiresAt && (
            <p className="notice">
              Expira: <time dateTime={supportExpiresAt}>{new Date(supportExpiresAt).toLocaleString('es-CO')}</time>
            </p>
          )}

          <div className="dashboard-actions">
            {supportStatus && (supportActive ? ['revoke', 'renew'] : ['activate']).map((action) => (
              <button
                key={action}
                className={action === 'revoke' ? 'btn danger' : action === 'renew' ? 'btn secondary' : 'btn'}
                type="button"
                aria-expanded={supportAction === action}
                aria-controls="support-action-panel"
                onClick={(event) => toggleSupportAction(action, event)}
                disabled={loadingSupport}
              >
                {SUPPORT_ACTIONS[action].label}
              </button>
            ))}
            <button className="btn secondary" type="button" onClick={() => loadSupportStatus()} disabled={loadingSupport || Boolean(supportAction)}>
              Consultar estado
            </button>
          </div>

          <div id="support-action-panel">
            {supportAction && (
              <form
                key={supportAction}
                aria-label={SUPPORT_ACTIONS[supportAction].label}
                method="post"
                onSubmit={submitSupportAction}
                style={{ marginBlockStart: 'var(--space-md)', gap: 'var(--space-sm)' }}
              >
                <div className="form-group">
                  <label htmlFor="support-reason">Motivo (auditoría)</label>
                  <textarea
                    id="support-reason"
                    name="reason"
                    ref={focusSupportReason}
                    value={supportReason}
                    onChange={(event) => setSupportReason(event.target.value)}
                    rows={3}
                    required
                    minLength={10}
                    maxLength={500}
                    readOnly={loadingSupport}
                  />
                </div>
                {supportAction !== 'revoke' && (
                  <div className="form-group">
                    <label htmlFor="support-duration">Duración en minutos</label>
                    <input
                      id="support-duration"
                      name="duration_minutes"
                      type="number"
                      min={1}
                      max={240}
                      value={supportDuration}
                      onChange={(event) => setSupportDuration(event.target.value)}
                      required
                      readOnly={loadingSupport}
                    />
                  </div>
                )}
                <div className="dashboard-actions">
                  <button className={supportAction === 'revoke' ? 'btn danger' : 'btn'} type="submit" disabled={loadingSupport}>
                    {loadingSupport ? 'Procesando…' : SUPPORT_ACTIONS[supportAction].confirm}
                  </button>
                  <button className="btn secondary" type="button" onClick={cancelSupportAction} disabled={loadingSupport}>
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </div>
          {supportError && <p className="alert error" role="alert">{supportError}</p>}
        </section>

        <div className="card">
          <h3>Seleccionar institución</h3>
          <div className="form-group">
            <label htmlFor="tenant-preset">Desde mis instituciones</label>
            <select
              id="tenant-preset"
              value={tenantOptions.some((x) => x.id === tenantId) ? tenantId : ''}
              onChange={(event) => setTenantId(event.target.value)}
            >
              <option value="">Selecciona una institución</option>
              {tenantOptions.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="tenant-id-input">ID de institución (UUID)</label>
            <input
              id="tenant-id-input"
              type="text"
              value={tenantId}
              onChange={(event) => setTenantId(event.target.value.trim())}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            />
          </div>

          <button className="btn secondary" type="button" onClick={loadCommercialConfig} disabled={loadingCommercial}>
            {loadingCommercial ? 'Cargando...' : 'Cargar configuración comercial'}
          </button>

          {commercial ? (
            <p className="notice" style={{ marginTop: 'var(--space-md)' }}>
              Institución cargada: <strong>{commercial.name}</strong> ({commercial.slug})
            </p>
          ) : null}
        </div>
      </div>

      <details className="card card--static">
        <summary className="disclosure-label">Editar plan y cuotas</summary>
        <form onSubmit={saveCommercialConfig}>
          <div className="grid cols-2 grid-stack-mobile">
            <div className="form-group">
              <label htmlFor="plan">Plan</label>
              <select id="plan" value={plan} onChange={(event) => setPlan(event.target.value)}>
                {PLAN_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="max-subjects">Max materias</label>
              <input
                id="max-subjects"
                type="number"
                min={0}
                value={maxSubjects}
                onChange={(event) => setMaxSubjects(event.target.value)}
                placeholder="Vacío/null o 0 = sin límite"
              />
            </div>

            <div className="form-group">
              <label htmlFor="max-students">Max estudiantes</label>
              <input
                id="max-students"
                type="number"
                min={0}
                value={maxStudents}
                onChange={(event) => setMaxStudents(event.target.value)}
                placeholder="Vacío/null o 0 = sin límite"
              />
            </div>

            <div className="form-group">
              <label htmlFor="max-teachers">Max docentes</label>
              <input
                id="max-teachers"
                type="number"
                min={0}
                value={maxTeachers}
                onChange={(event) => setMaxTeachers(event.target.value)}
                placeholder="Vacío/null o 0 = sin límite"
              />
            </div>

            <div className="form-group">
              <label htmlFor="max-members">Max miembros</label>
              <input
                id="max-members"
                type="number"
                min={0}
                value={maxMembers}
                onChange={(event) => setMaxMembers(event.target.value)}
                placeholder="Vacío/null o 0 = sin límite"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="commercial-reason">Motivo del cambio (auditoría)</label>
            <textarea
              id="commercial-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              required
              minLength={10}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)' }}>
            <input
              type="checkbox"
              checked={resetDefaults}
              onChange={(event) => setResetDefaults(event.target.checked)}
            />
            Reaplicar cuotas por defecto del plan antes de guardar
          </label>

          <button className="btn" type="submit" disabled={savingCommercial || !tenantId}>
            {savingCommercial ? 'Guardando...' : 'Guardar configuración comercial'}
          </button>
        </form>
      </details>

      <details className="card card--static">
        <summary className="disclosure-label">Auditoría comercial</summary>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
            <button
              className="btn secondary"
              type="button"
              onClick={() => loadCommercialAudits(auditLimit, true, auditOffset)}
              disabled={loadingAudits || !tenantId}
            >
              {loadingAudits ? 'Recargando...' : 'Recargar auditoría'}
            </button>
          </div>
        </div>

        <div className="grid cols-2 grid-stack-mobile" style={{ marginTop: 'var(--space-md)' }}>
          <div className="form-group">
            <label htmlFor="audit-limit">Límite</label>
            <select
              id="audit-limit"
              value={auditLimit}
              onChange={(event) => setAuditLimit(Number(event.target.value))}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="audit-actor">Actor (email contiene)</label>
            <input
              id="audit-actor"
              type="text"
              value={auditActorEmail}
              onChange={(event) => setAuditActorEmail(event.target.value)}
              placeholder="ej: ops@"
            />
          </div>
          <div className="form-group">
            <label htmlFor="audit-action">Acción</label>
            <select
              id="audit-action"
              value={auditAction}
              onChange={(event) => setAuditAction(event.target.value)}
            >
              <option value="">Todas</option>
              <option value="UPDATE">UPDATE</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="audit-order">Orden fecha</label>
            <select
              id="audit-order"
              value={auditOrder}
              onChange={(event) => setAuditOrder(event.target.value)}
            >
              <option value="desc">Más reciente primero</option>
              <option value="asc">Más antiguo primero</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="audit-date-from">Fecha desde</label>
            <input
              id="audit-date-from"
              type="date"
              value={auditDateFrom}
              onChange={(event) => setAuditDateFrom(event.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="audit-date-to">Fecha hasta</label>
            <input
              id="audit-date-to"
              type="date"
              value={auditDateTo}
              onChange={(event) => setAuditDateTo(event.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
          <button
            className="btn secondary"
            type="button"
            onClick={applyAuditFilters}
            disabled={loadingAudits || !tenantId}
          >
            Aplicar filtros
          </button>
          <button
            className="btn secondary"
            type="button"
            onClick={goToPreviousAuditPage}
            disabled={loadingAudits || auditOffset <= 0}
          >
            Anterior
          </button>
          <button
            className="btn secondary"
            type="button"
            onClick={goToNextAuditPage}
            disabled={loadingAudits || (auditOffset + audits.length) >= auditTotalCount}
          >
            Siguiente
          </button>
          <span className="notice" style={{ alignSelf: 'center' }}>
            Mostrando {audits.length ? (auditOffset + 1) : 0}-{auditOffset + audits.length} de {auditTotalCount}
          </span>
        </div>

        {audits.length === 0 ? (
          <p className="notice" style={{ marginTop: 'var(--space-md)' }}>
            No hay cambios comerciales registrados para esta institución.
          </p>
        ) : (
          <div className="table-container" style={{ marginTop: 'var(--space-md)' }}>
            <table className="table mobile-card-view">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Actor</th>
                  <th>Motivo</th>
                  <th>Cambio</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {audits.map((audit) => (
                  <Fragment key={audit.id}>
                    <tr>
                      <td data-label="Fecha">{new Date(audit.created_at).toLocaleString()}</td>
                      <td data-label="Actor">{audit.actor_email}</td>
                      <td data-label="Motivo">{audit.reason}</td>
                      <td data-label="Cambio">
                        <code>
                          {`${audit.previous_data?.plan || '-'} -> ${audit.new_data?.plan || '-'}`}
                        </code>
                      </td>
                      <td data-label="Detalle">
                        <button
                          type="button"
                          className="btn secondary"
                          onClick={() =>
                            setExpandedAuditId(expandedAuditId === audit.id ? null : audit.id)
                          }
                        >
                          {expandedAuditId === audit.id ? 'Ocultar' : 'Ver'}
                        </button>
                      </td>
                    </tr>
                    {expandedAuditId === audit.id ? (
                      <tr>
                        <td colSpan={5}>
                          <div style={{ display: 'grid', gap: 'var(--space-sm)' }}>
                            <div>
                              <strong>Previous Data</strong>
                              <pre>{JSON.stringify(audit.previous_data, null, 2)}</pre>
                            </div>
                            <div>
                              <strong>New Data</strong>
                              <pre>{JSON.stringify(audit.new_data, null, 2)}</pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </div>
  )
}
