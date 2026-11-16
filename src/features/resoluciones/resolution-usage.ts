import { getExpedientDetail } from '../expedientes/api/expedients-service'
import type { ResolutionResponse } from './api/resolution-types'

export type ResolutionLink = 'asesor' | 'jurado' | 'sorteo'

const linkLabels: Record<ResolutionLink, string> = {
  asesor: 'un asesor',
  jurado: 'el jurado',
  sorteo: 'un sorteo',
}

export async function findResolutionLinks(resolution: ResolutionResponse): Promise<ResolutionLink[]> {
  const detail: unknown = await getExpedientDetail(resolution.expedientId)
  if (!isVerifiableExpedientDetail(detail, resolution.expedientId)) {
    throw new Error('El servidor devolvió un detalle inesperado. No se puede verificar la resolución.')
  }
  const links: ResolutionLink[] = []
  if (detail.advisor?.resolutionId === resolution.id) links.push('asesor')
  if (detail.jury.some((member) => member.resolutionId === resolution.id)) links.push('jurado')
  if (detail.draws.some((draw) => draw.resolutionId === resolution.id)) links.push('sorteo')
  return links
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNullableId(value: unknown): boolean {
  return value === null || Number.isSafeInteger(value)
}

interface VerifiableExpedientDetail {
  advisor: { resolutionId: number | null } | null
  jury: { resolutionId: number | null }[]
  draws: { resolutionId: number | null }[]
}

function isVerifiableExpedientDetail(
  value: unknown,
  expedientId: number
): value is VerifiableExpedientDetail {
  if (!isRecord(value) || !isRecord(value.summary)) return false
  if (value.summary.id !== expedientId) return false
  if (!Array.isArray(value.resolutions) || !Array.isArray(value.jury) || !Array.isArray(value.draws)) return false
  if (value.advisor !== null && (!isRecord(value.advisor) || !isNullableId(value.advisor.resolutionId))) return false
  if (!value.jury.every((member) => isRecord(member) && isNullableId(member.resolutionId))) return false
  return value.draws.every((draw) => isRecord(draw) && isNullableId(draw.resolutionId))
}

export function linkedResolutionMessage(links: ResolutionLink[]): string {
  return `No se puede eliminar: la resolución está en uso por ${links.map((link) => linkLabels[link]).join(', ')}. Desvincúlala antes de eliminarla.`
}
