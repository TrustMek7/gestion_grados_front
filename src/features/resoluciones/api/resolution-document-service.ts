import { api, apiBaseUrl } from '../../../shared/api/config'
import { get, getBlob, postForm } from '../../../shared/api/http-client'
import type { ResolutionResponse } from './resolution-types'

/** POST /resolutions/{id}/document: multipart con la parte `file` (PDF hasta 10 MiB). */
export function uploadResolutionDocument(resolutionId: number, file: File): Promise<ResolutionResponse> {
  const form = new FormData()
  form.append('file', file)
  return postForm<ResolutionResponse>(`${api.resolution(resolutionId)}/document`, form)
}

export function reloadResolution(resolutionId: number): Promise<ResolutionResponse> {
  return get<ResolutionResponse>(api.resolution(resolutionId))
}

/**
 * Devuelve el ID si fileUrl apunta al PDF almacenado por este backend. Ese enlace
 * exige Bearer JWT, por lo que no puede abrirse como un enlace público.
 */
export function storedDocumentId(fileUrl: string): number | null {
  let url: URL
  try { url = new URL(fileUrl) } catch { return null }
  const base = new URL(apiBaseUrl)
  if (url.origin !== base.origin) return null
  const match = url.pathname.match(/\/resolutions\/(\d+)\/document$/)
  return match ? Number(match[1]) : null
}

export function downloadResolutionDocument(resolutionId: number): Promise<Blob> {
  return getBlob(`${api.resolution(resolutionId)}/document`, 'application/pdf')
}

// Activado por defecto desde que el backend publica el endpoint; VITE_FEATURE_RESOLUTION_PDF=false lo oculta.
export const resolutionPdfEnabled = import.meta.env.VITE_FEATURE_RESOLUTION_PDF !== 'false'
export const RESOLUTION_PDF_MAX_BYTES = 10 * 1024 * 1024

/** Mensaje de error para un PDF no admitido por el backend, o null si es válido. */
export function resolutionPdfError(file: File): string | null {
  if (file.type !== 'application/pdf') return 'Selecciona un archivo PDF.'
  if (file.size > RESOLUTION_PDF_MAX_BYTES) return 'El archivo supera el límite de 10 MB.'
  return null
}
