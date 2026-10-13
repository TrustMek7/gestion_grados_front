import type { BackendExpedientSummary } from '../../services/api'
import { defenseResults } from './academic/types'
import { degrees, modalities, sanitizeDossier, schools, statuses } from './dossier-model'
import type { Dossier } from './types'

/** Lo que el servidor aún no expone y el front necesita; se rellena con un valor neutro y visible. */
export const BACKEND_UPDATED_BY = '—'
export const BACKEND_DEFAULT_DEGREE: Dossier['degree'] = degrees[1]

function oneOf<T extends string>(options: readonly T[], value: string | null | undefined): T | undefined {
  return options.find((option) => option === value)
}

function defenseResult(value: string | null) {
  if (!value) return undefined
  return defenseResults.find((result) => result.toLowerCase() === value.trim().toLowerCase())
}

/**
 * Convierte un resumen de `/expedients/search` en un `Dossier`.
 * Devuelve `null` si falta escuela, modalidad o estado, o si su nombre no está en el catálogo del front:
 * el modelo local no puede representarlos y es mejor no mostrarlos que inventarlos.
 */
export function summaryToDossier(summary: BackendExpedientSummary): Dossier | null {
  const school = oneOf(schools, summary.schoolName)
  const modality = oneOf(modalities, summary.modalityName)
  const status = oneOf(statuses, summary.statusName)
  if (!school || !modality || !status) return null
  const updatedAtTime = summary.updatedAt ?? `${summary.startDate}T00:00:00`
  return sanitizeDossier({
    id: summary.number,
    backendId: summary.id,
    graduate: summary.graduateName,
    studentCode: summary.documentNumber ?? '',
    school,
    program: summary.academicProgram ?? '',
    degree: BACKEND_DEFAULT_DEGREE,
    modality,
    status,
    openedAt: summary.startDate,
    updatedAt: updatedAtTime.slice(0, 10),
    updatedAtTime,
    updatedBy: BACKEND_UPDATED_BY,
    research: summary.researchTitle ?? '',
    defenseAt: summary.defenseDate ?? undefined,
    defenseResult: defenseResult(summary.defenseResult),
  })
}

export function summariesToDossiers(summaries: BackendExpedientSummary[]) {
  const records: Dossier[] = []
  let skipped = 0
  for (const summary of summaries) {
    const record = summaryToDossier(summary)
    if (record) records.push(record); else skipped += 1
  }
  return { records, skipped }
}
