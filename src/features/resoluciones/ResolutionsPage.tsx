import { useState } from 'react'
import { FileText, Loader2, Search } from 'lucide-react'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { useDossiers } from '../expedientes/dossier-context'
import { filterResolutions } from './api/resolution-mappers'
import { useResolutions } from './hooks/use-resolutions'
import { resolutionListItems } from './resolution-list-model'
import { ResolutionTable } from './ResolutionTable'

export function ResolutionsPage() {
  const { records } = useDossiers()
  const { resolutions, loading, error, reload } = useResolutions()
  const [search, setSearch] = useState('')
  const items = resolutionListItems(filterResolutions(resolutions, search), records)
  const unresolved = items.filter((item) => item.expedientNumber === null).length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resoluciones"
        description="Consulta las resoluciones registradas en el servidor y ubica el expediente al que pertenecen."
      />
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
              <ResolutionTable items={items} />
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
    </div>
  )
}
