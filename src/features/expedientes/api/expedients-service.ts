import { api } from '../../../shared/api/config'
import { get, patch, post, put } from '../../../shared/api/http-client'
import type { ExpedientDetail, ExpedientRequest, ExpedientResponse, ExpedientSummary } from './api-types'

export interface ExpedientSearchParams {
  search?: string
  schoolId?: number | string
  statusId?: number | string
  modalityId?: number | string
  year?: number | string
  page?: number
  size?: number
}

export function searchExpedients(
  params: ExpedientSearchParams | string = {},
  signal?: AbortSignal
): Promise<ExpedientSummary[]> {
  if (typeof params === 'string') {
    return get<ExpedientSummary[]>(`${api.expedients()}/search?search=${encodeURIComponent(params)}`, signal)
  }
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.append(key, String(value))
  })
  const suffix = query.size ? `?${query}` : ''
  return get<ExpedientSummary[]>(`${api.expedients()}/search${suffix}`, signal)
}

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

export function updateExpedientStatus(
  number: string,
  status: string,
  observations?: string,
  signal?: AbortSignal
): Promise<ExpedientDetail> {
  return patch<ExpedientDetail, { status: string; observations: string }>(
    `${api.expedient(encodeURIComponent(number))}/status`,
    { status, observations: observations ?? '' },
    signal
  )
}
