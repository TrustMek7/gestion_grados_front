import { notifyAuthorizationFailure } from '../../services/auth-events'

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
  signal?: AbortSignal,
  expectedSuccessStatus?: number
): Promise<T> {
  const token = getAuthToken()
  const multipart = body instanceof FormData
  const init: RequestInit = {
    method,
    headers: {
      ...(body === undefined || multipart ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: multipart ? body : JSON.stringify(body) }),
    signal,
  }

  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    if (error instanceof TypeError) throw new NetworkError(error.message)
    throw error
  }

  notifyAuthorizationFailure(response.status, token ?? null)
  const apiError = await parseJsonOrError(response)
  if (apiError) throw apiError
  if (expectedSuccessStatus !== undefined && response.status !== expectedSuccessStatus) {
    throw new ApiError({
      status: response.status,
      error: 'UnexpectedResponse',
      message: `El servidor respondió ${response.status} y no confirmó la operación.`,
    })
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  if (!text.trim()) return undefined as T
  try {
    return JSON.parse(text) as T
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

export function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  return request<T>('GET', url, undefined, signal)
}

export function post<TResponse, TBody = unknown>(
  url: string,
  body: TBody,
  signal?: AbortSignal
): Promise<TResponse> {
  return request<TResponse>('POST', url, body, signal)
}

export function put<TResponse, TBody = unknown>(
  url: string,
  body: TBody,
  signal?: AbortSignal
): Promise<TResponse> {
  return request<TResponse>('PUT', url, body, signal)
}

export function postForm<T>(url: string, body: FormData, signal?: AbortSignal): Promise<T> {
  return request<T>('POST', url, body, signal)
}

export function patch<TResponse, TBody = unknown>(url: string, body: TBody): Promise<TResponse> {
  return request<TResponse>('PATCH', url, body)
}

export async function del(url: string, signal?: AbortSignal): Promise<void> {
  await request<void>('DELETE', url, undefined, signal, 204)
}

// Obtiene el token de autorización (JWT de Google o sesión activa).
export function getAuthToken(): string | undefined {
  try {
    return sessionStorage.getItem('unsa.auth-token') || undefined
  } catch {
    return undefined
  }
}

