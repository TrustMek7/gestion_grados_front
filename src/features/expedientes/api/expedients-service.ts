import { api } from '../../../shared/api/config'
import { get, post, put } from '../../../shared/api/http-client'
import type { ExpedientDetail, ExpedientRequest, ExpedientResponse } from './api-types'

export function getExpedientById(id: number, signal?: AbortSignal): Promise<ExpedientResponse> {
  return get<ExpedientResponse>(api.expedient(id), signal)
}

export function getExpedientDetail(id: number, signal?: AbortSignal): Promise<ExpedientDetail> {
  return get<ExpedientDetail>(api.expedientDetail(id), signal)
}

export function createExpedient(
  body: ExpedientRequest,
  signal?: AbortSignal
): Promise<ExpedientResponse> {
  return post<ExpedientResponse, ExpedientRequest>(api.expedients(), body, signal)
}

export function updateExpedient(
  id: number,
  body: ExpedientRequest,
  signal?: AbortSignal
): Promise<ExpedientResponse> {
  return put<ExpedientResponse, ExpedientRequest>(api.expedient(id), body, signal)
}
