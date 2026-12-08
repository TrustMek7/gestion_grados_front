import { today, validDate } from './dossier-model'
import type { ExpedientFormValues, GraduateFormValues } from './api/expedient-mappers'
import { ApiError } from '../../shared/api/http-client'
import { modalityLockedMessage } from './modality-policy'

export type ExpedientFormField =
  | 'number'
  | 'startDate'
  | 'modalityId'
  | 'statusId'
  | 'graduateId'
  | 'firstNames'
  | 'lastNames'
  | 'documentNumber'
  | 'schoolId'
  | 'academicProgram'
  | 'researchTitle'

export type FormFieldErrors = Partial<Record<ExpedientFormField, string>>

export interface ExpedientValidationValues extends ExpedientFormValues, GraduateFormValues {
  graduateMode: 'existing' | 'new'
  researchTitle: string
  existingResearchTitle?: string | null
}

export interface ApiFormErrors {
  fieldErrors: FormFieldErrors
  summaryError: string | null
}

export function validateExpedientForm(values: ExpedientValidationValues): FormFieldErrors {
  const errors: FormFieldErrors = {}
  const number = values.number.trim()
  const startDate = values.startDate.trim()

  if (!number) errors.number = 'Ingresa el número de expediente.'
  else if (number.length > 100) errors.number = 'El número de expediente no puede superar los 100 caracteres.'

  if (!startDate) errors.startDate = 'Selecciona la fecha de inicio.'
  else if (!validDate(startDate)) errors.startDate = 'Ingresa una fecha válida.'
  else if (startDate > today()) errors.startDate = 'La fecha de inicio no puede ser posterior a hoy.'

  if (!values.modalityId.trim()) errors.modalityId = 'Selecciona una modalidad.'
  if (!values.statusId.trim()) errors.statusId = 'Selecciona un estado.'

  if (values.graduateMode === 'existing') {
    if (!values.graduateId.trim()) errors.graduateId = 'Selecciona un egresado.'
  } else {
    const firstNames = values.firstNames.trim()
    const lastNames = values.lastNames.trim()
    const documentNumber = values.documentNumber.trim()
    const academicProgram = values.academicProgram.trim()

    if (!firstNames) errors.firstNames = 'Ingresa los nombres del egresado.'
    else if (firstNames.length > 150) errors.firstNames = 'Los nombres no pueden superar los 150 caracteres.'

    if (firstNames && !/^[\p{L}][\p{L}\p{M}]*(?:[ '’-]+[\p{L}][\p{L}\p{M}]*)*$/u.test(firstNames)) errors.firstNames = 'Usa letras, espacios, apóstrofes o guiones.'
    if (lastNames && !/^[\p{L}][\p{L}\p{M}]*(?:[ '’-]+[\p{L}][\p{L}\p{M}]*)*$/u.test(lastNames)) errors.lastNames = 'Usa letras, espacios, apóstrofes o guiones.'
    if (`${firstNames} ${lastNames}`.length > 300) errors.firstNames = 'Los nombres y apellidos no pueden superar los 300 caracteres.'

    if (!lastNames) errors.lastNames = 'Ingresa los apellidos del egresado.'
    else if (lastNames.length > 150) errors.lastNames = 'Los apellidos no pueden superar los 150 caracteres.'

    if (documentNumber.length > 30) errors.documentNumber = 'El documento no puede superar los 30 caracteres.'
    if (!values.schoolId.trim()) errors.schoolId = 'Selecciona una escuela profesional.'
    if (academicProgram.length > 200) errors.academicProgram = 'El programa no puede superar los 200 caracteres.'
  }

  if (values.graduateMode === 'new' && !values.researchTitle.trim()) {
    errors.researchTitle = 'Ingresa el título del trabajo de investigación.'
  }

  if (values.existingResearchTitle?.trim() && !values.researchTitle.trim()) {
    errors.researchTitle = 'No se puede dejar vacío un título de investigación existente.'
  }

  return errors
}

const serverFieldMessages: Record<string, { field: ExpedientFormField; message: string }> = {
  number: { field: 'number', message: 'Revisa el número de expediente.' },
  startDate: { field: 'startDate', message: 'Revisa la fecha de inicio.' },
  graduateId: { field: 'graduateId', message: 'Selecciona un egresado válido.' },
  modalityId: { field: 'modalityId', message: 'Selecciona una modalidad válida.' },
  statusId: { field: 'statusId', message: 'Selecciona un estado válido.' },
  firstNames: { field: 'firstNames', message: 'Revisa los nombres del egresado.' },
  'graduate.firstNames': { field: 'firstNames', message: 'Revisa los nombres del egresado.' },
  lastNames: { field: 'lastNames', message: 'Revisa los apellidos del egresado.' },
  'graduate.lastNames': { field: 'lastNames', message: 'Revisa los apellidos del egresado.' },
  documentNumber: { field: 'documentNumber', message: 'Revisa el número de documento.' },
  'graduate.documentNumber': { field: 'documentNumber', message: 'Revisa el número de documento.' },
  schoolId: { field: 'schoolId', message: 'Selecciona una escuela válida.' },
  'graduate.schoolId': { field: 'schoolId', message: 'Selecciona una escuela válida.' },
  academicProgram: { field: 'academicProgram', message: 'Revisa el programa académico.' },
  'graduate.academicProgram': { field: 'academicProgram', message: 'Revisa el programa académico.' },
  title: { field: 'researchTitle', message: 'Revisa el título del trabajo de investigación.' },
  'research.title': { field: 'researchTitle', message: 'Revisa el título del trabajo de investigación.' },
}

export function mapApiErrorToFormErrors(error: ApiError): ApiFormErrors {
  const fieldErrors: FormFieldErrors = {}
  let summaryError: string | null = null

  if (error.status === 409) {
    if (/número|numero|number/i.test(error.message) && /ya existe|ya está registrado|ya esta registrado/i.test(error.message)) {
      fieldErrors.number = 'Ya existe un expediente con ese número.'
    } else {
      summaryError = 'El recurso entra en conflicto con datos existentes. Revisa la información e intenta nuevamente.'
    }
    return { fieldErrors, summaryError }
  }

  if (error.status === 400) {
    for (const key of Object.keys(error.validationErrors)) {
      const mapped = serverFieldMessages[key]
      if (mapped) fieldErrors[mapped.field] = key === 'modalityId' && error.validationErrors[key] === modalityLockedMessage
        ? modalityLockedMessage : mapped.message
      else summaryError = 'El servidor rechazó algunos datos. Revisa la información e intenta nuevamente.'
    }
    if (!Object.keys(fieldErrors).length && !summaryError) {
      summaryError = 'El servidor rechazó los datos. Revisa la información e intenta nuevamente.'
    }
    return { fieldErrors, summaryError }
  }

  if (error.status === 404) {
    summaryError = 'No se encontró el egresado, expediente o catálogo relacionado.'
  } else if (error.status >= 500) {
    summaryError = 'El servidor presentó un error. Intenta nuevamente.'
  } else {
    summaryError = 'No se pudo completar la solicitud. Revisa los datos e intenta nuevamente.'
  }

  return { fieldErrors, summaryError }
}
