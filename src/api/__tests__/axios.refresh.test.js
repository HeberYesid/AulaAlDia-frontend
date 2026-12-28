import axios from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../axios'

describe('renovación de sesión', () => {
  it.each([
    { access: 'new', refresh: { token: 'invalid' } },
    { access: 'new', active_tenant_id: ['invalid'] },
    { access: 'invalid\naccess' },
  ])('rechaza una renovación inválida sin alterar la sesión', async (data) => {
    const original = JSON.stringify({ refresh: 'initial' })
    localStorage.setItem('auth', original)
    api.setAccessToken('previous')
    vi.spyOn(axios, 'post').mockResolvedValueOnce({ data })
    await expect(api.refreshToken('initial')).rejects.toThrow('inválida')
    expect(api.getAccessToken()).toBe('previous')
    expect(localStorage.getItem('auth')).toBe(original)
  })

  afterEach(() => {
    localStorage.clear()
    api.setAccessToken(null)
  })

  it('usa la última renovación tanto al recargar como al recibir un 401', async () => {
    const tenantId = 'tenant-1'
    localStorage.setItem('auth', JSON.stringify({ refresh: 'refresh-1', active_tenant_id: tenantId }))
    const refreshRequest = vi.spyOn(axios, 'post')
      .mockResolvedValueOnce({ data: { access: 'access-2', refresh: 'refresh-2' } })
      .mockResolvedValueOnce({ data: { access: 'access-3', refresh: 'refresh-3' } })
      .mockResolvedValueOnce({ data: { access: 'access-4' } })

    await api.refreshToken('refresh-1')
    const adapter = async (config) => {
      if (config.headers.get('Authorization') !== 'Bearer access-3') {
        throw Object.assign(new Error('Sesión expirada'), { config, response: { status: 401 } })
      }
      return { data: config.headers.get('X-Tenant-ID'), status: 200, config }
    }

    const result = await api.get('/api/v1/auth/me/', { adapter })
    expect(result.data).toBe(tenantId)
    const persistedRefresh = JSON.parse(localStorage.getItem('auth')).refresh
    await api.refreshToken(persistedRefresh)

    expect(refreshRequest.mock.calls.map(([, body]) => body.refresh)).toEqual([
      'refresh-1', 'refresh-2', 'refresh-3',
    ])
    expect(JSON.parse(localStorage.getItem('auth'))).toEqual({ refresh: 'refresh-3', active_tenant_id: tenantId })
  })

  it('comparte una única renovación entre la carga de sesión y una petición con 401', async () => {
    localStorage.setItem('auth', JSON.stringify({ refresh: 'initial-refresh' }))
    let finishRefresh
    const refreshResponse = new Promise((resolve) => { finishRefresh = resolve })
    const refreshRequest = vi.spyOn(axios, 'post').mockReturnValue(refreshResponse)
    const adapter = vi.fn(async (config) => {
      if (config.headers.get('Authorization') === 'Bearer fresh-access') {
        return { data: 'perfil', status: 200, config }
      }
      throw Object.assign(new Error('Sesión expirada'), { config, response: { status: 401 } })
    })

    const restoreSession = api.refreshToken('initial-refresh')
    const loadProfile = api.get('/api/v1/auth/me/', { adapter })
    await vi.waitFor(() => expect(adapter).toHaveBeenCalled())
    finishRefresh({ data: { access: 'fresh-access', refresh: 'fresh-refresh' } })

    await expect(restoreSession).resolves.toMatchObject({ access: 'fresh-access' })
    await expect(loadProfile).resolves.toMatchObject({ data: 'perfil' })
    expect(refreshRequest).toHaveBeenCalledTimes(1)
  })

  it('descarta la respuesta pendiente cuando la sesión ya se cerró', async () => {
    localStorage.setItem('auth', JSON.stringify({ refresh: 'initial-refresh' }))
    let finishRefresh
    const refreshResponse = new Promise((resolve) => { finishRefresh = resolve })
    vi.spyOn(axios, 'post').mockReturnValueOnce(refreshResponse)

    const restoreSession = api.refreshToken('initial-refresh')
    localStorage.removeItem('auth')
    finishRefresh({ data: { access: 'stale-access', refresh: 'stale-refresh' } })

    await expect(restoreSession).rejects.toMatchObject({ code: 'ERR_CANCELED' })
    expect(api.getAccessToken()).toBeNull()
    expect(localStorage.getItem('auth')).toBeNull()
  })
})
