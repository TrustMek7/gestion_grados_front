import type { Dossier } from '../expedientes/types'
import type { ResolutionFormValues } from './api/resolution-types'

export interface ResolutionExpedientOption {
  id: number
  number: string
}

export type ResolutionFormField = 'expedientId' | 'number' | 'date' | 'type' | 'fileUrl'
export type ResolutionFormErrors = Partial<Record<ResolutionFormField, string>>

export const resolutionTypeSuggestions = [
  'Asesor',
  'Jurado',
  'Sorteo',
  'Sustentación',
  'Título',
  'Otro',
] as const

export function backendExpedientOptions(records: Dossier[]): ResolutionExpedientOption[] {
  const options: ResolutionExpedientOption[] = []
  for (const record of records) {
    if (record.backendId === undefined) continue
    options.push({ id: record.backendId, number: record.id })
  }
  return options.sort((left, right) => left.number.localeCompare(right.number, 'es', { numeric: true }))
}

export function validateResolutionForm(
  values: ResolutionFormValues,
  expedientId: number
): ResolutionFormErrors {
  const errors: ResolutionFormErrors = {}
  if (!Number.isSafeInteger(expedientId) || expedientId <= 0) {
    errors.expedientId = 'Selecciona un expediente del servidor.'
  }
  const number = values.number.trim()
  if (!number) errors.number = 'Ingresa el número de resolución.'
  else if (number.length > 100) errors.number = 'El número no puede superar los 100 caracteres.'
  if (values.date && !/^\d{4}-\d{2}-\d{2}$/.test(values.date)) {
    errors.date = 'Ingresa una fecha válida.'
  }
  if (values.type.trim().length > 50) {
    errors.type = 'El tipo no puede superar los 50 caracteres.'
  }
  return errors
}
