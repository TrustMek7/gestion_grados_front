import type {
  ExpedientRequest,
  ExpedientResponse,
  GraduateRequest,
  GraduateResponse,
  ResearchWorkRequest,
  CompleteExpedientRequest,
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
  }
}

export function mapFormToCompleteExpedientRequest(
  form: ExpedientFormValues & GraduateFormValues & { researchTitle: string },
  workType: string | null,
): CompleteExpedientRequest {
  const schoolId = nullableId(form.schoolId)
  const modalityId = nullableId(form.modalityId)
  const statusId = nullableId(form.statusId)
  if (schoolId === null || modalityId === null || statusId === null) {
    throw new TypeError('Selecciona una escuela, modalidad y estado válidos.')
  }
  return {
    number: form.number.trim(),
    startDate: form.startDate,
    modalityId,
    statusId,
    graduate: {
      documentNumber: nullableText(form.documentNumber),
      firstNames: form.firstNames.trim(),
      lastNames: form.lastNames.trim(),
      schoolId,
      academicProgram: nullableText(form.academicProgram),
    },
    research: { title: form.researchTitle.trim(), workType: workType?.trim().slice(0, 50) || null },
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
