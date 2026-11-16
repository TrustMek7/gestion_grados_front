import type { Dossier } from '../expedientes/types'
import type { ResolutionResponse } from './api/resolution-types'

export interface ResolutionListItem {
  resolution: ResolutionResponse
  expedientNumber: string | null
}

export function resolutionListItems(
  resolutions: ResolutionResponse[],
  records: Dossier[]
): ResolutionListItem[] {
  const backendNumbers = new Map<number, string>()
  for (const record of records) {
    if (record.backendId === undefined) continue
    backendNumbers.set(record.backendId, record.id)
  }
  return resolutions.map((resolution) => ({
    resolution,
    expedientNumber: backendNumbers.get(resolution.expedientId) ?? null,
  }))
}
