import type { ExpedientSummary } from './api/api-types'
import { today } from './dossier-model'

export const modalityLockedMessage = 'La modalidad no puede cambiarse en un expediente completado o con sustentación finalizada.'

export function isModalityLocked(summary: ExpedientSummary): boolean {
  const status = summary.statusName?.trim().toLowerCase()
  const result = summary.defenseResult?.trim().toLowerCase()
  return status === 'completado' || status === 'sustentado'
    || Boolean(summary.defenseDate && summary.defenseDate <= today() && result && result !== 'pendiente')
}
