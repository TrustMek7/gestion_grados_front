import { api } from '../../../shared/api/config'
import { get, postForm } from '../../../shared/api/http-client'
import type { ResolutionResponse } from './resolution-types'

// PENDIENTE-BACK: N1 · este endpoint propuesto aún no forma parte del OpenAPI actual.
export function uploadResolutionDocument(resolutionId: number, file: File): Promise<ResolutionResponse> {
  const form = new FormData()
  form.append('file', file)
  return postForm<ResolutionResponse>(`${api.resolution(resolutionId)}/document`, form)
}

export function reloadResolution(resolutionId: number): Promise<ResolutionResponse> {
  return get<ResolutionResponse>(api.resolution(resolutionId))
}

export const resolutionPdfEnabled = import.meta.env.VITE_FEATURE_RESOLUTION_PDF === 'true'
export const RESOLUTION_PDF_MAX_BYTES = 20 * 1024 * 1024
