import { useState } from 'react'
import { FileText, Loader2, Plus, Search } from 'lucide-react'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { useAuth } from '../auth/auth-context'
import { canManageExpedients } from '../auth/roles'
import { useDossiers } from '../expedientes/dossier-context'
import { filterResolutions } from './api/resolution-mappers'
import type { ResolutionResponse } from './api/resolution-types'
import { useResolutions } from './hooks/use-resolutions'
import { ResolutionDeleteDialog } from './ResolutionDeleteDialog'
import { ResolutionForm } from './ResolutionForm'
import { backendExpedientOptions } from './resolution-form-model'
import { resolutionListItems } from './resolution-list-model'
import type { ResolutionListItem } from './resolution-list-model'
import { ResolutionTable } from './ResolutionTable'

function expedientLabel(resolution: ResolutionResponse, records: ReturnType<typeof useDossiers>['records']) {
  return resolutionListItems([resolution], records)[0]?.expedientNumber
    ?? `Expediente #${resolution.expedientId}`
}

export function ResolutionsPage() {
  const { records } = useDossiers()
  const { state: auth } = useAuth()
  const { resolutions, loading, error, reload, applySaved, applyDeleted } = useResolutions()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<ResolutionResponse>()
  const [deleting, setDeleting] = useState<ResolutionListItem>()
  const [success, setSuccess] = useState('')
  const [deleteTrigger, setDeleteTrigger] = useState<HTMLElement | null>(null)
  const items = resolutionListItems(filterResolutions(resolutions, search), records)
  const unresolved = items.filter((item) => item.expedientNumber === null).length
  const canManage = auth.status === 'authenticated' && canManageExpedients(auth.user?.role)
  const expedients = backendExpedientOptions(records)
  const formOpen = creating || editing !== undefined

  function startCreate() {
    setEditing(undefined)
    setDeleting(undefined)
    setCreating(true)
    setSuccess('')
  }

  function startEdit(resolution: ResolutionResponse) {
    setCreating(false)
    setDeleting(undefined)
    setEditing(resolution)
    setSuccess('')
  }

  function startDelete(item: ResolutionListItem) {
    setDeleteTrigger(document.activeElement instanceof HTMLElement ? document.activeElement : null)
    setCreating(false)
    setEditing(undefined)
    setDeleting(item)
    setSuccess('')
  }

  function closeForm() {
    setCreating(false)
    setEditing(undefined)
  }

  function saved(resolution: ResolutionResponse, created: boolean) {
    applySaved(resolution)
    closeForm()
    setSuccess(created
      ? `Resolución ${resolution.number} registrada correctamente.`
      : `Resolución ${resolution.number} actualizada correctamente.`)
  }

  function deleted(resolution: ResolutionResponse) {
    applyDeleted(resolution.id)
    setDeleting(undefined)
    setSuccess(`Resolución ${resolution.number} eliminada correctamente.`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resoluciones"
        description="Consulta y administra las resoluciones registradas en el servidor."
        action={canManage && !loading && !error ? (
          <Button onClick={startCreate}>
            <Plus size={18} aria-hidden="true" />
            Nueva resolución
          </Button>
        ) : undefined}
      />
      {success && <p role="status" className="rounded-lg bg-success-soft p-4 text-sm text-success">{success}</p>}
      {formOpen && canManage && (
        <ResolutionForm
          key={editing?.id ?? 'new'}
          initial={editing}
          expedients={expedients}
          expedientLabel={editing ? expedientLabel(editing, records) : ''}
          onCancel={closeForm}
          onSaved={saved}
        />
      )}
      {loading && (
        <Card className="p-5">
          <p role="status" className="flex items-center gap-2 text-sm text-muted">
            <Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            Cargando resoluciones del servidor…
          </p>
        </Card>
      )}
      {!loading && error && (
        <Card className="p-5">
          <p role="alert" className="text-sm text-danger">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>Reintentar</Button>
        </Card>
      )}
      {!loading && !error && (
        <>
          <Card className="p-5 sm:p-6">
            <label htmlFor="resolution-search" className="mb-2 block text-xs font-medium text-muted">
              Buscar por número de resolución
            </label>
            <div className="relative">
              <Search size={18} aria-hidden="true" className="absolute top-3.5 left-3 text-muted" />
              <input
                id="resolution-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Ej. RES-2026-001"
                className="min-h-11 w-full rounded-lg border border-outline bg-canvas py-2 pr-3 pl-10 text-sm"
              />
            </div>
            <p role="status" className="mt-3 text-xs text-muted">
              {search
                ? items.length === 1 ? '1 coincidencia' : `${items.length} coincidencias`
                : items.length === 1 ? '1 resolución registrada' : `${items.length} resoluciones registradas`}
            </p>
          </Card>
          {unresolved > 0 && (
            <p role="status" className="rounded-lg bg-warning-soft p-4 text-sm text-warning">
              {unresolved === 1
                ? '1 resolución muestra el ID del expediente porque no está en los datos sincronizados.'
                : `${unresolved} resoluciones muestran el ID del expediente porque no están en los datos sincronizados.`}
            </p>
          )}
          <Card className="min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <h2 id="resolutions-title" className="text-lg font-semibold">Resoluciones registradas</h2>
              <div className="flex items-center gap-2">
                <Badge tone="success">Servidor</Badge>
                <Badge>{items.length === 1 ? '1 registro' : `${items.length} registros`}</Badge>
              </div>
            </div>
            {items.length ? (
              <ResolutionTable
                items={items}
                canManage={canManage}
                onEdit={startEdit}
                onDelete={startDelete}
              />
            ) : (
              <EmptyState
                icon={search ? Search : FileText}
                title={search ? 'No se encontraron resoluciones' : 'Aún no hay resoluciones'}
                description={search
                  ? 'Prueba con otro número o limpia la búsqueda.'
                  : 'Las resoluciones registradas en el servidor aparecerán aquí.'}
              />
            )}
          </Card>
        </>
      )}
      {deleting && (
        <ResolutionDeleteDialog
          resolution={deleting.resolution}
          expedientLabel={deleting.expedientNumber ?? `Expediente #${deleting.resolution.expedientId}`}
          restoreFocusTarget={deleteTrigger}
          onCancel={() => setDeleting(undefined)}
          onDeleted={deleted}
        />
      )}
    </div>
  )
}
