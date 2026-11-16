import { useCallback, useEffect, useState } from 'react'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { getExpedientDetail } from '../api/expedients-service'
import type { ExpedientDetail } from '../api/api-types'

function detailErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor.'
  return 'No se pudo cargar el detalle del expediente.'
}

export function useExpedientDetail(id: number) {
  const [detail, setDetail] = useState<ExpedientDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const reload = useCallback(() => {
    setDetail(null)
    setLoading(true)
    setError('')
    setAttempt((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void getExpedientDetail(id, controller.signal)
      .then((response) => { if (!controller.signal.aborted) setDetail(response) })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(detailErrorMessage(cause))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [id, attempt])

  return { detail, loading, error, reload, setDetail }
}
