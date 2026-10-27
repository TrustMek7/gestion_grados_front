import { Trash2 } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { SelectField } from '../../../shared/ui/SelectField'
import type { CatalogTeacher, ExpedientResolution } from '../api/api-types'
import type { JuryRole } from '../api/academic-types'
import type { JuryDraft } from '../hooks/use-jury-form'
import { resolutionClientId } from './academic-request-mapper'
import { JURY_ROLE_OPTIONS } from './jury-roles'
import { TeacherPicker } from './TeacherPicker'

interface JuryMemberRowProps {
  member: JuryDraft
  index: number
  teachers: CatalogTeacher[]
  teachersLoading: boolean
  teachersError: string
  onRetryTeachers: () => void
  resolutions: ExpedientResolution[]
  onChange: (patch: Partial<JuryDraft>) => void
  onRemove: () => void
  disabled?: boolean
}

export function JuryMemberRow({
  member, index, teachers, teachersLoading, teachersError, onRetryTeachers,
  resolutions, onChange, onRemove, disabled,
}: JuryMemberRowProps) {
  return (
    <div className="rounded-lg border border-outline p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Integrante {index + 1}</h3>
        <Button variant="ghost" onClick={onRemove} disabled={disabled} aria-label={`Quitar integrante ${index + 1}`}>
          <Trash2 size={16} aria-hidden="true" />Quitar
        </Button>
      </div>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <TeacherPicker
          value={member.teacherId}
          onChange={(teacherId) => onChange({ teacherId })}
          teachers={teachers}
          loading={teachersLoading}
          error={teachersError}
          onRetry={onRetryTeachers}
          disabled={disabled}
        />
        <SelectField
          label="Cargo *"
          value={member.role}
          onChange={(event) => onChange({ role: event.target.value as JuryRole })}
          disabled={disabled}
        >
          {JURY_ROLE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </SelectField>
        <SelectField
          label={`Resolución de designación del integrante ${index + 1} (opcional)`}
          value={member.resolutionClientId}
          onChange={(event) => onChange({ resolutionClientId: event.target.value })}
          disabled={disabled}
        >
          <option value="">Sin resolución</option>
          {resolutions.map((resolution) => (
            <option key={resolution.id} value={resolutionClientId(resolution.id)}>
              {resolution.number}
            </option>
          ))}
        </SelectField>
        <p className="text-xs text-muted" role="status">
          Vinculación actual: {member.resolutionClientId
            ? resolutions.find((resolution) => resolutionClientId(resolution.id) === member.resolutionClientId)?.number
              ?? 'resolución no incluida en el detalle'
            : 'sin resolución'}.
          {' '}El vínculo se actualiza al guardar el jurado.
        </p>
      </div>
    </div>
  )
}
