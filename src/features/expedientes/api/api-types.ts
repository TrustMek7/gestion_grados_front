/** Tipos que reflejan EXACTAMENTE el contrato del backend Spring Boot.
 * Si el backend agrega/quita campos, este archivo debe actualizarse al mismo tiempo.
 * Campos opcionales del backend se tipan como `T | null`.
 */

// Expediente
export interface ExpedientRequest {
  number: string
  startDate: string // YYYY-MM-DD
  graduateId: number
  modalityId: number | null
  statusId: number | null
  createdById: number | null
  updatedById: number | null
}

export interface ExpedientResponse {
  id: number
  number: string
  startDate: string // YYYY-MM-DD
  graduateId: number
  modalityId: number | null
  statusId: number | null
  createdById: number | null
  updatedById: number | null
}

// Egresado
export interface GraduateRequest {
  documentNumber: string | null
  firstNames: string
  lastNames: string
  schoolId: number | null
  academicProgram: string | null
}

export interface GraduateResponse {
  id: number
  documentNumber: string | null
  firstNames: string
  lastNames: string
  schoolId: number | null
  academicProgram: string | null
}

// Catálogos
export interface CatalogItem {
  id: number
  name: string
  active: boolean
}

// Trabajo de investigación
export interface ResearchWorkRequest {
  expedientId: number
  workType: string | null
  title: string
}

export interface ResearchWorkResponse extends ResearchWorkRequest {
  id: number
}

// Respuesta común de error de la API
export interface ApiErrorBody {
  timestamp: string
  status: number
  error: string
  message: string
  validationErrors: Record<string, string>
}
