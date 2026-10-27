import type { ExpedientDetail } from '../api/api-types'
import { useTeachers } from '../hooks/use-teachers'
import { AdvisorCard } from './AdvisorCard'
import { BackendJurySummary } from './BackendJurySummary'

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
      <BackendJurySummary jury={detail.jury} />
    </div>
  )
}
