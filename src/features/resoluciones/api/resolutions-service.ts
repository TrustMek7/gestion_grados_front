import { api } from '../../../shared/api/config'
import { del, get, post, put } from '../../../shared/api/http-client'
import type { ResolutionRequest, ResolutionResponse } from './resolution-types'

export function getResolutions(signal?: AbortSignal): Promise<ResolutionResponse[]> {
  return get<ResolutionResponse[]>(api.resolutions(), signal)
}

export function getResolution(id: number, signal?: AbortSignal): Promise<ResolutionResponse> {
  return get<ResolutionResponse>(api.resolution(id), signal)
}

export function createResolution(
  body: ResolutionRequest,
  signal?: AbortSignal
): Promise<ResolutionResponse> {
  return post<ResolutionResponse, ResolutionRequest>(api.resolutions(), body, signal)
}

export function updateResolution(
  id: number,
  body: ResolutionRequest,
  signal?: AbortSignal
): Promise<ResolutionResponse> {
  return put<ResolutionResponse, ResolutionRequest>(api.resolution(id), body, signal)
}

export function deleteResolution(id: number, signal?: AbortSignal): Promise<void> {
  return del(api.resolution(id), signal, { expectStatus: [204] })
}
