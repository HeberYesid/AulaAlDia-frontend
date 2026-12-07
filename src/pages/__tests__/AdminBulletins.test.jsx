import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import AdminBulletins from '../AdminBulletins'
import { api } from '../../api/axios'
import { useAuth } from '../../state/AuthContext'

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  AUTH_INVALIDATED_EVENT: 'aulaaldia:auth-invalidated',
  setApiActiveTenantId: vi.fn(),
}))

vi.mock('../../state/AuthContext', () => ({
  useAuth: vi.fn(),
}))

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

function renderComponent() {
  return render(
    <MemoryRouter>
      <AdminBulletins />
    </MemoryRouter>
  )
}

describe('AdminBulletins page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuth.mockReturnValue({
      logout: vi.fn(),
    })
  })

  it('renders loading state initially', () => {
    api.get.mockImplementation(() => new Promise(() => {}))

    renderComponent()

    expect(screen.getByText('Cargando boletines institucionales...')).toBeInTheDocument()
  })

  it('renders list and filters by search and period', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        bulletins: [
          {
            id: 1,
            student_name: 'Ana Perez',
            student_email: 'ana@example.com',
            sequence: 1,
            period_label: '2026 - Periodo 1',
            average_grade: 4.3,
            total_subjects: 5,
            official_status: 'DRAFT',
            created_at: '2026-03-20T12:00:00Z',
          },
          {
            id: 2,
            student_name: 'Luis Gomez',
            student_email: 'luis@example.com',
            sequence: 2,
            period_label: '2026 - Periodo 2',
            average_grade: 3.7,
            total_subjects: 6,
            official_status: 'APPROVED',
            created_at: '2026-06-20T12:00:00Z',
          },
        ],
      },
    })

    const user = userEvent.setup()
    renderComponent()

    expect(await screen.findByText('Boletines institucionales')).toBeInTheDocument()
    expect(screen.getByText('Ana Perez')).toBeInTheDocument()
    expect(screen.getByText('Luis Gomez')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Buscar estudiante o periodo'), 'luis@example.com')

    await waitFor(() => {
      expect(screen.queryByText('Ana Perez')).not.toBeInTheDocument()
      expect(screen.getByText('Luis Gomez')).toBeInTheDocument()
    })

    await user.clear(screen.getByLabelText('Buscar estudiante o periodo'))
    await user.selectOptions(screen.getByLabelText('Filtrar por periodo'), '1')

    await waitFor(() => {
      expect(screen.getByText('Ana Perez')).toBeInTheDocument()
      expect(screen.queryByText('Luis Gomez')).not.toBeInTheDocument()
    })
  })

  it('keeps only identification and official actions in the list, and reveals secondary data on demand', async () => {
    const createdAt = '2026-03-20T12:00:00Z'
    api.get.mockResolvedValueOnce({
      data: {
        bulletins: [
          {
            id: 1,
            student_name: 'Ana Perez',
            student_email: 'ana@example.com',
            sequence: 1,
            period_label: '2026 - Periodo 1',
            average_grade: 4.3,
            total_subjects: 1,
            official_status: 'ISSUED',
            created_at: createdAt,
          },
        ],
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        id: 1,
        student_name: 'Ana Perez',
        student_email: 'ana@example.com',
        period_label: '2026 - Periodo 1',
        official_status: 'ISSUED',
        official_comment: 'Comentario oficial de rectoría',
        entries: [
          {
            id: 101,
            subject_name: 'Matematicas',
            subject_code: 'MAT-1',
            grade: 4.3,
            average_score: 4.1,
            graded_count: 3,
            submitted_count: 3,
            absence_count: 0,
            unjustified_absence_count: 0,
            observations_summary: '',
          },
        ],
      },
    })

    const user = userEvent.setup()
    renderComponent()

    expect(await screen.findByText('Ana Perez')).toBeVisible()
    expect(screen.getByText('Emitido')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Descargar PDF oficial' })).toBeVisible()
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Estudiante', 'Periodo', 'Estado oficial', 'Acción',
    ])
    expect(screen.queryByText('ana@example.com')).not.toBeInTheDocument()
    expect(screen.queryByText('4.30')).not.toBeInTheDocument()
    expect(api.get).toHaveBeenCalledTimes(1)

    const toggle = screen.getByRole('button', { name: /Ver detalle de Ana Perez/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)

    await waitFor(() => {
      expect(screen.getByText(/Detalle de Ana Perez/)).toBeVisible()
      expect(screen.getByText('Matematicas')).toBeVisible()
      expect(screen.getByText(/Comentario oficial de rectoría/i)).toBeVisible()
    })
    expect(screen.getByText('ana@example.com')).toBeVisible()
    expect(screen.getByText('4.30', { selector: 'dd' })).toBeVisible()
    expect(screen.getByText('Materias')).toBeVisible()
    expect(screen.getByText(new Date(createdAt).toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' }))).toBeVisible()
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await user.click(toggle)
    expect(screen.queryByText('ana@example.com')).not.toBeInTheDocument()
    await user.click(toggle)
    expect(screen.getByText('Matematicas')).toBeVisible()
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('allows admin to approve and issue from list actions', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        bulletins: [
          {
            id: 11,
            student_name: 'Eva Rios',
            student_email: 'eva@example.com',
            sequence: 1,
            period_label: '2026 - Periodo 1',
            average_grade: 4.1,
            total_subjects: 3,
            official_status: 'DRAFT',
            created_at: '2026-03-20T12:00:00Z',
          },
        ],
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        bulletins: [
          {
            id: 11,
            student_name: 'Eva Rios',
            student_email: 'eva@example.com',
            sequence: 1,
            period_label: '2026 - Periodo 1',
            average_grade: 4.1,
            total_subjects: 3,
            official_status: 'APPROVED',
            created_at: '2026-03-20T12:00:00Z',
          },
        ],
      },
    })
    api.post.mockResolvedValueOnce({ data: { official_status: 'APPROVED' } })
    api.post.mockResolvedValueOnce({ data: { official_status: 'ISSUED' } })

    const user = userEvent.setup()
    renderComponent()

    expect(await screen.findByText('Eva Rios')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Aprobar boletín/i }))
    expect(await screen.findByRole('button', { name: /Emitir boletín/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Emitir boletín/i }))

    expect(api.post).toHaveBeenNthCalledWith(1, '/api/v1/courses/admin-bulletins/11/approve/', expect.any(Object))
    expect(api.post).toHaveBeenNthCalledWith(2, '/api/v1/courses/admin-bulletins/11/issue/')
  })
})
