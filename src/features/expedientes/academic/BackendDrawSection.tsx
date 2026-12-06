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
  newResolutionNumber: string
  newResolutionDate: string
  newResolutionType: string
}

function draftsFromDetail(detail: ExpedientDetail): DrawDraft[] {
  return detail.draws.map((draw) => ({
    id: draw.id,
    date: draw.date ?? '',
    resolutionClientId: draw.resolutionId === null ? '' : resolutionClientId(draw.resolutionId),
    teacherIds: draw.teachers.map((teacher) => teacher.teacherId),
    removed: false,
    newResolutionNumber: '',
    newResolutionDate: '',
    newResolutionType: '',
  }))
}

export function BackendDrawSection({ backendId, detail, canManage, onSaved }: BackendDrawSectionProps) {
  const { teachers, loading: teachersLoading, error: teachersError, reload } = useTeachers()
  const [drafts, setDrafts] = useState(() => draftsFromDetail(detail))
  const [newDate, setNewDate] = useState('')
  const [newResolution, setNewResolution] = useState('')
  const [newTeachers, setNewTeachers] = useState<number[]>([])
  const [newResolutionNumber, setNewResolutionNumber] = useState('')
  const [newResolutionDate, setNewResolutionDate] = useState('')
  const [newResolutionType, setNewResolutionType] = useState('')
  const { save, saving, error, success, fieldErrors } = useAcademicSave(backendId, detail, 'draws', (saved) => {
    onSaved(saved)
    setDrafts(draftsFromDetail(saved))
    setNewDate('')
    setNewResolution('')
    setNewTeachers([])
    setNewResolutionNumber('')
    setNewResolutionDate('')
    setNewResolutionType('')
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
    if (!canManage || saving || teachersLoading || !hasChanges || missingDates > 0
      || invalidDates || incompleteNewDraw || incompleteResolution || missingTeachers) return
    const nextDraws = requestWithNewDraw()
    void save((latest) => {
      const request = withDraws(latest, nextDraws.map((draw) => ({
        ...draw,
        resolutionClientId: draw.resolutionClientId === 'new-resolution' ? `new-draw-${draw.id ?? 'new'}` : draw.resolutionClientId,
      })))
      nextDraws.forEach((draw) => {
        if (draw.resolutionClientId !== 'new-resolution') return
        const existing = draw.id === null ? null : drafts.find((item) => item.id === draw.id)
        const clientId = `new-draw-${draw.id ?? 'new'}`
        request.resolutions.push({
          id: null,
          clientId,
          number: existing?.newResolutionNumber.trim() || newResolutionNumber.trim(),
          date: (existing?.newResolutionDate || newResolutionDate) || null,
          type: (existing?.newResolutionType || newResolutionType).trim() || null,
        })
      })
      return request
    }, 'Sorteos actualizados correctamente.')
  }

  const missingDates = drafts.filter((draft) => !draft.removed && !draft.date).length
  const invalidDates = [...drafts.filter((draft) => !draft.removed).map((draft) => draft.date), newDate]
    .some((date) => date !== '' && (date < detail.summary.startDate || date > today()))
  const incompleteNewDraw = !newDate && (newTeachers.length > 0 || newResolution !== '')
  const incompleteResolution = drafts.some((draft) => !draft.removed && draft.resolutionClientId === 'new-resolution' && !draft.newResolutionNumber.trim())
    || (newResolution === 'new-resolution' && !newResolutionNumber.trim())
  const missingTeachers = drafts.some((draft) => !draft.removed && draft.teacherIds.length === 0)
    || Boolean(newDate && newTeachers.length === 0)
  const hasChanges = Boolean(newDate || newResolution || newTeachers.length)
    || JSON.stringify(drafts) !== JSON.stringify(draftsFromDetail(detail))

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Resultados de sorteos externos</h2>
        <p className="mt-2 text-sm text-muted">Registra resultados de sorteos realizados por la facultad. El sistema no sortea docentes ni modifica el jurado.</p>
        {!canManage && <p className="mt-2 text-xs text-muted">Solo lectura: se requiere el rol ADMIN_GT para editar.</p>}
        <div className="mt-4"><AcademicFeedback error={error} success={hasChanges ? '' : success} fieldErrors={fieldErrors} /></div>
        {teachersError && <p role="alert" className="mt-3 text-sm text-danger">{teachersError} <Button variant="ghost" onClick={reload}>Reintentar</Button></p>}
        {drafts.length === 0 && <p className="mt-5 rounded-lg bg-canvas p-4 text-sm text-muted">No hay resultados de sorteos registrados.</p>}
        <div className="mt-5 space-y-5">
          {drafts.map((draft, index) => (
            <fieldset key={draft.id} disabled={!canManage || saving} className={`rounded-lg border border-outline p-4 ${draft.removed ? 'opacity-60' : ''}`}>
              <legend className="px-2 text-sm font-semibold">Sorteo {index + 1}{draft.removed ? ' · se eliminará al guardar' : ''}</legend>
              <div className="grid gap-4 md:grid-cols-2">
                <InputField disabled={draft.removed} label={`Fecha del sorteo ${index + 1}`} type="date" min={detail.summary.startDate} max={today()} value={draft.date} onChange={(event) => updateDraft(draft.id, { date: event.target.value })} />
                <SelectField disabled={draft.removed} label={`Resolución del sorteo ${index + 1} (opcional)`} value={draft.resolutionClientId} onChange={(event) => updateDraft(draft.id, { resolutionClientId: event.target.value })}>
                  <option value="">Sin resolución</option>
                  <option value="new-resolution">Crear resolución nueva en este guardado</option>
                  {detail.resolutions.map((resolution) => <option key={resolution.id} value={resolutionClientId(resolution.id)}>{resolution.number}</option>)}
                </SelectField>
                {draft.resolutionClientId === 'new-resolution' && <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
                  <InputField label={`Número de resolución nueva del sorteo ${index + 1}`} required maxLength={100} value={draft.newResolutionNumber} disabled={draft.removed} onChange={(event) => updateDraft(draft.id, { newResolutionNumber: event.target.value })} />
                  <InputField label="Fecha de resolución nueva (opcional)" type="date" value={draft.newResolutionDate} disabled={draft.removed} onChange={(event) => updateDraft(draft.id, { newResolutionDate: event.target.value })} />
                  <InputField label="Tipo de resolución nueva (opcional)" maxLength={50} value={draft.newResolutionType} disabled={draft.removed} onChange={(event) => updateDraft(draft.id, { newResolutionType: event.target.value })} />
                </div>}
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
              <InputField disabled={saving} label="Fecha del nuevo sorteo" type="date" min={detail.summary.startDate} max={today()} value={newDate} onChange={(event) => setNewDate(event.target.value)} />
              <SelectField disabled={saving} label="Resolución del nuevo sorteo (opcional)" value={newResolution} onChange={(event) => setNewResolution(event.target.value)}>
                <option value="">Sin resolución</option>
                <option value="new-resolution">Crear resolución nueva en este guardado</option>
                {detail.resolutions.map((resolution) => <option key={resolution.id} value={resolutionClientId(resolution.id)}>{resolution.number}</option>)}
              </SelectField>
              {newResolution === 'new-resolution' && <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
                <InputField label="Número de resolución nueva" required maxLength={100} value={newResolutionNumber} disabled={saving} onChange={(event) => setNewResolutionNumber(event.target.value)} />
                <InputField label="Fecha de resolución nueva (opcional)" type="date" value={newResolutionDate} disabled={saving} onChange={(event) => setNewResolutionDate(event.target.value)} />
                <InputField label="Tipo de resolución nueva (opcional)" maxLength={50} value={newResolutionType} disabled={saving} onChange={(event) => setNewResolutionType(event.target.value)} />
              </div>}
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
        {canManage && <div className="mt-5 flex justify-end"><Button onClick={submit} disabled={saving || teachersLoading || !hasChanges || missingDates > 0 || missingTeachers || invalidDates || incompleteNewDraw || incompleteResolution}>{saving ? 'Guardando…' : 'Guardar sorteos'}</Button></div>}
        {invalidDates && <p role="alert" className="mt-3 text-sm text-warning">Las fechas de sorteo deben estar entre el inicio del expediente y hoy.</p>}
        {incompleteNewDraw && <p role="alert" className="mt-3 text-sm text-warning">Completa la fecha del nuevo sorteo o limpia su selección antes de guardar.</p>}
        {incompleteResolution && <p role="alert" className="mt-3 text-sm text-warning">Completa el número de cada resolución nueva antes de guardar.</p>}
        {missingDates > 0 && <p role="alert" className="mt-3 text-sm text-warning">Hay {missingDates} sorteo(s) heredado(s) sin fecha. Completa cada fecha antes de guardar; no se enviará el reemplazo académico mientras falte alguna.</p>}
        {missingTeachers && <p role="alert" className="mt-3 text-sm text-warning">Cada sorteo conservado debe tener al menos un docente seleccionado.</p>}
      </Card>
    </div>
  )
}
