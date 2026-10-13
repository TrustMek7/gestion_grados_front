import { api } from '../../../shared/api/config'
import { get, post, put } from '../../../shared/api/http-client'
import type { ResearchWorkRequest, ResearchWorkResponse } from './api-types'

export function listResearchWorks(signal?: AbortSignal): Promise<ResearchWorkResponse[]> {
  return get<ResearchWorkResponse[]>(api.researchWorks(), signal)
}

export function createResearchWork(
  body: ResearchWorkRequest,
  signal?: AbortSignal
): Promise<ResearchWorkResponse> {
  return post<ResearchWorkResponse, ResearchWorkRequest>(api.researchWorks(), body, signal)
}

export function updateResearchWork(
  id: number,
  body: ResearchWorkRequest,
  signal?: AbortSignal
): Promise<ResearchWorkResponse> {
  return put<ResearchWorkResponse, ResearchWorkRequest>(api.researchWork(id), body, signal)
}
