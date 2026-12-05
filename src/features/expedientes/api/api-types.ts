/** Tipos que reflejan EXACTAMENTE el contrato del backend Spring Boot.
 * Si el backend agrega/quita campos, este archivo debe actualizarse al mismo tiempo.
 * Campos opcionales del backend se tipan como `T | null`.
 */

import type { JuryRole } from './academic-types'

// Expediente
export interface ExpedientRequest {
  number: string
  startDate: string // YYYY-MM-DD
  graduateId: number
  modalityId: number | null
  statusId: number | null
  createdById?: number | null
  updatedById?: number | null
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

// Docente para asignaciones
export interface CatalogTeacher {
  id: number
  fullName: string
  email: string | null
  documentNumber: string | null
}

// Detalle de expediente (ExpedientApiModels.Summary / Detail)
export interface ExpedientSummary {
  id: number
  number: string
  startDate: string
  graduateId: number
  graduateName: string
  documentNumber: string | null
  studentCode?: string | null
  schoolId: number | null
  schoolName: string | null
  academicProgram: string | null
  modalityId: number | null
  modalityName: string | null
  statusId: number | null
  statusName: string | null
  researchTitle: string | null
  defenseDate: string | null
  defenseResult: string | null
  updatedAt: string | null
  researchWorkId: number | null
  researchWorkType: string | null
  graduateFirstNames: string | null
  graduateLastNames: string | null
  createdByName: string | null
  updatedByName: string | null
}

export interface ExpedientResolution {
  id: number
  number: string
  date: string | null
  type: string | null
  fileUrl: string | null
}

export interface ExpedientAdvisor {
  id: number
  teacherId: number
  teacherName: string
  resolutionId: number | null
  resolutionNumber: string | null
  assignedAt: string | null
}

export interface ExpedientJuryMember {
  id: number
  teacherId: number
  teacherName: string
  role: JuryRole
  resolutionId: number | null
  resolutionNumber: string | null
}

export interface ExpedientDrawTeacher {
  teacherId: number
  teacherName: string
}

export interface ExpedientDraw {
  id: number
  date: string | null
  resolutionId: number | null
  resolutionNumber: string | null
  teachers: ExpedientDrawTeacher[]
}

export interface ExpedientDefense {
  id: number
  date: string | null
  result: string | null
}

export interface ExpedientDetail {
  summary: ExpedientSummary
  resolutions: ExpedientResolution[]
  advisor: ExpedientAdvisor | null
  jury: ExpedientJuryMember[]
  draws: ExpedientDraw[]
  defense: ExpedientDefense | null
}

export interface CompleteExpedientRequest {
  number: string
  startDate: string
  modalityId: number
  statusId: number
  graduate: {
    documentNumber?: string | null
    firstNames?: string | null
    lastNames?: string | null
    fullName?: string | null
    schoolId: number
    academicProgram?: string | null
  }
  research: { title: string; workType?: string | null }
}

// Respuesta común de error de la API
export interface ApiErrorBody {
  timestamp: string
  status: number
  error: string
  message: string
  validationErrors: Record<string, string>
}
