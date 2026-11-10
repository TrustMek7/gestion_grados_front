import { createContext, useContext } from 'react'
import type { Dossier, DossierInput } from './types'
import type { AcademicData } from './academic/types'
import type { ImportBatch, ImportRow } from '../administracion/import-model'
import type { CatalogItem, ExpedientSummary } from './api/api-types'

/** local: datos de demostración · loading: consultando · synced: datos del servidor · offline: sin conexión. */
export type SyncStatus = 'local' | 'loading' | 'synced' | 'offline'

export interface DossierCatalogs {
  schools: CatalogItem[]
  modalities: CatalogItem[]
  statuses: CatalogItem[]
}

export type SaveResult =
  | { ok: true; id: string; backendSynced?: boolean; backendNote?: string; summary?: ExpedientSummary }
  | { ok: false; message: string }
export const DossierContext = createContext<{
  records: Dossier[]
  storageWarning: boolean
  syncStatus: SyncStatus
  syncError: string
  /** Expedientes del servidor que no se pudieron cargar. */
  syncSkipped: number
  syncSkippedNumbers: string[]
  retrySync: () => void
  catalogs: DossierCatalogs
  catalogsLoading: boolean
  catalogsError: string | null
  retryCatalogs: () => void
  save: (input: DossierInput, previousId?: string) => SaveResult
  updateStatus: (id: string, status: string | number, observations?: string) => Promise<SaveResult> | SaveResult
  saveAcademic: (id: string, data: AcademicData) => SaveResult
  importRecords: (rows: ImportRow[], file: string) => ImportBatch | null
} | null>(null)

export function useDossiers() {
  const context = useContext(DossierContext)
  if (!context) throw new Error('useDossiers requiere DossierProvider')
  return context
}
