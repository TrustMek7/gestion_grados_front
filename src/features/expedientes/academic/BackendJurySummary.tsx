import { Badge } from '../../../shared/ui/Badge'
import { Card } from '../../../shared/ui/Card'
import type { ExpedientJuryMember } from '../api/api-types'
import { juryRoleLabel } from './jury-roles'

export function BackendJurySummary({ jury }: { jury: ExpedientJuryMember[] }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Jurado</h2>
      <p className="mt-1 text-sm text-muted">Integrantes registrados en el expediente.</p>
      {jury.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Sin jurado registrado.</p>
      ) : (
        <ul className="mt-4 divide-y divide-outline">
          {jury.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="text-sm font-medium">{member.teacherName}</p>
                {member.resolutionNumber && <p className="mt-0.5 text-xs text-muted">{member.resolutionNumber}</p>}
              </div>
              <Badge tone="neutral">{juryRoleLabel(member.role)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
