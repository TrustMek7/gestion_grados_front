import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { InputField } from '../../../shared/ui/InputField'
import { useAcademicSave } from '../hooks/use-academic-save'
import type { ExpedientDetail } from '../api/api-types'
import { withDefense } from '../academic/academic-request-mapper'
import { AcademicFeedback } from '../academic/AcademicFeedback'
import { today } from '../dossier-model'

export function BackendDefenseSection({ backendId, detail, canManage, onSaved }: {
  backendId: number
  detail: ExpedientDetail
  canManage: boolean
  onSaved: (detail: ExpedientDetail) => void
}) {
  const [date, setDate] = useState(detail.defense?.date ?? '')
  const [result, setResult] = useState(detail.defense?.result ?? '')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const { save, saving, error, success, fieldErrors } = useAcademicSave(backendId, detail, 'defense', (saved) => {
    setDate(saved.defense?.date ?? '')
    setResult(saved.defense?.result ?? '')
    setConfirmRemove(false)
    onSaved(saved)
  })
  const validDate = date >= detail.summary.startDate && (date <= today() || result.trim().toLowerCase() === 'pendiente')

  return <Card className="p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Sustentación</h2>
    <p className="mt-1 text-sm text-muted">Registra la fecha y el resultado de la sustentación del expediente.</p>
    {!canManage && <p className="mt-2 text-xs text-muted">Solo lectura: se requiere el rol ADMIN_GT para editar.</p>}
    <div className="mt-4"><AcademicFeedback error={error} success={success} fieldErrors={fieldErrors} /></div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <InputField label="Fecha de sustentación" type="date" required min={detail.summary.startDate} value={date} disabled={!canManage || saving} onChange={(event) => setDate(event.target.value)} />
      <InputField label="Resultado (opcional)" maxLength={100} value={result} disabled={!canManage || saving} onChange={(event) => setResult(event.target.value)} />
    </div>
    {date && date > today() && result.trim().toLowerCase() !== 'pendiente' && <p role="alert" className="mt-3 text-sm text-warning">Una fecha futura requiere resultado “Pendiente”.</p>}
    {canManage && <div className="mt-5 flex flex-wrap justify-end gap-2">
      {detail.defense && (confirmRemove ? <>
        <span className="self-center text-sm text-warning">¿Quitar la sustentación del expediente?</span>
        <Button variant="secondary" disabled={saving} onClick={() => setConfirmRemove(false)}>Cancelar</Button>
        <Button disabled={saving} onClick={() => void save((latest) => withDefense(latest, null), 'Sustentación eliminada correctamente.')}>Confirmar eliminación</Button>
      </> : <Button variant="secondary" disabled={saving} onClick={() => setConfirmRemove(true)}>Quitar sustentación</Button>)}
      <Button disabled={saving || !date || !validDate || result.length > 100} onClick={() => void save((latest) => withDefense(latest, { date, result: result.trim() || null }), 'Sustentación guardada correctamente.')}>{saving ? 'Guardando…' : 'Guardar sustentación'}</Button>
    </div>}
    {detail.defense && !detail.defense.date && <p className="mt-3 text-sm text-warning">Esta sustentación heredada no tiene fecha; complétala aquí para poder guardar otras secciones académicas.</p>}
  </Card>
}
