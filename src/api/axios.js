import axios from 'axios'
import { API_ENDPOINTS } from './endpoints'
import { getApiErrorMessage } from '../utils/apiErrorMessage'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
export const AUTH_INVALIDATED_EVENT = 'aulaaldia:auth-invalidated'

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000, // 30 segundos - suficiente para envío de email
})

let memoryAccessToken = null
let memoryTenantId = null
let refreshInFlight = null

api.setAccessToken = function (token) {
  memoryAccessToken = token || null
}

api.getAccessToken = function () {
  return memoryAccessToken || null
}

api.refreshToken = function (refreshToken) {
  if (refreshInFlight?.token === refreshToken) return refreshInFlight.promise

  const promise = axios.post(`${API_BASE}${API_ENDPOINTS.auth.tokenRefresh}`, {
    refresh: refreshToken,
  })
    .then(({ data }) => {
      if (getTokens()?.refresh !== refreshToken) {
        throw new axios.CanceledError('La sesión cambió durante la renovación.')
      }
      setTokens({
        access: data?.access,
        refresh: data?.refresh ?? refreshToken,
        active_tenant_id: data?.active_tenant_id ?? getActiveTenantId(),
      })
      return data
    })
    .finally(() => {
      if (refreshInFlight?.promise === promise) refreshInFlight = null
    })

  refreshInFlight = { token: refreshToken, promise }
  return promise
}

export function setAccessToken(token) {
  memoryAccessToken = token || null
}

export function getAccessToken() {
  return memoryAccessToken || null
}

function getTokens() {
  try {
    const raw = localStorage.getItem('auth')
    if (!raw) return memoryAccessToken ? { access: memoryAccessToken } : null
    const parsed = JSON.parse(raw)
    return {
      ...parsed,
      access: memoryAccessToken || parsed.access || null,
    }
  } catch (e) {
    return memoryAccessToken ? { access: memoryAccessToken } : null
  }
}

function setTokens({ access, refresh, active_tenant_id: tenantId }) {
  const validToken = (value) => typeof value === 'string' && value.length > 0 &&
    value.length <= 16384 && !/[^!-~]/.test(value)
  if (!validToken(access) || !validToken(refresh) ||
      (tenantId != null && (typeof tenantId !== 'string' || !/^[\w-]{1,128}$/.test(tenantId)))) {
    throw new Error('Respuesta de renovación de sesión inválida.')
  }

  const current = JSON.parse(localStorage.getItem('auth') || '{}')
  delete current.access
  const next = { ...current, refresh, active_tenant_id: tenantId }
  localStorage.setItem('auth', JSON.stringify(next))
  memoryAccessToken = access
}

function notifyAuthInvalidated() {
  if (typeof window === 'undefined') return

  window.dispatchEvent(new CustomEvent(AUTH_INVALIDATED_EVENT))
}

function attachUserMessage(error) {
  if (!error || typeof error !== 'object') {
    return error
  }

  if (!error.userMessage) {
    error.userMessage = getApiErrorMessage(error, {
      action: 'completar esta accion',
    })
  }

  return error
}

function getActiveTenantId() {
  const auth = getTokens()
  if (auth?.active_tenant_id) return auth.active_tenant_id
  if (auth?.user?.active_tenant_id) return auth.user.active_tenant_id
  if (auth?.user?.active_tenant?.public_id) return auth.user.active_tenant.public_id
  return memoryTenantId || null
}

export function setApiActiveTenantId(tenantId) {
  memoryTenantId = tenantId || null

  const raw = localStorage.getItem('auth')
  if (!raw) return

  const current = JSON.parse(raw)
  const next = { ...current, active_tenant_id: memoryTenantId }
  localStorage.setItem('auth', JSON.stringify(next))
}

api.interceptors.request.use((config) => {
  const auth = getTokens()
  config.headers = config.headers || {}

  const activeTenantId = getActiveTenantId()
  if (activeTenantId) {
    config.headers['X-Tenant-ID'] = activeTenantId
  } else {
    delete config.headers['X-Tenant-ID']
  }

  if (auth?.access) {
    config.headers['Authorization'] = `Bearer ${auth.access}`
  }

  return config
})

api.interceptors.response.use(
  (resp) => resp,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const auth = getTokens()
      if (!auth?.refresh) {
        return Promise.reject(attachUserMessage(error))
      }
      try {
        await api.refreshToken(auth.refresh)
        return api(original)
      } catch (e) {
        if (getTokens()?.refresh === auth.refresh) {
          memoryAccessToken = null
          localStorage.removeItem('auth')
          notifyAuthInvalidated()
        }
        return Promise.reject(attachUserMessage(e))
      }
    }
    return Promise.reject(attachUserMessage(error))
  }
)
