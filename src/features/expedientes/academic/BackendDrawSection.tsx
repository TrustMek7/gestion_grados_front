import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { InputField } from '../../../shared/ui/InputField'
import { SelectField } from '../../../shared/ui/SelectField'
import type { ExpedientDetail } from '../api/api-types'
import { useTeachers } from '../hooks/use-teachers'
import { useAcademicSave } from '../hooks/use-academic-save'
import type { AcademicDrawInput } from '../api/academic-types'
import { resolutionClientId, withDraws } from './academic-request-mapper'
import { AcademicFeedback } from './AcademicFeedback'
import { today } from '../dossier-model'

interface BackendDrawSectionProps {
  backendId: number
  detail: ExpedientDetail
  canManage: boolean
  onSaved: (detail: ExpedientDetail) => void
}

interface DrawDraft {
  id: number
  date: string
  resolutionClientId: string
  teacherIds: number[]
  removed: boolean
}

function draftsFromDetail(detail: ExpedientDetail): DrawDraft[] {
  return detail.draws.map((draw) => ({
    id: draw.id,
    date: draw.date ?? '',
    resolutionClientId: draw.resolutionId === null ? '' : resolutionClientId(draw.resolutionId),
    teacherIds: draw.teachers.map((teacher) => teacher.teacherId),
    removed: false,
  }))
}

export function BackendDrawSection({ backendId, detail, canManage, onSaved }: BackendDrawSectionProps) {
  const { teachers, loading: teachersLoading, error: teachersError, reload } = useTeachers()
  const [drafts, setDrafts] = useState(() => draftsFromDetail(detail))
  const [newDate, setNewDate] = useState('')
  const [newResolution, setNewResolution] = useState('')
  const [newTeachers, setNewTeachers] = useState<number[]>([])
  const { save, saving, error, success, fieldErrors } = useAcademicSave(backendId, (saved) => {
    onSaved(saved)
    setDrafts(draftsFromDetail(saved))
    setNewDate('')
    setNewResolution('')
    setNewTeachers([])
  })

  function updateDraft(id: number, patch: Partial<DrawDraft>) {
    setDrafts((current) => current.map((draft) => draft.id === id ? { ...draft, ...patch } : draft))
  }

  function toggleTeacher(ids: number[], teacherId: number, checked: boolean): number[] {
    return checked ? [...ids, teacherId] : ids.filter((id) => id !== teacherId)
  }

  function requestWithNewDraw(): AcademicDrawInput[] {
    return [
      ...drafts.filter((draft) => !draft.removed).map((draft) => ({
        id: draft.id,
        date: draft.date,
        resolutionClientId: draft.resolutionClientId || null,
        teacherIds: draft.teacherIds,
      })),
      ...(newDate ? [{
        id: null,
        date: newDate,
        resolutionClientId: newResolution || null,
        teacherIds: newTeachers,
      }] : []),
    ]
  }

  function submit() {
    const nextDraws = requestWithNewDraw()
    if (nextDraws.some((draw) => !draw.date)) return
    void save(() => withDraws(detail, nextDraws), 'Sorteos actualizados correctamente.')
  }

  const missingDates = drafts.filter((draft) => !draft.removed && !draft.date).length

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Resultados de sorteos externos</h2>
        <p className="mt-2 text-sm text-muted">Registra resultados de sorteos realizados por la facultad. El sistema no sortea docentes ni modifica el jurado.</p>
        {!canManage && <p className="mt-2 text-xs text-muted">Solo lectura: se requiere el rol ADMIN_GT para editar.</p>}
        <div className="mt-4"><AcademicFeedback error={error} success={success} fieldErrors={fieldErrors} /></div>
        {teachersError && <p role="alert" className="mt-3 text-sm text-danger">{teachersError} <Button variant="ghost" onClick={reload}>Reintentar</Button></p>}
        {drafts.length === 0 && <p className="mt-5 rounded-lg bg-canvas p-4 text-sm text-muted">No hay resultados de sorteos registrados.</p>}
        <div className="mt-5 space-y-5">
          {drafts.map((draft, index) => (
            <fieldset key={draft.id} disabled={!canManage || saving || draft.removed} className={`rounded-lg border border-outline p-4 ${draft.removed ? 'opacity-60' : ''}`}>
              <legend className="px-2 text-sm font-semibold">Sorteo {index + 1}{draft.removed ? ' · se eliminará al guardar' : ''}</legend>
              <div className="grid gap-4 md:grid-cols-2">
                <InputField label={`Fecha del sorteo ${index + 1}`} type="date" min={detail.summary.startDate} max={today()} value={draft.date} onChange={(event) => updateDraft(draft.id, { date: event.target.value })} />
                <SelectField label={`Resolución del sorteo ${index + 1} (opcional)`} value={draft.resolutionClientId} onChange={(event) => updateDraft(draft.id, { resolutionClientId: event.target.value })}>
                  <option value="">Sin resolución</option>
                  {detail.resolutions.map((resolution) => <option key={resolution.id} value={resolutionClientId(resolution.id)}>{resolution.number}</option>)}
                </SelectField>
              </div>
              <fieldset className="mt-4" disabled={!canManage || saving || draft.removed || teachersLoading}>
                <legend className="mb-2 text-sm font-medium">Docentes seleccionados</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {teachers.map((teacher) => (
                    <label key={teacher.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={draft.teacherIds.includes(teacher.id)} onChange={(event) => updateDraft(draft.id, { teacherIds: toggleTeacher(draft.teacherIds, teacher.id, event.target.checked) })} />
                      {teacher.fullName}
                    </label>
                  ))}
                </div>
              </fieldset>
              {canManage && <Button variant="ghost" className="mt-3 text-danger" disabled={saving} onClick={() => updateDraft(draft.id, { removed: !draft.removed })}>{draft.removed ? 'Conservar sorteo' : 'Quitar sorteo'}</Button>}
            </fieldset>
          ))}
        </div>
        {canManage && (
          <div className="mt-6 border-t border-outline pt-5">
            <h3 className="font-medium">Agregar resultado de sorteo</h3>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <InputField label="Fecha del nuevo sorteo" type="date" min={detail.summary.startDate} max={today()} value={newDate} onChange={(event) => setNewDate(event.target.value)} />
              <SelectField label="Resolución del nuevo sorteo (opcional)" value={newResolution} onChange={(event) => setNewResolution(event.target.value)}>
                <option value="">Sin resolución</option>
                {detail.resolutions.map((resolution) => <option key={resolution.id} value={resolutionClientId(resolution.id)}>{resolution.number}</option>)}
              </SelectField>
            </div>
            <fieldset className="mt-4" disabled={saving || teachersLoading}>
              <legend className="mb-2 text-sm font-medium">Docentes seleccionados en el nuevo sorteo</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {teachers.map((teacher) => (
                  <label key={teacher.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={newTeachers.includes(teacher.id)} onChange={(event) => setNewTeachers((current) => toggleTeacher(current, teacher.id, event.target.checked))} />
                    {teacher.fullName}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        {canManage && <div className="mt-5 flex justify-end"><Button onClick={submit} disabled={saving || teachersLoading || missingDates > 0 || (newDate !== '' && newTeachers.length === 0)}>{saving ? 'Guardando…' : 'Guardar sorteos'}</Button></div>}
        {missingDates > 0 && <p role="alert" className="mt-3 text-sm text-warning">Hay {missingDates} sorteo(s) heredado(s) sin fecha. Completa cada fecha antes de guardar; no se enviará el reemplazo académico mientras falte alguna.</p>}
      </Card>
    </div>
  )
}
