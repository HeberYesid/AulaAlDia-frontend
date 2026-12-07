import { useLocation } from 'react-router-dom'
import { useAuth } from '../state/AuthContext'
import { getContextualTipByPath } from '../utils/navigation'

export default function ContextualTipBanner() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const tip = getContextualTipByPath(user, pathname === '/dashboard' ? '/' : pathname)

  if (!tip) return null

  return (
    <details key={pathname} className="contextual-tip">
      <summary className="disclosure-label">Ayuda sobre esta pantalla</summary>
      <p>{tip}</p>
    </details>
  )
}
