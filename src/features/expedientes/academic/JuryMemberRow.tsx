import { Trash2 } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { SelectField } from '../../../shared/ui/SelectField'
import { InputField } from '../../../shared/ui/InputField'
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
  serverError?: string
}

export function JuryMemberRow({
  member, index, teachers, teachersLoading, teachersError, onRetryTeachers,
  resolutions, onChange, onRemove, disabled,
  serverError,
}: JuryMemberRowProps) {
  return (
    <div className="rounded-lg border border-outline p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Integrante {index + 1}</h3>
        <Button variant="ghost" onClick={onRemove} disabled={disabled} aria-label={`Quitar integrante ${index + 1}`}>
          <Trash2 size={16} aria-hidden="true" />Quitar
        </Button>
      </div>
      {serverError && <p role="alert" className="mt-2 rounded bg-danger-soft p-2 text-sm text-danger">{serverError}</p>}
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
          <option value="new-resolution">Crear resolución nueva en este guardado</option>
          {resolutions.map((resolution) => (
            <option key={resolution.id} value={resolutionClientId(resolution.id)}>
              {resolution.number}
            </option>
          ))}
        </SelectField>
        {member.resolutionClientId === 'new-resolution' && <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
          <InputField label={`Número de resolución nueva del integrante ${index + 1}`} required maxLength={100} value={member.newResolutionNumber} disabled={disabled} onChange={(event) => onChange({ newResolutionNumber: event.target.value })} />
          <InputField label="Fecha de resolución nueva (opcional)" type="date" value={member.newResolutionDate} disabled={disabled} onChange={(event) => onChange({ newResolutionDate: event.target.value })} />
          <InputField label="Tipo de resolución nueva (opcional)" maxLength={50} value={member.newResolutionType} disabled={disabled} onChange={(event) => onChange({ newResolutionType: event.target.value })} />
        </div>}
        <p className="text-xs text-muted">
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
