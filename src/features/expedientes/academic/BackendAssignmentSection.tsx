import type { ExpedientDetail } from '../api/api-types'
import { useTeachers } from '../hooks/use-teachers'
import { AdvisorCard } from './AdvisorCard'
import { JuryCard } from './JuryCard'

interface BackendAssignmentSectionProps {
  backendId: number
  detail: ExpedientDetail
  canManage: boolean
  onSaved: (detail: ExpedientDetail) => void
}

export function BackendAssignmentSection({ backendId, detail, canManage, onSaved }: BackendAssignmentSectionProps) {
  const { teachers, loading, error, reload } = useTeachers()

  return (
    <div className="space-y-6">
      <AdvisorCard
        backendId={backendId}
        detail={detail}
        canManage={canManage}
        onSaved={onSaved}
        teachers={teachers}
        teachersLoading={loading}
        teachersError={error}
        onRetryTeachers={reload}
      />
      <JuryCard
        backendId={backendId}
        detail={detail}
        canManage={canManage}
        onSaved={onSaved}
        teachers={teachers}
        teachersLoading={loading}
        teachersError={error}
        onRetryTeachers={reload}
      />
    </div>
  )
}
