import { JURY_ROLES } from '../api/academic-types'
import type { JuryRole } from '../api/academic-types'

export const JURY_ROLE_LABELS: Record<JuryRole, string> = {
  PRESIDENTE: 'Presidente',
  SECRETARIO: 'Secretario',
  VOCAL: 'Vocal',
  ACCESITARIO: 'Accesitario',
}

export const JURY_ROLE_OPTIONS = JURY_ROLES.map((value) => ({
  value,
  label: JURY_ROLE_LABELS[value],
}))

export function juryRoleLabel(role: JuryRole): string {
  return JURY_ROLE_LABELS[role]
}
