import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TenantCommercialAdmin from '../TenantCommercialAdmin'
import { useAuth } from '../../state/AuthContext'
import { api } from '../../api/axios'

vi.mock('../../state/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
  AUTH_INVALIDATED_EVENT: 'aulaaldia:auth-invalidated',
  setApiActiveTenantId: vi.fn(),
}))

describe('TenantCommercialAdmin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks access for non-global-admin users', () => {
    useAuth.mockReturnValue({
      user: { role: 'ADMIN', is_global_admin: false },
      tenants: [],
      activeTenantId: null,
    })

    render(<TenantCommercialAdmin />)

    expect(screen.getByText(/acceso restringido/i)).toBeInTheDocument()
    expect(screen.queryByLabelText('Desde mis instituciones')).not.toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()
  })

  it('reveals only the fields needed for the requested support action and keeps the audit reason', async () => {
    const user = userEvent.setup()
    useAuth.mockReturnValue({ user: { role: 'ADMIN', is_global_admin: true }, tenants: [] })
    const active = { is_support_access_active: true, support_access_expires_at: '2026-12-07T15:30:00Z' }
    api.get.mockResolvedValueOnce({ data: { is_support_access_active: false } })
    api.post
      .mockResolvedValueOnce({ data: active })
      .mockRejectedValueOnce({ response: { data: { detail: 'No se pudo revocar el acceso.' } } })
      .mockResolvedValueOnce({ data: { is_support_access_active: false } })

    render(<TenantCommercialAdmin />)
    const support = within(screen.getByRole('region', { name: 'Acceso de soporte' }))
    const reasonLabel = 'Motivo (auditoría)'
    const durationLabel = 'Duración en minutos'
    const activate = await support.findByRole('button', { name: 'Activar acceso' })
    expect(support.getByText('Inactivo')).toBeVisible()
    expect(screen.getByLabelText('Desde mis instituciones')).toBeVisible()
    expect(support.queryByLabelText(reasonLabel)).not.toBeInTheDocument()
    expect(support.queryByLabelText(durationLabel)).not.toBeInTheDocument()

    await user.click(activate)
    expect(api.post).not.toHaveBeenCalled()
    const activation = () => within(support.getByRole('form', { name: 'Activar acceso' }))
    expect(activation().getByLabelText(reasonLabel)).toHaveFocus()
    await user.click(activation().getByRole('button', { name: 'Cancelar' }))
    expect(activate).toHaveFocus()
    expect(support.queryByLabelText(durationLabel)).not.toBeInTheDocument()

    await user.click(activate)
    const activationForm = activation()
    await user.type(activationForm.getByLabelText(reasonLabel), 'Revisión comercial autorizada')
    await user.clear(activationForm.getByLabelText(durationLabel))
    await user.type(activationForm.getByLabelText(durationLabel), '45')
    await user.click(activationForm.getByRole('button', { name: 'Confirmar activación' }))
    expect(api.post).toHaveBeenNthCalledWith(1, '/api/v1/auth/support-access/session/', {
      action: 'ACTIVATE', reason: 'Revisión comercial autorizada', duration_minutes: 45,
    })
    expect(await support.findByText('Activo')).toBeVisible()
    expect(support.queryByLabelText(reasonLabel)).not.toBeInTheDocument()
    expect(support.queryByLabelText(durationLabel)).not.toBeInTheDocument()

    await user.click(support.getByRole('button', { name: 'Revocar acceso' }))
    const revocation = within(support.getByRole('form', { name: 'Revocar acceso' }))
    const reason = revocation.getByLabelText(reasonLabel)
    expect(reason).toHaveValue('')
    expect(support.queryByLabelText(durationLabel)).not.toBeInTheDocument()
    await user.type(reason, 'Finalizó la revisión comercial')
    const confirm = revocation.getByRole('button', { name: 'Confirmar revocación' })
    await user.click(confirm)
    expect(await support.findByRole('alert')).toHaveTextContent('No se pudo revocar el acceso.')
    expect(reason).toHaveValue('Finalizó la revisión comercial')
    await user.click(confirm)
    expect(api.post).toHaveBeenLastCalledWith('/api/v1/auth/support-access/session/', {
      action: 'REVOKE', reason: 'Finalizó la revisión comercial',
    })
    expect(await support.findByText('Inactivo')).toBeVisible()
    expect(support.queryByLabelText(reasonLabel)).not.toBeInTheDocument()
  })

  it('loads tenant commercial config and audits', async () => {
    const user = userEvent.setup()
    useAuth.mockReturnValue({
      user: { role: 'ADMIN', is_global_admin: true },
      tenants: [
        {
          tenant_id: '11111111-1111-1111-1111-111111111111',
          tenant_name: 'Colegio Norte',
          tenant_slug: 'colegio-norte',
        },
      ],
      activeTenantId: null,
    })

    api.get
      .mockResolvedValueOnce({ data: { is_support_access_active: true } })
      .mockResolvedValueOnce({
        data: {
          name: 'Colegio Norte',
          slug: 'colegio-norte',
          plan: 'SCHOOL',
          max_subjects: 80,
          max_students: 2000,
          max_teachers: 120,
          max_members: 2300,
        },
      })
      .mockResolvedValueOnce({
        data: {
          results: [],
          offset: 0,
          total_count: 0,
        },
      })

    render(<TenantCommercialAdmin />)

    await user.selectOptions(
      screen.getByLabelText(/desde mis instituciones/i),
      '11111111-1111-1111-1111-111111111111'
    )
    await user.click(screen.getByRole('button', { name: /cargar configuraci.n comercial/i }))

    expect(await screen.findByText(/configuraci.n comercial cargada/i)).toBeInTheDocument()
    expect(screen.getByText(/instituci.n cargada:/i)).toBeInTheDocument()
    expect(api.get).toHaveBeenNthCalledWith(
      2,
      '/api/v1/auth/tenants/11111111-1111-1111-1111-111111111111/commercial/'
    )
    expect(api.get).toHaveBeenNthCalledWith(
      3,
      '/api/v1/auth/tenants/11111111-1111-1111-1111-111111111111/commercial-audits/',
      expect.any(Object)
    )
  })

  it('saves commercial config with audit reason', async () => {
    const user = userEvent.setup()
    useAuth.mockReturnValue({
      user: { role: 'ADMIN', is_global_admin: true },
      tenants: [
        {
          tenant_id: '22222222-2222-2222-2222-222222222222',
          tenant_name: 'Instituto Sur',
          tenant_slug: 'instituto-sur',
        },
      ],
      activeTenantId: '22222222-2222-2222-2222-222222222222',
    })

    api.patch.mockResolvedValue({
      data: {
        message: 'Configuracion comercial actualizada.',
        tenant: {
          name: 'Instituto Sur',
          slug: 'instituto-sur',
          plan: 'ENTERPRISE',
          max_subjects: null,
          max_students: null,
          max_teachers: null,
          max_members: null,
        },
      },
    })
    api.get.mockResolvedValue({
      data: {
        results: [],
        offset: 0,
        total_count: 0,
      },
    })

    render(<TenantCommercialAdmin />)

    await user.selectOptions(screen.getByLabelText(/^Plan$/i), 'ENTERPRISE')
    await user.type(
      screen.getByLabelText(/motivo del cambio/i),
      'Ajuste comercial aprobado para piloto institucional'
    )

    await user.click(screen.getByRole('button', { name: /guardar configuraci.n comercial/i }))

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith(
        '/api/v1/auth/tenants/22222222-2222-2222-2222-222222222222/commercial/',
        expect.objectContaining({
          plan: 'ENTERPRISE',
          reason: 'Ajuste comercial aprobado para piloto institucional',
        })
      )
    })

    expect(await screen.findByText(/configuraci.n comercial actualizada/i)).toBeInTheDocument()
  })
})
