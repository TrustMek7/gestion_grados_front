/**
 * Cliente HTTP unificado para el Backend de Grados y Títulos UNSA.
 * Conecta con los endpoints bajo /api/v1 de Spring Boot (puerto 8080).
 */

import { apiBaseUrl } from '../shared/api/config'
import { notifyAuthorizationFailure } from './auth-events'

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
    if (path !== '/auth/me') notifyAuthorizationFailure(response.status, token)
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

/** Contrato de `GET /expedients/search` y `GET /expedients` (ExpedientApiModels.Summary). */
export interface BackendExpedientSummary {
  id: number
  number: string
  startDate: string
  graduateId: number
  graduateName: string
  documentNumber: string | null
  studentCode?: string | null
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
  degree?: string | null
  observations?: string | null
  createdByName?: string
  updatedByName?: string
  createdById?: number
  updatedById?: number
}

export type ExpedientSummaryItem = BackendExpedientSummary

/** Contrato de `GET /expedients/{id}/detail` (ExpedientApiModels.Detail). */
export interface BackendExpedientDetail {
  summary: BackendExpedientSummary
  resolutions: Array<{
    id: number
    number: string
    date?: string | null
    type?: string | null
    fileUrl?: string | null
  }>
  advisor: {
    id: number
    teacherId: number
    teacherName: string
    resolutionId?: number | null
    resolutionNumber?: string | null
    assignedAt?: string | null
  } | null
  jury: Array<{
    id: number
    teacherId: number
    teacherName: string
    role: 'PRESIDENTE' | 'SECRETARIO' | 'VOCAL' | 'ACCESITARIO' | string
    resolutionId?: number | null
    resolutionNumber?: string | null
  }>
  draws: Array<{
    id: number
    date?: string | null
    resolutionId?: number | null
    resolutionNumber?: string | null
    teachers?: Array<{ id?: number; fullName?: string; teacherId?: number; teacherName?: string }>
  }>
  defense?: {
    id: number
    date?: string | null
    result?: string | null
  } | null
  degree?: string | null
  observations?: string | null
  graduate?: {
    id: number
    fullName: string
    documentNumber?: string
    studentCode?: string
    schoolId?: number
    schoolName?: string
    academicProgram?: string
  }
  research?: {
    id: number
    title: string
  }
}

export type ExpedientDetailData = BackendExpedientDetail

export interface ExpedientSearchParams {
  search?: string
  schoolId?: number | string
  statusId?: number | string
  modalityId?: number | string
  year?: number | string
  page?: number
  size?: number
}

export interface ExpedientWritePayload {
  number: string
  startDate: string
  degree?: string
  modalityId?: number
  statusId?: number
  observations?: string
  graduate: {
    fullName: string
    documentNumber?: string | null
    studentCode?: string | null
    schoolId?: number | null
    academicProgram?: string | null
  }
  research?: {
    title: string
  } | null
}

export const expedientsApi = {
  list: async (params?: ExpedientSearchParams): Promise<ExpedientSummaryItem[]> => {
    const query = new URLSearchParams()
    if (params?.search) query.append('search', params.search)
    if (params?.schoolId && params.schoolId !== 'all') query.append('schoolId', String(params.schoolId))
    if (params?.statusId && params.statusId !== 'all') query.append('statusId', String(params.statusId))
    if (params?.modalityId && params.modalityId !== 'all') query.append('modalityId', String(params.modalityId))
    if (params?.year && params.year !== 'all') query.append('year', String(params.year))
    if (params?.page !== undefined) query.append('page', String(params.page))
    if (params?.size !== undefined) query.append('size', String(params.size))
    const qs = query.toString() ? `?${query.toString()}` : ''
    const res = await request<unknown>(`/expedients${qs}`)
    if (Array.isArray(res)) return res as ExpedientSummaryItem[]
    if (res && typeof res === 'object' && 'content' in res && Array.isArray((res as { content: unknown[] }).content)) {
      return (res as { content: ExpedientSummaryItem[] }).content
    }
    return []
  },

  detail: (id: number | string): Promise<ExpedientDetailData> => {
    const isNumeric = typeof id === 'number' || /^\d+$/.test(String(id))
    const path = isNumeric ? `/expedients/${id}/detail` : `/expedients/${encodeURIComponent(String(id))}`
    return request<ExpedientDetailData>(path)
  },

  search: (paramsOrQuery: ExpedientSearchParams | string = {}): Promise<BackendExpedientSummary[]> => {
    if (typeof paramsOrQuery === 'string') {
      return request<BackendExpedientSummary[]>(`/expedients/search?search=${encodeURIComponent(paramsOrQuery)}`)
    }
    const query = new URLSearchParams()
    Object.entries(paramsOrQuery).forEach(([key, value]) => {
      if (value !== undefined && value !== '') query.append(key, String(value))
    })
    return request<BackendExpedientSummary[]>(`/expedients/search${query.size ? `?${query}` : ''}`)
  },

  create: (data: unknown) =>
    request<{ id?: number; number?: string; summary?: ExpedientSummaryItem }>('/expedients', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number | string, data: unknown) =>
    request<{ id?: number; summary?: ExpedientSummaryItem }>(`/expedients/${encodeURIComponent(String(id))}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  updateStatus: (number: string, status: string, observations?: string) =>
    request<ExpedientDetailData>(`/expedients/${encodeURIComponent(number)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, observations: observations || '' }),
    }),

  updateAdvisor: (number: string, payload: { teacherId: number; resolutionNumber: string; assignedAt: string }) =>
    request<ExpedientDetailData>(`/expedients/${encodeURIComponent(number)}/advisor`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateJury: (
    number: string,
    payload: { resolutionNumber: string; members: Array<{ teacherId: number; role: string }> }
  ) =>
    request<ExpedientDetailData>(`/expedients/${encodeURIComponent(number)}/jury`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createDraw: (
    number: string,
    payload: { drawDate: string; resolutionNumber: string; teacherIds: number[] }
  ) =>
    request<ExpedientDetailData>(`/expedients/${encodeURIComponent(number)}/draw`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDefense: (number: string, payload: { defenseDate: string; result: string }) =>
    request<ExpedientDetailData>(`/expedients/${encodeURIComponent(number)}/defense`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  replaceAcademic: (id: number | string, payload: unknown) =>
    request<ExpedientDetailData>(`/expedients/${id}/academic`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  delete: (number: string) =>
    request<void>(`/expedients/${encodeURIComponent(number)}`, {
      method: 'DELETE',
    }),
}

export interface DashboardMetrics {
  total: number
  active: number
  observed: number
  defended: number
  statusDistribution: Record<string, number>
  upcomingDefenses: BackendExpedientSummary[]
  recentExpedients: BackendExpedientSummary[]
  asOfDate?: string
  timeZone?: string
}

export const dashboardApi = {
  getMetrics: (year?: number | string, schoolId?: number | string, signal?: AbortSignal) => {
    const params = new URLSearchParams()
    if (year && year !== 'all') params.append('year', String(year))
    if (schoolId && schoolId !== 'all') params.append('schoolId', String(schoolId))
    const query = params.toString() ? `?${params.toString()}` : ''
    return request<DashboardMetrics>(`/dashboard${query}`, { signal })
  },
}
