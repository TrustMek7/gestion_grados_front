import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { InputField } from '../../../shared/ui/InputField'
import { SelectField } from '../../../shared/ui/SelectField'
import { withAdvisor } from './academic-request-mapper'
import { resolutionClientId } from './academic-request-mapper'
import { AcademicFeedback } from './AcademicFeedback'
import { TeacherPicker } from './TeacherPicker'
import { useAcademicSave } from '../hooks/use-academic-save'
import { useAdvisorForm } from '../hooks/use-advisor-form'
import type { CatalogTeacher, ExpedientDetail } from '../api/api-types'

interface AdvisorCardProps {
  backendId: number
  detail: ExpedientDetail
  onSaved: (detail: ExpedientDetail) => void
  teachers: CatalogTeacher[]
  teachersLoading: boolean
  teachersError: string
  onRetryTeachers: () => void
}

export function AdvisorCard({ backendId, detail, onSaved, teachers, teachersLoading, teachersError, onRetryTeachers }: AdvisorCardProps) {
  const { values, update, isValid, toRequest } = useAdvisorForm(detail)
  const { save, saving, error, success, fieldErrors } = useAcademicSave(backendId, onSaved)

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Asesor</h2>
      <p className="mt-1 text-sm text-muted">Asesor único del expediente. La resolución es opcional.</p>
      <div className="mt-4"><AcademicFeedback error={error} success={success} fieldErrors={fieldErrors} /></div>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (isValid) void save(toRequest(detail), 'Asesor guardado correctamente.')
        }}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <TeacherPicker
            value={values.teacherId}
            onChange={(teacherId) => update({ teacherId })}
            teachers={teachers}
            loading={teachersLoading}
            error={teachersError}
            onRetry={onRetryTeachers}
            errorMessage={fieldErrors['advisor.teacherId']}
          />
          {/* TODO(S9-10): mover la gestión de resoluciones a su propia pantalla. */}
          <SelectField
            label="Resolución (opcional)"
            value={values.resolutionClientId}
            onChange={(event) => update({ resolutionClientId: event.target.value })}
          >
            <option value="">Sin resolución</option>
            {detail.resolutions.map((resolution) => (
              <option key={resolution.id} value={resolutionClientId(resolution.id)}>
                {resolution.number}
              </option>
            ))}
          </SelectField>
          <InputField
            label="Fecha de asignación (opcional)"
            type="date"
            value={values.assignedAt}
            onChange={(event) => update({ assignedAt: event.target.value })}
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {detail.advisor && (
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => void save(withAdvisor(detail, null), 'Asesor eliminado correctamente.')}
            >
              Quitar asesor
            </Button>
          )}
          <Button type="submit" disabled={!isValid || saving}>
            {saving ? 'Guardando…' : 'Guardar asesor'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
