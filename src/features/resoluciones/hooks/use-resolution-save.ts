import { useCallback, useState } from 'react'
import {
  buildResolutionRequest,
  buildResolutionUpdateRequest,
} from '../api/resolution-mappers'
import { createResolution, updateResolution } from '../api/resolutions-service'
import { isResolutionResponseForOperation } from '../api/resolution-types'
import type { ResolutionFormValues, ResolutionResponse } from '../api/resolution-types'
import { mapResolutionSaveError } from '../api/resolution-errors'
import type { ResolutionFormErrors } from '../resolution-form-model'

export function useResolutionSave() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<ResolutionFormErrors>({})

  const clearError = useCallback(() => setError(''), [])
  const clearFieldError = useCallback((field: keyof ResolutionFormErrors) => {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }, [])

  const save = useCallback(async (
    original: ResolutionResponse | null,
    expedientId: number,
    values: ResolutionFormValues
  ): Promise<ResolutionResponse | null> => {
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const body = original
        ? buildResolutionUpdateRequest(original, values)
        : buildResolutionRequest(expedientId, values)
      const saved = original
        ? await updateResolution(original.id, body)
        : await createResolution(body)
      if (!isResolutionResponseForOperation(saved, {
        expedientId: body.expedientId,
        ...(original ? { id: original.id } : {}),
      })) {
        throw new Error('El servidor devolvió una respuesta inesperada que no corresponde a la operación. No se actualizó el listado.')
      }
      return saved
    } catch (cause: unknown) {
      const mapped = mapResolutionSaveError(cause)
      setError(mapped.message)
      setFieldErrors(mapped.fieldErrors)
      return null
    } finally {
      setSaving(false)
    }
  }, [])

  return { save, saving, error, fieldErrors, clearError, clearFieldError }
}
