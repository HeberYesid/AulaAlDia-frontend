import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../state/AuthContext'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { GoogleLogin } from '@react-oauth/google'
import { ArrowRight, BookOpen, Eye, EyeOff } from 'lucide-react'
import { setApiActiveTenantId } from '../api/axios'
import { getApiErrorMessage } from '../utils/apiErrorMessage'
import './Login.css'

function formatRetryAfter(seconds) {
  const totalSeconds = Math.max(0, Number(seconds) || 0)
  const minutes = Math.floor(totalSeconds / 60)
  const remainingSeconds = totalSeconds % 60

  if (minutes === 0) {
    return `${remainingSeconds}s`
  }

  return `${minutes}m ${String(remainingSeconds).padStart(2, '0')}s`
}

export default function Login() {
  const { login, googleLogin, user } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showVerifyLink, setShowVerifyLink] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [retryAfter, setRetryAfter] = useState(0)
  const navigate = useNavigate()
  const location = useLocation()
  const fromPath = location.state?.from?.pathname
  const tenantIdFromQuery = new URLSearchParams(location.search).get('tenant_id')?.trim() || null
  const authQuerySuffix = tenantIdFromQuery ? `?tenant_id=${encodeURIComponent(tenantIdFromQuery)}` : ''
  const isLockedOut = retryAfter > 0
  const isGoogleSignInEnabled = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim())

  useEffect(() => {
    if (!tenantIdFromQuery) return

    setApiActiveTenantId(tenantIdFromQuery)
  }, [tenantIdFromQuery])

  const getPostLoginPath = useCallback(() => {
    if (fromPath && fromPath !== '/login') {
      return fromPath
    }

    try {
      const raw = localStorage.getItem('auth')
      if (!raw) return '/'
      const auth = JSON.parse(raw)
      const role = auth?.user?.role || user?.role
      return role === 'ADMIN' ? '/admin/dashboard' : '/'
    } catch {
      return user?.role === 'ADMIN' ? '/admin/dashboard' : '/'
    }
  }, [fromPath, user?.role])

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      setIsLoading(true)
      const data = await googleLogin(credentialResponse.credential)
      if (data?.is_new_user) {
        // New users can optionally upgrade their role (Teacher/Tutor) on the next page
        navigate(`/complete-registration${authQuerySuffix}`)
      } else {
        navigate(getPostLoginPath())
      }
    } catch (err) {
      console.error('Google Login Error:', err)
      const errorMessage = getApiErrorMessage(err, {
        action: 'iniciar sesion con Google',
        fallback: 'No se pudo iniciar sesion con Google. Verifica tu cuenta e intentalo nuevamente.',
      })
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleError = () => {
    setError('No se pudo iniciar sesion con Google. Verifica tu cuenta e intentalo nuevamente.')
  }

  useEffect(() => {
    if (user) {
      navigate(getPostLoginPath(), { replace: true })
    }
  }, [user, navigate, getPostLoginPath])

  useEffect(() => {
    if (location.state?.message) {
      setMessage(location.state.message)
    }
    if (location.state?.email) {
      setEmail(location.state.email)
    }
  }, [location.state])

  useEffect(() => {
    if (!retryAfter) return undefined

    const intervalId = window.setInterval(() => {
      setRetryAfter((current) => {
        if (current <= 1) {
          window.clearInterval(intervalId)
          return 0
        }

        return current - 1
      })
    }, 1000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [retryAfter])

  async function onSubmit(e) {
    e.preventDefault()
    if (isLoading || isLockedOut) return

    setError('')
    setShowVerifyLink(false)
    setIsLoading(true)

    try {
      await login(email, password)
      navigate(getPostLoginPath())
    } catch (err) {
      const retryAfterSeconds = Number(err.response?.data?.retry_after || 0)
      const errorMessage = getApiErrorMessage(err, {
        action: 'iniciar sesión',
        fallback: 'No se pudo iniciar sesión. Inténtalo de nuevo.',
      })
      setError(/^credenciales inv[aá]lidas\.?$/i.test(errorMessage.trim())
        ? 'Credenciales inválidas. Revisa tu correo y contraseña e inténtalo de nuevo.'
        : errorMessage)

      if (retryAfterSeconds > 0) {
        setRetryAfter(retryAfterSeconds)
      }

      if (errorMessage.includes('verificar tu correo')) {
        setShowVerifyLink(true)
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-page__cover">
        <Link to="/home" className="login-page__brand">
          <span className="login-page__brand-mark"><BookOpen size={20} aria-hidden="true" /></span>
          AulaAlDía
        </Link>
        <div className="login-page__intro">
          <p className="login-page__headline">El día a día en el aula.</p>
          <p className="login-page__description">Consulta tus materias, entregas y calificaciones en el espacio de tu colegio.</p>
        </div>
        <svg className="login-page__illustration" viewBox="0 30 432 204" aria-hidden="true" focusable="false">
          <path d="M13 210h406M43 221h346" stroke="currentColor" opacity=".36" />
          <path d="M216 194c-37-27-100-35-173-15V56c73-20 136-12 173 15 37-27 100-35 173-15v123c-73-20-136-12-173 15Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M216 194V71M43 64l-16 5v124c71-19 138-16 181 8h16c43-24 110-27 181-8V69l-16-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M72 83c44-11 82-7 114 6M72 105c44-11 82-7 114 6M72 127c44-11 82-7 114 6M72 149c44-11 82-7 114 6M247 89c34-14 70-17 113-6M247 111c34-14 70-17 113-6M247 133c34-14 70-17 113-6M247 155c19-8 39-12 61-12" fill="none" stroke="currentColor" strokeWidth="1.25" opacity=".55" />
          <path d="M327 53v36l10-8 10 6V51a146 146 0 0 0-20 2Z" fill="currentColor" />
        </svg>
      </div>

      <div className="login-page__content">
        <header className="login-page__header">
          <h1>Iniciar sesión</h1>
          <p>Entra con el correo de tu cuenta.</p>
        </header>

        <form onSubmit={onSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="login-email">Correo electrónico</label>
            <input
              id="login-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group login-page__password-group">
            <label htmlFor="login-password">Contraseña</label>
            <div className="login-page__password">
              <input
                id="login-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="auth-feedback">
            {message && (
              <div className="alert success" role="status" aria-live="polite">
                {message}
              </div>
            )}

            {error && (
              <div className="alert error" role="alert" aria-live="assertive">
                {error}
                {showVerifyLink && (
                  <div className="login-page__verify">
                    <Link
                      to="/verify-code"
                      state={{ email }}
                      className="link"
                    >
                      Verificar mi correo con código
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          <Link to="/forgot-password" className="login-page__recovery">
            ¿Olvidaste tu contraseña?
          </Link>

          {!isLockedOut ? (
            <button
              className="btn auth-btn login-page__submit"
              type="submit"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <div className="spinner" aria-hidden="true"></div>
                  Iniciando sesión...
                </>
              ) : (
                <>Entrar <ArrowRight size={18} aria-hidden="true" /></>
              )}
            </button>
          ) : (
            <div className="alert warning auth-lockout" role="status" aria-live="polite">
              Podrás intentar de nuevo en {formatRetryAfter(retryAfter)}.
            </div>
          )}
        </form>

        {isGoogleSignInEnabled && (
          <>
            <div className="login-page__google-divider">o</div>

            <div className="google-login-container">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                theme="outline"
                shape="rectangular"
                text="signin_with"
                locale="es"
                width="250"
              />
            </div>
          </>
        )}

        <div className="auth-footer">
          <p>
            ¿No tienes cuenta? <Link to={`/register${authQuerySuffix}`} className="link">Regístrate aquí</Link>
          </p>
          <nav className="auth-legal-links" aria-label="Información legal y soporte">
            <Link to="/privacy">Privacidad</Link>
            <Link to="/terms">Términos</Link>
            <Link to="/habeas-data">Habeas Data</Link>
            <Link to="/pqrs">PQRS</Link>
          </nav>
        </div>
      </div>
    </div>
  )
}
