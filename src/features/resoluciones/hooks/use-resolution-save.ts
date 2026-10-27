import { useCallback, useState } from 'react'
import {
  buildResolutionRequest,
  buildResolutionUpdateRequest,
} from '../api/resolution-mappers'
import { createResolution, updateResolution } from '../api/resolutions-service'
import { isResolutionResponse } from '../api/resolution-types'
import type { ResolutionFormValues, ResolutionResponse } from '../api/resolution-types'
import { mapResolutionSaveError } from '../api/resolution-errors'
import type { ResolutionFormErrors } from '../resolution-form-model'

export function useResolutionSave() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<ResolutionFormErrors>({})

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
      if (!isResolutionResponse(saved)) {
        throw new Error('El servidor devolvió una respuesta inesperada. La resolución no se guardó.')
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

  return { save, saving, error, fieldErrors }
}
