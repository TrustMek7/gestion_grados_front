import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Eye, Loader2, Plus, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { PageHeader } from '../../shared/ui/PageHeader'
import { SelectField } from '../../shared/ui/SelectField'
import { formatDate, statusTone } from '../dashboard/dashboard-model'
import { useDossiers } from './dossier-context'
import { modalities as fallbackModalities, schools as fallbackSchools, statuses as fallbackStatuses } from './dossier-model'
import { defaultSort, dossierYears, filterDossiers, pageSizes, paginate, sortKeys } from './dossier-list'
import type { DossierFilters, DossierSort, SortKey } from './dossier-list'

// Los filtros, el orden y la página viven en la URL: se conservan al abrir un expediente y volver.
const filterParams: Record<keyof DossierFilters, string> = { query: 'q', school: 'escuela', year: 'anio', modality: 'modalidad', status: 'estado' }

const columns: { label: string; sort?: SortKey }[] = [
  { label: 'Expediente', sort: 'id' },
  { label: 'Graduando / trabajo', sort: 'graduate' },
  { label: 'Escuela / modalidad' },
  { label: 'Estado', sort: 'status' },
  { label: 'Sustentación', sort: 'defense' },
  { label: 'Actualización', sort: 'updated' },
  { label: 'Acciones' },
]

