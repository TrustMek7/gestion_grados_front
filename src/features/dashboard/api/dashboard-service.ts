import { api } from '../../../shared/api/config'
import { get } from '../../../shared/api/http-client'
import type { ExpedientSummary } from '../../expedientes/api/api-types'

export interface DashboardMetrics {
  total: number
  active: number
  observed: number
  defended: number
  statusDistribution: Record<string, number>
  upcomingDefenses: ExpedientSummary[]
  recentExpedients: ExpedientSummary[]
  asOfDate?: string
  timeZone?: string
}

export function getDashboardMetrics(
  year?: number | string,
  schoolId?: number | string,
  signal?: AbortSignal
): Promise<DashboardMetrics> {
  const params = new URLSearchParams()
  if (year && year !== 'all') params.append('year', String(year))
  if (schoolId && schoolId !== 'all') params.append('schoolId', String(schoolId))
  const query = params.toString() ? `?${params.toString()}` : ''
  return get<DashboardMetrics>(`${api.dashboard()}${query}`, signal)
}
