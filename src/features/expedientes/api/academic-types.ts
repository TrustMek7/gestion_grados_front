export const JURY_ROLES = ['PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACCESITARIO'] as const

export type JuryRole = (typeof JURY_ROLES)[number]

export interface AcademicResolutionInput {
  id: number | null
  clientId: string
  number: string
  date: string | null
  type: string | null
}

export interface AcademicAdvisorInput {
  id: number | null
  teacherId: number
  resolutionClientId: string | null
  assignedAt: string | null
}

export interface AcademicJuryInput {
  id: number | null
  teacherId: number
  role: JuryRole
  resolutionClientId: string | null
}

export interface AcademicDrawInput {
  id: number | null
  date: string
  resolutionClientId: string | null
  teacherIds: number[]
}

export interface AcademicDefenseInput {
  date: string
  result: string | null
}

export interface AcademicRequest {
  resolutions: AcademicResolutionInput[]
  advisor: AcademicAdvisorInput | null
  jury: AcademicJuryInput[] | null
  draws: AcademicDrawInput[]
  defense: AcademicDefenseInput | null
}
