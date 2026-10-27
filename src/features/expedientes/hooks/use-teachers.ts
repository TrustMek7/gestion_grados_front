import { useCallback, useEffect, useState } from 'react'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { getTeachers } from '../api/catalogs-service'
import type { CatalogTeacher } from '../api/api-types'

function teachersErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor.'
  return 'No se pudo cargar la lista de docentes.'
}

export function useTeachers() {
  const [teachers, setTeachers] = useState<CatalogTeacher[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setAttempt((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void getTeachers(controller.signal)
      .then((response) => setTeachers(response))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(teachersErrorMessage(cause))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [attempt])

  return { teachers, loading, error, reload }
}
