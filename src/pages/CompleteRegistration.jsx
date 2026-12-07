import { useState, useEffect } from 'react'
import { useNavigate, Link, useLocation } from 'react-router-dom'
import { useAuth } from '../state/AuthContext'
import { api, setApiActiveTenantId } from '../api/axios'
import { getApiErrorMessage } from '../utils/apiErrorMessage'

/**
 * Optional post-Google-auth step.
 * New users who signed in with Google land here so they can complete
 * a restricted teacher or caregiver invitation using a valid code.
 */
export default function CompleteRegistration() {
  const { updateUser, user, activeTenantId } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [invitationCode, setInvitationCode] = useState(new URLSearchParams(location.search).get('code')?.trim().toUpperCase() || '')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const tenantIdFromQuery = new URLSearchParams(location.search).get('tenant_id')?.trim() || null
  const homePath = user?.role === 'ADMIN' ? '/admin/dashboard' : '/'

  useEffect(() => {
    if (!tenantIdFromQuery) return

    setApiActiveTenantId(tenantIdFromQuery)
  }, [tenantIdFromQuery])

  async function handleUpgrade(e) {
    e.preventDefault()
    setError('')

    if (!invitationCode) {
      setError('Ingresa un código de invitación válido.')
      return
    }

    setIsLoading(true)
    try {
      const { data } = await api.post('/api/v1/auth/complete-google-registration/', {
        invitation_code: invitationCode,
      })
      updateUser(data.user)
      navigate('/')
    } catch (err) {
      const d = err.response?.data
      setError(d?.error || d?.detail || getApiErrorMessage(err, {
        action: 'aplicar la invitación',
        fallback: 'No se pudo aplicar la invitación. Verifica el código e inténtalo de nuevo.',
      }))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card fade-in">
        <div className="auth-header">
          <h1>Completar registro</h1>
          <p>Ingresa el código que recibiste por correo.</p>
        </div>

        <form onSubmit={handleUpgrade} className="auth-form">
          <div className="form-group">
            <label htmlFor="complete-registration-code">Código de invitación</label>
            <input
              id="complete-registration-code"
              value={invitationCode}
              onChange={(event) => setInvitationCode(event.target.value.toUpperCase())}
              type="text"
              spellCheck={false}
              required
            />
          </div>

          {error && (
            <div className="alert error" role="alert">{error}</div>
          )}

          <button
            className="btn auth-btn"
            type="submit"
            disabled={isLoading || !invitationCode}
          >
            {isLoading ? (
              <><div className="spinner" aria-hidden="true"></div>Validando invitación...</>
            ) : (
              'Aplicar invitación'
            )}
          </button>
        </form>

        <div className="auth-footer">
          <Link className="u-link" to={homePath}>
            {user?.role === 'STUDENT' ? 'Continuar como estudiante' : 'Volver al inicio'}
          </Link>
        </div>

        <details className="record-details">
          <summary className="disclosure-label">Ayuda con la invitación</summary>
          <p>La invitación indica si tendrás acceso como docente o acudiente y a qué institución corresponde.</p>
          {(tenantIdFromQuery || activeTenantId) && (
            <p>El código debe corresponder a la institución activa para este registro.</p>
          )}
        </details>
      </div>
    </div>
  )
}
