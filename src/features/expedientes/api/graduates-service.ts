import { api } from '../../../shared/api/config'
import { get, post, put } from '../../../shared/api/http-client'
import type { GraduateRequest, GraduateResponse } from './api-types'

export function listGraduates(signal?: AbortSignal): Promise<GraduateResponse[]> {
  return get<GraduateResponse[]>(api.graduates(), signal)
}

export function getGraduateById(id: number, signal?: AbortSignal): Promise<GraduateResponse> {
  return get<GraduateResponse>(api.graduate(id), signal)
}

export function createGraduate(
  body: GraduateRequest,
  signal?: AbortSignal
): Promise<GraduateResponse> {
  return post<GraduateResponse, GraduateRequest>(api.graduates(), body, signal)
}

export function updateGraduate(
  id: number,
  body: GraduateRequest,
  signal?: AbortSignal
): Promise<GraduateResponse> {
  return put<GraduateResponse, GraduateRequest>(api.graduate(id), body, signal)
}
