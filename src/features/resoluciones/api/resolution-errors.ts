import { ApiError, NetworkError } from '../../../shared/api/http-client'
import type { ResolutionFormErrors, ResolutionFormField } from '../resolution-form-model'

export interface ResolutionSaveError {
  message: string
  fieldErrors: ResolutionFormErrors
}

const serverFields: Record<string, { field: ResolutionFormField; message: string }> = {
  expedientId: { field: 'expedientId', message: 'Selecciona un expediente válido.' },
  number: { field: 'number', message: 'Revisa el número de resolución.' },
  resolutionDate: { field: 'date', message: 'Revisa la fecha de resolución.' },
  resolutionType: { field: 'type', message: 'Revisa el tipo de resolución.' },
  fileUrl: { field: 'fileUrl', message: 'Revisa la URL del documento.' },
}

function conflictMessage(error: ApiError): ResolutionSaveError {
  if (error.message.toLowerCase().includes('número') || error.message.toLowerCase().includes('numero')) {
    return {
      message: 'Ya existe una resolución con ese número para el expediente.',
      fieldErrors: { number: 'Usa un número distinto para este expediente.' },
    }
  }
  return {
    message: 'La resolución entra en conflicto con datos existentes.',
    fieldErrors: {},
  }
}

export function mapResolutionSaveError(cause: unknown): ResolutionSaveError {
  if (cause instanceof ApiError) {
    if (cause.status === 409) return conflictMessage(cause)
    if (cause.status === 400) {
      const fieldErrors: ResolutionFormErrors = {}
      let unknownField = false
      for (const key of Object.keys(cause.validationErrors)) {
        const mapped = serverFields[key]
        if (!mapped) {
          unknownField = true
          continue
        }
        fieldErrors[mapped.field] = mapped.message
      }
      return {
        message: unknownField || !Object.keys(fieldErrors).length
          ? 'El servidor rechazó algunos datos. Revisa la información e intenta nuevamente.'
          : 'Revisa los campos marcados.',
        fieldErrors,
      }
    }
    if (cause.status === 404) {
      return {
        message: 'No se encontró el expediente seleccionado. Actualiza la página e intenta nuevamente.',
        fieldErrors: {},
      }
    }
    if (cause.status >= 500) {
      return {
        message: 'El servidor no pudo guardar la resolución. Intenta nuevamente.',
        fieldErrors: {},
      }
    }
    return { message: cause.message, fieldErrors: {} }
  }
  if (cause instanceof NetworkError) {
    return {
      message: 'No se pudo conectar con el servidor. La resolución no se guardó.',
      fieldErrors: {},
    }
  }
  if (cause instanceof Error && cause.message) {
    return { message: cause.message, fieldErrors: {} }
  }
  return { message: 'No se pudo guardar la resolución.', fieldErrors: {} }
}

export function mapResolutionDeleteError(cause: unknown, phase: 'verify' | 'delete'): string {
  if (cause instanceof NetworkError) {
    return phase === 'verify'
      ? 'No se pudo verificar si la resolución está vinculada. No se eliminó.'
      : 'No se pudo conectar con el servidor. La eliminación no se confirmó.'
  }
  if (cause instanceof ApiError) {
    if (cause.status === 409) {
      return `El servidor rechazó la eliminación por un conflicto: ${cause.message}`
    }
    if (cause.status === 404) {
      return phase === 'verify'
        ? 'No se encontró el expediente de la resolución. No se eliminó.'
        : 'La resolución ya no existe en el servidor.'
    }
    if (cause.status >= 500) {
      return phase === 'verify'
        ? 'El servidor no permitió verificar las vinculaciones. No se eliminó.'
        : 'El servidor no confirmó la eliminación. La resolución no se eliminó.'
    }
    return cause.message
  }
  if (cause instanceof Error && cause.message) return cause.message
  return 'No se pudo eliminar la resolución.'
}
