/** Contrato exacto de /resolutions. */
export interface ResolutionResponse {
  id: number
  expedientId: number
  number: string
  resolutionDate: string | null
  resolutionType: string | null
  fileUrl: string | null
}

export interface ResolutionRequest {
  expedientId: number
  number: string
  resolutionDate: string | null
  resolutionType: string | null
  fileUrl: string | null
}

export interface ResolutionFormValues {
  number: string
  date: string
  type: string
  fileUrl: string
}

export function isResolutionResponse(value: unknown): value is ResolutionResponse {
  if (typeof value !== 'object' || value === null) return false
  const resolution = value as Record<string, unknown>
  return Number.isSafeInteger(resolution.id)
    && Number.isSafeInteger(resolution.expedientId)
    && typeof resolution.number === 'string'
    && (resolution.resolutionDate === null || typeof resolution.resolutionDate === 'string')
    && (resolution.resolutionType === null || typeof resolution.resolutionType === 'string')
    && (resolution.fileUrl === null || typeof resolution.fileUrl === 'string')
}
