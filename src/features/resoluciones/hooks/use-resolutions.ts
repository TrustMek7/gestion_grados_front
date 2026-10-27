import { useCallback, useEffect, useState } from 'react'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { getResolutions } from '../api/resolutions-service'
import type { ResolutionResponse } from '../api/resolution-types'

function resolutionsErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor.'
  return 'No se pudieron cargar las resoluciones.'
}

export function useResolutions() {
  const [resolutions, setResolutions] = useState<ResolutionResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const reload = useCallback(() => {
    setResolutions([])
    setLoading(true)
    setError('')
    setAttempt((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void getResolutions(controller.signal)
      .then((response) => setResolutions(response))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(resolutionsErrorMessage(cause))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [attempt])

  return { resolutions, loading, error, reload }
}
