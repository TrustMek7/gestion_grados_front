/** Contrato exacto de /teachers y /catalogs/teachers */
export interface TeacherResponse {
  id: number
  documentNumber: string
  fullName: string
  email: string
}

export interface CatalogTeacherResponse {
  id: number
  fullName: string
  email: string
  documentNumber: string
}

/** Contrato exacto de /teachers/{id}/history */
export interface TeacherHistoryResponse {
  expedientId: number
  expedientNumber: string
  graduateName: string
  researchTitle: string
  schoolName: string
  participation: string
  resolutionId: number | null
  resolutionNumber: string | null
  resolutionDate: string | null
  statusName: string
}

export function isTeacherResponse(value: unknown): value is TeacherResponse {
  if (typeof value !== 'object' || value === null) return false
  const teacher = value as Record<string, unknown>
  return (
    Number.isSafeInteger(teacher.id) &&
    (teacher.id as number) > 0 &&
    typeof teacher.documentNumber === 'string' &&
    typeof teacher.fullName === 'string' &&
    typeof teacher.email === 'string'
  )
}

export function isCatalogTeacherResponse(value: unknown): value is CatalogTeacherResponse {
  if (typeof value !== 'object' || value === null) return false
  const teacher = value as Record<string, unknown>
  return (
    Number.isSafeInteger(teacher.id) &&
    (teacher.id as number) > 0 &&
    typeof teacher.fullName === 'string' &&
    typeof teacher.email === 'string' &&
    typeof teacher.documentNumber === 'string'
  )
}

export function isTeacherHistoryResponse(value: unknown): value is TeacherHistoryResponse {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    Number.isSafeInteger(item.expedientId) &&
    (item.expedientId as number) > 0 &&
    typeof item.expedientNumber === 'string' &&
    typeof item.graduateName === 'string' &&
    typeof item.researchTitle === 'string' &&
    typeof item.schoolName === 'string' &&
    typeof item.participation === 'string' &&
    (item.resolutionId === null || (Number.isSafeInteger(item.resolutionId) && (item.resolutionId as number) > 0)) &&
    (item.resolutionNumber === null || typeof item.resolutionNumber === 'string') &&
    (item.resolutionDate === null || typeof item.resolutionDate === 'string') &&
    typeof item.statusName === 'string'
  )
}
