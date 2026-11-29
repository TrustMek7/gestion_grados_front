import { Button } from '../../../shared/ui/Button'
import type { CatalogsState } from '../hooks/use-catalogs'

type CatalogProblems = CatalogsState['problems']

export function CatalogsNotice({ loading, error, problems, onRetry }: {
  loading: boolean
  error: string | null
  problems: CatalogProblems
  onRetry: () => void
}) {
  if (loading) {
    return <p role="status" className="rounded-lg bg-canvas px-4 py-3 text-sm text-muted">Cargando catálogos institucionales…</p>
  }

  const entries = Object.entries(problems).filter((entry): entry is [keyof CatalogProblems, string] => Boolean(entry[1]))
  if (entries.length === 0) return null

  return (
    <div role={error ? 'alert' : 'status'} className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4 text-sm ${error ? 'border-danger/30 bg-danger-soft text-danger' : 'border-warning/40 bg-warning-soft text-warning'}`}>
      <div>
        <p className="font-medium">{error ? 'No se pudieron consultar todos los catálogos.' : 'Faltan opciones en uno o más catálogos.'}</p>
        <ul className="mt-1 list-inside list-disc space-y-1">
          {entries.map(([key, message]) => <li key={key}>{message}</li>)}
        </ul>
      </div>
      <Button variant="secondary" onClick={onRetry}>Reintentar catálogos</Button>
    </div>
  )
}
