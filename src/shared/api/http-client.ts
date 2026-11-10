import { notifyAuthorizationFailure } from './auth-events'
import { getStoredToken } from './session'

export class ApiError extends Error {
  declare status: number
  declare error: string
  declare message: string
  declare validationErrors: Record<string, string>
  declare timestamp: string

  constructor(init: {
    status: number
    error: string
    message: string
    validationErrors?: Record<string, string>
    timestamp?: string
  }) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.error = init.error
    this.message = init.message
    this.validationErrors = init.validationErrors ?? {}
    this.timestamp = init.timestamp ?? new Date().toISOString()
  }
}

export class NetworkError extends Error {
  declare status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = 'NetworkError'
    this.status = status
  }
}

type ApiErrorPayload = {
  status?: unknown
  error?: unknown
  message?: unknown
  validationErrors?: unknown
  timestamp?: unknown
}

export interface RequestOptions {
  signal?: AbortSignal
  skipAuthFailure?: boolean
  expectStatus?: number[]
  headers?: Record<string, string>
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return typeof value === 'object' && value !== null
    && Object.values(value).every((item) => typeof item === 'string')
}

async function parseJsonOrError(response: Response): Promise<ApiError | null> {
  if (response.ok) return null

  try {
    const text = await response.text()
    const payload: unknown = JSON.parse(text)
    if (typeof payload !== 'object' || payload === null) throw new Error('Invalid API error body')
    const data = payload as ApiErrorPayload
    return new ApiError({
      status: typeof data.status === 'number' ? data.status : response.status,
      error: typeof data.error === 'string' ? data.error : 'Error',
      message: typeof data.message === 'string' ? data.message : 'Ocurrió un error inesperado en el servidor.',
      validationErrors: isStringRecord(data.validationErrors) ? data.validationErrors : {},
      timestamp: typeof data.timestamp === 'string' ? data.timestamp : undefined,
    })
  } catch {
    return new ApiError({
      status: response.status,
      error: 'Error',
      message: 'Ocurrió un error inesperado en el servidor.',
    })
  }
}

async function request<T>(
  method: string,
  url: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<T> {
  return (await requestWithHeaders<T>(method, url, body, options)).data
}

async function requestWithHeaders<T>(
  method: string,
  url: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<{ data: T; headers: Headers }> {
  const token = getStoredToken()
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json'

  const init: RequestInit = {
    method,
    headers,
    signal: options.signal,
    ...(body === undefined ? {} : { body: isFormData ? body : JSON.stringify(body) }),
  }

  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    if (error instanceof TypeError) throw new NetworkError(error.message)
    throw error
  }

  if (!options.skipAuthFailure) notifyAuthorizationFailure(response.status, token)
  const apiError = await parseJsonOrError(response)
  if (apiError) throw apiError

  if (options.expectStatus && !options.expectStatus.includes(response.status)) {
    throw new ApiError({
      status: response.status,
      error: 'UnexpectedResponse',
      message: `El servidor respondió ${response.status} y no confirmó la operación.`,
    })
  }

  if (response.status === 204) return { data: undefined as T, headers: response.headers }

  const text = await response.text()
  if (!text.trim()) return { data: undefined as T, headers: response.headers }
  try {
    return { data: JSON.parse(text) as T, headers: response.headers }
  } catch {
    throw new ApiError({
      status: response.status,
      error: 'InvalidResponse',
      message: 'La respuesta del servidor no es JSON válido.',
      validationErrors: {},
      timestamp: new Date().toISOString(),
    })
  }
}

/** Descarga binaria autenticada (p. ej. PDF), con el mismo tratamiento de 401/403 y errores. */
export async function getBlob(url: string, accept: string, signal?: AbortSignal): Promise<Blob> {
  const token = getStoredToken()
  let response: Response
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { Accept: accept, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal,
    })
  } catch (error) {
    if (error instanceof TypeError) throw new NetworkError(error.message)
    throw error
  }
  notifyAuthorizationFailure(response.status, token)
  const apiError = await parseJsonOrError(response)
  if (apiError) throw apiError
  return response.blob()
}

/** GET que también devuelve las cabeceras de respuesta (p. ej. ETag). */
export function getWithHeaders<T>(url: string, signal?: AbortSignal): Promise<{ data: T; headers: Headers }> {
  return requestWithHeaders<T>('GET', url, undefined, { signal })
}

export function get<T>(url: string, signal?: AbortSignal, options: Omit<RequestOptions, 'signal'> = {}): Promise<T> {
  return request<T>('GET', url, undefined, { signal, ...options })
}

export function post<TResponse, TBody = unknown>(
  url: string,
  body: TBody,
  signal?: AbortSignal,
  options: Omit<RequestOptions, 'signal'> = {}
): Promise<TResponse> {
  return request<TResponse>('POST', url, body, { signal, ...options })
}

export function postForm<TResponse>(
  url: string,
  body: FormData,
  signal?: AbortSignal,
  options: Omit<RequestOptions, 'signal'> = {}
): Promise<TResponse> {
  return request<TResponse>('POST', url, body, { signal, ...options })
}

export function put<TResponse, TBody = unknown>(
  url: string,
  body: TBody,
  signal?: AbortSignal,
  options: Omit<RequestOptions, 'signal'> = {}
): Promise<TResponse> {
  return request<TResponse>('PUT', url, body, { signal, ...options })
}

export function patch<TResponse, TBody = unknown>(
  url: string,
  body: TBody,
  signal?: AbortSignal,
  options: Omit<RequestOptions, 'signal'> = {}
): Promise<TResponse> {
  return request<TResponse>('PATCH', url, body, { signal, ...options })
}

export async function del(url: string, signal?: AbortSignal, options: Omit<RequestOptions, 'signal'> = {}): Promise<void> {
  await request<void>('DELETE', url, undefined, { expectStatus: [204], signal, ...options })
}

// Obtiene el token de autorización (JWT de Google o sesión activa).
export function getAuthToken(): string | undefined {
  return getStoredToken() ?? undefined
}
