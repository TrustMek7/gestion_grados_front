import { apiBaseUrl } from '../../../shared/api/config'
import { get, patch, post, postForm } from '../../../shared/api/http-client'
import { isAccess, isImportBatch, isPreview } from './admin-types'
import type { AdministrativeAccess, ImportBatchResponse, ImportPreview } from './admin-types'

const importsUrl = `${apiBaseUrl}/data-imports`
const accessesUrl = `${apiBaseUrl}/accesses`
const unexpected = () => new Error('El servidor devolvió una respuesta incompleta o que no corresponde a la operación. Consulta el estado antes de reintentar.')

export async function getImports(signal?: AbortSignal): Promise<ImportBatchResponse[]> {
  const response = await get<unknown>(importsUrl, signal)
  if (!Array.isArray(response) || !response.every(isImportBatch) || new Set(response.map((row) => row.id)).size !== response.length) throw unexpected()
  return response.sort((a, b) => b.id - a.id)
}
export async function getImport(id: number): Promise<ImportBatchResponse> {
  const response = await get<unknown>(`${importsUrl}/${id}`)
  if (!isImportBatch(response) || response.id !== id) throw unexpected()
  return response
}
export async function previewImport(file: File): Promise<ImportPreview> {
  const body = new FormData()
  body.set('file', file)
  const response = await postForm<unknown>(`${importsUrl}/preview`, body)
  if (!isPreview(response) || response.fileName !== file.name) throw unexpected()
  return response
}
export async function confirmImport(id: number): Promise<ImportBatchResponse> {
  const response = await post<unknown>(`${importsUrl}/${id}/confirm`, undefined)
  if (!isImportBatch(response) || response.id !== id || response.status !== 'COMPLETED') throw unexpected()
  return response
}
export async function getAccesses(signal?: AbortSignal): Promise<AdministrativeAccess[]> {
  const response = await get<unknown>(accessesUrl, signal)
  if (!Array.isArray(response) || !response.every(isAccess) || new Set(response.map((row) => row.id)).size !== response.length) throw unexpected()
  return response.sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'))
}
export async function createAccess(fullName: string, email: string): Promise<AdministrativeAccess> {
  const response = await post<unknown>(accessesUrl, { fullName, email, googleSubject: null, role: 'ADMIN_GT', active: true })
  if (!isAccess(response) || response.email.toLowerCase() !== email || response.role !== 'ADMIN_GT' || !response.active) throw unexpected()
  return response
}
export async function setAccessActive(id: number, active: boolean): Promise<AdministrativeAccess> {
  const response = await patch<unknown>(`${accessesUrl}/${id}/active`, { active })
  if (!isAccess(response) || response.id !== id || response.active !== active) throw unexpected()
  return response
}
