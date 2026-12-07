import { api } from '../../../shared/api/config'
import { ApiError, get, getWithHeaders, patch, post, put } from '../../../shared/api/http-client'
import { normalizeSearch } from '../../dashboard/dashboard-model'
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

function matchesSearch(detail: ExpedientDetail, params: ExpedientSearchParams | string): boolean {
  const query = normalizeSearch(typeof params === 'string' ? params : params.search ?? '')
  if (!query) return true
  const { summary, advisor, jury, resolutions } = detail
  return [
    summary.number, summary.graduateName, summary.graduateFirstNames, summary.graduateLastNames,
    summary.documentNumber, summary.studentCode, summary.schoolName, summary.academicProgram, summary.researchTitle,
    advisor?.teacherName, ...jury.map((member) => member.teacherName),
    ...resolutions.map((resolution) => resolution.number),
  ].some((value) => value && normalizeSearch(value).includes(query))
}

type ExpedientReference = Pick<ExpedientResponse, 'id' | 'number'>
type ExpedientReferencePage = { content: ExpedientReference[]; totalPages: number }

async function listExpedientReferences(signal?: AbortSignal): Promise<ExpedientReference[]> {
  const endpoint = api.expedients()
  const first = await get<ExpedientReference[] | ExpedientReferencePage>(endpoint, signal)
  if (Array.isArray(first)) return first

  const references = [...first.content]
  for (let page = 1; page < first.totalPages; page += 1) {
    const next = await get<ExpedientReferencePage>(`${endpoint}?page=${page}`, signal)
    references.push(...next.content)
  }
  return references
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

    const references = await listExpedientReferences(signal)
    const details = await mapWithConcurrency<ExpedientReference, {
      detail?: ExpedientDetail
      number?: string
      error?: unknown
    }>(references, 5, async (reference) => {
      try {
        return { detail: await getExpedientDetail(reference.id, signal) }
      } catch (detailError) {
        if (signal?.aborted) throw detailError
        return { number: reference.number, error: detailError }
      }
    })
    const summaries: ExpedientSummary[] = []
    const skippedNumbers: string[] = []
    let firstError: unknown = null
    for (const result of details) {
      if (result.detail) {
        if (matchesSearch(result.detail, params)) summaries.push(result.detail.summary)
      } else {
        if (!firstError) firstError = result.error
        if (result.number) skippedNumbers.push(result.number)
      }
    }
    if (references.length && skippedNumbers.length === references.length && firstError) throw firstError
    return { summaries, skippedNumbers }
  }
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
  return post<ExpedientResponse, ExpedientRequest>(`${api.expedients()}/legacy`, body, signal)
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
