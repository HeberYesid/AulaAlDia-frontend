import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import Curriculums from '../curriculums/Curriculums'
import { api } from '../../api/axios'

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

const curriculumRows = [
  {
    id: 11,
    name: 'Malla Institucional',
    scope_type: 'TENANT_DEFAULT',
    is_default: true,
    is_active: true,
  },
  {
    id: 22,
    name: 'Malla 6A',
    scope_type: 'GRADE',
    is_default: false,
    is_active: false,
  },
]

function mockListResponse(url) {
  if (url === '/api/v1/courses/curriculums/') {
    return Promise.resolve({ data: curriculumRows })
  }

  if (url === '/api/v1/courses/grade-levels/') {
    return Promise.resolve({
      data: [
        {
          id: 1,
          name: '6to',
        },
      ],
    })
  }

  return Promise.reject(new Error(`Unexpected GET ${url}`))
}

describe('Curriculums page', () => {
  const dialogPrototype = HTMLDialogElement.prototype

  beforeAll(() => {
    // JSDOM 24 solo refleja el atributo open; Edge comprueba el comportamiento del diálogo.
    Object.defineProperties(dialogPrototype, {
      showModal: { configurable: true, value() { this.open = true } },
      close: { configurable: true, value() { this.open = false } },
    })
  })

  afterAll(() => {
    delete dialogPrototype.showModal
    delete dialogPrototype.close
  })

  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockImplementation(mockListResponse)
    api.post.mockResolvedValue({ data: {} })
    api.patch.mockResolvedValue({ data: {} })
    api.delete.mockResolvedValue({ data: {} })
  })

  it('shows the scope and status, and keeps secondary actions collapsed', async () => {
    const user = userEvent.setup()

    render(<Curriculums />)

    expect(await screen.findByText('Malla Institucional')).toBeInTheDocument()

    const defaultRow = within(screen.getByText('Malla Institucional').closest('li'))
    const gradeRow = within(screen.getByText('Malla 6A').closest('li'))
    expect(defaultRow.getByText('Predeterminada')).toBeVisible()
    expect(defaultRow.getByText('Activa')).toBeVisible()
    expect(gradeRow.getByText('Inactiva')).toBeVisible()
    expect(defaultRow.getByRole('button', { name: 'Clonar para grado' })).not.toBeVisible()
    expect(defaultRow.getByRole('button', { name: 'Desactivar' })).not.toBeVisible()
    expect(defaultRow.getByRole('button', { name: 'Eliminar' })).not.toBeVisible()

    await user.click(defaultRow.getByText('Más acciones'))
    expect(defaultRow.getByRole('button', { name: 'Clonar para grado' })).toBeVisible()
    await user.click(gradeRow.getByText('Más acciones'))
    expect(gradeRow.queryByRole('button', { name: 'Clonar para grado' })).not.toBeInTheDocument()
    expect(gradeRow.getByRole('button', { name: 'Activar' })).toBeVisible()

    await user.click(defaultRow.getByRole('button', { name: 'Renombrar Malla Institucional' }))

    const dialog = screen.getByRole('dialog', { name: 'Renombrar malla' })
    const nameInput = within(dialog).getByLabelText('Nombre de la Malla')

    await user.clear(nameInput)
    await user.type(nameInput, 'Malla Institucional Actualizada')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/api/v1/courses/curriculums/11/', {
        name: 'Malla Institucional Actualizada',
      })
    })
  })

  it('toggles state and deletes only after confirming the selected curriculum', async () => {
    const user = userEvent.setup()

    render(<Curriculums />)

    expect(await screen.findByText('Malla 6A')).toBeInTheDocument()

    const gradeRow = within(screen.getByText('Malla 6A').closest('li'))
    await user.click(gradeRow.getByText('Más acciones'))

    await user.click(gradeRow.getByRole('button', { name: 'Activar' }))

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/api/v1/courses/curriculums/22/', {
        is_active: true,
      })
    })

    const remove = gradeRow.getByRole('button', { name: 'Eliminar' })
    await user.click(remove)
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Malla 6A')
    await user.keyboard('{Escape}')
    expect(api.delete).not.toHaveBeenCalled()
    expect(remove).toHaveFocus()

    await user.click(remove)
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/api/v1/courses/curriculums/22/')
    })
  })
})
