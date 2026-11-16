import { useState } from 'react'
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
  canManage: boolean
  onSaved: (detail: ExpedientDetail) => void
  teachers: CatalogTeacher[]
  teachersLoading: boolean
  teachersError: string
  onRetryTeachers: () => void
}

export function AdvisorCard({ backendId, detail, canManage, onSaved, teachers, teachersLoading, teachersError, onRetryTeachers }: AdvisorCardProps) {
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [resolutionNumber, setResolutionNumber] = useState('')
  const [resolutionDate, setResolutionDate] = useState('')
  const [resolutionType, setResolutionType] = useState('')
  const { values, update, isValid, toRequest, reset } = useAdvisorForm(detail)
  const { save, saving, error, success, fieldErrors } = useAcademicSave(backendId, detail, 'advisor', (saved) => {
    reset(saved)
    setResolutionNumber('')
    setResolutionDate('')
    setResolutionType('')
    onSaved(saved)
  })

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Asesor</h2>
      <p className="mt-1 text-sm text-muted">Asesor único del expediente. La resolución es opcional.</p>
      {!canManage && <p className="mt-2 text-xs text-muted">Solo lectura: se requiere el rol ADMIN_GT para editar.</p>}
      <div className="mt-4"><AcademicFeedback error={error} success={success} fieldErrors={fieldErrors} /></div>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (isValid && (values.resolutionClientId !== 'new-resolution' || resolutionNumber.trim())) void save((latest) => {
            const request = toRequest(latest)
            if (values.resolutionClientId === 'new-resolution') {
              const clientId = 'new-advisor-resolution'
              request.resolutions.push({ id: null, clientId, number: resolutionNumber.trim(), date: resolutionDate || null, type: resolutionType.trim() || null })
              if (request.advisor) request.advisor.resolutionClientId = clientId
            }
            return request
          }, 'Asesor guardado correctamente.')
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
            disabled={!canManage || saving}
            errorMessage={fieldErrors['advisor.teacherId']}
          />
          <SelectField
            label="Resolución de designación (opcional)"
            value={values.resolutionClientId}
            onChange={(event) => update({ resolutionClientId: event.target.value })}
            disabled={!canManage || saving}
          >
            <option value="">Sin resolución</option>
            <option value="new-resolution">Crear resolución nueva en este guardado</option>
            {detail.resolutions.map((resolution) => (
              <option key={resolution.id} value={resolutionClientId(resolution.id)}>
                {resolution.number}
              </option>
            ))}
          </SelectField>
          {values.resolutionClientId === 'new-resolution' && <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
            <InputField label="Número de resolución nueva" required maxLength={100} value={resolutionNumber} onChange={(event) => setResolutionNumber(event.target.value)} disabled={!canManage || saving} />
            <InputField label="Fecha de resolución nueva (opcional)" type="date" value={resolutionDate} onChange={(event) => setResolutionDate(event.target.value)} disabled={!canManage || saving} />
            <InputField label="Tipo de resolución nueva (opcional)" maxLength={50} value={resolutionType} onChange={(event) => setResolutionType(event.target.value)} disabled={!canManage || saving} />
          </div>}
          <p className="text-xs text-muted">
            Vinculación actual: {detail.advisor?.resolutionNumber ?? 'sin resolución'}.
            {' '}El vínculo se actualiza al guardar el asesor.
          </p>
          <InputField
            label="Fecha de asignación (opcional)"
            type="date"
            value={values.assignedAt}
            onChange={(event) => update({ assignedAt: event.target.value })}
            disabled={!canManage || saving}
          />
        </div>
        {canManage && <div className="flex flex-wrap justify-end gap-2">
          {detail.advisor && !confirmRemove && (
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => setConfirmRemove(true)}
            >
              Quitar asesor
            </Button>
          )}
          {detail.advisor && confirmRemove && <>
            <span className="self-center text-sm text-warning">¿Quitar la asignación del asesor?</span>
            <Button variant="secondary" disabled={saving} onClick={() => setConfirmRemove(false)}>Cancelar</Button>
            <Button disabled={saving} onClick={() => void save((latest) => withAdvisor(latest, null), 'Asesor eliminado correctamente.')}>Confirmar eliminación</Button>
          </>}
          <Button type="submit" disabled={!isValid || saving || (values.resolutionClientId === 'new-resolution' && !resolutionNumber.trim())}>
            {saving ? 'Guardando…' : 'Guardar asesor'}
          </Button>
        </div>}
      </form>
    </Card>
  )
}
