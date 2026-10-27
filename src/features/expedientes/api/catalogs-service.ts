import { api } from '../../../shared/api/config'
import { get } from '../../../shared/api/http-client'
import type { CatalogItem, CatalogTeacher } from './api-types'

export function getSchools(signal?: AbortSignal): Promise<CatalogItem[]> {
  return get<CatalogItem[]>(api.schools(), signal)
}

export function getModalities(signal?: AbortSignal): Promise<CatalogItem[]> {
  return get<CatalogItem[]>(api.modalities(), signal)
}

export function getStatuses(signal?: AbortSignal): Promise<CatalogItem[]> {
  return get<CatalogItem[]>(api.statuses(), signal)
}

export function getTeachers(signal?: AbortSignal): Promise<CatalogTeacher[]> {
  return get<CatalogTeacher[]>(api.teachers(), signal)
}
