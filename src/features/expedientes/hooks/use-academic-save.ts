import { useCallback, useState } from 'react'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { replaceAcademic } from '../api/academic-service'
import type { AcademicRequest } from '../api/academic-types'
import type { ExpedientDetail } from '../api/api-types'

export function useAcademicSave(
  backendId: number,
  onSaved: (detail: ExpedientDetail) => void
) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const save = useCallback(async (request: AcademicRequest, message: string) => {
    setSaving(true)
    setError('')
    setSuccess('')
    setFieldErrors({})
    try {
      const saved = await replaceAcademic(backendId, request)
      onSaved(saved)
      setSuccess(message)
      return true
    } catch (cause: unknown) {
      if (cause instanceof ApiError) {
        setError(cause.message)
        setFieldErrors(cause.validationErrors)
      } else if (cause instanceof NetworkError) {
        setError('No se pudo conectar con el servidor.')
      } else {
        setError('No se pudieron guardar los cambios.')
      }
      return false
    } finally {
      setSaving(false)
    }
  }, [backendId, onSaved])

  return { save, saving, error, success, fieldErrors }
}