export function DossiersPage() {
  const {
    records, storageWarning, syncStatus, syncError, syncSkipped, syncSkippedNumbers, retrySync,
    catalogs, catalogsLoading, catalogsError, retryCatalogs,
  } = useDossiers()
  const [params, setParams] = useSearchParams()
  const schoolNames = (catalogs.schools.length ? catalogs.schools : fallbackSchools.map((name, index) => ({ id: index, name, active: true })))
    .filter((item) => item.active).map((item) => item.name)
  const modalityNames = (catalogs.modalities.length ? catalogs.modalities : fallbackModalities.map((name, index) => ({ id: index, name, active: true })))
    .filter((item) => item.active).map((item) => item.name)
  const statusNames = (catalogs.statuses.length ? catalogs.statuses : fallbackStatuses.map((name, index) => ({ id: index, name, active: true })))
    .filter((item) => item.active).map((item) => item.name)
  const filters: DossierFilters = {
    query: params.get('q') ?? '', school: params.get('escuela') ?? '', year: params.get('anio') ?? '',
    modality: params.get('modalidad') ?? '', status: params.get('estado') ?? '',
  }
  const requestedSize = Number(params.get('filas'))
  const pageSize = pageSizes.find((size) => size === requestedSize) ?? pageSizes[0]
  const requestedKey = params.get('orden') as SortKey | null
  const sort: DossierSort = {
    key: requestedKey && sortKeys.includes(requestedKey) ? requestedKey : defaultSort.key,
    dir: params.get('dir') === 'asc' ? 'asc' : params.get('dir') === 'desc' ? 'desc' : defaultSort.dir,
  }
  const years = dossierYears(records)
  const results = syncStatus === 'loading'
    ? []
    : filterDossiers(records, syncStatus === 'local' ? filters : { ...filters, query: '' }, sort)
  const view = paginate(results, Number(params.get('pagina')) || 1, pageSize)
  const listSearch = params.toString() ? `?${params.toString()}` : ''
  const emptyServer = syncStatus === 'synced' && !records.length
    && !Object.values(filters).some((value) => value.trim())

  function update(changes: Record<string, string>, keepPage = false) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, value); else next.delete(key) }
      if (!keepPage) next.delete('pagina')
      return next
    }, { replace: true })
  }
  function filter(key: keyof DossierFilters, value: string) { update({ [filterParams[key]]: value }) }
  function sortBy(key: SortKey) {
    const dir = sort.key === key ? (sort.dir === 'asc' ? 'desc' : 'asc') : key === 'updated' || key === 'defense' ? 'desc' : 'asc'
    const isDefault = key === defaultSort.key && dir === defaultSort.dir
    update({ orden: isDefault ? '' : key, dir: isDefault ? '' : dir })
  }
  function clear() { setParams({}, { replace: true }) }

  return (
    <div className="space-y-6">
      <PageHeader title="Expedientes" description={`Consulta y mantenimiento de expedientes de grados y títulos. ${syncStatus === 'synced' ? 'Datos del servidor.' : syncStatus === 'offline' ? 'Sin datos del servidor.' : 'Datos de demostración.'}`} action={<Link to="/expedientes/nuevo" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"><Plus size={18} aria-hidden="true" />Nuevo expediente</Link>} />
      {storageWarning && <p role="alert" className="rounded-lg bg-warning-soft p-4 text-sm text-warning">El almacenamiento de la pestaña no está disponible. Los cambios se perderán al recargar.</p>}
      {syncStatus === 'loading' && <p role="status" className="flex items-center gap-2 rounded-lg bg-info-soft p-4 text-sm text-info"><Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />Consultando expedientes al servidor…</p>}
      {syncStatus === 'offline' && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft p-4 text-sm text-warning"><p>{syncError || 'No se pudieron cargar los expedientes del servidor.'}</p><Button variant="secondary" onClick={retrySync}>Reintentar</Button></div>}
      {syncStatus === 'synced' && syncSkipped > 0 && <p role="status" className="rounded-lg bg-warning-soft p-4 text-sm text-warning">{syncSkipped} {syncSkipped === 1 ? 'expediente del servidor no se pudo cargar' : 'expedientes del servidor no se pudieron cargar'}: {syncSkippedNumbers.join(', ')}.</p>}
      {catalogsError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft p-4 text-sm text-warning"><p>{catalogsError} Se usan los catálogos locales mientras tanto.</p><Button variant="secondary" onClick={retryCatalogs}>Reintentar catálogos</Button></div>}
      {catalogsLoading && <p role="status" className="text-xs text-muted">Cargando catálogos del servidor…</p>}
      <Card className="p-5 sm:p-6">
        <label htmlFor="dossier-search" className="mb-2 block text-xs font-medium text-muted">Buscar expediente</label>
        <div className="relative"><Search size={18} aria-hidden="true" className="absolute top-3.5 left-3 text-muted" /><input id="dossier-search" type="search" value={filters.query} onChange={(event) => filter('query', event.target.value)} placeholder="Número, graduando, código o título del trabajo…" className="min-h-11 w-full rounded-lg border border-outline bg-canvas py-2 pr-3 pl-10 text-sm" /></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SelectField label="Escuela profesional" value={filters.school} onChange={(event) => filter('school', event.target.value)}><option value="">Todas las escuelas</option>{schoolNames.map((value) => <option key={value}>{value}</option>)}</SelectField>
          <SelectField label="Año de ingreso" value={filters.year} onChange={(event) => filter('year', event.target.value)}><option value="">Todos los años</option>{years.map((value) => <option key={value}>{value}</option>)}</SelectField>
          <SelectField label="Modalidad" value={filters.modality} onChange={(event) => filter('modality', event.target.value)}><option value="">Todas las modalidades</option>{modalityNames.map((value) => <option key={value}>{value}</option>)}</SelectField>
          <SelectField label="Estado" value={filters.status} onChange={(event) => filter('status', event.target.value)}><option value="">Todos los estados</option>{statusNames.map((value) => <option key={value}>{value}</option>)}</SelectField>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-outline">
          <span className="text-xs font-medium text-muted mr-1">Filtrar por estado:</span>
          <button
            type="button"
            onClick={() => filter('status', '')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${!filters.status ? 'bg-brand text-white shadow-xs' : 'border border-outline bg-canvas text-muted hover:bg-brand-soft hover:text-brand'}`}
          >
            Todos ({records.length})
          </button>
          {statusNames.map((st) => {
            const count = records.filter((r) => r.status === st).length
            const active = filters.status === st
            return (
              <button
                key={st}
                type="button"
                onClick={() => filter('status', active ? '' : st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${active ? 'bg-brand text-white shadow-xs' : 'border border-outline bg-canvas text-muted hover:bg-brand-soft hover:text-brand'}`}
              >
                {st} ({count})
              </button>
            )
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted">También puedes buscar por número de resolución, asesor o integrante del jurado.</p><Button variant="ghost" onClick={clear}>Limpiar filtros</Button></div>
      </Card>
      <Card className="min-w-0 overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-5"><h2 id="dossiers-title" className="text-lg font-semibold">Expedientes registrados</h2><div className="flex items-center gap-2">{syncStatus === 'synced' && <Badge tone="success">Servidor</Badge>}<Badge>{results.length} registros</Badge></div></div>
        {results.length ? <div role="region" aria-labelledby="dossiers-title" tabIndex={0} className="overflow-x-auto focus-visible:-outline-offset-2"><table className="w-full min-w-250 text-left text-sm"><caption className="sr-only">Expedientes de demostración. Los encabezados con botón permiten ordenar la tabla.</caption><thead className="border-y border-outline bg-brand-soft/30 text-[11px] tracking-wide text-muted uppercase"><tr>{columns.map(({ label, sort: key }) => {
          const active = key !== undefined && sort.key === key
          const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
          return <th key={label} scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined} className="px-5 py-3 font-semibold">
            {key ? <button type="button" onClick={() => sortBy(key)} className={`inline-flex min-h-8 items-center gap-1.5 uppercase hover:text-brand ${active ? 'text-brand' : ''}`}>{label}<Icon size={13} aria-hidden="true" /></button> : label}
          </th>
        })}</tr></thead><tbody className="divide-y divide-outline">
          {view.rows.map((record) => <tr key={record.id} className="hover:bg-canvas">
            <th scope="row" className="px-5 py-4 text-xs font-semibold text-brand"><Link to={`/expedientes/${encodeURIComponent(record.id)}`} state={{ listSearch }} className="whitespace-nowrap hover:underline">{record.id}</Link></th>
            <td className="px-5 py-4"><span className="block font-medium">{record.graduate}</span><span className="mt-1 block text-xs text-muted">{record.studentCode}</span><span className="mt-1 block max-w-64 truncate text-xs text-muted" title={record.research}>{record.research}</span></td>
            <td className="px-5 py-4"><span className="block text-xs">{record.school}</span><span className="mt-1 block text-xs text-muted">{record.modality}</span></td>
            <td className="px-5 py-4"><Badge tone={statusTone[record.status]}>{record.status}</Badge>{record.status === 'Observado' && record.observations && <p className="mt-1 max-w-44 truncate text-[11px] text-danger" title={record.observations}>Obs: {record.observations}</p>}</td>
            <td className="whitespace-nowrap px-5 py-4 text-xs">{record.defenseAt ? <><span className="block">{formatDate(record.defenseAt)}</span><span className="mt-1 block text-muted">{record.defenseResult ?? 'Pendiente'}</span></> : <span className="text-muted">Sin programar</span>}</td>
            <td className="whitespace-nowrap px-5 py-4 text-xs text-muted">{formatDate(record.updatedAt)}<span className="mt-1 block max-w-40 truncate" title={record.updatedBy}>{record.updatedBy}</span></td>
            <td className="px-5 py-4"><Link to={`/expedientes/${encodeURIComponent(record.id)}`} state={{ listSearch }} aria-label={`Ver expediente ${record.id}`} className="inline-flex size-11 items-center justify-center rounded-lg text-brand hover:bg-brand-soft"><Eye size={18} aria-hidden="true" /></Link></td>
          </tr>)}
        </tbody></table></div> : syncStatus !== 'loading' && <div className="border-y border-outline bg-canvas px-6 py-12 text-center"><h3 className="font-semibold">{emptyServer ? 'No hay expedientes registrados en el servidor' : 'No se encontraron expedientes'}</h3><p className="mt-2 text-sm text-muted">{emptyServer ? 'El servidor no devolvió expedientes para esta consulta.' : 'Cambia la búsqueda o limpia los filtros.'}</p></div>}
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p role="status" className="text-xs text-muted">{syncStatus === 'loading' ? '' : results.length ? `${view.from}–${view.to} de ${results.length} registros` : '0 registros'}</p>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-muted">Filas por página<select value={pageSize} onChange={(event) => update({ filas: Number(event.target.value) === pageSizes[0] ? '' : event.target.value })} className="min-h-11 rounded-lg border border-outline bg-canvas px-2 text-sm text-ink">{pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}</select></label>
            <nav aria-label="Páginas de expedientes" className="flex items-center gap-3">
              <Button variant="secondary" className="px-2.5" aria-label="Página anterior" disabled={view.page === 1} onClick={() => update({ pagina: view.page - 1 > 1 ? String(view.page - 1) : '' }, true)}><ChevronLeft size={16} aria-hidden="true" /></Button>
              <span className="text-xs text-muted">{view.page} / {view.totalPages}</span>
              <Button variant="secondary" className="px-2.5" aria-label="Página siguiente" disabled={view.page >= view.totalPages} onClick={() => update({ pagina: String(view.page + 1) }, true)}><ChevronRight size={16} aria-hidden="true" /></Button>
            </nav>
          </div>
        </div>
      </Card>
    </div>
  )
}
