import { api } from '../../../shared/api/config'
import { put } from '../../../shared/api/http-client'
import type { AcademicRequest } from './academic-types'
import type { ExpedientDetail } from './api-types'

export function replaceAcademic(
  id: number,
  body: AcademicRequest,
  signal?: AbortSignal
): Promise<ExpedientDetail> {
  return put<ExpedientDetail, AcademicRequest>(api.expedientAcademic(id), body, signal)
}
