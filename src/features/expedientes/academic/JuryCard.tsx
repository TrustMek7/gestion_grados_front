import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import type { CatalogTeacher, ExpedientDetail } from '../api/api-types'
import { useAcademicSave } from '../hooks/use-academic-save'
import { useJuryForm } from '../hooks/use-jury-form'
import { AcademicFeedback } from './AcademicFeedback'
import { JuryComposition } from './JuryComposition'
import { JuryMemberRow } from './JuryMemberRow'

interface JuryCardProps {
  backendId: number
  detail: ExpedientDetail
  canManage: boolean
  onSaved: (detail: ExpedientDetail) => void
  teachers: CatalogTeacher[]
  teachersLoading: boolean
  teachersError: string
  onRetryTeachers: () => void
}

export function JuryCard({ backendId, detail, canManage, onSaved, teachers, teachersLoading, teachersError, onRetryTeachers }: JuryCardProps) {
  const { members, add, remove, update, validation, isValid, toRequest } = useJuryForm(detail)
  const { save, saving, error, success, fieldErrors } = useAcademicSave(backendId, detail, 'jury', onSaved)

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Jurado</h2>
      <p className="mt-1 text-sm text-muted">Registra los integrantes. El cargo y el docente no pueden repetirse.</p>
      {!canManage && <p className="mt-2 text-xs text-muted">Solo lectura: se requiere el rol ADMIN_GT para editar.</p>}
      <div className="mt-3"><JuryComposition members={members} /></div>
      <div className="mt-4"><AcademicFeedback error={error} success={success} fieldErrors={fieldErrors} /></div>
      {canManage && validation.length > 0 && (
        <ul role="alert" className="mt-4 list-disc space-y-1 rounded-lg bg-warning-soft p-3 pl-8 text-sm text-warning">
          {validation.map((message) => <li key={message}>{message}</li>)}
        </ul>
      )}
      <div className="mt-4 space-y-3">
        {members.map((member, index) => (
          <JuryMemberRow
            key={member.key}
            member={member}
            index={index}
            teachers={teachers}
            teachersLoading={teachersLoading}
            teachersError={teachersError}
            onRetryTeachers={onRetryTeachers}
            resolutions={detail.resolutions}
            onChange={(patch) => update(member.key, patch)}
            onRemove={() => remove(member.key)}
            disabled={saving || !canManage}
            serverError={Object.entries(fieldErrors)
              .filter(([field]) => new RegExp(`^jury(?:\\[|\\.)${index}(?:\\]|\\.)`).test(field))
              .map(([, message]) => message)
              .join(' ')}
          />
        ))}
      </div>
      {canManage && <div className="mt-4 flex flex-wrap justify-between gap-2">
        <Button variant="secondary" onClick={add} disabled={saving}>Agregar integrante</Button>
        <Button
          disabled={!isValid || saving}
          onClick={() => void save(toRequest, 'Jurado guardado correctamente.')}
        >
          {saving ? 'Guardando…' : 'Guardar jurado'}
        </Button>
      </div>}
    </Card>
  )
}
