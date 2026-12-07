import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import SidebarBanner from '../SidebarBanner'
import { api } from '../../api/axios'

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
  },
}))

describe('SidebarBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('refreshes the news panel when it is opened again', async () => {
    let allEventsRequestCount = 0

    api.get.mockImplementation((url) => {
      if (url === '/api/v1/courses/calendar/all_events/') {
        allEventsRequestCount += 1

        if (allEventsRequestCount === 1) {
          return Promise.resolve({ data: [] })
        }

        return Promise.resolve({
          data: [
            {
              id: 1,
              title: 'Evento recién creado',
              start_time: '2030-05-10T10:00:00.000Z',
              end_time: '2030-05-10T11:00:00.000Z',
              description: 'Evento visible al reabrir el panel',
            },
          ],
        })
      }

      if (url === '/api/v1/courses/announcements/') {
        return Promise.resolve({ data: [{ id: 2, is_active: true, title: 'Aviso de prueba', content: 'Detalles del aviso' }] })
      }

      return Promise.reject(new Error(`Unexpected url: ${url}`))
    })

    const user = userEvent.setup()
    render(<MemoryRouter><SidebarBanner /></MemoryRouter>)

    const summary = screen.getByText('Comunicados y próximos eventos')
    expect(api.get).not.toHaveBeenCalled()
    await user.click(summary)
    expect(await screen.findByText('No hay eventos próximos.')).toBeVisible()
    await user.click(screen.getByText('Aviso de prueba'))
    expect(screen.getByText('Detalles del aviso')).toBeVisible()
    expect(allEventsRequestCount).toBe(1)
    await user.click(summary)
    await user.click(summary)
    await waitFor(() => expect(screen.getByText('Evento recién creado')).toBeVisible())
    expect(allEventsRequestCount).toBe(2)
  })
})
