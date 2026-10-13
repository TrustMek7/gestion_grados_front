/**
 * Cliente HTTP unificado para el Backend de Grados y Títulos UNSA.
 * Conecta con los endpoints bajo /api/v1 de Spring Boot (puerto 8080).
 */

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || 'http://localhost:8080/api/v1'
export const TOKEN_STORAGE_KEY = 'unsa.auth-token'

export function isAutomatedTest(): boolean {
  if (typeof window === 'undefined') return true
  return Boolean(
    window.navigator.webdriver ||
    window.navigator.userAgent.includes('Playwright') ||
    window.location.port === '4173'
  )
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

export interface ExpedientSummaryItem {
  id: number
  number: string
  startDate: string
  graduateId: number
  graduateName?: string
  documentNumber?: string
  studentCode?: string | null
  schoolId?: number
  schoolName?: string
  academicProgram?: string
  modalityId?: number
  modalityName?: string
  statusId?: number
  statusName?: string
  researchTitle?: string
  defenseDate?: string | null
  defenseResult?: string | null
  updatedAt?: string
  degree?: string | null
  observations?: string | null
  createdByName?: string
  updatedByName?: string
  createdById?: number
  updatedById?: number
}

export interface ExpedientDetailData {
  summary: ExpedientSummaryItem
  resolutions: Array<{
    id: number
    number: string
    date?: string
    type?: string
    fileUrl?: string
  }>
  advisor?: {
    id: number
    teacherId: number
    teacherName: string
    resolutionId?: number
    resolutionNumber?: string
    assignedAt?: string
  } | null
  jury: Array<{
    id: number
    teacherId: number
    teacherName: string
    role: string
    resolutionId?: number
    resolutionNumber?: string
  }>
  draws: Array<{
    id: number
    date?: string
    resolutionId?: number
    resolutionNumber?: string
    teachers?: Array<{ id: number; fullName: string }>
  }>
  defense?: {
    id: number
    date?: string
    result?: string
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
  list: async (params?: {
    search?: string
    schoolId?: number | string
    statusId?: number | string
    modalityId?: number | string
    year?: number | string
    page?: number
    size?: number
  }): Promise<ExpedientSummaryItem[]> => {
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

  search: (query: string) =>
    request<ExpedientSummaryItem[]>(`/expedients/search?search=${encodeURIComponent(query)}`),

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
