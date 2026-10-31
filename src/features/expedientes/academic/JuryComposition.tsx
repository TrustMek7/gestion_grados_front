import { Badge } from '../../../shared/ui/Badge'
import type { JuryRole } from '../api/academic-types'
import { JURY_ROLE_OPTIONS } from './jury-roles'

interface JuryDraftRole {
  role: JuryRole
}

export function JuryComposition({ members }: { members: JuryDraftRole[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Composición informativa del jurado">
      <span className="text-xs font-medium text-muted">Composición:</span>
      {JURY_ROLE_OPTIONS.map((option) => (
        <Badge key={option.value} tone="neutral">
          {option.label}: {members.filter((member) => member.role === option.value).length}
        </Badge>
      ))}
    </div>
  )
}
