import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import UserProfile from '../UserProfile'
import { renderWithProviders } from '../../test/utils'
import { api } from '../../api/axios'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => ({ hash: '' }),
  }
})

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
    refreshToken: vi.fn(),
  },
  AUTH_INVALIDATED_EVENT: 'aulaaldia:auth-invalidated',
  setApiActiveTenantId: vi.fn()
}))

vi.mock('../../utils/toast', () => ({
  showPasswordChangeToast: vi.fn()
}))

describe('UserProfile Component', () => {
  const mockUser = {
    id: 1,
    email: 'test@example.com',
    first_name: 'Test',
    last_name: 'User',
    role: 'STUDENT',
    session_timeout: 30
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockReset()
    localStorage.clear()
    api.get.mockImplementation((url) => {
      if (url === '/api/v1/auth/profile/') {
        return Promise.resolve({ data: mockUser })
      }

      if (url === '/api/v1/auth/student-tutor-invitation/') {
        return Promise.resolve({
          data: {
            has_tutor: false,
            tutor: null,
            pending_invitation: null,
          },
        })
      }

      if (url === '/api/v1/auth/my-tenants/') {
        return Promise.resolve({ data: { tenants: [], active_tenant_id: null } })
      }

      if (url === '/api/v1/courses/active-school-year-status/') {
        return Promise.resolve({ data: { has_active_school_year: false } })
      }

      return Promise.reject(new Error(`Unhandled GET ${url}`))
    })
  })

  it.each([
    ['STUDENT', 'Estudiante'],
    ['TEACHER', 'Profesor'],
    ['TUTOR', 'Acudiente'],
    ['ADMIN', 'Administrador'],
  ])('shows identity and the relevant actions first for %s', async (role, roleLabel) => {
    api.get.mockResolvedValueOnce({ data: { ...mockUser, role, is_verified: true } })
    renderWithProviders(<UserProfile />)

    expect(await screen.findByRole('heading', { name: 'Mi Perfil' })).toBeVisible()
    expect(screen.getByText('Test User')).toBeVisible()
    expect(screen.getByText('test@example.com')).toBeVisible()
    expect(screen.getByText(roleLabel, { selector: 'dd' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeVisible()

    for (const name of ['Cambiar contraseña', 'Tiempo de sesión', 'Datos de la cuenta', 'Apariencia', 'Recorrido guiado']) {
      const summary = screen.getByText(name, { selector: 'summary' })
      expect(summary).toBeVisible()
      expect(summary.closest('details')).not.toHaveAttribute('open')
    }
    expect(screen.queryByText('Tu contraseña está segura.', { exact: false })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña actual')).not.toBeVisible()
    expect(screen.getByLabelText('Tiempo de inactividad (minutos)')).not.toBeVisible()
    expect(screen.getByText('Verificado')).not.toBeVisible()
    expect(screen.getByText(/Actualmente: Modo/)).not.toBeVisible()
    expect(screen.getByText('Iniciar recorrido')).not.toBeVisible()

    const invite = screen.queryByText('Invitar acudiente', { selector: 'summary' })
    if (role === 'STUDENT') {
      expect(invite).toBeVisible()
      expect(screen.getByLabelText('Correo del acudiente')).not.toBeVisible()
    } else {
      expect(invite).not.toBeInTheDocument()
      expect(api.get).not.toHaveBeenCalledWith('/api/v1/auth/student-tutor-invitation/')
    }
  })

  it('allows updating profile information', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UserProfile />)
    
    // Wait for load
    await waitFor(() => expect(screen.getByText('Test User')).toBeInTheDocument())
    
    // Enable editing
    await user.click(screen.getByRole('button', { name: /^Editar$/i }))
    
    // Change name
    const nameInput = screen.getByLabelText(/Nombre/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Updated Name')
    
    // Save
    api.patch.mockResolvedValueOnce({ 
      data: { ...mockUser, first_name: 'Updated Name' } 
    })
    
    await user.click(screen.getByText(/guardar cambios/i))
    
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/api/v1/auth/profile/', {
        first_name: 'Updated Name',
        last_name: 'User'
      })
      expect(screen.getByText(/perfil actualizado correctamente/i)).toBeInTheDocument()
    })
  })

  it('validates password matching during change', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UserProfile />)
    
    await waitFor(() => expect(screen.queryByText(/cargando perfil/i)).not.toBeInTheDocument())
    
    // Open password form
    await user.click(screen.getByText('Cambiar contraseña', { selector: 'summary' }))
    
    // Type mismatched passwords
    const newPassInput = screen.getByLabelText(/^Nueva Contraseña$/i)
    const confirmPassInput = screen.getByLabelText(/^Confirmar Nueva Contraseña$/i)
    const currentPassInput = screen.getByLabelText(/Contraseña Actual/i)
    
    await user.type(currentPassInput, 'oldpass')
    await user.type(newPassInput, 'newpass123')
    await user.type(confirmPassInput, 'mismatch')
    
    // Submit
    await user.click(screen.getByRole('button', { name: /Cambiar Contraseña/i }))
    
    expect(screen.getByText(/las contraseñas no coinciden/i)).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()

    const summary = screen.getByText('Cambiar contraseña', { selector: 'summary' })
    await user.click(summary)
    await user.click(summary)
    expect(currentPassInput).toHaveValue('')
    expect(newPassInput).toHaveValue('')
    expect(confirmPassInput).toHaveValue('')
  })

  it('closes the session settings after saving and shows the saved value on reopening', async () => {
    const user = userEvent.setup()
    api.patch.mockResolvedValueOnce({ data: { ...mockUser, session_timeout: 60 } })
    renderWithProviders(<UserProfile />)

    const summary = await screen.findByText('Tiempo de sesión', { selector: 'summary' })
    const settings = within(summary.closest('details'))
    await user.click(summary)
    const duration = settings.getByRole('spinbutton', { name: 'Tiempo de inactividad (minutos)' })
    await user.clear(duration)
    await user.type(duration, '60')
    await user.click(settings.getByRole('button', { name: 'Guardar' }))

    expect(api.patch).toHaveBeenCalledWith('/api/v1/auth/profile/', { session_timeout: 60 })
    expect(await screen.findByText('Tiempo de sesión actualizado correctamente')).toBeVisible()
    expect(duration).not.toBeVisible()
    expect(summary).toHaveFocus()
    await user.click(summary)
    expect(duration).toHaveValue(60)
  })

  it('shows a linked caregiver as a status and reveals their name and email on demand', async () => {
    const user = userEvent.setup()
    api.get.mockResolvedValueOnce({ data: mockUser }).mockResolvedValueOnce({
      data: { has_tutor: true, tutor: { name: 'Ana Pérez', email: 'ana@example.com' } },
    })
    renderWithProviders(<UserProfile />)

    const summary = await screen.findByText('Acudiente vinculado', { selector: 'summary' })
    const email = screen.getByText('ana@example.com')
    expect(email).not.toBeVisible()
    await user.click(summary)
    expect(screen.getByText('Ana Pérez')).toBeVisible()
    expect(email).toBeVisible()
    expect(screen.queryByLabelText('Correo del acudiente')).not.toBeInTheDocument()
  })

  it('allows a student to invite a caregiver', async () => {
    const user = userEvent.setup()
    localStorage.setItem('auth', JSON.stringify({
      user: mockUser,
      refresh: 'fake-refresh-token',
      active_tenant_id: 'tenant-123',
    }))
    api.refreshToken.mockResolvedValueOnce({ access: 'fake-access-token', active_tenant_id: 'tenant-123' })

    api.post.mockImplementation((url) => {
      if (url === '/api/v1/auth/student-tutor-invitation/') {
        return Promise.resolve({
          data: {
            message: 'Invitacion enviada correctamente al acudiente.',
            invitation_code: 'INV123ABC456',
            tenant_id: 'tenant-123',
          },
        })
      }

      if (url === '/api/v1/auth/logout/') {
        return Promise.resolve({ data: {} })
      }

      return Promise.reject(new Error(`Unhandled POST ${url}`))
    })

    renderWithProviders(<UserProfile />)

    const invite = await screen.findByText('Invitar acudiente', { selector: 'summary' })
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/api/v1/auth/my-tenants/'))
    expect(api.refreshToken).toHaveBeenCalledWith('fake-refresh-token')

    await user.click(invite)
    await user.type(screen.getByLabelText(/correo del acudiente/i), 'caregiver@example.com')
    await user.click(screen.getByRole('button', { name: /enviar invitación/i }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/api/v1/auth/student-tutor-invitation/', {
        email: 'caregiver@example.com',
      })
      expect(api.post).toHaveBeenCalledWith('/api/v1/auth/logout/')
      expect(mockNavigate).toHaveBeenCalledWith('/register-tutor?code=INV123ABC456&tenant_id=tenant-123', { replace: true })
      expect(localStorage.getItem('auth')).toBeNull()
    })
  })
})
