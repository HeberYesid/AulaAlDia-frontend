import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { api } from '../api/axios'
import { showPasswordChangeToast } from '../utils/toast'
import { useAuth } from '../state/AuthContext'
import { useTour } from '../state/TourContext'
import ThemeToggle from '../components/ThemeToggle'
import { useTheme } from '../state/ThemeContext'
import { getApiErrorMessage } from '../utils/apiErrorMessage'
import './UserProfile.css'

export default function UserProfile() {
  const { updateUser, logout, lastLoginAt, lastLoginIp } = useAuth()
  const { isActive, status, startOrResumeTour, restartTour } = useTour()
  const { isDark } = useTheme()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const passwordSummaryRef = useRef(null)
  const timeoutSummaryRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  // Form states
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  
  // Password change states
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Session timeout states
  const [sessionTimeout, setSessionTimeout] = useState(30)
  const [tutorInvitationStatus, setTutorInvitationStatus] = useState(null)
  const [tutorInviteEmail, setTutorInviteEmail] = useState('')
  const [isSubmittingTutorInvite, setIsSubmittingTutorInvite] = useState(false)
  const [highlightTutorSection, setHighlightTutorSection] = useState(false)

  const loadTutorInvitationStatus = useCallback(async () => {
    try {
      const response = await api.get('/api/v1/auth/student-tutor-invitation/')
      setTutorInvitationStatus(response.data)
      setTutorInviteEmail(response.data.pending_invitation?.email || '')
    } catch {
      setTutorInvitationStatus(null)
      setTutorInviteEmail('')
    }
  }, [])

  const loadUserProfile = useCallback(async () => {
    setLoading(true)
    try {
      const response = await api.get('/api/v1/auth/profile/')
      setUser(response.data)
      setFirstName(response.data.first_name)
      setLastName(response.data.last_name)
      setEmail(response.data.email)
      setSessionTimeout(response.data.session_timeout || 30)

      if (response.data.role === 'STUDENT') {
        await loadTutorInvitationStatus()
      } else {
        setTutorInvitationStatus(null)
        setTutorInviteEmail('')
      }
    } catch (err) {
      console.error('Error loading profile:', err)
      setError(getApiErrorMessage(err, {
        action: 'cargar tu perfil',
        fallback: 'No se pudo cargar tu perfil. Intentalo nuevamente en unos minutos.',
      }))
    } finally {
      setLoading(false)
    }
  }, [loadTutorInvitationStatus])

  useEffect(() => {
    loadUserProfile()
  }, [loadUserProfile])

  // Mover suavemente hacia la sección si hay un hash en la URL y resaltarla
  useEffect(() => {
    if (!loading && user && location.hash) {
      setTimeout(() => {
        const id = location.hash.replace('#', '')
        const element = document.getElementById(id)
        if (element) {
          if (id === 'tutor-invite-section') {
            element.open = true
            setHighlightTutorSection(true)
            setTimeout(() => setHighlightTutorSection(false), 3000)
          }
          element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 100)
    }
  }, [loading, user, location.hash])

  async function handleUpdateProfile(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    
    try {
      const response = await api.patch('/api/v1/auth/profile/', {
        first_name: firstName,
        last_name: lastName
      })
      setUser(response.data)
      setSuccess('Perfil actualizado correctamente')
      setEditing(false)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error('Error updating profile:', err)
      setError(getApiErrorMessage(err, {
        action: 'actualizar tu perfil',
        fallback: 'No se pudo actualizar tu perfil. Verifica nombre y apellido e intentalo de nuevo.',
      }))
    }
  }

  function clearPasswordForm() {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }

  function closeSetting(summary) {
    if (!summary) return
    const details = summary.parentElement
    const hadFocus = details.contains(document.activeElement)
    details.open = false
    if (hadFocus) summary.focus()
  }

  async function handleChangePassword(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden')
      return
    }

    if (newPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres')
      return
    }

    try {
      await api.post('/api/v1/auth/change-password/', {
        current_password: currentPassword,
        new_password: newPassword
      })
      
      // Mostrar toast de seguridad
      showPasswordChangeToast()
      
      // Limpiar formulario
      clearPasswordForm()
      closeSetting(passwordSummaryRef.current)
      
      // Mensaje de éxito temporal
      setSuccess('Contraseña cambiada correctamente')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error('Error changing password:', err)
      setError(err.response?.data?.current_password?.[0] || getApiErrorMessage(err, {
        action: 'cambiar tu contrasena',
        fallback: 'No se pudo cambiar tu contrasena. Verifica la contrasena actual y los requisitos de seguridad.',
      }))
    }
  }

  async function handleUpdateTimeout(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (sessionTimeout < 5 || sessionTimeout > 120) {
      setError('El timeout debe estar entre 5 y 120 minutos')
      return
    }

    try {
      const response = await api.patch('/api/v1/auth/profile/', {
        session_timeout: sessionTimeout
      })
      setUser(response.data)
      updateUser(response.data) // Actualizar en AuthContext
      setSuccess('Tiempo de sesión actualizado correctamente')
      closeSetting(timeoutSummaryRef.current)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error('Error updating timeout:', err)
      setError(err.response?.data?.session_timeout?.[0] || getApiErrorMessage(err, {
        action: 'actualizar el tiempo de sesion',
        fallback: 'No se pudo actualizar el tiempo de sesion. Debe estar entre 5 y 120 minutos.',
      }))
    }
  }

  async function handleInviteTutor(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!tutorInviteEmail) {
      setError('Debes ingresar el correo del acudiente.')
      return
    }

    setIsSubmittingTutorInvite(true)
    try {
      const response = await api.post('/api/v1/auth/student-tutor-invitation/', {
        email: tutorInviteEmail,
      })

      const invitationCode = response.data?.invitation_code
      const tenantId = response.data?.tenant_id || user?.active_tenant_id || null

      if (invitationCode) {
        const params = new URLSearchParams({ code: invitationCode })
        if (tenantId) {
          params.set('tenant_id', tenantId)
        }
        const registerTutorUrl = `/register-tutor?${params.toString()}`

        await logout()

        // Intentamos navegación SPA y dejamos fallback por si el logout desmonta la vista
        navigate(registerTutorUrl, { replace: true })

        window.setTimeout(() => {
          if (!window.location.pathname.startsWith('/register-tutor')) {
            window.history.replaceState(null, '', registerTutorUrl)
            window.dispatchEvent(new PopStateEvent('popstate'))
          }
        }, 0)

        return
      }

      setSuccess(response.data.message || 'Invitacion enviada correctamente.')
      await loadTutorInvitationStatus()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error('Error inviting tutor:', err)
      setError(err.response?.data?.email?.[0] || getApiErrorMessage(err, {
        action: 'enviar la invitacion al acudiente',
        fallback: 'No se pudo enviar la invitacion al acudiente. Verifica el correo e intentalo nuevamente.',
      }))
    } finally {
      setIsSubmittingTutorInvite(false)
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card">
          <div className="loading">
            <div className="spinner"></div>
            <span>Cargando perfil...</span>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="container">
        <div className="card">
          <p className="user-profile__error-text">Error: No se pudo cargar el perfil</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container user-profile">
      {/* Header */}
      <div className="profile-header user-profile__header">
        <button 
          onClick={() => navigate(-1)} 
          className="btn secondary user-profile__compact-btn"
        >
          ← Volver
        </button>
        <h1 className="user-profile__title">
          Mi Perfil
        </h1>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="alert success user-profile__alert" role="status">
          {success}
        </div>
      )}
      {error && (
        <div className="alert error user-profile__alert" role="alert">
          {error}
        </div>
      )}

      {/* Profile Information Card */}
      <div className="card">
        <div className="card-header user-profile__card-header">
          <h2 className="user-profile__section-title">Información Personal</h2>
          {!editing && (
            <button 
              onClick={() => setEditing(true)} 
              className="btn secondary user-profile__compact-btn"
            >
              Editar
            </button>
          )}
        </div>

        {editing ? (
          // Edit Form
          <form onSubmit={handleUpdateProfile}>
            <div className="user-profile__stack">
              <div className="form-group">
                <label htmlFor="profile-first-name"><strong>Nombre</strong></label>
                <input
                  id="profile-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Tu nombre"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-last-name"><strong>Apellido</strong></label>
                <input
                  id="profile-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Tu apellido"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-email"><strong>Email</strong></label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  disabled
                  className="user-profile__readonly-input"
                />
                <p className="notice user-profile__notice-top">
                  El email no se puede modificar
                </p>
              </div>

              <div className="user-profile__actions">
                <button type="submit" className="btn user-profile__action-btn">
                  Guardar Cambios
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    setEditing(false)
                    setFirstName(user.first_name)
                    setLastName(user.last_name)
                    setError('')
                  }} 
                  className="btn secondary user-profile__action-btn"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        ) : (
          // View Mode
          <dl className="user-profile__info-grid">
            <div>
              <dt className="user-profile__info-label">Nombre completo</dt>
              <dd className="user-profile__info-value">{user.first_name} {user.last_name}</dd>
            </div>
            <div>
              <dt className="user-profile__info-label">Correo</dt>
              <dd className="user-profile__info-value">{user.email}</dd>
            </div>
            <div>
              <dt className="user-profile__info-label">Rol</dt>
              <dd className="user-profile__info-value">
                {user.role === 'TEACHER' ? 'Profesor' : user.role === 'ADMIN' ? 'Administrador' : user.role === 'TUTOR' ? 'Acudiente' : 'Estudiante'}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {user.role === 'STUDENT' && (
        <details
          className={`card card--static user-profile__tutor-card ${highlightTutorSection ? 'user-profile__tutor-card--highlight' : ''}`}
          id="tutor-invite-section"
        >
          <summary className="disclosure-label">
            {tutorInvitationStatus?.has_tutor ? 'Acudiente vinculado' : 'Invitar acudiente'}
            {tutorInvitationStatus?.pending_invitation && !tutorInvitationStatus.has_tutor && (
              <span className="user-profile__summary-note">Invitación pendiente</span>
            )}
          </summary>
          {tutorInvitationStatus?.has_tutor ? (
            <div className="record-details">
              {tutorInvitationStatus.tutor?.name && <p>{tutorInvitationStatus.tutor.name}</p>}
              {tutorInvitationStatus.tutor?.email && <p>{tutorInvitationStatus.tutor.email}</p>}
            </div>
          ) : (
            <form onSubmit={handleInviteTutor}>
              <div className="form-group">
                <label htmlFor="tutor-invite-email"><strong>Correo del acudiente</strong></label>
                <input
                  id="tutor-invite-email"
                  type="email"
                  value={tutorInviteEmail}
                  onChange={(event) => setTutorInviteEmail(event.target.value)}
                  placeholder="acudiente@correo.com"
                  required
                />
              </div>
              <button type="submit" className="btn" disabled={isSubmittingTutorInvite}>
                {isSubmittingTutorInvite
                  ? 'Enviando invitación...'
                  : tutorInvitationStatus?.pending_invitation
                    ? 'Reenviar invitación'
                    : 'Enviar invitación'}
              </button>
            </form>
          )}
        </details>
      )}

      <section className="card card--static user-profile__settings" aria-labelledby="profile-settings">
        <h2 id="profile-settings" className="user-profile__section-title">Ajustes de la cuenta</h2>

        <details>
          <summary
            ref={passwordSummaryRef}
            className="disclosure-label"
            onClick={(event) => {
              if (event.currentTarget.parentElement.open) clearPasswordForm()
            }}
          >
            Cambiar contraseña
          </summary>
          <form onSubmit={handleChangePassword}>
            <div className="user-profile__stack">
              <div className="form-group">
                <label htmlFor="profile-current-password"><strong>Contraseña actual</strong></label>
                <input
                  id="profile-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña actual"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-new-password"><strong>Nueva Contraseña</strong></label>
                <input
                  id="profile-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-confirm-password"><strong>Confirmar Nueva Contraseña</strong></label>
                <input
                  id="profile-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la nueva contraseña"
                  required
                />
              </div>

              <div className="user-profile__actions">
                <button type="submit" className="btn user-profile__action-btn">
                  Cambiar Contraseña
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    clearPasswordForm()
                    closeSetting(passwordSummaryRef.current)
                    setError('')
                  }} 
                  className="btn secondary user-profile__action-btn"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        </details>

        <details>
          <summary
            ref={timeoutSummaryRef}
            className="disclosure-label"
            onClick={(event) => {
              if (event.currentTarget.parentElement.open) setSessionTimeout(user.session_timeout || 30)
            }}
          >
            Tiempo de sesión
          </summary>
          <form onSubmit={handleUpdateTimeout}>
            <div className="user-profile__stack">
              <div className="form-group">
                <label htmlFor="profile-session-timeout"><strong>Tiempo de inactividad (minutos)</strong></label>
                <input
                  id="profile-session-timeout"
                  type="number"
                  min="5"
                  max="120"
                  value={sessionTimeout}
                  onChange={(e) => setSessionTimeout(e.target.value === '' ? '' : Number(e.target.value))}
                  aria-describedby="profile-session-help"
                  required
                />
                <p id="profile-session-help" className="notice user-profile__notice-top">
                  Tu sesión se cerrará después de este tiempo sin actividad. Elige entre 5 y 120 minutos.
                </p>
              </div>

              <details>
                <summary className="disclosure-label">Valores recomendados</summary>
                <ul className="user-profile__timeout-list">
                  <li>5-15 minutos: Alta seguridad (dispositivos compartidos)</li>
                  <li>30 minutos: Balance seguridad/comodidad (recomendado)</li>
                  <li>60-120 minutos: Máxima comodidad (dispositivos personales)</li>
                </ul>
              </details>

              <div className="user-profile__actions">
                <button type="submit" className="btn user-profile__action-btn">
                  Guardar
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    setSessionTimeout(user.session_timeout || 30)
                    closeSetting(timeoutSummaryRef.current)
                    setError('')
                  }} 
                  className="btn secondary user-profile__action-btn"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        </details>

        <details>
          <summary className="disclosure-label">Datos de la cuenta</summary>
          <div className="record-details">
            <p>Correo electrónico: <strong>{user.is_verified ? 'Verificado' : 'Pendiente'}</strong></p>
            {lastLoginAt && <p>Último acceso: <time dateTime={lastLoginAt}>{new Date(lastLoginAt).toLocaleString('es-CO')}</time></p>}
            {lastLoginIp && <p>Dirección IP: {lastLoginIp}</p>}
          </div>
        </details>

        <details>
          <summary className="disclosure-label">Apariencia</summary>
          <div className="user-profile__appearance-row">
            <p>Actualmente: {isDark ? 'Modo oscuro' : 'Modo claro'}</p>
            <ThemeToggle />
          </div>
        </details>

        <details>
          <summary className="disclosure-label">Recorrido guiado</summary>
          <button
            type="button"
            onClick={() => {
              if (status === 'completed' || isActive) {
                restartTour()
              } else {
                startOrResumeTour()
              }
              navigate(user.role === 'ADMIN' ? '/admin/dashboard' : '/')
            }}
            className="btn secondary"
          >
            {status === 'paused' ? 'Continuar recorrido' : status === 'idle' ? 'Iniciar recorrido' : 'Reiniciar recorrido'}
          </button>
        </details>
      </section>
    </div>
  )
}
