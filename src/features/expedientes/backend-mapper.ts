import type { ExpedientSummary } from './api/api-types'
import { defenseResults } from './academic/types'
import { degrees, sanitizeDossier } from './dossier-model'
import type { Dossier } from './types'

/** Lo que el servidor aún no expone y el front necesita; se rellena con un valor neutro y visible. */
export const BACKEND_UPDATED_BY = '—'
export const BACKEND_DEFAULT_DEGREE: Dossier['degree'] = degrees[1]

function defenseResult(value: string | null) {
  if (!value) return undefined
  return defenseResults.find((result) => result.toLowerCase() === value.trim().toLowerCase())
}

function label(value: string | null, fallback: string) {
  return value?.trim() || fallback
}

/**
 * Convierte un resumen de `/expedients/search` o del detalle en un `Dossier`.
 * Los nombres de escuela, modalidad y estado se muestran tal como los devuelve el servidor.
 */
export function summaryToDossier(summary: ExpedientSummary): Dossier {
  const updatedAtTime = summary.updatedAt ?? `${summary.startDate}T00:00:00`
  return sanitizeDossier({
    id: summary.number,
    backendId: summary.id,
    statusId: summary.statusId ?? undefined,
    graduate: summary.graduateName,
    studentCode: summary.documentNumber ?? '',
    school: label(summary.schoolName, 'Sin escuela'),
    program: summary.academicProgram ?? '',
    degree: BACKEND_DEFAULT_DEGREE,
    modality: label(summary.modalityName, 'Sin modalidad'),
    status: label(summary.statusName, 'Sin estado'),
    openedAt: summary.startDate,
    updatedAt: updatedAtTime.slice(0, 10),
    updatedAtTime,
    updatedBy: summary.updatedByName ?? BACKEND_UPDATED_BY,
    research: summary.researchTitle ?? '',
    defenseAt: summary.defenseDate ?? undefined,
    defenseResult: defenseResult(summary.defenseResult),
  })
}

export function summariesToDossiers(summaries: ExpedientSummary[]): Dossier[] {
  return summaries.map(summaryToDossier)
}
