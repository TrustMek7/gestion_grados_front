import { resolutionPdfError } from '../../resoluciones/api/resolution-document-service'

export interface InitialResolution {
  number: string
  date: string
  type: string
  pdf: File | null
}

export const emptyInitialResolution: InitialResolution = { number: '', date: '', type: '', pdf: null }
export type InitialResolutionErrors = Partial<Record<'number' | 'type' | 'pdf', string>>

export function hasInitialResolution(value: InitialResolution) {
  return Boolean(value.number.trim() || value.date || value.type.trim() || value.pdf)
}

/** La sección es opcional; si se completa algún dato, el número de resolución es obligatorio. */
export function validateInitialResolution(value: InitialResolution): InitialResolutionErrors {
  const errors: InitialResolutionErrors = {}
  if (!hasInitialResolution(value)) return errors
  const number = value.number.trim()
  if (!number) errors.number = 'Ingresa el número de resolución.'
  else if (number.length > 100) errors.number = 'Máximo 100 caracteres.'
  if (value.type.trim().length > 50) errors.type = 'Máximo 50 caracteres.'
  const pdf = value.pdf && resolutionPdfError(value.pdf)
  if (pdf) errors.pdf = pdf
  return errors
}
