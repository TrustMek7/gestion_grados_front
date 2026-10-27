/**
 * Cliente HTTP unificado para el Backend de Grados y Títulos UNSA.
 * Conecta con los endpoints bajo /api/v1 de Spring Boot (puerto 8080).
 */

import { apiBaseUrl } from '../shared/api/config'

const API_BASE_URL = apiBaseUrl
export const TOKEN_STORAGE_KEY = 'unsa.auth-token'

export function isAutomatedTest(): boolean {
  if (typeof window === 'undefined') return true
  return Boolean(
    window.navigator.webdriver ||
    window.navigator.userAgent.includes('Playwright') ||
    window.location.port === '4173'
  )
}

/** La sincronización con el servidor se omite en pruebas automáticas, salvo que una prueba de contrato la active. */
export const E2E_BACKEND_KEY = 'unsa.e2e-backend'
export function isBackendSyncEnabled(): boolean {
  if (!isAutomatedTest()) return true
  try { return sessionStorage.getItem(E2E_BACKEND_KEY) === '1' } catch { return false }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string) {
  try {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    /* Ignorar en modo restringido */
  }
}

export function clearStoredToken() {
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    /* Ignorar en modo restringido */
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  const token = getStoredToken()

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(url, {
    ...options,
    headers,
  })

  if (!response.ok) {
    let errorMsg = `Error HTTP ${response.status}`
    try {
      const errorData = await response.json()
      errorMsg = errorData.message || errorData.error || errorMsg
    } catch {
      /* fallback */
    }
    throw new ApiError(response.status, errorMsg)
  }

  if (response.status === 204) {
    return null as T
  }

  return response.json()
}

export const authApi = {
  me: (signal?: AbortSignal) => request<{
    id: number
    email: string
    fullName: string
    googleSubject?: string
    role: string
    active: boolean
  }>('/auth/me', { signal }),
}

export const catalogsApi = {
  getSchools: () => request<Array<{ id: number; name: string; active?: boolean }>>('/catalogs/schools'),
  getModalities: () => request<Array<{ id: number; name: string; active?: boolean }>>('/catalogs/degree-modalities'),
  getStatuses: () => request<Array<{ id: number; name: string; active?: boolean }>>('/catalogs/expedient-statuses'),
  getTeachers: () => request<Array<{ id: number; documentNumber?: string; fullName: string; email?: string }>>('/catalogs/teachers'),
}

/** Contrato de `GET /expedients/search` (ExpedientApiModels.Summary). Los campos opcionales llegan `null` si no existen. */
export interface BackendExpedientSummary {
  id: number
  number: string
  startDate: string
  graduateId: number
  graduateName: string
  documentNumber: string | null
  schoolId: number | null
  schoolName: string | null
  academicProgram: string | null
  modalityId: number | null
  modalityName: string | null
  statusId: number | null
  statusName: string | null
  researchTitle: string | null
  defenseDate: string | null
  defenseResult: string | null
  updatedAt: string | null
  researchWorkId: number | null
  researchWorkType: string | null
  graduateFirstNames: string | null
  graduateLastNames: string | null
  createdByName: string | null
  updatedByName: string | null
}

/** Contrato de `GET /expedients/{id}/detail` (ExpedientApiModels.Detail). */
export interface BackendExpedientDetail {
  summary: BackendExpedientSummary
  resolutions: Array<{ id: number; number: string; date: string | null; type: string | null; fileUrl: string | null }>
  advisor: { id: number; teacherId: number; teacherName: string; resolutionId: number | null; resolutionNumber: string | null; assignedAt: string | null } | null
  jury: Array<{ id: number; teacherId: number; teacherName: string; role: 'PRESIDENTE' | 'SECRETARIO' | 'VOCAL' | 'ACCESITARIO'; resolutionId: number | null; resolutionNumber: string | null }>
  draws: Array<{ id: number; date: string | null; resolutionId: number | null; resolutionNumber: string | null; teachers: Array<{ teacherId: number; teacherName: string }> }>
  defense: { id: number; date: string | null; result: string | null } | null
}

export interface BackendAcademicRequest {
  resolutions: Array<{
    id?: number
    clientId: string
    number: string
    date: string | null
    type: string | null
  }>
  advisor: {
    id?: number
    teacherId: number
    resolutionClientId: string | null
    assignedAt: string | null
  } | null
  jury: Array<{
    id?: number
    teacherId: number
    role: 'PRESIDENTE' | 'SECRETARIO' | 'VOCAL' | 'ACCESITARIO'
    resolutionClientId: string | null
  }> | null
  draws: Array<{
    id?: number
    date: string
    resolutionClientId: string | null
    teacherIds: number[]
  }>
  defense: { date: string; result: string | null } | null
}

export interface ExpedientSearchParams { search?: string; schoolId?: number; statusId?: number; modalityId?: number; year?: number }

export const expedientsApi = {
  /** Una sola petición devuelve el resumen completo; todos los parámetros son opcionales. */
  search: (params: ExpedientSearchParams = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') query.append(key, String(value)) })
    return request<BackendExpedientSummary[]>(`/expedients/search${query.size ? `?${query}` : ''}`)
  },

  detail: (id: number | string, signal?: AbortSignal) =>
    request<BackendExpedientDetail>(`/expedients/${id}/detail`, { signal }),

  replaceAcademic: (id: number | string, data: BackendAcademicRequest) =>
    request<BackendExpedientDetail>(`/expedients/${id}/academic`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  updateStatus: (id: number | string, statusId: number) =>
    request<BackendExpedientSummary>(`/expedients/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ statusId }),
    }),

  create: (data: unknown) => request<{ id: number; number: string }>('/expedients', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  update: (id: number | string, data: unknown) => request<{ id: number }>(`/expedients/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
}

export const dashboardApi = {
  getMetrics: (year?: number | string, schoolId?: number | string) => {
    const params = new URLSearchParams()
    if (year && year !== 'all') params.append('year', String(year))
    if (schoolId && schoolId !== 'all') params.append('schoolId', String(schoolId))
    const query = params.toString() ? `?${params.toString()}` : ''
    return request<{
      distribution: Record<string, number>
      observed: number
      defended: number
      active: number
      total: number
      upcoming: Array<unknown>
      recent: Array<unknown>
    }>(`/dashboard${query}`)
  },
}
