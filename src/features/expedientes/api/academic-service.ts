import { api } from '../../../shared/api/config'
import { put } from '../../../shared/api/http-client'
import type { AcademicRequest } from './academic-types'
import type { ExpedientDetail } from './api-types'

/** ifMatch: ETag del detalle usado como base; el backend responde 412 si el expediente cambió. */
export function replaceAcademic(
  id: number,
  body: AcademicRequest,
  signal?: AbortSignal,
  ifMatch?: string | null
): Promise<ExpedientDetail> {
  return put<ExpedientDetail, AcademicRequest>(api.expedientAcademic(id), body, signal, ifMatch ? { headers: { 'If-Match': ifMatch } } : {})
}
