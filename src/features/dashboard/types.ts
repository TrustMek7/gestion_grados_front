export type DossierStatus = 'Registrado' | 'En trámite' | 'Observado' | 'Sustentado' | 'Completado'

export interface DashboardDossier {
  id: string
  graduate: string
  school: string
  degree: string
  modality: string
  status: string
  openedAt: string
  updatedAt: string
  defenseAt?: string
  defenseResult?: 'Pendiente' | 'Aprobado' | 'Desaprobado'
  research: string
}
