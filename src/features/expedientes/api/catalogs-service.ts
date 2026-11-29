import { api } from '../../../shared/api/config'
import { get } from '../../../shared/api/http-client'
import type { CatalogItem, CatalogTeacher } from './api-types'

function isCatalogItem(value: unknown): value is CatalogItem {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const item = value as Record<string, unknown>
  return Number.isSafeInteger(item.id) && Number(item.id) > 0
    && typeof item.name === 'string' && item.name.trim().length > 0
    && typeof item.active === 'boolean'
}

async function getCatalog(url: string, name: string, signal?: AbortSignal): Promise<CatalogItem[]> {
  const response = await get<unknown>(url, signal)
  if (!Array.isArray(response) || !response.every(isCatalogItem)) {
    throw new Error(`El catálogo de ${name} devolvió una respuesta inválida.`)
  }
  return response
}

export function getSchools(signal?: AbortSignal): Promise<CatalogItem[]> {
  return getCatalog(api.schools(), 'escuelas', signal)
}

export function getModalities(signal?: AbortSignal): Promise<CatalogItem[]> {
  return getCatalog(api.modalities(), 'modalidades', signal)
}

export function getStatuses(signal?: AbortSignal): Promise<CatalogItem[]> {
  return getCatalog(api.statuses(), 'estados de expediente', signal)
}

export function getTeachers(signal?: AbortSignal): Promise<CatalogTeacher[]> {
  return get<CatalogTeacher[]>(api.teachers(), signal)
}
