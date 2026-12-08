import { api } from '../../../shared/api/config'
import { get } from '../../../shared/api/http-client'
import type { ReportType } from '../report-model'
import type { ReportResponse } from './report-types'

export type { ReportCell, ReportResponse } from './report-types'

export interface ServerReportFilters {
  semester: string
  year: string
  schoolId: string
  modalityId: string
  teacherId: string
}

export const emptyServerReportFilters: ServerReportFilters = { semester: '', year: '', schoolId: '', modalityId: '', teacherId: '' }

const routes: Record<ReportType, string> = {
  estadisticas: 'statistics',
  docentes: 'teachers',
  sorteos: 'draws',
  trabajos: 'defended-works',
}

/** Parámetros que cada ruta acepta en el backend; el resto se omite. */
const supported: Record<ReportType, (keyof ServerReportFilters)[]> = {
  estadisticas: ['year', 'schoolId', 'modalityId'],
  docentes: ['year', 'teacherId'],
  sorteos: ['year', 'schoolId', 'semester'],
  trabajos: ['year', 'schoolId', 'modalityId'],
}

export function reportUrl(type: ReportType, filters: ServerReportFilters) {
  const params = new URLSearchParams()
  for (const key of supported[type]) if (filters[key]) params.append(key, filters[key])
  const query = params.toString()
  return `${api.reports()}/${routes[type]}${query ? `?${query}` : ''}`
}

export function isReportResponse(value: unknown): value is ReportResponse {
  if (typeof value !== 'object' || value === null) return false
  const report = value as Record<string, unknown>
  const columns = report.columns
  return typeof report.title === 'string'
    && Array.isArray(columns) && columns.every((column) => typeof column === 'string')
    && Array.isArray(report.rows)
    && report.rows.every((row) => Array.isArray(row) && row.length === columns.length
      && row.every((cell) => cell === null || typeof cell === 'string' || typeof cell === 'number'))
}

export async function getReport(type: ReportType, filters: ServerReportFilters, signal?: AbortSignal): Promise<ReportResponse> {
  const report = await get<unknown>(reportUrl(type, filters), signal)
  if (!isReportResponse(report)) throw new Error('El servidor devolvió un reporte incompleto o inconsistente. Reintenta la consulta.')
  return report
}
