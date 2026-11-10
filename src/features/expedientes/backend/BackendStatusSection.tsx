import { useState } from 'react'
import type { FormEvent } from 'react'
import { Card } from '../../../shared/ui/Card'
import { Button } from '../../../shared/ui/Button'
import { useDossiers } from '../dossier-context'
import type { Dossier } from '../types'
import type { ExpedientSummary } from '../api/api-types'

export function BackendStatusSection({
  record,
  summary,
  canManage,
  onUpdated,
}: {
  record: Dossier
  summary: ExpedientSummary
  canManage: boolean
  onUpdated: (summary: ExpedientSummary) => void
}) {
  const { catalogs, catalogsLoading, catalogsError, updateStatus } = useDossiers()
  const activeStatuses = catalogs.statuses.filter((status) => status.active)
  const [selection, setSelection] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const statusId = selection
    ?? (activeStatuses.some((status) => status.id === summary.statusId)
      ? summary.statusId
      : activeStatuses[0]?.id)
    ?? ''

  if (!canManage) return null

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (statusId === '') return
    setSaving(true)
    setError('')
    setSuccess('')
    const result = await updateStatus(record.id, statusId)
    setSaving(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setSuccess(`Estado actualizado a «${result.summary?.statusName ?? activeStatuses.find((status) => status.id === statusId)?.name ?? 'nuevo estado'}».`)
    if (result.summary) onUpdated(result.summary)
  }

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Cambiar estado</h2>
      <p className="mt-1 text-sm text-muted">El estado se actualiza directamente en el servidor.</p>
      {catalogsLoading && <p role="status" className="mt-4 text-sm text-muted">Cargando estados del servidor…</p>}
      {catalogsError && <p role="alert" className="mt-4 text-sm text-danger">{catalogsError}</p>}
      {!catalogsLoading && !catalogsError && !activeStatuses.length && <p role="status" className="mt-4 text-sm text-warning">No hay estados activos disponibles.</p>}
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="backend-status-select" className="mb-1.5 block text-xs font-medium text-muted">Nuevo estado</label>
          <select
            id="backend-status-select"
            value={statusId}
            disabled={saving || catalogsLoading || !activeStatuses.length}
            onChange={(event) => setSelection(Number(event.target.value))}
            className="min-h-11 w-full rounded-lg border border-outline bg-white px-3 text-sm disabled:opacity-50"
          >
            {activeStatuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}
          </select>
        </div>
        <Button type="submit" disabled={saving || statusId === '' || catalogsLoading || !activeStatuses.length}>
          {saving ? 'Guardando…' : 'Confirmar cambio'}
        </Button>
      </form>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger">{error}</p>}
      {success && <p role="status" className="mt-3 rounded-lg bg-success-soft p-3 text-sm text-success">{success}</p>}
    </Card>
  )
}
