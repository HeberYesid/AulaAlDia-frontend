import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ContextualTipBanner from '../ContextualTipBanner'
import { useAuth } from '../../state/AuthContext'

vi.mock('../../state/AuthContext', () => ({ useAuth: vi.fn() }))

function renderTip(path, role) {
  useAuth.mockReturnValue({ user: role ? { role } : null })
  render(<MemoryRouter initialEntries={[path]}><ContextualTipBanner /></MemoryRouter>)
}

describe('ContextualTipBanner', () => {
  it('ofrece ayuda cerrada por defecto y adaptada al rol', async () => {
    const user = userEvent.setup()
    renderTip('/absences', 'STUDENT')

    const summary = screen.getByText('Ayuda sobre esta pantalla')
    const tip = screen.getByText(/faltas sin justificar/i)
    expect(tip).not.toBeVisible()
    await user.click(summary)
    expect(tip).toBeVisible()
  })

  it.each([
    ['/subjects/99', 'TEACHER'],
    ['/subjects', null],
    ['/admin/users', 'STUDENT'],
  ])('omite la ayuda cuando la ruta %s no aplica al rol %s', (path, role) => {
    renderTip(path, role)
    expect(screen.queryByText('Ayuda sobre esta pantalla')).not.toBeInTheDocument()
  })
})
