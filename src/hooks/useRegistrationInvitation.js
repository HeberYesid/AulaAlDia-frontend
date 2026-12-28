import { useEffect, useState } from 'react'
import { api, setApiActiveTenantId } from '../api/axios'
import { getApiErrorMessage } from '../utils/apiErrorMessage'

export function useRegistrationInvitation(codeFromQuery, role) {
  const label = role === 'teacher' ? 'profesor' : 'acudiente'
  const [email, setEmail] = useState('')
  const [invitation, setInvitation] = useState(null)
  const [invitationError, setInvitationError] = useState('')
  const [isLoadingInvitation, setIsLoadingInvitation] = useState(Boolean(codeFromQuery))

  useEffect(() => {
    if (!codeFromQuery) {
      setInvitation(null)
      setInvitationError('')
      setIsLoadingInvitation(false)
      return
    }

    let ignore = false

    async function loadInvitation() {
      setIsLoadingInvitation(true)
      setInvitationError('')

      try {
        const { data } = await api.get(`/api/v1/auth/${role}-invitations/${encodeURIComponent(codeFromQuery)}/`)
        if (ignore) return

        setInvitation(data)
        setEmail(data.email || '')
        if (data.tenant_id) {
          setApiActiveTenantId(data.tenant_id)
        }
      } catch (err) {
        if (ignore) return

        setInvitation(null)
        setInvitationError(getApiErrorMessage(err, {
          action: `validar la invitacion de ${label}`,
          fallback: `No se pudo validar la invitacion de ${label}. Verifica el codigo e intentalo de nuevo.`,
        }))
      } finally {
        if (!ignore) {
          setIsLoadingInvitation(false)
        }
      }
    }

    void loadInvitation()

    return () => {
      ignore = true
    }
  }, [codeFromQuery, role, label])

  return { email, setEmail, invitation, invitationError, isLoadingInvitation }
}
