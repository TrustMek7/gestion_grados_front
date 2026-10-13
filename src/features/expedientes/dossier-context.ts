import { createContext, useContext } from 'react'
import type { Dossier, DossierInput } from './types'
import type { AcademicData } from './academic/types'
import type { ImportBatch, ImportRow } from '../administracion/import-model'
import type { DossierStatus } from '../dashboard/types'

/** local: datos de demostración · loading: consultando · synced: datos del servidor · offline: sin conexión. */
export type SyncStatus = 'local' | 'loading' | 'synced' | 'offline'

export type SaveResult =
  | { ok: true; id: string; backendSynced?: boolean; backendNote?: string }
  | { ok: false; message: string }
export const DossierContext = createContext<{
  records: Dossier[]
  storageWarning: boolean
  syncStatus: SyncStatus
  /** Expedientes del servidor que no se muestran por no poder representarse en el front. */
  syncSkipped: number
  retrySync: () => void
  save: (input: DossierInput, previousId?: string) => SaveResult
  updateStatus: (id: string, status: DossierStatus, observations?: string) => Promise<SaveResult> | SaveResult
  saveAcademic: (id: string, data: AcademicData) => SaveResult
  importRecords: (rows: ImportRow[], file: string) => ImportBatch | null
} | null>(null)

export function useDossiers() {
  const context = useContext(DossierContext)
  if (!context) throw new Error('useDossiers requiere DossierProvider')
  return context
}
