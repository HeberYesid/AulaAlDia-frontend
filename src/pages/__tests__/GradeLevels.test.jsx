import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import GradeLevels from '../curriculums/GradeLevels'
import { api } from '../../api/axios'

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('GradeLevels', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    api.get.mockImplementation((url) => {
      if (url === '/api/v1/courses/grade-levels/') {
        return Promise.resolve({
          data: [
            {
              id: 1,
              name: 'Grado Migrado',
              is_active: true,
            },
            {
              id: 2,
              name: 'Grado Archivado',
              is_active: false,
            },
          ],
        })
      }

      return Promise.reject(new Error(`Unexpected GET ${url}`))
    })

    api.post.mockResolvedValue({ data: {} })
    api.delete.mockResolvedValue({ data: {} })
  })

  it('opens the delete confirmation and removes a grade', async () => {
    const user = userEvent.setup()

    render(<GradeLevels />)

    const grades = within(await screen.findByRole('list', { name: 'Grados registrados' }))
    const activeGrade = within(grades.getByText('Grado Migrado').closest('li'))
    const inactiveGrade = within(grades.getByText('Grado Archivado').closest('li'))
    expect(activeGrade.getByText('Activo')).toBeVisible()
    expect(inactiveGrade.getByText('Inactivo')).toBeVisible()

    await user.click(activeGrade.getByRole('button', { name: 'Eliminar Grado Migrado' }))

    expect(screen.getByRole('alertdialog')).toHaveTextContent('¿Eliminar grado?')

    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/api/v1/courses/grade-levels/1/')
    })
  })

  it('leaves the grade intact when the administrator cancels deletion', async () => {
    const user = userEvent.setup()

    render(<GradeLevels />)

    const remove = await screen.findByRole('button', { name: 'Eliminar Grado Archivado' })
    await user.click(remove)
    const dialog = within(screen.getByRole('alertdialog', { name: '¿Eliminar grado?' }))
    expect(dialog.getByText(/el grado "Grado Archivado"/)).toBeVisible()
    const cancel = dialog.getByRole('button', { name: 'Cancelar' })
    expect(cancel).toHaveFocus()
    await user.click(cancel)

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(remove).toHaveFocus()
    expect(screen.getByText('Grado Archivado')).toBeVisible()
    expect(api.delete).not.toHaveBeenCalled()
  })

  it('offers creation when there are no grades', async () => {
    api.get.mockResolvedValueOnce({ data: [] })

    render(<GradeLevels />)

    expect(await screen.findByText('No hay grados registrados. Crea el primero.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Nuevo Grado' })).toBeVisible()
  })
})
