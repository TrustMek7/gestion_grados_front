import type {
  ExpedientRequest,
  ExpedientResponse,
  GraduateRequest,
  GraduateResponse,
  ResearchWorkRequest,
} from './api-types'

export interface ExpedientFormValues {
  number: string
  startDate: string
  graduateId: string
  modalityId: string
  statusId: string
}

export interface GraduateFormValues {
  documentNumber: string
  firstNames: string
  lastNames: string
  schoolId: string
  academicProgram: string
}

function nullableText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed || null
}

function nullableId(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const id = Number(trimmed)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function mapFormToGraduateRequest(form: GraduateFormValues): GraduateRequest {
  return {
    documentNumber: nullableText(form.documentNumber),
    firstNames: form.firstNames.trim(),
    lastNames: form.lastNames.trim(),
    schoolId: nullableId(form.schoolId),
    academicProgram: nullableText(form.academicProgram),
  }
}

export function mapFormToExpedientRequest(
  form: ExpedientFormValues,
  graduateId: number
): ExpedientRequest {
  if (!Number.isSafeInteger(graduateId) || graduateId <= 0) {
    throw new TypeError('El ID del egresado debe ser un entero válido.')
  }
  return {
    number: form.number.trim(),
    startDate: form.startDate,
    graduateId,
    modalityId: nullableId(form.modalityId),
    statusId: nullableId(form.statusId),
    createdById: null,
    updatedById: null,
  }
}

export function mapFormToResearchWorkRequest(
  title: string,
  expedientId: number,
  modalityName: string | null
): ResearchWorkRequest {
  return {
    expedientId,
    workType: modalityName?.trim().slice(0, 50) || null,
    title: title.trim(),
  }
}

export function mapFormToExpedientUpdateRequest(
  form: ExpedientFormValues,
  loadedExpedient: ExpedientResponse
): ExpedientRequest {
  return {
    number: form.number.trim(),
    startDate: form.startDate,
    graduateId: loadedExpedient.graduateId,
    modalityId: nullableId(form.modalityId),
    statusId: nullableId(form.statusId),
    createdById: loadedExpedient.createdById,
    updatedById: loadedExpedient.updatedById,
  }
}

export function mapExpedientResponseToForm(expedient: ExpedientResponse): ExpedientFormValues {
  return {
    number: expedient.number,
    startDate: expedient.startDate,
    graduateId: String(expedient.graduateId),
    modalityId: expedient.modalityId === null ? '' : String(expedient.modalityId),
    statusId: expedient.statusId === null ? '' : String(expedient.statusId),
  }
}

export function mapGraduateResponseToForm(graduate: GraduateResponse): GraduateFormValues {
  return {
    firstNames: graduate.firstNames,
    lastNames: graduate.lastNames,
    documentNumber: graduate.documentNumber ?? '',
    schoolId: graduate.schoolId === null ? '' : String(graduate.schoolId),
    academicProgram: graduate.academicProgram ?? '',
  }
}
