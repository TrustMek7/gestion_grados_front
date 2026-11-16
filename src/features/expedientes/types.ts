import type { DashboardDossier } from '../dashboard/types'
import type { AcademicData } from './academic/types'
import type { ImportBatch } from '../administracion/import-model'

export interface Dossier extends DashboardDossier {
  /** Id numérico en el servidor; solo existe en expedientes que vienen del backend. */
  backendId?: number
  /** Id del estado en el catálogo del servidor. */
  statusId?: number
  studentCode: string
  program: string
  observations?: string
  updatedBy: string
  updatedAtTime: string
  academic?: AcademicData
  importBatch?: ImportBatch
}
export type DossierInput = Omit<Dossier, 'updatedAt' | 'updatedBy' | 'updatedAtTime' | 'defenseAt' | 'defenseResult' | 'academic' | 'importBatch'>

