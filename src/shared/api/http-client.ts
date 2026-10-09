import { apiBaseUrl } from './config'

class ApiError extends Error {
  declare status: number
  declare error: string
  declare message: string
  declare validationErrors: Record<string, string>
  declare timestamp: string

  constructor(
    init: {
      status: number
      error: string
      message: string
      validationErrors?: Record<string, string>
      timestamp?: string
    }
  ) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.error = init.error
    this.message = init.message
    this.validationErrors = init.validationErrors ?? {}
    this.timestamp = init.timestamp ?? new Date().toISOString()
  }
}

class NetworkError extends Error {
  declare status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = 'NetworkError'
    this.status = status
  }
}

async function parseJsonOrError(response: Response): Promise<ApiError | null> {
  try {
    const text = await response.text()
    let data: unknown
    try {
      data = JSON.parse(text)
    } catch {
      if (!response.ok) {
        return new ApiError({
          status: response.status,
          error: 'Error',
          message: 'Unknown error',
          timestamp: new Date().toISOString(),
        })
      }
      return null
    }

    if (!response.ok) {
      return new ApiError({
        status: (data as { timestamp: string; status: number; error: string; message: string; validationErrors: Record<string, string> }).status,
        error: (data as { timestamp: string; status: number; error: string; message: string; validationErrors: Record<string, string> }).error,
        message: (data as { timestamp: string; status: number; error: string; message: string; validationErrors: Record<string, string> }).message,
        validationErrors: (data as { timestamp: string; status: number; error: string; message: string; validationErrors: Record<string, string> }).validationErrors,
        timestamp: (data as { timestamp: string; status: number; error: string; message: string; validationErrors: Record<string, string> }).timestamp,
      })
    }

    return null
  } catch {
    if (!response.ok) {
      return new ApiError({
        status: response.status,
        error: 'Error',
        message: 'Unknown error',
        timestamp: new Date().toISOString(),
      })
    }
    return null
  }
}

export async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const url = `${apiBaseUrl}${path}`

  const init: RequestInit = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
    },
    signal,
  }

  try {
    const response = await fetch(url, init)

    if (response.status === 204) {
      return {} as T
    }

    const apiError = await parseJsonOrError(response)
    if (apiError) {
      throw apiError
    }

    return {} as T
  } catch (error) {
    const err = error as Error
    if (err.name === 'AbortError') {
      throw error
    }
    if (error instanceof TypeError) {
      throw new NetworkError(error.message)
    }
    throw error
  }
}

export async function post<TResponse, TBody = unknown>(
  path: string,
  body: TBody,
  signal?: AbortSignal
): Promise<TResponse> {
  const url = `${apiBaseUrl}${path}`

  const init: RequestInit = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  }

  try {
    const response = await fetch(url, init)

    if (response.status === 204) {
      return {} as TResponse
    }

    const apiError = await parseJsonOrError(response)
    if (apiError) {
      throw apiError
    }

    return {} as TResponse
  } catch (error) {
    const err = error as Error
    if (err.name === 'AbortError') {
      throw error
    }
    if (error instanceof TypeError) {
      throw new NetworkError(error.message)
    }
    throw error
  }
}

export async function put<TResponse, TBody = unknown>(
  path: string,
  body: TBody,
  signal?: AbortSignal
): Promise<TResponse> {
  const url = `${apiBaseUrl}${path}`

  const init: RequestInit = {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  }

  try {
    const response = await fetch(url, init)

    if (response.status === 204) {
      return {} as TResponse
    }

    const apiError = await parseJsonOrError(response)
    if (apiError) {
      throw apiError
    }

    return {} as TResponse
  } catch (error) {
    const err = error as Error
    if (err.name === 'AbortError') {
      throw error
    }
    if (error instanceof TypeError) {
      throw new NetworkError(error.message)
    }
    throw error
  }
}

export async function del(path: string, signal?: AbortSignal): Promise<void> {
  const url = `${apiBaseUrl}${path}`

  const init: RequestInit = {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
    },
    signal,
  }

  try {
    const response = await fetch(url, init)

    if (response.status === 204) {
      return
    }

    const apiError = await parseJsonOrError(response)
    if (apiError) {
      throw apiError
    }
  } catch (error) {
    const err = error as Error
    if (err.name === 'AbortError') {
      throw error
    }
    if (error instanceof TypeError) {
      throw new NetworkError(error.message)
    }
    throw error
  }
}

// Punto de extensión para el token de autorización.
// Devuelve undefined hoy; cuando haya auth real, esta función debería
// leer el token de la sesión OAuth2 y devolver la cadena.
export function getAuthToken(): string | undefined {
  return undefined
}