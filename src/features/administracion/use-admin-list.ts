import { useCallback, useEffect, useState } from 'react'
import { ApiError, NetworkError } from '../../shared/api/http-client'

export function adminError(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.status === 413) return 'El archivo supera el tamaño permitido por el servidor.'
    const details = [...new Set(Object.values(cause.validationErrors))].join(' ')
    return details ? `${cause.message} ${details}` : cause.message
  }
  if (cause instanceof NetworkError) return 'No se pudo conectar con el servidor. Comprueba el estado de la operación antes de reintentar.'
  return cause instanceof Error ? cause.message : 'No se pudo completar la operación.'
}

export function useAdminList<T>(load: (signal: AbortSignal) => Promise<T[]>) {
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const reload = useCallback(() => { setLoading(true); setError(''); setAttempt((v) => v + 1) }, [])
  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal).then((rows) => {
      if (!controller.signal.aborted) setItems(rows)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(adminError(cause))
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [load, attempt])
  return { items, setItems, loading, error, reload }
}
