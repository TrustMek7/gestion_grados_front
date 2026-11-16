import { Badge } from '../../../shared/ui/Badge'
import type { JuryRole } from '../api/academic-types'
import { JURY_ROLE_OPTIONS } from './jury-roles'

interface JuryDraftRole {
  role: JuryRole
}

export function JuryComposition({ members }: { members: JuryDraftRole[] }) {
  const missing = JURY_ROLE_OPTIONS.filter((option) => !members.some((member) => member.role === option.value))
  return (
    <div className="space-y-2" aria-label="Composición informativa del jurado">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted">Composición:</span>
        {JURY_ROLE_OPTIONS.map((option) => (
          <Badge key={option.value} tone="neutral">
            {option.label}: {members.filter((member) => member.role === option.value).length}
          </Badge>
        ))}
      </div>
      {missing.length > 0 && <p className="text-xs text-muted">Cargos faltantes (informativo): {missing.map((option) => option.label).join(', ')}.</p>}
      {members.length === 0 && <p className="text-xs text-muted">No hay integrantes. Puedes guardar el jurado vacío.</p>}
    </div>
  )
}
