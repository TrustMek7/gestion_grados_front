import { api } from '../../../shared/api/config'
import { ApiError, get, getWithHeaders, patch, post, put } from '../../../shared/api/http-client'
import type { CompleteExpedientRequest, ExpedientDetail, ExpedientRequest, ExpedientResponse, ExpedientSummary } from './api-types'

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

export interface ExpedientListResult {
  summaries: ExpedientSummary[]
  skippedNumbers: string[]
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await mapper(items[index]!)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()))
  return results
}

export async function loadExpedientSummaries(
  params: ExpedientSearchParams | string = {},
  signal?: AbortSignal
): Promise<ExpedientListResult> {
  try {
    return { summaries: await searchExpedients(params, signal), skippedNumbers: [] }
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 500) throw error

    // PENDIENTE-BACK: M1 · /expedients/search sin texto responde 500.
    const references = await get<ExpedientResponse[]>(api.expedients(), signal)
    const details = await mapWithConcurrency<ExpedientResponse, {
      summary?: ExpedientSummary
      number?: string
      error?: unknown
    }>(references, 5, async (reference) => {
      try {
        return { summary: (await getExpedientDetail(reference.id, signal)).summary }
      } catch (detailError) {
        if (signal?.aborted) throw detailError
        return { number: reference.number, error: detailError }
      }
    })
    const summaries: ExpedientSummary[] = []
    const skippedNumbers: string[] = []
    let firstError: unknown = null
    for (const detail of details) {
      if (detail.summary) summaries.push(detail.summary)
      else {
        if (!firstError) firstError = detail.error
        if (detail.number) skippedNumbers.push(detail.number)
      }
    }
    if (!summaries.length && references.length) throw firstError
    return { summaries, skippedNumbers }
  }
}

export function getExpedientById(id: number, signal?: AbortSignal): Promise<ExpedientResponse> {
  return get<ExpedientResponse>(api.expedient(id), signal)
}

export function getExpedientDetail(id: number, signal?: AbortSignal): Promise<ExpedientDetail> {
  return get<ExpedientDetail>(api.expedientDetail(id), signal)
}

/** Detalle con su versión (ETag) para enviarla como If-Match en el reemplazo académico. */
export async function getVersionedExpedientDetail(id: number, signal?: AbortSignal): Promise<{ detail: ExpedientDetail; etag: string | null }> {
  const { data, headers } = await getWithHeaders<ExpedientDetail>(api.expedientDetail(id), signal)
  return { detail: data, etag: headers.get('ETag') }
}

export function createExpedient(
  body: ExpedientRequest,
  signal?: AbortSignal
): Promise<ExpedientResponse> {
  return post<ExpedientResponse, ExpedientRequest>(api.expedients(), body, signal)
}

export function createCompleteExpedient(
  body: CompleteExpedientRequest,
  signal?: AbortSignal
): Promise<ExpedientDetail> {
  return post<ExpedientDetail, CompleteExpedientRequest>(`${api.expedients()}/complete`, body, signal)
}

export function updateCompleteExpedient(
  id: number,
  body: CompleteExpedientRequest,
  signal?: AbortSignal
): Promise<ExpedientDetail> {
  return put<ExpedientDetail, CompleteExpedientRequest>(`${api.expedient(id)}/complete`, body, signal)
}

export function updateExpedient(
  id: number,
  body: ExpedientRequest,
  signal?: AbortSignal
): Promise<ExpedientResponse> {
  return put<ExpedientResponse, ExpedientRequest>(api.expedient(id), body, signal)
}

export function updateExpedientStatus(
  backendId: number,
  statusId: number,
  signal?: AbortSignal
): Promise<ExpedientSummary> {
  return patch<ExpedientSummary, { statusId: number }>(
    `${api.expedient(backendId)}/status`,
    { statusId },
    signal
  )
}
