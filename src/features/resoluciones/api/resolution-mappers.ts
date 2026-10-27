import { normalizeSearch } from '../../dashboard/dashboard-model'
import type {
  ResolutionFormValues,
  ResolutionRequest,
  ResolutionResponse,
} from './resolution-types'

function nullableText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed || null
}

export function buildResolutionRequest(
  expedientId: number,
  values: ResolutionFormValues
): ResolutionRequest {
  if (!Number.isSafeInteger(expedientId) || expedientId <= 0) {
    throw new TypeError('El expediente debe ser un ID válido del servidor.')
  }
  const number = values.number.trim()
  if (!number) throw new TypeError('El número de resolución es obligatorio.')
  return {
    expedientId,
    number,
    resolutionDate: nullableText(values.date),
    resolutionType: nullableText(values.type),
    fileUrl: nullableText(values.fileUrl),
  }
}

export function buildResolutionUpdateRequest(
  original: ResolutionResponse,
  values: ResolutionFormValues
): ResolutionRequest {
  return buildResolutionRequest(original.expedientId, values)
}

export function resolutionFormFromResponse(
  resolution: ResolutionResponse
): ResolutionFormValues {
  return {
    number: resolution.number,
    date: resolution.resolutionDate ?? '',
    type: resolution.resolutionType ?? '',
    fileUrl: resolution.fileUrl ?? '',
  }
}

function compareResolutions(left: ResolutionResponse, right: ResolutionResponse): number {
  if (left.resolutionDate && right.resolutionDate) {
    const byDate = right.resolutionDate.localeCompare(left.resolutionDate)
    if (byDate !== 0) return byDate
  } else if (left.resolutionDate) {
    return -1
  } else if (right.resolutionDate) {
    return 1
  }
  return right.id - left.id
}

export function sortResolutions(resolutions: ResolutionResponse[]): ResolutionResponse[] {
  return [...resolutions].sort(compareResolutions)
}

export function filterResolutions(
  resolutions: ResolutionResponse[],
  search: string
): ResolutionResponse[] {
  const term = normalizeSearch(search)
  if (!term) return sortResolutions(resolutions)
  // TODO(B-04): reemplazar por búsqueda del backend cuando exista el endpoint.
  return sortResolutions(
    resolutions.filter((resolution) => normalizeSearch(resolution.number).includes(term))
  )
}
