import type { ExpedientDetail } from '../api/api-types'
import { useTeachers } from '../hooks/use-teachers'
import { AdvisorCard } from './AdvisorCard'
import { JuryCard } from './JuryCard'

interface BackendAssignmentSectionProps {
  backendId: number
  detail: ExpedientDetail
  onSaved: (detail: ExpedientDetail) => void
}

export function BackendAssignmentSection({ backendId, detail, onSaved }: BackendAssignmentSectionProps) {
  const { teachers, loading, error, reload } = useTeachers()
  const advisorKey = [
    detail.advisor?.id ?? 'none',
    detail.advisor?.teacherId ?? 'none',
    detail.advisor?.assignedAt ?? '',
    detail.advisor?.resolutionId ?? 'none',
  ].join('-')
  const juryKey = detail.jury.length
    ? detail.jury.map((member) => [member.id, member.teacherId, member.role, member.resolutionId].join('-')).join('|')
    : 'empty'

  return (
    <div className="space-y-6">
      <AdvisorCard
        key={advisorKey}
        backendId={backendId}
        detail={detail}
        onSaved={onSaved}
        teachers={teachers}
        teachersLoading={loading}
        teachersError={error}
        onRetryTeachers={reload}
      />
      <JuryCard
        key={juryKey}
        backendId={backendId}
        detail={detail}
        onSaved={onSaved}
        teachers={teachers}
        teachersLoading={loading}
        teachersError={error}
        onRetryTeachers={reload}
      />
    </div>
  )
}
