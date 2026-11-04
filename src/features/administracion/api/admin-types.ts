export type ImportRowStatus = 'VALID' | 'OBSERVED' | 'REJECTED'
export interface ImportRowPreview {
  rowNumber: number
  status: ImportRowStatus
  messages: string[]
}
export interface ImportPreview {
  importId: number
  fileName: string
  status: 'PREVIEW'
  totalRecords: number
  validRecords: number
  rejectedRecords: number
  observedRecords: number
  requiredColumns: string[]
  rows: ImportRowPreview[]
}
export interface ImportBatchResponse {
  id: number
  fileName: string
  importedById: number
  totalRecords: number
  importedRecords: number
  rejectedRecords: number
  observedRecords: number
  status: 'PREVIEW' | 'COMPLETED'
  importedAt: string
}
export interface AdministrativeAccess {
  id: number
  email: string
  fullName: string
  googleSubject: string | null
  role: string
  active: boolean
}

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const id = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0
const count = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

export function isPreview(v: unknown): v is ImportPreview {
  if (!record(v) || !id(v.importId) || !text(v.fileName) || v.status !== 'PREVIEW'
    || ![v.totalRecords, v.validRecords, v.rejectedRecords, v.observedRecords].every(count)
    || Number(v.totalRecords) === 0
    || Number(v.totalRecords) !== Number(v.validRecords) + Number(v.rejectedRecords) + Number(v.observedRecords)
    || !Array.isArray(v.requiredColumns) || !v.requiredColumns.every(text)
    || !Array.isArray(v.rows) || v.rows.length !== v.totalRecords) return false
  if (!v.rows.every((row: unknown) => record(row) && id(row.rowNumber) && row.rowNumber > 1
    && ['VALID', 'OBSERVED', 'REJECTED'].includes(String(row.status))
    && Array.isArray(row.messages) && row.messages.every((message: unknown) => typeof message === 'string'))) return false
  const rows = v.rows as ImportRowPreview[]
  return new Set(rows.map((row) => row.rowNumber)).size === rows.length
    && rows.filter((row) => row.status === 'VALID').length === v.validRecords
    && rows.filter((row) => row.status === 'OBSERVED').length === v.observedRecords
    && rows.filter((row) => row.status === 'REJECTED').length === v.rejectedRecords
}

export function isImportBatch(v: unknown): v is ImportBatchResponse {
  if (!record(v) || !id(v.id) || !id(v.importedById) || !text(v.fileName)
    || !['PREVIEW', 'COMPLETED'].includes(String(v.status))
    || ![v.totalRecords, v.importedRecords, v.rejectedRecords, v.observedRecords].every(count)
    || typeof v.importedAt !== 'string' || !Number.isFinite(Date.parse(v.importedAt))) return false
  if (Number(v.importedRecords) + Number(v.rejectedRecords) + Number(v.observedRecords) > Number(v.totalRecords)) return false
  return v.status === 'PREVIEW' ? v.importedRecords === 0
    : Number(v.importedRecords) + Number(v.rejectedRecords) + Number(v.observedRecords) === v.totalRecords
}

export function isAccess(v: unknown): v is AdministrativeAccess {
  return record(v) && id(v.id) && text(v.email) && text(v.fullName) && text(v.role)
    && (v.googleSubject === null || typeof v.googleSubject === 'string') && typeof v.active === 'boolean'
}
