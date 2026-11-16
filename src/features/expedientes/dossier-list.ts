import { normalizeSearch } from '../dashboard/dashboard-model'
import { teacherName } from '../docentes/docentes.mock'
import { academicData } from './academic/academic-model'
import { statuses } from './dossier-model'
import type { Dossier } from './types'

export interface DossierFilters { query: string; school: string; year: string; modality: string; status: string }

export const emptyFilters: DossierFilters = { query: '', school: '', year: '', modality: '', status: '' }
export const pageSizes = [6, 12, 24] as const

export const sortKeys = ['updated', 'id', 'graduate', 'status', 'defense'] as const
export type SortKey = (typeof sortKeys)[number]
export interface DossierSort { key: SortKey; dir: 'asc' | 'desc' }
export const defaultSort: DossierSort = { key: 'updated', dir: 'desc' }

function compare(a: Dossier, b: Dossier, key: SortKey) {
  switch (key) {
    case 'id': return a.id.localeCompare(b.id, 'es', { numeric: true })
    case 'graduate': return a.graduate.localeCompare(b.graduate, 'es')
    case 'status': return statuses.findIndex((status) => status === a.status) - statuses.findIndex((status) => status === b.status)
    case 'defense': return (a.defenseAt ?? '').localeCompare(b.defenseAt ?? '')
    default: return a.updatedAtTime.localeCompare(b.updatedAtTime)
  }
}

function searchText(record: Dossier) {
  const academic = academicData(record)
  const advisor = academic.advisor ? teacherName(academic.advisor.teacherId) : ''
  const jury = academic.jury?.members.map((member) => teacherName(member.teacherId)).join(' ') ?? ''
  const resolutions = academic.resolutions.map((resolution) => resolution.number).join(' ')
  return normalizeSearch(`${record.id} ${record.graduate} ${record.studentCode} ${record.research} ${record.observations ?? ''} ${resolutions} ${advisor} ${jury}`)
}

export function dossierYears(records: Dossier[]) {
  return [...new Set(records.map((record) => record.openedAt.slice(0, 4)))].sort().reverse()
}

/** Filtra con todos los criterios combinados y ordena (por defecto, última actualización más reciente primero). */
export function filterDossiers(records: Dossier[], filters: DossierFilters, sort: DossierSort = defaultSort) {
  const query = normalizeSearch(filters.query)
  const factor = sort.dir === 'asc' ? 1 : -1
  return records
    .filter((record) => (!filters.school || record.school === filters.school)
      && (!filters.year || record.openedAt.startsWith(filters.year))
      && (!filters.modality || record.modality === filters.modality)
      && (!filters.status || record.status === filters.status)
      && (!query || searchText(record).includes(query)))
    .sort((a, b) => {
      // Sin fecha de sustentación siempre al final, sea cual sea la dirección.
      if (sort.key === 'defense' && !a.defenseAt !== !b.defenseAt) return a.defenseAt ? -1 : 1
      return factor * compare(a, b, sort.key) || a.id.localeCompare(b.id, 'es', { numeric: true })
    })
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(Math.max(1, page), totalPages)
  const offset = (current - 1) * pageSize
  return { rows: items.slice(offset, offset + pageSize), page: current, totalPages, from: items.length ? offset + 1 : 0, to: Math.min(offset + pageSize, items.length) }
}
