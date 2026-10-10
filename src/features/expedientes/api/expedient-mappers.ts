/** Mapeadores puriformes entre el formulario y el contrato del backend.
 * Reglas alineadas con el requisito RF-GT-01/02/03/05 y el contrato JSON
 * de los endpoints POST /graduates, POST /expedients, PUT /expedients/{id}.
 */

import type {
  ExpedientRequest,
  ExpedientResponse,
  GraduateRequest,
  GraduateResponse,
} from '../api/api-types'

/** Mapeo: datos del formulario → GraduateRequest (POST /graduates) */
export function mapFormToGraduateRequest(form: {
  firstNames: string
  lastNames: string
  documentNumber: string | null
  schoolId: number | null
  academicProgram: string | null
}): GraduateRequest {
  return {
    documentNumber: form.documentNumber ?? null,
    firstNames: form.firstNames.trim(),
    lastNames: form.lastNames.trim(),
    schoolId: form.schoolId ?? null,
    academicProgram: form.academicProgram ?? null,
  }
}

/** Mapeo: datos del formulario → ExpedientRequest (POST /expedients / PUT /expedients/{id}) */
export function mapFormToExpedientRequest(form: {
  number: string
  startDate: string // YYYY-MM-DD
  graduateId: number
  modalityId: number | null
  statusId: number | null
  createdById: number | null
  updatedById: number | null
  // degree, observations, research NO van en ExpedientRequest;
  // se dejan fuera deliberadamente (ver 3.4 / reporte final).
}): ExpedientRequest {
  return {
    number: form.number.trim(),
    startDate: form.startDate, // YYYY-MM-DD tal como viene
    graduateId: form.graduateId,
    modalityId: form.modalityId ?? null,
    statusId: form.statusId ?? null,
    createdById: form.createdById ?? null,
    updatedById: form.updatedById ?? null,
  }
}

/** Mapeo: respuesta API ExpedientResponse → valores del formulario (solo los que importa la UI).
 * El formulario no necesita mostrar createdById/updatedById, pero los guarda en
 * estado para reenviarlos en una futura edición PUT (regla del spec: "En PUT
 * reenvía los valores que devolvió el GET"). */
export function mapExpedientResponseToForm(expedient: ExpedientResponse): {
  number: string
  startDate: string
  graduateId: number | null
  modalityId: number | null
  statusId: number | null
  _savedCreatedById: number | null
  _savedUpdatedById: number | null
} {
  return {
    number: expedient.number,
    startDate: expedient.startDate,
    graduateId: expedient.graduateId ?? null,
    modalityId: expedient.modalityId ?? null,
    statusId: expedient.statusId ?? null,
    _savedCreatedById: expedient.createdById ?? null,
    _savedUpdatedById: expedient.updatedById ?? null,
  }
}

/** Mapeo: respuesta API GraduateResponse → valores del formulario. */
export function mapGraduateResponseToForm(graduate: GraduateResponse): {
  firstNames: string
  lastNames: string
  documentNumber: string | null
  schoolId: number | null
  academicProgram: string | null
} {
  return {
    firstNames: graduate.firstNames,
    lastNames: graduate.lastNames,
    documentNumber: graduate.documentNumber ?? null,
    schoolId: graduate.schoolId ?? null,
    academicProgram: graduate.academicProgram ?? null,
  }
}
